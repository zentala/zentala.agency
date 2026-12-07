/** Builds the self-contained reader page: inline CSS, no scripts, no external requests. */

const escapeHtml = (s) =>
  String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

const anchor = (label, slug) => `${label}-${slug}`.replace(/[^\w-]+/g, '-')
const badge = (a) => (a.draft ? ' <span class="b">szkic</span>' : '')

const STYLE = `:root{--bg:#fdfcf9;--fg:#1d1d1b;--mute:#6b6b66;--line:#e4e2dc;--acc:#8a4b12}
@media (prefers-color-scheme:dark){:root{--bg:#121212;--fg:#e8e6e1;--mute:#9a978f;--line:#2a2a28;--acc:#e0a060}}
body{background:var(--bg);color:var(--fg);font:18px/1.65 Georgia,serif;margin:0 auto;max-width:42rem;padding:16px;overflow-wrap:anywhere}
a{color:var(--acc)}h1{font-size:1.6rem;line-height:1.25}h2{font-size:1.3rem}h3{font-size:1.1rem}
article{border-top:2px solid var(--line);margin-top:3rem;padding-top:1rem}
.meta,small{color:var(--mute);font:14px/1.4 system-ui,sans-serif}
.b{background:var(--acc);color:var(--bg);border-radius:4px;padding:0 6px;font:12px system-ui,sans-serif}
pre{white-space:pre-wrap;background:var(--line);padding:12px;font-size:14px}code{font-size:.9em}
table{border-collapse:collapse;display:block;overflow-x:auto;font-size:15px}td,th{border:1px solid var(--line);padding:4px 8px}
blockquote{border-left:3px solid var(--acc);margin-left:0;padding-left:1rem;color:var(--mute)}li{margin:.3rem 0}`

function tableOfContents(groups) {
  return groups
    .map((g) => {
      const items = g.articles
        .map((a) => `<li><a href="#${anchor(g.label, a.slug)}">${escapeHtml(a.title)}</a>${badge(a)} <small>${escapeHtml(a.date)}</small></li>`)
        .join('')
      return `<h2>${escapeHtml(g.label)} (${g.articles.length})</h2><ol>${items}</ol>`
    })
    .join('')
}

function articleBlock(label, a) {
  const series = a.series ? ` · ${escapeHtml(a.series)}${a.part ? ` #${escapeHtml(a.part)}` : ''}` : ''
  // Images are dropped: they would need the network or bloat the file.
  const body = a.html.replace(/<img[^>]*>/g, '')
  return `<article id="${anchor(label, a.slug)}"><p class="meta">${escapeHtml(label)} · ${escapeHtml(a.date)}${series}${badge(a)}</p><h1>${escapeHtml(a.title)}</h1>${body}<p><a href="#top">↑ spis treści</a></p></article>`
}

/** @param {{title: string, builtAt: string, groups: {label: string, articles: object[]}[]}} input */
export function renderPage({ title, builtAt, groups }) {
  const articles = groups.flatMap((g) => g.articles.map((a) => articleBlock(g.label, a))).join('')
  return `<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title><style>${STYLE}</style></head><body><header id="top"><h1>${escapeHtml(title)}</h1><p class="meta">Zbudowano ${escapeHtml(builtAt)}. Szkice mają etykietę „szkic”. Plik działa bez internetu.</p></header>${tableOfContents(groups)}${articles}</body></html>`
}
