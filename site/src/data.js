/**
 * Facts the Crawlspace pages show. Every number here is counted from the
 * mtblck/crawlspace source at v2.2.0, read from Harbor's real audit reports
 * (public/harbor/files/), or quoted with its source.
 * Recount when the plugin changes; don't round up.
 */
import PAGES from './pages.json'
import plugin from '../../.claude-plugin/plugin.json'

/** The plugin's own version, so the site can't fall behind it. */
export const VERSION = plugin.version
export const REPO = 'https://github.com/mtblck/crawlspace'
export const KOFI = 'https://ko-fi.com/mtblck'
export const HARBOR_FILES = '/skills/crawlspace/harbor/files'

export const VERCEL = {
  href: 'https://vercel.com/blog/the-rise-of-the-ai-crawler',
  label: 'Vercel, The rise of the AI crawler, Dec 2024',
}

/** The release the site's news is about. Change it with isNewCheck, the skills' `isNew` and home-data.js. */
export const NEWS_VERSION = '2.2.0'
/** Checks added in it: the three ai.* ones. */
export const isNewCheck = (id) => id.startsWith('ai.')

export const SKILLS = [
  {
    name: 'audit',
    page: 'home',
    body: 'The whole site, verified, graded and scored, with a launch checklist. Fixes on request, shared code first.',
    ask: 'Why isn’t this site indexed?',
  },
  {
    name: 'page',
    page: 'content',
    body: 'One page against what ranks for its query; briefs for pages you haven’t written; a refresh queue.',
    ask: 'Write a brief for “export highlights”.',
  },
  {
    name: 'schema',
    page: 'checks',
    body: 'JSON-LD found, validated and written the way your stack does it, product and local business included.',
    ask: 'Add product schema.',
  },
  {
    name: 'social',
    page: 'checks',
    body: 'Share cards on every page, and how each link unfurls on Slack, Facebook, X, LinkedIn and iMessage.',
    ask: 'How does this link look on Slack?',
  },
  {
    name: 'keywords',
    page: 'content',
    body: 'Research with no paid tools: one primary query per page, gaps and cannibalization.',
    ask: 'What should each page target?',
  },
  {
    name: 'links',
    page: 'links',
    body: 'An internal linking plan from the real link graph: links to add, hub pages, anchors to rewrite.',
    ask: 'Which pages need more links?',
  },
  {
    name: 'search-console',
    page: 'search-console',
    body: 'Striking distance, low CTR, cannibalization, lost clicks and indexing, from Google’s own data.',
    ask: 'Why did clicks drop last month?',
  },
  {
    name: 'ai-search',
    page: 'checks',
    body: 'AI crawler access, agent readiness, quotable content and llms.txt, each call labeled documented or judgment.',
    ask: 'Can AI crawlers read our site?',
  },
  {
    name: 'geo',
    page: 'geo',
    body: 'Whether AI answers cite you, for which questions, who they cite instead, and what to change.',
    ask: 'Why does ChatGPT recommend a competitor?',
    isNew: true,
  },
]

/**
 * Every check id the Crawlspace checker can raise, with its grade, counted from the
 * mtblck/crawlspace source at v2.2.0 (scripts/seo-check.mjs and scripts/lib/*.mjs).
 * Four grade by how bad it is and carry two grades. Recount when the checker changes.
 */
