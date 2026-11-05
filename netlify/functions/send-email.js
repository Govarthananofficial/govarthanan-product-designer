// Backend of the contact popup.
// One POST from the site: emails Govarthanan the message (reply-to is the visitor), then emails the visitor a confirmation.
// Needs the environment variable RESEND_API_KEY in Netlify. The sender domain must be verified in Resend.

const SITE = 'https://govarthanan.salkomdesignstudio.com';
const OWNER = 'govarthanan@salkomdesignstudio.com';
const FROM = 'Govarthanan Selvaganessane <govarthanan@salkomdesignstudio.com>';
const CALENDLY = 'https://calendly.com/salkomdesignstudio';
const LINKS = { linkedin: 'https://www.linkedin.com/in/sgovarthanan/', behance: 'https://www.behance.net/govarthananuxui', github: 'https://github.com/salkomdesignstudio', instagram: 'https://instagram.com/govarthananofficial' };

const ORIGINS = [SITE, /^https:\/\/([a-z0-9-]+--)?govarthanan-ui-ux-designer\.netlify\.app$/, /^http:\/\/localhost(:\d+)?$/];
const MIN_FORM_MS = 2500;                                   // a person cannot fill the form faster than this

const reply = (status, body) => ({ statusCode: status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, body: JSON.stringify(body) });
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const oneLine = s => String(s || '').replace(/\s+/g, ' ').trim();

const allowedOrigin = origin => ORIGINS.some(o => (o instanceof RegExp ? o.test(origin) : o === origin));

/* ── the two emails share one shell: black header like the popup, white body, dark-mode and phone styles ── */
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
const INK = '#111111', MID = '#666666', LINE = '#e8e8e8';

const label = t => '<p class="mid" style="margin:0 0 10px;font-size:12px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:' + MID + ';">' + t + '</p>';
const field = (k, v) => '<tr><td class="mid" width="72" valign="top" style="padding:3px 12px 3px 0;font-size:14px;color:' + MID + ';">' + k + '</td><td class="ink" valign="top" style="padding:3px 0;font-size:14px;color:' + INK + ';word-break:break-word;">' + v + '</td></tr>';
const block = (inner, top, bottom) => '<tr><td class="pad" style="padding:' + top + 'px 32px ' + bottom + 'px;font-family:' + FONT + ';">' + inner + '</td></tr>';
const button = (href, text) => '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" class="cta" bgcolor="#111111" style="background:#111111;border-radius:999px;">' +
  '<a href="' + href + '" class="cta" style="display:block;padding:16px 24px;font-size:16px;font-weight:600;line-height:1.2;color:#ffffff;text-decoration:none;border-radius:999px;">' + text + '</a></td></tr></table>';
const link = (href, text) => '<a class="mid" href="' + href + '" style="color:' + MID + ';">' + text + '</a>';

function shell(title, preheader, header, rows) {
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>' + esc(title) + '</title>' +
    '<style>@media (prefers-color-scheme: dark){.bg{background:#000000 !important}.card{background:#161616 !important}.ink{color:#f4f1ea !important}.mid{color:#a9a69d !important}.box{background:#202020 !important;border-color:#333333 !important}.rule{border-color:#333333 !important}.dot,.cta{background:#f4f1ea !important;color:#111111 !important}}' +
    '@media (max-width:480px){.pad{padding-left:20px !important;padding-right:20px !important}.h1{font-size:28px !important}.col{display:block !important;width:100% !important}}</style></head>' +
    '<body class="bg" style="margin:0;padding:0;background:#f3f3f3;">' +
    '<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;mso-hide:all;">' + esc(preheader) + '</div>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="bg" bgcolor="#f3f3f3" style="background:#f3f3f3;"><tr><td align="center" style="padding:24px 12px;">' +
    '<table role="presentation" width="560" cellpadding="0" cellspacing="0" class="card" bgcolor="#ffffff" style="width:100%;max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;font-family:' + FONT + ';">' +
    '<tr><td class="pad" bgcolor="#0b0b0b" style="background:#0b0b0b;padding:28px 32px 30px;font-family:' + FONT + ';">' + header + '</td></tr>' +
    rows + '</table></td></tr></table></body></html>';
}
const pill = t => '<p style="margin:0 0 16px;"><span style="display:inline-block;padding:5px 13px;border:1px solid #4a4944;border-radius:999px;font-size:13px;color:#d8d5cc;">' + t + '</span></p>';
const brandLine = '<p style="margin:0 0 24px;font-size:13px;letter-spacing:0.02em;color:#a9a69d;">Govarthanan Selvaganessane &nbsp;·&nbsp; Product Designer</p>';

