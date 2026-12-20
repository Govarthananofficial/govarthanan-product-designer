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
  var MOODS = ['curious', 'excited', 'surprised', 'thinking', 'happy', 'error', 'love', 'wink', 'focus', 'star', 'cry', 'meh', 'dizzy'];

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
    '<ellipse class="mesk-shadow" cx="300" cy="652" rx="140" ry="9" fill="#141414" opacity=".1"/>' +
    '<g class="mesk-body">' +
    '<path d="' + BUBBLE + '" fill="url(#mesk-g)" stroke="#f3f3f5" stroke-opacity=".22" stroke-width="5"/>' +
    '<path d="' + BUBBLE + '" fill="url(#mesk-t)"/>' +
    '<g clip-path="url(#mesk-c)"><path d="' + BUBBLE + '" fill="none" stroke="#a8a8a8" stroke-width="24" opacity=".5" filter="url(#mesk-b)"/></g>' +
    '<path d="M122 262C140 188 210 158 292 156" fill="none" stroke="#f3f3f5" stroke-width="15" stroke-linecap="round" opacity=".2"/>' +
    '<g class="mesk-eyes"><ellipse class="mesk-eye" cx="228" cy="318" rx="30" ry="72" fill="url(#mesk-e)"/><ellipse class="mesk-eye" cx="377" cy="318" rx="30" ry="72" fill="url(#mesk-e)"/><g transform="translate(228 312) scale(.62)"><path class="mesk-alt mesk-heart" d="M0 -16C-14 -44 -52 -30 -52 2C-52 28 -22 46 0 66C22 46 52 28 52 2C52 -30 14 -44 0 -16Z"/></g><g transform="translate(377 312) scale(.62)"><path class="mesk-alt mesk-heart" d="M0 -16C-14 -44 -52 -30 -52 2C-52 28 -22 46 0 66C22 46 52 28 52 2C52 -30 14 -44 0 -16Z"/></g><path class="mesk-alt mesk-star" transform="translate(228 318) scale(.8)" d="M0 -52L15 -16L54 -14L24 10L34 48L0 26L-34 48L-24 10L-54 -14L-15 -16Z"/><path class="mesk-alt mesk-star" transform="translate(377 318) scale(.8)" d="M0 -52L15 -16L54 -14L24 10L34 48L0 26L-34 48L-24 10L-54 -14L-15 -16Z"/><g transform="translate(214 404)"><path class="mesk-alt mesk-tear" d="M0 0C-10 18 -14 30 0 38C14 30 10 18 0 0Z"/></g><g transform="translate(391 404)"><path class="mesk-alt mesk-tear" d="M0 0C-10 18 -14 30 0 38C14 30 10 18 0 0Z"/></g></g>' +
    '<g class="mesk-mouth" fill="#f3f3f5" stroke="#f3f3f5" stroke-linecap="round" stroke-linejoin="round">' +
    '<path class="mesk-m mesk-m-smile" d="M262 440Q302 470 342 440" fill="none" stroke-width="14"/>' +
    '<path class="mesk-m mesk-m-grin" d="M250 430Q302 520 354 430Z" stroke-width="8"/>' +
    '<ellipse class="mesk-m mesk-m-o" cx="302" cy="456" rx="17" ry="24" stroke="none"/>' +
    '<path class="mesk-m mesk-m-smirk" d="M270 450Q304 458 340 430" fill="none" stroke-width="14"/>' +
    '<path class="mesk-m mesk-m-frown" d="M268 468Q302 438 336 468" fill="none" stroke-width="12"/>' +
    '<path class="mesk-m mesk-m-rest" d="M276 452Q302 462 328 452" fill="none" stroke-width="11"/>' +
    '</g>' +
    '<g class="mesk-hat"><g class="mesk-h mesk-h-party"><path d="M300 52L352 150L248 150Z" fill="#7c3aed"/><path d="M268 112L332 112" stroke="#f5c542" stroke-width="12"/><circle cx="300" cy="50" r="13" fill="#f5c542"/></g><g class="mesk-h mesk-h-grad"><path d="M300 92L412 134L300 176L188 134Z" fill="#1f2937" stroke="#f3f3f5" stroke-opacity=".3" stroke-width="4"/><path d="M232 154V190Q300 214 368 190V154" fill="#374151"/><path d="M400 138V196" stroke="#f5c542" stroke-width="7"/><circle cx="400" cy="202" r="9" fill="#f5c542"/></g><g class="mesk-h mesk-h-phones"><path d="M122 300C112 120 488 120 478 300" fill="none" stroke="#374151" stroke-width="18"/><rect x="92" y="268" width="50" height="92" rx="22" fill="#4b5563"/><rect x="458" y="268" width="50" height="92" rx="22" fill="#4b5563"/></g><g class="mesk-h mesk-h-crown"><path d="M222 154L236 84L268 122L300 76L332 122L364 84L378 154Z" fill="#f5c542" stroke="#b7791f" stroke-width="5" stroke-linejoin="round"/><circle cx="300" cy="106" r="7" fill="#dc2626"/></g><g class="mesk-h mesk-h-beanie"><path d="M212 156C210 84 390 84 388 156Z" fill="#dc2626"/><rect x="204" y="146" width="192" height="26" rx="13" fill="#b91c1c"/><circle cx="300" cy="82" r="15" fill="#f3f3f5"/></g><g class="mesk-h mesk-h-chef"><circle cx="252" cy="108" r="36" fill="#f3f3f5"/><circle cx="300" cy="90" r="42" fill="#f3f3f5"/><circle cx="348" cy="108" r="36" fill="#f3f3f5"/><rect x="236" y="116" width="128" height="46" rx="8" fill="#e5e7eb"/></g></g>' +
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
  function calm() { MOODS.concat('blink').forEach(function (n) { clearTimer(n); cls(n, false); }); tx = ty = lx = ly = 0; paint(); }

  /* a short bounce or squash on the outer wrapper (the web animations API, so it never fights the CSS) */
  var MOVES = {
    hover: { frames: [{ transform: 'translateY(0) scale(1,1)' }, { transform: 'translateY(2px) scale(1.06,.93)', offset: .2 }, { transform: 'translateY(-8px) scale(.95,1.08)', offset: .55 }, { transform: 'translateY(0) scale(1.03,.97)', offset: .82 }, { transform: 'translateY(0) scale(1,1)' }], ms: 560 },
    click: { frames: [{ transform: 'scale(1,1)' }, { transform: 'scale(1.1,.88)', offset: .3 }, { transform: 'scale(.95,1.07)', offset: .65 }, { transform: 'scale(1,1)' }], ms: 380 },
    done: { frames: [{ transform: 'translateY(0) scale(1,1)' }, { transform: 'translateY(0) scale(1.1,.88)', offset: .18 }, { transform: 'translateY(-16px) scale(.94,1.1)', offset: .5 }, { transform: 'translateY(0) scale(1.08,.9)', offset: .8 }, { transform: 'translateY(0) scale(1,1)' }], ms: 620 },
    nod: { frames: [{ transform: 'translateY(0) rotate(0)' }, { transform: 'translateY(5px) rotate(-3deg)', offset: .25 }, { transform: 'translateY(-1px) rotate(1deg)', offset: .5 }, { transform: 'translateY(4px) rotate(-2deg)', offset: .75 }, { transform: 'translateY(0) rotate(0)' }], ms: 520 },
    spin: { frames: [{ transform: 'rotate(0) scale(1,1)' }, { transform: 'rotate(180deg) scale(.88,1.1)', offset: .5 }, { transform: 'rotate(360deg) scale(1,1)' }], ms: 640 },
    dance: { frames: [{ transform: 'translate(0,0) rotate(0)' }, { transform: 'translate(-6px,-9px) rotate(-9deg)', offset: .17 }, { transform: 'translate(0,0) rotate(0)', offset: .34 }, { transform: 'translate(6px,-9px) rotate(9deg)', offset: .5 }, { transform: 'translate(0,0) rotate(0)', offset: .67 }, { transform: 'translate(-6px,-9px) rotate(-9deg)', offset: .83 }, { transform: 'translate(0,0) rotate(0)' }], ms: 1200 },
    startle: { frames: [{ transform: 'translateY(0) scale(1,1)' }, { transform: 'translateY(-12px) scale(.92,1.12)', offset: .3 }, { transform: 'translateY(0) scale(1.05,.95)', offset: .62 }, { transform: 'translateY(0) scale(1,1)' }], ms: 520 }
  };
  function move(kind) {
    if (reduce || !fx || !fx.animate) return;
    var m = MOVES[kind], o = { duration: m.ms, easing: 'cubic-bezier(.3,.7,.4,1)' }; fx.animate(m.frames, o);
    /* the shadow shrinks and fades by as much as the character is lifted */
    var sh = el.querySelector('.mesk-shadow');
    if (sh && sh.animate) sh.animate(m.frames.map(function (f) { var t = /translateY\((-?[\d.]+)px\)|translate\((-?[\d.]+)px,\s*(-?[\d.]+)px\)/.exec(f.transform), y = t ? parseFloat(t[1] !== undefined ? t[1] : t[3]) : 0, up = Math.max(0, -y), k = { transform: 'scale(' + (1 - Math.min(.45, up / 36)).toFixed(2) + ')', opacity: +(.1 * (1 - Math.min(.5, up / 30))).toFixed(3) }; if (f.offset !== undefined) k.offset = f.offset; return k; }), o);
  }

  /* MeskMascot.setState('thinking' | 'happy' | 'error', ms): the same states the chat uses, available to any script on the page */
  w.MeskMascot = {
    setState: function (n, ms) { setState(n, ms); if (n === 'happy') move('done'); },
    play: function (kind) { if (MOVES[kind]) move(kind); },
    setHat: function (name) { ['party', 'grad', 'phones', 'crown', 'beanie', 'chef'].forEach(function (h) { cls('hat-' + h, false); }); if (name) cls('hat-' + name, true); }
  };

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
    if (Date.now() - lastInput > IDLE) { sleeping = true; MOODS.forEach(function (n) { clearTimer(n); cls(n, false); }); cls('sleeping', true); tx = ty = 0; kick(); }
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

  /* ── pick it up, let go and it falls: a parachute opens, it sways down and lands ── */
  var CHUTE = '<svg viewBox="0 0 220 150" focusable="false"><path d="M8 88C8 36 54 4 110 4C166 4 212 36 212 88Q194 72 177 88Q144 70 110 88Q76 70 43 88Q26 72 8 88Z" fill="#1b1b1d" stroke="#f3f3f5" stroke-opacity=".35" stroke-width="3" stroke-linejoin="round"/><path d="M43 88Q60 20 110 4Q76 28 76 79ZM177 88Q160 20 110 4Q144 28 144 79Z" fill="#f3f3f5" opacity=".9"/><path d="M110 4V88" stroke="#f3f3f5" stroke-opacity=".5" stroke-width="3"/><g stroke="#8d8d93" stroke-width="2.5" stroke-linecap="round"><path d="M10 88L110 150"/><path d="M43 88L110 150"/><path d="M110 88V150"/><path d="M177 88L110 150"/><path d="M210 88L110 150"/></g></svg>';
  var dr = { down: false, on: false, mode: '', sx: 0, sy: 0, ox: 0, oy: 0, x: 0, y: 0, vx: 0, vy: 0, lt: 0, lx: 0, ly: 0, ang: 0, t0: 0, chute: false, skipClick: false, last: 0, raf: 0, bounced: false };
  function mw() { return el.offsetWidth; }
  function mh() { return el.offsetHeight; }
  function groundY() { return w.innerHeight - mh() - (dr.hb || 8); }
  function place() { el.style.left = dr.x.toFixed(1) + 'px'; el.style.top = dr.y.toFixed(1) + 'px'; el.style.transform = 'rotate(' + dr.ang.toFixed(2) + 'deg)'; }
  function mood(n) { ['surprised', 'happy', 'excited', 'curious'].forEach(function (m) { clearTimer(m); cls(m, false); }); if (n) cls(n, true); }
  function chuteOpen(on) {
    var c = el.querySelector('.mesk-chute');
    if (on) { if (!c) { c = d.createElement('span'); c.className = 'mesk-chute'; c.setAttribute('aria-hidden', 'true'); c.innerHTML = CHUTE; el.appendChild(c); } c.classList.remove('is-landing'); void c.offsetWidth; c.classList.add('is-open'); }
    else if (c) { c.classList.add('is-landing'); c.classList.remove('is-open'); setTimeout(function () { if (c.parentNode && !dr.chute) c.parentNode.removeChild(c); }, 600); }
    dr.chute = on;
  }
  function lift(e) {
    var r = el.getBoundingClientRect();
    /* remember how far from the bottom it normally sits (it clears the Netlify badge and the cookie bar) */
    var cs0 = w.getComputedStyle(el); dr.hb = Math.max(8, parseFloat(cs0.bottom) || 8); dr.hr = Math.max(4, parseFloat(cs0.right) || 8);
    dr.on = true; dr.mode = 'held';
    el.style.right = 'auto'; el.style.bottom = 'auto'; el.style.transformOrigin = '47.5% 0';
    dr.x = r.left; dr.y = r.top; dr.ang = 0; dr.vx = dr.vy = 0; dr.lt = performance.now(); dr.lx = e.clientX; dr.ly = e.clientY;
    cls('held', true); mood('surprised'); chuteOpen(false);
    dr.last = performance.now(); if (!dr.raf) dr.raf = requestAnimationFrame(tick);
  }
  function drop() {
    cls('held', false);
    dr.mode = 'fall'; dr.t0 = performance.now(); dr.bounced = false; dr.vy = Math.max(-300, Math.min(120, dr.vy)); dr.vx = Math.max(-400, Math.min(400, dr.vx));
    mood('surprised');
    if (dr.y > groundY() - 60) { dr.mode = 'fall'; } /* too close to the ground for a parachute */
  }
  function land(hard) {
    dr.y = groundY(); dr.vx = dr.vy = 0; dr.ang = 0; dr.mode = '';
    if (dr.chute) chuteOpen(false);
    place();
    /* back to its own corner: hand the position back to the stylesheet and hop the last bit */
    var before = el.getBoundingClientRect();
    el.style.left = el.style.top = el.style.right = el.style.bottom = el.style.transform = el.style.transformOrigin = '';
    var after = el.getBoundingClientRect(), hx = before.left - after.left, hy = before.top - after.top;
    if (Math.hypot(hx, hy) > 2 && el.animate) el.animate([{ transform: 'translate(' + hx + 'px,' + hy + 'px)' }, { transform: 'translate(' + hx * 0.5 + 'px,' + (hy * 0.5 - 18) + 'px)', offset: 0.5 }, { transform: 'none' }], { duration: 620, easing: 'cubic-bezier(.3,.7,.4,1)' });
    mood('happy'); move('done'); burst('dust');
    setTimeout(function () { if (!dr.on && !dr.down) cls('happy', false); }, 1800);
    dr.on = false;
  }
  function tick(now) {
    dr.raf = 0;
    var dt = Math.min(0.04, (now - dr.last) / 1000); dr.last = now;
    if (dr.mode === 'held') {
      /* it dangles from the pointer: the body swings the way the pointer moves */
      var target = Math.max(-28, Math.min(28, dr.vx * 0.022));
      dr.ang += (target - dr.ang) * Math.min(1, 10 * dt);
      place();
    } else if (dr.mode === 'fall') {
      var tf = (now - dr.t0) / 1000;
      dr.vy += (dr.chute ? 1900 : 1100) * dt; dr.vx *= (1 - 0.6 * dt);
      dr.x += dr.vx * dt; dr.y += dr.vy * dt;
      dr.ang += ((dr.vx * 0.012) - dr.ang) * Math.min(1, 6 * dt);
      var gy = groundY();
      if (!dr.chute && tf > 0.18 && dr.vy > 240 && gy - dr.y > 110) { chuteOpen(true); mood('happy'); dr.mode = 'chute'; dr.t0 = now; dr.vy = Math.min(dr.vy, 200); }
      if (dr.y >= gy) {
        if (!dr.bounced && dr.vy > 500) { dr.bounced = true; dr.y = gy; dr.vy *= -0.32; dr.vx *= 0.6; move('startle'); }
        else land(true);
      }
    } else if (dr.mode === 'chute') {
      var tc = (now - dr.t0) / 1000;
      dr.vy += (88 - dr.vy) * Math.min(1, (dr.vy > 150 ? 8 : 3) * dt); dr.vx *= (1 - 2.2 * dt);
      var homeX = w.innerWidth - mw() - dr.hr; dr.x += (homeX - dr.x) * Math.min(1, 0.8 * dt) + dr.vx * dt + Math.sin(tc * 1.5) * 22 * dt; dr.y += dr.vy * dt;
      var sway = Math.sin(tc * 1.5 + 1.2) * 10 * Math.min(1, tc * 1.5);
      dr.ang += (sway - dr.ang) * Math.min(1, 8 * dt);
      if (dr.y >= groundY()) land(false);
    }
    /* keep it on screen */
    var maxX = w.innerWidth - mw() - 4;
    if (dr.x < 4) { dr.x = 4; dr.vx = Math.abs(dr.vx) * 0.4; } else if (dr.x > maxX) { dr.x = maxX; dr.vx = -Math.abs(dr.vx) * 0.4; }
    if (dr.y < 4) { dr.y = 4; if (dr.vy < 0) dr.vy = 0; }
    if (dr.mode) { place(); measure(); dr.raf = requestAnimationFrame(tick); }
  }
  function onPtrDown(e) {
    if (reduce || openChat || e.button > 0) return;
    dr.down = true; dr.sx = e.clientX; dr.sy = e.clientY;
    var r = el.getBoundingClientRect(); dr.ox = e.clientX - r.left; dr.oy = e.clientY - r.top;
    try { el.setPointerCapture(e.pointerId); } catch (x) {}
    hideHint(true); clearTimeout(pressTimer);
    pressTimer = setTimeout(function () { if (dr.down && !dr.on) { dr.lp = true; pet(); } }, 650);
  }
  function onPtrMove(e) {
    if (!dr.down) return;
    if (!dr.on) { if (Math.hypot(e.clientX - dr.sx, e.clientY - dr.sy) < 7) return; clearTimeout(pressTimer); lift(e); }
    var now = performance.now(), dt = Math.max(1, now - dr.lt) / 1000;
    var nvx = (e.clientX - dr.lx) / dt, nvy = (e.clientY - dr.ly) / dt;
    dr.vx = dr.vx * 0.6 + nvx * 0.4; dr.vy = dr.vy * 0.6 + nvy * 0.4;
    dr.lt = now; dr.lx = e.clientX; dr.ly = e.clientY;
    dr.x = e.clientX - dr.ox; dr.y = e.clientY - dr.oy;
    var maxX = w.innerWidth - mw() - 4; dr.x = Math.max(4, Math.min(maxX, dr.x)); dr.y = Math.max(4, Math.min(w.innerHeight - mh() - 4, dr.y));
    if (dr.mode === 'held' && !dr.raf) { dr.last = performance.now(); dr.raf = requestAnimationFrame(tick); }
  }
  function onPtrUp(e) {
    if (!dr.down) return;
    dr.down = false; clearTimeout(pressTimer); try { el.releasePointerCapture(e.pointerId); } catch (x) {}
    if (dr.lp) { setTimeout(function () { dr.lp = false; }, 120); }
    if (!dr.on) return;
    dr.skipClick = true; setTimeout(function () { dr.skipClick = false; }, 60);
    /* a pointer that stopped before letting go carries no speed */
    if (performance.now() - dr.lt > 90) { dr.vx = 0; dr.vy = 0; }
    dr.vx = Math.max(-650, Math.min(650, dr.vx * 0.45)); dr.vy = Math.max(-500, Math.min(700, dr.vy * 0.45));
    drop(); dr.last = performance.now(); if (!dr.raf) dr.raf = requestAnimationFrame(tick);
  }
  function onResizeDrag() {
    if (!dr.on && el.style.left) {
      var maxX = w.innerWidth - mw() - 4;
      el.style.left = Math.max(4, Math.min(maxX, parseFloat(el.style.left))) + 'px';
    }
  }

  /* ── more life: particles, idle tricks, scroll reactions, a one-time hint, petting ── */
  var HEART = '<svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true"><path d="M12 21C5 15.5 2 12 2 8.5A5 5 0 0 1 12 6.6A5 5 0 0 1 22 8.5C22 12 19 15.5 12 21Z" fill="#e5484d"/></svg>';
  var SPARK = '<svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true"><path d="M12 1L14.6 9.4L23 12L14.6 14.6L12 23L9.4 14.6L1 12L9.4 9.4Z" fill="#f5c542"/></svg>';
  function burst(kind) {
    if (reduce || !el || !d.body.animate) return;
    var r = el.getBoundingClientRect(), n = kind === 'dust' ? 9 : kind === 'heart' ? 6 : 8, i;
    for (i = 0; i < n; i++) {
      var p = d.createElement('i'), a, dx, dy, dur;
      p.className = 'mesk-p mesk-p-' + kind; p.setAttribute('aria-hidden', 'true');
      if (kind === 'heart') p.innerHTML = HEART; else if (kind === 'spark') p.innerHTML = SPARK;
      var x0 = r.left + r.width * (kind === 'dust' ? 0.2 + 0.6 * (i / (n - 1)) : 0.3 + Math.random() * 0.4), y0 = kind === 'dust' ? r.bottom - 6 : r.top + 8;
      p.style.left = x0 + 'px'; p.style.top = y0 + 'px';
      d.body.appendChild(p);
      if (kind === 'dust') { dx = (i - (n - 1) / 2) * 9 + (Math.random() * 6 - 3); dy = -(6 + Math.random() * 12); dur = 620 + Math.random() * 200; }
      else if (kind === 'heart') { dx = (Math.random() - 0.5) * 70; dy = -(50 + Math.random() * 50); dur = 1100 + Math.random() * 500; }
      else { a = Math.random() * Math.PI * 2; dx = Math.cos(a) * (38 + Math.random() * 26); dy = Math.sin(a) * (38 + Math.random() * 26) - 14; dur = 800 + Math.random() * 300; }
      (function (p) { p.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 }, { transform: 'translate(calc(-50% + ' + dx * 0.4 + 'px), calc(-50% + ' + dy * 0.5 + 'px)) scale(1)', opacity: 1, offset: 0.25 }, { transform: 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px)) scale(' + (kind === 'dust' ? 1.6 : 0.6) + ')', opacity: 0 }], { duration: dur, easing: 'cubic-bezier(.2,.7,.3,1)', delay: i * 18, fill: 'both' }).onfinish = function () { if (p.parentNode) p.parentNode.removeChild(p); }; })(p);
    }
  }
  function pet() {
    if (sleeping || dr.on) return;
    mood('excited'); setState('love', 1900); move('dance'); burst('heart');
    setTimeout(function () { if (!dr.on) cls('excited', false); }, 400);
  }
  /* now and then, when nothing is going on, it does something on its own */
  var anticTimer = 0, lastAntic = 0;
  var ANTICS = [
    function () { move('dance'); setState('happy', 1300); },
    function () { move('spin'); setState('excited', 700); },
    function () { setState('wink', 900); move('nod'); },
    function () { setState('star', 1300); move('hover'); },
    function () { move('startle'); setState('surprised', 500); },
    function () { setState('love', 1400); burst('heart'); move('nod'); },
    function () { setState('thinking', 1400); move('nod'); }
  ];
  function antic() {
    clearTimeout(anticTimer);
    if (!reduce && !d.hidden && !sleeping && !openChat && !dr.on && !dr.down && !chatLoading) { lastAntic = Date.now(); ANTICS[Math.floor(Math.random() * ANTICS.length)](); }
    anticTimer = setTimeout(antic, 14000 + Math.random() * 14000);
  }
  /* it reacts to how you scroll: dizzy when you fly, happy when you reach the end */
  var sy = 0, st = 0, lastDizzy = 0, scrollEnd = 0;
  function onScrollReact() {
    if (reduce || dr.on || !el) return;
    var now = performance.now(), y = w.scrollY, v = Math.abs(y - sy) / Math.max(1, now - st) * 1000; sy = y; st = now;
    if (v > 3400 && now - lastDizzy > 9000 && !sleeping && !openChat) { lastDizzy = now; setState('dizzy', 1200); move('spin'); }
    clearTimeout(scrollEnd);
    scrollEnd = setTimeout(function () {
      var max = d.documentElement.scrollHeight - w.innerHeight;
      if (max > 900 && y >= max - 6 && !sleeping && !openChat && !dr.on && Date.now() - lastAntic > 4000) { lastAntic = Date.now(); setState('happy', 1500); move('done'); burst('spark'); }
    }, 260);
  }
  /* a one-time hint that tells people they can pick it up */
  var hintEl = null, hintTimer = 0;
  function hideHint(remember) {
    clearTimeout(hintTimer);
    if (hintEl) { hintEl.classList.remove('is-on'); var h = hintEl; hintEl = null; setTimeout(function () { if (h.parentNode) h.parentNode.removeChild(h); }, 400); }
    if (remember) { try { w.sessionStorage.setItem('mesk-hint', '1'); } catch (e) {} }
  }
  function showHint() {
    try { if (w.sessionStorage.getItem('mesk-hint')) return; } catch (e) {}
    if (reduce || openChat || sleeping || dr.on || !el) return;
    hintEl = d.createElement('span'); hintEl.className = 'mesk-hint'; hintEl.setAttribute('aria-hidden', 'true'); hintEl.textContent = 'Pick me up, then let go';
    el.appendChild(hintEl); void hintEl.offsetWidth; hintEl.classList.add('is-on');
    setState('wink', 900); move('hover');
    hintTimer = setTimeout(function () { hideHint(true); }, 7000);
  }
  var pressTimer = 0, hoverTimer = 0, lastPet = 0;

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
    var hat = d.body.getAttribute('data-mesk-hat'); if (hat) cls('hat-' + hat, true);
    d.body.appendChild(el);
    measure();
    el.addEventListener('click', function (e) { if (dr.skipClick || dr.lp) { e.preventDefault(); e.stopPropagation(); return; } toggle(e.detail === 0); });
    el.addEventListener('mousedown', function (e) { if (!reduce) e.preventDefault(); });
    el.addEventListener('dragstart', function (e) { e.preventDefault(); });
    el.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'mouse' || reduce) return; clearTimeout(hoverTimer); hoverTimer = setTimeout(function () { if (Date.now() - lastPet > 12000 && !dr.on && !openChat) { lastPet = Date.now(); pet(); } }, 1800); });
    el.addEventListener('pointerleave', function () { clearTimeout(hoverTimer); });
    w.addEventListener('scroll', onScrollReact, { passive: true });
    el.addEventListener('pointerdown', onPtrDown);
    el.addEventListener('pointermove', onPtrMove);
    el.addEventListener('pointerup', onPtrUp);
    el.addEventListener('pointercancel', onPtrUp);
    w.addEventListener('resize', onResizeDrag, { passive: true });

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
    if (!reduce) { blinkTimer = setTimeout(blink, 1800); glanceTimer = setTimeout(glance, 6000); anticTimer = setTimeout(antic, 11000); sy = w.scrollY; st = performance.now(); setTimeout(function () { setState('excited', 900); move('dance'); }, 700); setTimeout(showHint, 5500); }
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
