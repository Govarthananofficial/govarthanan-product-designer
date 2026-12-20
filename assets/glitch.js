/* Glitch on the portraits (the .glitch boxes): black, white and grey only.
   The photo is clean most of the time; every few seconds a short, soft glitch burst runs (stronger on hover). Single columns of
   the picture are smeared sideways into long streaks, thin slices jump left and right, a few blocks flip to their negative,
   a broken outline flashes, and grain and dust fall over it. It is drawn on a canvas from the photo itself, so nothing extra
   is downloaded. Off for reduced motion, paused while off screen or in a hidden tab, stronger on hover. */
(function () {
  'use strict';
  var boxes = [].slice.call(document.querySelectorAll('.glitch'));
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!boxes.length || (reduce && reduce.matches)) return;

  function rnd(a, b) { return a + Math.random() * (b - a); }

  boxes.forEach(function (box) {
    var img = box.querySelector('img');
    var cv = document.createElement('canvas');
    var ctx = cv.getContext && cv.getContext('2d');
    if (!img || !ctx) return;
    cv.className = 'gl-canvas'; cv.setAttribute('aria-hidden', 'true'); box.appendChild(cv);

    var W = 0, H = 0, gray = null, grain = null;
    var timer = 0, onScreen = true, hovering = false, ready = false, running = false, resizeTimer = 0, spike = 0, nextSpike = 0;

    /* a grey copy of the photo, cropped exactly like object-fit: cover, plus a tile of film grain */
    function build() {
      var r = box.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      var nw = img.naturalWidth, nh = img.naturalHeight;
      if (!nw || !r.width) return false;
      W = Math.round(r.width * dpr); H = Math.round(r.height * dpr); cv.width = W; cv.height = H;

      var pos = (getComputedStyle(img).objectPosition || '50% 50%').split(' ').map(function (p) { return parseFloat(p) / 100; });
      var px = isNaN(pos[0]) ? 0.5 : pos[0], py = isNaN(pos[1]) ? 0.5 : pos[1];
      var s = Math.max(W / nw, H / nh), dw = nw * s, dh = nh * s;
      gray = document.createElement('canvas'); gray.width = W; gray.height = H;
      var gx = gray.getContext('2d'); gx.drawImage(img, (W - dw) * px, (H - dh) * py, dw, dh);
      var d = gx.getImageData(0, 0, W, H), p = d.data;
      for (var i = 0; i < p.length; i += 4) { var v = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]; p[i] = p[i + 1] = p[i + 2] = v; }
      gx.putImageData(d, 0, 0);

      grain = document.createElement('canvas'); grain.width = grain.height = 160;
      var nx = grain.getContext('2d'), nd = nx.createImageData(160, 160);
      for (var k = 0; k < nd.data.length; k += 4) { var g = Math.random() * 255; nd.data[k] = nd.data[k + 1] = nd.data[k + 2] = g; nd.data[k + 3] = 255; }
      nx.putImageData(nd, 0, 0);
      return true;
    }

    /* one strip of the tear */
    function strip(power) {
      var y = rnd(0, H), pick = Math.random();
      var h = Math.random() < 0.62 ? rnd(1, 3) : Math.random() < 0.78 ? rnd(3, 9) : rnd(14, 34);
      h = Math.max(1, Math.round(h * Math.max(1, H / 600)));
      if (pick < 0.26) {                                       // a slice jumps sideways
        var dx = (Math.random() < 0.5 ? -1 : 1) * rnd(0.02, 0.2) * W * power;
        ctx.drawImage(gray, 0, y, W, h, dx, y, W, h);
      } else if (pick < 0.86) {                                // one column of the photo, smeared into a streak, one way or both
        var sx = rnd(0.22, 0.78) * W, len = rnd(0.15, 0.95) * W * (0.6 + power * 0.4), a = rnd(0.7, 1);
        ctx.globalAlpha = a;
        if (Math.random() < 0.35) ctx.drawImage(gray, sx, y, 1, h, sx - len * 0.6, y, len * 1.2, h);
        else ctx.drawImage(gray, sx, y, 1, h, Math.random() < 0.5 ? sx - len : sx, y, len, h);
        ctx.globalAlpha = 1;
      } else if (pick < 0.94) {                                // a block flips to its negative
        ctx.globalCompositeOperation = 'difference'; ctx.fillStyle = '#f3f3f5';
        ctx.fillRect(rnd(0, 0.7) * W, y, rnd(0.08, 0.3) * W, h * rnd(1, 3));
        ctx.globalCompositeOperation = 'source-over';
      } else {                                                 // a thin white or black line across
        ctx.fillStyle = Math.random() < 0.5 ? 'rgba(243,243,245,0.85)' : 'rgba(20,20,20,0.85)';
        ctx.fillRect(rnd(-0.1, 0.3) * W, y, rnd(0.3, 1) * W, Math.max(1, Math.round(rnd(1, 2.4))));
      }
    }

    /* an outline with a side missing, like a viewfinder that lost its signal */
    function outline() {
      var w = rnd(0.18, 0.34) * W, h = rnd(0.12, 0.26) * H, x = rnd(0.1, 0.55) * W, y = rnd(0.15, 0.55) * H;
      ctx.strokeStyle = 'rgba(243,243,245,0.92)'; ctx.lineWidth = Math.max(2, W / 300);
      ctx.beginPath(); ctx.moveTo(x, y + h * 0.9); ctx.lineTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h * 0.7); ctx.stroke();
    }

    function frame(power) {
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.drawImage(gray, 0, 0);
      var n = Math.round(rnd(9, 20) * power) + 3;
      for (var i = 0; i < n; i++) strip(power);
      if (Math.random() < 0.3 * power) outline();
      // film grain and dust
      ctx.save(); ctx.globalAlpha = 0.14; ctx.globalCompositeOperation = 'overlay';
      ctx.translate(-Math.floor(rnd(0, 160)), -Math.floor(rnd(0, 160))); ctx.fillStyle = ctx.createPattern(grain, 'repeat'); ctx.fillRect(0, 0, W + 160, H + 160); ctx.restore();
      for (var j = 0; j < 6; j++) {
        ctx.fillStyle = Math.random() < 0.5 ? 'rgba(243,243,245,0.7)' : 'rgba(20,20,20,0.7)';
        var sp = Math.random() < 0.85 ? rnd(1, 2.5) : rnd(3, 6);
        ctx.fillRect(rnd(0, W), rnd(0, H), sp * rnd(1, 4), sp);
      }
    }

    /* the photo as it is, with a little film grain: what is shown between bursts */
    function calm() {
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.drawImage(gray, 0, 0);
      ctx.save(); ctx.globalAlpha = 0.1; ctx.globalCompositeOperation = 'overlay';
      ctx.translate(-Math.floor(rnd(0, 160)), -Math.floor(rnd(0, 160))); ctx.fillStyle = ctx.createPattern(grain, 'repeat'); ctx.fillRect(0, 0, W + 160, H + 160); ctx.restore();
    }
    /* a short burst of 3 to 6 frames every 4 to 8 seconds (every 1.5 to 3 seconds while the pointer is over it); nothing is drawn in between */
    function loop() {
      if (!running) return;
      var now = Date.now();
      if (spike <= 0 && now >= nextSpike) { spike = Math.round(rnd(3, 6)); nextSpike = now + (hovering ? rnd(1500, 3000) : rnd(4000, 8000)); }
      if (spike > 0) {
        var power = hovering ? rnd(0.5, 0.75) : rnd(0.3, 0.55);
        spike--; frame(power); if (spike === 0) calm();   // the burst ends on a clean frame
        box.setAttribute('data-gl-power', power.toFixed(2));
        timer = setTimeout(loop, rnd(55, 105)); return;
      }
      box.setAttribute('data-gl-power', '0.00');
      timer = setTimeout(loop, Math.max(150, nextSpike - now));
    }
    function run() {
      if (running || !ready || !onScreen || document.hidden || (reduce && reduce.matches)) return;
      running = true; box.setAttribute('data-gl', 'burst'); calm(); nextSpike = Date.now() + 1200; loop();
    }
    function halt() { running = false; clearTimeout(timer); box.setAttribute('data-gl', 'idle'); }

    function start() { ready = build(); if (ready) run(); }
    if (img.complete && img.naturalWidth) start(); else img.addEventListener('load', start, { once: true });

    // pause off screen and in a hidden tab; hover makes it stronger; rebuild when the box changes size
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        onScreen = es[0].isIntersecting;
        if (onScreen) run(); else halt();
      }, { rootMargin: '80px' }).observe(box);
    }
    document.addEventListener('visibilitychange', function () { if (document.hidden) halt(); else run(); });
    box.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { hovering = true; box.setAttribute('data-hover', ''); } });
    box.addEventListener('pointerleave', function () { hovering = false; box.removeAttribute('data-hover'); });
    if (window.ResizeObserver) new ResizeObserver(function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () { if (ready) build(); }, 200);
    }).observe(box);
  });
})();
