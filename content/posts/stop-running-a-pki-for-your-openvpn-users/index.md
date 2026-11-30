+++
date = '2026-12-27T10:00:00+01:00'
title = 'Stop Running a PKI for Your OpenVPN Users'
description = 'OpenVPN Community Server keeps its own island of client certificates, and RADIUS with LDAP does not work with Entra ID. openvpn-auth-oauth2 hands the login to your identity provider instead: free, with MFA, and without a client PKI.'
categories = ['Security']
tags = ['OpenVPN', 'OIDC', 'SSO', 'Entra ID', 'Security', 'PKI']
featuredImage = 'images/header.jpg'
featuredImageCaption = 'Photo by [Fabio Sasso](https://unsplash.com/@abduzeedo) on [Unsplash](https://unsplash.com/photos/a-long-empty-tunnel-with-lights-overhead-4l8F6jn0CBU)'
+++

**Your VPN should not have its own users.**

That sounds obvious in 2026. Every internal tool logs in through the company identity provider, with MFA, Conditional Access and one place to disable an account.
But the VPN in front of all these tools often does not. OpenVPN Community Server, the most widely used free VPN server, still keeps its own island of identities: a certificate authority, one client certificate per person, and a CRL that somebody has to keep current.

That island is not connected to anything. When a colleague leaves, IT disables the account in Entra ID and collects the laptop.
The `.ovpn` file on their private computer still works, because revoking the certificate is a separate step in a separate system, and somebody has to remember it.

I don't think the protocol is the problem of OpenVPN. It is stable, fast enough, and it runs everywhere. **The problem is the PKI**, and I think teams should stop running one for VPN users.

## Why the usual answers don't work anymore

For years, there were three ways to connect OpenVPN to the rest of the company. None of them is good today.

| | Client certificates | RADIUS or LDAP | Enterprise VPN products | openvpn-auth-oauth2 |
| --- | --- | --- | --- | --- |
| Connected to the identity provider | No | Only to an on-premises directory | Yes | Yes |
| Works with cloud-only Entra ID | - | No | Yes | Yes |
| MFA | No | OTP in the password field, at best | Yes | Whatever the identity provider enforces |
| Conditional Access, device compliance | No | No | Depends on the product | Yes |
| Offboarding | Revoke the certificate, update the CRL | Disable the user | Disable the user | Disable the user |
| Extra infrastructure | A CA and a CRL | RADIUS or domain controllers | The product | One small service |
| Cost | Free | Free | A license | Free |

**Client certificates** are the default. They are strong cryptography with weak operations: issuing, distributing, renewing and revoking them is manual work, and it is not tied to the lifecycle of a person.

**RADIUS or LDAP** was the classic way out. A plugin checks username and password against the Active Directory. That worked while the users lived in an on-premises directory.
Today many companies are cloud-only, and Entra ID speaks neither LDAP nor RADIUS. You can build a bridge with Windows servers or a paid domain service, but then you run more infrastructure only to keep an old login alive.
And MFA was never part of it. Typing an OTP code into the password field is not what a security team means by MFA in 2026.

**Enterprise products** solve it properly: OpenVPN Access Server, commercial VPN appliances, or a move to a zero trust platform.
They are fine products. But I find it strange that the most popular free VPN server needs a commercial product to use a login that the company already pays for.

## The VPN server does not need to check passwords

In 2023, I had exactly this problem. While I looked for a solution, I found a feature that OpenVPN has had since version 2.5 and that almost nobody seemed to use: *deferred authentication*.

The server does not have to accept or reject a client at once. It can answer "pending" and send the client a URL. Clients with [WebAuth](https://github.com/OpenVPN/openvpn3/blob/cb9ce3d71c1cc485aa17ff7d1f53c56e97116e04/doc/webauth.md) support open that URL in the browser.
This is what it looks like on the management interface of OpenVPN:

```text
>CLIENT:CONNECT,0,1
>CLIENT:ENV,common_name=user@example.com
>CLIENT:ENV,IV_SSO=webauth,openurl,crtext
>CLIENT:ENV,END
client-pending-auth 0 1 "WEB_AUTH::https://vpn-login.example.com/oauth2/start?state=..." 180
```

That one line changes the whole problem. **The VPN server does not have to check a password at all.** It can hand the login to a web page and wait for the answer.
And a web page can do the same OIDC login that every other application in the company already does.

This is what [openvpn-auth-oauth2](https://github.com/jkroepke/openvpn-auth-oauth2) does, the project I started in May 2023. It sits next to the OpenVPN server, sends the login URL, lets the user sign in at the identity provider, checks the token, and tells OpenVPN to accept or deny the client.
It never sees a password. It does not care whether the user signed in with a FIDO2 key, a push notification or a passkey. **The identity provider decides who you are, OpenVPN only moves the packets.**

## What you get when the VPN has no own users

The interesting part is not the login itself. It is everything that the identity provider already does, and that the VPN now gets without any work.

Conditional Access applies to the VPN like to every other application. If Entra ID only allows compliant devices, so does the VPN. The same is true for context-aware access in Google Workspace or the policies in Okta.

Offboarding becomes one step. A disabled user cannot log in again, and a running connection does not survive long either.
At every renegotiation, by default every hour, openvpn-auth-oauth2 asks the identity provider again in the background.
With [Shared Signals](https://openid.net/specs/openid-sharedsignals-framework-1_0.html), the provider can even end the VPN session the moment it revokes the user session.

Access follows the groups you already maintain. Instead of one file per certificate in `client-config-dir`, the groups and claims of the token decide who may connect and which routes they get. When somebody changes teams, nobody touches the VPN server.

And the PKI for users is gone. No `easy-rsa` on somebody's laptop, no expiring certificates, no profile per person. Everybody can get the same `.ovpn` file, because the file is no longer the identity.

## Closing thoughts

openvpn-auth-oauth2 does not make OpenVPN a zero trust platform. A user on the VPN is still on the network. It also needs clients with WebAuth support. Most current clients have it, and on Linux desktops the OpenVPN 3 client brings it.

But many companies run OpenVPN Community Server today and will run it for years. For them, I think the login is the part that hurts most, and it is the part that can be fixed for free.
It works with Entra ID, Google Workspace, Okta, Keycloak, Authentik, Zitadel and any other OIDC provider. The [documentation](https://github.com/jkroepke/openvpn-auth-oauth2/wiki) has a Docker Compose demo and a getting started guide, and if you run it in production, you can add your organization to [ADOPTERS.md](https://github.com/jkroepke/openvpn-auth-oauth2/blob/main/ADOPTERS.md).

Do you still run a PKI for your VPN users?
