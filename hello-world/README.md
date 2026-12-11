# "Hello World" in Rust for Cosmonic Control

This is a simple Rust-based WebAssembly (Wasm) component intended to run on [Cosmonic Control](https://cosmonic.com/), an enterprise control plane for managing WebAssembly (Wasm) workloads in cloud native environments. The component responds with a "Hello World" message for each request. 

While this component was written for Cosmonic Control, you can run it with any WebAssembly runtime that supports the Component Model and the [WebAssembly System Interface (WASI)](https://wasi.dev/) HTTP API. The component is available as an OCI artifact at `ghcr.io/cosmonic-labs/control-demos/hello-world`.

Cosmonic Control is built on [wasmCloud](https://wasmcloud.com/), an Incubating project at the [Cloud Native Computing Foundation (CNCF)](https://www.cncf.io/).

### Install local Kubernetes environment

If you already completed the [Quickstart](https://cosmonic.com/docs/install-cosmonic-control), continue with [Deploy with Cosmonic Control](#deploy-with-cosmonic-control) on that cluster.

For local Kubernetes development, we recommend [`kind`](https://kind.sigs.k8s.io/) with host ports 80 and 443 forwarded to Traefik's NodePorts (the Cosmonic Control chart deploys Traefik as the edge proxy by default):

```yaml
# kind-config.yaml
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
nodes:
  - role: control-plane
    extraPortMappings:
      - containerPort: 30080
        hostPort: 80
        protocol: TCP
      - containerPort: 30443
        hostPort: 443
        protocol: TCP
```

The following command downloads the `kind-config.yaml` from this repository and creates a cluster from it:

```shell
curl -fLO https://raw.githubusercontent.com/cosmonic-labs/control-demos/refs/heads/main/kind-config.yaml && kind create cluster --config=kind-config.yaml && rm kind-config.yaml
```

For other local Kubernetes environments (k3d, k3s) and cloud clusters, see the [Cosmonic Control documentation](https://docs.cosmonic.com/install-cosmonic-control).

## Install Cosmonic Control

For a new cluster, follow the [repository's installation instructions](../README.md#install-cosmonic-control) to install Cosmonic Control 1.0 and a host group with their local profiles. A host group manages the hosts that run workloads. If Control and a host group are already installed, continue below.

## Deploy with Cosmonic Control

From `hello-world/`, deploy this component to a Kubernetes cluster with Cosmonic Control using the shared HTTP trigger chart:

```shell
helm install hello-world ../charts/http-trigger --namespace default -f values.http-trigger.yaml
```

You can also deploy the chart as an OCI artifact with a remote values file:

```shell
helm install hello-world --version 0.2.0 \
  oci://ghcr.io/cosmonic-labs/charts/http-trigger \
  --namespace default \
  -f https://raw.githubusercontent.com/cosmonic-labs/control-demos/refs/heads/main/hello-world/values.http-trigger.yaml
```

The HTTP trigger chart is versioned independently of Cosmonic Control. In the console, open **Workloads**, select the `default` workspace (a Kubernetes namespace), and open **hello-world** to check its status and host.

For GitOps deployment, follow the [Argo CD tutorial](../integrations/argo-cd/README.md). It uses [`manifests/component.yaml`](manifests/component.yaml), which pairs a `WorkloadDeployment` with a `control.cosmonic.io/v1alpha2` HTTPTrigger in `default`. The manifest uses the same `ghcr.io/cosmonic-labs/control-demos/hello-world:0.1.2` image as [`values.http-trigger.yaml`](values.http-trigger.yaml); the Argo tutorial configures its route at `hello.localhost.cosmonic.sh`.

## Route and open Hello World

On the Quickstart's local cluster, add Hello World's hostname to the Control chart's managed `ingress.hosts`. The chart creates the route in `cosmonic-system` and selects the correct Envoy backend, including TLS under the 1.0 defaults.

Check the existing hosts first with `helm get values cosmonic-control --namespace cosmonic-system -o yaml`. Helm replaces the host list when you set it, so include every existing host. This command keeps the Quickstart's welcome-tour host and adds Hello World; if you have other hosts, include those too:

```shell
helm upgrade cosmonic-control oci://ghcr.io/cosmonic/cosmonic-control \
  --version "$(helm get metadata cosmonic-control --namespace cosmonic-system | awk '/^VERSION:/ {print $2}')" \
  --namespace cosmonic-system \
  --reuse-values \
  --set 'ingress.hosts[0].host=welcome-tour.localhost.cosmonic.sh' \
  --set 'ingress.hosts[1].host=hello-world.localhost.cosmonic.sh'
```

`--version` reads the installed chart version, so this command changes only the hosts and never upgrades or downgrades Control. `--reuse-values` preserves the installation's other settings, including its profile and console configuration. The chart manages the Ingress in the Control release namespace even though the workload is in `default`.

### If you can't upgrade the Control release

Skip the `helm upgrade` above if you shouldn't change the `cosmonic-control` release. For example, if you installed with `cosmo control install`, cosmo reapplies its own values on its next upgrade, and a host added with `--reuse-values` would disappear. Instead, apply a standalone Ingress in `cosmonic-system`. It sends Hello World's hostname through Traefik's `web` entrypoint to Envoy's TLS Service, `ingress-tls` on port 443:

```shell
kubectl apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: hello-world
  namespace: cosmonic-system
  annotations:
    kubernetes.io/ingress.class: traefik
    traefik.ingress.kubernetes.io/router.entrypoints: web
spec:
  rules:
    - host: hello-world.localhost.cosmonic.sh
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: ingress-tls
                port:
                  number: 443
EOF
```

Use `ingress-tls`, not `ingress`. In Control 1.0.2 and later, Envoy serves only TLS and the `ingress` Service has no port 80. Only `ingress-tls` carries the annotations that tell Traefik to connect to Envoy over TLS. `kubectl` warns that the `kubernetes.io/ingress.class` annotation is deprecated. Keep it anyway: Control's Traefik is namespaced by default and can't read IngressClasses, so it uses the annotation to select the route. To remove the route later, run `kubectl delete ingress hello-world --namespace cosmonic-system`.

Open [http://hello-world.localhost.cosmonic.sh](http://hello-world.localhost.cosmonic.sh), or send a request:

```shell
curl http://hello-world.localhost.cosmonic.sh
```

The hostname resolves to `127.0.0.1`. It requires the Quickstart's port 80 mapping to Traefik; for remote clusters or k3s without that mapping, follow the [Quickstart's ingress setup](https://cosmonic.com/docs/install-cosmonic-control#5-deploy-the-welcome-tour).

## Contents

In addition to the standard elements of a Rust project, the template directory includes the following files and directories:

- `wit/`: Directory for WebAssembly Interface Type (WIT) packages that define interfaces

There is also a GitHub Workflow `hello-world.yml` in the `.github/workflows` directory at the root of `control-demos` that is triggered on release. This workflow uses the [`setup-wash` GitHub Action](https://github.com/wasmCloud/setup-wash-action) to build the component and push an OCI artifact to GHCR. The workflow should work in your own fork and can be adapted for other Rust-based Wasm components with minimal changes. The [Argo CD tutorial](../integrations/argo-cd/README.md) uses it. In `cosmonic-labs/control-demos` itself, Hello World is published by the `components` workflow when its image tag is bumped; see [Publish a component](../README.md#publish-a-component).

## Build Dependencies

Before starting, ensure that you have the following installed:

- [`cargo`](https://www.rust-lang.org/tools/install) 1.82+ for the Rust toolchain
- [Wasm Shell (`wash`)](https://github.com/wasmCloud/wash) 2.2.0 for component development

### Developing with `wash`

Clone the [cosmonic-labs/control-demos repository](https://github.com/cosmonic-labs/control-demos): 

```shell
git clone https://github.com/cosmonic-labs/control-demos.git
```

Change directory to `hello-world`:

```shell
cd hello-world
```

Start a development loop:

```shell
wash dev
```

The component is accessible at localhost:8000. View the code and make changes in `src/lib.rs`.

### Clean Up

You can cancel the `wash dev` process with `Ctrl-C`.

## Building with `wash`

To build the component:

```shell
wash build
```

## Further Reading

For more on building components, see the [Developer Guide](https://cosmonic.com/docs/developer-guide/developing-webassembly-components) in the Cosmonic Control documentation. 

To learn how to extend this example with additional capabilities, see the [Adding Capabilities](https://wasmcloud.com/docs/tour/adding-capabilities?lang=rust) section of the wasmCloud documentation.
