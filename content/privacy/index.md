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

* **Storage in your browser:** the cluster state, the files of the home directory, container images and the volumes of pods are stored in your browser (IndexedDB, the origin private file system and the Cache Storage). This data stays on your device. The command `forget` and the button "Purge" delete it, and so does clearing the site data in your browser.
* **Marker of a joined browser:** a browser that joins a cluster by a link keeps a small marker in its `sessionStorage`, so that it joins again after a reload. The marker holds no personal data and is gone when you leave the cluster or close the tab.
* **Container images:** when a pod in your tab pulls an image, the request goes through a small proxy to the registry: Docker Hub, GitHub Container Registry, quay.io or registry.k8s.io. I run this proxy (`tabernetes.rapid-violet-40a3.workers.dev`) on the servers of Cloudflare, Inc., 101 Townsend St, San Francisco, CA 94107, USA.
  Cloudflare receives your IP address and the name of the image. The proxy keeps no logs of the requests. It tells the registry which browser you use (the user agent), but not your IP address.
* **Server of Tabernetes:** I also operate a server of my own (`tabernetes-backend.oracle.jkroepke.de`). Your browser asks it for an index of each image, so that the pod starts sooner, and for the image itself if the proxy does not deliver it. The server receives the name of the image and your IP address. It does not log the address, and keeps it only in memory, to limit the number of requests.
* **`git clone`:** the command downloads public repositories directly from GitHub, which receives your IP address. If GitHub refuses more requests from your address, the download goes through the proxy at Cloudflare.
  If the proxy does not deliver it either, the download goes through my own server. Each server that is asked receives your IP address and the name of the repository, and treats them as described above.
* **`llm`:** the command downloads model weights directly from Hugging Face (huggingface.co), which receives your IP address.
* **`join`:** to connect a node, your browser opens a WebRTC connection. To find a route, it asks a STUN server of Google (`stun.l.google.com`), which receives your IP address. Your browser and the node, for example another browser, also get the IP address of each other.
* **`join --remote`, `join --keep` and "Remote Node" on the page:** your browser also connects to a relay on the server of Tabernetes, which treats your IP address in the same way. The messages in it are encrypted and stay in memory only. The relay hands them out for one minute, and deletes them with the next request after that.
* **`wget` and similar commands** connect to the address that you type.

Cloudflare may process the data in the USA. Cloudflare, Inc. is certified under the EU-U.S. Data Privacy Framework. More details are in the [Cloudflare Privacy Policy](https://www.cloudflare.com/privacypolicy/).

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
