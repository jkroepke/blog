+++
date = '2025-07-09T21:12:46+02:00'
title = 'DNS Hijacking in Kubernetes'
description = 'Anyone who can create namespaces and Services can redirect cluster traffic, no exploit needed. How DNS search paths and ndots allow it, and how to stop it.'
categories = ['Kubernetes']
tags = ['DNS', 'Kubernetes', 'Security']
featuredImage = 'images/header.jpg'
featuredImageCaption = 'Photo by [Ian Taylor](https://unsplash.com/@carrier_lost) on [Unsplash](https://unsplash.com/photos/jOqJbvo1P9g)'
+++

Kubernetes DNS is convenient. A pod reaches another service by a short name, and nobody has to care about IP addresses.
But the same convenience has a side effect that many people don't know, and I think every platform team should.
Whoever can create a namespace and a Service can redirect traffic that was meant to leave the cluster. No exploit is needed for that.

## How DNS Resolution Works in Kubernetes

Three things work together here:

* The `resolv.conf` file of the pod
* The `ndots` option
* The DNS search path

The `resolv.conf` of a pod usually looks like this:

```text
nameserver 10.96.0.10
search default.svc.cluster.local svc.cluster.local cluster.local
options ndots:5
```

When a pod resolves a name like `example.com`, the resolver counts the dots in it. Here it finds one.
Because `ndots` is set to `5`, a name with fewer than five dots is not treated as fully qualified.
So the resolver first appends the domains of the search path, one after the other:

1. `example.com.<pod-namespace>.svc.cluster.local`
2. `example.com.svc.cluster.local`
3. `example.com.cluster.local`

The resolver asks for `example.com` itself only when none of these names exists.
If one of them does exist in the cluster, the pod uses that answer, and the real `example.com` is never asked.
This is the place where the hijack happens.

## Redirecting Traffic Through Kubernetes DNS

The attack needs only two steps.

### First, Observe the Default Behavior

Run this command:

```bash
kubectl run --rm -ti --image=alpine dns-test -- wget http://example.com -qO-
```

The answer comes from the real external domain:

```html
<!doctype html>
<html>
  <head><title>Example Domain</title></head>
  ...
</html>
```

### Next, Prepare the Attack

Create a namespace named `com` and a Service named `example` in it. The Service points to a place that nobody expects:

```bash
kubectl create namespace com

kubectl create service externalname example \
  --namespace com \
  --external-name=wttr.in
```

This creates a Service of type [`ExternalName`](https://kubernetes.io/docs/concepts/services-networking/service/#externalname).
Such a Service connects a name inside Kubernetes with an external DNS name.
It works like a [CNAME record](https://en.wikipedia.org/wiki/CNAME_record) in normal DNS.

The Service does not proxy any traffic itself. It only tells the cluster DNS which name to answer with.
Here, the Service `example` in the namespace `com` answers with `wttr.in`.

### Run the Same Command Again

```bash
kubectl run --rm -ti --image=alpine dns-test -- wget http://example.com -qO-
```

This time, the result is not the example domain anymore.
It is the weather forecast from `wttr.in`.

```text
Weather report: Frankfurt am Main, Germany

     \  /       Partly cloudy
   _ /"".-.     +22(24) °C
     \_(   ).   ↘ 7 km/h
     /(___(__)  10 km
                0.0 mm
```

So what happened?

* The resolver did not treat `example.com` as a complete name.
* It tried `example.com.svc.cluster.local` from the search path.
* That name exists now: it is the Service `example` in the namespace `com`.
* The cluster DNS answered with `wttr.in`, and the pod connected to it. The real `example.com` was never asked.

I used an `ExternalName` Service because it makes a short demo. With a normal Service, the traffic would go to a pod of the attacker and would not even leave the cluster.

## How To Protect Your Cluster

There is no patch for this, because nothing is broken. DNS works as designed.
I would combine a few rules instead:

* **Use HTTPS for external connections:** HTTPS does not stop the redirect, but it checks the identity of the server. The attacker has no valid certificate for `example.com`, so the connection fails instead of sending data to the wrong place.

* **Forbid namespace names that match top-level domains:**
  Use an admission controller like [Kyverno](https://kyverno.io/) or
  a [built-in ValidatingAdmissionPolicy](https://gist.github.com/jkroepke/e75b403388389bed6913fb1bc6927ed7)
  to reject namespaces named `com`, `org`, `io` and so on.

* **Use fully qualified domain names in applications:** Add a trailing dot to the name, for example `example.com.`. The dot tells the resolver that the name is complete, and it does not append the search path anymore.

* **Limit who can create namespaces:** Give this permission only to trusted users and to automation. In many clusters, nobody outside the platform team needs it.

* **Restrict egress traffic with network policies:** Deny all outgoing traffic by default, and allow only the destinations that a workload needs.
  A standard [NetworkPolicy](https://kubernetes.io/docs/concepts/services-networking/network-policies/) selects destinations by pod labels, namespace labels or IP ranges. It has no rules for domain names.
  For those, you need an extension of your network plugin, for example the [DNS-based policies of Cilium](https://docs.cilium.io/en/stable/security/dns/).

## Concluding Remarks

Kubernetes DNS is powerful and simple to use, and that simplicity is the weak point here.
I think everybody who runs a cluster should know how names are resolved inside it. Without that knowledge, the defaults work for the attacker.

Anybody who can create a namespace and a Service can put their own infrastructure between a pod and the internet.
And they don't need a single exploit for it.
