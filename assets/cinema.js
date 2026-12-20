/* Cinematic layer for the home page: (1) a colour reveal that follows the pointer over the portrait,
   (2) a pinned four-beat chapter driven by scroll, (3) cards that tilt flat as they arrive.
   Off under reduced motion; the page works the same without it. */
(function () {
  'use strict';
  var d = document, root = d.documentElement, w = window;
  if (w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  root.classList.add('cine');
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };

  /* ── 1. hero colour reveal ── */
  [].forEach.call(d.querySelectorAll('[data-cutout]'), function (box) {
    var img = box.querySelector('img');
    if (!img) return;
    var cut = new Image(); cut.src = box.getAttribute('data-cutout');
    var cv = d.createElement('canvas'), ctx = cv.getContext('2d');
    var cur = d.createElement('span'); cur.className = 'rv-cursor'; cur.setAttribute('aria-hidden', 'true');
    cv.className = 'rv-canvas'; cv.setAttribute('aria-hidden', 'true');
    var layer = d.createElement('canvas'), lx = layer.getContext('2d'), sharp = d.createElement('canvas'), buf = d.createElement('canvas');
    var tint = null, comp = d.createElement('canvas'), W = 0, H = 0, dpr = 1, ready = false, raf = 0, on = false, userMoved = false;
    var tx = 0.5, ty = 0.45, x = 0.5, y = 0.45, vx = 0, vy = 0, rad = 0, radT = 0, trail = [];

    function build() {                                     /* the colour version of the person, drawn once per size */
      var r = box.getBoundingClientRect(); if (!r.width || !cut.naturalWidth) return;
      dpr = Math.min(w.devicePixelRatio || 1, 1.5); W = Math.round(r.width * dpr); H = Math.round(r.height * dpr);
      cv.width = layer.width = W; cv.height = layer.height = H;
      var nw = cut.naturalWidth, nh = cut.naturalHeight, s = Math.max(W / nw, H / nh);
      var pos = (getComputedStyle(img).objectPosition || '50% 50%').split(' ');
      var px = parseFloat(pos[0]) / 100, py = parseFloat(pos[1] || '50') / 100; if (isNaN(px)) px = .5; if (isNaN(py)) py = .5;
      var dw = nw * s, dh = nh * s, dx = (W - dw) * px, dy = (H - dh) * py;
      lx.clearRect(0, 0, W, H);
      var bg = lx.createLinearGradient(0, 0, W, H);                    /* deep backdrop inside the blob */
      bg.addColorStop(0, '#c4c4c4'); bg.addColorStop(.55, '#f0f0f0'); bg.addColorStop(1, '#ffffff');
      lx.globalCompositeOperation = 'source-over'; lx.fillStyle = '#0b0c0e'; lx.fillRect(0, 0, W, H);
      var glow = lx.createRadialGradient(W * .5, H * .4, 0, W * .5, H * .4, Math.max(W, H) * .75);
      glow.addColorStop(0, 'rgba(255,255,255,.38)'); glow.addColorStop(1, 'rgba(11,12,14,0)'); lx.fillStyle = glow; lx.fillRect(0, 0, W, H);
      tint = d.createElement('canvas'); tint.width = W; tint.height = H; var tc = tint.getContext('2d');
      tc.fillStyle = bg; tc.fillRect(0, 0, W, H);
      tc.globalCompositeOperation = 'luminosity'; tc.drawImage(cut, dx, dy, dw, dh);       /* photo's light and dark, in brand colour */
      tc.globalCompositeOperation = 'destination-in'; tc.drawImage(cut, dx, dy, dw, dh);  /* keep only the person */
      /* pixel-art avatar: shrink, posterise to a few tones, crisp silhouette, scale back up without smoothing */
      sharp.width = W; sharp.height = H; var sx = sharp.getContext('2d'); sx.drawImage(layer, 0, 0); sx.drawImage(tint, 0, 0); comp.width = W; comp.height = H; place();   /* the real face, warm white */
      ready = true;
    }

    function frame() {
      raf = 0; if (!ready) return;
      var k = 0.16; vx += (tx - x) * k; vy += (ty - y) * k; vx *= .62; vy *= .62; x += vx; y += vy;
      rad += (radT - rad) * 0.12;
      trail.unshift({ x: x, y: y }); if (trail.length > 14) trail.pop();
      var base = Math.min(W, H) * 0.3 * rad;
      function paint(src, scale) {                                  /* src, cut by a soft trail blob (head largest) */
        buf.width = W; buf.height = H; var bc = buf.getContext('2d'); bc.drawImage(src, 0, 0);
        bc.globalCompositeOperation = 'destination-in';
        var m = d.createElement('canvas'); m.width = W; m.height = H; var mc = m.getContext('2d');
        for (var i = trail.length - 1; i >= 0; i--) {
          var t = trail[i], f = 1 - i / trail.length, rr = base * scale * (.35 + .65 * f);
          if (rr < 1) continue;
          var g = mc.createRadialGradient(t.x * W, t.y * H, rr * .25, t.x * W, t.y * H, rr);
          g.addColorStop(0, 'rgba(0,0,0,' + (.35 + .65 * f) + ')'); g.addColorStop(1, 'rgba(0,0,0,0)');
          mc.fillStyle = g; mc.beginPath(); mc.arc(t.x * W, t.y * H, rr, 0, 6.2832); mc.fill();
        }
        bc.drawImage(m, 0, 0); return buf;
      }
      ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0, 0, W, H);
      var cx2 = comp.getContext('2d'); cx2.clearRect(0, 0, W, H); cx2.drawImage(layer, 0, 0);
      cx2.filter = 'grayscale(1) brightness(1.15) contrast(1.1)';
      marks.forEach(function (m) { if (!m.im.complete || !m.im.naturalWidth) return; var z = m.s * W, ox = (.5 - x) * m.d * W * .16, oy = (.45 - y) * m.d * H * .05; cx2.drawImage(m.im, m.x * W + ox - z / 2, m.y * H + oy - z / 2, z, z); });
      cx2.filter = 'none'; cx2.drawImage(tint, 0, 0);
      ctx.drawImage(paint(comp, 1), 0, 0);
      cur.style.transform = 'translate(' + x * box.clientWidth + 'px,' + y * box.clientHeight + 'px)';
      if (on || rad > .02 || Math.abs(tx - x) > .002) raf = requestAnimationFrame(frame);
      else { ctx.clearRect(0, 0, W, H); trail.length = 0; }
    }
    function kick() { if (!raf) raf = requestAnimationFrame(frame); }
    function set(e) {
      var r = box.getBoundingClientRect(); tx = clamp((e.clientX - r.left) / r.width, 0, 1); ty = clamp((e.clientY - r.top) / r.height, 0, 1);
    }
    box.addEventListener('pointerenter', function (e) { userMoved = true; on = true; box.classList.add('rv-live'); set(e); x = tx; y = ty; radT = 1; kick(); });
    box.addEventListener('pointermove', function (e) { userMoved = true; set(e); on = true; radT = 1; kick(); });
    box.addEventListener('pointerleave', function () { on = false; radT = 0; box.classList.remove('rv-live'); kick(); });

    w.addEventListener("scroll", function () { if (box.classList.contains("rv-live") && box.getBoundingClientRect().bottom < 0) { on = false; radT = 0; box.classList.remove("rv-live"); kick(); } }, { passive: true });

    function demo() {                                       /* one sweep across the face after load, if the visitor hasn't moved */
      if (userMoved || !ready) return;
      var t0 = performance.now(), dur = 2200; on = true; radT = 1; x = .25; y = .42; box.classList.add('rv-live');
      (function step(now) {
        if (userMoved) return; var p = clamp((now - t0) / dur, 0, 1);
        tx = .25 + .5 * (p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2); ty = .42 + Math.sin(p * Math.PI) * .06;
        kick(); if (p < 1) requestAnimationFrame(step); else { on = false; radT = 0; box.classList.remove('rv-live'); kick(); }
      })(t0);
    }

    /* tool logos scattered at random behind the person; they drift with the mouse and only the light uncovers them */
    var NAMES = ['figma', 'html', 'photoshop', 'css', 'illustrator', 'gsap', 'lightroom', 'flutter', 'procreate', 'react'];
    var marks = NAMES.map(function (n) { var im = new Image(); im.src = '/images/' + n + '.png'; return { im: im, x: 0, y: 0, s: .1, d: 1 }; });
    function place() {                                      /* new random spots each load, kept clear of the face and apart from each other */
      var done = [];
      marks.forEach(function (m) {
        for (var t = 0; t < 60; t++) {
          var px = .08 + Math.random() * .84, py = .08 + Math.random() * .84, sz = .085 + Math.random() * .05;
          if (px > .3 && px < .7 && py > .12 && py < .8) continue;
          if (done.some(function (o) { return Math.hypot(o.x - px, (o.y - py) * H / W) < (o.s + sz) * .9; })) continue;
          m.x = px; m.y = py; m.s = sz; m.d = .5 + Math.random() * 1.1; done.push(m); return;
        }
        m.s = 0;
      });
    }
    function start() {
      box.appendChild(cv); box.appendChild(cur); box.classList.add('rv-on'); build();
      var rt = 0; w.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(build, 200); });
      setTimeout(demo, 1600);
    }
    if (cut.complete && cut.naturalWidth) start(); else cut.onload = start;
    /* on touch screens there is no hover: skip the custom cursor */
    if (w.matchMedia && w.matchMedia('(hover: none)').matches) cur.style.display = 'none';
  });

  /* ── 2. pinned chapter ── */
  (function () {
    var ch = d.querySelector('.ch'); if (!ch) return;
    var beats = [].slice.call(ch.querySelectorAll('.ch-beat')), rail = [].slice.call(ch.querySelectorAll('.ch-rail i'));
    var wide = w.matchMedia('(min-width: 64rem)'), cur = -1, ticking = false;
    var counts = beats.map(function (b) { var n = b.querySelector('[data-count]'); return n ? { el: n, to: +n.getAttribute('data-count'), plus: n.getAttribute('data-plus') || '', ts: 0 } : null; });
    function countUp(c) {
      if (!c) return; var t0 = performance.now(), dur = 1000; c.ts = t0;
      (function s(now) { if (c.ts !== t0) return; var p = clamp((now - t0) / dur, 0, 1), e = 1 - Math.pow(1 - p, 3);
        c.el.textContent = Math.round(c.to * e).toLocaleString('en-IN') + (p === 1 ? c.plus : ''); if (p < 1) requestAnimationFrame(s); })(t0);
    }
    function update() {
      ticking = false;
      if (!wide.matches) { beats.forEach(function (b) { b.classList.remove('on', 'past'); }); cur = -1; return; }
      var r = ch.getBoundingClientRect(), span = ch.offsetHeight - w.innerHeight;
      var p = clamp(-r.top / span, 0, .9999), i = Math.floor(p * beats.length);
      rail.forEach(function (t, k) { t.style.setProperty('--f', clamp(p * beats.length - k, 0, 1)); });
      if (i === cur) return; cur = i;
      beats.forEach(function (b, k) { b.classList.toggle('on', k === i); b.classList.toggle('past', k < i); });
      countUp(counts[i]);
    }
    function req() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
    w.addEventListener('scroll', req, { passive: true }); w.addEventListener('resize', req); update();
  })();

  /* ── 3. tilt-in cards ── */
  (function () {
    var cards = [].slice.call(d.querySelectorAll('.tiles .tile')), ticking = false;
    if (!cards.length) return;
    function update() {
      ticking = false; var vh = w.innerHeight;
      cards.forEach(function (c) { var r = c.getBoundingClientRect(), e = clamp((vh - r.top) / (vh * .55), 0, 1); var l = c.querySelector('.tile-link'); if (l) l.style.setProperty('--e', e.toFixed(3)); });
    }
    function req() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
    w.addEventListener('scroll', req, { passive: true }); w.addEventListener('resize', req); update();
  })();

  /* ── 4. project cards play their video on hover (pointer devices only) ── */
  (function () {
    var map = { '/builds/unbond/': '/videos/unbond-product-video.mp4', '/builds/sds-motion-forge/': '/videos/sds-motion-forge-demo.mp4' };
    if (w.matchMedia && w.matchMedia('(hover: none)').matches) return;
    [].forEach.call(d.querySelectorAll('.tile-link'), function (a) {
      var src = map[a.getAttribute('href')], art = a.querySelector('.art'), v = null; if (!src || !art) return;
      a.addEventListener('pointerenter', function () {
        if (!v) { v = d.createElement('video'); v.className = 'tile-vid'; v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto'; v.setAttribute('aria-hidden', 'true'); v.src = src; art.appendChild(v); }
        var p = v.play(); if (p && p.then) p.then(function () { v.classList.add('on'); }, function () {});
      });
      a.addEventListener('pointerleave', function () { if (v) { v.classList.remove('on'); setTimeout(function () { if (!v.classList.contains('on')) v.pause(); }, 360); } });
    });
  })();

  /* ── 5. every page: images, cards and bands tilt flat as they arrive; a thin progress line follows the scroll ── */
  (function () {
    var els = [].slice.call(d.querySelectorAll('.wk, .feat, .jrk-band, .st-wide, .st-hero .art, .ns-media, .st-tbl-w')), ticking = false;
    els.forEach(function (el) { el.classList.add('cine-tilt'); });
    function update() {
      ticking = false; var vh = w.innerHeight;
      els.forEach(function (el) { var r = el.getBoundingClientRect(); el.style.setProperty('--e', clamp((vh - r.top) / (vh * .5), 0, 1).toFixed(3)); });
    }
    function req() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
    w.addEventListener('scroll', req, { passive: true }); w.addEventListener('resize', req); update();
  })();
})();
