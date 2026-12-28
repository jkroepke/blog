{{- /* The diagram as a list, for the Markdown versions. */ -}}
- Your browser: `tab-1` and `tab-2`, each with a terminal and pods in `ctab`, both connected to one control plane, shared by all tabs (API server, controllers, scheduler, etcd)
- `node-1`, the Tab Node: `ntab`, a Linux VM in a tab (kubelet, containerd, kube-proxy), after `join --here`
- `node-2`, a Docker container (kubelet, containerd, kube-proxy), connected to the control plane with WebRTC after `join --docker`
- `browser-1`, another browser or device that runs pods, while their kubelet stays in your browser, connected to the control plane with WebRTC after `join --remote`
{{- "" -}}
