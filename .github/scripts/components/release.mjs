// Release checks for the components listed in .github/components.json.
//
// Each component's image and release version come from the image line in its
// values.http-trigger.yaml, which is what the READMEs and the Quickstart
// deploy. A merge to main that bumps that tag publishes it; a change to the
// component's build inputs without a bump fails, so the registry and the
// repository cannot drift.
//
//   node .github/scripts/components/release.mjs plan
//       Check every component and print the build matrix (the `matrix` output).
//   node .github/scripts/components/release.mjs check <name> [--base <git-ref>]
//       Look the component's version up in GHCR (anonymously, read-only) and
//       set the `image`, `version` and `action` (push or skip) outputs. With
//       --base, fail when its build inputs changed since <git-ref> but the
//       version is already published.
//
// Both also fail when any file in the repository refers to the component's
// image at a tag other than the release version.
//
// Run from the repository root. Needs Node 20 or later and no packages.
import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";

const CONFIG = ".github/components.json";
const VALUES = "values.http-trigger.yaml";
const WORKFLOW = ".github/workflows/components.yml";
const TOOLCHAINS = ["rust", "node", "go"];

// Paths under a component that never go into its image.
const DEFAULT_IGNORE = ["README.md", VALUES, "manifests/", "images/"];

const ACCEPT = [
  "application/vnd.oci.image.manifest.v1+json",
  "application/vnd.oci.image.index.v1+json",
  "application/vnd.docker.distribution.manifest.v2+json",
].join(", ");

const notice = (msg) => console.log(`::notice::${msg}`);
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const git = (...args) => execFileSync("git", args, { encoding: "utf8" });

function setOutput(name, value) {
  console.log(`${name}=${value}`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${name}=${value}\n`);
}

export function loadComponents() {
  const { components } = JSON.parse(readFileSync(CONFIG, "utf8"));
  const names = new Set();
  return components.map((c) => {
    for (const key of ["name", "path", "toolchain", "export"]) {
      if (typeof c[key] !== "string" || !c[key]) throw new Error(`${CONFIG}: a component has no ${key}`);
    }
    if (names.has(c.name)) throw new Error(`${CONFIG}: ${c.name} is listed twice`);
    names.add(c.name);
    if (!TOOLCHAINS.includes(c.toolchain)) throw new Error(`${CONFIG}: ${c.name} has unknown toolchain ${c.toolchain}`);
    if (!/^[a-z0-9][a-z0-9-]*$/.test(c.name)) throw new Error(`${CONFIG}: ${c.name} is not a valid artifact name`);

    const valuesFile = `${c.path}/${VALUES}`;
    const images = [...readFileSync(valuesFile, "utf8").matchAll(/^\s*image:\s*"?([^"\s]+)"?\s*$/gm)].map((m) => m[1]);
    if (images.length !== 1) throw new Error(`${valuesFile} must name exactly one image, found ${images.length}`);
    const match = images[0].match(/^(ghcr\.io\/[a-z0-9._/-]+):([0-9A-Za-z._-]+)$/);
    if (!match) throw new Error(`${valuesFile}: ${images[0]} is not a ghcr.io image with a tag`);
    const [, image, version] = match;
    if (!/^v?\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version)) {
      throw new Error(`${valuesFile}: ${version} is not a release version`);
    }
    return { ...c, image, version, ignore: [...DEFAULT_IGNORE, ...(c.ignore ?? [])] };
  });
}

// Every tracked file that names the image must name the release version.
export function checkReferences(component) {
  const pattern = new RegExp(`${escape(component.image)}:([0-9A-Za-z._-]+)`, "g");
  let hits = "";
  try {
    hits = git("grep", "-n", "-I", "-F", `${component.image}:`, "--", ".", ":!**/package-lock.json", ":!**/*.lock");
  } catch (err) {
    if (err.status !== 1) throw err; // 1: no matches
  }
  const stale = [];
  for (const line of hits.split("\n").filter(Boolean)) {
    for (const [, tag] of line.matchAll(pattern)) {
      if (tag.replace(/[.`'")]+$/, "") !== component.version) stale.push(line.slice(0, 200));
    }
  }
  if (stale.length > 0) {
    throw new Error(
      `${component.name} releases ${component.image}:${component.version}, but these lines name another tag:\n  ${stale.join("\n  ")}`,
    );
  }
}

