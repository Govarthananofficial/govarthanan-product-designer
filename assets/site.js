/* Small enhancements, no dependencies. Every one is optional: without this file the pages are complete.
   - live local clock in the header (Chennai)
   - headline letters rise in one by one (not under reduced motion)
   - blocks fade up as they scroll into view
   - grey shimmer on images until they load
   - looping client-name marquee
   - copy-email button */
(function () {
  'use strict';
  var d = document, root = d.documentElement;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* footer: local time and the name fitted to the full width */
  var times = d.querySelectorAll('[data-time]');
  if (times.length && window.Intl && Intl.DateTimeFormat) {
    var tf = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false });
    var ttick = function () { [].forEach.call(times, function (t) { t.textContent = 'Chennai, India (GMT+5:30) ' + tf.format(new Date()); }); };
    ttick(); setInterval(ttick, 20000);
  }
  var fit = d.querySelector('[data-fit]');
  if (fit) {
    var fitMark = function () {
      var box = fit.parentNode, avail = box.clientWidth - 2 * parseFloat(getComputedStyle(box).paddingLeft);
      fit.style.fontSize = '100px';
      var w = fit.getBoundingClientRect().width;
      if (w > 0) fit.style.fontSize = Math.floor(100 * avail / w * 10) / 10 + 'px';
    };
    fitMark(); window.addEventListener('resize', fitMark);
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(fitMark);
  }

  /* clock */
  var clocks = d.querySelectorAll('[data-clock]');
  if (clocks.length && window.Intl && Intl.DateTimeFormat) {
    var fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
    var tick = function () {
      var p = {}; fmt.formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
      var text = p.day + ' ' + String(p.month).toLowerCase().replace('.', '') + ' — ' + p.hour + ':' + p.minute + ' Chennai, IN';
      [].forEach.call(clocks, function (c) { c.textContent = text; });
    };
    tick(); setInterval(tick, 20000);
  }

  /* scroll reveals */
  if (!reduce && 'IntersectionObserver' in window && !window.gsap) {
    var targets = d.querySelectorAll('.row2, .svc-c, .tile, .exp-i, .strip, .contact .wrap > *, .next, .meta, .cs-art, .cs-more');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    [].forEach.call(targets, function (t, k) {
      if (t.getBoundingClientRect().top < window.innerHeight * 0.92) return; // already on screen: leave visible
      t.classList.add('rv'); t.style.transitionDelay = (k % 4) * 60 + 'ms'; io.observe(t);
    });
  }

  /* image shimmer */
  [].forEach.call(d.querySelectorAll('.art'), function (art) {
    var img = art.querySelector('img');
    var done = function () { art.classList.add('loaded'); };
    if (!img || (img.complete && img.naturalWidth)) { done(); return; }
    img.addEventListener('load', done); img.addEventListener('error', done); setTimeout(done, 6000);
  });

  /* marquee: duplicate once so the loop has no gap */
  [].forEach.call(d.querySelectorAll('[data-marquee]'), function (m) {
    if (reduce) return;
    [].slice.call(m.children).forEach(function (c) { var k = c.cloneNode(true); k.setAttribute('aria-hidden', 'true'); m.appendChild(k); });
  });

  /* videos: only one plays at a time, and a video stops when it scrolls out of view */
  (function () {
    var vids = [].slice.call(d.querySelectorAll('video'));
    if (!vids.length) return;
    vids.forEach(function (v) {
      v.addEventListener('play', function () { vids.forEach(function (o) { if (o !== v && !o.paused) o.pause(); }); });
    });
    if ('IntersectionObserver' in window) {
      var seen = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (!e.isIntersecting && !e.target.paused && d.pictureInPictureElement !== e.target) e.target.pause(); });
      }, { threshold: 0.2 });
      vids.forEach(function (v) { seen.observe(v); });
    }
  })();

  /* how I work: the layer of the question being read is lifted in the stack beside it */
  (function () {
    var box = d.querySelector('.hiw2'); if (!box) return;
    var items = [].slice.call(box.querySelectorAll('.hiw2-i'));
    function set(k) { box.setAttribute('data-active', k); }
    items.forEach(function (i) {
      i.addEventListener('mouseenter', function () { set(i.getAttribute('data-k')); });
      i.addEventListener('focusin', function () { set(i.getAttribute('data-k')); });
    });
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) set(e.target.getAttribute('data-k')); }); }, { rootMargin: '-42% 0px -42% 0px' });
      items.forEach(function (i) { io.observe(i); });
    }
  })();

  /* copy email */
  var buttons = d.querySelectorAll('[data-copy]');
  [].forEach.call(buttons, function (b) {
    b.hidden = false;
    var label = b.querySelector('[data-copy-label]') || b, useEl = b.querySelector('use'), idleIcon = useEl && useEl.getAttribute('href'), status = b.parentElement.querySelector('[data-copy-status]'), idle = label.textContent, t;
    function copy(text) {
      if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
      return new Promise(function (ok, no) {
        var f = d.createElement('textarea'); f.value = text; f.setAttribute('readonly', ''); f.style.cssText = 'position:fixed;opacity:0';
        d.body.appendChild(f); f.select(); var good = false; try { good = d.execCommand('copy'); } catch (e) {} d.body.removeChild(f); good ? ok() : no();
      });
    }
    b.addEventListener('click', function () {
      copy(b.getAttribute('data-copy')).then(function () { label.textContent = 'Copied'; if (useEl) useEl.setAttribute('href', '/assets/icons.svg#ri-check-fill'); if (status) status.textContent = 'Email address copied.'; },
        function () { label.textContent = 'Copy failed'; if (status) status.textContent = 'Could not copy. Use the email link.'; })
        .then(function () { clearTimeout(t); t = setTimeout(function () { label.textContent = idle; if (useEl && idleIcon) useEl.setAttribute('href', idleIcon); if (status) status.textContent = ''; }, 2200); });
    });
  });

  /* looping 3D icons: run only while on screen */
  if ("IntersectionObserver" in window) {
    var io3 = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { e.target.classList.toggle("off", !e.isIntersecting); });
    });
    [].forEach.call(d.querySelectorAll(".o3d"), function (o) { io3.observe(o); });
  }

  /* scrambling word in the contact heading: random digits and symbols resolve into each word in turn */
  [].forEach.call(d.querySelectorAll("[data-cycle]"), function (el) {
    var words = el.getAttribute("data-cycle").split(",");
    if (reduce || words.length < 2) return;
    var GLYPHS = "0123456789#%&@$*+=<>/\[]{}?!", idx = 0, timer = null, running = false, visible = true;
    // keep the width of the longest word so the line never jumps
    var probe = el.cloneNode(true); probe.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap;";
    el.parentNode.appendChild(probe);
    var max = 0; words.forEach(function (w) { probe.textContent = w; max = Math.max(max, probe.getBoundingClientRect().width); });
    el.parentNode.removeChild(probe);
    el.style.display = "inline-block"; el.style.minWidth = Math.ceil(max) + "px"; el.style.whiteSpace = "nowrap";
    function scramble(to, done) {
      var from = el.textContent, len = Math.max(from.length, to.length), start = performance.now(), plan = [];
      for (var i = 0; i < len; i++) plan.push({ at: 120 + Math.random() * 520, ch: to[i] || "" });
      (function frame(now) {
        var t = now - start, out = "", finished = true;
        for (var k = 0; k < len; k++) {
          if (t >= plan[k].at) out += plan[k].ch;
          else { finished = false; out += GLYPHS.charAt(Math.floor(Math.random() * GLYPHS.length)); }
        }
        el.textContent = out;
        if (!finished) requestAnimationFrame(frame); else done();
      })(start);
    }
    function loop() {
      if (!visible || d.hidden) { running = false; return; }
      timer = setTimeout(function () { idx = (idx + 1) % words.length; scramble(words[idx], loop); }, 2200);
    }
    function kick() { if (!running && visible) { running = true; loop(); } }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (visible) kick(); else { clearTimeout(timer); running = false; } }).observe(el);
    } else kick();
    d.addEventListener("visibilitychange", function () { if (!d.hidden) kick(); });
  });

  /* cursor: a 16px dot that follows exactly and a 40px ring that trails it (fine pointers only) */
  if (!reduce && window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    var dot = d.createElement("div"), ring = d.createElement("div");
    dot.className = "cur cur-dot"; ring.className = "cur cur-ring";
    dot.setAttribute("aria-hidden", "true"); ring.setAttribute("aria-hidden", "true");
    d.body.appendChild(ring); d.body.appendChild(dot);
    var tx = -100, ty = -100, rx = -100, ry = -100, shown = false, grow = false;
    d.addEventListener("pointermove", function (e) {
      tx = e.clientX; ty = e.clientY;
      if (!shown) { shown = true; rx = tx; ry = ty; root.classList.add("has-cursor"); dot.style.opacity = "1"; ring.style.opacity = "0.25"; }
      var over = e.target.closest && e.target.closest("a, button, summary, [role=button]");
      if (!!over !== grow) { grow = !!over; ring.classList.toggle("is-grow", grow); if (typeof kick === "function") kick(); }
    }, { passive: true });
    d.documentElement.addEventListener("pointerleave", function () { dot.style.opacity = "0"; ring.style.opacity = "0"; shown = false; root.classList.remove("has-cursor"); });
    var curRaf = 0;
    function follow() {
      rx += (tx - rx) * 0.18; ry += (ty - ry) * 0.18;
      dot.style.transform = "translate3d(" + tx + "px," + ty + "px,0) translate(-50%,-50%)";
      ring.style.transform = "translate3d(" + rx + "px," + ry + "px,0) translate(-50%,-50%) scale(" + (grow ? 1.5 : 1) + ")";
      curRaf = (Math.abs(tx - rx) > 0.1 || Math.abs(ty - ry) > 0.1) ? requestAnimationFrame(follow) : 0;   /* stops when the ring has caught up */
    }
    function kick() { if (!curRaf) curRaf = requestAnimationFrame(follow); }
    d.addEventListener("pointermove", kick, { passive: true });
    kick();
  }

  /* mobile menu: a Menu button replaces the inline nav on phones and opens a full-screen list */
  (function buildMenu() {
    var bar = d.querySelector(".top"), nav = bar && bar.querySelector("nav");
    if (!bar || !nav) return;
    var ICON = function (n) { return '<svg class="ri" aria-hidden="true" focusable="false"><use href="/assets/icons.svg#ri-' + n + '"></use></svg>'; };
    var items = [].map.call(nav.querySelectorAll("a"), function (a) { return { label: a.textContent.trim(), href: a.getAttribute("href"), current: a.hasAttribute("aria-current") }; });
    items.push({ label: "Resume", href: "/Govarthanan-Selvaganessane-Product-Designer-Resume.pdf", download: true });
    var btn = d.createElement("button");
    btn.type = "button"; btn.className = "menu-btn"; btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "menu");
    btn.innerHTML = ICON("menu-fill") + '<span class="sr">Menu</span>';
    bar.appendChild(btn);
    root.classList.add("has-menu");

    var ov = d.createElement("div");
    ov.className = "menu"; ov.id = "menu"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", "Menu"); ov.inert = true;
    var linkHtml = items.map(function (it, i) {
      return '<li><a href="' + it.href + '"' + (it.current ? ' aria-current="page"' : '') + (it.download ? ' download="Govarthanan-Selvaganessane-Product-Designer-Resume.pdf"' : '') + ' style="--i:' + i + '">' + it.label + (it.download ? '<span class="sr"> (PDF download)</span>' : '') + "</a></li>";
    }).join("");
    ov.innerHTML = '<div class="menu-top"><span class="brand"><img class="fav" src="/images/favicon.png" width="28" height="28" alt="">Govarthanan</span><button type="button" class="menu-btn menu-close">' + ICON("close-fill") + '<span class="sr">Close</span></button></div>' +
      '<nav aria-label="Menu"><ul class="menu-links" role="list">' + linkHtml + "</ul></nav>" +
      '<div class="menu-foot"><a class="menu-mail" href="mailto:govarthananselvaganessane@gmail.com">' + ICON("mail-fill") + "govarthananselvaganessane@gmail.com</a>" +
      '<ul class="menu-social" role="list"><li><a href="tel:+919344081006">' + ICON("phone-fill") + "Call</a></li>" +
      '<li><a href="https://www.linkedin.com/in/sgovarthanan/" target="_blank" rel="noopener noreferrer">' + ICON("linkedin-box-fill") + 'LinkedIn<span class="sr"> (opens in new tab)</span></a></li>' +
      '<li><a href="https://www.behance.net/govarthananuxui" target="_blank" rel="noopener noreferrer">' + ICON("behance-fill") + 'Behance<span class="sr"> (opens in new tab)</span></a></li>' +
      '<li><a href="https://github.com/salkomdesignstudio" target="_blank" rel="noopener noreferrer">' + ICON("github-fill") + 'GitHub<span class="sr"> (opens in new tab)</span></a></li>' +
      '<li><a href="https://calendly.com/salkomdesignstudio" target="_blank" rel="noopener noreferrer">' + ICON("calendar-fill") + 'Book a call<span class="sr"> (Calendly, opens in new tab)</span></a></li></ul>' +
      '<p class="menu-status">Product Designer at SolvEdge, Chennai · Reviewing new product roles</p></div>';
    d.body.appendChild(ov);

    var closeBtn = ov.querySelector(".menu-close"), open = false, last = null;
    var background = [].slice.call(d.querySelectorAll(".top, main, .foot, .skip"));
    function setBg(h) { background.forEach(function (n) { n.inert = h; }); }
    function focusables() { return [].slice.call(ov.querySelectorAll("a[href], button")); }
    function show() {
      if (open) return; open = true; last = d.activeElement;
      ov.inert = false; setBg(true); ov.classList.add("is-open"); root.classList.add("menu-open");
      btn.setAttribute("aria-expanded", "true");
      if (window.siteLenis) window.siteLenis.stop();
      setTimeout(function () { var f = ov.querySelector(".menu-links a"); if (f) f.focus({ preventScroll: true }); }, 60);
    }
    function hide(returnFocus) {
      if (!open) return; open = false;
      ov.classList.remove("is-open"); root.classList.remove("menu-open"); btn.setAttribute("aria-expanded", "false");
      setBg(false); ov.inert = true;
      if (window.siteLenis) window.siteLenis.start();
      if (returnFocus !== false && last && last.focus) last.focus({ preventScroll: true });
    }
    btn.addEventListener("click", show);
    closeBtn.addEventListener("click", function () { hide(); });
    ov.addEventListener("click", function (e) { var a = e.target.closest && e.target.closest("a"); if (a) hide(false); });
    d.addEventListener("keydown", function (e) {
      if (!open) return;
      if (e.key === "Escape") { e.preventDefault(); hide(); return; }
      if (e.key !== "Tab") return;
      var n = focusables(), first = n[0], lastEl = n[n.length - 1];
      if (e.shiftKey && d.activeElement === first) { e.preventDefault(); lastEl.focus(); }
      else if (!e.shiftKey && d.activeElement === lastEl) { e.preventDefault(); first.focus(); }
    });
    window.addEventListener("pageshow", function () { if (open) hide(false); });
    // growing the window past the phone breakpoint closes it
    if (window.matchMedia) window.matchMedia("(min-width: 48rem)").addEventListener("change", function (m) { if (m.matches) hide(false); });
  })();
