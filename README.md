# Govarthanan Selvaganessane, Product Designer

Portfolio of a Product Designer in Chennai: 2 years 7 months, 20+ live products across fintech, retail and healthcare. Product design, UI and live pages, from Figma to HTML, CSS and JavaScript.

Static site (HTML, CSS and one small JavaScript file), deployed on Netlify at https://govarthanan.salkomdesignstudio.com. No build step. Pages: Home, About, Work and six project pages under `/work/`.

## Case studies

Six case studies live at `/case-studies/` (an index plus one page each). The only copy of each text is `content/case-studies/<slug>.md`; the order and project links are in `content/case-studies/index.json`. `scripts/case-studies.js` turns the Markdown into pages (it is called by the site generator) and prints a warning listing every page that still contains an unfinished `[add real ... here: ...]` placeholder. Placeholders are highlighted on `localhost`, on `*.netlify.app` preview addresses and with `?dev` in the address.
