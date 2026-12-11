# Welcome tour for Cosmonic Control 1.0

The welcome tour is the first workload deployed by the [Cosmonic Control Quickstart](https://cosmonic.com/docs/install-cosmonic-control). A workload is an application managed by Control. This TypeScript component serves the tour through [Hono](https://hono.dev) and the WebAssembly System Interface (WASI) HTTP interface.

The tour helps you:

1. Open the Control console and sign in.
2. Find `welcome-tour`, its workspace (a Kubernetes namespace), and the host running it.
3. Deploy Hello World, then explore the other [control-demos](https://github.com/cosmonic-labs/control-demos).

The page embeds its logo, Work Sans font, CSS, and copy-button script in the component. It makes no external asset requests. It follows your system's light or dark theme, supports phone layouts and keyboard navigation, and disables its single entrance animation when reduced motion is requested. All instructions and links work without JavaScript; JavaScript adds command copying.

## Install on a local cluster

You need Kubernetes, Helm, and `kubectl`. For a local kind cluster, the repository's [kind configuration](../kind-config.yaml) maps ports 80 and 443 to the chart's Traefik ports:

```shell
# From the control-demos repository root:
kind create cluster --config=kind-config.yaml
```

For k3d, other clusters, and production configuration, follow the [Quickstart](https://cosmonic.com/docs/install-cosmonic-control).

Pull both Cosmonic Control 1.0 charts to extract their packaged local profiles:

```shell
helm pull oci://ghcr.io/cosmonic/cosmonic-control --version 1.0.2 --untar
helm pull oci://ghcr.io/cosmonic/cosmonic-control-hostgroup --version 1.0.2 --untar
```

Install with the local profile, which runs one replica of each service on the single-node cluster. This profile is for demos and development; Nexus data is lost when its pod restarts. Enable the console and its ingress:

```shell
helm install cosmonic-control oci://ghcr.io/cosmonic/cosmonic-control \
  --version 1.0.2 \
  --namespace cosmonic-system \
  --create-namespace \
  -f cosmonic-control/values.local.yaml \
  --set console.enabled=true \
  --set console.ingress.enabled=true \
  --set ingress.enabled=true \
  --set 'ingress.hosts[0].host=welcome-tour.localhost.cosmonic.sh'
```

Create a host group, which manages the hosts that run workloads:

```shell
helm install hostgroup oci://ghcr.io/cosmonic/cosmonic-control-hostgroup \
  --version 1.0.2 \
  --namespace cosmonic-system \
  -f cosmonic-control-hostgroup/values.local.yaml
```

## Deploy the tour

From `welcome-tour/`, use the shared HTTP trigger chart:

```shell
helm install welcome-tour ../charts/http-trigger \
  --namespace default \
  -f values.http-trigger.yaml
```

Or use the published chart and values, as the Quickstart does:

```shell
helm install welcome-tour --version 0.2.0 \
  oci://ghcr.io/cosmonic-labs/charts/http-trigger \
  --namespace default \
  -f https://raw.githubusercontent.com/cosmonic-labs/control-demos/refs/heads/main/welcome-tour/values.http-trigger.yaml
```

The HTTP trigger chart is independently versioned at `0.2.0`. The tour image is `ghcr.io/cosmonic-labs/components/welcome-tour:1.0.1`. The chart continues to create the `welcome-tour` WorkloadDeployment and HTTPTrigger; the tour keeps its existing hostname and logging interface.

Open [http://welcome-tour.localhost.cosmonic.sh](http://welcome-tour.localhost.cosmonic.sh). The local hostnames resolve to `127.0.0.1` and require the local cluster's port mapping. For another cluster, use the Quickstart's ingress setup.

## Open the console

Open [http://console.localhost.cosmonic.sh](http://console.localhost.cosmonic.sh). Sign in as `admin` using the generated password:

```shell
kubectl -n cosmonic-system get secret control-console-initial-admin-secret -o jsonpath='{.data.password}' | base64 -d; echo
```

Without console ingress, or for another cluster, leave this running in a terminal:

```shell
kubectl -n cosmonic-system port-forward svc/control-console 8080:80
```

Then open [http://localhost:8080](http://localhost:8080). This assumes the chart's default service port, generated credentials, and `cosmonic-system` installation namespace. The console must be enabled; it is off by default. Custom authentication or namespaces require the corresponding credentials or namespace.

The console is read-only. Every signed-in user can see the whole cluster in 1.0. Open **Workloads**, select the `default` workspace (or the namespace where you deployed the tour), and open **welcome-tour**. Select **Instances** and follow the **Host** link to the host running the page. **Workload activity** opens the embedded Perses dashboard when enabled.

## Build locally

Use Node.js, npm, and [`wash`](https://github.com/wasmCloud/wash). The package scripts use the repository's existing Rollup, TypeScript, and `jco` toolchain. Generated output is ignored by Git.

An offline build uses the checked-in `wit/deps/` interfaces and cached npm dependencies:

```shell
cd welcome-tour
npm ci --offline
npm run build:offline
```

If your npm cache is empty, run `npm ci` with network access. To fetch interface dependencies again and run the full build:

```shell
npm run build
```

The component is written to `dist/cosmonic_control_welcome_tour.wasm`. The offline script runs the same `generate:types`, `build:ts`, and `build:js` scripts as the full build, without deleting and fetching the checked-in interface dependencies.

### Render a static preview

```shell
npm run preview
# Or choose the output file:
npm run preview -- /tmp/tour-preview.html
```

Open the HTML file in a browser. It uses the same page renderer and asset pipeline as the component and needs no adjacent assets or server. The preview omits only the WASI request adapter. Browser theme emulation can exercise both color schemes; narrow the viewport to check phone layouts.

### Develop with a running component

```shell
npm run dev
```

This runs `wash dev` through nodemon. Open [http://127.0.0.1:8000](http://127.0.0.1:8000). The watcher covers page source, styles, scripts, and embedded assets.

## Source layout

- `src/index.ts`: Hono routes, WASI logging, and the existing request adapter.
- `src/page.ts`: Tour copy, commands, demo links, and HTML renderer.
- `src/styles.css`: Console brand palette, responsive layout, themes, focus styles, and reduced motion support.
- `src/client.js`: Command copying, HTTP fallback, and accessible success or failure feedback.
- `cosmonic-control.png`: Existing Cosmonic Control logo, embedded at build time.
- `assets/work-sans-latin.woff2`: Work Sans variable font, weights 300–800, embedded at build time. See [its SIL Open Font License](assets/OFL-Work-Sans.txt).
- `rollup.config.mjs`: Bundling and asset inlining, with no runtime filesystem access.
- `scripts/render-preview.mjs`: Static review output from the same renderer.
- `values.http-trigger.yaml`: Deployment values consumed by the Quickstart.
- `wit/`: Component interface definitions.

## Clean up

Remove the tour and, if you deployed it, Hello World:

```shell
helm uninstall welcome-tour --namespace default
helm uninstall hello-world --namespace default
kubectl delete ingress hello-world --namespace cosmonic-system --ignore-not-found
```

To remove the host group and Control installation as well:

```shell
helm uninstall hostgroup --namespace cosmonic-system
helm uninstall cosmonic-control --namespace cosmonic-system
```

## Release a new image

The `version` in `package.json` is the image version. The `Publish the welcome tour` workflow builds the component on every pull request that touches `welcome-tour/`. When a version bump merges to `main`, the workflow publishes the component to `ghcr.io/cosmonic-labs/components/welcome-tour:<version>` with a build provenance attestation.

To release a change:

1. From `welcome-tour/`, bump the version. This also updates `package-lock.json`:

   ```shell
   npm version patch --no-git-tag-version
   ```

2. Set the same tag in `values.http-trigger.yaml` and in the image reference under [Deploy the tour](#deploy-the-tour).
3. Open a pull request and merge it.

A pull request fails if it changes files that go into the image but keeps a version that's already published, or if `values.http-trigger.yaml` doesn't match `package.json`. Changes limited to this README, `values.http-trigger.yaml`, `nodemon.json` or `scripts/` don't need a bump. To run the same check locally, from the repository root:

```shell
node .github/scripts/welcome-tour/release.mjs check --base origin/main
```

If a `main` run fails before it publishes, rerun it, or run the workflow from the Actions tab. It publishes only a version that isn't in the registry yet.
