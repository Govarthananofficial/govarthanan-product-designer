/* Glitch on the portraits (the .glitch boxes): black, white and grey only.
   Every few seconds the photo tears for about half a second: single columns of the picture are smeared sideways into long
   streaks, thin slices jump left and right, a few blocks flip to their negative, a broken outline flashes, and grain and
   dust fall over it. It is drawn on a canvas from the photo itself, so nothing extra is downloaded.
   Off for reduced motion, paused while off screen, and the first burst comes about half a second after load. */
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
    var timer = 0, onScreen = true, hovering = false, ready = false, resizeTimer = 0;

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
        ctx.globalCompositeOperation = 'difference'; ctx.fillStyle = '#fff';
        ctx.fillRect(rnd(0, 0.7) * W, y, rnd(0.08, 0.3) * W, h * rnd(1, 3));
        ctx.globalCompositeOperation = 'source-over';
      } else {                                                 // a thin white or black line across
        ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.85)' : 'rgba(0,0,0,0.85)';
        ctx.fillRect(rnd(-0.1, 0.3) * W, y, rnd(0.3, 1) * W, Math.max(1, Math.round(rnd(1, 2.4))));
      }
    }

    /* an outline with a side missing, like a viewfinder that lost its signal */
    function outline() {
      var w = rnd(0.18, 0.34) * W, h = rnd(0.12, 0.26) * H, x = rnd(0.1, 0.55) * W, y = rnd(0.15, 0.55) * H;
      ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = Math.max(2, W / 300);
      ctx.beginPath(); ctx.moveTo(x, y + h * 0.9); ctx.lineTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h * 0.7); ctx.stroke();
    }

    function frame(k, total) {
      var power = 1 - (k / total) * 0.7;                       // strongest at the start, settling after
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.drawImage(gray, 0, 0);
      var n = Math.round(rnd(16, 34) * power) + 4;
      for (var i = 0; i < n; i++) strip(power);
      if (Math.random() < 0.5 * power) outline();
      // film grain and dust
      ctx.save(); ctx.globalAlpha = 0.14; ctx.globalCompositeOperation = 'overlay';
      ctx.translate(-Math.floor(rnd(0, 160)), -Math.floor(rnd(0, 160))); ctx.fillStyle = ctx.createPattern(grain, 'repeat'); ctx.fillRect(0, 0, W + 160, H + 160); ctx.restore();
      for (var j = 0; j < 14; j++) {
        ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.7)';
        var sp = Math.random() < 0.85 ? rnd(1, 2.5) : rnd(3, 6);
        ctx.fillRect(rnd(0, W), rnd(0, H), sp * rnd(1, 4), sp);
      }
    }

    function burst() {
      if (!onScreen || !ready || (reduce && reduce.matches)) return;
      var total = Math.round(rnd(6, 10)), k = 0;
      box.setAttribute('data-gl', 'burst');
      (function step() {
        frame(k, total); k++;
        if (k < total) timer = setTimeout(step, rnd(45, 90));
        else { box.setAttribute('data-gl', 'idle'); schedule(false); }
      })();
    }
    function schedule(first) {
      clearTimeout(timer);
      if (!onScreen) return;
      timer = setTimeout(burst, first ? rnd(350, 700) : hovering ? rnd(900, 1700) : rnd(3200, 6500));
    }

    function start() { ready = build(); if (ready) schedule(true); }
    if (img.complete && img.naturalWidth) start(); else img.addEventListener('load', start, { once: true });

    // pause off screen; hover makes it come faster; rebuild when the box changes size
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        if (es[0].isIntersecting === onScreen) return;           // only a real change: the first callback must not reset the timer
        onScreen = es[0].isIntersecting;
        if (onScreen) { if (ready) schedule(false); } else { clearTimeout(timer); box.setAttribute('data-gl', 'idle'); }
      }, { rootMargin: '80px' }).observe(box);
    }
    box.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { hovering = true; box.setAttribute('data-hover', ''); if (ready && box.getAttribute('data-gl') !== 'burst') schedule(false); } });
    box.addEventListener('pointerleave', function () { hovering = false; box.removeAttribute('data-hover'); });
    if (window.ResizeObserver) new ResizeObserver(function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () { if (ready && box.getAttribute('data-gl') !== 'burst') build(); }, 200);
    }).observe(box);
  });
})();
