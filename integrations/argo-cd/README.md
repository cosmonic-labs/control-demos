# Demo: GitOps with Cosmonic Control and Argo CD

This repository includes an Argo CD Application CRD manifest that can be used to deploy [Cosmonic Control](https://cosmonic.com/docs/install-cosmonic-control), a [HostGroup](https://cosmonic.com/docs/custom-resources/#hostgroup), and a [Hello World WebAssembly (Wasm) component](https://github.com/cosmonic-labs/control-demos/tree/main/hello-world) with Argo CD.

## Requirements

* [`kubectl`](https://kubernetes.io/releases/download/)
* [Helm](https://helm.sh/docs) v3.8.0+
* [GitHub account](https://github.com/signup)

## Install local Kubernetes environment

Install `kind` with the following `kind-config.yaml`, forwarding host ports 80 and 443 to Traefik's NodePorts (the Cosmonic Control chart deploys Traefik as the edge proxy by default):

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

Start the cluster:

```shell
kind create cluster --config=kind-config.yaml
```

For other local Kubernetes environments (k3d, k3s) and cloud clusters, see the [Cosmonic Control documentation](https://docs.cosmonic.com/install-cosmonic-control).

## Fork the repository

Navigate to the [`control-demos` repository in GitHub](https://github.com/cosmonic-labs/control-demos) and create a fork of the repo. (These instructions assume that you use the name `control-demos` for your fork&mdash;everything will still work if you change the name, but remember to adjust the commands accordingly.)

![Create a fork](./img/create-a-fork.webp)

It's up to you whether you'd prefer to clone the repo locally or work entirely in the browser. The only significant difference is that you'll need to copy and paste a few Argo CD Application CRD manifests if you work in the browser. 

If you decide to clone the repo, navigate to the `argo-cd` subdirectory:

```shell
git clone https://github.com/<your-github-namespace>/control-demos.git
```
```shell
cd control-demos/integrations/argo-cd
```

## Deploy Argo CD and Cosmonic Control

Install Argo CD using the [community-maintained Helm chart](https://argoproj.github.io/argo-helm/). This Argo CD installation will run without authentication so we can jump straight into the example:

```shell
helm install argocd oci://ghcr.io/argoproj/argo-helm/argo-cd --set-string configs.params."server\.disable\.auth"=true --version 8.1.3 --create-namespace -n argocd
```

Port-forward the Argo CD server in order to access the dashboard:

```shell
kubectl port-forward service/argocd-server -n argocd 3000:443
```

You should see the Argo CD dashboard without any running Applications.

![Argo CD dashboard](./img/argo-dashboard.webp)

We will use the Argo Application CRD manifests in this directory to define deployments for: 

* Cosmonic Control
* A Cosmonic Control HostGroup
* A Hello World Wasm component

The sources for Cosmonic Control and the HostGroup are their Helm charts, both pinned to `1.0.0` by `spec.source.targetRevision`. Each Application selects the chart's packaged `values.local.yaml` through `spec.source.helm.valueFiles` for this single-node cluster. The local profiles run one replica of each service and disable high-availability scheduling constraints; Nexus data is lost when its pod restarts. The Control Application also sets `ingress.hosts` to route `hello.localhost.cosmonic.sh` through Traefik to Control's Envoy service.

Apply the manifests for those first:

```shell
kubectl apply -f control-proj.yaml
```
```shell
kubectl apply -f hostgroup-proj.yaml
```

The Applications will appear on the Argo CD dashboard. It will take a moment for the Applications to finish syncing.

![Argo CD dashboard with two healthy, synced Applications](./img/healthy-apps.webp)

Once the Applications are synced and healthy, the Perses observability dashboard is reachable at <http://perses.localhost.cosmonic.sh> (the Cosmonic Control chart auto-creates an Ingress for it).

## Trigger a Wasm component sync with a GitHub release

Now let's try a more in-depth GitOps workflow to trigger a Wasm component sync with a GitHub release. 

### Deploy the hello-world Argo Application CRD manifest

Modify `hello-proj.yaml` to update `spec.source.repoURL` to target your new fork of the control-demos repo:

```diff
+ repoURL: https://github.com/<your-github-namespace>/control-demos.git
- repoURL: https://github.com/cosmonic-labs/control-demos.git
```

The Argo Application targets [`hello-world/manifests/component.yaml`](../../hello-world/manifests/component.yaml) in your control-demos fork. The manifest pairs a `WorkloadDeployment`, which runs the component, with a `control.cosmonic.io/v1alpha2` [HTTPTrigger custom resource](https://cosmonic.com/docs/custom-resources/#httptrigger) that routes requests for `hello.localhost.cosmonic.sh` to it. Both resources are in the `default` namespace, and the trigger explicitly names its hostname for compatibility with restricted-namespace routing:

```yaml
apiVersion: runtime.wasmcloud.dev/v1alpha1
kind: WorkloadDeployment
metadata:
  name: hello-world
  namespace: default
spec:
  replicas: 1
  template:
    spec:
      hostInterfaces:
        - namespace: wasi
          package: http
          interfaces:
            - incoming-handler
          config:
            host: hello.localhost.cosmonic.sh
      components:
        - name: http
          image: ghcr.io/cosmonic-labs/control-demos/hello-world:0.1.2
---
apiVersion: control.cosmonic.io/v1alpha2
kind: HTTPTrigger
metadata:
  name: hello-world
  namespace: default
spec:
  hostnames:
    - hello.localhost.cosmonic.sh
  rules:
    - matches:
        - path:
            type: PathPrefix
            value: /
      backendRefs:
        - name: hello-world
```

Don't make any changes at this stage, but note the OCI artifact in `spec.template.spec.components`: it's in the `cosmonic-labs` namespace and tagged `0.1.2`, matching the [Hello World Helm values](../../hello-world/values.http-trigger.yaml).

Now apply the `hello-proj.yaml` Argo Application CRD manifest from `integrations/argo-cd/`:

```shell
kubectl apply -f hello-proj.yaml
```

![Hello world synced](./img/hello-world-argo-app.webp)

The `hello-world` Application is configured to **Auto-Sync**&mdash;when Argo detects changes to the source manifest, it will roll out an update to the deployment. 

You can click on an Application to view it in more detail. Try clicking on the hello-world Application to view the resources defining the Wasm workload.

![Wasm component workload](./img/argo-component.webp)

### Optional: Modify the Wasm component

While not strictly necessary for the purposes of this example, at this stage you could use the GitHub web UI to edit the Rust code in `hello-world/src/lib.rs` and change the "Hello world" message, like so:

```diff
+ Ok(http::Response::new("Hello from Cosmonic Control and Argo CD!\n"))
- Ok(http::Response::new("Hello from Cosmonic Control!\n"))
```

If you decide to edit the message, commit the changes. 

### Create a release

Now we'll create a release in GitHub. Click "Create a new release" in the right sidebar of your control-demo fork's repository page, or navigate to `https://github.com/<your-github-namespace>/control-demos/releases/new`.

![Create a new release](./img/create-a-new-release.webp)

Let's call our release `2.0.0`. Create a new image tag, title the release, and click "Publish release."

![Publish release](./img/publish-release.webp)

Publishing the release will trigger a GitHub Workflow. (If you'd like to watch the run, you can click the "Actions" tab for the repo and select "publish" under Jobs.) This workflow will:

* Compile a Wasm binary from the Rust code in the hello-world directory using the [setup-wash GitHub Action](https://github.com/wasmCloud/setup-wash-action)
* Push the Wasm component to ghcr.io as an OCI artifact under your namespace
* Update the image tag in the component's Kubernetes manifest to reflect the version of your new release
* Commit and push the manifest update in your repo

**Note**: The first time this workflow runs in your repository, it will take several minutes to build the necessary tooling, but those tools will be cached&mdash;future runs in the repo will generally take under a minute.

In the meantime, let's take a look at the last steps of the GitHub Workflow file:

```yaml
     - name: Update image tag in Kubernetes manifest
       working-directory: ./hello-world
       run: |
          DEPLOYMENT_FILE="manifests/component.yaml"
          OLD_IMAGE=$(grep "image:" "$DEPLOYMENT_FILE" | awk '{print $2}')
          NEW_IMAGE="ghcr.io/${{ env.GHCR_REPO_NAMESPACE }}/control-demos/hello-world:${{ github.ref_name }}"

          # Update the image tag
          sed -i "s|image:.*|image: $NEW_IMAGE|" "$DEPLOYMENT_FILE"

     - name: Create Pull Request
       uses: peter-evans/create-pull-request@v7
       with:
         token: ${{ secrets.GITHUB_TOKEN }}
         commit-message: |
            Update image tag in manifest to ${{ github.ref_name }}
         title: Update image tag in manifest to ${{ github.ref_name }}
```

After building the component from your repo, the run submits a pull request updating the image specification in the hello-world manifest that our Argo CD hello-world Application is targeting, so that the manifest specifies a 2.0.0 image in *your* GHCR registry. This change to the manifest will trigger a sync in Argo CD.

Once the run completes successfully, merge the automated pull request, switch over to the Argo CD dashboard, and take a look at the hello-world Application. You should see that it has synced. 

![Successful sync](./img/sync-ok.webp)

You can click through to see the commit that triggered the sync, or click on the Application at the left-hand side of the diagram and see the events associated with it:

![Events in Argo CD UI](./img/argo-events.webp)

## Test the deployment

In a new terminal tab:

```shell
curl http://hello.localhost.cosmonic.sh
```
```text
Hello from Cosmonic Control and Argo CD!
```

## Clean up

When you're finished:

```shell
kubectl delete -f control-proj.yaml
```
```shell
kubectl delete -f hostgroup-proj.yaml
```
```shell
kubectl delete -f hello-proj.yaml
```
```shell
helm uninstall argocd -n argocd
```
```shell
kind delete cluster
```
