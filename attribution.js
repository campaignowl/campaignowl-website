/*
 * First-touch attribution hand-off to the app (2026-08-27; only after
 * cookies are accepted since 2026-12-16).
 *
 * The app records where each signup came from, but it can only see the
 * referrer of the LAST hop — and for site visitors that is always
 * campaignowl.co.uk, which hides the channel that actually brought them
 * (LinkedIn, Google, a newsletter). So once a visitor ACCEPTS on the cookie
 * banner we remember the true source (utm params, gclid, or the referrer
 * host), keep it for 90 days in localStorage, and add it to every link into
 * app.campaignowl.com, under our own co_ names (never utm tags). The Google ad click ID is kept the same way, under its
 * own key because the LATEST ad click counts, not the first (2026-12-17).
 *
 * Until they accept, nothing here is stored, sent or added to a link.
 * Ignoring the banner counts as no. Rejecting, or withdrawing later, deletes
 * what was stored. Needs cookie-consent.js on the same page, which sends
 * 'cookie-consent-change' when the visitor chooses.
 */
(function () {
  var KEY = 'co_first_touch';
  var CLICK_KEY = 'co_ad_click';
  var CONSENT_KEY = 'cookie_consent'; // written by cookie-consent.js
  var MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000;
  // Markers so each event is sent once per browser session.
  var SESSION_KEYS = ['co_visit_sent', 'co_pricing_seen', 'co_sections_seen'];
  var APP_HOST = 'app.campaignowl.com';

  function hostOf(url) {
    try { return new URL(url).hostname.toLowerCase().replace(/^www\./, ''); } catch (e) { return ''; }
  }

  // s/m/c/n = source, medium, campaign, content; i = 1 when the source is our
  // guess rather than a real utm tag; p = landing page, r = referrer, t = when.
  function derive() {
    var ft = source();
    var ref = '';
    try {
      var u = new URL(document.referrer);
      // No query string: a linking page's address can hold private details.
      if (u.hostname.indexOf('campaignowl') === -1) ref = (u.origin + u.pathname).slice(0, 200);
    } catch (e) {}
    ft.n = (new URLSearchParams(window.location.search).get('utm_content') || '').trim().slice(0, 100);
    ft.p = 'campaignowl.co.uk' + window.location.pathname.slice(0, 180);
    ft.r = ref;
    ft.t = new Date().toISOString();
    return ft;
  }

  function source() {
    var p = new URLSearchParams(window.location.search);
    var src = (p.get('utm_source') || '').trim().toLowerCase();
    var med = (p.get('utm_medium') || '').trim().toLowerCase();
    var camp = (p.get('utm_campaign') || '').trim();
    if (src) return { s: src, m: med || 'referral', c: camp, i: 0 };
    if (p.get('gclid')) return { s: 'google', m: 'cpc', c: camp, i: 1 };
    var host = hostOf(document.referrer);
    if (!host || host.indexOf('campaignowl') !== -1) return { s: 'website', m: 'direct', c: '', i: 1 };
    if (/(^|\.)(linkedin\.com|lnkd\.in)$/.test(host)) return { s: 'linkedin', m: 'social', c: '', i: 1 };
    if (/(^|\.)(twitter\.com|x\.com|t\.co)$/.test(host)) return { s: 'x', m: 'social', c: '', i: 1 };
    if (/(^|\.)(facebook\.com|instagram\.com)$/.test(host)) return { s: 'meta', m: 'social', c: '', i: 1 };
    if (/(^|\.)reddit\.com$/.test(host)) return { s: 'reddit', m: 'social', c: '', i: 1 };
    if (/(^|\.)(youtube\.com|youtu\.be)$/.test(host)) return { s: 'youtube', m: 'social', c: '', i: 1 };
    if (/(^|\.)(google\.[a-z.]+|bing\.com|duckduckgo\.com)$/.test(host)) return { s: host.split('.')[0], m: 'organic', c: '', i: 1 };
    return { s: host, m: 'referral', c: '', i: 1 };
  }

  function load() {
    try {
      var saved = JSON.parse(localStorage.getItem(KEY) || 'null');
      // First touch wins for 90 days, then the next visit starts afresh.
      if (saved && saved.s && Date.now() - Date.parse(saved.t) < MAX_AGE_MS) return saved;
    } catch (e) {}
    var ft = derive();
    try { localStorage.setItem(KEY, JSON.stringify(ft)); } catch (e) {}
    return ft;
  }

  // The Google ad click, as "type.id.time", for the app to read from co_click
  // (src/lib/attribution/ad-click.ts there checks it). Kept for 90 days from
  // the click. Reloading the same ad link keeps the original time.
  function adClick() {
    var saved = '';
    try {
      saved = localStorage.getItem(CLICK_KEY) || '';
      if (saved && !(Date.now() - Number(saved.split('.')[2]) < MAX_AGE_MS)) {
        saved = '';
        localStorage.removeItem(CLICK_KEY);
      }
      var p = new URLSearchParams(window.location.search);
      var types = ['gclid', 'gbraid', 'wbraid'];
      for (var i = 0; i < types.length; i++) {
        var id = p.get(types[i]) || '';
        if (!/^[\w-]{10,250}$/.test(id)) continue;
        if (saved.split('.')[1] !== id) {
          saved = types[i] + '.' + id + '.' + Date.now();
          localStorage.setItem(CLICK_KEY, saved);
        }
        break;
      }
    } catch (e) {}
    return saved;
  }

  function wipe() {
    try { localStorage.removeItem(KEY); localStorage.removeItem(CLICK_KEY); } catch (e) {}
    try {
      sessionStorage.removeItem(KEY); // where it was kept before 2026-12-16
      for (var i = 0; i < SESSION_KEYS.length; i++) sessionStorage.removeItem(SESSION_KEYS[i]);
    } catch (e) {}
  }

  // What each link was before we added to it, to put back on withdrawal.
  var originals = [];
  function undecorate() {
    for (var i = 0; i < originals.length; i++) originals[i].el.setAttribute('href', originals[i].href);
    originals = [];
  }

  function decorate(ft) {
    var click = adClick();
    var links = document.querySelectorAll('a[href*="' + APP_HOST + '"]');
    for (var i = 0; i < links.length; i++) {
      try {
        var u = new URL(links[i].getAttribute('href'), window.location.href);
        if (u.hostname !== APP_HOST) continue;
        var tagged = !!u.searchParams.get('utm_source') || !!u.searchParams.get('co_source'); // hand-written tags win
        if (tagged && !click) continue;
        originals.push({ el: links[i], href: links[i].getAttribute('href') });
        if (click) u.searchParams.set('co_click', click);
        if (tagged) { links[i].setAttribute('href', u.toString()); continue; }
        // Our own names, not utm tags (2026-12-21): Google Analytics reads utm
        // tags too, and counted every click through to the app as a new
        // visit from that source. The app reads these in
        // src/lib/attribution/first-touch.ts.
        u.searchParams.set('co_source', ft.s);
        u.searchParams.set('co_medium', ft.m);
        if (ft.c) u.searchParams.set('co_campaign', ft.c);
        // The app treats the source as a guess when told so, and reads the
        // first page, referrer and time from here (src/lib/attribution).
        if (ft.i) u.searchParams.set('co_inferred', '1');
        u.searchParams.set('co_landing', ft.p);
        if (ft.r) u.searchParams.set('co_referrer', ft.r);
        u.searchParams.set('co_at', ft.t);
        // The campaign's own utm_content, else which button on the site sent
        // them — free extra signal.
        var label = ft.n || (links[i].textContent || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
        if (label) u.searchParams.set('co_button', label);
        links[i].setAttribute('href', u.toString());
      } catch (e) {}
    }
  }

  // Funnel step 0: one anonymous beacon per browser session so the app's
  // /admin funnel can start at 'Visited the website'. Accepted visitors only. text/plain body =
  // no CORS preflight; sendBeacon survives navigation. No cookies, no PII.
  function beacon() {
    var ft = active;
    var KEY_SENT = 'co_visit_sent';
    try { if (sessionStorage.getItem(KEY_SENT)) return; } catch (e) {}
    var payload = JSON.stringify({ s: ft.s, m: ft.m, c: ft.c || null, p: location.pathname + location.search, r: document.referrer || null }); // the app drops click IDs from both
    var url = 'https://app.campaignowl.com/api/visit';
    try {
      if (navigator.sendBeacon) navigator.sendBeacon(url, new Blob([payload], { type: 'text/plain' }));
      else fetch(url, { method: 'POST', body: payload, headers: { 'Content-Type': 'text/plain' }, keepalive: true }).catch(function () {});
      sessionStorage.setItem(KEY_SENT, '1');
    } catch (e) {}
  }

  // Pricing signals (2026-09-21): one 'pricing_view' per session when the
  // pricing section scrolls into view, and a 'plan_click' per plan button.
  // Same endpoint, same first-touch, so /admin can line them up with the
  // funnel. Nothing here blocks the click — the link still navigates.
  function send(kind, content) {
    var ft = active;
    if (!ft) return; // consent withdrawn since this page loaded
    var payload = JSON.stringify({ k: kind, b: content, s: ft.s, m: ft.m, c: ft.c || null, p: location.pathname, r: document.referrer || null });
    var url = 'https://app.campaignowl.com/api/visit';
    try {
      if (navigator.sendBeacon) navigator.sendBeacon(url, new Blob([payload], { type: 'text/plain' }));
      else fetch(url, { method: 'POST', body: payload, headers: { 'Content-Type': 'text/plain' }, keepalive: true }).catch(function () {});
    } catch (e) {}
  }
  function pricing() {
    var section = document.getElementById('pricing');
    if (!section) return;
    var KEY_PV = 'co_pricing_seen';
    try {
      if (!sessionStorage.getItem(KEY_PV) && 'IntersectionObserver' in window) {
        var io = new IntersectionObserver(function (entries) {
          for (var j = 0; j < entries.length; j++) {
            if (entries[j].isIntersecting) {
              io.disconnect();
              if (!active) break;
              try { sessionStorage.setItem(KEY_PV, '1'); } catch (e) {}
              send('pricing_view', 'site');
              break;
            }
          }
        }, { threshold: 0.3 });
        io.observe(section);
      }
    } catch (e) {}
    var links = section.querySelectorAll('a[href*="' + APP_HOST + '"]');
    for (var i = 0; i < links.length; i++) {
      links[i].addEventListener('click', function (ev) {
        var el = ev.currentTarget;
        var card = el.closest ? el.closest('.pricing-grid > *') : null;
        var h = card ? card.querySelector('h3') : null;
        var plan = ((h && h.textContent) || el.textContent || 'plan').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
        send('plan_click', 'site:' + plan);
      });
    }
  }
  // Home-page engagement (2026-09-23): which sections a visitor actually
  // reaches, and which links into the app they click. One 'section_view'
  // per section per session; every click. Names come from the section's
  // id, else its section-label text, else its class — no markup changes.
  function slug(t) { return (t || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40); }
  function sectionName(el, i) {
    if (el.id) return el.id;
    var label = el.querySelector('.section-label');
    if (label && slug(label.textContent)) return slug(label.textContent);
    if (el.className && slug(el.className)) return slug(el.className.split(' ')[0]);
    return 'section-' + i;
  }
  function engagement() {
    var sections = document.querySelectorAll('section');
    if (!sections.length || !('IntersectionObserver' in window)) return;
    var seen = {};
    try { seen = JSON.parse(sessionStorage.getItem('co_sections_seen') || '{}'); } catch (e) {}
    var io = new IntersectionObserver(function (entries) {
      for (var j = 0; j < entries.length; j++) {
        if (!entries[j].isIntersecting || !active) continue;
        var el = entries[j].target;
        var name = el.getAttribute('data-co-section');
        io.unobserve(el);
        if (seen[name]) continue;
        seen[name] = 1;
        try { sessionStorage.setItem('co_sections_seen', JSON.stringify(seen)); } catch (e) {}
        send('section_view', name);
      }
    }, { threshold: 0.4 });
    for (var i = 0; i < sections.length; i++) {
      sections[i].setAttribute('data-co-section', sectionName(sections[i], i));
      io.observe(sections[i]);
    }
    var links = document.querySelectorAll('a[href*="' + APP_HOST + '"]');
    for (var k = 0; k < links.length; k++) {
      var inPricing = links[k].closest && links[k].closest('#pricing');
      if (inPricing) continue; // plan buttons already send plan_click
      links[k].addEventListener('click', function (ev) {
        var el = ev.currentTarget;
        var sec = el.closest ? el.closest('section') : null;
        var where = sec ? (sec.getAttribute('data-co-section') || 'page') : (el.closest && el.closest('nav') ? 'nav' : 'page');
        send('cta_click', where + ':' + (slug(el.textContent) || 'link'));
      });
    }
  }

  // The first touch while consent stands, else null. Everything that stores
  // or sends goes through it.
  var active = null;
  var watching = false;
  function whenReady(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }
  function granted() {
    if (active) return;
    active = load();
    beacon();
    whenReady(function () {
      if (!active) return;
      decorate(active);
      if (watching) return;
      watching = true;
      pricing();
      engagement();
    });
  }
  function notGranted() {
    active = null;
    undecorate();
    wipe();
  }
  function apply(choice) { if (choice === 'granted') granted(); else notGranted(); }

  var choice = null;
  try { choice = localStorage.getItem(CONSENT_KEY); } catch (e) {}
  apply(choice);
  window.addEventListener('cookie-consent-change', function (ev) { apply(ev.detail); });
  // The same choice made in another tab of this site.
  window.addEventListener('storage', function (ev) { if (ev.key === CONSENT_KEY) apply(ev.newValue); });
})();
