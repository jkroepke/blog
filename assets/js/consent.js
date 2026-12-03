// Opt-in for Google Analytics (layouts/_partials/plugin/analytics.html).
// gtag.js loads only after "Accept". The choice stays in localStorage;
// any link to "#cookie-settings" opens the banner again.
(function () {
  var id = document.currentScript.dataset.gaId;
  var key = 'analytics-consent';
  var banner = document.getElementById('consent');
  var loaded = false;

  function get() {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }

  function load() {
    if (loaded) return;
    loaded = true;
    window['ga-disable-' + id] = false;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { dataLayer.push(arguments); };
    // Consent Mode v2, basic: no ad features, only analytics.
    gtag('consent', 'default', {
      ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
      analytics_storage: 'granted'
    });
    gtag('js', new Date());
    gtag('config', id);
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    document.head.appendChild(s);
  }

  function forget() {
    window['ga-disable-' + id] = true;
    if (loaded) gtag('consent', 'update', { analytics_storage: 'denied' });
    // Delete the cookies of Google Analytics on this host and its parent domain.
    var host = location.hostname;
    var domains = ['', host, '.' + host, '.' + host.split('.').slice(-2).join('.')];
    document.cookie.split(';').forEach(function (c) {
      var name = c.split('=')[0].trim();
      if (name.indexOf('_ga') !== 0) return;
      domains.forEach(function (d) {
        document.cookie = name + '=; Max-Age=0; path=/' + (d ? '; domain=' + d : '');
      });
    });
  }

  function choose(value) {
    try { localStorage.setItem(key, value); } catch (e) { /* the choice holds for this page */ }
    banner.hidden = true;
    if (value === 'granted') load(); else forget();
  }

  banner.addEventListener('click', function (e) {
    var value = e.target.dataset && e.target.dataset.consent;
    if (value) choose(value);
  });

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href$="#cookie-settings"]');
    if (!a) return;
    e.preventDefault();
    banner.hidden = false;
    banner.querySelector('button').focus();
  });

  // The notice of the old LoveIt banner is not needed anymore.
  document.cookie = 'cookieconsent_status=; Max-Age=0; path=/';

  var choice = get();
  if (choice === 'granted') load();
  else if (choice !== 'denied') banner.hidden = false;
})();
