/* Runs before the page is drawn: the signature curtain plays on a first visit and on a refresh, but not every time
   someone comes back to Home from another page in the same tab. A tap, a key or a scroll skips it. */
(function () {
  var h = document.documentElement, on = ['pointerdown', 'keydown', 'wheel', 'touchmove'];
  function skip() { h.classList.add('no-intro'); on.forEach(function (e) { removeEventListener(e, skip); }); }
  try {
    var n = performance.getEntriesByType('navigation')[0];
    if (sessionStorage.getItem('intro') && !(n && n.type === 'reload')) return skip();
    sessionStorage.setItem('intro', '1');
  } catch (e) { return skip(); }
  on.forEach(function (e) { addEventListener(e, skip, { passive: true }); });
})();