/* the full-screen panels leave room for the sticky header */
  (function () {
    var top = document.querySelector('.top'); if (!top) return;
    function set() { document.documentElement.style.setProperty('--hh', top.offsetHeight + 'px'); }
    set(); window.addEventListener('resize', set);
    if (window.ResizeObserver) new ResizeObserver(set).observe(top);
  })();
})();

/* Mouse effects: light on buttons, main buttons that lean toward the cursor, a slight tilt on the case-study
   picture. Only for a real mouse, the movement parts never under reduced motion, and the site works the same without it. */
(function () {
  'use strict';
  var mm = window.matchMedia;
  if (!mm || !mm('(hover: hover) and (pointer: fine)').matches) return;
  var d = document, still = mm('(prefers-reduced-motion: reduce)').matches, raf = 0, last = null;
  var mags = [].slice.call(d.querySelectorAll('.hero-cta .btn, .pg-cta .btn, .contact .btn'));
  var tilt = d.querySelector('.cs-art .art'), tiltImg = tilt && tilt.querySelector('img');
  function clamp(v) { return Math.max(-6, Math.min(6, v)); }
  function rest() {
    mags.forEach(function (m) { if (m.style.translate) m.style.translate = ''; });
    if (tiltImg) { tiltImg.style.removeProperty('--rx'); tiltImg.style.removeProperty('--ry'); tiltImg.style.removeProperty('--sc'); }
  }
  function frame() {
    raf = 0; var e = last; if (!e) return;
    var t = e.target, b = t && t.closest ? t.closest('.btn') : null;
    if (b) { var r = b.getBoundingClientRect(); b.style.setProperty('--x', (e.clientX - r.left) + 'px'); b.style.setProperty('--y', (e.clientY - r.top) + 'px'); }
    if (still) return;
    mags.forEach(function (m) {
      var q = m.getBoundingClientRect(), dx = e.clientX - (q.left + q.width / 2), dy = e.clientY - (q.top + q.height / 2);
      if (Math.abs(dx) < q.width / 2 + 60 && Math.abs(dy) < q.height / 2 + 60) m.style.translate = clamp(dx * 0.2) + 'px ' + clamp(dy * 0.3) + 'px';
      else if (m.style.translate) m.style.translate = '';
    });
    if (tiltImg) {
      var p = tilt.getBoundingClientRect();
      if (e.clientX >= p.left && e.clientX <= p.right && e.clientY >= p.top && e.clientY <= p.bottom) {
        tiltImg.style.setProperty('--ry', (((e.clientX - p.left) / p.width - 0.5) * 8).toFixed(2) + 'deg');
        tiltImg.style.setProperty('--rx', ((0.5 - (e.clientY - p.top) / p.height) * 6).toFixed(2) + 'deg');
        tiltImg.style.setProperty('--sc', '1.06');
      } else { tiltImg.style.removeProperty('--rx'); tiltImg.style.removeProperty('--ry'); tiltImg.style.removeProperty('--sc'); }
    }
  }
  d.addEventListener('pointermove', function (e) { if (e.pointerType !== 'mouse') return; last = e; if (!raf) raf = requestAnimationFrame(frame); }, { passive: true });
  d.documentElement.addEventListener('pointerleave', rest);
})();
