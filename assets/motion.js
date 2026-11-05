/* Scroll motion: GSAP 3.15 (ScrollTrigger, SplitText) and Lenis, self-hosted in /assets/vendor.
   - Lenis smooths wheel scrolling and is driven by GSAP's ticker, so ScrollTrigger always reads the same position.
   - Blocks rise and fade in as they enter (batched, so a row of cards staggers).
   - Intro paragraphs read in word by word as you scroll through them.
   - Photographs drift slightly against the page (parallax).
   - Result numbers count up once.
   - The marquee speeds up with scroll velocity.
   - On phones the header tucks away while scrolling down and returns on scroll up.
   - A thin progress line runs along case studies.
   Nothing here is required to read the site: under reduced motion, or if any script fails to load, this file
   exits and every block stays visible. If anything throws, everything it hid is put back. */
(function () {
  'use strict';
  var root = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var gsap = window.gsap, ST = window.ScrollTrigger;
  if (reduce || !gsap || !ST) return;

  var hidden = [], counters = [], readWords = [], lenis = null, tickerFn = null;
  try {
    gsap.registerPlugin(ST);
    if (window.SplitText) gsap.registerPlugin(window.SplitText);
    ST.config({ ignoreMobileResize: true });
    root.classList.add('gsap-on');
    setupLenis(); setupReveals(); setupReading(); setupExperience(); setupNotes(); setupParallax(); setupCounters(); setupMarquee(); setupFooter(); setupStatements(); setupHeader(); setupProgress();
    window.addEventListener('load', function () { ST.refresh(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ST.refresh(); });
  } catch (err) {
    // hand the page back untouched
    try { gsap.set(hidden, { clearProps: 'opacity,visibility,transform,strokeDashoffset' }); } catch (e) {}
    try { gsap.set(readWords, { clearProps: 'color' }); } catch (e) {}      // words that were waiting to turn dark go back to normal
    counters.forEach(function (c) { c.el.textContent = c.text; });
    ST.getAll().forEach(function (t) { t.kill(); });
    if (tickerFn) gsap.ticker.remove(tickerFn);
    if (lenis) lenis.destroy();
    window.siteLenis = null;
    root.classList.remove('gsap-on');
    if (window.console) console.warn('Scroll motion disabled:', err);
  }

  /* Lenis, synced to GSAP's ticker; in-page links glide and move focus to the target */
  function setupLenis() {
    if (!window.Lenis) return;
    lenis = new window.Lenis({ lerp: 0.1, smoothWheel: true });
    window.siteLenis = lenis;
    lenis.on('scroll', ST.update);
    tickerFn = function (t) { lenis.raf(t * 1000); };
    gsap.ticker.add(tickerFn);
    gsap.ticker.lagSmoothing(0);
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var u; try { u = new URL(a.href, location.href); } catch (x) { return; }
      if (u.origin !== location.origin || u.pathname !== location.pathname || !u.hash || u.hash === '#') return;
      var target = document.getElementById(decodeURIComponent(u.hash.slice(1)));
      if (!target) return;
      e.preventDefault();
      lenis.scrollTo(target, { offset: -16, duration: 1.2 });
      if (history.pushState) history.pushState(null, '', u.hash);
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    });
  }

  /* blocks rise 18px and fade in, in batches */
  function setupReveals() {
    // (the featured frames are not here: the zoom scenes own their size, and a reveal with overwrite would cancel it)
    var all = gsap.utils.toArray('.row2, .svc-c, .tile, .contact .wrap > *, .next, .meta, .cs-art, .exp-i');
    // outermost blocks only, so a child never fades inside a parent that is already fading
    var items = all.filter(function (el) { return !all.some(function (o) { return o !== el && o.contains(el); }); });
    var below = items.filter(function (el) { return el.getBoundingClientRect().top > window.innerHeight * 0.92; });
    if (!below.length) return;
    hidden = hidden.concat(below);
    gsap.set(below, { opacity: 0, y: 18 });
    function reveal(batch) { gsap.to(batch, { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out', stagger: 0.08, overwrite: true }); }
    // onLeave as well: a page opened at a deep link has already scrolled past what is above it
    ST.batch(below, { start: 'top 90%', once: true, interval: 0.08, onEnter: reveal, onLeave: reveal });
    // backstop: nothing may stay invisible once it is on screen
    function sweep() {
      var stuck = below.filter(function (el) {
        return !gsap.isTweening(el) && el.getBoundingClientRect().top < window.innerHeight * 0.98 && parseFloat(getComputedStyle(el).opacity) < 0.05;
      });
      if (stuck.length) reveal(stuck);
    }
    document.addEventListener('focusin', function (e) {
      var host = below.filter(function (el) { return el.contains(e.target) && parseFloat(getComputedStyle(el).opacity) < 0.99; });
      if (host.length) reveal(host);
    });
    var t;
    window.addEventListener('load', function () { setTimeout(sweep, 2000); });
    window.addEventListener('scroll', function () { clearTimeout(t); t = setTimeout(sweep, 300); }, { passive: true });
  }

  /* paragraphs read in word by word: each word starts muted and turns dark as you scroll through it */
  function setupReading() {
    if (!window.SplitText) return;
    gsap.utils.toArray('.sec .lead:not([data-split]), .sec .prose:not(.cs-c) > p:not(.more)').forEach(function (el) {
      var split = window.SplitText.create(el, { type: 'words' });
      readWords = readWords.concat(split.words);
      gsap.fromTo(split.words, { color: '#cbcbcb' }, {
        color: '#111111', ease: 'none', stagger: 0.07,
        scrollTrigger: { trigger: el, start: 'top 88%', end: 'top 36%', scrub: true }
      });
    });
  }

  /* Experience: the label stays pinned on the left (CSS sticky) and names the job you are reading */
  function setupExperience() {
    var now = document.querySelector('.exp-now'), items = gsap.utils.toArray('.exp .exp-i');
    if (!now || !items.length) return;
    function setNow(t) {
      if (now.textContent === t) return;
      gsap.to(now, { opacity: 0, y: -6, duration: 0.18, overwrite: true, onComplete: function () {
        now.textContent = t;
        gsap.fromTo(now, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.35, ease: 'power3.out' });
      } });
    }
    items.forEach(function (it) {
      var org = it.querySelector('h3').textContent.split(', ').slice(1).join(', ');
      var whenEl = it.querySelector('.exp-when');                     // a job may have no dates line
      var label = whenEl ? org + ' · ' + whenEl.textContent : org;
      ST.create({ trigger: it, start: 'top 55%', end: 'bottom 55%', onToggle: function (self) { if (self.isActive) setNow(label); } });
    });

    /* the left notes follow the right side exactly: the note whose job is under the middle of the screen is
       shown; passing into the next job cross-fades to its note while its arrow draws, tied to the scroll */
    var notes = gsap.utils.toArray('.notes .note');
    if (!notes.length || getComputedStyle(notes[0].parentNode).display === 'none') return;
    var words = notes.map(function (n) { return wordsOf(n); });
    var paths = notes.map(function (n) { return n.querySelectorAll('path'); });
    var arrows = notes.map(function (n) { return n.querySelector('.arrow'); });
    notes.forEach(function (n, i) { floatArrow(arrows[i], n); });
    function update() {
      var line = window.innerHeight * 0.5, w = [], sum = 0;
      items.forEach(function (it, i) {
        var r = it.getBoundingClientRect();
        var d = line < r.top ? r.top - line : line > r.bottom ? line - r.bottom : 0;
        var a = Math.max(0, 1 - d / 90); a = a * a * (3 - 2 * a);
        w[i] = a; sum += a;
      });
      if (!sum) { w[0] = 1; sum = 1; }
      notes.forEach(function (n, i) {
        // the note that is more than half the weight shows; the other waits, so two notes never overlap
        var k = Math.max(0, Math.min(1, (w[i] / sum - 0.5) * 2.4));
        n.style.visibility = k < 0.01 ? 'hidden' : 'visible';
        n.style.opacity = '1';
        gsap.set(arrows[i], { y: (1 - k) * 18, opacity: k });
        gsap.set(paths[i], { strokeDashoffset: 1 - Math.min(1, k * 1.15) });
        words[i].forEach(function (wd, j) {
          var p = Math.max(0, Math.min(1, k * 1.5 - (j / words[i].length) * 0.5));
          gsap.set(wd, { opacity: p, y: (1 - p) * 12, rotate: (1 - p) * (j % 2 ? 5 : -5) });
        });
      });
    }
    ST.create({ trigger: '.exp', start: 'top bottom', end: 'bottom top', onUpdate: update, onRefresh: update });
    update();
  }

  /* hand-written words: each word is its own span so it can pop in; the text stays whole for screen readers */
  function wordsOf(note) {
    var span = note.querySelector('span');
    if (!span.dataset.split) {
      span.dataset.split = '1';
      var txt = span.textContent;
      span.setAttribute('aria-label', txt);
      span.textContent = '';
      txt.split(' ').forEach(function (w, i, arr) {
        var s = document.createElement('span'); s.className = 'nw'; s.setAttribute('aria-hidden', 'true'); s.textContent = w;
        s.style.display = 'inline-block';
        span.appendChild(s); if (i < arr.length - 1) span.appendChild(document.createTextNode(' '));
        hidden.push(s);
      });
    }
    return gsap.utils.toArray(span.querySelectorAll('.nw'));
  }
  /* a slow, loose float so the arrow never sits dead still; stops while its note is off screen */
  function floatArrow(svg, note) {
    if (!svg) return;
    var tw = gsap.to(svg, { rotation: -2.5, x: 3, duration: 1.7 + Math.random() * 0.6, ease: 'sine.inOut', yoyo: true, repeat: -1, transformOrigin: '10% 50%' });
    ST.create({ trigger: note, start: 'top bottom', end: 'bottom top', onToggle: function (self) { tw.paused(!self.isActive); } });
  }
  /* About notes for At a glance, Skills and Education: the arrow draws itself, the words pop in one by one */
  function setupNotes() {
    gsap.utils.toArray('.note--solo').forEach(function (n) {
      if (getComputedStyle(n).display === 'none') return;
      var ws = wordsOf(n), ps = n.querySelectorAll('path'), svg = n.querySelector('.arrow');
      gsap.set(ps, { strokeDashoffset: 1 });
      gsap.set(ws, { opacity: 0, y: 16, rotate: function (i) { return i % 2 ? 7 : -7; }, scale: 0.7 });
      hidden.push.apply(hidden, ps);
      var tl = gsap.timeline({ paused: true })
        .to(ps, { strokeDashoffset: 0, duration: 1, ease: 'power2.inOut', stagger: 0.55 }, 0)
        .to(ws, { opacity: 1, y: 0, rotate: 0, scale: 1, duration: 0.55, ease: 'back.out(2.4)', stagger: 0.06 }, 0.5);
      ST.create({ trigger: n, start: 'top 88%', once: true, onEnter: function () { tl.play(); floatArrow(svg, n); } });
    });
  }

  /* photographs drift against the page; the 1.1 scale keeps the frame filled */
  function setupParallax() {
    gsap.utils.toArray('.art--cover img').forEach(function (img) {
      var box = img.closest('.art, .strip');
      gsap.fromTo(img, { yPercent: -5, scale: 1.1 }, {
        yPercent: 5, scale: 1.1, ease: 'none',
        scrollTrigger: { trigger: box, start: 'top bottom', end: 'bottom top', scrub: true }
      });
    });
  }

  /* result numbers count up once; the real number stays in the page for screen readers */
  function setupCounters() {
    gsap.utils.toArray('.stats b').forEach(function (b) {
      var text = b.textContent.trim();
      var m = text.match(/^([^\d]*)(\d[\d,]*\.?\d*)(.*)$/);
      if (!m) return;
      var pre = m[1], num = m[2], suf = m[3];
      var val = parseFloat(num.replace(/,/g, '')), dec = (num.split('.')[1] || '').length, comma = num.indexOf(',') > -1;
      var o = { v: 0 };
      function fmt(v) {
        var s = v.toFixed(dec);
        if (comma) s = Number(s).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
        return pre + s + suf;
      }
      var real = document.createElement('span'), vis = document.createElement('span');
      real.className = 'cnt-real'; real.textContent = text;            // stays in the page (screen readers, layout width)
      vis.className = 'cnt-vis'; vis.setAttribute('aria-hidden', 'true'); vis.textContent = fmt(0);
      b.classList.add('cnt'); b.textContent = ''; b.appendChild(real); b.appendChild(vis);
      counters.push({ el: b, text: text });
      ST.create({
        trigger: b, start: 'top 90%', once: true,
        onEnter: function () {
          gsap.to(o, { v: val, duration: 1.6, ease: 'power2.out', onUpdate: function () { vis.textContent = fmt(o.v); }, onComplete: function () { vis.textContent = text; } });
        }
      });
    });
  }

  /* marquee: the base speed is 45s per loop; fast scrolling speeds it up, then it settles */
  function setupMarquee() {
    var all = gsap.utils.toArray('[data-marquee]');
    if (!all.length) return;
    var tws = [], vel = 0, ts = 1;
    all.forEach(function (m, i) {
      m.style.animation = 'none';
      var rev = m.getAttribute('data-dir') === 'right';
      var tw = rev ? gsap.fromTo(m, { xPercent: -50 }, { xPercent: 0, duration: 40, ease: 'none', repeat: -1 }) : gsap.to(m, { xPercent: -50, duration: 45, ease: 'none', repeat: -1 });
      tws.push(tw);
      ST.create({ trigger: m.parentNode, start: 'top bottom', end: 'bottom top', onToggle: function (s) { tw.paused(!s.isActive); } });
    });
    ST.create({ onUpdate: function (self) { vel = Math.max(vel, Math.abs(self.getVelocity())); } });
    gsap.ticker.add(function () {
      var target = 1 + Math.min(vel / 300, 5);
      ts += (target - ts) * 0.08;
      tws.forEach(function (tw) { tw.timeScale(ts); });
      vel *= 0.9;
    });
  }

  /* statement headlines: the lines rise in as each section arrives */
  function setupStatements() {
    gsap.utils.toArray('.stmt').forEach(function (sec) {
      var inner = gsap.utils.toArray('.stmt-h .ln > span', sec);
      if (!inner.length) return;
      gsap.set(inner, { yPercent: 105 }); hidden.push.apply(hidden, inner);
      ST.create({ trigger: sec.querySelector('.stmt-h'), start: 'top 85%', once: true, onEnter: function () { gsap.to(inner, { yPercent: 0, duration: 1, ease: 'expo.out', stagger: 0.1 }); } });
      // sideways drift tied to the scroll: lines 1 and 3 slide to the right, lines 2 and 4 slide to the left.
      // Each line only travels as far as it has room (the space left beside its text), so nothing leaves the screen.
      var heading = sec.querySelector('.stmt-h');
      gsap.utils.toArray('.ln', heading).forEach(function (ln, i) {
        var toRight = i % 2 === 0;
        function room() {
          var rg = document.createRange(); rg.selectNodeContents(ln.firstElementChild);
          var text = rg.getBoundingClientRect().width, box = ln.parentNode.getBoundingClientRect().width;
          var indent = parseFloat(getComputedStyle(ln).paddingLeft) || 0;
          return Math.max(0, Math.min(box - indent - text, window.innerWidth * 0.11)) * 0.94;
        }
        gsap.fromTo(ln, { x: function () { return toRight ? 0 : room(); } }, {
          x: function () { return toRight ? room() : 0; }, ease: 'none',
          scrollTrigger: { trigger: heading, start: 'top 92%', end: 'bottom 20%', scrub: 0.6, invalidateOnRefresh: true }
        });
      });
    });
  }

  /* footer: the name rises into its frame as the page ends */
  function setupFooter() {
    var w = document.querySelector('.foot-mark span');
    if (!w) return;
    gsap.set(w, { yPercent: 105 }); hidden.push(w);
    ST.create({ trigger: '.foot-mark', start: 'top 96%', once: true, onEnter: function () { gsap.to(w, { yPercent: 0, duration: 1.1, ease: 'expo.out' }); } });
  }

  /* phones: the sticky header tucks away on the way down and returns on the way up */
  function setupHeader() {
    var top = document.querySelector('.top');
    if (!top) return;
    var mq = window.matchMedia('(max-width: 47.99rem)'), away = false;
    ST.create({
      start: 0, end: 'max',
      onUpdate: function (self) {
        var want = mq.matches && !root.classList.contains('menu-open') && self.direction === 1 && self.scroll() > 140;
        if (want !== away) { away = want; gsap.to(top, { yPercent: away ? -100 : 0, duration: 0.35, ease: 'power3.out', overwrite: true }); }
      }
    });
  }

  /* reading progress along case studies */
  function setupProgress() {
    if (!document.querySelector('.cs-h')) return;
    var bar = document.createElement('div');
    bar.className = 'read-bar'; bar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bar);
    gsap.fromTo(bar, { scaleX: 0 }, { scaleX: 1, ease: 'none', scrollTrigger: { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: 0.2 } });
  }
})();
