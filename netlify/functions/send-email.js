// Backend of the contact popup.
// One POST from the site: emails Govarthanan the message (reply-to is the visitor), then emails the visitor a confirmation.
// Needs the environment variable RESEND_API_KEY in Netlify. The sender domain must be verified in Resend.

const SITE = 'https://govarthanan.salkomdesignstudio.com';
const OWNER = 'govarthanan@salkomdesignstudio.com';
const FROM = 'Govarthanan Selvaganessane <govarthanan@salkomdesignstudio.com>';
const CALENDLY = 'https://calendly.com/salkomdesignstudio';

const ORIGINS = [SITE, /^https:\/\/([a-z0-9-]+--)?govarthanan-ui-ux-designer\.netlify\.app$/, /^http:\/\/localhost(:\d+)?$/];
const MIN_FORM_MS = 2500;                                   // a person cannot fill the form faster than this

const reply = (status, body) => ({ statusCode: status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, body: JSON.stringify(body) });
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const oneLine = s => String(s || '').replace(/\s+/g, ' ').trim();

const allowedOrigin = origin => ORIGINS.some(o => (o instanceof RegExp ? o.test(origin) : o === origin));

function page(inner) {
  return '<!doctype html><html><body style="margin:0;padding:0;background:#f3f3f3;">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f3f3;padding:24px 12px;"><tr><td align="center">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;">' +
    '<tr><td style="padding:32px 32px 28px;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Helvetica,Arial,sans-serif;font-size:16px;line-height:1.6;color:#111111;">' +
    inner + '</td></tr></table></td></tr></table></body></html>';
}

