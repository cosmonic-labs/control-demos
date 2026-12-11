# Install profiles

Helm values for installing Cosmonic Control, used by the install guide at
https://cosmonic.com/docs/install-cosmonic-control.

- `control-local.yaml`: the control plane on a single-node local cluster
  (kind, k3d, or k3s). One replica of everything, no persistence for Nexus,
  the Control console with its ingress route, and a route for the welcome
  tour. For trials, demos, and development; it is not highly available.

The host group's local profile is one setting, so the guide passes it
directly: `--set replicaCount=1`.
