/* MESK: a small floating character on every page. Its eyes follow the pointer, it blinks, it reacts to links and clicks,
   it falls asleep when nothing happens, and clicking it opens a chat that answers questions about the portfolio.
   This file only draws and animates the character. The chat (mesk-chat.js), its styles (mesk.css) and its facts (mesk-kb.json)
   are loaded when they are needed, so the page itself stays as light as before.
   Under reduced motion the character stays still and the chat works the same. */
(function () {
  'use strict';
  var d = document, root = d.documentElement, w = window;
  var cs = d.currentScript;
  var ver = '';
  try { ver = new URL(cs.src).search; } catch (e) {}
  var mq = w.matchMedia ? w.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var reduce = mq.matches;
  if (mq.addEventListener) mq.addEventListener('change', function () { reduce = mq.matches; if (reduce) calm(); });

  var INTERACTIVE = 'a[href],button,[role="button"],input,textarea,select,summary,label[for],[tabindex]:not([tabindex="-1"])';
  var el, fx, openChat = false, chatApi = null, chatLoading = false;
  var IDLE = 8000;   /* quiet for this long (ms) and it falls asleep */
  var cx = 0, cy = 0, tx = 0, ty = 0, lx = 0, ly = 0, px = null, py = null, running = false;
  var hoverEl = null, focusEl = null, lookEl = null;
  var lastInput = Date.now(), sleeping = false, lastReact = 0, glanceTimer = 0, blinkTimer = 0;
  var stateTimers = {};

  /* the character: a soft blue speech bubble with two white eyes. No pupils and no mouth, so every expression is the shape of the eyes. */
  var BUBBLE = 'M78 330C78 215 150 138 300 138C450 138 545 190 545 320C545 400 520 470 455 520C438 535 432 560 440 590L450 636C380 610 300 570 230 548C120 535 78 460 78 330Z';
  var SVG = '<svg class="mesk-svg" viewBox="60 120 505 540" aria-hidden="true" focusable="false">' +
    '<defs>' +
    '<linearGradient id="mesk-g" gradientUnits="userSpaceOnUse" x1="0" y1="138" x2="0" y2="590"><stop offset="0" stop-color="#3b3b3b"/><stop offset=".35" stop-color="#1f1f1f"/><stop offset=".8" stop-color="#0d0d0d"/><stop offset="1" stop-color="#1b1b1b"/></linearGradient>' +
    '<linearGradient id="mesk-t" gradientUnits="userSpaceOnUse" x1="290" y1="530" x2="452" y2="640"><stop offset="0" stop-color="#555" stop-opacity="0"/><stop offset="1" stop-color="#9a9a9a"/></linearGradient>' +
    '<linearGradient id="mesk-e" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3f3f5"/><stop offset="1" stop-color="#e6e6e6"/></linearGradient>' +
    '<clipPath id="mesk-c"><path d="' + BUBBLE + '"/></clipPath>' +
    '<filter id="mesk-b" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="9"/></filter>' +
    '</defs>' +
    '<ellipse cx="300" cy="652" rx="140" ry="9" fill="#141414" opacity=".1"/>' +
    '<g class="mesk-body">' +
    '<path d="' + BUBBLE + '" fill="url(#mesk-g)" stroke="#f3f3f5" stroke-opacity=".22" stroke-width="5"/>' +
    '<path d="' + BUBBLE + '" fill="url(#mesk-t)"/>' +
    '<g clip-path="url(#mesk-c)"><path d="' + BUBBLE + '" fill="none" stroke="#a8a8a8" stroke-width="24" opacity=".5" filter="url(#mesk-b)"/></g>' +
    '<path d="M122 262C140 188 210 158 292 156" fill="none" stroke="#f3f3f5" stroke-width="15" stroke-linecap="round" opacity=".2"/>' +
    '<g class="mesk-eyes"><ellipse class="mesk-eye" cx="228" cy="318" rx="30" ry="72" fill="url(#mesk-e)"/><ellipse class="mesk-eye" cx="377" cy="318" rx="30" ry="72" fill="url(#mesk-e)"/></g>' +
    '<g class="mesk-mouth" fill="#f3f3f5" stroke="#f3f3f5" stroke-linecap="round" stroke-linejoin="round">' +
    '<path class="mesk-m mesk-m-smile" d="M262 440Q302 470 342 440" fill="none" stroke-width="14"/>' +
    '<path class="mesk-m mesk-m-grin" d="M250 430Q302 520 354 430Z" stroke-width="8"/>' +
    '<ellipse class="mesk-m mesk-m-o" cx="302" cy="456" rx="17" ry="24" stroke="none"/>' +
    '<path class="mesk-m mesk-m-smirk" d="M270 450Q304 458 340 430" fill="none" stroke-width="14"/>' +
    '<path class="mesk-m mesk-m-frown" d="M268 468Q302 438 336 468" fill="none" stroke-width="12"/>' +
    '<path class="mesk-m mesk-m-rest" d="M276 452Q302 462 328 452" fill="none" stroke-width="11"/>' +
    '</g>' +
    '<g class="mesk-zz" fill="#f3f3f5" stroke="#111" stroke-width="9" stroke-linejoin="round" paint-order="stroke" font-family="Manrope, system-ui, sans-serif" font-weight="700"><text x="548" y="176" font-size="96">z</text><text x="590" y="96" font-size="70">z</text><text x="628" y="36" font-size="50">z</text></g>' +
    '</g></svg>';

  /* ── small helpers ── */
  function cls(name, on) { el.classList[on ? 'add' : 'remove']('is-' + name); }
  function clearTimer(n) { if (stateTimers[n]) { clearTimeout(stateTimers[n]); stateTimers[n] = 0; } }
  function setState(name, ms) {
    if (sleeping && name !== 'surprised') return;
    cls(name, true); clearTimer(name);
    if (ms) stateTimers[name] = setTimeout(function () { cls(name, false); stateTimers[name] = 0; }, ms);
  }
  function calm() { ['blink', 'curious', 'excited', 'surprised', 'thinking', 'happy', 'error'].forEach(function (n) { clearTimer(n); cls(n, false); }); tx = ty = lx = ly = 0; paint(); }

  /* a short bounce or squash on the outer wrapper (the web animations API, so it never fights the CSS) */
  var MOVES = {
    hover: { frames: [{ transform: 'translateY(0) scale(1,1)' }, { transform: 'translateY(2px) scale(1.06,.93)', offset: .2 }, { transform: 'translateY(-8px) scale(.95,1.08)', offset: .55 }, { transform: 'translateY(0) scale(1.03,.97)', offset: .82 }, { transform: 'translateY(0) scale(1,1)' }], ms: 560 },
    click: { frames: [{ transform: 'scale(1,1)' }, { transform: 'scale(1.1,.88)', offset: .3 }, { transform: 'scale(.95,1.07)', offset: .65 }, { transform: 'scale(1,1)' }], ms: 380 },
    done: { frames: [{ transform: 'translateY(0) scale(1,1)' }, { transform: 'translateY(0) scale(1.1,.88)', offset: .18 }, { transform: 'translateY(-16px) scale(.94,1.1)', offset: .5 }, { transform: 'translateY(0) scale(1.08,.9)', offset: .8 }, { transform: 'translateY(0) scale(1,1)' }], ms: 620 },
    startle: { frames: [{ transform: 'translateY(0) scale(1,1)' }, { transform: 'translateY(-12px) scale(.92,1.12)', offset: .3 }, { transform: 'translateY(0) scale(1.05,.95)', offset: .62 }, { transform: 'translateY(0) scale(1,1)' }], ms: 520 }
  };
  function move(kind) {
    if (reduce || !fx || !fx.animate) return;
    var m = MOVES[kind]; fx.animate(m.frames, { duration: m.ms, easing: 'cubic-bezier(.3,.7,.4,1)' });
  }

  /* MeskMascot.setState('thinking' | 'happy' | 'error', ms): the same states the chat uses, available to any script on the page */
  w.MeskMascot = { setState: function (n, ms) { setState(n, ms); if (n === 'happy') move('done'); } };

  /* ── where the eyes look ── */
  function measure() { var r = el.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height * 0.45; }
  function aim() {
    var x, y, src = lookEl || hoverEl || focusEl;
    if (src && src.getBoundingClientRect) { var r = src.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; }
    else if (px !== null) { x = px; y = py; }
    else { tx = ty = 0; return; }
    var dx = x - cx, dy = y - cy, dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 14) { tx = ty = 0; return; }
    var k = Math.min(1, dist / 220);
    tx = dx / dist * k; ty = dy / dist * k;
    /* the pointer is close: lean in and look curious */
    if (!openChat) cls('curious', !hoverEl && !lookEl && dist < 170 && !el.matches(':hover'));
  }
  function paint() { el.style.setProperty('--lx', lx.toFixed(3)); el.style.setProperty('--ly', ly.toFixed(3)); }
  function frame() {
    running = false;
    aim();
    lx += (tx - lx) * 0.2; ly += (ty - ly) * 0.2;
    paint();
    if (Math.abs(tx - lx) > 0.004 || Math.abs(ty - ly) > 0.004) { running = true; requestAnimationFrame(frame); }
  }
  function kick() { if (!running && !reduce && !sleeping) { running = true; requestAnimationFrame(frame); } }

  /* ── waking, sleeping and looking around ── */
  function activity() {
    lastInput = Date.now();
    if (sleeping) {
      sleeping = false; cls('sleeping', false);
      /* eyes pop open, then it gets excited and looks straight at the pointer */
      setState('surprised', 280); move('startle'); kick();
      setTimeout(function () { if (!sleeping) { setState('excited', 1200); } }, 280);
    }
  }
  function nap() {
    if (reduce || d.hidden || openChat || sleeping) return;
    if (Date.now() - lastInput > IDLE) { sleeping = true; ['curious', 'excited', 'surprised', 'thinking', 'happy', 'error'].forEach(function (n) { clearTimer(n); cls(n, false); }); cls('sleeping', true); tx = ty = 0; kick(); }
  }
  function blink() {
    clearTimeout(blinkTimer);
    if (!reduce && !d.hidden && !sleeping) {
      cls('blink', true);
      setTimeout(function () {
        cls('blink', false);
        if (Math.random() < 0.15) setTimeout(function () { cls('blink', true); setTimeout(function () { cls('blink', false); }, 110); }, 170);
      }, 120);
    }
    blinkTimer = setTimeout(blink, 2200 + Math.random() * 3800);
  }
  /* when nobody is steering, the eyes wander a little now and then */
  function glance() {
    clearTimeout(glanceTimer);
    if (!reduce && !d.hidden && !sleeping && !openChat && Date.now() - lastInput > 4000) {
      var a = Math.random() * Math.PI * 2, r = 0.35 + Math.random() * 0.5;
      lookEl = null; px = null; tx = Math.cos(a) * r; ty = Math.sin(a) * r * 0.7;
      if (!running) { running = true; requestAnimationFrame(function f() { running = false; lx += (tx - lx) * 0.16; ly += (ty - ly) * 0.16; paint(); if (Math.abs(tx - lx) > 0.01 || Math.abs(ty - ly) > 0.01) { running = true; requestAnimationFrame(f); } }); }
      setTimeout(function () { if (Date.now() - lastInput > 4000) { tx = ty = 0; kick(); } }, 900);
    }
    glanceTimer = setTimeout(glance, 4500 + Math.random() * 5000);
  }

  /* ── page events: all delegated, passive, and cheap ── */
  function onMove(e) { px = e.clientX; py = e.clientY; activity(); kick(); }
  function inMesk(t) { return t && t.closest && t.closest('.mesk, .mesk-panel'); }
  function onOver(e) {
    var t = e.target.closest ? e.target.closest(INTERACTIVE) : null;
    if (!t) return;
    if (t === el) { if (!reduce) { setState('excited', 700); } return; }
    if (inMesk(t)) { if (Date.now() - lastReact > 900) { lastReact = Date.now(); setState('excited', 600); } return; }
    hoverEl = t; kick();
    if (Date.now() - lastReact > 900) { lastReact = Date.now(); setState('excited', 700); move('hover'); }
  }
  function onOut(e) {
    if (hoverEl && !hoverEl.contains(e.relatedTarget)) { hoverEl = null; kick(); }
  }
  var lastClick = 0;
  function onDown(e) {
    activity();
    if (e.target.closest && e.target.closest('.mesk')) return;
    var now = Date.now(); if (now - lastClick < 350) return; lastClick = now;
    var onUi = e.target.closest && e.target.closest(INTERACTIVE);
    setState(onUi ? 'excited' : 'surprised', onUi ? 600 : 450); move('click');
  }
  function onFocusIn(e) { if (e.target.matches && e.target.matches(':focus-visible') && !inMesk(e.target)) { focusEl = e.target; kick(); } }
  function onFocusOut() { focusEl = null; kick(); }
  function onResize() { measure(); kick(); }

  /* ── the chat: its script, styles and facts load on the first click ── */
  function load(src, cb) { var s = d.createElement('script'); s.src = src; s.async = true; s.onload = cb; s.onerror = function () { chatLoading = false; }; d.head.appendChild(s); }
  var queued = null;
  /* load the chat once, then run cb. A click that arrives while it is still loading is kept and applied after. */
  function ensureChat(cb) {
    if (chatApi) { cb(); return; }
    if (chatLoading) return;
    chatLoading = true;
    load('/assets/mesk-chat.js' + ver, function () {
      chatLoading = false;
      if (!w.MeskChat) return;
      chatApi = w.MeskChat.init({
        mascot: el, ver: ver, reduce: function () { return reduce; },
        state: function (n, ms) { setState(n, ms); }, bounce: move,
        look: function (node) { lookEl = node || null; kick(); },
        opened: function (on) { openChat = on; el.setAttribute('aria-expanded', on ? 'true' : 'false'); cls('open', on); if (on) { cls('curious', false); activity(); } }
      });
      cb();
      if (queued !== null) { var q = queued; queued = null; chatApi.toggle(q); }
    });
  }
  function toggle(fromKeyboard) {
    if (chatApi) { chatApi.toggle(fromKeyboard); return; }
    if (chatLoading) { queued = !!fromKeyboard; return; }
    setState('excited', 500);
    ensureChat(function () { chatApi.toggle(fromKeyboard); });
  }
  /* a conversation already going in this tab (the visitor came from another page): bring it back */
  function resumeChat() {
    var s = null; try { s = w.sessionStorage.getItem('mesk-chat'); } catch (e) {}
    if (!s) return;
    ensureChat(function () { chatApi.restore(); });
  }

  function build() {
    el = d.createElement('button');
    el.type = 'button'; el.className = 'mesk';
    el.setAttribute('aria-label', 'Chat with MESK, the portfolio assistant');
    el.setAttribute('aria-haspopup', 'dialog'); el.setAttribute('aria-expanded', 'false'); el.setAttribute('aria-controls', 'mesk-panel');
    el.innerHTML = '<span class="mesk-fx">' + SVG + '</span>';
    fx = el.firstChild;
    d.body.appendChild(el);
    measure();
    el.addEventListener('click', function (e) { toggle(e.detail === 0); });

    var pass = { passive: true };
    d.addEventListener('pointermove', onMove, pass);
    d.addEventListener('pointerover', onOver, pass);
    d.addEventListener('pointerout', onOut, pass);
    d.addEventListener('pointerdown', onDown, pass);
    d.addEventListener('focusin', onFocusIn);
    d.addEventListener('focusout', onFocusOut);
    ['keydown', 'scroll', 'touchstart', 'wheel'].forEach(function (t) { w.addEventListener(t, activity, pass); });
    w.addEventListener('resize', onResize, pass);
    d.addEventListener('visibilitychange', function () { if (!d.hidden) { activity(); } });
    setInterval(nap, 1000);
    if (!reduce) { blinkTimer = setTimeout(blink, 1800); glanceTimer = setTimeout(glance, 6000); }
  }

  /* start once the page has finished loading, and only when the browser is idle, so it never competes with the page itself */
  function start() {
    var go = function () {
      var l = d.createElement('link'); l.rel = 'stylesheet'; l.href = '/assets/mesk.css' + ver;
      l.onload = function () { build(); resumeChat(); }; d.head.appendChild(l);
    };
    if (w.requestIdleCallback) w.requestIdleCallback(go, { timeout: 2500 }); else setTimeout(go, 1200);
  }
  /* the analytics scripts (after a visitor accepts cookies) can hold the page's load event back for many seconds on a slow phone, so wait for it for no longer than 3 seconds */
  var started = false;
  function once() { if (started) return; started = true; start(); }
  if (d.readyState === 'complete') once(); else { w.addEventListener('load', once); setTimeout(once, 3000); }
})();
