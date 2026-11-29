+++
date = '2026-11-30T10:00:00+01:00'
title = 'Single Sign-On for OpenVPN Community Server with OIDC'
description = 'OpenVPN Community Server can hand the login to a browser. How openvpn-auth-oauth2 uses that for OIDC single sign-on, how the flow works on the management interface, and what I learned in three years of running it.'
categories = ['Security']
tags = ['OpenVPN', 'OIDC', 'SSO', 'Security', 'Go']
featuredImage = 'images/header.jpg'
featuredImageCaption = 'Photo by [Fabio Sasso](https://unsplash.com/@abduzeedo) on [Unsplash](https://unsplash.com/photos/a-long-empty-tunnel-with-lights-overhead-4l8F6jn0CBU)'
+++

How do your users log in to your OpenVPN server?

In many companies, the answer is still a client certificate, maybe plus a password from LDAP.
OpenVPN Community Server is free, stable and well known. But the moment a company grows, somebody has to issue certificates, revoke them when people leave, and explain to every new colleague how to import a profile.
At the same time, every other internal tool already uses single sign-on with MFA through Microsoft Entra ID, Google Workspace, Okta or Keycloak.

This is where I was in 2023. The usual answers were a commercial VPN appliance with a self-service portal, OpenVPN Access Server, or a PAM or LDAP plugin.
I looked at the plugins. With LDAP, the MFA experience was terrible: at best an OTP code typed into the password field, and no way to use push notifications, FIDO2 keys or Conditional Access.

