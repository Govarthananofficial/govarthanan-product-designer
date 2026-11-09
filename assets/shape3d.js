/* Loader for the WebGL pieces: the 3D drawings in the black sections and beside the intro text (.stmt-3d). Nothing is fetched until one of them is about to come into view, so the first screen stays fast.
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

  // Spline is heavy: weaker or battery-saving devices, phones and tablets get the lighter three.js drawing instead
  var weak = (navigator.connection && navigator.connection.saveData) || (navigator.deviceMemory && navigator.deviceMemory < 8) ||
    (navigator.hardwareConcurrency && navigator.hardwareConcurrency < 8) || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  var idle = window.requestIdleCallback || function (f) { return setTimeout(f, 200); };

  function spline(box) {
    var settled = false, timer = 0, v = null, away = 0, loaded = null, inView = false;
    function fallback() {
      if (settled) return; settled = true; clearTimeout(timer);
      unmount(); box.setAttribute('data-source', 'three'); three(box);
    }
    function ok() { if (settled) return; settled = true; clearTimeout(timer); box.setAttribute('data-ready', ''); }
    function hideBadge(el) { if (el.shadowRoot && !el.shadowRoot.querySelector('style[data-nobadge]')) { var st = document.createElement('style'); st.setAttribute('data-nobadge', ''); st.textContent = '#logo{display:none !important}'; el.shadowRoot.appendChild(st); } }
    function unmount() { if (v) { v.remove(); v = null; } }
    function mount() {
      if (v || box.getAttribute('data-source') === 'three') return;
      loaded = loaded || import(SPLINE_JS);
      loaded.then(function () {
        if (v || box.getAttribute('data-source') === 'three') return;
        var el = document.createElement('spline-viewer'); v = el;
        el.setAttribute('url', box.getAttribute('data-spline')); el.setAttribute('loading-anim-type', 'none'); el.setAttribute('aria-hidden', 'true');
        box.appendChild(el); box.setAttribute('data-source', 'spline');
        hideBadge(el); el.addEventListener('load-complete', function () { hideBadge(el); }); setTimeout(function () { hideBadge(el); }, 500); setTimeout(function () { hideBadge(el); }, 2500);
        el.addEventListener('load-complete', ok);
        if (!settled) timer = setTimeout(function () { var c = el.shadowRoot && el.shadowRoot.querySelector('canvas'); if (c && c.width > 0) ok(); else fallback(); }, 16000);
      }).catch(fallback);
    }
    // the orb follows the pointer anywhere inside its black section
    var sec = box.closest('.stmt') || box;
    sec.addEventListener('pointermove', function (e) {
      if (!v || (e.pointerType && e.pointerType !== 'mouse') || box.contains(e.target)) return;
      var c = v.shadowRoot && v.shadowRoot.querySelector('canvas'); if (!c) return;
      var init = { bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY, screenX: e.screenX, screenY: e.screenY, pointerType: 'mouse', pointerId: 1, isPrimary: true, view: window };
      c.dispatchEvent(new PointerEvent('pointermove', init)); c.dispatchEvent(new MouseEvent('mousemove', init));
    }, { passive: true });
    // running only while it can be seen: removed after it has been off screen for a moment, started again when it comes back
    new IntersectionObserver(function (es) {
      inView = es[0].isIntersecting;
      if (inView) { clearTimeout(away); idle(mount, { timeout: 1000 }); }
      else { clearTimeout(away); away = setTimeout(function () { if (!settled) return; unmount(); }, 1500); }
    }, { rootMargin: '250px 0px' }).observe(box);
    document.addEventListener('visibilitychange', function () { if (document.hidden) { if (settled) unmount(); } else if (inView) mount(); });
  }

  function start(el) {
    if (el.hasAttribute('data-spline') && !reduce && !weak) spline(el); else three(el);
  }
  var all = boxes.concat(mark ? [mark] : []);
  if (!('IntersectionObserver' in window)) { all.forEach(start); return; }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); start(e.target); } });
  }, { rootMargin: '350px 0px' });
  all.forEach(function (b) { io.observe(b); });
})();