/* The visitor's confirmation. It is the end of the contact flow, so it answers three things fast: did it work (the headline),
   what exactly was sent (a quoted copy) and what happens now (a three-step progress and one action). A little to explore below.
   Its own look, different from the owner's email: warm paper edge to edge, one column, big type, no boxes and no cards. */
const PAPER = '#f4f1ea', PINK = '#d9d4c7';
function visitorShell(preheader, rows) {
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>Got your message</title>' +
    '<style>@media (prefers-color-scheme: dark){.bg{background:#0d0d0d !important}.ink{color:#f4f1ea !important}.mid{color:#a9a69d !important}.rule{border-color:#2c2c2c !important}.quote{border-color:#f4f1ea !important}.cta{background:#f4f1ea !important;color:#111111 !important}.ctaA{color:#111111 !important}.on{background:#f4f1ea !important;color:#111111 !important}.off{background:#333333 !important;color:#f4f1ea !important}.logo{background:#f4f1ea !important;color:#111111 !important}}' +
    '@media (max-width:480px){.pad{padding-left:22px !important;padding-right:22px !important}.h1{font-size:38px !important}}</style></head>' +
    '<body class="bg" style="margin:0;padding:0;background:' + PAPER + ';">' +
    '<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;mso-hide:all;">' + esc(preheader) + '</div>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="bg" bgcolor="' + PAPER + '" style="background:' + PAPER + ';"><tr><td align="center">' +
    '<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;font-family:' + FONT + ';">' + rows + '</table></td></tr></table></body></html>';
}

