// A small made-up marketing site for Harbor (brand-kit's worked example), served
// two ways so the seo plugin has something real to audit:
//   node server.mjs before 4301   a client-rendered SPA with the usual mistakes
//   node server.mjs after  4302   the same site prerendered and fixed
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const MODE = process.argv[2] || 'before'
const PORT = Number(process.argv[3] || (MODE === 'before' ? 4301 : 4302))
const O = `http://localhost:${PORT}`
const DIR = dirname(fileURLToPath(import.meta.url))
const file = (f) => readFileSync(join(DIR, f))

const PAGES = {
  '/': {
    title: 'Harbor: a calm read-it-later app for links, notes and files',
    desc: 'Save articles, notes and PDFs in one searchable place, read them later without the clutter, and find anything again in seconds. Free for up to 500 saves.',
    h1: 'Everything you saved, safe in one place.',
    body: 'Harbor keeps the links, notes and files you save in one quiet, searchable library. Save from any browser or your phone’s share sheet, read without ads or pop-ups, and search the full text of everything you kept. Highlights and notes stay with the page, and the page stays even if the site goes away.',
    lastmod: '2026-11-02',
    schema: { '@type': 'SoftwareApplication', name: 'Harbor', applicationCategory: 'ProductivityApplication', operatingSystem: 'Web, iOS, Android', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } },
  },
  '/features': {
    title: 'Features: save, read, highlight and search | Harbor',
    desc: 'Save from any browser or share sheet, read in a clean view, highlight and annotate, and search the full text of every article and PDF you kept.',
    h1: 'What Harbor does',
    body: 'One-tap saving from Chrome, Safari, Firefox and the share sheet on iOS and Android. A reader view that strips ads and pop-ups and remembers where you stopped. Highlights and notes in the margin. Full-text search across articles, PDFs and notes, and permanent copies of every page you saved.',
    lastmod: '2026-10-21',
  },
  '/pricing': {
    title: 'Pricing: free for 500 saves, $4 a month for unlimited | Harbor',
    desc: 'Harbor is free for up to 500 saves. Harbor Plus is $4 a month or $36 a year for unlimited saves, permanent copies and full-text search of PDFs.',
    h1: 'Pricing',
    body: 'Free: up to 500 saves, the reader view, highlights and search of titles. Plus, $4 a month or $36 a year: unlimited saves, permanent copies, full-text search of articles and PDFs, and export to Markdown.',
    lastmod: '2026-09-30',
  },
  '/blog': {
    title: 'Blog: reading, saving and keeping what matters | Harbor',
    desc: 'Notes from the Harbor team on reading more of what you save, building a personal library, and the features we ship.',
    h1: 'The Harbor blog',
    body: 'Notes on reading more of what you save, and on what we are building.',
    lastmod: '2026-11-10',
    links: [['/blog/read-it-later-without-the-guilt', 'Read it later, without the guilt']],
  },
  '/blog/read-it-later-without-the-guilt': {
    title: 'Read it later, without the guilt | Harbor',
    desc: 'A read-it-later list grows faster than anyone reads it. Three habits that turn a pile of saved links into a library you actually use.',
    h1: 'Read it later, without the guilt',
    body: 'Most saved links are never opened again, and that is fine. A library is not a to-do list. Three habits help: save with a reason, so search can find it later; read in one weekly sitting instead of all week; and archive without reading when the moment has passed. The pile shrinks, and what stays is what you meant to keep.',
    lastmod: '2026-11-10',
    schema: { '@type': 'BlogPosting', headline: 'Read it later, without the guilt', datePublished: '2026-11-10', author: { '@type': 'Organization', name: 'Harbor' } },
  },
  '/about': {
    title: 'About Harbor | Harbor',
    desc: 'Harbor is a small, independent team making a calm place to keep what you read. No ads, no tracking, and your library exports any time.',
    h1: 'About Harbor',
    body: 'We started Harbor because our own read-it-later lists had turned into guilt. Harbor is small and independent, funded by subscriptions instead of ads, and your library exports to Markdown any time you want to leave.',
    lastmod: '2026-08-14',
  },
}
const FOOT = 'Harbor is a read-it-later app for people who save more than they read. Save articles, newsletters, recipes, PDFs and notes from any browser, from the share sheet on iOS and Android, or by forwarding an email. Harbor keeps a permanent copy of each page, so a link that breaks or a site that disappears never takes your library with it. Read in a clean view without ads, pop-ups or autoplay, at the size and in the light or dark theme you like, online or offline. Highlight a passage, add a note in the margin, tag what you saved, and search the full text of everything later. Your library is private by default and exports to Markdown, HTML or CSV whenever you ask. Harbor works in Chrome, Safari, Firefox and Edge, and on iPhone, iPad and Android.'
const NAV = [['/', 'Home'], ['/features', 'Features'], ['/pricing', 'Pricing'], ['/blog', 'Blog'], ['/about', 'About']]

