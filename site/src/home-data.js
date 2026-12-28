import { CHECK_COUNT, NEWS_VERSION } from './data.js'

/** The stat strip under the map. */
export const STATS = [
  {
    n: String(CHECK_COUNT),
    label: 'checks in the bundled checker',
    src: `counted in the ${NEWS_VERSION} source`,
  },
  {
    n: '21',
    label: 'crawlers in the robots.txt access table',
    src: '5 search · 8 AI search · 6 training · 2 tokens',
  },
  {
    n: '34.16%',
    label: 'of Claude’s crawler fetches hit 404s',
    src: 'Vercel, Dec 2024 (Googlebot: 8.22%)',
    tone: 'cs-p2',
  },
  {
    n: '$0',
    label: 'MIT, zero dependencies, no paid data',
    src: 'Node 18+ · Playwright if installed',
    tone: 'cs-ok',
  },
]

/** What NEWS_VERSION added, a card each. */
export const NEWS = [
  {
    page: 'geo',
    tag: 'new skill',
    title: 'Cited by AI answers?',
    body: 'Which customer questions your pages answer, who gets cited instead, and what to change.',
    dot: 'var(--cs-cyan)',
  },
  {
    page: 'geo',
    tag: '--prompts',
    title: 'Questions, matched',
    body: 'The page and passage closest to each question, and the words it’s missing.',
    dot: 'var(--cs-red)',
  },
  {
    page: 'geo',
    tag: 'exports · logs',
    title: 'Citations, measured',
    body: 'Bing’s and Google’s AI reports, your server logs, and answers you logged.',
    dot: 'var(--cs-cyan)',
  },
  {
    page: 'checks',
    tag: 'ai.*',
    title: 'Kept out by accident',
    body: 'Pages that are indexed but barred from AI Overviews or Copilot by a snippet setting.',
    dot: 'var(--cs-amber)',
  },
]

/** What earlier versions added. */
export const EARLIER = [
  {
    page: 'drift',
    tag: '--baseline',
    title: 'Drift',
    body: 'Compare a run with the last one. A P1 regression fails the deploy.',
    dot: 'var(--cs-red)',
  },
  {
    page: 'migrations',
    tag: '--redirects',
    title: 'Migrations',
    body: 'Every old URL checked: one 301 hop to a live, indexable page.',
    dot: 'var(--cs-red)',
  },
  {
    page: 'search-console',
    tag: 'search-console',
    title: 'Search Console',
    body: 'Striking distance, low CTR, cannibalization and lost clicks.',
    dot: 'var(--cs-cyan)',
  },
  {
    page: 'links',
    tag: 'links',
    title: 'Internal links',
    body: 'A plan of links to add, from the real link graph.',
    dot: 'var(--cs-cyan)',
  },
  {
    page: 'content',
    tag: 'page brief',
    title: 'Briefs and refreshes',
    body: 'Briefs for pages you haven’t written; a queue of pages to update.',
    dot: 'var(--cs-cyan)',
  },
  {
    page: 'content',
    tag: 'templates',
    title: 'Template pages',
    body: 'Near-duplicate, thin or bloated /tools/* and x-vs-y pages.',
    dot: 'var(--cs-amber)',
  },
  {
    page: 'checks',
    tag: 'img.* · field CWV',
    title: 'Images and real-user speed',
    body: 'Heavy, legacy-format or lazy LCP images; Chrome UX Report field data.',
    dot: 'var(--cs-amber)',
  },
  {
    page: 'checks',
    tag: 'schema.* · agents',
    title: 'Shops, local and agents',
    body: 'Product and LocalBusiness markup; AI fetchers your firewall blocks.',
    dot: 'var(--cs-amber)',
  },
]

/** Each skill in a few words, for the diagram of how they hand work on. */
export const CHAIN = {
  audit: 'the whole site',
  page: 'one page, briefs, refreshes',
  schema: 'JSON-LD',
  social: 'link previews',
  keywords: 'one query per page',
  links: 'internal linking plan',
  'search-console': 'Google’s own data',
  'ai-search': 'AI crawlers and agents',
  geo: 'cited in AI answers',
}
