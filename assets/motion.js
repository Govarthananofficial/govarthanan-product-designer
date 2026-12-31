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
    setupLenis(); setupReveals(); setupExperience(); setupParallax(); setupCounters(); setupMarquee(); setupFooter();
    setupTitles(); setupRows(); setupSkills(); setupSteps(); setupRecs(); setupFrames(); setupPreview();
    window.addEventListener('load', function () { ST.refresh(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ST.refresh(); });
  } catch (err) {
    // hand the page back untouched
    try { gsap.set(hidden, { clearProps: 'opacity,visibility,transform,strokeDashoffset,clipPath,--ln' }); } catch (e) {}
    try { gsap.set(readWords, { clearProps: 'color,--on' }); } catch (e) {}      // words that were waiting to turn dark go back to normal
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
    var all = gsap.utils.toArray('.row2 > .lab, .row2 .lead, .row2 .prose > p, .who li, .tu li, .hiw2-i, .svc-c, .tile, .wk, .contact .wrap > *, .next, .meta, .cs-art, .exp-i, .stats > *, .story .st-ch > .st-h2, .story .st-c > *, .page-h .lead');
    // outermost blocks only, so a child never fades inside a parent that is already fading
    var items = all.filter(function (el) { return !all.some(function (o) { return o !== el && o.contains(el); }); });
    var below = items.filter(function (el) { return el.getBoundingClientRect().top > window.innerHeight * 0.92; });
    if (!below.length) return;
    hidden = hidden.concat(below);
    var isCard = function (el) { return el.matches('.svc-c, .tile, .cs-art, .next, .meta, .exp-i, .who li, .tu li, .hiw2-i, .wk'); };
    gsap.set(below, { opacity: 0, y: 24 });
    var cardsBelow = below.filter(isCard); if (cardsBelow.length) gsap.set(cardsBelow, { y: 56 });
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
    var pinCol = document.getElementById('exp-t');
    if (!pinCol || getComputedStyle(pinCol.parentNode).position !== 'sticky') return;   // the list is a plain grid now: nothing to follow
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
  }

  /* Result numbers count once, when they are properly in view; the real number stays in the page for screen readers.
     data-from="16.7" starts from that value instead of 0 (a time that went down counts down). With two numbers in one text, the last one counts. */
  function setupCounters() {
    var intro = document.querySelector('.intro'), curtain = !!intro && !root.classList.contains('no-intro') && getComputedStyle(intro).display !== 'none';
    gsap.utils.toArray('.stats b, .xp-figs dt, .about-stats dd, .feat-s dt, .jrk-leg dt').forEach(function (b) {
      var node = [].slice.call(b.childNodes).filter(function (n) { return n.nodeType === 3 && /\d/.test(n.nodeValue); }).pop();
      if (!node) return;
      var text = node.nodeValue.trim(), start = parseFloat(b.getAttribute('data-from')) || 0;
      var m = text.match(start ? /^(.*?)(\d[\d,]*\.?\d*)([^\d]*)$/ : /^([^\d]*)(\d[\d,]*\.?\d*)(.*)$/);
      if (!m) return;
      var pre = m[1], num = m[2], suf = m[3];
      var val = parseFloat(num.replace(/,/g, '')), dec = (num.split('.')[1] || '').length, comma = num.indexOf(',') > -1;
      var o = { v: start };
      function fmt(v) {
        var s = v.toFixed(dec);
        if (comma) s = Number(s).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
        return pre + s + suf;
      }
      var host = document.createElement('span'), real = document.createElement('span'), vis = document.createElement('span');
      real.className = 'cnt-real'; real.textContent = text;            // stays in the page (screen readers, layout width)
      vis.className = 'cnt-vis'; vis.setAttribute('aria-hidden', 'true'); vis.textContent = fmt(start);
      host.className = 'cnt'; host.appendChild(real); host.appendChild(vis);
      b.replaceChild(host, node);
      counters.push({ el: host, text: text });
      var hero = !!b.closest('.hero-proof');
      var len = 0;      // a number that counts down starts wider ("16.7 s") than it ends ("2.3 s"): keep room for it, so it never runs into its label
      function show(t) { vis.textContent = t; if (hero && start && t.length !== len) { len = t.length; b.style.minWidth = t === text ? '' : t.length > text.length ? '2.65em' : ''; } }
      show(fmt(start));
      function run(wait) { gsap.to(o, { v: val, duration: 2, delay: wait, ease: 'power2.out', onUpdate: function () { show(fmt(o.v)); }, onComplete: function () { show(text); } }); }
      if (hero && curtain) {   // the opening signature covers the page: count once the curtain lifts
        var went = false, go = function () { if (went) return; went = true; run(0.5); };
        document.addEventListener('animationend', function (e) { if (e.animationName === 'intro-lift') go(); });
        window.addEventListener('load', function () { setTimeout(go, 12500); });
      } else ST.create({ trigger: b, start: hero ? 'top bottom' : 'top 82%', once: true, onEnter: function () { run(hero ? 0.6 : 0.35); } });   // the short wait lets the row fade in first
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
      var rev = m.getAttribute('data-dir') === 'right', secs = +m.getAttribute('data-secs') || 0;
      var tw = rev ? gsap.fromTo(m, { xPercent: -50 }, { xPercent: 0, duration: secs || 40, ease: 'none', repeat: -1 }) : gsap.to(m, { xPercent: -50, duration: secs || 45, ease: 'none', repeat: -1 });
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

  /* Page and case-study titles: each line rises out of its own mask. Skipped when the title has already been on screen
     for a moment (slow connection), so it never disappears and comes back. */
  function setupTitles() {
    if (!window.SplitText) return;
    var paint = performance.getEntriesByName && performance.getEntriesByName('first-contentful-paint')[0];
    if (paint && performance.now() - paint.startTime > 300) return;
    gsap.utils.toArray('.page-t, .st-title').forEach(function (el) {
      if (el.getBoundingClientRect().top > window.innerHeight) return;
      window.SplitText.create(el, {
        type: 'lines', mask: 'lines', autoSplit: true, linesClass: 'tl-line',
        onSplit: function (self) { return gsap.from(self.lines, { yPercent: 110, duration: 1.1, ease: 'expo.out', stagger: 0.09, delay: 0.1 }); }
      });
    });
  }

  /* Rows (experience, work index, skills): the divider draws from the left, then the row's parts rise in one after another */
  function setupRows() {
    gsap.utils.toArray('.xp > li, .wi > li, .sk > div, .ed > li').forEach(function (row) {
      if (row.getBoundingClientRect().top < window.innerHeight * 0.92) return;   // already on screen: leave it alone
      var parts = row.matches('.xp > li') ? [row.querySelector('.xp-who')].concat(gsap.utils.toArray('.xp-figs > div, .xp-note', row)) : gsap.utils.toArray(row.children);
      hidden.push(row); hidden = hidden.concat(parts);
      gsap.set(row, { '--ln': 0 }); gsap.set(parts, { opacity: 0, y: 28 });
      var tl = gsap.timeline({ paused: true })
        .to(row, { '--ln': 1, duration: 1.1, ease: 'expo.inOut' }, 0)
        .to(parts, { opacity: 1, y: 0, duration: 0.9, ease: 'expo.out', stagger: 0.07, clearProps: 'opacity,transform' }, 0.25);   // cleared so the hover styles work afterwards
      ST.create({ trigger: row, start: 'top 92%', once: true, onEnter: function () { tl.play(); } });
      row.addEventListener('focusin', function () { tl.progress(1); });
    });
  }

  /* Skills: the big text starts grey and turns black word by word as you scroll, strictly in reading order. One timeline for the whole list,
     so a row never starts before the one above it has finished; each row gets a share of the scroll equal to its height. */
  function setupSkills() {
    var list = document.querySelector('.sk'); if (!list || list.getBoundingClientRect().top < window.innerHeight * 0.8) return;
    var dim = getComputedStyle(root).getPropertyValue('--color-border-strong').trim(), full = getComputedStyle(root).getPropertyValue('--color-text').trim();
    var tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: list, start: 'top 80%', end: 'bottom 68%', scrub: true } });
    gsap.utils.toArray('.sk > div').forEach(function (row) {
      var parts = [], chars = 0;
      gsap.utils.toArray('li', row).forEach(function (li) {
        var words = li.textContent.split(' '); li.textContent = '';
        words.forEach(function (w, k) {
          var el = document.createElement('span'); el.className = 'w'; el.textContent = w;
          if (k) li.appendChild(document.createTextNode(' '));
          li.appendChild(el); chars += w.length;
          parts.push({ len: w.length, els: k === words.length - 1 ? [el, li] : [el] });   // the comma belongs to the li, so it turns with the last word
        });
      });
      var height = row.offsetHeight;
      parts.forEach(function (p) {
        readWords = readWords.concat(p.els);
        tl.fromTo(p.els, { color: dim }, { color: full, duration: height * p.len / chars, immediateRender: true });
      });
    });
  }

  /* Home, recommendations: each quote lights up word by word as its panel rises, and while the second panel slides over the first,
     the first one steps back a little. */
  function setupRecs() {
    var p = gsap.utils.toArray('.recs:not(.recs--full) > .rec');
    p.forEach(function (r) {
      var q = r.querySelector('.rec-q'); if (!q || !window.SplitText || r.getBoundingClientRect().top < window.innerHeight * 0.8) return;
      var words = window.SplitText.create(q, { type: 'words', aria: 'none' }).words; readWords = readWords.concat(words);
      gsap.fromTo(words, { color: r.classList.contains('rec--dark') ? '#4c4c53' : '#b4b4bb' }, { color: getComputedStyle(r).color, ease: 'none', stagger: 0.3, scrollTrigger: { trigger: r, start: 'top 72%', end: 'top 22%', scrub: true } });
    });
    if (p.length < 2 || getComputedStyle(p[0]).position !== 'sticky') return;
    gsap.to(p[0], { scale: 0.94, ease: 'none', scrollTrigger: { trigger: p[1], start: 'top 85%', end: 'top ' + 7 * (parseFloat(getComputedStyle(root).fontSize) || 16), scrub: true } });
  }

  /* About, How I work: each step's bar fills and its name turns black, one after another, as you scroll. */
  function setupSteps() {
    var list = document.querySelector('.hw'); if (!list || list.getBoundingClientRect().top < window.innerHeight * 0.8) return;
    var css = getComputedStyle(root), dim = css.getPropertyValue('--color-border-strong').trim(), full = css.getPropertyValue('--color-text').trim();
    var tl = gsap.timeline({ defaults: { ease: 'none', duration: 1 }, scrollTrigger: { trigger: list, start: 'top 82%', end: 'bottom 55%', scrub: true } });
    gsap.utils.toArray('li', list).forEach(function (li) {
      var h = li.querySelector('h3'); readWords.push(li, h);
      tl.fromTo(li, { '--on': 0 }, { '--on': 1, immediateRender: true }).fromTo(h, { color: dim }, { color: full, duration: 0.5, immediateRender: true }, '<');
    });
  }

  /* Pictures that are not covers: the frame opens from top to bottom as it arrives */
  function setupFrames() {
    gsap.utils.toArray('.wk-img, .feat-img, .about-photo .glitch, .ph-pic, .story .st-wide img').forEach(function (f) {
      if (f.closest('details') || f.getBoundingClientRect().top < window.innerHeight * 0.9) return;
      var rad = getComputedStyle(f).borderTopLeftRadius || '0px';
      gsap.set(f, { clipPath: 'inset(0% 0% 100% 0% round ' + rad + ')' }); hidden.push(f);
      ST.create({ trigger: f, start: 'top 88%', once: true, onEnter: function () { gsap.to(f, { clipPath: 'inset(0% 0% 0% 0% round ' + rad + ')', duration: 1.2, ease: 'expo.inOut', clearProps: 'clipPath' }); } });
    });
  }

  /* Work index: a large preview follows the mouse, leans with its speed, and the next picture slides in over the last */
  function setupPreview() {
    var list = document.querySelector('.wi');
    if (!list || !window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 64rem)').matches) return;
    var box = document.createElement('div'); box.className = 'wi-float'; box.setAttribute('aria-hidden', 'true');
    document.body.appendChild(box); list.classList.add('has-float');
    gsap.set(box, { xPercent: -50, yPercent: -50, scale: 0.6, opacity: 0 });
    var x = gsap.quickTo(box, 'x', { duration: 0.6, ease: 'power3' }), y = gsap.quickTo(box, 'y', { duration: 0.6, ease: 'power3' }), rot = gsap.quickTo(box, 'rotation', { duration: 0.5, ease: 'power3' });
    var open = false, lastX = 0, lastI = -1, idle;
    var rows = gsap.utils.toArray('li', list), pics = rows.map(function (li) {
      var src = li.querySelector('.wi-p img'), im = document.createElement('img'); im.alt = ''; im.decoding = 'async'; if (src) im.src = src.currentSrc || src.src; box.appendChild(im); return im;
    });
    /* kept beside the pointer and inside the window, on the side away from the status text */
    function place(e, now) {
      var w = box.offsetWidth / 2, h = box.offsetHeight / 2, px = gsap.utils.clamp(w + 16, window.innerWidth - w - 16, e.clientX + w + 40), py = gsap.utils.clamp(h + 80, window.innerHeight - h - 16, e.clientY);
      if (now) { x(px, px); y(py, py); } else { x(px); y(py); }
    }
    function show(i) {
      if (i === lastI) return;
      var from = i > lastI ? 100 : -100, first = lastI < 0; lastI = i;
      pics.forEach(function (p, k) { gsap.set(p, { zIndex: k === i ? 2 : (+p.style.zIndex === 2 ? 1 : 0) }); });
      gsap.killTweensOf(pics[i]);
      gsap.fromTo(pics[i], { yPercent: first ? 0 : from, scale: 1.15 }, { yPercent: 0, scale: 1, duration: 0.6, ease: 'expo.out' });
    }
    list.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var li = e.target.closest('li'); if (!li) return;
      place(e, !open); show(rows.indexOf(li));
      if (!open) { open = true; lastX = e.clientX; gsap.to(box, { scale: 1, opacity: 1, duration: 0.5, ease: 'expo.out', overwrite: 'auto' }); }
      rot(gsap.utils.clamp(-7, 7, (e.clientX - lastX) * 0.6)); lastX = e.clientX;
      clearTimeout(idle); idle = setTimeout(function () { rot(0); }, 90);
    });
    function close() { if (!open) return; open = false; lastI = -1; gsap.to(box, { scale: 0.6, opacity: 0, duration: 0.35, ease: 'power3.out', overwrite: 'auto' }); }
    list.addEventListener('pointerleave', close);
    window.addEventListener('scroll', function () { if (open && !list.matches(':hover')) close(); }, { passive: true });
  }

})();
