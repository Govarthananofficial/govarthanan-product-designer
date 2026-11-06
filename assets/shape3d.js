/* Loader for the WebGL pieces: the 3D drawings in the black sections and beside the intro text (.stmt-3d), and the large name in
   the footer (.foot-mark). The three.js bundle (assets/shape3d.bundle.js) is only fetched when one of them is about to come into
   view, so it never slows the first screen. Without WebGL the drawings are left out and the footer name stays plain text. */
(function () {
  'use strict';
  var boxes = [].slice.call(document.querySelectorAll('.stmt-3d'));
  var mark = document.querySelector('.foot-mark');
  if (!boxes.length && !mark) return;
  var loading = null;
  function load() { return loading || (loading = import('/assets/shape3d.bundle.js')); }
  function start(el) {
    load().then(function (m) { if (el.classList.contains('foot-mark')) m.mountWordmark(el); else m.mount(el); }).catch(function () { /* decorative only */ });
  }
  var all = boxes.concat(mark ? [mark] : []);
  if (!('IntersectionObserver' in window)) { all.forEach(start); return; }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); start(e.target); } });
  }, { rootMargin: '700px 0px' });
  all.forEach(function (b) { io.observe(b); });
})();
