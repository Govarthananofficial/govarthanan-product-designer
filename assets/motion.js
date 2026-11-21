/* Scroll motion: GSAP 3.15 (ScrollTrigger, SplitText) and Lenis, self-hosted in /assets/vendor.
   - Lenis smooths wheel scrolling and is driven by GSAP's ticker, so ScrollTrigger always reads the same position.
   - Blocks rise and fade in as they enter (batched, so a row of cards staggers).
   - The one text animation: words start muted and turn to their real colour as you scroll through them (all text).
   - Result numbers count up once; the footer name rises into its frame.
   - The marquee speeds up with scroll velocity, slows on hover and can be dragged.
   - Parallax: picture frames open as they arrive and the pictures drift inside them; the home hero and the statement layers slide at different speeds.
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
    setupLenis(); setupReveals(); setupReading(); setupBodyReading(); setupExperience(); setupParallax(); setupCounters(); setupMarquee(); setupFooter();
    window.addEventListener('load', function () { ST.refresh(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ST.refresh(); });
  } catch (err) {
    // hand the page back untouched
    try { gsap.set(hidden, { clearProps: 'opacity,visibility,transform,strokeDashoffset,clipPath' }); } catch (e) {}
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
      lenis.scrollTo(target, { offset: -88, duration: 1.2 });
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
    var isCard = function (el) { return el.matches('.svc-c, .tile, .cs-art, .next, .meta, .exp-i'); };
    gsap.set(below, { opacity: 0, y: 24 });
    gsap.set(below.filter(isCard), { y: 56 });
    /* cards rise and settle slowly (no bounce); text blocks use the shorter ease-out */
    function reveal(batch) {
      var cards = batch.filter(isCard), rest = batch.filter(function (el) { return !isCard(el); });
      if (rest.length) gsap.to(rest, { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out', stagger: 0.08, overwrite: true });
      if (cards.length) gsap.to(cards, { opacity: 1, y: 0, duration: 1.2, ease: 'expo.out', stagger: 0.12, overwrite: true });
    }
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

  /* The one text animation, used for every piece of text: each word starts muted and turns to its real colour as you scroll through it.
     The big black-section headings (stmt-h) stay light the whole time; on the other black-section text the words start dark grey and turn light; elsewhere they start light grey and turn dark. */
  function setupReading() {
    if (!window.SplitText) return;
    var READ = '.hero-h, .hero-sub, .page-t, .lead, .stmt-p, .contact-h > [aria-hidden="true"], .contact-p, .who-h, .who span';
    var all = gsap.utils.toArray(READ).filter(function (el) { var hid = el.closest('[aria-hidden="true"]'); return !el.closest('.sr') && !(hid && !hid.parentNode.classList.contains('contact-h')) && el.textContent.trim() && el.textContent.trim().split(' ').length <= 40; });   // short lines only: long paragraphs stay plain text (hundreds of per-word tweens made pages lag)
    var els = all.filter(function (el) { return !all.some(function (o) { return o !== el && o.contains(el); }); });
    var rootStyle = getComputedStyle(document.documentElement);
    function tokenColour(n) { return rootStyle.getPropertyValue(n).trim(); }   // the dim starting colour comes from the design tokens
    els.forEach(function (el) {
      var dark = !!el.closest('.stmt, .hiw-r--ax, .st-ch--dark');
      if (el.getBoundingClientRect().top < window.innerHeight * 0.8) { if (!dark && !el.matches('.hero-h, .page-t, .contact-h > [aria-hidden="true"]')) el.classList.add('is-read'); return; }   // already on screen when the page opens: it stays fully readable
      var split = window.SplitText.create(el, { type: 'words', aria: 'none' });
      var finals = split.words.map(function (w) { return getComputedStyle(w).color; });   // the colour each word is meant to have
      readWords = readWords.concat(split.words);
      var keepOwn = el.matches('.hero-h, .page-t, .contact-h > [aria-hidden="true"]');   // headlines keep the colours they were designed with
      if (!dark && !keepOwn) el.classList.add('is-read');
      gsap.fromTo(split.words, { color: tokenColour(dark ? '--color-dark-muted' : '--color-border-strong') }, {
        color: function (i) { return (dark || keepOwn) ? finals[i] : tokenColour('--color-text'); }, ease: 'none', stagger: 0.07,
        scrollTrigger: { trigger: el, start: 'top 88%', end: 'top 36%', scrub: true }
      });
    });
  }

  /* Body copy on every page: light grey until it has scrolled into view, then it turns near-black. One IntersectionObserver for all blocks, no scroll triggers. */
  function setupBodyReading() {
    var BLOCK = 'main p, main li, main dd, main blockquote';
    var SKIP = '.sr, .hl, .st-ch--dark, .stats, .st-aside, .st-n, .st-tag, .st-meta, .st-hero, .st-next, .chips, .hiw2-chips, .kind-l, .stmt, .hiw-ai, .hiw-r--ax, .aipanel, .menu, .cm, .consent, .mesk, .foot, .top, [aria-hidden="true"], details:not([open])';
    var all = gsap.utils.toArray(BLOCK).filter(function (el) { return !el.closest(SKIP) && !el.classList.contains('is-read') && !el.querySelector(BLOCK) && !el.closest('.lead, .hero-sub, .contact-p, .who span, .hero-h, .page-t, .stmt-p') && el.textContent.trim().length > 1; });
    var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (!en.isIntersecting) return; en.target.classList.remove('rd-pending'); en.target.classList.add('is-read'); io.unobserve(en.target); });
    }, { rootMargin: '0px 0px -14% 0px', threshold: 0 }) : null;
    all.forEach(function (el) {
      if (!io || el.getBoundingClientRect().top < window.innerHeight * 0.8) { el.classList.add('is-read'); return; }   // already on screen at load: fully readable
      el.classList.add('rd-pending'); io.observe(el);
    });
  }

  /* Experience: the label and the hand-written note on the left always belong to the job at the top of the list on the right.
     One rule picks the job (the one at, or nearest to, a line a third of the way down the screen) and both follow it. */
  function setupExperience() {
    var now = document.querySelector('.exp-now'), items = gsap.utils.toArray('.exp .exp-i');
    if (!items.length) return;
    var labels = items.map(function (it) {
      var org = it.querySelector('h3').textContent.split(', ').slice(1).join(', ');
      var whenEl = it.querySelector('.exp-when');                     // a job may have no dates line
      return whenEl ? org + ' · ' + whenEl.textContent : org;
    });
    // The job changes only when the next job's title reaches the very place where the left label ("Experience") is pinned.
    var pin = document.getElementById('exp-t');
    function lineY() { var r = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16; var top = pin ? parseFloat(getComputedStyle(pin.parentNode).top) : NaN; return isNaN(top) ? r * 5.5 : top; }   // where the label is pinned (it stays there while the jobs scroll past)
    function current() {
      var line = lineY() + 30, best = 0;   // the title must be at the label's own row, not before
      items.forEach(function (it, i) { var h = it.querySelector('h3') || it; if (h.getBoundingClientRect().top <= line) best = i; });
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4 && document.querySelector('.exp').getBoundingClientRect().bottom <= window.innerHeight + 200) best = items.length - 1;   // end of the page: the last job
      return best;
    }

    // the label: swaps to the text of the job in charge, always the latest one asked for
    var shown = -1;
    function showLabel(i) {
      if (!now || i === shown) return;
      var first = shown === -1; shown = i;
      now.textContent = labels[i];
    }

    // the notes: only the note of the job in charge is shown
    var notes = gsap.utils.toArray('.notes .note');
    var haveNotes = notes.length && getComputedStyle(notes[0].parentNode).display !== 'none';
    var active = -1;
    function showNote(i) {
      if (!haveNotes || i === active) return;
      active = i;
      notes.forEach(function (n, k) { n.style.visibility = k === i ? 'visible' : 'hidden'; n.style.opacity = k === i ? '1' : '0'; });
    }

    // The pinned column would leave the screen before the last job's title reaches it, so the last job could never be named.
    // Give the list just enough room at the bottom to keep the column pinned until then.
    var list = document.querySelector('.exp'), column = pin && pin.parentNode;
    function room() {
      if (!list || !column) return;
      list.style.paddingBottom = '0px';
      if (getComputedStyle(column).position !== 'sticky') return;
      var last = items[items.length - 1], keep = now ? now.textContent : '', tall = column.offsetHeight;
      if (now) { labels.forEach(function (t) { now.textContent = t; tall = Math.max(tall, column.offsetHeight); }); now.textContent = keep; }   // the tallest the column gets (a long label wraps)
      list.style.paddingBottom = Math.max(40, tall - last.offsetHeight + 12) + 'px';
    }
    room(); ST.addEventListener('refreshInit', room); window.addEventListener('resize', room);

    // the hand-written note fades out before it reaches the line that ends this section, so it never overlaps the next one
    var notesBox = document.querySelector('.notes'), endSec = list && list.closest('section');
    function fadeNotes() {
      if (!notesBox || !endSec || getComputedStyle(notesBox).position !== 'absolute') { if (notesBox) notesBox.style.opacity = ''; return; }
      var gap = endSec.getBoundingClientRect().bottom - notesBox.getBoundingClientRect().bottom;
      notesBox.style.opacity = String(Math.max(0, Math.min(1, gap / 60)));
    }
    function update() { var i = current(); showLabel(i); showNote(i); fadeNotes(); }
    ST.create({ trigger: '.exp', start: 'top bottom', end: 'bottom top', onUpdate: update, onRefresh: update, onToggle: update });
    update();
  }



  /* PARALLAX. Lenis already smooths the scroll, so every scrub here follows it exactly (scrub: true): a second layer of
     smoothing on top is what made scrolling feel slow and sticky. Only transforms are animated.
     - pictures drift inside their frames (the scale keeps the frame filled)
     - on wide screens: the home hero words rise away while the portrait sinks and shrinks; in the black statement the big
       words and the small text slide past each other */
  function setupParallax() {
    // each big picture opens from a slightly inset frame as its card arrives, then drifts gently while you scroll past
    gsap.utils.toArray('.art--cover').forEach(function (art) {
      var img = art.querySelector('img'); if (!img) return;
      if (art.getBoundingClientRect().top > window.innerHeight * 0.85) {
        var rad = getComputedStyle(art).borderTopLeftRadius || '8px';
        gsap.set(art, { clipPath: 'inset(10% 7% 10% 7% round ' + rad + ')' });
        hidden.push(art);
        ST.create({ trigger: art, start: 'top 88%', once: true, onEnter: function () { gsap.to(art, { clipPath: 'inset(0% 0% 0% 0% round ' + rad + ')', duration: 1.3, ease: 'expo.out', clearProps: 'clipPath' }); } });
      }
      gsap.fromTo(img, { yPercent: -4, scale: 1.1 }, {
        yPercent: 4, scale: 1.1, ease: 'none',
        scrollTrigger: { trigger: art, start: 'top bottom', end: 'bottom top', scrub: true }
      });
    });
    gsap.matchMedia().add('(min-width: 64rem)', function () {
      var copy = document.querySelector('.hero-copy'), pic = document.querySelector('.hero-img');
      if (copy && pic) {
        gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } })
          .to(copy, { y: -110, opacity: 0.15 }, 0).to(pic, { y: 70, scale: 0.9 }, 0);
      }
      gsap.utils.toArray('.stmt').forEach(function (sec) {
        var h = sec.querySelector('.stmt-h'), p = sec.querySelector('.stmt-p');
        var st = { trigger: sec, start: 'top bottom', end: 'bottom top', scrub: true };
        if (h) gsap.fromTo(h, { y: 60 }, { y: -60, ease: 'none', scrollTrigger: st });
        if (p) gsap.fromTo(p, { y: 150 }, { y: -50, ease: 'none', scrollTrigger: st });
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

  /* footer: the name rises into its frame as the page ends */
  function setupFooter() {
    var w = document.querySelector('.foot-mark span');
    if (!w) return;
    gsap.set(w, { yPercent: 105 }); hidden.push(w);
    ST.create({ trigger: '.foot-mark', start: 'top 96%', once: true, onEnter: function () { gsap.to(w, { yPercent: 0, duration: 1.1, ease: 'expo.out' }); } });
  }

  /* marquee: the base speed is 45s per loop; fast scrolling speeds it up, then it settles */
  function setupMarquee() {
    var all = gsap.utils.toArray('[data-marquee]');
    if (!all.length) return;
    var tws = [], vel = 0, ts = 1, hold = [], holdTo = [];
    all.forEach(function (m, i) {
      m.style.animation = 'none';
      var rev = m.getAttribute('data-dir') === 'right';
      var tw = rev ? gsap.fromTo(m, { xPercent: -50 }, { xPercent: 0, duration: 40, ease: 'none', repeat: -1 }) : gsap.to(m, { xPercent: -50, duration: 45, ease: 'none', repeat: -1 });
      tws.push(tw);
      ST.create({ trigger: m.parentNode, start: 'top bottom', end: 'bottom top', onToggle: function (s) { tw.paused(!s.isActive); } });
      /* hover or keyboard focus slows the strip; dragging scrubs it, and a drag never counts as a click */
      hold[i] = 1; holdTo[i] = 1;
      var host = m.parentNode, drag = null, moved = 0;
      host.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') holdTo[i] = 0.12; });
      host.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse' && !drag) holdTo[i] = 1; });
      host.addEventListener('focusin', function () { holdTo[i] = 0; });
      host.addEventListener('focusout', function () { holdTo[i] = 1; });
      host.addEventListener('pointerdown', function (e) {
        if (e.button !== 0 || e.pointerType === 'touch') return;
        drag = { x: e.clientX }; moved = 0;
      });
      window.addEventListener('pointermove', function (e) {
        if (!drag) return;
        var dx = e.clientX - drag.x; drag.x = e.clientX; moved += Math.abs(dx);
        if (moved > 6) { host.classList.add('is-drag'); holdTo[i] = 0; hold[i] = 0; }
        if (host.classList.contains('is-drag')) {
          var half = m.scrollWidth / 2 || 1, p = tw.progress() + (rev ? 1 : -1) * dx / half;
          tw.progress(((p % 1) + 1) % 1);
        }
      });
      window.addEventListener('pointerup', function () { if (!drag) return; drag = null; host.classList.remove('is-drag'); holdTo[i] = 1; });
      host.addEventListener('click', function (e) { if (moved > 6) { e.preventDefault(); e.stopPropagation(); moved = 0; } }, true);
    });
    ST.create({ onUpdate: function (self) { vel = Math.max(vel, Math.abs(self.getVelocity())); } });
    gsap.ticker.add(function () {
      var target = 1 + Math.min(vel / 300, 5);
      ts += (target - ts) * 0.08;
      tws.forEach(function (tw, i) { hold[i] += (holdTo[i] - hold[i]) * 0.12; tw.timeScale(ts * hold[i]); });
      vel *= 0.9;
    });
  }

})();
