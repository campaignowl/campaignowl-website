// Launch switch, 09:00 UK time on Monday 4 January 2027: the free audit is
// called the Health Check from then on. Decided by the visitor's clock.
// On a local copy only, add ?launch=1 to see the page as it will be.
(function () {
  // PREVIEW BRANCH ONLY: a Vercel preview address counts as a local copy, so
  // ?launch=1 works there too. Never merge this line into main.
  var local = location.hostname === 'localhost' || location.hostname === '127.0.0.1' || /\.vercel\.app$/.test(location.hostname)
  try { if (local && /[?&]launch=1/.test(location.search)) sessionStorage.setItem('co_launch', '1') } catch (e) {}
  var forced = false
  try { forced = local && sessionStorage.getItem('co_launch') === '1' } catch (e) {}
  window.coLaunched = forced || Date.now() >= Date.parse('2027-01-04T09:00:00Z')
  if (!window.coLaunched) return
  function run() {
    var links = document.querySelectorAll('a[href$="/free-audit"]')
    for (var i = 0; i < links.length; i++) if (links[i].textContent.trim() === 'Free audit') links[i].textContent = 'Free Health Check'
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run()
})();
