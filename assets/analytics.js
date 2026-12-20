/* Analytics and consent: Google Tag Manager, Google Analytics 4 and Microsoft Clarity.

   Paste the three IDs below. A blank ID turns that tool off; with all three blank this file does nothing and no
   banner appears. Nothing loads, and no cookie is set, until the visitor presses Accept.

     gtm      GTM-XXXXXXX     Tag Manager container
     ga4      G-XXXXXXXXXX    GA4 measurement ID (Admin > Data streams)
     clarity  xxxxxxxxxx      Clarity project ID (Settings > Overview)

   GA4 route: the GTM container already carries the GA4 tag (it is the "Google tag" container Analytics created, which
   Google manages), so leave `ga4` blank. Filling both `gtm` and `ga4` for the same property counts every page view twice.

   Events (also pushed to dataLayer for GTM): resume_download, email_click, phone_click, contact_open, generate_lead. */
(function () {
  'use strict';
  var IDS = { gtm: 'GTM-5C5DPLLD', ga4: '', clarity: 'z8v4djfz4t' };

  var KEY = 'consent:v1', d = document, w = window;
  if (!IDS.gtm && !IDS.ga4 && !IDS.clarity) { hideSettingsLink(); return; }

  w.dataLayer = w.dataLayer || [];
  function gtag() { w.dataLayer.push(arguments); }

  // Consent Mode v2: everything denied until the visitor says otherwise
  gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' });

  var loaded = false, injected = false, banner = null;

  function read() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function write(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }

  function script(src) { var s = d.createElement('script'); s.async = true; s.src = src; d.head.appendChild(s); }

  function load() {
    if (loaded) return; loaded = true;
    gtag('consent', 'update', { analytics_storage: 'granted' });
    if (injected) return; injected = true;           // the scripts go in once, even after Decline then Accept
    if (IDS.gtm || IDS.ga4) gtag('js', new Date());   // the start signal Google's own install snippet sends
    if (IDS.gtm) {
      w.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
      script('https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(IDS.gtm));
    }
    if (IDS.ga4) {
      gtag('config', IDS.ga4);
      script('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(IDS.ga4));
    }
    if (IDS.clarity) {
      w.clarity = w.clarity || function () { (w.clarity.q = w.clarity.q || []).push(arguments); };
      script('https://www.clarity.ms/tag/' + encodeURIComponent(IDS.clarity));
      w.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' });
    }
  }

  function unload() {                                  // a later Decline: stop sending; tags already on the page go quiet
    gtag('consent', 'update', { analytics_storage: 'denied' });
    if (w.clarity) w.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' });
    loaded = false;
    if (IDS.ga4) w['ga-disable-' + IDS.ga4] = true;
  }

  function choose(value) {
    write(value);
    if (value === 'granted') { if (IDS.ga4) w['ga-disable-' + IDS.ga4] = false; load(); } else unload();
    closeBanner();
  }

  /* ── banner ── */
  function toolNames() {
    var names = [];
    if (IDS.gtm || IDS.ga4) names.push('Google Analytics');
    if (IDS.clarity) names.push('Microsoft Clarity');
    return names.join(' and ');
  }

  function openBanner() {
    if (banner) return;
    banner = d.createElement('div');
    banner.className = 'consent';
    banner.setAttribute('role', 'dialog');
    banner.setAttribute('aria-label', 'Analytics cookies');
    banner.innerHTML =
      '<p class="consent-text">I use ' + toolNames() + ' to see which pages get read. They set cookies. ' +
      'Accept or decline; the site works the same either way. <a class="link" href="/privacy/">Privacy policy</a></p>' +
      '<div class="consent-actions"><button type="button" class="btn" data-consent="granted">Accept</button>' +
      '<button type="button" class="btn btn-ghost" data-consent="denied">Decline</button></div>';
    d.body.appendChild(banner);
    banner.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-consent]');
      if (b) choose(b.getAttribute('data-consent'));
    });
    banner.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeBanner(); });
  }
  function closeBanner() { if (banner && banner.parentNode) banner.parentNode.removeChild(banner); banner = null; }

  function hideSettingsLink() {
    var run = function () { [].forEach.call(d.querySelectorAll('[data-consent-wrap]'), function (n) { n.hidden = true; }); };
    if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', run); else run();
  }

  /* ── events ── */
  function track(name, params) {
    if (!loaded) return;
    var p = params || {};
    if (IDS.ga4 || IDS.gtm) gtag('event', name, p);   // reaches GA4 through Google's tag, also when Google manages the container
    var o = { event: name }; for (var k in p) o[k] = p[k];
    w.dataLayer.push(o);
    if (w.clarity) w.clarity('event', name);
  }

  d.addEventListener('contact:open', function () { track('contact_open'); });
  d.addEventListener('contact:sent', function () { track('generate_lead', { method: 'contact_popup' }); });

  d.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var href = a.getAttribute('href') || '';
    if (/\.pdf($|\?)/i.test(href)) track('resume_download', { file_name: href.split('/').pop() });
    else if (href.indexOf('mailto:') === 0) track('email_click', { link_text: (a.textContent || '').trim() });
    else if (href.indexOf('tel:') === 0) track('phone_click', { link_text: (a.textContent || '').trim() });
  }, true);                                            // capture: the site's own handlers may stop a click

  /* ── start ── */
  function start() {
    d.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('[data-consent-open]')) openBanner();
    });
    var saved = read();
    if (saved === 'granted') load(); else if (saved !== 'denied') setTimeout(openBanner, 8000);   // the first screen stays clear; the banner arrives after a few seconds
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start); else start();
})();
