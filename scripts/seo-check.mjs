#!/usr/bin/env node
// seo-check.mjs: zero-dependency technical SEO evidence collector (Node 18+).
//
//   node seo-check.mjs --url https://example.com [--max 25] [--pages /a,/b]
//                      [--render auto|on|off] [--json out.json] [--md out.md]
//                      [--redirects old-urls.txt]
//                      [--baseline earlier.json] [--prompts prompts.txt]
//
// Fetches robots.txt, the sitemap(s) and a sample of pages from one site (live,
// a preview deploy or a local build on http://localhost), checks crawl and index
// controls, metadata, canonicals, hreflang, structured data and the raw-vs-
// rendered gap that single-page apps have, and prints findings graded P1/P2/P3.
// Exit 0: no P1. Exit 1: at least one P1. Exit 2: usage error or the site
// could not be fetched at all.
//
// It only reads: it sends GET requests to the one site it is pointed at (and to
// the old URLs given with --redirects), never submits forms, and treats
// everything it fetches as data.

import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { join } from 'node:path'
import { parseSocial, fetchImage, socialFindings } from './lib/social.mjs'
import { nodes as ldNodes, commerceFindings, phones } from './lib/commerce.mjs'
import { parseRedirectList, gradeRedirect } from './lib/redirects.mjs'
import { baselinePaths, compareRuns, validBaseline } from './lib/drift.mjs'
import { aiLimits } from './lib/snippets.mjs'
import { parsePrompts, matchPrompts } from './lib/prompts.mjs'
import { templateGroups, spread, chrome, measureGroup, templateFindings } from './lib/templates.mjs'

const VERSION = '2.1.0'

// ---------------------------------------------------------------- arguments

const argv = process.argv.slice(2)
function opt(name, fallback) {
  const i = argv.indexOf(`--${name}`)
  if (i === -1) return fallback
  const v = argv[i + 1]
  return v === undefined || v.startsWith('--') ? true : v
}
if (argv.includes('--help') || argv.includes('-h') || !opt('url')) {
  console.log(`seo-check ${VERSION}
  --url URL         site to check (required): live, preview or http://localhost:PORT
  --max N           pages to sample (default 25)
  --pages LIST      comma-separated paths or URLs to always include
  --render MODE     auto (default: render with Playwright when installed), on, off
  --max-links N     internal links to status-check (default 150, 0 to skip)
  --max-images N    same-site images to download and measure (default 150, 0 to skip)
  --crawl N         follow internal links from the home page up to N pages to
                    measure click depth and find orphan sitemap URLs (default 0: off)
  --json FILE       write the full result as JSON
  --md FILE         write the report as Markdown
  --redirects FILE  old URLs or paths after a migration, one per line, optionally
                    followed by the new URL each should land on (CSV old,new
                    works), or an old sitemap.xml: checks each 301s in one hop
                    to a live, indexable page
  --baseline FILE   an earlier --json run of the same site (live, preview or local):
                    re-checks its pages and grades what regressed as drift.* findings
  --prompts FILE    questions people ask AI assistants, one per line (or a CSV with a
                    prompt column): shows the page and passage closest to each
  --ua STRING       user agent (default identifies seo-check)
  --timeout MS      per request (default 15000)
  --delay MS        between requests (default 150)`)
  process.exit(argv.includes('--help') || argv.includes('-h') ? 0 : 2)
}

let base
try {
  base = new URL(opt('url'))
} catch {
  console.error(`Not a URL: ${opt('url')}`)
  process.exit(2)
}
let redirectList = null
if (opt('redirects')) {
  try {
    redirectList = parseRedirectList(readFileSync(String(opt('redirects')), 'utf8'))
  } catch (e) {
    console.error(`Could not read --redirects ${opt('redirects')}: ${e.message}`)
    process.exit(2)
  }
  if (!redirectList.length) {
    console.error(`--redirects ${opt('redirects')} has no URLs or paths in it.`)
    process.exit(2)
  }
}
let prompts = null
if (opt('prompts')) {
  try {
    prompts = parsePrompts(readFileSync(String(opt('prompts')), 'utf8'))
  } catch (e) {
    console.error(`Could not read --prompts ${opt('prompts')}: ${e.message}`)
    process.exit(2)
  }
  if (!prompts.length) {
    console.error(`--prompts ${opt('prompts')} has no prompts in it.`)
    process.exit(2)
  }
}
let baseline = null
if (opt('baseline')) {
  try {
    baseline = JSON.parse(readFileSync(String(opt('baseline')), 'utf8'))
  } catch (e) {
    console.error(`Could not read --baseline ${opt('baseline')}: ${e.message}`)
    process.exit(2)
  }
  if (!validBaseline(baseline)) {
    console.error(`--baseline ${opt('baseline')} is not a seo-check --json result.`)
    process.exit(2)
  }
}
const BASE_PATHS = baseline ? baselinePaths(baseline) : []
const MAX = Math.max(Number(opt('max', 25)), BASE_PATHS.length + 1)
const MAX_LINKS = Number(opt('max-links', 150))
const MAX_IMAGES = Number(opt('max-images', 150))
const CRAWL = Number(opt('crawl', 0))
const RENDER = String(opt('render', 'auto'))
const TIMEOUT = Number(opt('timeout', 15000))
const DELAY = Number(opt('delay', 150))
const UA = String(opt('ua', `Mozilla/5.0 (compatible; seo-check/${VERSION}; +https://github.com/mtblck/crawlspace)`))
const LOCAL = ['localhost', '127.0.0.1', '[::1]', '0.0.0.0'].includes(base.hostname)
const origin = base.origin

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// ---------------------------------------------------------------- fetching

const cache = new Map()

// GET with redirects followed by hand, so the chain is on record.
async function get(url, { maxHops = 5, accept = 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8', ua = UA } = {}) {
  const key = ua === UA && accept.startsWith('text/html') ? url : `${ua}|${accept}|${url}`
  if (cache.has(key)) return cache.get(key)
  const chain = []
  let current = url
  let res
  for (let hop = 0; hop <= maxHops; hop++) {
    const ctrl = new AbortController()
    const t = setTimeout(() => ctrl.abort(), TIMEOUT)
    try {
      res = await fetch(current, { redirect: 'manual', signal: ctrl.signal, headers: { 'user-agent': ua, accept } })
    } catch (e) {
      clearTimeout(t)
      const out = { url, finalUrl: current, status: 0, error: e.cause?.code || e.name || String(e), chain, headers: {}, body: '' }
      cache.set(key, out)
      return out
    }
    clearTimeout(t)
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      const next = new URL(res.headers.get('location'), current).href
      chain.push({ from: current, to: next, status: res.status })
      current = next
      await res.arrayBuffer().catch(() => {})
      continue
    }
    break
  }
  const headers = Object.fromEntries(res.headers.entries())
  const type = headers['content-type'] || ''
  const textual = /text|xml|json|javascript/.test(type) || type === ''
  const body = textual ? await res.text().catch(() => '') : (await res.arrayBuffer().catch(() => {}), '')
  const out = { url, finalUrl: current, status: res.status, chain, headers, body, tooManyHops: chain.length > maxHops }
  cache.set(key, out)
  await sleep(DELAY)
  return out
}

// ---------------------------------------------------------------- HTML

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" }
const decode = (s = '') =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+\d*);/gi, (m, e) => {
    if (e[0] === '#') {
      const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      return Number.isFinite(n) ? String.fromCodePoint(n) : m
    }
    return ENT[e.toLowerCase()] ?? m
  })
