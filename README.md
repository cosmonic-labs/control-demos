# Cosmonic Control demos

This repository contains runnable demos for [Cosmonic Control 1.0](https://cosmonic.com/docs), a control plane for running applications in your Kubernetes cluster. Start with the [welcome tour](welcome-tour/README.md) to open the Control console, find your first workload, and deploy another demo.

Cosmonic Control is built on [wasmCloud](https://wasmcloud.com/), an Incubating project at the [Cloud Native Computing Foundation (CNCF)](https://www.cncf.io/).

## Install Cosmonic Control

In order to try these demos and examples, you will need a **Kubernetes cluster** and an **installation of Cosmonic Control**.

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

For other local Kubernetes environments (k3d, k3s), cloud clusters, and production configuration, see the [Quickstart](https://cosmonic.com/docs/install-cosmonic-control).

### Install Cosmonic Control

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

Deploy a host group, which manages the hosts that run workloads:

```shell
helm install hostgroup oci://ghcr.io/cosmonic/cosmonic-control-hostgroup \
  --version 1.0.2 \
  --namespace cosmonic-system \
  -f cosmonic-control-hostgroup/values.local.yaml
```

The install above routes the welcome tour. To add a demo to an existing installation, add its hostname to the Control chart's `ingress.hosts` at your installed version, as shown in the [Hello World routing instructions](hello-world/README.md#route-and-open-hello-world). If you can't upgrade the Control release, apply a standalone Ingress to Envoy's `ingress-tls` Service instead, as described in [If you can't upgrade the Control release](hello-world/README.md#if-you-cant-upgrade-the-control-release). `*.localhost.cosmonic.sh` resolves to `127.0.0.1`, so no `/etc/hosts` edits are required.

The local install above enables the read-only [Control console](http://console.localhost.cosmonic.sh). For the admin password, the port-forward alternative, and the tour deployment, follow the [welcome tour README](welcome-tour/README.md).

## Contents

This repository includes...

### Components

- `blobby`: A blob storage ("blobby") fileserver backed by NATS, implemented as a Wasm component
- `blobstore-nats`: A demonstration of blob storage operations that exposes the results via HTTP, implemented as a Wasm component
- `hello-world`: "Hello world" Wasm component, built with Rust
- `hono-swagger-ui`: Wasm component for documenting and testing RESTful APIs, built with TypeScript, Hono, and Swagger UI
- `http-server`: Wasm component for an HTTP server with multiple endpoints, built with Go
- `petstore-mcp`: An example of a TypeScript-based MCP server for the Swagger PetStore API, implemented as a Wasm component
- `welcome-tour`: Wasm component introducing users to the core features of Cosmonic Control, built with TypeScript and Hono

### Demos

- `integrations/argo-cd`: Demo for using GitOps patterns with Argo CD, Cosmonic Control, and Wasm components

### Configuration

- `kind-config.yaml`: Configuration file for local Kubernetes clusters with [`kind`](https://kind.sigs.k8s.io/)

## Publish a component

The `components` workflow ([`.github/workflows/components.yml`](.github/workflows/components.yml)) builds `blobstore-nats`, `hello-world`, `hono-swagger-ui`, `http-server` and `welcome-tour`, the components listed in [`.github/components.json`](.github/components.json). `blobby` and `petstore-mcp` deploy images built elsewhere.

The image tag in a component's `values.http-trigger.yaml` is its release version. On every pull request that touches a component, the workflow builds it, validates it with `wasm-tools`, checks that it still exports its HTTP handler, and generates an SBOM. When a merge to `main` bumps a component's tag, the workflow does the following:

1. Publishes the component to that tag in GHCR.
2. Attaches a signed build provenance attestation and an SPDX SBOM attestation.
3. Pulls the image back, checks that the bytes match the build, and verifies both attestations with `gh attestation verify`.

The workflow never overwrites a published version. A pull request fails in either of these cases:

- It changes a component's source but keeps a tag that's already published. Changes to `README.md`, `values.http-trigger.yaml`, `manifests/` and `images/` don't need a bump.
- Any file in the repository, such as a manifest, the chart's test values or a README, names the component's image at a different tag.

To release a change to a component:

1. Bump the tag in its `values.http-trigger.yaml` and everywhere else the old tag appears. `git grep <image>:` lists every place.
2. Open a pull request and merge it.

To run the same checks locally, from the repository root:

```shell
node .github/scripts/components/release.mjs plan
node .github/scripts/components/release.mjs check welcome-tour --base origin/main
```

To add a component, list it in `.github/components.json` and add its directory to the workflow's `paths` filters. The `plan` job fails if a directory is missing. To check that a published image came from this repository:

```shell
gh attestation verify oci://ghcr.io/cosmonic-labs/components/welcome-tour:<tag> --repo cosmonic-labs/control-demos
```

## Makefile

This repository includes a Makefile enabling simplified usage of Helm commands from a local download of this repository using `make`:

* `make helm-render-<demo name>`: Render chart templates locally and display the output for a given demo (Ex. `make helm-render-blobby`)
* `make helm-install-<demo name>`: Deploy a given demo in a dedicated namespace with an HTTPTrigger. (Ex. `make helm-install-blobby`)
* `make helm-delete-<demo name>`: Delete a given demo installed with `make helm-install`. (Ex. `make helm-delete-blobby`)

## Further Reading

For more information on Cosmonic Control, visit [cosmonic.com](https://cosmonic.com/) and the [Cosmonic Control documentation](https://cosmonic.com/docs/).

For more on building components, see the [Developer Guide](https://cosmonic.com/docs/developer-guide/developing-webassembly-components) in the Cosmonic Control documentation.
