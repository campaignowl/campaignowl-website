// Seasonal owl: a small mark on the header logo and the browser-tab icon on a
// few dates a year, the same dates and marks as the app. Decided by the
// visitor's own calendar day. Most of the year this does nothing, and if it
// fails or JavaScript is off the normal owl stays. Header logo and tab icon
// only: never the hero, product pictures or the social share image.
// On a local copy only, add ?season=christmas (or new_year, valentines,
// st_patricks, easter, halloween, black_friday) to see one.
(function () {
  function easterSunday(year) {
    var a = year % 19, b = Math.floor(year / 100), c = year % 100
    var d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25)
    var g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30
    var i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7
    var m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114
    return [Math.floor(n / 31), (n % 31) + 1]
  }
  // Black Friday: the day after the fourth Thursday of November.
  function blackFriday(year) {
    var firstWeekday = new Date(Date.UTC(year, 10, 1)).getUTCDay()
    return 1 + ((4 - firstWeekday + 7) % 7) + 21 + 1
  }
  function seasonFor(date) {
    var y = date.getFullYear()
    function dayNo(month, day) { return Date.UTC(y, month - 1, day) / 86400000 }
    var today = dayNo(date.getMonth() + 1, date.getDate())
    function within(from, to) { return today >= from && today <= to }
    if (within(dayNo(12, 1), dayNo(12, 30))) return 'christmas'
    if (within(dayNo(12, 31), dayNo(12, 31)) || within(dayNo(1, 1), dayNo(1, 3))) return 'new_year'
    if (within(dayNo(2, 12), dayNo(2, 14))) return 'valentines'
    if (within(dayNo(3, 16), dayNo(3, 17))) return 'st_patricks'
    var es = easterSunday(y), easter = dayNo(es[0], es[1])
    if (within(easter - 2, easter + 1)) return 'easter'
    if (within(dayNo(10, 25), dayNo(10, 31))) return 'halloween'
    var friday = dayNo(11, blackFriday(y))
    if (within(friday - 4, friday + 3)) return 'black_friday'
    return null
  }

  // Corner badges: background, icon colour, and the icon drawn on a 24 by 24 grid.
  var BADGES = {
    new_year: ['#fef3c7', '#92400e', '<path d="M5.8 11.3 2 22l10.7-3.79"/><path d="M4 3h.01"/><path d="M22 8h.01"/><path d="M15 2h.01"/><path d="M22 20h.01"/><path d="m22 2-2.24.75a2.9 2.9 0 0 0-1.96 3.12c.1.86-.57 1.63-1.45 1.63h-.38c-.86 0-1.6.6-1.76 1.44L14 10"/><path d="m22 13-.82-.33c-.86-.34-1.82.2-1.98 1.11c-.11.7-.72 1.22-1.43 1.22H17"/><path d="m11 2 .33.82c.34.86-.2 1.82-1.11 1.98C9.52 4.9 9 5.52 9 6.23V7"/><path d="M11 13c1.93 1.93 2.83 4.17 2 5-.83.83-3.07-.07-5-2-1.93-1.93-2.83-4.17-2-5 .83-.83 3.07.07 5 2Z"/>'],
    valentines: ['#fff1f2', '#be123c', '<path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"/>'],
    st_patricks: ['#ecfdf5', '#047857', '<path d="M16.17 7.83 2 22"/><path d="M4.02 12a2.827 2.827 0 1 1 3.81-4.17A2.827 2.827 0 1 1 12 4.02a2.827 2.827 0 1 1 4.17 3.81A2.827 2.827 0 1 1 19.98 12a2.827 2.827 0 1 1-3.81 4.17A2.827 2.827 0 1 1 12 19.98a2.827 2.827 0 1 1-4.17-3.81A1 1 0 1 1 4 12"/><path d="m7.83 7.83 8.34 8.34"/>'],
    easter: ['#f5f3ff', '#6d28d9', '<path d="M12 2C8 2 4 8 4 14a8 8 0 0 0 16 0c0-6-4-12-8-12"/>'],
    halloween: ['#fff7ed', '#c2410c', '<path d="M9 10h.01"/><path d="M15 10h.01"/><path d="M12 2a8 8 0 0 0-8 8v12l3-3 2.5 2.5L12 19l2.5 2.5L17 19l3 3V10a8 8 0 0 0-8-8z"/>'],
    black_friday: ['#0B1630', '#ffffff', '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>']
  }
  // The Christmas hat, drawn on a 32 by 24 grid.
  var HAT = '<path d="M5 18C7 8 13 2 20 3c5 .7 8 4 9 9-3-2-5-2-6-1 1 2 2 4 2 7Z" fill="#dc2626"/><rect x="2" y="16" width="26" height="6.5" rx="3.25" fill="#fff" stroke="#e4e4e7" stroke-width=".75"/><circle cx="28.5" cy="13" r="3" fill="#fff" stroke="#e4e4e7" stroke-width=".75"/>'
  function iconSvg(badge) {
    return '<g fill="none" stroke="' + badge[1] + '" color="' + badge[1] + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + badge[2] + '</g>'
  }

  function markLogo(season) {
    var img = document.querySelector('nav img[src$="logo-512.png"], header img[src$="logo-512.png"]')
    var wrap
    if (img && img.parentNode) {
      wrap = document.createElement('span')
      wrap.style.cssText = 'position:relative;display:inline-flex;flex:none;line-height:0'
      img.parentNode.insertBefore(wrap, img)
      wrap.appendChild(img)
    } else {
      // A few pages show the owl as a small tile in the header, not the picture.
      wrap = document.querySelector('nav .nav-logo-icon, header .nav-logo-icon')
      if (!wrap) return
      wrap.style.position = 'relative'
      wrap.style.overflow = 'visible'
    }
    var mark = document.createElement('span')
    mark.setAttribute('aria-hidden', 'true')
    if (season === 'christmas') {
      mark.style.cssText = 'position:absolute;top:-8px;left:5px;width:22px;height:17px;transform:rotate(-6deg);pointer-events:none'
      mark.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 24" width="22" height="17">' + HAT + '</svg>'
    } else {
      var badge = BADGES[season]
      mark.style.cssText = 'position:absolute;right:-5px;bottom:-5px;width:18px;height:18px;border-radius:50%;display:flex;align-items:center;justify-content:center;pointer-events:none;box-shadow:0 0 0 2px #fff;background:' + badge[0]
      mark.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="10" height="10">' + iconSvg(badge) + '</svg>'
    }
    wrap.appendChild(mark)
  }

  function markTabIcon(season) {
    if (!window.fetch) return
    fetch('/favicon.svg').then(function (r) { return r.ok ? r.text() : null }).then(function (svg) {
      if (!svg || svg.indexOf('</svg>') === -1) return
      var extra
      if (season === 'christmas') {
        extra = '<g transform="translate(128,-6) scale(8)">' + HAT + '</g>'
      } else {
        var badge = BADGES[season]
        extra = '<circle cx="392" cy="392" r="104" fill="' + badge[0] + '" stroke="#fff" stroke-width="20"/><g transform="translate(320,320) scale(6)">' + iconSvg(badge) + '</g>'
      }
      var href = 'data:image/svg+xml,' + encodeURIComponent(svg.replace('</svg>', extra + '</svg>'))
      var old = document.querySelectorAll('link[rel="icon"]')
      for (var i = 0; i < old.length; i++) old[i].parentNode.removeChild(old[i])
      var link = document.createElement('link')
      link.rel = 'icon'; link.type = 'image/svg+xml'; link.href = href
      document.head.appendChild(link)
    }).catch(function () {})
  }

  try {
    var season = seasonFor(new Date())
    var local = location.hostname === 'localhost' || location.hostname === '127.0.0.1'
    var asked = local && /[?&]season=([a-z_]+)/.exec(location.search)
    if (asked) season = asked[1] === 'none' ? null : (asked[1] === 'christmas' || BADGES[asked[1]] ? asked[1] : season)
    if (!season) return
    var run = function () { try { markLogo(season) } catch (e) {} try { markTabIcon(season) } catch (e) {} }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run()
  } catch (e) {}
})();
