/* Campaign Owl marketing-site cookie consent banner.
 *
 * Pre-built and inert. Drops in vanilla JS, no framework needed. Stays
 * dormant until you register at least one optional tag (GA4, LinkedIn
 * Insight Tag, etc) via cookieConsent.init({ tags: [...] }). With zero
 * tags registered, no banner ever shows — the script is a no-op.
 *
 * When you ARE ready to add a tag:
 *
 *   <script src="cookie-consent.js"></script>
 *   <script>
 *     cookieConsent.init({
 *       tags: [
 *         {
 *           name: 'Google Analytics 4',
 *           load: function () {
 *             // Whatever code loads your GA4 script + sends the first pageview.
 *             var s = document.createElement('script');
 *             s.async = true;
 *             s.src = 'https://www.googletagmanager.com/gtag/js?id=G-XXXXXXXXXX';
 *             document.head.appendChild(s);
 *             window.dataLayer = window.dataLayer || [];
 *             function gtag(){ dataLayer.push(arguments); }
 *             gtag('js', new Date());
 *             gtag('config', 'G-XXXXXXXXXX');
 *           }
 *         },
 *         // { name: 'LinkedIn Insight Tag', load: function () { ... } },
 *       ],
 *     });
 *   </script>
 *
 * The banner appears on first visit until the user picks Accept or
 * Reject. Choice is persisted in localStorage. To let the user change
 * their mind, drop a button anywhere with onclick="cookieConsent.reopen()"
 * (e.g. in the privacy policy footer).
 *
 * Each choice also sends a 'cookie-consent-change' event on window, with
 * 'granted' or 'denied' as its detail. attribution.js starts or deletes what
 * it stores from that, so load both scripts on any page that uses it.
 *
 * reCAPTCHA cookies are NOT covered here — they're security cookies,
 * exempt from PECR consent. Disclosed in privacy.html for transparency.
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'cookie_consent';
  var STORAGE_TS_KEY = 'cookie_consent_at';

  // When the banner started to say that Accept covers sharing data with Google
  // for advertising. An older Accept agreed to less, so it is dropped and the
  // banner asks again. Same date as the app (src/lib/analytics/consent.ts) and
  // the two thank-you pages.
  var WORDING_SINCE = '2026-12-16T20:00:00.000Z';
  try {
    if (localStorage.getItem(STORAGE_KEY) === 'granted' && (localStorage.getItem(STORAGE_TS_KEY) || '') < WORDING_SINCE) {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(STORAGE_TS_KEY);
    }
  } catch (e) {}

  var registeredTags = [];
  var initialised = false;


  // Consent Mode v2 upgrade. The Google tag loads on every page with all
  // consent DEFAULTED TO DENIED (see the gtag snippet in each page head);
  // this call flips it to granted. It must run on EVERY page view for an
  // accepted visitor - Consent Mode state is per page load, not persisted
  // by Google - which is why decide() calls it too, not just the Accept
  // click. This call being missing is why campaignowl.co.uk sent no
  // reportable GA4 traffic while the tag was provably on the page (found
  // 2026-08-25: accepting visitors stayed analytics_storage denied, so
  // hits carried no client id and GA4 reports showed only the app).
  function grantConsentUpgrade() {
    if (typeof window.gtag === 'function') {
      window.gtag('consent', 'update', {
        ad_storage: 'granted',
        ad_user_data: 'granted',
        ad_personalization: 'granted',
        analytics_storage: 'granted'
      });
    }
  }

  // Google Analytics leaves out anything sent before Accept, so send this page
  // again, plus the page's key event if it has one (checklist-sent.html).
  function resendAfterAccept() {
    if (typeof window.gtag !== 'function') return;
    window.gtag('event', 'page_view');
    if (typeof window.coKeyEvent === 'function') window.coKeyEvent();
  }

  function announce(choice) {
    try { window.dispatchEvent(new CustomEvent('cookie-consent-change', { detail: choice })); } catch (e) {}
  }

  function applyAccept() {
    var alreadyAccepted = currentChoice() === 'granted';
    try { localStorage.setItem(STORAGE_KEY, 'granted'); } catch (e) {}
    try { localStorage.setItem(STORAGE_TS_KEY, new Date().toISOString()); } catch (e) {}
    hideBanner();
    grantConsentUpgrade();
    loadAllTags();
    if (!alreadyAccepted) resendAfterAccept();
    announce('granted');
  }

  function applyReject() {
    try { localStorage.setItem(STORAGE_KEY, 'denied'); } catch (e) {}
    try { localStorage.setItem(STORAGE_TS_KEY, new Date().toISOString()); } catch (e) {}
    hideBanner();
    // Do not load tags. Someone withdrawing had already accepted on this
    // page, so turn Google's consent back off as well.
    if (typeof window.gtag === 'function') {
      window.gtag('consent', 'update', {
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
        analytics_storage: 'denied'
      });
    }
    announce('denied');
  }

  function loadAllTags() {
    for (var i = 0; i < registeredTags.length; i++) {
      try {
        registeredTags[i].load();
      } catch (err) {
        // Tag failures must never break the page.
        if (window.console && console.warn) {
          console.warn('[cookie-consent] tag "' + registeredTags[i].name + '" failed to load:', err);
        }
      }
    }
  }

  function currentChoice() {
    try { return localStorage.getItem(STORAGE_KEY); } catch (e) { return null; }
  }

  function showBanner() {
    if (document.getElementById('cc-banner')) return;
    var html =
      '<div id="cc-banner" role="dialog" aria-live="polite" aria-label="Cookie consent" ' +
      'style="position:fixed;left:0;right:0;bottom:0;z-index:9999;' +
      'background:#fffdf8;border-top:1px solid #eee5d6;color:#5c5344;box-shadow:0 -4px 24px rgba(31,26,18,0.08);' +
      'font-family:DM Sans,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;' +
      'box-shadow:0 -4px 24px rgba(0,0,0,0.5)">' +
        '<div style="max-width:1100px;margin:0 auto;padding:18px 24px;' +
        'display:flex;flex-direction:column;gap:14px">' +
          '<div>' +
            '<p style="font-weight:700;color:#1f1a12;font-size:14px;margin:0 0 6px">Cookies</p>' +
            '<p style="font-size:13px;line-height:1.6;margin:0">' +
              'We\'d like to use optional cookies for analytics and advertising. They show us how Campaign Owl is found and used, and let us share data about your visit with Google to measure our ads and show you ads that are more relevant to you. ' +
              'Essential security cookies (for the contact form) are always on. ' +
              '<a href="/privacy.html" style="color:#b45309;text-decoration:underline">Read our privacy policy</a>.' +
            '</p>' +
          '</div>' +
          '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
            '<button id="cc-reject" type="button" ' +
            'style="flex:1;min-width:140px;padding:10px 14px;border:1px solid #2a2a2a;' +
            'background:transparent;color:#1f1a12;border:1px solid #eee5d6 !important;font-size:13px;font-weight:600;' +
            'border-radius:8px;cursor:pointer;font-family:inherit">Reject optional</button>' +
            '<button id="cc-accept" type="button" ' +
            'style="flex:1;min-width:140px;padding:10px 14px;border:1px solid #2a2a2a;' +
            'background:transparent;color:#1f1a12;border:1px solid #eee5d6 !important;font-size:13px;font-weight:600;' +
            'border-radius:8px;cursor:pointer;font-family:inherit">Accept all</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    var wrap = document.createElement('div');
    wrap.innerHTML = html;
    document.body.appendChild(wrap.firstChild);
    document.getElementById('cc-accept').addEventListener('click', applyAccept);
    document.getElementById('cc-reject').addEventListener('click', applyReject);
  }

  function hideBanner() {
    var el = document.getElementById('cc-banner');
    if (el && el.parentNode) el.parentNode.removeChild(el);
  }

  function decide() {
    var choice = currentChoice();
    if (choice === 'granted') {
      // Returning visitor who already accepted: re-upgrade Consent Mode
      // (per page load) and load any registered tags, no banner needed.
      grantConsentUpgrade();
      if (registeredTags.length > 0) loadAllTags();
      return;
    }
    if (choice === 'denied') {
      // Returning visitor who already rejected. Do nothing.
      return;
    }
    // No prior choice → show banner. Even with zero tags currently
    // registered, we still surface the choice so the user's preference
    // is captured for whenever optional tags get added.
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', showBanner);
    } else {
      showBanner();
    }
  }

  window.cookieConsent = {
    init: function (config) {
      if (initialised) return;
      initialised = true;
      registeredTags = (config && config.tags) || [];
      decide();
    },
    // Programmatically re-open the banner so users can change their mind.
    // Wire into a privacy-page button: onclick="cookieConsent.reopen()".
    reopen: function () {
      // The current choice stands until they pick again, as in the app.
      hideBanner();
      showBanner();
    },
    // Diagnostic accessor — useful when debugging in the browser console.
    state: function () {
      return {
        choice: currentChoice(),
        tagsRegistered: registeredTags.length,
      };
    },
  };
})();
