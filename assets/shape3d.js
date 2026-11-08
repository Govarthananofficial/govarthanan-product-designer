/* Loader for the WebGL pieces: the 3D drawings in the black sections and beside the intro text (.stmt-3d), and the large name in
   the footer (.foot-mark). Nothing is fetched until one of them is about to come into view, so the first screen stays fast.
   - The first black section shows a Spline scene (data-spline). It is loaded from Spline's own CDN, version pinned. If that
     cannot load (blocked, offline, no WebGL) or the visitor prefers reduced motion, the self-hosted three.js drawing is used instead.
   - The other drawings and the footer name come from the self-hosted three.js bundle (assets/shape3d.bundle.js). */
(function () {
  'use strict';
  var boxes = [].slice.call(document.querySelectorAll('.stmt-3d'));
  var mark = document.querySelector('.foot-mark');
  if (!boxes.length && !mark) return;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SPLINE_JS = 'https://cdn.spline.design/@splinetool/viewer@2.0.144/build/spline-viewer.js';
  var loading = null;
  function load() { return loading || (loading = import('/assets/shape3d.bundle.js')); }

  function three(el) {
    load().then(function (m) { if (el.classList.contains('foot-mark')) m.mountWordmark(el); else m.mount(el); }).catch(function () { /* decorative only */ });
  }

  function spline(box) {
    var settled = false, timer = 0;
    function fallback() {
      if (settled) return; settled = true; clearTimeout(timer);
      var v = box.querySelector('spline-viewer'); if (v) v.remove();
      box.setAttribute('data-source', 'three'); three(box);
    }
    function ok() { if (settled) return; settled = true; clearTimeout(timer); box.setAttribute('data-ready', ''); }
    import(SPLINE_JS).then(function () {
      var v = document.createElement('spline-viewer');
      v.setAttribute('url', box.getAttribute('data-spline')); v.setAttribute('loading-anim-type', 'none'); v.setAttribute('aria-hidden', 'true');
      box.appendChild(v); box.setAttribute('data-source', 'spline');
      // no "Built with Spline" badge (kept out of the scene on request)
      function hideBadge() { if (v.shadowRoot && !v.shadowRoot.querySelector('style[data-nobadge]')) { var st = document.createElement('style'); st.setAttribute('data-nobadge', ''); st.textContent = '#logo{display:none !important}'; v.shadowRoot.appendChild(st); } }
      hideBadge(); v.addEventListener('load-complete', hideBadge); setTimeout(hideBadge, 500); setTimeout(hideBadge, 2500);
      v.addEventListener('load-complete', ok);
      // the orb follows the pointer anywhere inside its black section (not only over the orb itself, and not outside the section)
      var sec = box.closest('.stmt') || box;
      sec.addEventListener('pointermove', function (e) {
        if (e.pointerType && e.pointerType !== 'mouse') return;
        if (box.contains(e.target)) return;                                  // over the orb: it already gets the real events
        var c = v.shadowRoot && v.shadowRoot.querySelector('canvas'); if (!c) return;
        var init = { bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY, screenX: e.screenX, screenY: e.screenY, pointerType: 'mouse', pointerId: 1, isPrimary: true, view: window };
        c.dispatchEvent(new PointerEvent('pointermove', init)); c.dispatchEvent(new MouseEvent('mousemove', init));
      }, { passive: true });
      // if the scene never reports in, check for its canvas; without one, use the three.js drawing
      timer = setTimeout(function () { var c = v.shadowRoot && v.shadowRoot.querySelector('canvas'); if (c && c.width > 0) ok(); else fallback(); }, 16000);
    }).catch(fallback);
  }

  function start(el) {
    if (el.hasAttribute('data-spline') && !reduce) spline(el); else three(el);
  }
  var all = boxes.concat(mark ? [mark] : []);
  if (!('IntersectionObserver' in window)) { all.forEach(start); return; }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); start(e.target); } });
  }, { rootMargin: '700px 0px' });
  all.forEach(function (b) { io.observe(b); });
})();
