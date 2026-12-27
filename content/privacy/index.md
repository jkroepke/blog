+++
title = 'Privacy Policy'
description = 'What data this blog processes: GitHub Pages server logs, Google Analytics after your consent, and what the Tabernetes demo stores in your browser.'
+++

This is a personal blog. It has no accounts, no comments, no newsletter and no contact form. This page explains which data is still processed when you read it, and what you can do about it.

## Who is responsible

Jan-Otto Kröpke

Zur Finie 2

31832 Springe

Germany

Email: mail at jkroepke.de

## Hosting on GitHub Pages

The site is hosted on GitHub Pages, a service of GitHub, Inc., 88 Colin P Kelly Jr St, San Francisco, CA 94107, USA. When your browser loads a page, GitHub receives the usual technical data of a web request:

* your IP address
* the date and time of the request
* the requested URL and the referrer URL
* the browser and operating system that your browser reports

GitHub stores this data in log files to operate and protect the service. I have no access to these logs. The legal basis is Art. 6 (1) (f) GDPR: my legitimate interest is to offer this site in a stable and secure way without running servers of my own.

GitHub may process the data in the USA. GitHub, Inc. is certified under the EU-U.S. Data Privacy Framework. More details are in the [GitHub General Privacy Statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).

All scripts, styles, fonts and images of the pages come from jkroepke.de itself. The site does not load them from content delivery networks, and it does not use Google Fonts.

## Google Analytics

The site uses Google Analytics 4, a web analytics service of Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Ireland, but only if you agree. I use it to see which posts are read and where readers come from.

When you open the site for the first time, a banner asks whether you allow visitor statistics with Google Analytics. Until you click "Allow", your browser does not load anything from Google and no cookie is set. If you click "No, thanks", nothing is loaded either.

After "Allow", your browser loads Google Analytics, and it sets these cookies:

| Cookie           | Purpose                      | Lifetime |
|------------------|------------------------------|----------|
| `_ga`            | Tells visitors apart         | 2 years  |
| `_ga_8VP248SLLT` | Keeps the state of a session | 2 years  |

Google receives the address of the page, the referrer, information about your browser and device, and your IP address. Google Analytics 4 uses the IP address to derive a rough location and does not store it. The data is tied to the cookie ID, not to your name, and I cannot identify you with it.
Advertising features are off: the site tells Google that the data may not be used for ads or personalisation.
Google deletes the data of single page views and other events after 2 months. It deletes the data about a visitor after 14 months without a new visit, because every visit starts this period again.

Google may process the data on servers in the USA. Google LLC is certified under the EU-U.S. Data Privacy Framework. More details are in the [Google Privacy Policy](https://policies.google.com/privacy).

The legal basis is your consent: Art. 6 (1) (a) GDPR for the processing, and § 25 (1) TDDDG for storing and reading the cookies in your browser.

### Cookie settings

You can withdraw your consent at any time, as easily as you gave it: open the [cookie settings](#cookie-settings) (the link is also at the bottom of every page) and click "No, thanks". The site then stops Google Analytics and deletes its cookies. The withdrawal does not affect the lawfulness of the processing before it.

## Cookies and browser storage of the site itself

* **Your choice about Google Analytics:** your browser keeps "Allow" or "No, thanks" and the time of your choice in its `localStorage` under the key `loveit-consent`, so the banner does not ask again. After a year, it asks again. It is not sent anywhere. The legal basis is § 25 (2) No. 2 TDDDG: without it, the site could not remember your choice.
* **Theme:** when you switch between the light and the dark theme, your browser keeps the choice in its `localStorage`. It is not sent anywhere.

The search of the site runs in your browser. Your search terms are not sent to a server.

## Tabernetes

The page [Tabernetes](/tabernetes/) runs a Kubernetes cluster in your browser. Nothing of it starts before you press a button, for example "Boot the cluster" or "Join with this browser". After that:

* **Storage in your browser:** the cluster state, the files of the home directory and container images are stored in your browser (IndexedDB, the origin private file system and the Cache Storage). This data stays on your device. The command `forget` and the button "Purge" delete it, and so does clearing the site data in your browser.
* **Marker of a joined browser:** a browser that joins a cluster by a link keeps a small marker in its `sessionStorage`, so that it joins again after a reload. The marker holds no personal data and is gone when you leave the cluster or close the tab.
* **Container images:** when a pod in your tab pulls an image, the request goes to a registry mirror that I operate, and from there to the registry. The mirror receives the name of the image and your IP address, which it does not log. There is one mirror per registry:
  * `tabernetes-mirror-docker-io.oracle.jkroepke.de` for Docker Hub
  * `tabernetes-mirror-ghcr-io.oracle.jkroepke.de` for the GitHub Container Registry
  * `tabernetes-mirror-quay-io.oracle.jkroepke.de` for quay.io
  * `tabernetes-mirror-registry-k8s-io.oracle.jkroepke.de` for registry.k8s.io
* **`llm`:** the command downloads model weights directly from Hugging Face (huggingface.co), which receives your IP address.
* **`join`:** to connect a node, your browser opens a WebRTC connection. To find a route, it asks a STUN server of Google (`stun.l.google.com`), which receives your IP address. Your browser and the node, for example another browser, also get the IP address of each other.
* **`join --remote`, `join --keep` and "Remote Node" on the page:** your browser also connects to my own relay service (`tabernetes-relay.oracle.jkroepke.de`), which receives your IP address. The relay keeps the address only in memory, to limit the number of requests, and does not log it. The connection data that passes through it is encrypted and stays in its memory for 2 minutes.
* **`wget` and similar commands** connect to the address that you type.

The legal basis is Art. 6 (1) (f) GDPR: these connections are needed to provide the function that you started.

## Links to other sites

Posts link to other sites, and the share buttons under a post are plain links. No data goes to these sites before you click a link. After that, the privacy policy of that site applies.

Some posts contain affiliate links, which are marked in the post. Such a link goes through the affiliate network Awin, which sets a cookie when you click it, so that a purchase can be assigned to this blog.

## Your rights

Under the GDPR, you have the right to:

* get information about your personal data that I process (Art. 15)
* have wrong data corrected (Art. 16)
* have data deleted (Art. 17)
* have the processing restricted (Art. 18)
* receive your data in a portable format (Art. 20)
* object to processing that is based on a legitimate interest (Art. 21)

Write to the email address above. Please note that I hold almost no data myself: the server logs are at GitHub, and the analytics data is at Google.

You also have the right to complain to a data protection authority. The authority responsible for me is [Der Landesbeauftragte für den Datenschutz Niedersachsen](https://www.lfd.niedersachsen.de/).