function visitorEmail(name, email, message, when) {
  const first = oneLine(name).split(' ')[0];
  const pad = (inner, top, bottom) => '<tr><td class="pad" style="padding:' + top + 'px 32px ' + bottom + 'px;font-family:' + FONT + ';">' + inner + '</td></tr>';
  const rule = '<div class="rule" style="border-top:1px solid ' + PINK + ';font-size:0;line-height:0;">&nbsp;</div>';
  const small = t => '<p class="mid" style="margin:0 0 14px;font-size:12px;font-weight:600;letter-spacing:0.1em;text-transform:uppercase;color:' + MID + ';">' + t + '</p>';
  const step = (n, done, title, line) =>
    '<tr><td width="34" valign="top" style="padding:0 0 18px;"><div class="' + (done ? 'on' : 'off') + '" style="width:24px;height:24px;line-height:24px;border-radius:12px;text-align:center;font-size:12px;font-weight:700;' + (done ? 'background:#111111;color:#ffffff;' : 'background:' + PINK + ';color:#111111;') + '">' + (done ? '&#10003;' : n) + '</div></td>' +
    '<td valign="top" style="padding:0 0 18px;"><p class="ink" style="margin:0;font-size:16px;font-weight:600;line-height:1.35;color:' + INK + ';">' + title + '</p><p class="mid" style="margin:1px 0 0;font-size:15px;line-height:1.45;color:' + MID + ';">' + line + '</p></td></tr>';
  const work = (href, title, line) => '<tr><td style="border-top:1px solid ' + PINK + ';padding:0;" class="rule"><a href="' + href + '" style="display:block;padding:14px 0;text-decoration:none;">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td class="ink" style="font-size:16px;font-weight:600;line-height:1.3;color:' + INK + ';">' + title + '</td><td class="ink" align="right" width="24" style="font-size:16px;color:' + INK + ';">&rarr;</td></tr>' +
    '<tr><td colspan="2" class="mid" style="padding-top:3px;font-size:14px;line-height:1.45;color:' + MID + ';">' + line + '</td></tr></table></a></td></tr>';
  const bar = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td class="on" width="33%" height="4" style="background:#111111;font-size:0;line-height:0;border-radius:2px;">&nbsp;</td><td width="2%" style="font-size:0;">&nbsp;</td><td class="off" width="31%" style="background:' + PINK + ';font-size:0;line-height:0;">&nbsp;</td><td width="2%" style="font-size:0;">&nbsp;</td><td class="off" width="32%" style="background:' + PINK + ';font-size:0;line-height:0;">&nbsp;</td></tr></table>';

  const rows =
    pad('<table role="presentation" cellpadding="0" cellspacing="0"><tr><td valign="middle"><div class="logo" style="width:34px;height:34px;line-height:34px;border-radius:17px;background:#111111;color:#ffffff;text-align:center;font-size:14px;font-weight:700;">G</div></td>' +
      '<td valign="middle" style="padding-left:12px;"><p class="ink" style="margin:0;font-size:15px;font-weight:600;color:' + INK + ';">Govarthanan Selvaganessane</p><p class="mid" style="margin:0;font-size:13px;color:' + MID + ';">Product Designer, Chennai</p></td></tr></table>', 30, 0) +
    pad('<h1 class="h1 ink" style="margin:0 0 14px;font-size:48px;line-height:1.02;font-weight:700;letter-spacing:-0.035em;color:' + INK + ';">Got it, ' + esc(first) + '.</h1>' +
      '<p class="mid" style="margin:0;font-size:19px;line-height:1.5;color:' + MID + ';">I reply within a day.</p>', 44, 26) +
    pad(bar + '<p class="mid" style="margin:10px 0 0;font-size:13px;color:' + MID + ';">Step 1 of 3 done &nbsp;·&nbsp; Message received</p>', 0, 34) +

    pad(small('What you sent') +
      '<p class="mid" style="margin:0 0 12px;font-size:14px;line-height:1.55;color:' + MID + ';word-break:break-word;">' + esc(name) + ' &nbsp;·&nbsp; ' + esc(email) + ' &nbsp;·&nbsp; ' + esc(when) + ' IST</p>' +
      '<div class="quote" style="border-left:3px solid #111111;padding:2px 0 2px 16px;"><p class="ink" style="margin:0;font-size:17px;line-height:1.6;color:' + INK + ';white-space:pre-wrap;word-break:break-word;">' + esc(message) + '</p></div>', 0, 38) +

    pad(small('What happens next') + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">' +
      step('1', true, 'Message received', 'Done. The copy is above.') +
      step('2', false, 'I reply to you', 'Within a day, straight to this address.') +
      step('3', false, 'We talk, if it fits', 'A short call, or by email. Whichever suits you.') + '</table>', 0, 14) +

    pad('<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" class="cta" bgcolor="#111111" style="background:#111111;border-radius:12px;">' +
      '<a href="' + CALENDLY + '" class="cta ctaA" style="display:block;padding:17px 24px;font-size:17px;font-weight:600;line-height:1.2;color:#ffffff;text-decoration:none;border-radius:12px;">Rather talk now? Book a call &rarr;</a></td></tr></table>' +
      '<p class="mid" style="margin:12px 0 0;font-size:14px;line-height:1.5;color:' + MID + ';">Pick a time that suits you, or just reply to this email.</p>', 8, 44) +

    pad(small('While you wait') + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">' +
      work(SITE + '/work/unbond/', 'UNBOND', 'An Android app that counts the days left in an employment bond. Live on Google Play.') +
      work(SITE + '/work/aura-elite-events/', 'Aura Elite Events', 'Brand, website and ticket campaign from zero. 1,200+ tickets sold.') +
      work(SITE + '/work/sds-motion-forge/', 'SDS Motion Forge', 'An open-source library of 600+ CSS animations, live on npm.') +
      work(SITE + '/work/framestack-pdf/', 'FrameStack PDF', 'A Figma plugin that exports many frames to one PDF in a click.') +
      '<tr><td class="rule" style="border-top:1px solid ' + PINK + ';font-size:0;line-height:0;">&nbsp;</td></tr></table>' +
      '<p style="margin:14px 0 0;font-size:15px;line-height:1.7;">' + link(SITE + '/work/', 'All my work') + ' &nbsp;·&nbsp; ' + link(SITE + '/about/', 'About me') + ' &nbsp;·&nbsp; ' + link(SITE + '/Govarthanan-Selvaganessane-Resume.pdf', 'Resume (PDF)') + '</p>', 0, 40) +

    pad('<p style="margin:0;font-size:14px;line-height:1.7;">' + link(LINKS.linkedin, 'LinkedIn') + ' &nbsp;·&nbsp; ' + link(LINKS.behance, 'Behance') + ' &nbsp;·&nbsp; ' + link(LINKS.github, 'GitHub') + ' &nbsp;·&nbsp; ' + link(LINKS.instagram, 'Instagram') + '</p>' +
      '<p class="mid" style="margin:16px 0 0;font-size:12px;line-height:1.6;color:#707070;">You are getting this because you sent a message on ' + SITE.replace('https://', '') + '. This confirmation is automatic; the reply will be from me. Not you? Ignore it. Nothing else will be sent.</p>', 0, 40);

  const text = 'Got it, ' + first + '. I reply within a day.\n\n' +
    'WHAT YOU SENT\n' + name + ' · ' + email + ' · ' + when + ' IST\n\n' + message + '\n\n' +
    'WHAT HAPPENS NEXT\n1. Message received. Done. The copy is above.\n2. I reply to you. Within a day, straight to this address.\n3. We talk, if it fits. A short call, or by email. Whichever suits you.\n\n' +
    'Rather talk now? Book a call: ' + CALENDLY + '\nOr just reply to this email.\n\n' +
    'WHILE YOU WAIT\nUNBOND, an Android app that counts the days left in an employment bond: ' + SITE + '/work/unbond/\n' +
    'Aura Elite Events, brand, website and ticket campaign: ' + SITE + '/work/aura-elite-events/\n' +
    'SDS Motion Forge, 600+ CSS animations on npm: ' + SITE + '/work/sds-motion-forge/\n' +
    'FrameStack PDF, a Figma plugin for many frames to one PDF: ' + SITE + '/work/framestack-pdf/\n\n' +
    'All my work: ' + SITE + '/work/\nAbout me: ' + SITE + '/about/\nResume (PDF): ' + SITE + '/Govarthanan-Selvaganessane-Resume.pdf\n\n' +
    'Govarthanan Selvaganessane\nProduct Designer, Chennai\nLinkedIn: ' + LINKS.linkedin + '\nBehance: ' + LINKS.behance + '\nGitHub: ' + LINKS.github + '\nInstagram: ' + LINKS.instagram + '\n\n' +
    'You are getting this because you sent a message on ' + SITE.replace('https://', '') + '. This confirmation is automatic; the reply will be from me. Not you? Ignore it. Nothing else will be sent.\n';
  return { subject: 'Got your message, ' + first, html: visitorShell('I reply within a day. Below is a copy of what you sent, what happens next and a few things I made.', rows), text };
}

