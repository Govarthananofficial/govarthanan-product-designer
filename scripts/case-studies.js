// Case studies: reads content/case-studies/*.md (the only copy of each text) and builds
//   /case-studies/                  the index
//   /case-studies/<slug>/           one page per case study
// The wording is never changed here. This file only turns Markdown into HTML and lays the page out.
// It is called by the site generator, which passes in the page shell (head, header, footer, contact).
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const DIR = path.join(ROOT, 'content', 'case-studies');
const PLACEHOLDER = /\[add [^\]]*\]/g;   // [add real number here: ...] and [add real detail here: ...]

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// inline: code, links, bold, italic, and the visible placeholder mark
function inline(raw) {
  const codes = [];
  let s = esc(raw).replace(/`([^`]+)`/g, (m, c) => { codes.push(c); return '\u0000' + (codes.length - 1) + '\u0000'; });
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => '<a href="' + u + '">' + t + '</a>');
  s = s.replace(PLACEHOLDER, m => '<mark class="ph" data-placeholder>' + m + '</mark>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\s][^*]*)\*(?!\*)/g, '$1<em>$2</em>');
  return s.replace(/\u0000(\d+)\u0000/g, (m, i) => '<code>' + codes[+i] + '</code>');
}

// block level: headings, paragraphs, bullet and numbered lists, rules
function blocks(md) {
  const lines = md.replace(/\r/g, '').split('\n'); const out = [];
  let para = [], list = null;
  const flushPara = () => { if (para.length) { out.push('<p>' + inline(para.join(' ')) + '</p>'); para = []; } };
  const flushList = () => { if (list) { out.push('<' + list.t + '>' + list.items.map(i => '<li>' + inline(i) + '</li>').join('') + '</' + list.t + '>'); list = null; } };
  for (const line of lines) {
    let m;
    if (!line.trim()) { flushPara(); flushList(); continue; }
    if ((m = line.match(/^(#{2,4})\s+(.*)$/))) { flushPara(); flushList(); const n = m[1].length; out.push({ h: n, text: m[2] }); continue; }
    if (/^---+\s*$/.test(line)) { flushPara(); flushList(); out.push('<hr>'); continue; }
    if ((m = line.match(/^[-*]\s+(.*)$/)) || (m = line.match(/^\d+\.\s+(.*)$/))) {
      flushPara(); const t = /^\d/.test(line) ? 'ol' : 'ul';
      if (list && list.t !== t) flushList(); if (!list) list = { t, items: [] }; list.items.push(m[1]); continue;
    }
    if (list && /^\s+\S/.test(line)) { list.items[list.items.length - 1] += ' ' + line.trim(); continue; }   // wrapped list item
    flushList(); para.push(line.trim());
  }
  flushPara(); flushList();
  return out;
}

function load() {
  const meta = JSON.parse(fs.readFileSync(path.join(DIR, 'index.json'), 'utf8'));
  return meta.map(m => {
    const md = fs.readFileSync(path.join(DIR, m.file), 'utf8').replace(/\r/g, '');
    const lines = md.split('\n');
    const h1 = lines.findIndex(l => /^#\s+/.test(l)); if (h1 < 0) throw new Error(m.file + ': no title (# ...)');
    const title = lines[h1].replace(/^#\s+/, '').trim();
    let i = h1 + 1; while (i < lines.length && !lines[i].trim()) i++;
    const dm = lines[i].match(/^\*(.+)\*$/); if (!dm) throw new Error(m.file + ': the line under the title must be the one-line description in *italics*');
    const description = dm[1].trim();
    const body = lines.slice(i + 1).join('\n');
    const placeholders = body.match(PLACEHOLDER) || [];
    const sections = []; const parts = blocks(body); let sid = 0;
    const html = parts.map(b => { if (typeof b === 'string') return b; if (b.h === 2) { sid++; return '<h2 id="s' + sid + '">' + inline(b.text) + '</h2>'; } return '<h' + b.h + '>' + inline(b.text) + '</h' + b.h + '>'; }).join('\n          ');
    return Object.assign({}, m, { title, description, html, placeholders });
  });
}

// the one note about AI: shown once, on the index page
const AI_NOTE = {
  h: 'How I work with AI',
  p: ['I design every screen and build the interface. For the logic behind it (sign-in, databases, payments, build scripts) I write the spec, name the stack and direct the AI, and I can explain every decision in these case studies.',
      'Where AI wrote the code, the case study says so. I don’t claim code I didn’t write.']
};

function build(ctx) {
  const { write, head, header, footer, contact, SITE, TODAY, workName } = ctx;
  const all = load();
  const dateTxt = new Date(TODAY).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const warn = [];
  all.forEach((c, i) => {
    const prev = all[i - 1], next = all[i + 1], url = '/case-studies/' + c.slug + '/';
    const nav = (a, dir) => a ? '<li><a class="cs-pn cs-pn--' + dir + '" href="/case-studies/' + a.slug + '/" rel="' + dir + '"><span>' + (dir === 'prev' ? 'Previous case study' : 'Next case study') + '</span><strong>' + esc(a.title) + '</strong></a></li>' : '';
    write('case-studies/' + c.slug + '/index.html',
      head({ path: url, title: esc(c.title) + ' | Govarthanan Selvaganessane', desc: esc(c.description) }) + header('work') + '  <main id="main">\n' +
`    <article class="cstudy">
      <header class="cstudy-col cstudy-h">
        <p class="crumbs"><a href="/work/">Work</a> / <a href="/case-studies/">Case studies</a> / ${esc(c.project)}</p>
        <p class="kind-l">Case study · ${esc(c.project)}</p>
        <h1 class="cstudy-t">${esc(c.title)}</h1>
        <p class="cstudy-d">${esc(c.description)}</p>
        <p class="byline">By Govarthanan Selvaganessane, Product Designer · Updated <time datetime="${TODAY}">${dateTxt}</time></p>
      </header>
      <div class="cstudy-col cstudy-body">
          ${c.html}
      </div>
      <footer class="cstudy-col cstudy-end">
        <p class="cstudy-about">About this project: <a class="link" href="/work/${c.work}/">${esc(workName(c.work))} on the Work page</a></p>
        <nav aria-label="More case studies"><ul class="cs-pnav" role="list">${nav(prev, 'prev')}${nav(next, 'next')}</ul></nav>
        <p class="cstudy-back"><a class="btn btn-ghost" href="/work/">Back to all work</a><a class="btn btn-ghost" href="/case-studies/">All case studies</a></p>
      </footer>
    </article>

