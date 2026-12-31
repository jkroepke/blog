+++
# /tabernetes/ shows this text in its view "Docs", with one tab per
# "##" heading and a Run button for every "###" heading that is a command. The
# text after the "---" at the end shows under every tab.
title = "Tabernetes docs: how Kubernetes runs in a browser tab"
layout = "tabernetes-docs"
# Not a folder of content/tabernetes/: that one is a page, not a section.
url = "/tabernetes/docs/"
description = "How Tabernetes runs a real Kubernetes control plane and unmodified container images in a browser tab, examples to try, and the limits."
+++

## How it works

Tabernetes is Kubernetes v1.38, not a simulator. kube-apiserver, kube-controller-manager, kube-scheduler and kubectl are the upstream Go code in one WebAssembly binary. Only etcd is replaced, by a small in-memory version of its API.

{{< tabernetes-diagram >}}

### Every tab is a node

Open the page again and `tab-2` joins. Close the first tab, and the cluster keeps running in the other one. The kubelet of a tab is a small one that I wrote for the browser. A Docker container with the real kubelet can join too, and so can another browser or device, with a link.

### Pods run real images

Each pod gets its own Linux kernel, compiled to WebAssembly. The container runtime behind it is called `ctab`, containers in a tab: what crun is on a server. `kubectl get nodes -o wide` shows it. Only the programs of the image are emulated, on an arm64 CPU. Images run unmodified.

### A real node in a tab

The Tab Node runs on `ntab`, node in a tab: one larger VM that boots the node image with the real kubelet. Its pods share that VM, and containerd and crun run them, as on a server. So kubectl shows containerd there. With `join --remote --kubelet real`, `ntab` runs in another browser, too.

### A reload keeps your cluster

The browser stores the cluster, the images, your home directory and the volumes of pods in a tab or on a Tab Node. Deployments start their pods again. `forget` deletes all of it.

## Examples

### `tour`

A walk through the cluster: a Deployment, a Service, logs and self-healing. Each step puts a kubectl command on the prompt, and Enter runs it.

### `kubectl run nginx --image=nginx:alpine`

Your tab pulls the image from Docker Hub and boots a Linux kernel for it. Then `kubectl port-forward pod/nginx 8080:80 &` and `proxy 8080` show the nginx welcome page.

### `kubectl run java --image=eclipse-temurin:25-jre-alpine -it --rm --restart=Never -- java -version`

Even Java runs in your tab: the official Eclipse Temurin image of Java 25, the current LTS. The first start downloads about 80 MB.

### `kubectl run stress-ng --rm -ti --image ghcr.io/alexei-led/stress-ng:latest -- --cpu 1 --cpu-method matrixprod --metrics-brief -t 60`

A stress test: stress-ng multiplies matrices on one CPU of your tab for one minute, then prints its numbers, and kubectl deletes the pod.

### `join`

Adds a node. Then `kubectl get nodes` shows it next to your tabs.

- `join --here` boots a real node in this tab, without Docker. The tab Tab Node does the same.
- `join --docker`, or only `join`, prints a `docker run` command. Its kubelet and containerd connect to your browser with WebRTC.
- `join --remote` prints a link. Another browser that opens it becomes a node, on your phone for example. With `--kubelet real` it runs a whole node, for a computer.

The tab Remote Node has the last two as a form.

### `llm`

Runs a language model on the GPU of your tab, as a Deployment. Talk to it with `kubectl exec -it deploy/llm -- chat`. It needs a browser with WebGPU and downloads about 1 GB the first time.

### `doom`

Every pod in the default namespace is a monster. Shoot one, and KubeDoom deletes the pod. The Deployment brings it back, of course. Needs a node from `join`.

## Limits

**Browser.** Pods need Chrome 137, Firefox 153 or Safari 27, or newer.

**Speed.** The control plane shares one CPU core.

**Pods.** A tab runs up to 8 pods.

**Images.** Only `linux/arm64`. They come through a registry mirror of mine, because Docker Hub does not allow downloads from other web pages.

**Network.** Pods in a tab reach the outside only with HTTP on port 80.

---

More details are in the [wiki on GitHub](https://github.com/jkroepke/tabernetes/wiki).
