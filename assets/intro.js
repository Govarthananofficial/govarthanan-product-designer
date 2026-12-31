/* Runs before the page is drawn: the signature curtain plays on a first visit and on a refresh, but not every time
   someone comes back to Home from another page in the same tab. Until the full name is written and the curtain has
   lifted, taps, scrolling and keys do nothing. The number under the signature is the real loading progress of this page
   (pictures, fonts, scripts); the curtain lifts at 100. */
(function () {
  var h = document.documentElement, on = ['click', 'wheel', 'touchmove', 'keydown'];
  function off() { h.classList.add('no-intro'); }
  try {
    var n = performance.getEntriesByType('navigation')[0];
    if (sessionStorage.getItem('intro') && !(n && n.type === 'reload')) return off();
    sessionStorage.setItem('intro', '1');
  } catch (e) { return off(); }
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  function hold(e) { if (e.type === 'keydown' && (e.ctrlKey || e.metaKey || e.altKey || /^F\d/.test(e.key))) return; if (e.cancelable) e.preventDefault(); e.stopImmediatePropagation(); }
  function free() { on.forEach(function (t) { removeEventListener(t, hold, true); }); document.removeEventListener('animationend', done); }
  function done(e) { if (e.animationName === 'intro-lift') free(); }
  on.forEach(function (t) { addEventListener(t, hold, { capture: true, passive: false }); });
  document.addEventListener('animationend', done);

  // ── loading number ──
  var MIN = 2700, MAX = 8000, t0 = performance.now(), t1 = 0, dom = false, fonts = false, loaded = false, imgs = [], shown = 0, gone = false, el, bar;
  h.classList.add('intro-count');
  document.addEventListener('DOMContentLoaded', function () {
    dom = true;
    var saver = navigator.connection && navigator.connection.saveData;
    imgs = [].filter.call(document.images, function (i) { if (saver) return i.loading !== 'lazy'; i.loading = 'eager'; return true; });   // load the pictures further down now, behind the curtain
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fonts = true; }); else fonts = true;
  });
  addEventListener('load', function () { loaded = true; });
  function progress() {
    if (!dom) return Math.min(1, performance.getEntriesByType('resource').length / 18) * 0.25;      // styles, scripts and fonts: the first quarter
    var done = (dom ? 4 : 0) + (fonts ? 4 : 0) + (loaded ? 4 : 0);
    imgs.forEach(function (i) { if (i.complete) done++; });
    return 0.25 + 0.75 * done / (12 + imgs.length);
  }
  function open() { if (gone) return; gone = true; h.classList.add('intro-go'); setTimeout(free, 1600); }
  function tick() {
    if (gone) return;
    el = el || document.querySelector('.intro-n b'); if (el && !t1) t1 = performance.now();
    var t = performance.now(), goal = Math.min(t - t0 > MAX ? 1 : progress(), t1 ? (t - t1) / MIN : 0) * 100;      // not faster than the signature; a very slow connection is let in after 8 seconds
    if (goal > shown) shown = Math.min(goal, shown + Math.max(0.4, (goal - shown) * 0.14));
    bar = bar || document.querySelector('.intro-bar');
    if (el) { var n = String(Math.floor(shown)); if (el.textContent !== n) el.textContent = n; }
    if (bar) bar.style.transform = 'scaleX(' + shown / 100 + ')';
    if (shown >= 100) return setTimeout(open, 180);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  setTimeout(open, MAX + 4000);      // never stay closed, even if the page is in a background tab
})();
