/* Home hero, told with the portrait: it breaks into messy pieces (find the problem), the pieces line up as an
   outlined plan (decide what to build), then they lock together again (get it shipped). About 2.6 seconds, once per load;
   a click on the portrait plays it again. The photo is painted first and nothing extra is downloaded.
   The headline colours are plain CSS (flow.css). Off for reduced motion and in a hidden tab. */
(function () {
  'use strict';
  var d = document, w = window, hero = d.querySelector('.hero'), box = hero && hero.querySelector('.hero-img'), img = box && box.querySelector('img');
  if (!img || (w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
  var cv = d.createElement('canvas'), ctx = cv.getContext('2d'); if (!ctx || !ctx.roundRect) return;
  cv.className = 'asm'; cv.setAttribute('aria-hidden', 'true');
  var OUT = 620, LINE = 1000, LOCK = 1850, END = 2650, N = 7, playing = false, photo = d.createElement('canvas');

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function out(p) { return 1 - Math.pow(1 - p, 4); }
  function both(p) { return p < .5 ? 8 * p * p * p * p : 1 - Math.pow(-2 * p + 2, 4) / 2; }
  function mix(a, b, p) { return a + (b - a) * p; }

  function play() {
    if (playing || d.hidden || !img.naturalWidth) return;
    var hr = hero.getBoundingClientRect(), r = box.getBoundingClientRect(); if (!r.width) return;
    playing = true;
    var dpr = Math.min(w.devicePixelRatio || 1, 2), CW = d.documentElement.clientWidth, CH = hr.height, W = r.width, H = r.height, wide = CW >= 1024;
    cv.width = Math.round(CW * dpr); cv.height = Math.round(CH * dpr);
    cv.style.width = CW + 'px'; cv.style.height = CH + 'px'; cv.style.left = -hr.left + 'px'; cv.style.opacity = '1';

    // the photo cropped exactly as the page shows it
    photo.width = Math.round(W * dpr); photo.height = Math.round(H * dpr);
    var s = Math.max(photo.width / img.naturalWidth, photo.height / img.naturalHeight), pos = getComputedStyle(img).objectPosition.split(' ');
    var px = parseFloat(pos[0]) / 100, py = parseFloat(pos[1]) / 100; if (isNaN(px)) px = .5; if (isNaN(py)) py = .5;
    photo.getContext('2d').drawImage(img, (photo.width - img.naturalWidth * s) * px, (photo.height - img.naturalHeight * s) * py, img.naturalWidth * s, img.naturalHeight * s);

    var R = parseFloat(getComputedStyle(box).borderTopLeftRadius) || parseFloat(getComputedStyle(img).borderTopLeftRadius) || 0, L = N - 1;
    var ts = W / N, th = H / N, tiles = [], reachX = wide ? .26 : .04, reachY = wide ? .2 : .1;
    for (var j = 0; j < N; j++) for (var i = 0; i < N; i++) {
      var cx = (i + .5) / N, cy = (j + .5) / N, z = Math.random();
      tiles.push({ i: i, j: j, cx: cx, cy: cy, z: z,
        mx: mix(cx, Math.random(), .75) * (1 + 2 * reachX) - reachX, my: mix(cy, Math.random(), .75) * (1 + 2 * reachY) - reachY,
        rot: (Math.random() - .5) * 1.7, sc: .5 + z * .75, d1: Math.random() * 140, d2: (cx + cy) * 130 + Math.random() * 60, d3: (cx + cy) * 170 });
    }
    tiles.sort(function (a, b) { return a.z - b.z; });
    hero.appendChild(cv);
    var t0 = 0;
    function frame(now) {
      if (!t0) { t0 = now; }
      var t = now - t0, q = box.getBoundingClientRect(), h = hero.getBoundingClientRect(), ox = q.left, oy = q.top - h.top;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, CW, CH);
      for (var k = 0; k < tiles.length; k++) {
        var a = tiles[k], mess = out(clamp((t - a.d1) / OUT)), plan = both(clamp((t - LINE - a.d2) / 560)), lock = both(clamp((t - LOCK - a.d3) / 430));
        var gx = .5 + (a.cx - .5) * 1.07, gy = .5 + (a.cy - .5) * 1.07;                       // the plan: the same grid with gaps
        var drift = Math.sin(t / 420 + a.z * 9) * .012 * mess * (1 - plan);
        var x = mix(mix(mix(a.cx, a.mx, mess), gx, plan), a.cx, lock), y = mix(mix(mix(a.cy, a.my + drift, mess), gy, plan), a.cy, lock);
        var sc = mix(mix(mix(1, a.sc, mess), .93, plan), 1, lock), rot = a.rot * mess * (1 - plan), apart = Math.max(mess * (1 - lock), 0);
        var fill = mix(1, mix(1, .16, plan), 1 - lock), tw = ts * sc, tt = th * sc, rad = 10 * apart, bleed = apart < .02 ? .6 : 0;
        ctx.save(); ctx.translate(ox + x * W, oy + y * H); ctx.rotate(rot);
        ctx.beginPath(); ctx.roundRect(-tw / 2 - bleed, -tt / 2 - bleed, tw + bleed * 2, tt + bleed * 2, [!a.i && !a.j ? Math.max(rad, R) : rad, a.i === L && !a.j ? Math.max(rad, R) : rad, a.i === L && a.j === L ? Math.max(rad, R) : rad, !a.i && a.j === L ? Math.max(rad, R) : rad]);   // the four outer corners stay round like the frame
        ctx.save(); ctx.clip(); ctx.globalAlpha = fill;
        ctx.drawImage(photo, a.i * photo.width / N, a.j * photo.height / N, photo.width / N, photo.height / N, -tw / 2 - bleed, -tt / 2 - bleed, tw + bleed * 2, tt + bleed * 2);
        ctx.restore();
        var line = plan * (1 - lock); if (line > .02) { ctx.globalAlpha = line; ctx.lineWidth = 1.25; ctx.strokeStyle = '#141414'; ctx.stroke(); }
        ctx.restore();
      }
      if (t0 === now) box.classList.add('asm-on');                                            // the pieces cover the photo before it hides
      if (t < END) { requestAnimationFrame(frame); return; }
      box.classList.remove('asm-on'); cv.style.opacity = '0';
      setTimeout(function () { if (cv.parentNode) cv.parentNode.removeChild(cv); playing = false; }, 320);
    }
    requestAnimationFrame(frame);
  }

  function begin() {
    var nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    if (nav && nav.type === 'back_forward') return;                                          // coming back: no second show
    if (!('IntersectionObserver' in w)) return;
    var io = new IntersectionObserver(function (es) {                                        // on a phone the photo is lower down, so it waits until it is seen
      if (es[0].intersectionRatio < .45) return;
      io.disconnect(); requestAnimationFrame(function () { requestAnimationFrame(play); });
    }, { threshold: [0, .45, .6] });
    io.observe(box);
  }
  if (img.complete && img.naturalWidth) begin(); else img.addEventListener('load', begin, { once: true });
  box.addEventListener('click', play);
})();
