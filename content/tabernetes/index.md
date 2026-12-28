+++
title = "Tabernetes: Kubernetes in your browser tab"
layout = "tabernetes"
# The page was /kubernetes/ before.
aliases = ["/kubernetes/"]
description = "A real Kubernetes control plane, compiled to WebAssembly: kube-apiserver, kube-controller-manager, kube-scheduler and kubectl run in your browser. Add real nodes in a tab, with Docker or from another browser."

# The control plane is WebAssembly, and wget in the terminal downloads with
# fetch(), so this page may connect anywhere.
[security.contentSecurityPolicy]
  script-src = ["'wasm-unsafe-eval'"]
  connect-src = ["*"]
  # The frame for the machines with several CPUs (join --here).
  frame-src = ["'self'"]

# Structured data: the page describes the app Tabernetes. A list, not a map:
# Hugo writes the keys of a map in lower case.
[[seo.schema]]
  "@type" = "SoftwareApplication"
  name = "Tabernetes"
  url = "https://jkroepke.de/tabernetes/"
  description = "A real Kubernetes control plane, compiled to WebAssembly: kube-apiserver, kube-controller-manager, kube-scheduler and kubectl run in your browser. Add real nodes in a tab, with Docker or from another browser."
  applicationCategory = "DeveloperApplication"
  operatingSystem = "Web browser"
  isAccessibleForFree = true
  sameAs = ["https://github.com/jkroepke/tabernetes"]
  author = { "@id" = "https://jkroepke.de/#person" }
+++

{{< tabernetes >}}