/* The message that reaches Govarthanan: who, from where, what they wrote, and one button to answer. */
function ownerEmail(name, email, message, from, when) {
  const first = oneLine(name).split(' ')[0];
  const header = brandLine + pill('&#9993;&nbsp; New message') +
    '<h1 class="h1" style="margin:0 0 10px;font-size:32px;line-height:1.1;font-weight:600;letter-spacing:-0.02em;color:#f4f1ea;">' + esc(name) + '</h1>' +
    '<p style="margin:0;font-size:16px;line-height:1.5;color:#a9a69d;">wrote from ' + esc(from) + ' &nbsp;·&nbsp; ' + esc(when) + ' IST</p>';
  const reply = 'mailto:' + encodeURIComponent(email).replace(/%40/g, '@') + '?subject=' + encodeURIComponent('Re: your message') + '&body=' + encodeURIComponent('Hi ' + first + ',\n\n');
  const rows =
    block(label('Their message') +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="box" style="background:#fafafa;border:1px solid ' + LINE + ';border-radius:12px;"><tr><td style="padding:16px 18px;">' +
        '<p class="ink" style="margin:0;font-size:16px;line-height:1.6;color:#222222;white-space:pre-wrap;word-break:break-word;">' + esc(message) + '</p>' +
      '</td></tr></table>', 28, 6) +
    block(label('Who') + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">' +
      field('Name', esc(name)) + field('Email', '<a class="ink" href="mailto:' + esc(email) + '" style="color:' + INK + ';">' + esc(email) + '</a>') + field('Page', '<a class="ink" href="' + SITE + esc(from) + '" style="color:' + INK + ';">' + esc(from) + '</a>') + field('Time', esc(when) + ' IST') + '</table>', 18, 6) +
    block(button(reply, 'Reply to ' + esc(first) + ' &rarr;') +
      '<p class="mid" style="margin:12px 0 0;text-align:center;font-size:14px;line-height:1.5;color:' + MID + ';">Or reply to this email. It goes straight to them. They already got a confirmation.</p>', 8, 6) +
    block('<div class="rule" style="border-top:1px solid ' + LINE + ';font-size:0;line-height:0;">&nbsp;</div>' +
      '<p class="mid" style="margin:16px 0 0;font-size:13px;line-height:1.55;color:#707070;">Sent by the contact popup on ' + SITE.replace('https://', '') + '.</p>', 14, 28);
  const text = 'New message from ' + name + '\n\n' + message + '\n\nName: ' + name + '\nEmail: ' + email + '\nPage: ' + SITE + from + '\nTime: ' + when + ' IST\n\nReply to this email. It goes straight to them. They already got a confirmation.\n';
  return { subject: 'New message from ' + name, html: shell('New message from ' + name, name + ' wrote from ' + from + ': ' + oneLine(message).slice(0, 90), header, rows), text };
}

