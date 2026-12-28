import { VERCEL } from './data.js'

// Harbor's fixed build, run through seo-check.mjs 2.2.0 with --prompts: the closest
// page, the share of the question's words in its title and best passage, and the words
// missing are the checker's own output. The verdict is what reading the passage says.
export const PROMPTS = [
  {
    q: 'How much does Harbor cost for unlimited saves?',
    page: '/pricing',
    title: 75,
    passage: 50,
    missing: ['cost'],
    quote: 'Plus, $4 a month or $36 a year: unlimited saves, permanent copies…',
    verdict: 'Answered',
    tone: 'cs-ok',
    next: 'The price, the period and what it buys sit in one passage. Leave it alone.',
  },
  {
    q: 'Which read-it-later apps let me export to Markdown?',
    page: '/about',
    title: 0,
    passage: 80,
    missing: ['app'],
    quote: '…your library exports to Markdown any time you want to leave.',
    verdict: 'Wrong page',
    tone: 'cs-p2',
    next: 'The best answer is a closing line on the About page. Give export its own page, titled for the question.',
  },
  {
    q: 'How do I get through my saved articles without feeling guilty?',
    page: '/features',
    title: 0,
    passage: 40,
    missing: ['through', 'feeling', 'guilty'],
    quote: 'Full-text search across articles, PDFs and notes…',
    verdict: 'Partly',
    tone: 'cs-p2',
    next: 'The checker counts words, not meaning. Claude reads the pages and finds the real answer in the blog post “Read it later, without the guilt”. Use the question’s own words there.',
  },
  {
    q: 'Is there a read-it-later app that works offline on a plane?',
    page: '/',
    title: 50,
    passage: 17,
    missing: ['work', 'offline', 'plane'],
    quote: 'Harbor keeps the links, notes and files you save in one quiet, searchable library.',
    verdict: 'Gap',
    tone: 'cs-p1',
    next: 'No page mentions reading offline. If Harbor does it, write the page. If it doesn’t, drop the question.',
  },
]

/** Where AI citations can be counted, and what each count leaves out. */
export const SOURCES = [
  {
    name: 'Bing Webmaster Tools',
    what: 'Citations in Copilot and Bing’s AI answers, by query and by page.',
    limit: 'Sampled, so it won’t add up to a total.',
  },
  {
    name: 'Search Console',
    what: 'How often your pages show up in Google’s AI Overviews and AI Mode.',
    limit: 'Pages only: it doesn’t say which questions.',
  },
  {
    name: 'Your server logs',
    what: 'What AI crawlers fetched, the errors they hit, and visits assistants sent.',
    limit: 'A fetch isn’t a citation.',
  },
  {
    name: 'Answers you log',
    what: 'What ChatGPT, Perplexity and the rest say to your questions, and whom they cite.',
    limit: 'Needs repeats: answers change every time.',
  },
]

const GOOGLE_GUIDE = 'https://developers.google.com/search/docs/fundamentals/ai-optimization-guide'
const WITHIN_SITE = 'https://arxiv.org/abs/2610.15033'
const WHAT_GETS_CITED = 'https://arxiv.org/abs/2605.25517'

// From skills/geo/evidence.md in mtblck/crawlspace: [claim, detail, grade, source, link].
export const EVIDENCE = {
  do: [
    [
      'Be indexed and allowed in snippets',
      'Google’s AI features only use pages that can show a search snippet.',
      'documented',
      'Google',
      GOOGLE_GUIDE,
    ],
    [
      'Match the question in the title and a passage',
      'Within one site, each step closer (a standard deviation) goes with roughly 14% to 16% more citations.',
      'observed',
      '143,249 AI answers, 2026',
      WITHIN_SITE,
    ],
    [
      'Be specific: prices, specs, recent dates, evidence',
      'Made a source more likely to be cited first in simulated answers.',
      'tested',
      '252,000 trials, 2026',
      WHAT_GETS_CITED,
    ],
    [
      'Serve the text without JavaScript, and fix 404s',
      'AI crawlers don’t run scripts, and about a third of ChatGPT’s and Claude’s fetches hit a 404.',
      'observed',
      'Vercel, Dec 2024',
      VERCEL.href,
    ],
  ],
  skip: [
    ['Adding llms.txt to get cited', 'Google Search ignores it.', 'documented', 'Google', GOOGLE_GUIDE],
    [
      'Adding schema to get cited',
      'No measurable gain in AI Mode or ChatGPT on 1,885 pages that added it. Keep it for rich results.',
      'observed',
      'Ahrefs',
      'https://ahrefs.com/blog/schema-ai-citations/',
    ],
    [
      'FAQ blocks, summary boxes and author boxes',
      'They look helpful across different sites. Within one site, the effect disappears.',
      'observed',
      '143,249 AI answers, 2026',
      WITHIN_SITE,
    ],
    [
      'Tracking your “rank” in ChatGPT',
      'The same question gave the same list twice in under 1 in 100 runs.',
      'observed',
      'SparkToro',
      'https://searchengineland.com/ai-recommendation-lists-rarely-repeat-study-468076',
    ],
  ],
}