// The confirmation the visitor receives. It is the end of the contact flow, so it answers three questions fast:
// did it work (headline), what exactly did you get (copy of their message), and what happens now (three steps and one action).
function visitorEmail(name, email, message, when) {
  const first = oneLine(name).split(' ')[0];
  const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
  const INK = '#111111', MID = '#666666', LINE = '#e8e8e8';

  const label = t => '<p class="mid" style="margin:0 0 10px;font-size:12px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:' + MID + ';">' + t + '</p>';
  const field = (k, v) => '<tr><td class="mid" width="64" valign="top" style="padding:3px 12px 3px 0;font-size:14px;color:' + MID + ';">' + k + '</td><td class="ink" valign="top" style="padding:3px 0;font-size:14px;color:' + INK + ';word-break:break-word;">' + v + '</td></tr>';
  const step = (mark, title, line) =>
    '<tr><td width="40" valign="top" style="padding:0 0 18px;"><div class="dot" style="width:28px;height:28px;line-height:28px;border-radius:14px;background:' + INK + ';color:#ffffff;text-align:center;font-size:13px;font-weight:600;">' + mark + '</div></td>' +
    '<td valign="top" style="padding:2px 0 18px;"><p class="ink" style="margin:0;font-size:16px;font-weight:600;line-height:1.3;color:' + INK + ';">' + title + '</p><p class="mid" style="margin:2px 0 0;font-size:15px;line-height:1.45;color:' + MID + ';">' + line + '</p></td></tr>';

  const html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>Got your message</title>' +
    '<style>@media (prefers-color-scheme: dark){.bg{background:#000000 !important}.card{background:#161616 !important}.ink{color:#f4f1ea !important}.mid{color:#a9a69d !important}.box{background:#202020 !important;border-color:#333333 !important}.rule{border-color:#333333 !important}.dot,.cta{background:#f4f1ea !important;color:#111111 !important}}' +
    '@media (max-width:480px){.pad{padding-left:20px !important;padding-right:20px !important}.h1{font-size:28px !important}}</style></head>' +
    '<body class="bg" style="margin:0;padding:0;background:#f3f3f3;">' +
    '<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;mso-hide:all;">I reply within a day. Below is a copy of what you sent, and what happens next.</div>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="bg" bgcolor="#f3f3f3" style="background:#f3f3f3;"><tr><td align="center" style="padding:24px 12px;">' +
    '<table role="presentation" width="560" cellpadding="0" cellspacing="0" class="card" bgcolor="#ffffff" style="width:100%;max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;font-family:' + FONT + ';">' +

    // header: black, like the popup on the site
    '<tr><td class="pad" bgcolor="#0b0b0b" style="background:#0b0b0b;padding:28px 32px 30px;font-family:' + FONT + ';">' +
      '<p style="margin:0 0 24px;font-size:13px;letter-spacing:0.02em;color:#a9a69d;">Govarthanan Selvaganessane &nbsp;·&nbsp; Product Designer</p>' +
      '<p style="margin:0 0 16px;"><span style="display:inline-block;padding:5px 13px;border:1px solid #4a4944;border-radius:999px;font-size:13px;color:#d8d5cc;">&#10003;&nbsp; Message received</span></p>' +
      '<h1 class="h1" style="margin:0 0 10px;font-size:34px;line-height:1.1;font-weight:600;letter-spacing:-0.02em;color:#f4f1ea;">Got it, ' + esc(first) + '.</h1>' +
      '<p style="margin:0;font-size:17px;line-height:1.5;color:#a9a69d;">Your message is in. I reply within a day.</p>' +
    '</td></tr>' +

    // a copy of what they sent
    '<tr><td class="pad" style="padding:30px 32px 6px;font-family:' + FONT + ';">' + label('What you sent') +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="box" style="background:#fafafa;border:1px solid ' + LINE + ';border-radius:12px;"><tr><td style="padding:16px 18px;">' +
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">' + field('Name', esc(name)) + field('Email', esc(email)) + field('Sent', esc(when) + ' IST') + '</table>' +
        '<div class="rule" style="margin:12px 0;border-top:1px solid ' + LINE + ';font-size:0;line-height:0;">&nbsp;</div>' +
        '<p class="ink" style="margin:0;font-size:15px;line-height:1.6;color:#333333;white-space:pre-wrap;word-break:break-word;">' + esc(message) + '</p>' +
      '</td></tr></table></td></tr>' +

    // what happens next
    '<tr><td class="pad" style="padding:26px 32px 4px;font-family:' + FONT + ';">' + label('What happens next') +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">' +
        step('&#10003;', 'Message received', 'Done. The copy is above.') +
        step('2', 'I reply to you', 'Within a day, straight to this address.') +
        step('3', 'We talk, if it fits', 'A short call, or by email. Whichever suits you.') +
      '</table></td></tr>' +

    // the one action
    '<tr><td class="pad" style="padding:6px 32px 8px;font-family:' + FONT + ';">' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" class="cta" bgcolor="#111111" style="background:#111111;border-radius:999px;">' +
        '<a href="' + CALENDLY + '" class="cta" style="display:block;padding:16px 24px;font-size:16px;font-weight:600;line-height:1.2;color:#ffffff;text-decoration:none;border-radius:999px;">Rather talk now? Book a call &rarr;</a>' +
      '</td></tr></table>' +
      '<p class="mid" style="margin:12px 0 0;text-align:center;font-size:14px;line-height:1.5;color:' + MID + ';">Pick a time that suits you. Or just reply to this email.</p>' +
    '</td></tr>' +

    // sign-off and the honest small print
    '<tr><td class="pad" style="padding:26px 32px 30px;font-family:' + FONT + ';">' +
      '<div class="rule" style="border-top:1px solid ' + LINE + ';font-size:0;line-height:0;">&nbsp;</div>' +
      '<p class="ink" style="margin:20px 0 0;font-size:16px;line-height:1.4;color:' + INK + ';">Govarthanan Selvaganessane<br><span class="mid" style="color:' + MID + ';">Product Designer, Chennai</span></p>' +
      '<p style="margin:12px 0 0;font-size:14px;"><a class="mid" href="' + SITE + '/work/" style="color:' + MID + ';">See my work</a> &nbsp;·&nbsp; <a class="mid" href="' + SITE + '/Govarthanan-Selvaganessane-Resume.pdf" style="color:' + MID + ';">Resume (PDF)</a></p>' +
      '<p class="mid" style="margin:18px 0 0;font-size:12px;line-height:1.55;color:#707070;">You are getting this because you sent a message on ' + SITE.replace('https://', '') + '. This confirmation is automatic; the reply will be from me. Not you? Ignore it. Nothing else will be sent.</p>' +
    '</td></tr>' +

    '</table></td></tr></table></body></html>';

  const text = 'Got it, ' + first + '. Your message is in. I reply within a day.\n\n' +
    'WHAT YOU SENT\nName: ' + name + '\nEmail: ' + email + '\nSent: ' + when + ' IST\n\n' + message + '\n\n' +
    'WHAT HAPPENS NEXT\n1. Message received. Done. The copy is above.\n2. I reply to you. Within a day, straight to this address.\n3. We talk, if it fits. A short call, or by email. Whichever suits you.\n\n' +
    'Rather talk now? Book a call: ' + CALENDLY + '\nOr just reply to this email.\n\n' +
    'Govarthanan Selvaganessane\nProduct Designer, Chennai\nSee my work: ' + SITE + '/work/\nResume (PDF): ' + SITE + '/Govarthanan-Selvaganessane-Resume.pdf\n\n' +
    'You are getting this because you sent a message on ' + SITE.replace('https://', '') + '. This confirmation is automatic; the reply will be from me. Not you? Ignore it. Nothing else will be sent.\n';
  return { subject: 'Got your message, ' + first, html, text };
}

function ownerEmail(name, email, message, from, when) {
  const row = (label, value) => '<tr><td style="padding:6px 16px 6px 0;color:#666666;font-size:13px;vertical-align:top;white-space:nowrap;">' + label + '</td><td style="padding:6px 0;">' + value + '</td></tr>';
  const html = page(
    '<p style="margin:0 0 16px;font-size:13px;color:#666666;">New message from the portfolio. Reply to this email to answer them.</p>' +
    '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 20px;">' +
    row('Name', esc(name)) + row('Email', '<a href="mailto:' + esc(email) + '" style="color:#111111;">' + esc(email) + '</a>') + row('From page', esc(from)) + row('Time (IST)', esc(when)) + '</table>' +
    '<p style="margin:0 0 6px;font-size:13px;color:#666666;">Details</p>' +
    '<blockquote style="margin:0;padding:12px 16px;border-left:3px solid #e2e2e2;background:#fafafa;white-space:pre-wrap;word-break:break-word;">' + esc(message) + '</blockquote>');
  const text = 'New message from the portfolio. Reply to this email to answer them.\n\nName: ' + name + '\nEmail: ' + email + '\nFrom page: ' + from + '\nTime (IST): ' + when + '\n\nDetails:\n' + message + '\n';
  return { subject: 'New message from ' + name, html, text };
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