async function send(key, mail) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify(Object.assign({ from: FROM }, mail))
  });
  if (!res.ok) console.error('Resend refused an email:', res.status, await res.text().catch(() => ''));
  return res.ok;
}

exports.handler = async function (event) {
  if (event.httpMethod !== 'POST') return reply(405, { error: 'Method not allowed.' });

  const origin = (event.headers && (event.headers.origin || event.headers.Origin)) || '';
  if (!allowedOrigin(origin)) return reply(403, { error: 'Not allowed from here.' });

  let body;
  try { body = JSON.parse(event.body || '{}'); } catch (e) { return reply(400, { error: 'The request was not valid.' }); }

  // Bots: a filled hidden field, or a form submitted faster than a person can write. Answer as if it worked, send nothing.
  const opened = Number(body.t);
  if (body.website || !opened || Date.now() - opened < MIN_FORM_MS) return reply(200, { ok: true, confirmed: true });

  const name = oneLine(body.name).slice(0, 100);
  const email = oneLine(body.email).toLowerCase().slice(0, 200);
  const message = String(body.message || '').replace(/\r\n/g, '\n').trim().slice(0, 3000);
  const from = oneLine(body.page || '/').slice(0, 120);

  if (name.length < 2) return reply(400, { error: 'Add your name.', field: 'name' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return reply(400, { error: 'That email address does not look right.', field: 'email' });
  if (message.length < 10) return reply(400, { error: 'Add a few words about what you are making.', field: 'message' });

  const key = process.env.RESEND_API_KEY;
  if (!key) { console.error('RESEND_API_KEY is not set.'); return reply(500, { error: 'The form is not set up yet.' }); }

  const when = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });

  try {
    const toMe = await send(key, Object.assign({ to: [OWNER], reply_to: email }, ownerEmail(name, email, message, from, when)));
    if (!toMe) return reply(502, { error: 'The message did not go through.' });
    const toThem = await send(key, Object.assign({ to: [email], reply_to: OWNER }, visitorEmail(name, email, message, when)));
    return reply(200, { ok: true, confirmed: toThem });
  } catch (err) {
    console.error('send-email failed:', err);
    return reply(500, { error: 'The message did not go through.' });
  }
};
