{{- /* The diagram as a list, for the Markdown versions. */ -}}
- Your browser: `tab-1` and `tab-2`, each with a terminal and pods, both connected to one control plane, shared by all tabs (API server, controllers, scheduler, etcd)
- `node-1`, a Docker container (kubelet, containerd, kube-proxy), connected to the control plane with WebRTC after `join`
{{- "" -}}
