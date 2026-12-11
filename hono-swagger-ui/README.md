# Hono with Swagger UI for Cosmonic Control

This Wasm component is a tool for documenting and testing RESTful APIs, built on the [Hono HTTP framework](https://hono.dev/docs/) and the [Swagger UI](https://swagger.io/docs/open-source-tools/swagger-ui/usage/installation/) middleware. The component provides an interactive documentation interface based on a given OpenAPI specification. 

## Routes

| Path      | Serves                                                        |
| --------- | ------------------------------------------------------------- |
| `/`       | Redirects to `/ui` (so the default URL lands on the docs).    |
| `/ui`     | The interactive Swagger UI.                                   |
| `/doc`    | The OpenAPI document (JSON) that the UI renders.              |
| `/health` | A plain `OK` health check.                                    |

### Install local Kubernetes environment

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

For a new local installation of Cosmonic Control 1.0, pull both charts to extract their packaged local profiles:

```shell
helm pull oci://ghcr.io/cosmonic/cosmonic-control --version 1.0.2 --untar
helm pull oci://ghcr.io/cosmonic/cosmonic-control-hostgroup --version 1.0.2 --untar
```

Install with the local profile for the single-node cluster, pre-creating a Traefik Ingress for this demo's host. This profile is for demos and development; Nexus data is lost when its pod restarts:

```shell
helm install cosmonic-control oci://ghcr.io/cosmonic/cosmonic-control \
  --version 1.0.2 \
  --namespace cosmonic-system \
  --create-namespace \
  -f cosmonic-control/values.local.yaml \
  --set 'ingress.hosts[0].host=hono-swagger-ui.localhost.cosmonic.sh'
```

Deploy a HostGroup:

```shell
helm install hostgroup oci://ghcr.io/cosmonic/cosmonic-control-hostgroup \
  --version 1.0.2 \
  --namespace cosmonic-system \
  -f cosmonic-control-hostgroup/values.local.yaml
```

## Deploy with Cosmonic Control

Deploy this component to a Kubernetes cluster with Cosmonic Control using the shared HTTP trigger chart:

```shell
helm install hono-swagger-ui ../charts/http-trigger -f values.http-trigger.yaml
```

You can also deploy the chart as an OCI artifact with a remote values file:

```shell
helm install hono-swagger-ui --version 0.2.0 oci://ghcr.io/cosmonic-labs/charts/http-trigger -f https://raw.githubusercontent.com/cosmonic-labs/control-demos/refs/heads/main/hono-swagger-ui/values.http-trigger.yaml
```

## Running on Kubernetes

Open browser to <hono-swagger-ui.localhost.cosmonic.sh/ui> to see the example.

![screenshot](./images/screenshot.png)

## Cleaning up

```bash
helm uninstall hono-swagger-ui
```
## Contents

In addition to the standard elements of a TypeScript project, the directory includes the following files and directories:

- `values.http-trigger.yaml`: Helm values for the shared HTTP trigger chart
- `wit/`: Directory for WebAssembly Interface Type (WIT) packages that define interfaces

## Building locally

Before starting, ensure that you have the following installed:

- [`node` - NodeJS runtime](https://nodejs.org) (see `.nvmrc` for version)
- [`npm` - Node Package Manager (NPM)](https://github.com/npm/cli) manages packages for the NodeJS ecosystem
- [`wash` - Wasm Shell](https://github.com/wasmCloud/wash) 2.2.0 for developing and building components

### Developing with `wash`

Clone the [cosmonic-labs/control-demos repository](https://github.com/cosmonic-labs/control-demos): 

```shell
git clone https://github.com/cosmonic-labs/control-demos.git
```

Change directory to `hono-swagger-ui`:

```shell
cd hono-swagger-ui
```

Start a development loop:

```shell
wash dev
```

or

```shell
npm run start
```

Navigate to [127.0.0.1:8000](http://127.0.0.1:8000).