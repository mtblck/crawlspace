// What Crawlspace's home page draws in its crawl map (HarborMap.jsx).
// Harbor, Logowright's made-up read-it-later app, from its two real reports
// (harbor-seo-before.md and harbor-seo-after.md): 7 pages and 83 findings of 18
// kinds before, 55/100; 6 pages and none after, 100/100.
const EVERY_PAGE = [
  'P2 description.missing',
  'P2 html.lang',
  'P2 render.content-js-only',
  'P2 social.description',
  'P2 social.image-svg',
  'P3 img.dimensions',
  'P3 social.image-alt',
  'P3 social.twitter-card',
  'P3 title.changes',
  'P3 title.short',
]
/** Where each page sits on the map, and what the first run found there besides EVERY_PAGE. */
export const HARBOR = {
  home: {
    x: 400,
    y: 90,
    path: '/',
    label: '/',
    depth: 0,
    rendered: 202,
    extra: [
      'P2 crawl.no-links',
      'P2 title.duplicate',
      'P2 soft-404',
      'P3 icons.apple-touch',
      'P3 icons.theme-color',
      'P3 sitemap.lastmod-uniform',
    ],
  },
  features: {
    x: 150,
    y: 240,
    path: '/features',
    label: '/features',
    depth: 1,
    rendered: 192,
    extra: ['P3 canonical.other'],
  },
  pricing: {
    x: 290,
    y: 270,
    path: '/pricing',
    label: '/pricing',
    depth: 1,
    rendered: 177,
    extra: ['P3 canonical.other'],
  },
  blog: {
    x: 510,
    y: 270,
    path: '/blog',
    label: '/blog',
    depth: 1,
    rendered: 164,
    extra: ['P3 canonical.other'],
  },
  about: {
    x: 650,
    y: 240,
    path: '/about',
    label: '/about',
    depth: 1,
    rendered: 178,
    extra: ['P3 canonical.other'],
  },
  post: {
    x: 510,
    y: 400,
    path: '/blog/read-it-later-without-the-guilt',
    label: '/blog/…guilt',
    depth: 2,
    rendered: 208,
    extra: ['P3 canonical.other'],
  },
  app: {
    x: 690,
    y: 400,
    path: '/app → 302 /login',
    label: '/app',
    depth: 'sitemap only',
    rendered: 202,
    extra: ['P2 sitemap.redirect', 'P3 canonical.other'],
  },
}
/** The links a crawl follows, drawn as lines. */
export const EDGES = [
  ['home', 'features'],
  ['home', 'pricing'],
  ['home', 'blog'],
  ['home', 'about'],
  ['blog', 'post'],
]
/** The way the dot walks them. */
export const CRAWL_PATH = 'M400 90 L150 240 L400 90 L290 270 L400 90 L510 270 L510 400 L510 270 L400 90 L650 240 L400 90'

/** A page's findings: a mix of the shared ones and its own before the fixes, none after. */
export const findingsOn = (key, before) => (before ? [...EVERY_PAGE, ...HARBOR[key].extra].sort() : [])
