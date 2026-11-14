/* Contact popup.
   Every contact button (the Contact link, "Start a project", any email link) opens one dialog: name, email and details.
   It posts to the Netlify function, which emails Govarthanan the message and emails the visitor a confirmation.
   Without JavaScript, or in a browser without <dialog>, the links stay ordinary mailto links. */
(function () {
  'use strict';
  if (typeof HTMLDialogElement !== 'function') return;

  var ENDPOINT = '/.netlify/functions/send-email';
  var MAIL = 'govarthananselvaganessane@gmail.com';
  var CALENDLY = 'https://calendly.com/salkomdesignstudio';
  var d = document;
  var TITLE = 'Tell me what you’re making';
  var dlg, form, doneBox, titleEl, leadEl, statusEl, sendBtn, sendLabel, opener = null, openedAt = 0, built = false;

  function el(html) { var t = d.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
  function $(sel, root) { return (root || dlg).querySelector(sel); }
  function icon(name) { return '<svg class="ri" aria-hidden="true" focusable="false"><use href="/assets/icons.svg#ri-' + name + '"></use></svg>'; }

  function build() {
    built = true;
    dlg = el(
      '<dialog class="cm" aria-labelledby="cm-t">' +
        '<header class="cm-hd">' +
          '<button type="button" class="cm-x" aria-label="Close">' + icon('close-fill') + '</button>' +
          '<span class="cm-check" aria-hidden="true">' + icon('check-fill') + '</span>' +
          '<p class="cm-eyebrow"><span class="cm-dot" aria-hidden="true"></span>Replies within a day</p>' +
          '<h2 id="cm-t" class="cm-t" tabindex="-1">' + TITLE + '</h2>' +
          '<p class="cm-lead">Your name, your email and a few words about it.</p>' +
          '<div class="cm-art" aria-hidden="true"><img src="/images/portrait.webp" width="1200" height="1200" alt="" loading="lazy" decoding="async"></div>' +
        '</header>' +
        '<form class="cm-form" novalidate>' +
          field('name', 'Name', '<input id="cm-name" name="name" type="text" autocomplete="name" maxlength="100" required placeholder="Your full name" aria-describedby="cm-name-e">') +
          field('email', 'Email', '<input id="cm-email" name="email" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" maxlength="200" required placeholder="you@company.com" aria-describedby="cm-email-e">') +
          field('message', 'Details', '<textarea id="cm-message" name="message" rows="4" maxlength="3000" required placeholder="What are you making, and who is it for?" aria-describedby="cm-message-e"></textarea>') +
          '<div class="cm-hp" aria-hidden="true"><label>Leave this empty<input name="website" type="text" tabindex="-1" autocomplete="off"></label></div>' +
          '<p class="cm-status" role="status" aria-live="polite"></p>' +
          '<button class="btn cm-send" type="submit"><span>Send message</span>' + icon('arrow-right-up-line') + '</button>' +
          '<p class="cm-alt">or <a class="link" href="mailto:' + MAIL + '" data-direct>email me directly</a> · <a class="link" href="' + CALENDLY + '" target="_blank" rel="noopener noreferrer">book a call<span class="sr"> (opens in new tab)</span></a> · <a class="link" href="/privacy/">privacy</a></p>' +
        '</form>' +
        '<div class="cm-done" hidden>' +
          '<p class="cm-done-p"></p>' +
          '<div class="cm-actions"><button type="button" class="btn cm-close">Close</button><a class="link" href="' + CALENDLY + '" target="_blank" rel="noopener noreferrer">Book a call<span class="sr"> (opens in new tab)</span></a></div>' +
        '</div>' +
      '</dialog>');
    d.body.appendChild(dlg);
    form = $('.cm-form'); doneBox = $('.cm-done'); titleEl = $('#cm-t'); leadEl = $('.cm-lead'); statusEl = $('.cm-status'); sendBtn = $('button[type=submit]'); sendLabel = $('span', sendBtn);

    form.addEventListener('submit', onSubmit);
    $('.cm-x').addEventListener('click', close);
    $('.cm-close').addEventListener('click', close);
    dlg.addEventListener('click', function (e) { if (e.target === dlg) close(); });         // a click on the dimmed area
    dlg.addEventListener('close', onClosed);
    form.addEventListener('input', function (e) { if (e.target.name) clearError(e.target.name); });
  }

  function field(key, label, control) {
    return '<div class="cm-f"><label for="cm-' + key + '">' + label + '</label>' + control + '<p class="cm-e" id="cm-' + key + '-e" hidden></p></div>';
  }

  /* ── open and close ──────────────────────────────────────────────── */
  function open(from) {
    if (!built) build();
    if (dlg.open) return;
    opener = from || null;
    openedAt = Date.now();
    form.hidden = false; doneBox.hidden = true; statusEl.textContent = '';
    dlg.classList.remove('is-done'); titleEl.textContent = TITLE; leadEl.hidden = false;
    setBusy(false);
    d.documentElement.classList.add('cm-open');
    dlg.showModal();
    setTimeout(function () { if (dlg.open && window.siteLenis && window.siteLenis.stop) window.siteLenis.stop(); }, 0);   // after the menu has closed and restarted it
    $('#cm-name').focus();
    d.dispatchEvent(new CustomEvent('contact:open'));
  }
  function close() { if (dlg && dlg.open) dlg.close(); }
  function onClosed() {
    d.documentElement.classList.remove('cm-open');
    if (window.siteLenis && window.siteLenis.start) window.siteLenis.start();
    if (opener && d.contains(opener) && opener.focus) { try { opener.focus({ preventScroll: true }); } catch (e) {} }
  }

  /* ── fields and checks ───────────────────────────────────────────── */
  function showError(key, text) {
    var p = $('#cm-' + key + '-e'), input = $('#cm-' + key);
    p.textContent = text; p.hidden = false; input.setAttribute('aria-invalid', 'true');
  }
  function clearError(key) {
    var p = $('#cm-' + key + '-e'), input = $('#cm-' + key);
    if (!p) return; p.hidden = true; p.textContent = ''; input.removeAttribute('aria-invalid');
  }
  /* spaces, dots and symbols alone are not an answer: count only letters and digits */
  function chars(s) { var m = s.match(/[\p{L}\p{N}\p{M}]/gu); return m ? m.length : 0; }
  function check(v) {
    var bad = null;
    function fail(key, text) { showError(key, text); if (!bad) bad = key; }
    ['name', 'email', 'message'].forEach(clearError);
    if (v.name.length < 2 || chars(v.name) < 2) fail('name', 'Add your name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email)) fail('email', 'That email address does not look right.');
    if (v.message.length < 10 || chars(v.message) < 5) fail('message', 'Add a few words about what you are making.');
    return bad;
  }
  function setBusy(on) {
    sendBtn.disabled = on;
    sendLabel.textContent = on ? 'Sending…' : 'Send message';
  }

  /* ── sending ─────────────────────────────────────────────────────── */
  function onSubmit(e) {
    e.preventDefault();
    var data = new FormData(form);
    var v = { name: String(data.get('name') || '').replace(/\s+/g, ' ').trim(), email: String(data.get('email') || '').trim(), message: String(data.get('message') || '').trim() };
    statusEl.textContent = '';
    var bad = check(v);
    if (bad) { $('#cm-' + bad).focus(); return; }

    setBusy(true);
    fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: v.name, email: v.email, message: v.message, page: location.pathname, source: 'contact', website: String(data.get('website') || ''), t: openedAt })
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (body) { return { ok: res.ok, body: body }; });
    }).then(function (r) {
      if (r.ok && r.body.ok) return sent(v.email.toLowerCase(), r.body.confirmed !== false);
      if (r.body && r.body.field && $('#cm-' + r.body.field)) { setBusy(false); showError(r.body.field, r.body.error); $('#cm-' + r.body.field).focus(); return; }
      failed();
    }).catch(failed);
  }
  function failed() {
    setBusy(false);
    statusEl.textContent = 'That did not go through. Your words are still here. Try again, or email ' + MAIL + ' directly.';
  }
  function sent(email, confirmed) {
    form.hidden = true; doneBox.hidden = false; leadEl.hidden = true;
    dlg.classList.add('is-done'); titleEl.textContent = 'Message sent';
    $('.cm-done-p').textContent = confirmed
      ? 'A confirmation is on its way to ' + email + '. I reply within a day.'
      : 'I got your message and I reply within a day. I could not send a confirmation to ' + email + ', so check that the address is right.';
    form.reset();
    titleEl.focus();
    d.dispatchEvent(new CustomEvent('contact:sent'));
  }

  /* ── the buttons: any email link and the Contact link ────────────── */
  d.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.hasAttribute('data-direct')) return;
    var href = a.getAttribute('href') || '';
    if (href.indexOf('mailto:') === 0 || /(^|\/)#contact$/.test(href)) {
      e.preventDefault();                                   // the site's own handlers still run: the mobile menu closes itself
      open(a.closest('.menu') ? null : a);
    }
  }, true);
})();
