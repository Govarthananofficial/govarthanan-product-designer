/* MESK chat: loaded the first time someone clicks the character.
   It answers from the facts in mesk-kb.json (which is built from the same content as the site), so it can only say what the portfolio says.
   Nothing typed here is sent anywhere or stored, except a message the visitor chooses to leave, which goes through the same form as the Contact popup. */
(function () {
  'use strict';
  var d = document, w = window;
  var ENDPOINT = '/.netlify/functions/send-email';
  var MAIL = 'govarthananselvaganessane@gmail.com';
  var lastAns = null, kb = null, host = null, panel, log, fitInput = function () {}, input, sendBtn, introShown = false, busy = false, formShown = false, typedOnce = false;

  /* ── small helpers ── */
  function h(tag, cls, text) { var n = d.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
  var ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  var AVATAR = '<svg viewBox="60 120 505 540" aria-hidden="true" focusable="false"><path d="M78 330C78 215 150 138 300 138C450 138 545 190 545 320C545 400 520 470 455 520C438 535 432 560 440 590L450 636C380 610 300 570 230 548C120 535 78 460 78 330Z" fill="#171717"/><ellipse cx="228" cy="318" rx="30" ry="72" fill="#fff"/><ellipse cx="377" cy="318" rx="30" ry="72" fill="#fff"/><path d="M262 440Q302 470 342 440" fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round"/></svg>';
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
  /* suggestions sit inside the conversation, not in a strip of their own: a "Try asking" grid at the start, small pills after an answer */
  function clearSugg() { var e = log.querySelector('.mesk-sugg'); if (e) e.remove(); }
  function chips(list, mode) {
    clearSugg();
    if (typedOnce || formShown || !list || !list.length) return;   /* they are typing their own questions, or filling in the form */
    var wrap = h('div', 'mesk-sugg mesk-sugg--' + (mode === 'start' ? 'grid' : 'row'));
    if (mode === 'start') wrap.appendChild(h('p', 'mesk-sugg-l', 'Start anywhere'));
    var box = h('div', 'mesk-sq-list');
    list.slice(0, 4).forEach(function (q, i) {
      var b = h('button', 'mesk-sq'); b.type = 'button'; b.style.setProperty('--i', i);
      b.appendChild(h('span', '', q));
      if (mode === 'start') b.insertAdjacentHTML('beforeend', ARROW);
      b.addEventListener('click', function () { ask(q); });
      box.appendChild(b);
    });
    wrap.appendChild(box); log.appendChild(wrap); scrollDown();
  }
  function typing(on, label) {
    var t = log.querySelector('.mesk-typing');
    if (on && !t) { t = h('div', 'mesk-typing'); t.setAttribute('aria-hidden', 'true'); t.innerHTML = '<span class="mesk-spin"></span><span class="mesk-think"></span>'; log.appendChild(t); }
    if (on && t) { t.querySelector('.mesk-think').textContent = label || 'Thinking…'; scrollDown(); }
    if (!on && t) t.remove();
  }
  function reply(ans) {
    busy = true; typing(true, 'Thinking…'); host.state('curious', 2200);
    var calm = host.reduce(), wait = calm ? 250 : 1750 + Math.min(450, (ans.a || '').length * 1.5);
    if (!calm) { setTimeout(function () { if (busy) typing(true, 'Searching the site…'); }, 600); setTimeout(function () { if (busy) typing(true, 'Finding the answer…'); }, 1200); }
    setTimeout(function () {
      typing(false);
      if (ans.a) bubble(ans.a, 'bot');
      links(ans.l);
      if (ans.open) showForm(); else if (ans.form) offerForm();
      chips(ans.c || kb.chips.slice(0, 4), 'row');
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

  /* everyday small talk. MESK is a she: calm, quick, dry-witted and quietly confident, in the spirit of a well-run assistant like FRIDAY. Short replies, never about anything the site does not say. */
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  var WHAT = 'I can tell you about Gova’s work, his experience, the tools he uses, whether he’s open to work, and how to reach him.';
  function smalltalk(n, tk, asked) {
    var w = tk.length, t = n.trim();
    function r(a) { return { a: pick(a) }; }
    if (/^(hi+|hello+|hey+|hii+|heyy+|hola|namaste|vanakkam|yo|sup|howdy|hai|hlo|helo)( there| mesk| buddy| friend| bro)?$/.test(t)) return r(['Hello, and welcome. 👋 I’m MESK, Gova’s portfolio assistant. What would you like to know?', 'Hi there. Good to have you here. How can I help?', 'Hey! I’m MESK. Ask me anything about Gova’s work.']);
    if (/^good (morning|afternoon|evening)( mesk| there)?$/.test(t)) return r(['Good ' + t.split(' ')[1] + '. 😊 Hope your day is going well. What can I help you find?', 'Good ' + t.split(' ')[1] + ' to you too. What would you like to know about Gova?']);
    if (/^(good night|gn|night)( mesk)?$/.test(t)) return r(['Good night. Rest well. I’ll keep the lights on. 🌙']);
    if (/^(what s up|whats up|wassup|wazzup|what is up)( mesk)?$/.test(t)) return r(['Just keeping watch over the portfolio. All systems calm. What’s up with you?', 'All quiet here, and ready when you are. What would you like to know?']);
    if (/\b(how are you|how r u|how are u|how do you do|how is it going|how s it going|hows it going|how have you been|you ok|you okay|are you ok|are you okay|how you doing|how are things)\b/.test(n) && w < 8) return r(['Running smoothly, thank you for asking. 😊 And you? Anything I can look up about Gova?', 'Doing well, thanks. Everything’s in order on my end. What’s on your mind?']);
    if (/\b(are you (a )?(boy|girl|male|female|man|woman|guy|lady)|boy or girl|girl or boy|your gender|her or him|he or she|she or he|your pronouns|are you a she|are you a he)\b/.test(n)) return r(['I’m a she. 😊 Gova built me as the assistant for his portfolio, and I like to think I run it with a little style.']);
    if (/\b(friday|jarvis|iron man|tony stark|marvel|avengers|stark)\b/.test(n) && w < 10) return r(['I’ll take that as a compliment. 😊 I’m MESK, Gova’s own assistant, with a calm head and a very good memory for this portfolio. What can I pull up for you?']);
    if (/\b(who are you|what are you|what is your name|what s your name|whats your name|your name|tell me about yourself|introduce yourself|are you a bot|are you a robot|are you an ai|are you ai|are you human|are you real|are you chatgpt|are you gpt|are you a person)\b/.test(n) && w < 10) return r(['I’m MESK, the assistant on Gova’s portfolio. 😊 I’m not a person, and not a big AI model either. I’m a small program Gova built, so I only answer from what’s on this site, and I’ll tell you plainly when I can’t. ' + WHAT]);
    if (/\b(who made you|who built you|who created you|who designed you|who coded you|who programmed you|who is your (creator|maker|owner|boss))\b/.test(n)) return r(['Gova designed and built me himself, in plain JavaScript and SVG. I keep an eye on his portfolio from the corner of every page.']);
    if (/\b(what can you do|what do you do|how can you help|can you help( me)?|help me|help|what can i ask|what should i ask|what do you know|what are you for|how do you work|how does this work)\b/.test(n) && w < 9) return r(['Of course. ' + WHAT + ' Tap a question below or type your own.']);
    if (/\b(where do you live|where are you|where are you from|where do you stay)\b/.test(n) && !/\b(gova|he|him)\b/.test(n)) return r(['I live right here, in the bottom-right corner of Gova’s portfolio. 🏠 Small place, but the view is excellent.']);
    if (/\b(how old are you|your age|when were you (made|born|built))\b/.test(n)) return r(['I’m fairly new. Gova built me recently for this portfolio. 😄']);
    if (/\b(tell me a joke|joke|make me laugh|say something funny|funny)\b/.test(n) && w < 8) return r(['Humour isn’t my primary function, but I’ll try: why did the designer break up with the grid? It kept putting limits on them. 😄 Shall I show you Gova’s work instead?']);
    if (/\b(i love you|love you|i like you|you are (cute|funny|sweet|nice|awesome|amazing|smart|great|good|cool)|you re (cute|funny|sweet|nice|awesome|amazing|smart|great|good|cool))\b/.test(n) && w < 8) return r(['That’s very kind of you. 😊 I’ll try to keep earning it. What can I help you with?', 'Thank you, I’m blushing in pixels. 😊 What would you like to know?']);
    if (/\b(love|like|liked|loved|amazing|awesome|beautiful|nice|great|good|cool|impressive|stunning|wonderful|fantastic)\b/.test(n) && /\b(site|website|portfolio|design|work|page)\b/.test(n) && w < 10 && !asked) return r(['Thank you, that’s kind of you to say. 😊 If you leave Gova a message, he’ll get to hear it too.']);
    if (/\b(thank you|thanks|thankyou|thx|ty|tysm|thanx|appreciate it|many thanks)\b/.test(n) && w < 8) return r(['Always. 😊 Anything else you’d like to know?', 'My pleasure. Let me know if there’s more.', 'Anytime. Ask away if you have more questions.']);
    if (/^(ok|okay|okk|k|kk|fine|alright|sure|cool|nice|great|awesome|good|wow|oh|ohh|ah|hmm+|hm+|i see|got it|understood|perfect|super|superb|yes|yeah|yep|yup|no|nope|nah)( thanks| then)?$/.test(t)) return r(['Understood. 😊 Is there anything else you’d like to know about Gova?', 'Noted. I’m here if you need anything else.', 'Alright. Just say the word if you have more questions.']);
    if (/\b(sorry|my bad|oops|apologies|pardon)\b/.test(n) && w < 6) return r(['No need to apologise at all. 😊 What would you like to know?']);
    if (/^(please|pls|plz)( help)?$/.test(t)) return r(['Of course. ' + WHAT]);
    if (/\b(bye|goodbye|good bye|see you|see ya|cya|take care|talk later|ttyl|later|gotta go)\b/.test(n) && w < 7) return r(['Goodbye for now. 👋 Come back any time.', 'See you soon. Thanks for stopping by. 😊', 'Take care. I’ll be right here if you need me.']);
    if (/\b(are you (there|alive|awake|listening)|can you hear me)\b/.test(n) && w < 6) return r(['Always here. 😊 What would you like to know?']);
    if (/\b(i m (bored|tired|sad|happy|excited|hungry|confused)|i am (bored|tired|sad|happy|excited|hungry|confused))\b/.test(n) && w < 8) return r(['Thanks for telling me. 😊 If you’d like a distraction, I can show you what Gova has built.']);
    return null;
  }

  function answer(raw) {
    var n = norm(raw), tk = tokens(n);
    var st = smalltalk(n, tk, /\?\s*$/.test(String(raw).trim())); if (st) return st;

    /* follow-ups to what was just said: "tell me more", "really?", "is that true?" */
    if (lastAns && lastAns.a) {
      if (/^(so |and |ok |okay )?(tell me more|more|more details|more info|elaborate|go on|explain|explain more|what else|and then|continue)( please| pls)?$/.test(n.trim())) return lastAns.l && lastAns.l.length ? { a: 'Here’s where you can read more:', l: lastAns.l, c: kb.chips.slice(0, 4) } : { a: 'That’s everything I have on it from the portfolio. Anything else you’d like to know about Gova?', c: kb.chips.slice(0, 4) };
      if (/^(so |and |ok |okay )?(really|seriously|is that true|is it true|are you sure|sure|true|for real|wow really|oh really|is that right)( )?$/.test(n.trim())) return { a: 'Yes, that’s what’s on his portfolio.', l: lastAns.l, c: kb.chips.slice(0, 4) };
    }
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
        if (obj) return { a: 'Sorry about that. I looked, but I couldn’t find “' + obj + '” anywhere on Gova’s portfolio, and I’d rather not guess. His work covers ' + kb.coverage + ' You can leave him a message and ask directly.', form: true, c: kb.chips };
      }
    }
    return { a: kb.fallback, form: true, c: kb.chips };
  }

  function ask(q) {
    q = String(q || '').trim().slice(0, 300);
    if (!q || busy) return;
    clearSugg(); bubble(q, 'me'); input.value = ''; fitInput();
    if (/leave (him )?a message|message gova|contact form|send (him )?a message/i.test(q)) { reply({ a: 'Sure. Fill this in and it goes straight to Gova by email.', open: true, c: [] }); return; }
    var res = answer(q); if (res && res.a && !res.form) lastAns = res; reply(res);
  }

  /* a small button under the answer, instead of a form that pops open on its own */
  function offerForm() {
    if (formShown || log.querySelector('.mesk-offer')) return;
    var row = h('div', 'mesk-links'), b = h('button', 'mesk-link mesk-offer', 'Leave a message for Gova'); b.type = 'button';
    b.insertAdjacentHTML('beforeend', ARROW);
    b.addEventListener('click', function () { row.remove(); showForm(); });
    row.appendChild(b); log.appendChild(row); scrollDown();
  }

  /* ── leaving a message: the same endpoint and checks as the Contact popup ── */
  function showForm() {
    if (formShown) return; formShown = true; clearSugg();
    var f = h('form', 'mesk-msg'); f.noValidate = true;
    var opened = Date.now();
    f.innerHTML = '<label>Your name<input name="name" type="text" autocomplete="name" maxlength="100" required></label>' +
      '<label>Your email<input name="email" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" maxlength="200" required></label>' +
      '<label>Your message<textarea name="message" rows="3" maxlength="3000" required placeholder="What are you making, and who is it for?"></textarea></label>' +
      '<div class="mesk-hp" aria-hidden="true"><label>Leave this empty<input name="website" type="text" tabindex="-1" autocomplete="off"></label></div>' +
      '<p class="mesk-err" role="alert" hidden></p><button type="submit">Send to Gova</button><button type="button" class="mesk-cancel">Cancel</button>';
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var fd = new FormData(f), v = { name: String(fd.get('name') || '').trim(), email: String(fd.get('email') || '').trim(), message: String(fd.get('message') || '').trim() };
      var err = f.querySelector('.mesk-err'), btn = f.querySelector('button');
      var bad = v.name.length < 2 ? 'name' : !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email) ? 'email' : v.message.length < 10 ? 'message' : '';
      if (bad) { err.hidden = false; err.textContent = bad === 'name' ? 'Please add your name.' : bad === 'email' ? 'That email doesn’t look right.' : 'Please write a little more, at least a sentence.'; f.elements[bad].focus(); return; }
      err.hidden = true; btn.disabled = true; btn.textContent = 'Sending…';
      fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: v.name, email: v.email, message: v.message, page: location.pathname, source: 'chat', website: String(fd.get('website') || ''), t: opened }) })
        .then(function (res) { return res.json().catch(function () { return {}; }).then(function (b) { return { ok: res.ok, b: b }; }); })
        .then(function (r) {
          if (r.ok && r.b.ok) { f.remove(); formShown = false; bubble('Sent. Gova replies within a day.' + (r.b.confirmed !== false ? ' A copy is on its way to ' + v.email + '.' : ''), 'bot'); chips(kb.chips.slice(0, 4), 'row'); host.state('excited', 900); host.bounce('hover'); return; }
          throw new Error('x');
        })
        .catch(function () { btn.disabled = false; btn.textContent = 'Send to Gova'; err.hidden = false; err.textContent = 'That didn’t go through. Your words are still here. Try again, or email ' + MAIL + '.'; });
    });
    f.querySelector('.mesk-cancel').addEventListener('click', function () { f.remove(); formShown = false; chips(kb.chips.slice(0, 4), 'row'); input.focus(); });
    log.appendChild(f); log.scrollTop = Math.max(0, f.getBoundingClientRect().top - log.getBoundingClientRect().top + log.scrollTop - 12);
    setTimeout(function () { var i = f.querySelector('input'); if (i) i.focus({ preventScroll: true }); }, 50);
  }

  /* ── building and opening the panel ── */
  function build() {
    panel = h('section', 'mesk-panel'); panel.id = 'mesk-panel'; panel.hidden = true;
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-labelledby', 'mesk-t'); panel.setAttribute('aria-describedby', 'mesk-s');
    var hd = h('div', 'mesk-hd'), tt = h('div'), idn = h('div', 'mesk-id'), av = h('span', 'mesk-av'); av.innerHTML = AVATAR;
    var title = h('h2', '', 'MESK'); title.id = 'mesk-t';
    var sub = h('p', '', 'Ask about Gova’s work and background'); sub.id = 'mesk-s';
    tt.appendChild(title); tt.appendChild(sub); idn.appendChild(av); idn.appendChild(tt);
    var x = h('button', 'mesk-x'); x.type = 'button'; x.setAttribute('aria-label', 'Close chat'); x.innerHTML = CLOSE;
    x.addEventListener('click', function () { close(true); });
    hd.appendChild(idn); hd.appendChild(x);
    log = h('div', 'mesk-log'); log.setAttribute('role', 'log'); log.setAttribute('aria-live', 'polite'); log.setAttribute('aria-label', 'Conversation with MESK');
    var form = h('form', 'mesk-form'), box = h('div', 'mesk-box');
    input = h('textarea', 'mesk-in'); input.rows = 1; input.maxLength = 300; input.autocomplete = 'off'; input.placeholder = 'Ask about Gova…'; input.setAttribute('aria-label', 'Your question');
    function fit() { input.style.height = '52px'; input.style.height = Math.max(52, Math.min(input.scrollHeight, 120)) + 'px'; box.classList.toggle('has-text', !!input.value.trim()); }
    fitInput = fit;
    input.addEventListener('input', fit);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
    input.addEventListener('focus', function () { host.look(input); }); input.addEventListener('blur', function () { host.look(null); });
    sendBtn = h('button', 'mesk-send'); sendBtn.type = 'submit'; sendBtn.setAttribute('aria-label', 'Send'); sendBtn.innerHTML = ARROW;
    box.appendChild(input); box.appendChild(sendBtn); form.appendChild(box);
    form.addEventListener('submit', function (e) { e.preventDefault(); if (input.value.trim()) typedOnce = true; ask(input.value); });
    var note = h('p', 'mesk-note'); note.innerHTML = 'MESK answers only from what is on this site. Nothing you type is stored. <a href="/privacy/">Privacy</a>';
    panel.appendChild(hd); panel.appendChild(log); panel.appendChild(form); panel.appendChild(note);
    panel.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); close(true); } });
    d.body.appendChild(panel);
  }
  function intro() {
    if (introShown) return; introShown = true;
    busy = true; typing(true);
    setTimeout(function () { typing(false); bubble(kb.intro, 'bot').classList.add('mesk-b--lead'); chips(kb.chips, 'start'); busy = false; host.state('excited', 800); host.bounce('hover'); }, host.reduce() ? 80 : 450);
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