// Returns true when the version is in the registry, false when it is not.
export async function published({ image, version }) {
  const [registry, ...rest] = image.split("/");
  const repository = rest.join("/");
  const tokenRes = await fetch(`https://${registry}/token?service=${registry}&scope=repository:${repository}:pull`);
  const token = tokenRes.ok ? (await tokenRes.json()).token : undefined;
  const res = await fetch(`https://${registry}/v2/${repository}/manifests/${version}`, {
    method: "HEAD",
    headers: { Accept: ACCEPT, ...(token && { Authorization: `Bearer ${token}` }) },
  });
  if (res.status === 200) return true;
  if (res.status === 404) return false;
  // GHCR answers 401/403 for a package that is private or does not exist yet.
  if ([401, 403].includes(res.status)) {
    notice(`${image} is not visible anonymously (HTTP ${res.status}); treating ${version} as unpublished`);
    return false;
  }
  throw new Error(`looking up ${image}:${version} returned HTTP ${res.status}`);
}

export function changedBuildInputs(component, base) {
  const prefix = `${component.path}/`;
  return git("diff", "--name-only", `${base}...HEAD`, "--", prefix)
    .split("\n")
    .filter(Boolean)
    .filter((f) => {
      const rel = f.slice(prefix.length);
      return !component.ignore.some((p) => (p.endsWith("/") ? rel.startsWith(p) : rel === p));
    });
}

// GitHub's path filters cannot be computed, so check that the workflow lists
// every component's directory, or a change to it would not run the build.
export function checkWorkflowPaths(components) {
  const workflow = readFileSync(WORKFLOW, "utf8");
  const missing = components.filter((c) => !workflow.includes(`- "${c.path}/**"`));
  if (missing.length > 0) {
    throw new Error(`${WORKFLOW} has no path filter for ${missing.map((c) => `${c.path}/**`).join(", ")}`);
  }
}

function plan() {
  const components = loadComponents();
  checkWorkflowPaths(components);
  components.forEach(checkReferences);
  const include = components.map(({ name, path, toolchain, image, version, export: exp }) => ({
    name,
    path,
    toolchain,
    image,
    version,
    export: exp,
  }));
  for (const c of include) console.log(`${c.name}: ${c.image}:${c.version} (${c.toolchain})`);
  setOutput("matrix", JSON.stringify({ include }));
}

async function check(name, args) {
  const component = loadComponents().find((c) => c.name === name);
  if (!component) throw new Error(`${name} is not in ${CONFIG}`);
  checkReferences(component);
  const ref = `${component.image}:${component.version}`;
  setOutput("image", component.image);
  setOutput("version", component.version);

  if (!(await published(component))) {
    notice(`${ref} is not published yet; a merge to main publishes it`);
    setOutput("action", "push");
    return;
  }

  const baseIndex = args.indexOf("--base");
  if (baseIndex !== -1) {
    const base = args[baseIndex + 1];
    if (!base) throw new Error("--base needs a git ref");
    const changed = changedBuildInputs(component, base);
    if (changed.length > 0) {
      throw new Error(
        `${ref} is already published, but these files change the image: ${changed.join(", ")}. ` +
          `Bump the image tag in ${component.path}/${VALUES} and every other reference to it.`,
      );
    }
  }
  notice(`${ref} is already published; nothing to release`);
  setOutput("action", "skip");
}

async function main([cmd, ...args]) {
  if (cmd === "plan") return plan();
  if (cmd === "check" && args[0]) return check(args[0], args.slice(1));
  throw new Error("usage: release.mjs plan | check <name> [--base <git-ref>]");
}

main(process.argv.slice(2)).catch((err) => {
  // The annotation carries the first line; the log carries all of it.
  console.log(`::error::${err.message.split("\n")[0]}`);
  if (err.message.includes("\n")) console.log(err.message);
  process.exit(1);
});
