/* MESK chat: loaded the first time someone clicks the character.
   It answers from the facts in mesk-kb.json (which is built from the same content as the site), so it can only say what the portfolio says.
   Nothing typed here is sent anywhere. The conversation is kept in this browser tab only (sessionStorage) so it follows the visitor from page to page,
   and it is gone when the tab closes. A message the visitor chooses to leave goes through the same form as the Contact popup. */
(function () {
  'use strict';
  var d = document, w = window;
  var ENDPOINT = '/.netlify/functions/send-email';
  var MAIL = 'govarthanan@salkomdesignstudio.com';
  var offI = -1, lastAns = null, kb = null, host = null, panel, log, fitInput = function () {}, input, sendBtn, introShown = false, busy = false, formShown = false, typedOnce = false, restoring = false, newBtn = null,
    KEY = 'mesk-chat', S = { v: 1, open: false, ev: [], chips: null, offer: false, typed: false, last: null, page: '', seen: {} };

  /* ── small helpers ── */
  function h(tag, cls, text) { var n = d.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
  var ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  var AVATAR = '<svg viewBox="60 120 505 540" aria-hidden="true" focusable="false"><path d="M78 330C78 215 150 138 300 138C450 138 545 190 545 320C545 400 520 470 455 520C438 535 432 560 440 590L450 636C380 610 300 570 230 548C120 535 78 460 78 330Z" fill="#171717"/><ellipse cx="228" cy="318" rx="30" ry="72" fill="#f3f3f5"/><ellipse cx="377" cy="318" rx="30" ry="72" fill="#f3f3f5"/><path d="M262 440Q302 470 342 440" fill="none" stroke="#f3f3f5" stroke-width="14" stroke-linecap="round"/></svg>';
  var UP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>';
  var CLOSE = '<svg viewBox="0 0 24 24" aria-hidden="true" class="fill"><path d="M11.9997 10.5865L16.9495 5.63672L18.3637 7.05093L13.4139 12.0007L18.3637 16.9504L16.9495 18.3646L11.9997 13.4149L7.04996 18.3646L5.63574 16.9504L10.5855 12.0007L5.63574 7.05093L7.04996 5.63672L11.9997 10.5865Z"/></svg>';
  function safeUrl(u) { return /^(\/[^\/]|https:\/\/|mailto:|tel:)/.test(u) || u === '/'; }
  function scrollDown() { log.scrollTop = log.scrollHeight; }

  /* ── what the visitor sees ── */
  /* the conversation follows the visitor from page to page, in this browser tab only */
  function save() {
    if (restoring) return;
    try { if (S.ev.length > 60) S.ev = S.ev.slice(-60); w.sessionStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
  }
  function loadSaved() {
    try {
      var j = JSON.parse(w.sessionStorage.getItem(KEY) || 'null');
      if (j && j.v === 1 && Array.isArray(j.ev)) { S = j; S.seen = S.seen || {}; typedOnce = !!S.typed; lastAns = S.last || null; return true; }
    } catch (e) {}
    return false;
  }
  function curPath() { var p = w.location.pathname || '/'; p = p.replace(/[.]html$/, '').replace(/index$/, ''); return p.slice(-1) === '/' ? p : p + '/'; }
  function setLast(res) { lastAns = { a: res.a, l: res.l || [] }; S.last = lastAns; save(); }
  function bubble(text, who, lead) {
    var b = h('div', 'mesk-b mesk-b--' + who + (lead ? ' mesk-b--lead' : ''), text); log.appendChild(b);
    if (!restoring) { S.ev.push({ k: 'b', w: who, t: text, lead: !!lead }); save(); }
    if (who === 'me' && newBtn) newBtn.hidden = false;
    if (who === 'me' && !restoring) dropUndo();
    scrollDown(); return b;
  }
  function links(list) {
    if (!list || !list.length) return;
    var box = h('div', 'mesk-links');
    list.forEach(function (l) {
      if (!safeUrl(l[1])) return;
      var ext = /^https:/.test(l[1]), pdf = /[.]pdf$/i.test(l[1]);
      var a = h('a', 'mesk-link'); a.href = l[1]; a.appendChild(d.createTextNode(l[0]));
      if (ext) { a.target = '_blank'; a.rel = 'noopener noreferrer'; var sr = h('span', 'sr', ' (opens in a new tab)'); a.appendChild(sr); }
      if (pdf) { a.setAttribute('download', l[1].split('/').pop()); a.appendChild(h('span', 'sr', ' (PDF download)')); }
      a.insertAdjacentHTML('beforeend', ext ? UP : ARROW);
      box.appendChild(a);
    });
    log.appendChild(box); if (!restoring) { S.ev.push({ k: 'l', l: list }); save(); } scrollDown();
  }
  /* suggestions sit inside the conversation, not in a strip of their own: a "Try asking" grid at the start, small pills after an answer */
  function clearSugg() { var e = log.querySelector('.mesk-sugg'); if (e) e.remove(); S.chips = null; save(); }
  function chips(list, mode) {
    clearSugg();
    if (formShown || !list || !list.length) return;   /* not while the message form is open */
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
    wrap.appendChild(box); log.appendChild(wrap); S.chips = { list: list.slice(0, 4), mode: mode }; save(); scrollDown();
  }
  function typing(on, label) {
    var t = log.querySelector('.mesk-typing');
    if (on && !t) { t = h('div', 'mesk-typing'); t.setAttribute('aria-hidden', 'true'); t.innerHTML = '<span class="mesk-spin"></span><span class="mesk-think"></span>'; log.appendChild(t); }
    if (on && t) { t.querySelector('.mesk-think').textContent = label || 'Thinking…'; scrollDown(); }
    if (!on && t) t.remove();
  }
  /* the buttons under an answer: more on this, two related questions, and a way to leave a message */
  function moreChips(ans) {
    var out = [];
    if (ans.l && ans.l.length && ans.a) out.push('Tell me more');
    (ans.c || kb.chips || []).forEach(function (q) { if (out.indexOf(q) < 0 && out.length < 3) out.push(q); });
    if (!ans.open && !ans.form && !formShown && out.indexOf('Leave a message for Gova') < 0) out.push('Leave a message for Gova');
    return out;
  }
  function reply(ans) {
    busy = true; typing(true, 'Thinking…'); host.state('thinking', 2400);
    var calm = host.reduce(), wait = calm ? 250 : 1750 + Math.min(450, (ans.a || '').length * 1.5);
    if (!calm) { setTimeout(function () { if (busy) typing(true, 'Searching the site…'); }, 600); setTimeout(function () { if (busy) typing(true, 'Finding the answer…'); }, 1200); }
    setTimeout(function () {
      typing(false);
      if (ans.a) bubble(ans.a, 'bot');
      links(ans.l);
      if (ans.open) showForm(); else if (ans.form) offerForm();
      chips(moreChips(ans), 'row');
      host.state('thinking', 1); host.state(ans.mood || 'happy', 1400); host.bounce(ans.mood === 'love' || ans.mood === 'star' ? 'done' : ans.mood === 'dizzy' ? 'spin' : 'nod');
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

  /* everyday small talk. MESK is written as a 25-year-old girl: friendly, quick, playful, confident. Short replies, never about anything the site does not say. She is still honest that she is a small program and not a person. */
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  var WHAT = 'I can tell you about Gova’s work, his experience, the tools he uses, how to work with him, and how to reach him.';
  function smalltalk(n, tk, asked) {
    var w = tk.length, t = n.trim();
    function r(a) { return { a: pick(a) }; }
    if (/^(hi+|hello+|hey+|hii+|heyy+|hola|namaste|vanakkam|yo|sup|howdy|hai|hlo|helo)( there| mesk| buddy| friend| bro)?$/.test(t)) return r(['Hi! I’m MESK. What would you like to know about Gova?', 'Hi there! Ask me about Gova’s work, or tap a question below.', 'Hello! Are you looking for his work, his experience or his contact details?']);
    if (/^good (morning|afternoon|evening)( mesk| there)?$/.test(t)) return r(['Good ' + t.split(' ')[1] + '! Hope your day’s going great. What can I help you find?', 'Good ' + t.split(' ')[1] + ' to you too! What would you like to know about Gova?']);
    if (/^(good night|gn|night)( mesk)?$/.test(t)) return r(['Good night! Sleep well. Come say hi again soon.']);
    if (/^(what s up|whats up|wassup|wazzup|what is up)( mesk)?$/.test(t)) return r(['Just hanging out here, waiting for someone curious. What’s up with you?', 'Not much, just keeping Gova’s portfolio company! What would you like to know?']);
    if (/\b(how are you|how r u|how are u|how do you do|how is it going|how s it going|hows it going|how have you been|you ok|you okay|are you ok|are you okay|how you doing|how are things)\b/.test(n) && w < 8) return r(['I’m doing great, thanks for asking! How about you? Anything I can look up about Gova?', 'All good here! Happy you asked. What’s on your mind?']);
    if (/\b(are you (a )?(boy|girl|male|female|man|woman|guy|lady)|boy or girl|girl or boy|your gender|her or him|he or she|she or he|your pronouns|are you a she|are you a he)\b/.test(n)) return r(['I’m a girl! Twenty-five, to be exact, and I look after Gova’s portfolio.']);
    if (/\b(friday|jarvis|iron man|tony stark|marvel|avengers|stark)\b/.test(n) && w < 10) return r(['Aww, I’ll take that as a compliment! I’m MESK, Gova’s own assistant. What can I pull up for you?']);
    if (/\b(how old are you|your age|what is your age|what s your age|whats your age|when were you (made|born|built)|are you 25)\b/.test(n)) return r(['I’m 25! Well, that’s the age Gova gave me. I’m a program, so I never have to worry about birthdays.']);
    if (/\b(who are you|what are you|what is your name|what s your name|whats your name|your name|tell me about yourself|introduce yourself|are you a bot|are you a robot|are you an ai|are you ai|are you human|are you real|are you chatgpt|are you gpt|are you a person)\b/.test(n) && w < 10) return r(['Hi, I’m MESK, Gova’s portfolio assistant. I’m a small program, not a big AI model, so I only answer from what’s on this site, and I’ll tell you plainly when I can’t. ' + WHAT]);
    if (/\b(who made you|who built you|who created you|who designed you|who coded you|who programmed you|who is your (creator|maker|owner|boss)|who owns you|(your|youre|you re|ur) (creator|maker|owner|boss)|do you like (him|gova|govarthanan|your (creator|maker|owner|boss)))\b/.test(n)) return r(['Gova designed me and directed my build, and Claude Code and ChatGPT wrote most of my logic. So he is my owner. I hang out in the corner of every page on his portfolio, and I’m happy to tell you about his work.']);
    if (/\b(what can you do|what do you do|how can you help|can you help( me)?|help me|help|what can i ask|what should i ask|what do you know|what are you for|how do you work|how does this work)\b/.test(n) && w < 9) return r(['Of course! ' + WHAT + ' Tap a question below or type your own.']);
    if (/\b(where do you live|where are you|where are you from|where do you stay)\b/.test(n) && !/\b(gova|he|him)\b/.test(n)) return r(['I live right here, in the bottom-right corner of Gova’s portfolio. Tiny place, great view.']);
    if (/\b(tell me a joke|joke|make me laugh|say something funny|funny)\b/.test(n) && w < 8) return r(['Okay, one design joke: why did the designer break up with the grid? It kept putting limits on them. Want to see Gova’s work instead?']);
    if (/\b(i love you|love you|i like you|you are (cute|funny|sweet|nice|awesome|amazing|smart|great|good|cool)|you re (cute|funny|sweet|nice|awesome|amazing|smart|great|good|cool))\b/.test(n) && w < 8) return r(['Aww, thank you! You just made my day. What can I help you with?', 'Stop, I’m blushing in pixels! What would you like to know?']);
    if (/\b(love|like|liked|loved|amazing|awesome|beautiful|nice|great|good|cool|impressive|stunning|wonderful|fantastic)\b/.test(n) && /\b(site|website|portfolio|design|work|page)\b/.test(n) && w < 10 && !asked) return r(['Thank you, that’s so kind! If you leave Gova a message, he’ll get to hear it too.']);
    if (/\b(thank you|thanks|thankyou|thx|ty|tysm|thanx|appreciate it|many thanks)\b/.test(n) && w < 8) return r(['You’re welcome! Anything else you’d like to know?', 'Anytime! Let me know if there’s more.', 'Happy to help! Ask away if you have more questions.']);
    if (/^(ok|okay|okk|k|kk|fine|alright|sure|cool|nice|great|awesome|good|wow|oh|ohh|ah|hmm+|hm+|i see|got it|understood|perfect|super|superb|yes|yeah|yep|yup|no|nope|nah)( thanks| then)?$/.test(t)) return r(['Okay. Anything else you’d like to know about Gova?', 'Okay. I’m here if you need anything else.', 'Okay. Ask me if you have more questions.']);
    if (/\b(sorry|my bad|oops|apologies|pardon)\b/.test(n) && w < 6) return r(['No worries at all! What would you like to know?']);
    if (/^(please|pls|plz)( help)?$/.test(t)) return r(['Of course! ' + WHAT]);
    if (/\b(bye|goodbye|good bye|see you|see ya|cya|take care|talk later|ttyl|later|gotta go)\b/.test(n) && w < 7) return r(['Bye for now! Come back any time.', 'See you soon! Thanks for stopping by.', 'Take care! I’ll be right here if you need me.']);
    if (/\b(are you (there|alive|awake|listening)|can you hear me)\b/.test(n) && w < 6) return r(['I’m here! What would you like to know?']);
    if (/\b(i m (bored|tired|sad|happy|excited|hungry|confused)|i am (bored|tired|sad|happy|excited|hungry|confused))\b/.test(n) && w < 8) return r(['Thanks for telling me! If you want a little distraction, I can show you what Gova has built.']);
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
    /* a one-word question ("experience", "skills") only has one clue, so one clue is enough */
    var core = n.replace(STOP, " ").trim().split(/\s+/).filter(Boolean);
    if (best && bs >= 1.5 && core.length === 1 && !dom && !tool) return best;
    if (dom) return dom;
    if (tool) return tool;

    /* "experience in gaming?": a topic the portfolio does not mention. Say so plainly instead of guessing. */
    if (ask) {
      var m = n.match(/ (?:in|with|on|using|for) ([a-z0-9 ]{2,28}) $/);
      if (m && !STOPOBJ.test(m[1])) {
        var obj = m[1].trim().replace(STOP, ' ').replace(/\s+/g, ' ').trim();
        if (obj) return { a: 'I couldn’t find “' + obj + '” on Gova’s portfolio, and I won’t guess. His work covers ' + kb.coverage + ' You can leave him a message and ask directly.', form: true, c: kb.chips };
      }
    }
    /* a question about Gova that the notes do not cover: say so, and offer to pass it on */
    if (/ (he|his|him|hes|gova|govarthanan|govarthanans|govas) /.test(n)) return { a: kb.fallback, form: true, c: kb.chips };
    /* anything else (weather, homework, news): a friendly no, and back to the portfolio */
    offI = (offI + 1) % kb.offtopic.length;
    return { a: kb.offtopic[offI], c: kb.chips };
  }

  /* the face that fits what was said: thanks is love, a joke is a wink, a compliment is star eyes, a question it cannot answer is a shrug */
  function moodFor(q, res) {
    var n = String(q).toLowerCase();
    if (!/[a-z]/.test(n)) return 'dizzy';
    if (/\b(thank|thanks|thankyou|thx|tysm|appreciate)\b/.test(n)) return 'love';
    if (/\b(joke|funny|haha|lol)\b/.test(n)) return 'wink';
    if (/\b(love|awesome|amazing|beautiful|impressive|stunning|great|nice)\b/.test(n) && /\b(site|portfolio|design|work|page)\b/.test(n)) return 'star';
    if (res && /^Sorry/.test(res.a || '')) return 'meh';
    return null;
  }
  function ask(q) {
    q = String(q || '').trim().slice(0, 300);
    if (!q || busy) return;
    clearSugg(); bubble(q, 'me'); input.value = ''; fitInput();
    if (/leave (him )?a message|message gova|contact form|send (him )?a message/i.test(q)) { reply({ a: 'Sure. Fill this in and it goes straight to Gova by email.', open: true, c: [] }); return; }
    var res = answer(q); if (res && res.a && !res.form) setLast(res); if (res) res.mood = moodFor(q, res); reply(res);
  }

  /* a small button under the answer, instead of a form that pops open on its own */
  function offerForm() {
    if (formShown || log.querySelector('.mesk-offer')) return;
    S.offer = true; save();
    var row = h('div', 'mesk-links'), b = h('button', 'mesk-link mesk-offer', 'Leave a message for Gova'); b.type = 'button';
    b.insertAdjacentHTML('beforeend', ARROW);
    b.addEventListener('click', function () { row.remove(); S.offer = false; save(); showForm(); });
    row.appendChild(b); log.appendChild(row); scrollDown();
  }

  /* ── leaving a message: the same endpoint and checks as the Contact popup ── */
  function showForm() {
    if (formShown) return; formShown = true; S.offer = false; clearSugg();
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
          if (r.ok && r.b.ok) { f.remove(); formShown = false; bubble('Sent. Gova replies within a day.' + (r.b.confirmed !== false ? ' A copy is on its way to ' + v.email + '.' : ''), 'bot'); chips(kb.chips.slice(0, 4), 'row'); host.state('happy', 1300); host.bounce('dance'); return; }
          throw new Error('x');
        })
        .catch(function () { host.state('error', 2200); btn.disabled = false; btn.textContent = 'Send to Gova'; err.hidden = false; err.textContent = 'That didn’t go through. Your words are still here. Try again, or email ' + MAIL + '.'; });
    });
    f.querySelector('.mesk-cancel').addEventListener('click', function () { f.remove(); formShown = false; chips(kb.chips.slice(0, 4), 'row'); input.focus(); });
    log.appendChild(f); log.scrollTop = Math.max(0, f.getBoundingClientRect().top - log.getBoundingClientRect().top + log.scrollTop - 12);
    setTimeout(function () { var i = f.querySelector('input'); if (i) i.focus({ preventScroll: true }); }, 50);
  }

  /* ── building and opening the panel ── */
  function build() {
    panel = h('section', 'mesk-panel'); panel.id = 'mesk-panel'; panel.hidden = true;
    panel.setAttribute('data-lenis-prevent', '');   /* the page’s smooth scroll must leave the chat alone, so the mouse wheel scrolls the conversation */
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-labelledby', 'mesk-t'); panel.setAttribute('aria-describedby', 'mesk-s');
    var hd = h('div', 'mesk-hd'), tt = h('div'), idn = h('div', 'mesk-id'), av = h('span', 'mesk-av'); av.innerHTML = AVATAR;
    var title = h('h2', '', 'MESK'); title.id = 'mesk-t';
    var sub = h('p', '', 'Ask about Gova’s work and background'); sub.id = 'mesk-s';
    tt.appendChild(title); tt.appendChild(sub); idn.appendChild(av); idn.appendChild(tt);
    var x = h('button', 'mesk-x'); x.type = 'button'; x.setAttribute('aria-label', 'Close chat'); x.innerHTML = CLOSE;
    x.addEventListener('click', function () { close(true); });
    newBtn = h('button', 'mesk-new', 'New chat'); newBtn.type = 'button'; newBtn.hidden = true; newBtn.setAttribute('aria-label', 'Clear this conversation and start again');
    newBtn.addEventListener('click', function () { resetChat(); });
    var tools = h('div', 'mesk-tools'); tools.appendChild(newBtn); tools.appendChild(x);
    hd.appendChild(idn); hd.appendChild(tools);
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
    form.addEventListener('submit', function (e) { e.preventDefault(); if (input.value.trim()) { typedOnce = true; S.typed = true; } ask(input.value); });
    var note = h('p', 'mesk-note'); note.innerHTML = 'MESK answers only from what is on this site. Your chat stays in this browser tab and is gone when you close it. <a href="/privacy/">Privacy</a>';
    panel.appendChild(hd); panel.appendChild(log); panel.appendChild(form); panel.appendChild(note);
    panel.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); close(true); } });
    d.body.appendChild(panel);
  }
  function intro() {
    if (introShown) return; introShown = true;
    S.page = curPath(); S.seen[S.page] = 1; save();
    busy = true; typing(true);
    var pg = pageProject(), calm = host.reduce();
    if (pg) {
      /* on a project's own page the chat opens with a short summary of Gova's work on it */
      setTimeout(function () {
        typing(false); bubble('Hi, I’m MESK. You’re on the ' + pg.name + ' page, so here’s the short version.', 'bot', true);
        typing(true, 'Reading the case study…'); host.state('focus', 1200);
        setTimeout(function () {
          typing(false); bubble(pg.brief, 'bot'); links(pg.l);
          chips(['What else has Gova built?', 'How does he work?', 'Can I work with him?', 'How do I contact him?'], 'start');
          setLast({ a: pg.brief, l: pg.l }); busy = false; host.state('excited', 800); host.bounce('hover');
        }, calm ? 80 : 1100);
      }, calm ? 80 : 450);
      return;
    }
    setTimeout(function () { typing(false); bubble(kb.intro, 'bot', true); chips(kb.chips, 'start'); busy = false; host.state('excited', 900); host.bounce('spin'); }, calm ? 80 : 450);
  }
  /* the project this page is about, if it is one of the case-study pages */
  function pageProject() {
    var m = (w.location.pathname || '').match(/^\/(?:work|builds|company-work)\/([a-z0-9-]+)\/?/);
    if (!m || !kb) return null;
    for (var i = 0; i < kb.intents.length; i++) { if (kb.intents[i].slug === m[1] && kb.intents[i].brief) return kb.intents[i]; }
    return null;
  }
  function open(fromKeyboard) {
    panel.hidden = false; host.opened(true); S.open = true; save();
    startConversation();
    if (fromKeyboard || w.matchMedia('(pointer: fine)').matches) setTimeout(function () { input.focus(); }, 40);
    scrollDown();
  }
  function close(returnFocus) {
    panel.hidden = true; host.opened(false); host.look(null); S.open = false; save();
    if (returnFocus) host.mascot.focus();
  }

  /* what to show when the panel first appears on this page: the saved conversation if there is one, else the welcome */
  function startConversation() {
    if (introShown) return;
    if (loadSaved() && S.ev.length) { introShown = true; replay(); pageNote(); return; }
    intro();
  }
  function replay() {
    restoring = true; log.setAttribute('aria-live', 'off');
    var c = S.chips, off = S.offer;
    S.ev.forEach(function (e) { if (e.k === 'b') bubble(e.t, e.w, e.lead); else if (e.k === 'l') links(e.l); });
    if (c) chips(c.list, c.mode);
    if (off) offerForm();
    restoring = false; log.setAttribute('aria-live', 'polite'); save(); scrollDown();
  }
  /* the visitor moved to another page with the chat going: say what is on this page, once */
  var PAGES = {
    '/about/': { a: 'You’re on the About page now. It covers Gova’s experience, skills and education, so I can go deeper on any of them.', c: ['His experience', 'Tools he uses', 'Can I work with him?'] },
    '/work/': { a: 'You’re on the Work page, where his case studies are listed. Ask me which one fits what you are looking for.', c: ['What has Gova built?', 'Fintech experience?', 'How does he work?'] }
  };
  function pageNote() {
    var p = curPath();
    if (S.page === p) return;
    S.page = p;
    if (S.seen[p]) { save(); return; }
    S.seen[p] = 1;
    var pg = pageProject();
    if (pg) {
      bubble('You’re now on the ' + pg.name + ' page. Here’s the short version.', 'bot', true); bubble(pg.brief, 'bot'); links(pg.l); setLast({ a: pg.brief, l: pg.l });
      chips(['Tell me more', 'What else has Gova built?', 'Can I work with him?'], 'row');
    } else if (PAGES[p]) {
      bubble(PAGES[p].a, 'bot', true); chips(PAGES[p].c, 'row');
    }
    save();
  }
  /* New chat: forget everything and start again. It is reversible: "Chat cleared · Undo" stays for 8 seconds. */
  var undoBar = null, undoTimer = 0;
  function dropUndo() { clearTimeout(undoTimer); if (undoBar && undoBar.parentNode) undoBar.parentNode.removeChild(undoBar); undoBar = null; }
  function offerUndo(snapshot) {
    dropUndo();
    undoBar = h('div', 'mesk-undo'); undoBar.setAttribute('role', 'status');
    var msg = h('span', '', 'Chat cleared'), btn = h('button', 'mesk-undo-b', 'Undo'); btn.type = 'button';
    btn.addEventListener('click', function () {
      dropUndo();
      try { w.sessionStorage.setItem(KEY, snapshot); } catch (e) {}
      log.textContent = ''; introShown = false; typedOnce = false; lastAns = null; formShown = false; busy = false; typing(false);
      startConversation(); input.focus(); scrollDown();
    });
    undoBar.appendChild(msg); undoBar.appendChild(btn);
    log.parentNode.insertBefore(undoBar, log);
    undoTimer = setTimeout(dropUndo, 8000);
  }
  function resetChat() {
    var snapshot = JSON.stringify(S), hadChat = S.ev.some(function (e) { return e.k === 'b' && e.w === 'me'; });
    try { w.sessionStorage.removeItem(KEY); } catch (e) {}
    S = { v: 1, open: true, ev: [], chips: null, offer: false, typed: false, last: null, page: '', seen: {} };
    log.textContent = ''; introShown = false; typedOnce = false; lastAns = null; formShown = false; busy = false; typing(false);
    if (newBtn) newBtn.hidden = true;
    intro(); input.focus();
    if (hadChat) offerUndo(snapshot);
  }

  w.MeskChat = {
    init: function (hostApi) {
      host = hostApi; kb = w.__MESK_KB || null;
      var api = {
        /* called on every page load when this tab already has a conversation: bring it back, open if it was open */
        restore: function () {
          if (!panel) build();
          var run = function () { startConversation(); if (S.open) { panel.hidden = false; host.opened(true); scrollDown(); } };
          if (kb) { run(); return; }
          fetch('/assets/mesk-kb.json' + host.ver).then(function (r) { return r.json(); }).then(function (j) { kb = j; run(); }).catch(function () {});
        },
        toggle: function (fromKeyboard) {
          if (!panel) build();
          if (!kb) {
            /* the facts load once; the panel opens straight away with a short wait */
            panel.hidden = false; host.opened(true); typing(true);
            fetch('/assets/mesk-kb.json' + host.ver).then(function (r) { return r.json(); }).then(function (j) { kb = j; typing(false); startConversation(); S.open = true; save(); if (fromKeyboard || w.matchMedia('(pointer: fine)').matches) setTimeout(function () { input.focus(); }, 40); })
              .catch(function () { host.state('error', 2500); typing(false); bubble('I couldn’t load my notes just now. You can email Gova at ' + MAIL + ' or try again in a moment.', 'bot'); });
            return;
          }
          if (panel.hidden) open(fromKeyboard); else close(!!fromKeyboard);
        }
      };
      return api;
    }
  };
})();
