/* MESK chat: loaded the first time someone clicks the character.
   It answers from the facts in mesk-kb.json (which is built from the same content as the site), so it can only say what the portfolio says.
   Nothing typed here is sent anywhere or stored, except a message the visitor chooses to leave, which goes through the same form as the Contact popup. */
(function () {
  'use strict';
  var d = document, w = window;
  var ENDPOINT = '/.netlify/functions/send-email';
  var MAIL = 'govarthananselvaganessane@gmail.com';
  var kb = null, host = null, panel, log, chipsEl, input, sendBtn, introShown = false, busy = false, formShown = false, typedOnce = false;

  /* ── small helpers ── */
  function h(tag, cls, text) { var n = d.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
  var ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  var UP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>';
  var CLOSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  function safeUrl(u) { return /^(\/[^\/]|https:\/\/|mailto:|tel:)/.test(u) || u === '/'; }
  function scrollDown() { log.scrollTop = log.scrollHeight; }

  /* ── what the visitor sees ── */
  function bubble(text, who) { var b = h('div', 'mesk-b mesk-b--' + who, text); log.appendChild(b); scrollDown(); return b; }
  function links(list) {
    if (!list || !list.length) return;
    var box = h('div', 'mesk-links');
    list.forEach(function (l) {
      if (!safeUrl(l[1])) return;
      var ext = /^https:/.test(l[1]);
      var a = h('a', 'mesk-link'); a.href = l[1]; a.appendChild(d.createTextNode(l[0]));
      if (ext) { a.target = '_blank'; a.rel = 'noopener noreferrer'; var sr = h('span', 'sr', ' (opens in a new tab)'); a.appendChild(sr); }
      a.insertAdjacentHTML('beforeend', ext ? UP : ARROW);
      box.appendChild(a);
    });
    log.appendChild(box); scrollDown();
  }
  function chips(list) {
    chipsEl.textContent = '';
    if (typedOnce) return;           /* they are typing their own questions now, so no more suggestions */
    (list || []).slice(0, 4).forEach(function (q) {
      var b = h('button', 'mesk-chip', q); b.type = 'button';
      b.addEventListener('click', function () { ask(q); });
      chipsEl.appendChild(b);
    });
  }
  function typing(on) {
    var t = log.querySelector('.mesk-typing');
    if (on && !t) { t = h('div', 'mesk-typing'); t.setAttribute('aria-hidden', 'true'); t.innerHTML = '<i></i><i></i><i></i>'; log.appendChild(t); scrollDown(); }
    if (!on && t) t.remove();
  }
  function reply(ans) {
    busy = true; typing(true); host.state('curious', 700);
    var wait = host.reduce() ? 120 : 380 + Math.min(500, (ans.a || '').length * 2);
    setTimeout(function () {
      typing(false);
      if (ans.a) bubble(ans.a, 'bot');
      links(ans.l);
      if (ans.form) showForm();
      chips(ans.c || kb.chips);
      host.state('excited', 700); host.bounce('hover');
      busy = false;
    }, wait);
  }

  /* ── understanding the question ── */
  var STOP = /\b(the|a|an|is|are|of|to|do|does|did|he|his|him|gova|govarthanan|govarthanans|you|your|me|my|can|could|please|tell|about|what|which|how|who|any|some)\b/g;
  function norm(s) { return ' ' + String(s).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim() + ' '; }
  function stem(t) { return t.length > 3 ? t.replace(/(ing|es|s)$/, '') : t; }
  function tokens(n) { return n.trim().split(' ').map(stem); }
  function hasPhrase(n, p) { return n.indexOf(' ' + p + ' ') > -1; }
  function hit(list, n, tk) {
    var s = 0;
    (list || []).forEach(function (k) { if (k.indexOf(' ') > -1) { if (hasPhrase(n, k)) s += 3; } else if (tk.indexOf(stem(k)) > -1) s += 1.5; });
    return s;
  }
  function hitP(list, n) { var s = 0; (list || []).forEach(function (p) { if (hasPhrase(n, p)) s += 3; }); return s; }
  var ASKS = /\b(experience|experienced|worked|work|working|know|knows|familiar|use|uses|used|using|skill|skilled|proficient|expert|background|handle|handled|built|designed|done|projects?)\b/;
  var STOPOBJ = /\b(his|her|the|a|an|current|your|my|this|that|last|previous|years?|year|months?|design|product|team|company|job|role|work|life|career|total|overall|all|both|any|other|more|much|many|time)\b/;

  function answer(raw) {
    var n = norm(raw), tk = tokens(n);
    if (/^ (hi|hello|hey|hola|namaste|vanakkam|yo) ?( there| mesk)? $/.test(n)) return { a: 'Hey! What would you like to know about Gova?' };
    if (/\b(thanks|thank you|thx|cool|great|nice)\b/.test(n) && tk.length < 5) return { a: 'Happy to help! Anything else?' };
    if (/\b(bye|goodbye|see you)\b/.test(n)) return { a: 'See you! Come back any time.' };

    var best = null, bs = 0;
    kb.intents.forEach(function (it) {
      var s = hitP(it.p, n) * 1.4 + hit(it.k, n, tk);
      if (s > bs) { bs = s; best = it; }
    });
    var ask = ASKS.test(n);
    var tool = null, dom = null;
    kb.tools.forEach(function (t) { if (!tool && hit(t.n, n, tk) >= 1.5) tool = t; });
    kb.domains.forEach(function (t) { if (!dom && hit(t.n, n, tk) >= 1.5) dom = t; });

    /* "does he have fintech experience?" and "does he know Flutter?": a direct answer about the thing asked */
    if (ask && dom && !(best && bs >= 6)) return dom;
    if (ask && tool && !(best && bs >= 6)) return tool;
    if (best && bs >= 3) return best;
    if (dom) return dom;
    if (tool) return tool;

    /* "experience in gaming?": a topic the portfolio does not mention. Say so plainly instead of guessing. */
    if (ask) {
      var m = n.match(/ (?:in|with|on|using|for) ([a-z0-9 ]{2,28}) $/);
      if (m && !STOPOBJ.test(m[1])) {
        var obj = m[1].trim().replace(STOP, ' ').replace(/\s+/g, ' ').trim();
        if (obj) return { a: 'I can’t find “' + obj + '” anywhere on Gova’s portfolio, so I won’t guess. His work covers ' + kb.coverage + ' You can leave him a message and ask directly.', form: true, c: kb.chips };
      }
    }
    return { a: kb.fallback, form: true, c: kb.chips };
  }

  function ask(q) {
    q = String(q || '').trim().slice(0, 300);
    if (!q || busy) return;
    bubble(q, 'me'); input.value = '';
    if (/leave (him )?a message|message gova|contact form|send (him )?a message/i.test(q)) { reply({ a: 'Sure. Fill this in and it goes straight to Gova by email.', form: true, c: [] }); return; }
    reply(answer(q));
  }

  /* ── leaving a message: the same endpoint and checks as the Contact popup ── */
  function showForm() {
    if (formShown) return; formShown = true;
    var f = h('form', 'mesk-msg'); f.noValidate = true;
    var opened = Date.now();
    f.innerHTML = '<label>Your name<input name="name" type="text" autocomplete="name" maxlength="100" required></label>' +
      '<label>Your email<input name="email" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" maxlength="200" required></label>' +
      '<label>Your message<textarea name="message" maxlength="3000" required placeholder="What are you making, and who is it for?"></textarea></label>' +
      '<div class="mesk-hp" aria-hidden="true"><label>Leave this empty<input name="website" type="text" tabindex="-1" autocomplete="off"></label></div>' +
      '<p class="mesk-err" role="alert" hidden></p><button type="submit">Send to Gova</button>';
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var fd = new FormData(f), v = { name: String(fd.get('name') || '').trim(), email: String(fd.get('email') || '').trim(), message: String(fd.get('message') || '').trim() };
      var err = f.querySelector('.mesk-err'), btn = f.querySelector('button');
      var bad = v.name.length < 2 ? 'name' : !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email) ? 'email' : v.message.length < 10 ? 'message' : '';
      if (bad) { err.hidden = false; err.textContent = bad === 'name' ? 'Please add your name.' : bad === 'email' ? 'That email doesn’t look right.' : 'Please write a little more, at least a sentence.'; f.elements[bad].focus(); return; }
      err.hidden = true; btn.disabled = true; btn.textContent = 'Sending…';
      fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: v.name, email: v.email, message: v.message, page: location.pathname, website: String(fd.get('website') || ''), t: opened }) })
        .then(function (res) { return res.json().catch(function () { return {}; }).then(function (b) { return { ok: res.ok, b: b }; }); })
        .then(function (r) {
          if (r.ok && r.b.ok) { f.remove(); formShown = false; bubble('Sent. Gova replies within a day.' + (r.b.confirmed !== false ? ' A copy is on its way to ' + v.email + '.' : ''), 'bot'); chips(kb.chips); host.state('excited', 900); host.bounce('hover'); return; }
          throw new Error('x');
        })
        .catch(function () { btn.disabled = false; btn.textContent = 'Send to Gova'; err.hidden = false; err.textContent = 'That didn’t go through. Your words are still here. Try again, or email ' + MAIL + '.'; });
    });
    log.appendChild(f); scrollDown();
    setTimeout(function () { var i = f.querySelector('input'); if (i) i.focus(); }, 50);
  }

  /* ── building and opening the panel ── */
  function build() {
    panel = h('section', 'mesk-panel'); panel.id = 'mesk-panel'; panel.hidden = true;
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-labelledby', 'mesk-t'); panel.setAttribute('aria-describedby', 'mesk-s');
    var hd = h('div', 'mesk-hd'), tt = h('div');
    var title = h('h2', '', 'MESK'); title.id = 'mesk-t';
    var sub = h('p', '', 'Ask about Gova’s work and background'); sub.id = 'mesk-s';
    tt.appendChild(title); tt.appendChild(sub);
    var x = h('button', 'mesk-x'); x.type = 'button'; x.setAttribute('aria-label', 'Close chat'); x.innerHTML = CLOSE;
    x.addEventListener('click', function () { close(true); });
    hd.appendChild(tt); hd.appendChild(x);
    log = h('div', 'mesk-log'); log.setAttribute('role', 'log'); log.setAttribute('aria-live', 'polite'); log.setAttribute('aria-label', 'Conversation with MESK');
    chipsEl = h('div', 'mesk-chips');
    var form = h('form', 'mesk-form'); form.setAttribute('role', 'search');
    input = h('input', 'mesk-in'); input.type = 'text'; input.maxLength = 300; input.autocomplete = 'off'; input.placeholder = 'Ask MESK anything'; input.setAttribute('aria-label', 'Your question');
    input.addEventListener('input', function () { if (input.value.trim() && !typedOnce) { typedOnce = true; chipsEl.textContent = ''; } });
    input.addEventListener('focus', function () { host.look(input); }); input.addEventListener('blur', function () { host.look(null); });
    sendBtn = h('button', 'mesk-send'); sendBtn.type = 'submit'; sendBtn.setAttribute('aria-label', 'Send'); sendBtn.innerHTML = ARROW;
    form.appendChild(input); form.appendChild(sendBtn);
    form.addEventListener('submit', function (e) { e.preventDefault(); if (input.value.trim()) typedOnce = true; ask(input.value); });
    var note = h('p', 'mesk-note'); note.innerHTML = 'MESK answers only from what is on this site. Nothing you type is stored. <a href="/privacy/">Privacy</a>';
    panel.appendChild(hd); panel.appendChild(log); panel.appendChild(chipsEl); panel.appendChild(form); panel.appendChild(note);
    panel.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); close(true); } });
    d.body.appendChild(panel);
  }
  function intro() {
    if (introShown) return; introShown = true;
    busy = true; typing(true);
    setTimeout(function () { typing(false); bubble(kb.intro, 'bot'); chips(kb.chips); busy = false; host.state('excited', 800); host.bounce('hover'); }, host.reduce() ? 80 : 450);
  }
  function open(fromKeyboard) {
    panel.hidden = false; host.opened(true);
    intro();
    if (fromKeyboard || w.matchMedia('(pointer: fine)').matches) setTimeout(function () { input.focus(); }, 40);
    scrollDown();
  }
  function close(returnFocus) {
    panel.hidden = true; host.opened(false); host.look(null);
    if (returnFocus) host.mascot.focus();
  }

  w.MeskChat = {
    init: function (hostApi) {
      host = hostApi; kb = w.__MESK_KB || null;
      var api = {
        toggle: function (fromKeyboard) {
          if (!panel) build();
          if (!kb) {
            /* the facts load once; the panel opens straight away with a short wait */
            panel.hidden = false; host.opened(true); typing(true);
            fetch('/assets/mesk-kb.json' + host.ver).then(function (r) { return r.json(); }).then(function (j) { kb = j; typing(false); intro(); if (fromKeyboard || w.matchMedia('(pointer: fine)').matches) setTimeout(function () { input.focus(); }, 40); })
              .catch(function () { typing(false); bubble('I couldn’t load my notes just now. You can email Gova at ' + MAIL + ' or try again in a moment.', 'bot'); });
            return;
          }
          if (panel.hidden) open(fromKeyboard); else close(!!fromKeyboard);
        }
      };
      return api;
    }
  };
})();
