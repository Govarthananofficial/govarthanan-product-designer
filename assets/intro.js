/* Runs before the page is drawn: the signature curtain plays on a first visit and on a refresh, but not every time
   someone comes back to Home from another page in the same tab. Until the full name is written and the curtain has
   lifted, taps, scrolling and keys do nothing. */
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
  addEventListener('load', function () { setTimeout(free, 4500); });      // never stay locked if the animation cannot run
})();
