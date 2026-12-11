// Release checks for the welcome tour image, ghcr.io/cosmonic-labs/components/welcome-tour.
//
// The `version` in welcome-tour/package.json is the release version. A merge to
// main that bumps it publishes that version; a change to the tour's build
// inputs without a bump fails, so the registry and the repository cannot drift.
//
//   node .github/scripts/welcome-tour/release.mjs version
//       Print the release version after checking that package-lock.json and
//       values.http-trigger.yaml agree with it.
//   node .github/scripts/welcome-tour/release.mjs check [--base <git-ref>]
//       Look the version up in GHCR (anonymously, read-only) and set the
//       `version` and `action` (push or skip) outputs. With --base, fail when
//       the tour's build inputs changed since <git-ref> but the version is
//       already published.
//
// Run from the repository root. Needs Node 20 or later and no packages.
import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";

const REGISTRY = "ghcr.io";
const REPOSITORY = "cosmonic-labs/components/welcome-tour";
const DIR = "welcome-tour";

// Files under welcome-tour/ that do not change the published image. A change
// limited to these needs no version bump.
const NOT_BUILD_INPUTS = [
  /^welcome-tour\/README\.md$/,
  /^welcome-tour\/values\.http-trigger\.yaml$/,
  /^welcome-tour\/nodemon\.json$/,
  /^welcome-tour\/scripts\//,
];

const ACCEPT = [
  "application/vnd.oci.image.manifest.v1+json",
  "application/vnd.oci.image.index.v1+json",
  "application/vnd.docker.distribution.manifest.v2+json",
].join(", ");

const notice = (msg) => console.log(`::notice::${msg}`);

function setOutput(name, value) {
  console.log(`${name}=${value}`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${name}=${value}\n`);
}

export function releaseVersion() {
  const pkg = JSON.parse(readFileSync(`${DIR}/package.json`, "utf8")).version;
  if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(pkg ?? "")) {
    throw new Error(`${DIR}/package.json has no release version: ${pkg}`);
  }

  const lock = JSON.parse(readFileSync(`${DIR}/package-lock.json`, "utf8"));
  if (lock.version !== pkg || lock.packages?.[""]?.version !== pkg) {
    throw new Error(`${DIR}/package-lock.json is not at ${pkg}; run npm install in ${DIR}/`);
  }

  // The Quickstart deploys whatever this file names, so it must be the version
  // this workflow publishes.
  const values = readFileSync(`${DIR}/values.http-trigger.yaml`, "utf8");
  const image = values.match(new RegExp(`image:\\s*"?${REGISTRY}/${REPOSITORY}:([^"\\s]+)`))?.[1];
  if (image !== pkg) {
    throw new Error(`${DIR}/values.http-trigger.yaml deploys ${image ?? "no welcome-tour image"}, but package.json is at ${pkg}`);
  }
  return pkg;
}

// Returns true when the version is in the registry, false when it is not.
export async function published(version) {
  const tokenRes = await fetch(`https://${REGISTRY}/token?service=${REGISTRY}&scope=repository:${REPOSITORY}:pull`);
  const token = tokenRes.ok ? (await tokenRes.json()).token : undefined;
  const res = await fetch(`https://${REGISTRY}/v2/${REPOSITORY}/manifests/${version}`, {
    method: "HEAD",
    headers: { Accept: ACCEPT, ...(token && { Authorization: `Bearer ${token}` }) },
  });
  if (res.status === 200) return true;
  if (res.status === 404) return false;
  throw new Error(`looking up ${REGISTRY}/${REPOSITORY}:${version} returned HTTP ${res.status}`);
}

export function changedBuildInputs(base) {
  const out = execFileSync("git", ["diff", "--name-only", `${base}...HEAD`, "--", `${DIR}/`], { encoding: "utf8" });
  return out
    .split("\n")
    .filter(Boolean)
    .filter((f) => !NOT_BUILD_INPUTS.some((re) => re.test(f)));
}

async function check(args) {
  const version = releaseVersion();
  const ref = `${REGISTRY}/${REPOSITORY}:${version}`;
  setOutput("version", version);

  if (!(await published(version))) {
    notice(`${ref} is not published yet; a merge to main publishes it`);
    setOutput("action", "push");
    return;
  }

  const baseIndex = args.indexOf("--base");
  if (baseIndex !== -1) {
    const base = args[baseIndex + 1];
    if (!base) throw new Error("--base needs a git ref");
    const changed = changedBuildInputs(base);
    if (changed.length > 0) {
      throw new Error(
        `${ref} is already published, but these files change the image: ${changed.join(", ")}. ` +
          `Bump the version in ${DIR}/package.json (npm version patch --no-git-tag-version) ` +
          `and the image tag in ${DIR}/values.http-trigger.yaml.`,
      );
    }
  }
  notice(`${ref} is already published; nothing to release`);
  setOutput("action", "skip");
}

async function main([cmd, ...args]) {
  if (cmd === "version") return console.log(releaseVersion());
  if (cmd === "check") return check(args);
  throw new Error("usage: release.mjs <version|check> [--base <git-ref>]");
}

main(process.argv.slice(2)).catch((err) => {
  console.log(`::error::${err.message}`);
  process.exit(1);
});