${contact}` + footer);
    if (c.placeholders.length) warn.push({ url, n: c.placeholders.length, items: c.placeholders });
  });

  write('case-studies/index.html',
    head({ path: '/case-studies/', title: 'Case studies | Govarthanan Selvaganessane, Product Designer', desc: 'Six case studies by Govarthanan Selvaganessane, Product Designer in Chennai: UNBOND, UNBOND Admin, SDS Motion Forge, FrameStack PDF, Neethi Law Firm and UXORA.' }) + header('work') + `  <main id="main">
    <section class="page-h wrap">
      <p class="crumbs"><a href="/work/">Work</a> / Case studies</p>
      <h1 class="page-t">Case studies</h1>
      <p class="lead">Six projects, told as stories: what went wrong, what I changed, and what shipped.</p>
    </section>
    <section class="wrap" aria-label="All case studies">
      <ol class="cs-list" role="list">
${all.map(c => `        <li class="cs-card"><p class="kind-l">${esc(c.project)}</p><h2 class="cs-card-t"><a href="/case-studies/${c.slug}/">${esc(c.title)}</a></h2><p class="cs-card-d">${esc(c.description)}</p><p class="cs-card-m"><a class="link" href="/case-studies/${c.slug}/">${ctx.ri('arrow-right-line')}Read the case study<span class="sr">: ${esc(c.title)}</span></a></p></li>`).join('\n')}
      </ol>
    </section>
    <section class="wrap cs-ai" aria-labelledby="ai-t">
      <h2 id="ai-t" class="cs-ai-t">${AI_NOTE.h}</h2>
${AI_NOTE.p.map(t => '      <p>' + t + '</p>').join('\n')}
    </section>

${contact}` + footer);

  if (warn.length) {
    console.warn('\nWARNING: case studies that still contain a placeholder (' + warn.reduce((a, w) => a + w.n, 0) + ' in total). Fill these in content/case-studies/<slug>.md before publishing to main:');
    warn.forEach(w => { console.warn('  ' + w.url + ' (' + w.n + ')'); w.items.forEach(t => console.warn('      ' + t)); });
    console.warn('');
  }
  return all;
}

// structured data for a case-study page and for the index
function graph(pth, g) {
  const { SITE, TODAY, personRef, websiteNode, crumbsNode, wrap, all, workName } = g;
  const url = SITE + pth;
  if (pth === '/case-studies/') return wrap([personRef(), websiteNode(), { '@type': 'CollectionPage', '@id': url + '#collection', url, name: 'Case studies by Govarthanan Selvaganessane', isPartOf: { '@id': g.SITE_ID }, inLanguage: 'en-IN', mainEntity: { '@type': 'ItemList', itemListElement: all.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.title, url: SITE + '/case-studies/' + c.slug + '/' })) } }, crumbsNode([['Home', '/'], ['Work', '/work/'], ['Case studies', '/case-studies/']])]);
  const c = all.find(x => pth === '/case-studies/' + x.slug + '/'); if (!c) return '';
  return wrap([personRef(), websiteNode(), { '@type': 'Article', '@id': url + '#article', headline: c.title, description: c.description, url, author: { '@id': g.PERSON_ID }, isPartOf: { '@id': g.SITE_ID }, about: { '@id': SITE + '/work/' + c.work + '/#project' }, inLanguage: 'en-IN', dateModified: TODAY, mainEntityOfPage: url }, crumbsNode([['Home', '/'], ['Work', '/work/'], ['Case studies', '/case-studies/'], [c.project, '/case-studies/' + c.slug + '/']])]);
}

module.exports = { load, build, graph };