const squash = (s) => decode(s.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim()

function attrs(src = '') {
  const out = {}
  const re = /([^\s"'>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g
  let m
  while ((m = re.exec(src))) out[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? m[4] ?? '')
  return out
}

function tags(html, name) {
  const re = new RegExp(`<${name}\\b((?:[^>"']|"[^"]*"|'[^']*')*)>`, 'gi')
  const out = []
  let m
  while ((m = re.exec(html))) out.push(attrs(m[1].replace(/\/$/, '')))
  return out
}

// The body as passages: each paragraph, list or table row with the heading above
// it. Runs of short lines (list items, cells) join into one passage.
function passagesOf(body) {
  const lines = body
    .replace(/<(nav|footer)\b[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<h[1-6]\b[^>]*>/gi, '\n\u0001')
    .replace(/<\/?(?:h[1-6]|p|div|section|article|main|header|aside|ul|ol|li|dl|dt|dd|table|tr|blockquote|figure|figcaption|pre|details|summary|form|br|hr)\b[^>]*>/gi, '\n')
    .split('\n')
  const out = []
  let heading = null
  let open = null
  for (const line of lines) {
    const text = squash(line.replace('\u0001', ''))
    if (!text) continue
    if (line.includes('\u0001')) {
      heading = text.slice(0, 200)
      open = null
      continue
    }
    const n = text.split(' ').length
    if (open && open.short && n < 15 && open.words + n <= 80) {
      open.text += ` ${text}`
      open.words += n
      continue
    }
    open = { heading, text: text.slice(0, 2000), words: n, short: n < 15 }
    out.push(open)
  }
  return out.map(({ heading, text }) => ({ heading, text }))
}

function extract(html, pageUrl) {
  const jsonld = []
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    if (!/application\/ld\+json/i.test(attrs(m[1]).type || '')) continue
    try {
      const data = JSON.parse(m[2].trim())
      const types = new Set()
      const walk = (n) => {
        if (Array.isArray(n)) return n.forEach(walk)
        if (n && typeof n === 'object') {
          if (n['@type']) [].concat(n['@type']).forEach((t) => types.add(String(t)))
          Object.values(n).forEach(walk)
        }
      }
      walk(data)
      jsonld.push({ ok: true, types: [...types], nodes: ldNodes(data) })
    } catch (e) {
      jsonld.push({ ok: false, error: e.message.slice(0, 120) })
    }
  }
  const clean = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|template|svg)\b[\s\S]*?<\/\1\s*>/gi, ' ')
  const head = (clean.match(/<head\b[\s\S]*?<\/head\s*>/i) || [clean])[0]
  const metas = tags(head, 'meta')
  const meta = (key) => {
    const hit = metas.find((a) => (a.name || a.property || '').toLowerCase() === key)
    return hit ? hit.content ?? '' : null
  }
  const linkTags = tags(head, 'link')
  const rel = (r) => linkTags.filter((a) => (a.rel || '').toLowerCase().split(/\s+/).includes(r))
  const titleM = clean.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i)
  const htmlTag = tags(clean, 'html')[0] || {}
  const headings = [...clean.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1\s*>/gi)].map((m) => ({ level: +m[1], text: squash(m[2]).slice(0, 120) }))
  const body = (clean.match(/<body\b[\s\S]*$/i) || [clean])[0]
  const text = squash(body)
  const abs = (h) => {
    try {
      return new URL(h, pageUrl).href
    } catch {
      return null
    }
  }
  const links = [...clean.matchAll(/<a\b((?:[^>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)<\/a\s*>/gi)].map((m) => {
    const a = attrs(m[1])
    return { href: a.href ?? null, abs: a.href ? abs(a.href) : null, rel: a.rel || '', text: squash(m[2]).slice(0, 80) }
  })
  const images = tags(body, 'img').map((a) => ({ src: a.src || a['data-src'] || '', abs: a.src || a['data-src'] ? abs(a.src || a['data-src']) : null, alt: 'alt' in a ? a.alt : null, width: a.width, height: a.height, role: a.role, hidden: 'aria-hidden' in a, loading: (a.loading || '').toLowerCase() || null, srcset: !!(a.srcset || a['data-srcset']), inPicture: false }))
  // <picture><source srcset> counts as responsive for the <img> inside it
  for (const m of body.matchAll(/<picture\b[\s\S]*?<\/picture\s*>/gi)) {
    if (!/<source\b[^>]*srcset/i.test(m[0])) continue
    const inner = tags(m[0], 'img')[0]
    const hit = inner && images.find((i) => i.src === (inner.src || inner['data-src'] || '') && !i.srcset && !i.inPicture)
    if (hit) hit.inPicture = true
  }
  const mixed = /^https:/.test(pageUrl)
    ? [...clean.matchAll(/<(?:img|script|link|iframe|source|video|audio)\b[^>]*\s(?:src|href)\s*=\s*["']?(http:\/\/[^"'\s>]+)/gi)].map((m) => m[1])
    : []
  return {
    title: titleM ? squash(titleM[1]) : null,
    titleCount: (clean.match(/<title\b/gi) || []).length,
    description: meta('description'),
    robots: [meta('robots'), meta('googlebot')].filter(Boolean).join(', ') || null,
    robotsMetas: metas.map((a) => ({ name: (a.name || '').toLowerCase(), content: a.content || '' })).filter((m) => ['robots', 'googlebot', 'bingbot'].includes(m.name)),
    canonicals: rel('canonical').map((a) => a.href || ''),
    hreflang: rel('alternate').filter((a) => a.hreflang).map((a) => ({ lang: a.hreflang, href: abs(a.href || '') })),
    lang: htmlTag.lang || null,
    viewport: meta('viewport'),
    og: { title: meta('og:title'), description: meta('og:description'), image: meta('og:image'), url: meta('og:url'), type: meta('og:type') },
    twitter: meta('twitter:card'),
    headings,
    h1: headings.filter((h) => h.level === 1).map((h) => h.text),
    words: text ? text.split(' ').length : 0,
    text: text.slice(0, 100000),
    passages: prompts ? passagesOf(body) : [],
    links,
    images,
    jsonld,
    mixed: [...new Set(mixed)],
    base: (tags(head, 'base')[0] || {}).href || null,
  }
}

// ---------------------------------------------------------------- robots.txt (RFC 9309)

function parseRobots(txt) {
  const groups = []
  const sitemaps = []
  const signals = []
  let cur = null
  let lastWasAgent = false
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim()
    const m = line.match(/^([a-z-]+)\s*:\s*(.*)$/i)
    if (!m) continue
    const key = m[1].toLowerCase()
    const val = m[2].trim()
    if (key === 'user-agent') {
      if (!cur || !lastWasAgent) groups.push((cur = { agents: [], rules: [] }))
      cur.agents.push(val.toLowerCase())
      lastWasAgent = true
    } else if (key === 'allow' || key === 'disallow') {
      if (cur) cur.rules.push({ allow: key === 'allow', path: val })
      lastWasAgent = false
    } else if (key === 'sitemap') {
      sitemaps.push(val)
    } else if (key === 'content-signal') {
      signals.push({ agents: cur ? [...cur.agents] : ['*'], value: val })
      lastWasAgent = false
    } else {
      lastWasAgent = false
    }
  }
  return { groups, sitemaps, signals }
}

function ruleMatches(pattern, path) {
  if (pattern === '') return false
  const anchored = pattern.endsWith('$')
  const body = anchored ? pattern.slice(0, -1) : pattern
  const re = new RegExp('^' + body.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + (anchored ? '$' : ''))
  return re.test(path)
}

// Returns { allowed, group } for one user-agent token and path.
function robotsAllows(robots, agent, path) {
  const token = agent.toLowerCase()
  let groups = robots.groups.filter((g) => g.agents.includes(token))
  if (!groups.length) groups = robots.groups.filter((g) => g.agents.includes('*'))
  const rules = groups.flatMap((g) => g.rules)
  let best = null
  for (const r of rules) {
    if (!ruleMatches(r.path, path)) continue
    const len = r.path.replace(/\$$/, '').length
    if (!best || len > best.len || (len === best.len && r.allow)) best = { ...r, len }
  }
  return { allowed: best ? best.allow : true, rule: best ? `${best.allow ? 'Allow' : 'Disallow'}: ${best.path}` : null, matched: groups.length ? groups[0].agents.join(', ') : 'none' }
}

// Search engines first, then AI search and assistant fetchers, then training-only
// crawlers and control tokens. `kind` decides how a block is graded.
const CRAWLERS = [
  ['Googlebot', 'search'], ['Bingbot', 'search'], ['Applebot', 'search'], ['DuckDuckBot', 'search'], ['YandexBot', 'search'],
  ['OAI-SearchBot', 'ai-search'], ['ChatGPT-User', 'ai-user'], ['Claude-SearchBot', 'ai-search'], ['Claude-User', 'ai-user'],
  ['PerplexityBot', 'ai-search'], ['Perplexity-User', 'ai-user'], ['DuckAssistBot', 'ai-search'], ['MistralAI-User', 'ai-user'],
  ['GPTBot', 'ai-training'], ['ClaudeBot', 'ai-training'], ['CCBot', 'ai-training'], ['Meta-ExternalAgent', 'ai-training'],
  ['Bytespider', 'ai-training'], ['Amazonbot', 'ai-training'],
  ['Google-Extended', 'control-token'], ['Applebot-Extended', 'control-token'],
]

// Fetchers whose operators say robots.txt may not apply to them, because a person
// asked for the page (OpenAI's and Perplexity's crawler docs, read 2026-12-25).
const IGNORES_ROBOTS = new Set(['ChatGPT-User', 'Perplexity-User'])

// ---------------------------------------------------------------- sitemaps

async function readSitemaps(urls, limit = 20) {
  const seen = new Set()
  const out = { files: [], urls: [], errors: [] }
  const queue = [...urls]
  while (queue.length && out.files.length < limit) {
    const u = queue.shift()
    if (seen.has(u)) continue
    seen.add(u)
    const r = await get(u, { accept: 'application/xml,text/xml;q=0.9,*/*;q=0.5' })
    if (r.status !== 200) {
      out.errors.push({ url: u, status: r.status || r.error })
      continue
    }
    const xml = r.body
    if (!/<(urlset|sitemapindex)\b/i.test(xml)) {
      out.errors.push({ url: u, status: 'not a sitemap (no <urlset> or <sitemapindex>)', type: r.headers['content-type'] })
      continue
    }
    const isIndex = /<sitemapindex\b/i.test(xml)
    const entries = [...xml.matchAll(/<(url|sitemap)\b[\s\S]*?<\/\1\s*>/gi)].map((m) => ({
      loc: decode((m[0].match(/<loc>\s*([\s\S]*?)\s*<\/loc>/i) || [])[1] || '').trim(),
      lastmod: ((m[0].match(/<lastmod>\s*([\s\S]*?)\s*<\/lastmod>/i) || [])[1] || '').trim() || null,
    }))
    out.files.push({ url: u, index: isIndex, count: entries.length, bytes: Buffer.byteLength(xml) })
    if (isIndex) queue.push(...entries.map((e) => e.loc).filter(Boolean))
    else out.urls.push(...entries.filter((e) => e.loc))
  }
  return out
}

// ---------------------------------------------------------------- rendering

async function loadPlaywright() {
  try {
    return await import('playwright')
  } catch {}
  try {
    const root = execSync('npm root -g', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
    return createRequire(join(root, 'noop.js'))('playwright')
  } catch {
    return null
  }
}

// ---------------------------------------------------------------- findings

const findings = []
function add(sev, id, msg, url = null, evidence = null) {
  findings.push({ sev, id, msg, url, evidence })
}

const norm = (u) => {
  try {
    const x = new URL(u)
    x.hash = ''
    return x.href
  } catch {
    return u
  }
}
const sameSite = (u) => {
  try {
    return new URL(u).origin === origin
  } catch {
    return false
  }
}
const pathOf = (u) => {
  const x = new URL(u)
  return x.pathname + x.search
}
const isNoindex = (robots) => /\b(noindex|none)\b/i.test(robots || '')
const VALID_LANG = /^(x-default|[a-z]{2,3}(-[A-Za-z]{4})?(-([A-Za-z]{2}|\d{3}))?)$/i

// ---------------------------------------------------------------- main

async function main() {
  const startedAt = new Date().toISOString()
  const home = await get(base.href)
  if (home.status === 0) {
    console.error(`Could not fetch ${base.href}: ${home.error}. If this is a cloud sandbox, the network policy may block the host: audit a local build instead (--url http://localhost:PORT).`)
    process.exit(2)
  }

  // robots.txt
  const robotsRes = await get(`${origin}/robots.txt`, { accept: 'text/plain,*/*;q=0.5' })
  let robots = { groups: [], sitemaps: [] }
  const robotsInfo = { status: robotsRes.status, finalUrl: robotsRes.finalUrl, contentSignals: [] }
  if (robotsRes.status >= 500 || robotsRes.status === 0) {
    add('P1', 'robots.unreachable', `robots.txt answers ${robotsRes.status || robotsRes.error}; Google treats a 5xx robots.txt as "disallow everything" until it recovers.`, robotsRes.url)
  } else if (robotsRes.status === 200 && /<html/i.test(robotsRes.body.slice(0, 500))) {
    add('P2', 'robots.html', 'robots.txt returns an HTML page (likely the SPA fallback), so crawlers get no rules and no Sitemap line.', robotsRes.url)
  } else if (robotsRes.status === 200) {
    robots = parseRobots(robotsRes.body)
    robotsInfo.body = robotsRes.body.slice(0, 4000)
    robotsInfo.contentSignals = robots.signals
    if (!robots.sitemaps.length) add('P3', 'robots.no-sitemap', 'robots.txt has no Sitemap: line.', robotsRes.url)
  } else {
    add('P3', 'robots.missing', `No robots.txt (${robotsRes.status}). Crawlers treat that as "allow all"; add one with a Sitemap: line.`, robotsRes.url)
  }

  const matrix = CRAWLERS.map(([agent, kind]) => ({ agent, kind, ...robotsAllows(robots, agent, '/') }))
  for (const c of matrix) {
    if (c.allowed) continue
    if (c.kind === 'search') add('P1', 'robots.blocks-search', `robots.txt blocks ${c.agent} from the home page (${c.rule}).`, robotsRes.url)
    if (IGNORES_ROBOTS.has(c.agent)) add('P3', 'robots.blocks-ai-search', `robots.txt blocks ${c.agent} (${c.rule}), but its operator says fetches a user asked for may ignore robots.txt, so this doesn't reliably keep it out. ${c.agent === 'ChatGPT-User' ? 'OAI-SearchBot' : 'PerplexityBot'} is the one that decides whether the site shows up in its search. Fine if intended.`, robotsRes.url)
    else if (c.kind === 'ai-search' || c.kind === 'ai-user') add('P3', 'robots.blocks-ai-search', `robots.txt blocks ${c.agent} (${c.rule}): the site cannot be cited by that AI search product. Fine if intended.`, robotsRes.url)
  }

  // sitemaps
  const smUrls = robots.sitemaps.length ? robots.sitemaps : [`${origin}/sitemap.xml`]
  const sm = await readSitemaps(smUrls)
  if (!sm.files.length) {
    add('P2', 'sitemap.missing', `No readable XML sitemap (${sm.errors.map((e) => `${e.url}: ${e.status}`).join('; ') || 'none listed'}).`, smUrls[0])
  } else {
    for (const e of sm.errors) add('P2', 'sitemap.unreadable', `Sitemap ${e.url} could not be read: ${e.status}.`, e.url)
    for (const f of sm.files) if (f.count > 50000 || f.bytes > 50 * 1024 * 1024) add('P2', 'sitemap.too-large', `Sitemap over the 50,000 URL / 50 MB limit (${f.count} URLs, ${f.bytes} bytes).`, f.url)
    const foreign = sm.urls.filter((u) => !sameSite(u.loc))
    if (foreign.length && !LOCAL) add('P2', 'sitemap.other-host', `${foreign.length} sitemap URL(s) are on another host or protocol than ${origin} (e.g. ${foreign[0].loc}).`, sm.files[0].url)
    if (foreign.length && LOCAL) add('P3', 'sitemap.absolute-production', `The local build's sitemap lists production URLs (e.g. ${foreign[0].loc}); they were mapped onto ${origin} for this run.`, sm.files[0].url)
    const mods = sm.urls.map((u) => u.lastmod).filter(Boolean)
    if (mods.length > 5 && new Set(mods).size === 1) add('P3', 'sitemap.lastmod-uniform', `Every <lastmod> is ${mods[0]}: a build-time stamp, not real change dates, so search engines learn to ignore it.`, sm.files[0].url)
  }

  // choose pages: given ones, then an even spread across the sitemap, else a crawl
  const toLocal = (u) => {
    if (!LOCAL || sameSite(u)) return norm(u)
    try {
      const x = new URL(u)
      return norm(origin + x.pathname + x.search)
    } catch {
      return u
    }
  }
  const pages = new Set([norm(home.url)])
  const given = String(opt('pages', '') || '').split(',').map((s) => s.trim()).filter(Boolean)
  for (const p of given) pages.add(norm(new URL(p, origin).href))
  for (const p of BASE_PATHS) pages.add(norm(new URL(p, origin).href))
  const smLocs = [...new Set(sm.urls.map((u) => toLocal(u.loc)))]
  const inSitemap = new Set(smLocs)
  const lastmods = new Map(sm.urls.filter((u) => u.lastmod).map((u) => [toLocal(u.loc), u.lastmod]))
  // template page groups (/tools/*, /vs/*): sample a few of each of the largest
  // so their pages can be compared with one another
  const tplGroups = templateGroups(smLocs)
  if (MAX >= 10) for (const g of tplGroups.slice(0, 3)) for (const u of spread(g.urls, 3)) if (pages.size < MAX) pages.add(u)
  if (smLocs.length) {
    const step = Math.max(1, smLocs.length / Math.max(1, MAX - pages.size))
    for (let i = 0; i < smLocs.length && pages.size < MAX; i += step) pages.add(smLocs[Math.floor(i)])
  }

  // crawl: fetch pages, add discovered internal links while under MAX
  const results = []
  const queue = [...pages]
  const queued = new Set(queue)
  while (queue.length && results.length < MAX) {
    const u = queue.shift()
    const r = await get(u)
    const ex = /html/i.test(r.headers['content-type'] || '') || /<html/i.test(r.body.slice(0, 1000)) ? extract(r.body, r.finalUrl) : null
    results.push({ url: u, finalUrl: r.finalUrl, status: r.status, error: r.error, chain: r.chain, xRobots: r.headers['x-robots-tag'] || null, contentType: r.headers['content-type'] || null, raw: ex })
    if (ex && !smLocs.length) {
      for (const l of ex.links) {
        if (!l.abs || !sameSite(l.abs) || /nofollow/i.test(l.rel)) continue
        const n = norm(l.abs)
        if (!queued.has(n) && !/\.(png|jpe?g|gif|webp|avif|svg|pdf|zip|ico|xml|txt|json|css|js)$/i.test(new URL(n).pathname)) {
          queued.add(n)
          queue.push(n)
        }
      }
    }
  }

  // render pass
  let renderNote = 'off'
  if (RENDER !== 'off') {
    const pw = await loadPlaywright()
    if (!pw) {
      renderNote = 'Playwright not installed: raw HTML only'
      if (RENDER === 'on') {
        console.error('--render on, but Playwright is not installed.')
        process.exit(2)
      }
    } else {
      let browser
      try {
        browser = await pw.chromium.launch()
        const ctx = await browser.newContext({ userAgent: UA })
        for (const p of results) {
          if (!p.raw || p.status !== 200) continue
          const page = await ctx.newPage()
          try {
            await page.goto(p.finalUrl, { waitUntil: 'networkidle', timeout: TIMEOUT * 2 })
            p.renderedHtml = await page.content()
            p.rendered = extract(p.renderedHtml, p.finalUrl)
          } catch (e) {
            p.renderError = e.message.split('\n')[0]
          }
          await page.close()
        }
        renderNote = 'rendered with Playwright Chromium'
      } catch (e) {
        renderNote = `render failed: ${e.message.split('\n')[0]}`
      } finally {
        await browser?.close()
      }
    }
  }

  // host consolidation and soft 404 (live sites only for host checks)
  if (!LOCAL && base.protocol === 'https:') {
    const http = await get(`http://${base.host}/`)
    if (http.status === 200 && !http.chain.length) add('P1', 'host.http', `http://${base.host}/ serves the site without redirecting to https.`, `http://${base.host}/`)
    const alt = base.hostname.startsWith('www.') ? base.hostname.slice(4) : `www.${base.hostname}`
    const other = await get(`https://${alt}/`)
    if (other.status === 200 && !other.chain.length) add('P2', 'host.duplicate', `Both ${base.hostname} and ${alt} serve the site; one should 301 to the other.`, `https://${alt}/`)
  }
  const probe = await get(`${origin}/seo-check-${Math.random().toString(36).slice(2, 10)}`)
  if (probe.status === 200) {
    const ex = extract(probe.body, probe.finalUrl)
    add('P2', 'soft-404', `A made-up URL returns 200${ex.title ? ` with title "${ex.title}"` : ''} instead of 404. Unknown URLs become indexable duplicates (typical SPA fallback); return a real 404 or noindex the not-found view.`, probe.url)
  }

  // per-page checks
  const titles = new Map()
  const imageCache = new Map()
  let imagesFetched = 0
  const imageStats = { measured: 0, otherHost: 0, skipped: 0 }
  // Weight, format and responsiveness of the page's own images, plus the likely
  // LCP image being lazy-loaded. Only same-site images are downloaded.
  async function checkImages(images, pageUrl) {
    const visible = images.filter((i) => i.abs && !i.hidden && !/^data:/i.test(i.src))
    const first = visible[0]
    if (first && first.loading === 'lazy' && !(Number(first.width) && Number(first.width) < 100))
      add('P2', 'img.lcp-lazy', `The first image on the page (${first.src.slice(0, 80)}) has loading="lazy". If it's the largest thing above the fold (the LCP element), lazy-loading delays it; load it eagerly, with fetchpriority="high".`, pageUrl)
    const heavy = []
    const legacy = []
    const fixedWide = []
    for (const i of visible.slice(0, 12)) {
      if (!sameSite(i.abs)) {
        imageStats.otherHost++
        continue
      }
      if (!imageCache.has(i.abs)) {
        if (imagesFetched >= MAX_IMAGES) {
          imageStats.skipped++
          continue
        }
        imagesFetched++
        imageCache.set(i.abs, await fetchImage(i.abs, { ua: UA, timeout: TIMEOUT }))
      }
      const img = imageCache.get(i.abs)
      if (!img || img.status !== 200) continue
      imageStats.measured++
      const kb = Math.round(img.bytes / 1024)
      const svg = /svg/i.test(img.type)
      if (!svg && img.bytes > 200 * 1024) heavy.push({ src: i.src, kb })
      if (/jpe?g|png|gif|bmp/i.test(img.type) && img.bytes > 100 * 1024) legacy.push({ src: i.src, kb, type: img.type.split(';')[0] })
      if (!svg && img.size?.width >= 1000 && !i.srcset && !i.inPicture) fixedWide.push({ src: i.src, w: img.size.width })
    }
    const ex = (xs, f) => xs.slice(0, 3).map(f).join(', ') + (xs.length > 3 ? ' …' : '')
    if (heavy.length) add(heavy.some((h) => h.kb > 1024) ? 'P2' : 'P3', 'img.heavy', `${heavy.length} image(s) over 200 KB: ${ex(heavy.sort((a, b) => b.kb - a.kb), (h) => `${h.src.slice(0, 60)} (${h.kb} KB)`)}. Compress or resize them.`, pageUrl)
    if (legacy.length) add('P3', 'img.format', `${legacy.length} JPEG/PNG/GIF image(s) over 100 KB: ${ex(legacy, (h) => `${h.src.slice(0, 60)} (${h.type}, ${h.kb} KB)`)}. WebP or AVIF is usually far smaller at the same quality.`, pageUrl)
    if (fixedWide.length) add('P3', 'img.srcset', `${fixedWide.length} image(s) at least 1000 px wide with no srcset or <picture>: ${ex(fixedWide, (h) => `${h.src.slice(0, 60)} (${h.w} px)`)}. Phones download the full size.`, pageUrl)
  }
  const sitePhones = new Map() // phone digits -> pages showing it
  const descs = new Map()
  const byUrl = new Map(results.map((p) => [p.finalUrl, p]))
  for (const p of results) {
    const listed = inSitemap.has(p.url)
    if (p.status !== 200) {
      add(listed ? 'P1' : 'P2', 'page.status', `${listed ? 'Sitemap URL' : 'Page'} answers ${p.status || p.error}.`, p.url)
      continue
    }
    if (p.chain.length) {
      if (listed) add('P2', 'sitemap.redirect', `Sitemap lists a URL that redirects (${p.chain.map((c) => c.status).join(' → ')} → ${p.finalUrl}); list the final URL.`, p.url)
      else if (p.chain.length > 1) add('P2', 'page.redirect-chain', `${p.chain.length} redirect hops to ${p.finalUrl}.`, p.url)
    }
    const d = p.raw
    if (!d) continue
    const r = p.rendered
    const robotsVal = [d.robots, p.xRobots].filter(Boolean).join(', ')
    if (isNoindex(robotsVal)) {
      if (listed) add('P1', 'page.noindex-in-sitemap', `Page is noindex (${robotsVal}) but listed in the sitemap.`, p.url)
      else add('P3', 'page.noindex', `Page is noindex (${robotsVal}); confirm that is intended.`, p.url)
      continue
    }
    if (r && !isNoindex(d.robots) && isNoindex(r.robots)) add('P2', 'render.noindex', 'Raw HTML is indexable but JavaScript adds noindex: Google may index the shell before it renders.', p.url)

    // indexed, but kept out of AI answers
    p.aiLimits = aiLimits([...d.robotsMetas, ...(r?.robotsMetas || [])], p.xRobots)
    if (p.aiLimits.google) add('P2', 'ai.nosnippet', `${p.aiLimits.google} lets Google index the page but stops its text being used in AI Overviews and AI Mode, and removes its search snippet. Fine if intended.`, p.url)
    if (p.aiLimits.bing === 'noarchive') add('P3', 'ai.copilot-noarchive', 'noarchive keeps the page out of Copilot and Bing AI answers (it still ranks in Bing). Fine if intended.', p.url)
    if (p.aiLimits.bing === 'nocache') add('P3', 'ai.copilot-nocache', 'nocache limits Copilot and Bing AI answers to the page\'s URL, title and snippet. Fine if intended.', p.url)

    const title = d.title || r?.title
    if (!title) add('P1', 'title.missing', 'No <title>.', p.url)
    else {
      if (!d.title && r?.title) add('P2', 'title.js-only', `Title "${r.title}" only exists after JavaScript runs; crawlers that do not render (most AI bots, link previews) see none.`, p.url)
      if (title.length > 65) add('P3', 'title.long', `Title is ${title.length} characters and will be cut off in results: "${title}".`, p.url)
      if (title.length < 15) add('P3', 'title.short', `Title is only ${title.length} characters: "${title}".`, p.url)
      titles.set(title, [...(titles.get(title) || []), p.url])
    }
    if (d.titleCount > 1) add('P2', 'title.multiple', `${d.titleCount} <title> elements in the raw HTML.`, p.url)
    if (r?.title && d.title && r.title !== d.title) add('P3', 'title.changes', `JavaScript changes the title from "${d.title}" to "${r.title}"; non-rendering crawlers see the first.`, p.url)

    const desc = d.description ?? r?.description
    if (!desc) add('P2', 'description.missing', 'No meta description.', p.url)
    else {
      if (d.description == null && r?.description) add('P3', 'description.js-only', 'Meta description only exists after JavaScript runs.', p.url)
      if (desc.length > 160) add('P3', 'description.long', `Meta description is ${desc.length} characters (about 160 show).`, p.url)
      if (desc.length < 50) add('P3', 'description.short', `Meta description is only ${desc.length} characters.`, p.url)
      descs.set(desc, [...(descs.get(desc) || []), p.url])
    }

    const canon = d.canonicals.length ? d.canonicals : r?.canonicals || []
    if (!canon.length) add('P2', 'canonical.missing', 'No rel=canonical.', p.url)
    else if (new Set(canon).size > 1) add('P1', 'canonical.conflict', `Conflicting canonicals: ${[...new Set(canon)].join(' | ')}.`, p.url)
    else {
      if (!d.canonicals.length) add('P2', 'canonical.js-only', 'rel=canonical only exists after JavaScript runs; Google may pick its own canonical first.', p.url)
      if (r?.canonicals?.length && d.canonicals.length && r.canonicals[0] !== d.canonicals[0]) add('P1', 'canonical.changes', `Raw canonical ${d.canonicals[0]} differs from rendered ${r.canonicals[0]}.`, p.url)
      if (!/^https?:\/\//i.test(canon[0])) add('P3', 'canonical.relative', `Canonical is relative ("${canon[0]}"); use an absolute URL.`, p.url)
      let target
      try {
        target = new URL(canon[0], p.finalUrl).href
      } catch {}
      if (target) {
        const t = toLocal(target)
        if (norm(t) !== norm(p.finalUrl)) {
          if (LOCAL && !sameSite(target)) {
            // production canonical on a local build: compare paths only
            if (new URL(target).pathname !== new URL(p.finalUrl).pathname) add('P3', 'canonical.other', `Canonicalised to another page: ${target}. Fine for duplicates; wrong for a page that should rank.`, p.url)
          } else {
            const tr = await get(t)
            const tex = tr.status === 200 ? extract(tr.body, tr.finalUrl) : null
            if (tr.status !== 200 || tr.chain.length) add('P1', 'canonical.bad-target', `Canonical ${target} answers ${tr.chain.length ? `a redirect to ${tr.finalUrl}` : tr.status || tr.error}.`, p.url)
            else if (tex && isNoindex([tex.robots, tr.headers['x-robots-tag']].join(','))) add('P1', 'canonical.noindex-target', `Canonical ${target} is noindex.`, p.url)
            else add('P3', 'canonical.other', `Canonicalised to another page: ${target}. Fine for duplicates; wrong for a page that should rank.`, p.url)
          }
        }
      }
    }

    const view = r || d
    if (!d.lang && !r?.lang) add('P2', 'html.lang', 'No lang attribute on <html>.', p.url)
    if (!d.viewport) add('P1', 'html.viewport', 'No viewport meta tag: the page is not mobile-friendly for mobile-first indexing.', p.url)
    if (!view.h1.length) add('P2', 'h1.missing', 'No <h1>.', p.url)
    if (view.h1.length > 1) add('P3', 'h1.multiple', `${view.h1.length} <h1> elements: ${view.h1.slice(0, 3).map((t) => `"${t}"`).join(', ')}.`, p.url)
    for (let i = 1; i < view.headings.length; i++) {
      if (view.headings[i].level - view.headings[i - 1].level > 1) {
        add('P3', 'headings.skip', `Heading level jumps from h${view.headings[i - 1].level} to h${view.headings[i].level} ("${view.headings[i].text}").`, p.url)
        break
      }
    }
    if (r && d.words < 50 && r.words >= 150) add('P2', 'render.content-js-only', `The raw HTML has ${d.words} words; the rendered page has ${r.words}. Google renders later, but AI crawlers and link previews do not run JavaScript and see an empty shell. Prerender or server-render public pages.`, p.url)
    else if (!r && d.words < 50) add('P3', 'content.thin-raw', `Raw HTML has only ${d.words} words (no render pass ran to compare).`, p.url)

    const noAlt = view.images.filter((i) => i.alt === null && i.role !== 'presentation' && !i.hidden)
    if (noAlt.length) add('P2', 'img.alt', `${noAlt.length} image(s) without an alt attribute (e.g. ${noAlt[0].src.slice(0, 80)}).`, p.url)
    const noDim = view.images.filter((i) => !i.width || !i.height)
    if (noDim.length) add('P3', 'img.dimensions', `${noDim.length} image(s) without width and height (layout shift).`, p.url)
    await checkImages(view.images, p.url)

    const ld = [...d.jsonld, ...(r?.jsonld || [])]
    for (const j of ld.filter((j) => !j.ok)) add('P1', 'jsonld.invalid', `JSON-LD block does not parse: ${j.error}.`, p.url)
    p.schemaTypes = [...new Set(ld.flatMap((j) => j.types || []))]
    const ldAll = ld.flatMap((j) => j.nodes || [])
    for (const f of commerceFindings(ldAll)) add(f.sev, f.id, f.msg, p.url)
    for (const n of phones(view.links, ldAll)) sitePhones.set(n, [...(sitePhones.get(n) || []), p.url])

    // social cards: raw HTML only, since link-preview scrapers never run JavaScript
    const soc = parseSocial(cache.get(p.url)?.body || '', p.finalUrl)
    const firstImg = soc.og.images[0]?.url
    let img = null
    if (firstImg) {
      const key = toLocal(firstImg)
      if (!imageCache.has(key)) imageCache.set(key, await fetchImage(key, { timeout: TIMEOUT }))
      img = imageCache.get(key)
    }
    socialFindings(soc, img, (sev, id, msg) => add(sev, id, msg, p.url), { rendered: p.renderedHtml ? parseSocial(p.renderedHtml, p.finalUrl) : null, pageIsHttps: /^https:/.test(p.finalUrl) })
    p.social = { title: soc.og.title || soc.title, description: soc.og.description || soc.description, image: firstImg || null, imageSize: img?.size ? `${img.size.width}×${img.size.height}` : null, twitterCard: soc.twitter.card }
    if (d.mixed.length) add('P2', 'mixed-content', `${d.mixed.length} http:// resource(s) on an https page (e.g. ${d.mixed[0]}).`, p.url)

    const hl = d.hreflang.length ? d.hreflang : r?.hreflang || []
    if (hl.length) {
      for (const h of hl) if (!VALID_LANG.test(h.lang) || /-uk$/i.test(h.lang)) add('P2', 'hreflang.code', `Invalid hreflang code "${h.lang}" (use ISO 639-1 language plus optional ISO 3166-1 region, e.g. en-GB).`, p.url)
      if (!hl.some((h) => h.href && norm(toLocal(h.href)) === norm(p.finalUrl))) add('P2', 'hreflang.self', 'hreflang set does not include the page itself.', p.url)
      for (const h of hl) {
        if (!h.href || h.lang === 'x-default') continue
        const other = byUrl.get(norm(toLocal(h.href)))
        const ohl = other ? (other.raw?.hreflang.length ? other.raw.hreflang : other.rendered?.hreflang || []) : null
        if (ohl && !ohl.some((x) => x.href && norm(toLocal(x.href)) === norm(p.finalUrl))) add('P1', 'hreflang.return', `${h.href} (${h.lang}) does not link back with hreflang; Google ignores the pair.`, p.url)
      }
    }
  }
  // programmatic pages: how alike the sampled pages of each template group are
  const viewText = (p) => (p.rendered || p.raw)?.text || ''
  const okPages = results.filter((p) => p.status === 200 && p.raw)
  const siteChrome = okPages.length ? chrome(viewText(okPages[0]), okPages.slice(1).map(viewText)) : new Set()
  const templates = tplGroups.map((g) => {
    const inGroup = new Set(g.urls)
    const m = measureGroup(okPages.filter((p) => inGroup.has(p.url)).map((p) => ({ url: p.url, text: viewText(p) })), siteChrome)
    return { pattern: g.pattern, urls: g.urls, count: g.urls.length, share: +(g.urls.length / smLocs.length).toFixed(2), comparison: g.comparison, ...m }
  })
  for (const f of templateFindings(templates)) add(f.sev, f.id, f.msg, f.url)
  if (sitePhones.size > 1) add('P3', 'local.phone-mismatch', `${sitePhones.size} different phone numbers across the site (${[...sitePhones].slice(0, 4).map(([n, us]) => `${n} on ${us.length} page(s)`).join(', ')}). Fine for separate departments or locations; otherwise use one number everywhere, the same as the Google Business Profile.`, [...sitePhones.values()][0][0])
  for (const [t, us] of titles) if (us.length > 1) add('P2', 'title.duplicate', `${us.length} pages share the title "${t}": ${us.slice(0, 4).join(', ')}${us.length > 4 ? ' …' : ''}.`, us[0])
  for (const [t, us] of descs) if (us.length > 1) add('P2', 'description.duplicate', `${us.length} pages share one meta description: ${us.slice(0, 4).join(', ')}${us.length > 4 ? ' …' : ''}.`, us[0])

  // link graph: click depth from the home page and sitemap URLs nothing links to
  const graph = CRAWL > 0 ? await crawlGraph(home, inSitemap) : null

  // URL hygiene and http:// links, over every internal URL seen
  const seenUrls = new Set()
  const httpLinks = new Map()
  for (const p of results) for (const l of [...(p.raw?.links || [])]) {
    if (!l.abs) continue
    try {
      const u = new URL(l.abs)
      const sameHost = u.hostname.replace(/^www\./, '') === base.hostname.replace(/^www\./, '')
      if (sameHost && u.protocol === 'http:' && base.protocol === 'https:') httpLinks.set(l.abs, p.url)
      if (sameSite(l.abs)) seenUrls.add(norm(l.abs))
    } catch {}
  }
  if (httpLinks.size) add('P3', 'links.http', `${httpLinks.size} internal link(s) use http:// (a redirect hop on every click; link to https): ${[...httpLinks.keys()].slice(0, 4).join(', ')}.`, [...httpLinks.values()][0])
  for (const u of [...inSitemap].map((x) => norm(x))) seenUrls.add(u)
  const hygiene = { upper: [], underscore: [], params: [], long: [], doubleSlash: [] }
  for (const u of seenUrls) {
    const x = new URL(u)
    if (/[A-Z]/.test(x.pathname)) hygiene.upper.push(u)
    if (/_/.test(x.pathname)) hygiene.underscore.push(u)
    if (x.search && !/^\?(page|p)=\d+$/.test(x.search)) hygiene.params.push(u)
    if (u.length > 115) hygiene.long.push(u)
    if (/\/\//.test(x.pathname)) hygiene.doubleSlash.push(u)
  }
  const list = (a) => `${a.slice(0, 4).join(', ')}${a.length > 4 ? ` … (${a.length})` : ''}`
  if (hygiene.upper.length) add('P3', 'url.uppercase', `URLs with capital letters (paths are case-sensitive, so /About and /about become two pages): ${list(hygiene.upper)}.`)
  if (hygiene.underscore.length) add('P3', 'url.underscore', `URLs with underscores; Google treats hyphens as word separators, not underscores: ${list(hygiene.underscore)}.`)
  if (hygiene.params.length) add('P3', 'url.params', `Internal links or sitemap URLs with query parameters (each variant can be crawled as its own page; canonicalise or drop them): ${list(hygiene.params)}.`)
  if (hygiene.long.length) add('P3', 'url.long', `Very long URLs (over 115 characters): ${list(hygiene.long)}.`)
  if (hygiene.doubleSlash.length) add('P3', 'url.double-slash', `URLs with // in the path: ${list(hygiene.doubleSlash)}.`)
  const paths = [...seenUrls].map((u) => new URL(u).pathname).filter((p) => p !== '/' && !/\.[a-z0-9]+$/i.test(p))
  const withSlash = paths.filter((p) => p.endsWith('/')).length
  if (withSlash && withSlash < paths.length) add('P3', 'url.trailing-slash', `Trailing slashes are mixed (${withSlash} of ${paths.length} paths end in /). Pick one style and redirect the other, or each page has two URLs.`)

  // internal link status
  const linkTargets = new Map()
  for (const p of results) for (const l of [...(p.raw?.links || []), ...(p.rendered?.links || [])]) {
    if (!l.abs || !sameSite(l.abs) || !/^https?:/.test(l.abs)) continue
    const n = norm(l.abs)
    if (!linkTargets.has(n)) linkTargets.set(n, p.url)
  }
  let checkedLinks = 0
  const unreachable = []
  for (const [u, from] of linkTargets) {
    if (checkedLinks >= MAX_LINKS) break
    checkedLinks++
    const r = await get(u)
    if (r.status === 0) unreachable.push(`${u} (${r.error})`)
    else if (r.status >= 400) add('P2', 'links.broken', `Internal link to ${u} answers ${r.status}.`, from)
    else if (r.chain.length && r.chain[0].status === 302) add('P3', 'links.temp-redirect', `Internal link to ${u} goes through a 302; link to ${r.finalUrl} directly.`, from)
  }
  const jsOnlyNav = results.filter((p) => p.raw && p.rendered && p.raw.links.length === 0 && p.rendered.links.length > 0)
  if (jsOnlyNav.length) add('P3', 'links.js-only', `${jsOnlyNav.length} page(s) have no <a href> links until JavaScript runs.`, jsOnlyNav[0].url)

  // icons: Google shows the favicon beside the site in results; browsers,
  // home screens and some link previews use the rest
  const iconInfo = await checkIcons(home, robots)

  // llms.txt: reported, never graded
  const llms = await get(`${origin}/llms.txt`, { accept: 'text/plain,text/markdown,*/*;q=0.5' })
  const llmsInfo = { status: llms.status, present: llms.status === 200 && !/<html/i.test(llms.body.slice(0, 300)) }

  // agents: is there a Markdown version for agents, and does the server treat
  // AI fetchers like everyone else? Reported; only a block robots.txt doesn't
  // ask for is graded.
  const agents = await checkAgents(home, matrix)

  // redirects after a migration: every old URL given, one at a time
  let redirects = null
  if (redirectList) {
    redirects = { listed: redirectList.length, checked: 0, ok: 0, unreachable: [], problems: [] }
    for (const e of redirectList.slice(0, 2000)) {
      const entry = { old: new URL(e.old, origin).href, expect: e.expect ? new URL(e.expect, origin).href : null }
      const res = await get(entry.old)
      if (res.status === 0 && !res.chain.length) {
        redirects.unreachable.push(entry.old)
        continue
      }
      redirects.checked++
      let target = null
      if (res.status === 200 && res.chain.length && res.body) {
        const ex = extract(res.body, res.finalUrl)
        target = { noindex: isNoindex([ex.robots, res.headers['x-robots-tag']].filter(Boolean).join(', ')), canonical: ex.canonicals[0] || null }
      }
      const found = gradeRedirect(entry, res, target, { origin, local: LOCAL })
      if (!found.length) redirects.ok++
      for (const f of found) {
        add(f.sev, f.id, f.msg, entry.old)
        redirects.problems.push({ old: entry.old, expect: entry.expect, final: res.finalUrl, status: res.status, hops: res.chain.map((h) => h.status), ...f })
      }
    }
    if (redirectList.length > 2000) redirects.capped = 2000
  }

  // prompts: the page and passage closest to each question. Raw HTML first, since
  // AI crawlers don't run JavaScript; a page whose text needs it is marked.
  let promptMatches = null
  if (prompts) {
    const readable = results.filter((p) => p.status === 200 && p.raw && !isNoindex([p.raw.robots, p.rendered?.robots, p.xRobots].filter(Boolean).join(', ')))
    const view = (p, d) => ({ url: p.finalUrl, title: d.title || '', passages: d.passages })
    const needsJs = new Set(readable.filter((p) => p.rendered && p.raw.words < 50 && p.rendered.words >= 150).map((p) => p.finalUrl))
    const unique = [...new Map(readable.map((p) => [p.finalUrl, view(p, needsJs.has(p.finalUrl) ? p.rendered : p.raw)])).values()]
    promptMatches = matchPrompts(prompts, unique).map((m) => ({ ...m, matches: m.matches.map((x) => ({ ...x, needsJavaScript: needsJs.has(x.url) })) }))
  }

  const pagesOut = results.map((p) => ({
    url: p.url,
    finalUrl: p.finalUrl,
    status: p.status,
    redirects: p.chain.length,
    inSitemap: inSitemap.has(p.url),
    lastmod: lastmods.get(p.url) || null,
    title: p.raw?.title ?? null,
    renderedTitle: p.rendered?.title ?? null,
    description: p.raw?.description ?? null,
    canonical: p.raw?.canonicals?.[0] ?? p.rendered?.canonicals?.[0] ?? null,
    robots: [p.raw?.robots, p.xRobots].filter(Boolean).join(', ') || null,
    h1: (p.rendered || p.raw)?.h1 ?? [],
    wordsRaw: p.raw?.words ?? null,
    wordsRendered: p.rendered?.words ?? null,
    schemaTypes: p.schemaTypes || [],
    social: p.social || null,
    aiLimits: p.aiLimits || null,
    hreflang: (p.raw?.hreflang.length ? p.raw.hreflang : p.rendered?.hreflang) || [],
    renderError: p.renderError,
  }))

  // drift: what regressed since the baseline run
  let drift = null
  if (baseline) {
    drift = compareRuns(baseline, { pages: pagesOut, crawlers: matrix, sitemaps: { urlCount: sm.urls.length }, robots: robotsInfo, findings })
    for (const f of drift.findings) add(f.sev, f.id, f.msg, f.url)
  }

  // score: one deduction per kind of problem, not per page, so one template bug
  // doesn't swamp everything. A gauge of this run's checks, not a ranking prediction.
  const W = { P1: 12, P2: 4, P3: 1 }
  const kinds = new Map()
  for (const f of findings) if (!kinds.has(f.id) || W[f.sev] > W[kinds.get(f.id)]) kinds.set(f.id, f.sev)
  const score = Math.max(0, 100 - [...kinds.values()].reduce((s, sev) => s + W[sev], 0))
  if (drift) drift.score.after = score

  const order = { P1: 0, P2: 1, P3: 2 }
  findings.sort((a, b) => order[a.sev] - order[b.sev] || a.id.localeCompare(b.id))
  const counts = { P1: 0, P2: 0, P3: 0 }
  findings.forEach((f) => counts[f.sev]++)

  const result = {
    tool: `seo-check ${VERSION}`,
    startedAt,
    url: base.href,
    local: LOCAL,
    render: renderNote,
    score,
    counts,
    robots: { ...robotsInfo, sitemaps: robots.sitemaps },
    crawlers: matrix.map(({ agent, kind, allowed, rule }) => ({ agent, kind, allowed, rule })),
    sitemaps: { files: sm.files, errors: sm.errors, urlCount: sm.urls.length },
    llmsTxt: llmsInfo,
    agents,
    icons: iconInfo,
    pages: pagesOut,
    linksChecked: checkedLinks,
    images: imageStats,
    templates: templates.map(({ urls, ...t }) => t),
    redirects,
    prompts: promptMatches,
    linksUnreachable: unreachable,
    crawl: graph,
    drift,
    findings,
  }

  const md = report(result)
  if (opt('json')) writeFileSync(String(opt('json')), JSON.stringify(result, null, 2))
  if (opt('md')) writeFileSync(String(opt('md')), md)
  console.log(md)
  process.exit(counts.P1 ? 1 : 0)
}

// AI fetchers' user agents, as the operators document them (short forms are
// enough for user-agent matching).
const AGENT_UAS = [
  ['OAI-SearchBot', 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot'],
  ['ChatGPT-User', 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot'],
  ['Claude-User', 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; Claude-User/1.0; +Claude-User@anthropic.com'],
  ['PerplexityBot', 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot'],
]
const CHALLENGE = /cf-chl|challenge-platform|just a moment\.\.\.|attention required|vercel security checkpoint|captcha/i

async function checkAgents(home, matrix) {
  const out = { markdown: null, markdownLink: null, probes: [] }
  const md = await get(home.finalUrl, { accept: 'text/markdown, text/html;q=0.5' })
  if (md.status === 200 && /text\/markdown/i.test(md.headers['content-type'] || '')) out.markdown = 'served for Accept: text/markdown'
  const link = tags((home.body.match(/<head\b[\s\S]*?<\/head\s*>/i) || [''])[0], 'link').find((a) => /alternate/i.test(a.rel || '') && /text\/markdown/i.test(a.type || ''))
  if (link) out.markdownLink = link.href || ''
  if (home.status !== 200) return out
  for (const [agent, ua] of AGENT_UAS) {
    const r = await get(home.finalUrl, { ua })
    const challenged = r.status === 200 && CHALLENGE.test(r.body.slice(0, 5000))
    const blocked = (r.status >= 400 && r.status !== 404) || r.status === 0 || challenged
    out.probes.push({ agent, status: r.status, challenged })
    const allowed = matrix.find((c) => c.agent === agent)?.allowed !== false
    if (blocked && allowed) add('P3', 'agents.blocked', `robots.txt allows ${agent}, but a request with its user agent got ${challenged ? 'a bot challenge page' : r.status || r.error}. A firewall or bot protection may be blocking it; real crawlers come from verified IP ranges, so confirm in the host's bot settings.`, home.finalUrl)
  }
  return out
}

// Breadth-first walk over raw-HTML <a href> links, as a crawler that doesn't run
// JavaScript would. Click depth is the shortest path from the home page.
async function crawlGraph(home, inSitemap) {
  const depth = new Map([[norm(home.finalUrl), 0]])
  const queue = [norm(home.finalUrl)]
  const meta = new Map() // url -> { title, h1 }
  const edges = new Map() // target -> Map(source -> anchor texts)
  const outCount = new Map()
  let pages = 0
  while (queue.length && pages < CRAWL) {
    const u = queue.shift()
    const r = await get(u)
    pages++
    if (r.status !== 200 || !/html/i.test(r.headers['content-type'] || '')) continue
    const d = depth.get(u)
    const ex = extract(r.body, r.finalUrl)
    meta.set(u, { title: ex.title, h1: ex.h1[0] || null })
    const targets = new Set()
    for (const l of ex.links) {
      if (!l.abs || !sameSite(l.abs) || /nofollow/i.test(l.rel)) continue
      const n = norm(l.abs)
      if (/\.(png|jpe?g|gif|webp|avif|svg|pdf|zip|ico|xml|txt|json|css|js)$/i.test(new URL(n).pathname)) continue
      if (n !== u) {
        targets.add(n)
        const from = edges.get(n) || new Map()
        from.set(u, [...(from.get(u) || []), l.text].slice(0, 5))
        edges.set(n, from)
      }
      if (depth.has(n)) continue
      depth.set(n, d + 1)
      queue.push(n)
    }
    outCount.set(u, targets.size)
  }
  const capped = queue.length > 0
  const deep = [...depth].filter(([, d]) => d > 3).map(([u, d]) => `${u} (${d})`)
  const orphans = [...inSitemap].filter((u) => !depth.has(norm(u)))
  const url = home.finalUrl
  if (pages <= 1 && depth.size <= 1) add('P2', 'crawl.no-links', 'The home page has no internal <a href> links in its served HTML, so crawlers that don\'t run JavaScript can\'t reach any other page from it.', url)
  else {
    if (deep.length) add('P3', 'crawl.deep', `${deep.length} page(s) are more than 3 clicks from the home page: ${deep.slice(0, 4).join(', ')}${deep.length > 4 ? ' …' : ''}. Link them from a hub or the home page.`, url)
    if (orphans.length) {
      if (capped) add('P3', 'crawl.not-reached', `${orphans.length} sitemap URL(s) weren't reached within ${CRAWL} pages (raise --crawl to tell orphans from deep pages): ${orphans.slice(0, 4).join(', ')}${orphans.length > 4 ? ' …' : ''}.`, url)
      else add('P2', 'crawl.orphan', `${orphans.length} sitemap URL(s) aren't linked from any page reachable from the home page (orphans): ${orphans.slice(0, 4).join(', ')}${orphans.length > 4 ? ' …' : ''}. Link each from a related page.`, url)
    }
  }

  // Inbound links per page. A link on most crawled pages is navigation (header,
  // footer); the rest are contextual, the links that say what a page is about.
  const fetched = [...meta.keys()]
  const siteWide = new Set([...edges].filter(([, from]) => fetched.length >= 5 && from.size >= fetched.length * 0.8).map(([t]) => t))
  const nodes = fetched.map((u) => {
    const from = edges.get(u) || new Map()
    const anchors = new Map()
    for (const texts of from.values()) for (const t of texts) if (t) anchors.set(t, (anchors.get(t) || 0) + 1)
    return {
      url: u,
      depth: depth.get(u),
      inSitemap: inSitemap.has(u),
      title: meta.get(u).title,
      h1: meta.get(u).h1,
      inbound: from.size,
      contextual: siteWide.has(u) ? null : from.size,
      outbound: outCount.get(u) || 0,
      navigation: siteWide.has(u),
      anchors: [...anchors].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([t]) => t),
      from: [...from.keys()].slice(0, 20),
    }
  })
  if (!capped && fetched.length >= 5) {
    const thin = nodes.filter((n) => n.depth > 0 && !n.navigation && n.inbound <= 1)
    if (thin.length) add('P3', 'links.few-inbound', `${thin.length} page(s) have at most one internal link pointing at them: ${thin.slice(0, 4).map((n) => n.url).join(', ')}${thin.length > 4 ? ' …' : ''}. Link each from related pages with descriptive anchor text.`, url)
  }
  const GENERIC = /^(click here|here|read more|more|learn more|link|this|this page|continue|details|go|see more)$/i
  const generic = []
  for (const [t, from] of edges) for (const [s, texts] of from) if (texts.some((x) => GENERIC.test(x.trim()))) generic.push(`${s} → ${t}`)
  if (generic.length) add('P3', 'links.generic-anchor', `${generic.length} internal link(s) use anchor text that says nothing about the target ("read more", "click here"): ${generic.slice(0, 3).join(', ')}${generic.length > 3 ? ' …' : ''}.`, url)

  return { pages, limit: CRAWL, capped, maxDepth: Math.max(...depth.values()), orphans, deep: deep.length, nodes }
}

async function checkIcons(home, robots) {
  const html = (home.body || '').replace(/<!--[\s\S]*?-->/g, ' ')
  const head = (html.match(/<head\b[\s\S]*?<\/head\s*>/i) || [html])[0]
  const links = tags(head, 'link').map((a) => ({ ...a, rels: (a.rel || '').toLowerCase().split(/\s+/) }))
  const metas = tags(head, 'meta')
  const abs = (h) => new URL(h, home.finalUrl).href
  const info = { favicons: [], appleTouchIcon: null, manifest: null, themeColor: null }
  const url = home.finalUrl
  const declared = links.filter((l) => l.rels.includes('icon') && l.href)
  const candidates = declared.length ? declared.map((l) => abs(l.href)) : [`${origin}/favicon.ico`]
  for (const u of candidates) {
    const img = await fetchImage(toLocalUrl(u), { ua: UA, timeout: TIMEOUT })
    const entry = { url: u, declared: declared.length > 0, status: img.status, size: img.size ? `${img.size.width ?? 'any'}×${img.size.height ?? 'any'}` : null, type: img.size?.type || null, isImage: !!img.size || /^image\//i.test(img.type || '') }
    info.favicons.push(entry)
    if (img.status === 200 && img.size && img.size.width && img.size.height && img.size.width !== img.size.height) add('P2', 'icons.favicon-not-square', `Favicon ${u} is ${img.size.width}×${img.size.height}; Google only shows square favicons.`, url)
    if (img.status && img.status !== 200 && declared.length) add('P2', 'icons.favicon-broken', `Declared favicon ${u} answers ${img.status}.`, url)
    try {
      const path = new URL(u).pathname
      if (sameSite(u) && !robotsAllows(robots, 'Googlebot-Image', path).allowed) add('P2', 'icons.favicon-blocked', `robots.txt blocks ${path} for Google's image crawler, so Google can't show the favicon.`, url)
    } catch {}
  }
  const ok = info.favicons.filter((f) => f.status === 200 && f.isImage)
  if (!ok.length) add('P2', 'icons.favicon-missing', `No favicon found (${declared.length ? 'declared icons fail to load' : 'no <link rel="icon"> and /favicon.ico is missing or not an image'}); search results and tabs show a generic globe. The brand-kit plugin's icons skill makes a full set.`, url)
  else {
    const biggest = Math.max(...ok.map((f) => (f.type === 'svg' ? 999 : parseInt(f.size) || 0)))
    if (biggest < 48) add('P3', 'icons.favicon-small', `Largest favicon is ${biggest}px; Google asks for at least 48×48 (a 48px multiple, or SVG).`, url)
  }
  const apple = links.find((l) => l.rels.includes('apple-touch-icon') && l.href)
  info.appleTouchIcon = apple ? abs(apple.href) : null
  if (!apple) add('P3', 'icons.apple-touch', 'No apple-touch-icon (180×180 PNG) for iOS home screens and iMessage link previews.', url)
  const mf = links.find((l) => l.rels.includes('manifest') && l.href)
  if (mf) {
    const r = await get(toLocalUrl(abs(mf.href)), { accept: 'application/manifest+json,application/json,*/*;q=0.5' })
    let data = null
    try {
      data = JSON.parse(r.body)
    } catch {}
    info.manifest = { url: abs(mf.href), status: r.status, valid: !!data }
    if (r.status !== 200 || !data) add('P3', 'icons.manifest-broken', `Web app manifest ${mf.href} ${r.status !== 200 ? `answers ${r.status}` : 'is not valid JSON'}.`, url)
    else {
      const sizes = (data.icons || []).flatMap((i) => String(i.sizes || '').split(/\s+/))
      const missing = ['192x192', '512x512'].filter((s) => !sizes.includes(s) && !sizes.includes('any'))
      if (!data.name && !data.short_name) add('P3', 'icons.manifest-name', 'Web app manifest has no name or short_name.', url)
      if (missing.length) add('P3', 'icons.manifest-icons', `Web app manifest lacks ${missing.join(' and ')} icons (needed for install and Android home screens).`, url)
    }
  }
  const tc = metas.find((m) => (m.name || '').toLowerCase() === 'theme-color')
  info.themeColor = tc ? tc.content : null
  if (!tc) add('P3', 'icons.theme-color', 'No <meta name="theme-color">; mobile browser bars and some link previews (Discord) use it for the accent colour.', url)
  return info
}

function toLocalUrl(u) {
  if (!LOCAL) return u
  try {
    const x = new URL(u)
    return x.origin === origin ? u : origin + x.pathname + x.search
  } catch {
    return u
  }
}

function report(r) {
  const L = []
  L.push(`# seo-check: ${r.url}`, '')
  L.push(`Technical score **${r.score}/100** (this run's checks only; not a ranking prediction) · ${r.counts.P1} P1 · ${r.counts.P2} P2 · ${r.counts.P3} P3`)
  L.push(`${r.pages.length} pages · ${r.sitemaps.urlCount} sitemap URLs · ${r.linksChecked} internal links checked · ${r.render}${r.local ? ' · local build: host, https and www checks skipped' : ''}`, '')
  L.push('## Findings', '')
  if (!r.findings.length) L.push('None.')
  for (const f of r.findings) L.push(`- **${f.sev}** \`${f.id}\` ${f.msg}${f.url ? ` (${f.url})` : ''}`)
  if (r.crawl) L.push('', `Link graph: ${r.crawl.pages} pages reached from the home page${r.crawl.capped ? ` (stopped at --crawl ${r.crawl.limit})` : ''}, deepest ${r.crawl.maxDepth} clicks, ${r.crawl.orphans.length} sitemap URL(s) not linked from any reached page.`)
  if (r.linksUnreachable.length) L.push('', `Not graded: ${r.linksUnreachable.length} internal link(s) could not be fetched from here (network, not necessarily broken): ${r.linksUnreachable.slice(0, 5).join(', ')}${r.linksUnreachable.length > 5 ? ' …' : ''}.`)
  if (r.redirects) {
    const x = r.redirects
    L.push('', '## Redirects', '', `${x.listed} old URL(s) listed${x.capped ? ` (first ${x.capped} checked)` : ''} · ${x.ok} of ${x.checked} redirect correctly · ${x.checked - x.ok} with problems (the \`redirect.*\` findings above)${x.unreachable.length ? ` · ${x.unreachable.length} could not be fetched from here and were not graded` : ''}`)
    if (x.problems.length) {
      L.push('', '| Old URL | Hops | Lands on | Problem |', '| --- | --- | --- | --- |')
      for (const p of x.problems.slice(0, 100)) L.push(`| ${p.old} | ${p.hops.join(' → ') || 'none'} | ${p.final} (${p.status}) | \`${p.id}\` |`)
      if (x.problems.length > 100) L.push('', `… and ${x.problems.length - 100} more in the JSON.`)
    }
  }
  if (r.drift) {
    const d = r.drift
    const regressions = r.findings.filter((f) => f.id.startsWith('drift.'))
    L.push('', '## Drift since the baseline', '')
    L.push(`Baseline: ${d.baseline.url} at ${d.baseline.startedAt || 'unknown time'} · score ${d.score.before ?? '—'} → ${d.score.after} · ${d.pages.compared} page(s) compared · ${regressions.length} regression(s) (the \`drift.*\` findings above) · ${d.changes.length} other change(s)`)
    if (d.pages.notChecked.length) L.push('', `Not compared (not fetched this run): ${d.pages.notChecked.slice(0, 10).join(', ')}${d.pages.notChecked.length > 10 ? ' …' : ''}.`)
    if (d.kinds.new.length) L.push('', `New kinds of finding: ${d.kinds.new.map((k) => `\`${k}\``).join(', ')}.`)
    if (d.kinds.fixed.length) L.push('', `Gone since the baseline: ${d.kinds.fixed.map((k) => `\`${k}\``).join(', ')}.`)
    if (d.changes.length) {
      const cell = (v) => (v == null || v === '' ? '—' : String(v).replace(/\|/g, '\\|').slice(0, 70))
      L.push('', 'Changes to confirm are intended:', '', '| URL | Field | Baseline | Now |', '| --- | --- | --- | --- |')
      for (const c of d.changes.slice(0, 100)) L.push(`| ${c.url} | ${c.field} | ${cell(c.from)} | ${cell(c.to)} |`)
      if (d.changes.length > 100) L.push('', `… and ${d.changes.length - 100} more in the JSON.`)
    }
  }
  if (r.templates?.length) L.push('', `Template page groups: ${r.templates.map((t) => `${t.pattern} ${t.count} URLs (${Math.round(t.share * 100)}% of sitemap${t.comparison ? ', comparison pages' : ''})${t.sampled >= 3 ? `, ${t.sampled} sampled ${Math.round(t.similarity * 100)}% alike with ~${t.ownWords} words of their own` : `, ${t.sampled} sampled (3 needed to compare)`}`).join(' · ')}`)
  L.push('', '## Crawler access to /', '', '| Crawler | Kind | Allowed | Rule |', '| --- | --- | --- | --- |')
  for (const c of r.crawlers) L.push(`| ${c.agent} | ${c.kind} | ${c.allowed ? 'yes' : '**no**'} | ${c.rule || '(no matching rule)'} |`)
  if (r.icons) L.push('', `Icons: favicon ${r.icons.favicons.map((f) => `${f.url} (${f.status}${f.size ? `, ${f.size}` : ''})`).join(', ') || 'none'} · apple-touch-icon ${r.icons.appleTouchIcon ? 'yes' : 'no'} · manifest ${r.icons.manifest ? (r.icons.manifest.valid ? 'yes' : 'broken') : 'no'} · theme-color ${r.icons.themeColor || 'none'}`)
  L.push('', `robots.txt: ${r.robots.status} · Sitemap lines: ${r.robots.sitemaps.join(', ') || 'none'} · llms.txt: ${r.llmsTxt.present ? 'present' : 'absent'} (optional; not graded)`)
  if (r.agents) {
    const sig = r.robots.contentSignals || []
    L.push('', `Agents: Content-Signal ${sig.length ? sig.map((s) => `\`${s.value}\` (${s.agents.join(', ')})`).join('; ') : 'none'} · Markdown version ${r.agents.markdown || (r.agents.markdownLink ? `linked (${r.agents.markdownLink})` : 'none')}${r.agents.probes.length ? ` · home page as ${r.agents.probes.map((p) => `${p.agent} ${p.challenged ? 'challenge' : p.status}`).join(', ')}` : ''} (not graded)`)
  }
  if (r.prompts) {
    const cell = (v, n) => (v ? String(v).replace(/\|/g, '\\|').slice(0, n) : '—')
    const pct = (x) => `${Math.round(x * 100)}%`
    L.push('', '## Prompts', '', `The page closest to each prompt among the ${r.pages.length} checked, by the share of the prompt's words in its title and in its best passage. Word overlap, not meaning: read the passage before calling a prompt answered (not graded).`, '')
    L.push('| Prompt | Closest page | Title | Passage | Under heading | Words missing |', '| --- | --- | --- | --- | --- | --- |')
    for (const p of r.prompts) {
      const m = p.matches[0]
      L.push(m ? `| ${cell(p.prompt, 90)} | ${m.url}${m.needsJavaScript ? ' (needs JavaScript)' : ''} | ${pct(m.titleShare)} | ${pct(m.passage.share)} | ${cell(m.passage.heading, 60)} | ${cell(p.missing.join(', '), 80)} |` : `| ${cell(p.prompt, 90)} | none | — | — | — | ${cell(p.missing.join(', '), 80)} |`)
    }
  }
  L.push('', '## Pages', '', '| URL | Status | Title | Words raw / rendered | Canonical | Schema |', '| --- | --- | --- | --- | --- | --- |')
  for (const p of r.pages) {
    const t = (p.title || p.renderedTitle || '').replace(/\|/g, '\\|').slice(0, 60)
    L.push(`| ${p.url} | ${p.status}${p.redirects ? ` (${p.redirects} redirect)` : ''} | ${t || '—'} | ${p.wordsRaw ?? '—'} / ${p.wordsRendered ?? '—'} | ${p.canonical ? (p.canonical === p.finalUrl ? 'self' : p.canonical) : '—'} | ${p.schemaTypes.join(', ') || '—'} |`)
  }
  const sharable = r.pages.filter((p) => p.social)
  if (sharable.length) {
    L.push('', '## Social cards (served HTML)', '', '| URL | Card title | Description | Image | twitter:card |', '| --- | --- | --- | --- | --- |')
    const cell = (v, n) => (v ? String(v).replace(/\|/g, '\\|').slice(0, n) : '—')
    for (const p of sharable) L.push(`| ${p.url} | ${cell(p.social.title, 50)} | ${cell(p.social.description, 60)} | ${p.social.image ? `${cell(p.social.image, 60)}${p.social.imageSize ? ` (${p.social.imageSize})` : ''}` : '—'} | ${p.social.twitterCard || '—'} |`)
  }
  return L.join('\n') + '\n'
}

main().catch((e) => {
  console.error(e)
  process.exit(2)
})