Then I found out that OpenVPN can ask the client to open a browser.
**The VPN server does not have to check the password at all.** It can hand the whole login to a web page and wait for the answer.
That is the idea behind [openvpn-auth-oauth2](https://github.com/jkroepke/openvpn-auth-oauth2), the project I started in May 2023. Version 1.0 came out in September 2023, version 2.0 in August 2026.

I wrote about it on Medium back then, but most of that is outdated now. This post explains how it works today, why I built it the way I did, and what I would configure for a production setup.

## Deferred authentication and WebAuth

Since OpenVPN 2.5, the server supports *deferred authentication*. It does not have to accept or reject a client at once.
It can say "wait, the authentication is pending" and give the client a reason, for example a URL.
The client side is called [WebAuth](https://github.com/OpenVPN/openvpn3/blob/cb9ce3d71c1cc485aa17ff7d1f53c56e97116e04/doc/webauth.md). A client that supports it tells the server with the `IV_SSO` peer info, and opens the URL in a browser when the server sends it.

This is all available through the [management interface](https://openvpn.net/community-resources/management-interface/) of OpenVPN.
The management interface is a plain text protocol over a TCP or Unix socket. With `management-client-auth`, OpenVPN asks the management client about every new connection.
This is what openvpn-auth-oauth2 sees when a client connects (shortened):

```text
>CLIENT:CONNECT,0,1
>CLIENT:ENV,untrusted_ip=192.168.65.1
>CLIENT:ENV,common_name=user@example.com
>CLIENT:ENV,IV_SSO=webauth,openurl,crtext
>CLIENT:ENV,IV_PLAT=mac
>CLIENT:ENV,END
```

`0,1` are the client ID and the key ID of this connection. openvpn-auth-oauth2 answers with a pending authentication and a login URL:

```text
client-pending-auth 0 1 "WEB_AUTH::https://vpn-login.example.com/oauth2/start?state=..." 300
```

The client opens the URL, and from here on it is a normal OIDC authorization code flow in the browser.
The user logs in at the identity provider, the provider redirects back to `/oauth2/callback`, and openvpn-auth-oauth2 exchanges the code for an ID token.
If the token is valid and all rules pass, it sends `client-auth 0 1` to OpenVPN, and the tunnel comes up. If not, it sends `client-deny` with a reason.

So openvpn-auth-oauth2 is not a VPN and not an identity provider. It is a small Go service with an HTTP server on one side and the OpenVPN management protocol on the other side.

```text
OpenVPN client  ->  public HTTPS URL  ->  openvpn-auth-oauth2
                                           |
                                           +-> OIDC provider
                                           |
OpenVPN server  <--- plugin or management ---+
```

For me, the best part of this design is what it does *not* do.
openvpn-auth-oauth2 never sees a password and never knows if the user logged in with a FIDO2 key, a push notification or a passkey. All of that happens at the identity provider.
If your Entra ID requires a compliant device through Conditional Access, the VPN gets that rule for free. The same is true for Google Workspace context-aware access or Okta policies.

{{< admonition type=tip title="Why the URL must be short" open=true >}}
OpenVPN accepts at most 256 characters for one parameter on the management interface, and the quoted `WEB_AUTH::<url>` is one parameter.
So the login URL, including the encrypted state, can be at most 246 characters.
Use a short public hostname like `vpn-login.example.com`, not a long path behind a shared reverse proxy.
{{< /admonition >}}

## Plugin or management interface

The management interface has one limitation that hurt many users: **it accepts only one client.**
If openvpn-auth-oauth2 holds the connection, your monitoring or your own admin scripts cannot connect anymore.

Version 2.0 therefore has a stable OpenVPN plugin, `openvpn-auth-oauth2.so`. OpenVPN loads it and the plugin opens its own small socket that speaks only the authentication part of the management protocol.
The real management interface stays free for other tools.

```ini
plugin /usr/lib/openvpn/openvpn-auth-oauth2.so "tcp://127.0.0.1:9002" "/etc/openvpn/management-password.txt"
auth-user-pass-optional
```

Or with the direct management interface:

```ini
management /run/openvpn/server.sock unix /etc/openvpn/management-password.txt
management-client-auth
auth-user-pass-optional
```

I would use the plugin when you can. It runs on Linux AMD64, Linux ARM64 and FreeBSD AMD64 with glibc. Alpine Linux does not work, because Go shared libraries loaded with `dlopen` need glibc behaviour that musl does not provide.
The direct management interface is still needed for two features that must kill clients: one active session per user (`openvpn.enforce-unique-user`) and Shared Signals, which I explain below.

{{< admonition type=warning title="Never expose the management socket" open=true >}}
Whoever can talk to the management interface or the plugin socket decides who gets into your network.
Keep it on loopback or a Unix socket, and protect the password file like a private key.
{{< /admonition >}}

## A minimal setup

You need OpenVPN Community Server 2.6.2 or later, a WebAuth capable client, and an application in your identity provider with the redirect URI `https://vpn-login.example.com/oauth2/callback`.
OpenVPN Access Server is not supported, it has its own SSO implementation.

The configuration of openvpn-auth-oauth2 itself is short:

```yaml
http:
  listen: "127.0.0.1:9000"
  baseurl: "https://vpn-login.example.com"
  secret: "file:///etc/openvpn-auth-oauth2/http-secret.txt"

oauth2:
  issuer: "https://login.microsoftonline.com/<tenant-id>/v2.0"
  client:
    id: "<client-id>"
    secret: "<client-secret>"

openvpn:
  addr: "tcp://127.0.0.1:9002"
  password: "file:///etc/openvpn-auth-oauth2/management-password.txt"
```

There are DEB and RPM packages and an APT repository. Put a reverse proxy with TLS in front of the HTTP listener, and you have SSO for your VPN.
If you only want to see the login flow first, the repository has a [Docker Compose demo](https://github.com/jkroepke/openvpn-auth-oauth2/wiki/Demo) with Keycloak and an OpenVPN server.

By default, OpenVPN still requires the client certificates. That is fine, the OIDC login is then a second factor on top of the certificate.
If you want to replace certificates completely, add `verify-client-cert none`. I think this is a valid choice for many teams: the PKI for clients is exactly the work that SSO should remove. But it is a decision, not a default, so make it on purpose.

## Who may connect

A valid login at your identity provider does not mean that the person should be on the VPN.
The simplest control is on the provider side: in Entra ID, require user assignment on the enterprise application. Then only assigned users and groups can get a token at all.

openvpn-auth-oauth2 can check the token as well. For group membership, there is a simple list:

```yaml
oauth2:
  validate:
    groups:
      - GRP-VPN
```

For anything more specific, version 2 uses [CEL](https://github.com/google/cel-spec) expressions.
CEL is the same language that Kubernetes uses for `ValidatingAdmissionPolicy`, so many platform engineers already know it.
The expression sees the normalized user, the raw token claims, and the OpenVPN connection:

```yaml
oauth2:
  validate:
    expression: |
      user.email.endsWith('@example.com') &&
      has(token.claims.acr) && token.claims.acr == 'phr'
```

This example allows only company addresses and only logins with a phishing-resistant method.
The expression runs on the first login and again on every non-interactive refresh, so a rule also applies to sessions that are already running.

The same CEL context selects client-specific configuration. An expression returns a list of names, and openvpn-auth-oauth2 merges the matching files from a directory and pushes them to the client, for example routes per group:

```yaml
openvpn:
  client-config:
    enabled: true
    path: /etc/openvpn-auth-oauth2/client-config
    expression: |
      user.groups.filter(g, g in ["GRP-ADMIN", "GRP-NETWORK"]) + [user.username]
```

This replaced the `client-config-dir` per certificate common name that many OpenVPN setups use. With SSO, the group in the identity provider decides which networks a user can reach.

## Not logging in every hour

The first complaint after every SSO rollout is the same: "The browser opens every hour."

OpenVPN renegotiates the TLS session every `reneg-sec` seconds (one hour by default), and every renegotiation authenticates the client again.
Without more configuration, this means a new browser login every hour. Nobody accepts that.

The fix has two parts. On the OpenVPN side, `auth-gen-token` gives the client a session token after the first login:

```ini
reneg-sec 3600
auth-gen-token 86400 external-auth
auth-gen-token-secret /etc/openvpn/auth-token.key
```

On the openvpn-auth-oauth2 side, `oauth2.refresh.enabled` stores the refresh token of the user, encrypted with AES-GCM and only in memory.
At the next renegotiation, openvpn-auth-oauth2 asks the identity provider with the refresh token instead of opening a browser. If the user was disabled in the meantime, the refresh fails and the connection is denied.

```yaml
oauth2:
  refresh:
    enabled: true
    expires: 8h
    secret: "file:///etc/openvpn-auth-oauth2/refresh-secret.txt"
    use-session-id: true
```

With this configuration, users log in once per day, and a disabled account loses access at the next renegotiation, at the latest after one hour.
Keep `oauth2.refresh.validate-user` enabled. Without it, openvpn-auth-oauth2 trusts the stored session and does not ask the provider again, which is faster but means that a deleted user keeps the VPN until the token lifetime ends.

## Ending a session at once

One hour is still a long time if you just found out that an account was compromised.

Since version 2.3, openvpn-auth-oauth2 can receive [OpenID Shared Signals](https://openid.net/specs/openid-sharedsignals-framework-1_0.html). It polls the identity provider for CAEP `session-revoked` events.
When the provider revokes a session, openvpn-auth-oauth2 deletes the stored refresh token and sends `client-kill <cid> HALT` to OpenVPN. The tunnel is gone within one poll interval.

Not every provider transmits these events yet, and the feature needs the direct management interface, because the plugin cannot kill clients.
But I think this is the direction for every long-lived session: **the identity provider should be able to end it, not only start it.**

## The attack I worry about most

There is one risk that every browser-based VPN login has, and it is not a bug in the code. It is social engineering.

An attacker starts a VPN connection on their own laptop. openvpn-auth-oauth2 creates a login URL for that connection. The attacker sends this URL to an employee: "Please log in to confirm your account."
If the employee logs in, the attacker's tunnel is authenticated as the employee. MFA does not help here, because the employee completes the MFA.

The best technical control is `http.check.ipaddr`. It checks that the browser that completes the login comes from the same IP address as the VPN connection.
Behind a reverse proxy, this only works with `http.enable-proxy-headers` and `http.trusted-proxies` set to the CIDR of the proxy, else anybody can fake the header.
It does not work for every network (NAT, mobile users, forward proxies), so in those cases a short `openvpn.auth-pending-timeout` and user awareness are the remaining controls.

{{< admonition type=tip title="Read the security considerations" open=true >}}
The [security considerations](https://github.com/jkroepke/openvpn-auth-oauth2/wiki/Security-considerations) in the wiki list the other risks and mitigations, for example `tls-auth` or `tls-crypt` on the OpenVPN side and `prompt=login` at the provider.
{{< /admonition >}}

## Clients

The weakest part of the whole setup is not the server. It is the client.

WebAuth support depends on the client. The tested clients are the OpenVPN Community Client for Windows (2.6 or later), Tunnelblick on macOS (4.0 or later), Viscosity, and the OpenVPN 3 Linux client.
OpenVPN Connect v3 works with a workaround. The NetworkManager plugin of GNOME does not support WebAuth at all, which is a pity for Linux desktops.

Before you roll it out, check which clients your users really have. When the browser does not open at all, the client is the first thing I would check.

## What changed with version 2

If you used openvpn-auth-oauth2 1.x, version 2 is a breaking release. I wanted to clean up things that grew over three years:

- Environment variables use the prefix `OPENVPN_AUTH_OAUTH2_` instead of `CONFIG_`.
- The configuration parser is strict. Unknown or removed options stop the start instead of being ignored.
- Token validation moved to CEL. Old options like `oauth2.validate.ipaddr` become expressions like `openvpn.ip == token.ip`.
- The OpenVPN plugin is stable.
- Reverse proxy headers are only trusted from configured proxies.

The [upgrade guide](https://github.com/jkroepke/openvpn-auth-oauth2/wiki/Upgrade-V2) has a checklist and a table with every renamed setting.

## My current approach

If I set up OpenVPN with SSO today, I would do this:

1. Use the OpenVPN plugin, unless I need unique users or Shared Signals.
2. Put openvpn-auth-oauth2 behind a reverse proxy with a short hostname, and set `http.trusted-proxies`.
3. Restrict access at the identity provider first (user assignment, Conditional Access), and use CEL only for rules the provider cannot express.
4. Enable `http.check.ipaddr` wherever the network allows it.
5. Configure `auth-gen-token` and non-interactive refresh, with `validate-user` enabled, so that users log in once per day and disabled accounts lose access within an hour.
6. Enable Shared Signals if the provider supports it.
7. Test with the clients that users really have before the rollout.

openvpn-auth-oauth2 started because I wanted to get rid of client certificates. Today it works with Entra ID, Google Workspace, Okta, Keycloak, Authentik, Zitadel and any other OIDC provider, and some Linux distributions package it.
OpenVPN is not the newest VPN, but it runs in a lot of companies, and I think its users deserve the same login experience as every other internal tool.

If you run it in production, I would be happy to hear about your setup. You can add your organization to [ADOPTERS.md](https://github.com/jkroepke/openvpn-auth-oauth2/blob/main/ADOPTERS.md).
Which identity provider do you use with your VPN, and did the clients cause trouble for you as well?