export const CHECK_GROUPS = [
  {
    name: 'Crawl and robots',
    blurb:
      'Can crawlers get in and find your pages? robots.txt for 21 crawlers, the sitemap, click depth, orphans, and AI fetchers a firewall turns away.',
    checks: [
      ['agents.blocked', 'P3'],
      ['crawl.deep', 'P3'],
      ['crawl.no-links', 'P2'],
      ['crawl.not-reached', 'P3'],
      ['crawl.orphan', 'P2'],
      ['robots.blocks-ai-search', 'P3'],
      ['robots.blocks-search', 'P1'],
      ['robots.html', 'P2'],
      ['robots.missing', 'P3'],
      ['robots.no-sitemap', 'P3'],
      ['robots.unreachable', 'P1'],
      ['sitemap.absolute-production', 'P3'],
      ['sitemap.lastmod-uniform', 'P3'],
      ['sitemap.missing', 'P2'],
      ['sitemap.other-host', 'P2'],
      ['sitemap.redirect', 'P2'],
      ['sitemap.too-large', 'P2'],
      ['sitemap.unreadable', 'P2'],
    ],
  },
  {
    name: 'Status, hosts and URLs',
    blurb:
      'Pages that answer the wrong status, made-up URLs that answer 200, http and www duplicates, hreflang, and messy URLs.',
    checks: [
      ['host.duplicate', 'P2'],
      ['host.http', 'P1'],
      ['hreflang.code', 'P2'],
      ['hreflang.return', 'P1'],
      ['hreflang.self', 'P2'],
      ['html.lang', 'P2'],
      ['html.viewport', 'P1'],
      ['page.noindex', 'P3'],
      ['page.noindex-in-sitemap', 'P1'],
      ['page.redirect-chain', 'P2'],
      ['page.status', 'P1/P2'],
      ['soft-404', 'P2'],
      ['url.double-slash', 'P3'],
      ['url.long', 'P3'],
      ['url.params', 'P3'],
      ['url.trailing-slash', 'P3'],
      ['url.underscore', 'P3'],
      ['url.uppercase', 'P3'],
    ],
  },
  {
    name: 'Titles and headings',
    blurb: 'Missing, duplicated or JavaScript-only titles and descriptions, and headings that skip levels.',
    checks: [
      ['description.duplicate', 'P2'],
      ['description.js-only', 'P3'],
      ['description.long', 'P3'],
      ['description.missing', 'P2'],
      ['description.short', 'P3'],
      ['h1.missing', 'P2'],
      ['h1.multiple', 'P3'],
      ['headings.skip', 'P3'],
      ['title.changes', 'P3'],
      ['title.duplicate', 'P2'],
      ['title.js-only', 'P2'],
      ['title.long', 'P3'],
      ['title.missing', 'P1'],
      ['title.multiple', 'P2'],
      ['title.short', 'P3'],
    ],
  },
  {
    name: 'Canonicals',
    blurb:
      'Which URL each page says is the real one, and whether that target is live, indexable and the same in raw and rendered HTML.',
    checks: [
      ['canonical.bad-target', 'P1'],
      ['canonical.changes', 'P1'],
      ['canonical.conflict', 'P1'],
      ['canonical.js-only', 'P2'],
      ['canonical.missing', 'P2'],
      ['canonical.noindex-target', 'P1'],
      ['canonical.other', 'P3'],
      ['canonical.relative', 'P3'],
    ],
  },
  {
    name: 'Rendering and content',
    blurb:
      'Pages that are empty without JavaScript, thin template pages, and near-duplicate /tools/* or x-vs-y groups.',
    checks: [
      ['content.thin-raw', 'P3'],
      ['mixed-content', 'P2'],
      ['programmatic.bloat', 'P2'],
      ['programmatic.near-duplicate', 'P2'],
      ['programmatic.thin', 'P3'],
      ['render.content-js-only', 'P2'],
      ['render.noindex', 'P2'],
    ],
  },
  {
    name: 'AI answers',
    blurb: 'Settings that leave a page indexed but keep its text out of Google’s AI features or Copilot. Fine if you meant it.',
    checks: [
      ['ai.copilot-noarchive', 'P3'],
      ['ai.copilot-nocache', 'P3'],
      ['ai.nosnippet', 'P2'],
    ],
  },
  {
    name: 'Structured data',
    blurb: "JSON-LD that doesn't parse, and product and local business markup missing what Google needs.",
    checks: [
      ['jsonld.invalid', 'P1'],
      ['local.phone-mismatch', 'P3'],
      ['schema.local-incomplete', 'P2'],
      ['schema.local-recommended', 'P3'],
      ['schema.product-availability', 'P3'],
      ['schema.product-incomplete', 'P2'],
      ['schema.product-offer', 'P2'],
    ],
  },
  {
    name: 'Internal links',
    blurb: 'Broken or JavaScript-only links, pages with one inbound link or none, and anchors like "click here".',
    checks: [
      ['links.broken', 'P2'],
      ['links.few-inbound', 'P3'],
      ['links.generic-anchor', 'P3'],
      ['links.http', 'P3'],
      ['links.js-only', 'P3'],
      ['links.temp-redirect', 'P3'],
    ],
  },
  {
    name: 'Images and icons',
    blurb:
      'Heavy or legacy-format images, a lazy-loaded LCP image, missing srcset, favicons, the manifest and theme color.',
    checks: [
      ['icons.apple-touch', 'P3'],
      ['icons.favicon-blocked', 'P2'],
      ['icons.favicon-broken', 'P2'],
      ['icons.favicon-missing', 'P2'],
      ['icons.favicon-not-square', 'P2'],
      ['icons.favicon-small', 'P3'],
      ['icons.manifest-broken', 'P3'],
      ['icons.manifest-icons', 'P3'],
      ['icons.manifest-name', 'P3'],
      ['icons.theme-color', 'P3'],
      ['img.alt', 'P2'],
      ['img.dimensions', 'P3'],
      ['img.format', 'P3'],
      ['img.heavy', 'P2/P3'],
      ['img.lcp-lazy', 'P2'],
      ['img.srcset', 'P3'],
    ],
  },
  {
    name: 'Social cards',
    blurb: 'Open Graph and Twitter tags, and the share image fetched and measured: type, size, ratio and weight.',
    checks: [
      ['social.description', 'P2'],
      ['social.image', 'P2'],
      ['social.image-alt', 'P3'],
      ['social.image-broken', 'P1'],
      ['social.image-dims-tag', 'P3'],
      ['social.image-heavy', 'P2/P3'],
      ['social.image-http', 'P3'],
      ['social.image-ratio', 'P3'],
      ['social.image-relative', 'P2'],
      ['social.image-small', 'P2/P3'],
      ['social.image-svg', 'P2'],
      ['social.image-type', 'P2'],
      ['social.image-unreachable', 'P3'],
      ['social.js-only', 'P2'],
      ['social.og-description', 'P3'],
      ['social.og-title', 'P3'],
      ['social.og-url', 'P3'],
      ['social.title', 'P2'],
      ['social.twitter-card', 'P3'],
    ],
  },
  {
    name: 'Drift between runs',
    blurb: 'With --baseline: what got worse since the last run. P1 drift fails the run so it can stop a deploy.',
    checks: [
      ['drift.canonical', 'P1'],
      ['drift.canonical-lost', 'P2'],
      ['drift.content-lost', 'P2'],
      ['drift.noindex', 'P1'],
      ['drift.robots-ai', 'P3'],
      ['drift.robots-search', 'P1'],
      ['drift.schema-lost', 'P2'],
      ['drift.sitemap-shrank', 'P2'],
      ['drift.social-image-lost', 'P2'],
      ['drift.status', 'P1'],
    ],
  },
  {
    name: 'Migration redirects',
    blurb: 'With --redirects: each old URL should 301 in one hop to a live, indexable page that is its own canonical.',
    checks: [
      ['redirect.broken-target', 'P1'],
      ['redirect.chain', 'P2'],
      ['redirect.gone', 'P3'],
      ['redirect.loop', 'P1'],
      ['redirect.missing', 'P1'],
      ['redirect.off-site', 'P2'],
      ['redirect.target-canonical', 'P2'],
      ['redirect.target-noindex', 'P1'],
      ['redirect.temporary', 'P2'],
      ['redirect.to-home', 'P2'],
      ['redirect.wrong-target', 'P1'],
    ],
  },
]

/** How many checks there are, for every page that says so. */
export const CHECK_COUNT = CHECK_GROUPS.reduce((n, g) => n + g.checks.length, 0)

/** A Crawlspace page's URL, by its key in pages.json. */
export const pathOf = (key) => PAGES.find((p) => p.key === key).path

/** The severity class for a grade such as 'P1', 'P2/P3' or 'OK'. */
export const sevClass = (sev) =>
  sev.startsWith('P1') ? 'cs-p1' : sev.startsWith('P2') ? 'cs-p2' : sev.startsWith('P3') ? 'cs-p3' : 'cs-ok'