// ── Before: one shell for every URL; JavaScript fills it in ──────────────────
const SHELL = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Harbor</title>
<link rel="canonical" href="${O}/">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta property="og:title" content="Harbor">
<meta property="og:image" content="${O}/logo.svg">
</head>
<body><div id="root"></div><script src="/app.js"></script></body>
</html>`

const APP = `const PAGES = ${JSON.stringify(PAGES)};
const NAV = ${JSON.stringify(NAV)};
const FOOT = ${JSON.stringify(FOOT)};
const p = PAGES[location.pathname] || PAGES['/'];
document.title = p.title;
const nav = NAV.map(([h, l]) => '<span data-href="' + h + '" class="link">' + l + '</span>').join(' ');
document.getElementById('root').innerHTML = '<header><img src="/logo.svg" alt="Harbor"><nav>' + nav + '</nav></header><main><h1>' + p.h1 + '</h1><p>' + p.body + '</p>' + (p.links || []).map(([h, l]) => '<p><span data-href="' + h + '" class="link">' + l + '</span></p>').join('') + '</main><footer><p>' + FOOT + '</p></footer>';
document.querySelectorAll('.link').forEach((el) => el.addEventListener('click', () => { location.href = el.dataset.href }));`

const ROBOTS_BEFORE = `User-agent: *
Disallow: /app

Sitemap: ${O}/sitemap.xml
`
const SITEMAP_BEFORE = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...Object.keys(PAGES), '/app'].map((p) => `<url><loc>${O}${p}</loc><lastmod>2026-11-18</lastmod></url>`).join('\n')}
</urlset>`

// ── After: one prerendered file per route ───────────────────────────────────
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
function page(path) {
  const p = PAGES[path]
  const url = `${O}${path}`
  const ld = { '@context': 'https://schema.org', ...(p.schema || { '@type': 'WebPage', name: p.title }), url }
  const org = { '@context': 'https://schema.org', '@type': 'Organization', name: 'Harbor', url: `${O}/`, logo: `${O}/apple-touch-icon.png` }
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.desc)}">
<link rel="canonical" href="${url}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<meta name="theme-color" content="#12324a">
<meta property="og:type" content="${path.startsWith('/blog/') ? 'article' : 'website'}">
<meta property="og:site_name" content="Harbor">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${O}/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="The Harbor logo, an arch with an orange beacon, on deep blue">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<script type="application/ld+json">${JSON.stringify(org)}</script>
</head>
<body>
<header><a href="/"><img src="/logo.svg" alt="Harbor" width="174" height="52"></a>
<nav>${NAV.map(([h, l]) => `<a href="${h}">${l}</a>`).join(' ')}</nav></header>
<main><h1>${esc(p.h1)}</h1><p>${esc(p.body)}</p>
${(p.links || []).map(([h, l]) => `<p><a href="${h}">${esc(l)}</a></p>`).join('\n')}
</main>
<footer><p>${esc(FOOT)}</p></footer>
</body>
</html>`
}
const ROBOTS_AFTER = `User-agent: *
Disallow: /app

Sitemap: ${O}/sitemap.xml
`
const SITEMAP_AFTER = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${Object.entries(PAGES).map(([p, v]) => `<url><loc>${O}${p}</loc><lastmod>${v.lastmod}</lastmod></url>`).join('\n')}
</urlset>`
const MANIFEST = JSON.stringify({ name: 'Harbor', short_name: 'Harbor', icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }], theme_color: '#12324a', background_color: '#f6f1e7', display: 'standalone' })
const NOT_FOUND = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Not found | Harbor</title><meta name="robots" content="noindex"></head><body><h1>Nothing saved here</h1><p><a href="/">Back to Harbor</a></p></body></html>`

createServer((req, res) => {
  const path = new URL(req.url, O).pathname
  const send = (code, type, body, headers = {}) => {
    res.writeHead(code, { 'content-type': type, ...headers })
    res.end(body)
  }
  const statics = { '/favicon.svg': 'image/svg+xml', '/logo.svg': 'image/svg+xml', '/og.png': 'image/png', '/apple-touch-icon.png': 'image/png', '/icon-192.png': 'image/png', '/icon-512.png': 'image/png' }
  if (statics[path]) return send(200, statics[path], file(path.slice(1)))
  if (path === '/app') return send(302, 'text/plain', '', { location: '/login' })
  if (MODE === 'before') {
    if (path === '/robots.txt') return send(200, 'text/plain', ROBOTS_BEFORE)
    if (path === '/sitemap.xml') return send(200, 'application/xml', SITEMAP_BEFORE)
    if (path === '/app.js') return send(200, 'text/javascript', APP)
    return send(200, 'text/html; charset=utf-8', SHELL) // the SPA fallback: every URL is a 200
  }
  if (path === '/robots.txt') return send(200, 'text/plain', ROBOTS_AFTER)
  if (path === '/sitemap.xml') return send(200, 'application/xml', SITEMAP_AFTER)
  if (path === '/site.webmanifest') return send(200, 'application/manifest+json', MANIFEST)
  if (PAGES[path]) return send(200, 'text/html; charset=utf-8', page(path))
  return send(404, 'text/html; charset=utf-8', NOT_FOUND)
}).listen(PORT, () => console.log(`${MODE} on ${O}`))
