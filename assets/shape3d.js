/* Loader for the 3D drawings on the black sections. The three.js bundle (assets/shape3d.bundle.js) is only fetched on a page
   that has them, and only when one is about to come into view, so it never slows the first screen. If WebGL is not available
   the drawing is simply left out; the words stand on their own. */
(function () {
  'use strict';
  var boxes = [].slice.call(document.querySelectorAll('.stmt-3d'));
  if (!boxes.length) return;
  var loading = null;
  function load() { return loading || (loading = import('/assets/shape3d.bundle.js')); }
  function start(box) { load().then(function (m) { m.mount(box); }).catch(function () { /* decorative only */ }); }
  if (!('IntersectionObserver' in window)) { boxes.forEach(start); return; }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); start(e.target); } });
  }, { rootMargin: '700px 0px' });
  boxes.forEach(function (b) { io.observe(b); });
})();
