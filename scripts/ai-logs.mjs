#!/usr/bin/env node
// ai-logs.mjs: what AI crawlers fetched and which visits AI assistants sent, from
// a site's own access logs. Zero-dependency (Node 18+), offline.
//
//   node ai-logs.mjs --logs access.log [--logs access.log.1.gz]
//        [--ranges OpenAI=searchbot.json] [--checker seo.json]
//        [--json out.json] [--md out.md]
//
// Reads the combined log format (nginx, Apache) and JSON logs, one object per
// line or an array (Vercel log drains, Cloudflare Logpush and similar), plain or
// .gz. The report never includes IP addresses or query strings.
//
// User agents can be faked. --ranges takes an operator's published IP list
// ({ "prefixes": [{ "ipv4Prefix": … }] }) and separates its verified requests.

import { createReadStream, readFileSync, writeFileSync } from 'node:fs'
import { createGunzip } from 'node:zlib'
import { createInterface } from 'node:readline'
import { BlockList, isIP } from 'node:net'

const argv = process.argv.slice(2)
const all = (n) => argv.flatMap((a, i) => (a === `--${n}` && argv[i + 1] && !argv[i + 1].startsWith('--') ? [argv[i + 1]] : []))
const opt = (n, d) => all(n)[0] ?? d
const help = argv.includes('--help') || argv.includes('-h')

// kind: search (builds the index answers cite), user (fetches a page because
// someone asked), training.
const BOTS = [
  ['OAI-SearchBot', 'search', 'OpenAI'], ['ChatGPT-User', 'user', 'OpenAI'], ['GPTBot', 'training', 'OpenAI'],
  ['Claude-SearchBot', 'search', 'Anthropic'], ['Claude-User', 'user', 'Anthropic'], ['ClaudeBot', 'training', 'Anthropic'],
  ['PerplexityBot', 'search', 'Perplexity'], ['Perplexity-User', 'user', 'Perplexity'],
  ['Google-Agent', 'user', 'Google'], ['Google-GeminiNotebook', 'user', 'Google'], ['Google-NotebookLM', 'user', 'Google'],
  ['MistralAI-User', 'user', 'Mistral'], ['DuckAssistBot', 'search', 'DuckDuckGo'],
  ['Meta-ExternalAgent', 'training', 'Meta'], ['CCBot', 'training', 'Common Crawl'], ['Bytespider', 'training', 'ByteDance'], ['Amazonbot', 'training', 'Amazon'],
].map(([name, kind, operator]) => ({ name, kind, operator, token: name.toLowerCase() }))
const OPERATORS = [...new Set(BOTS.map((b) => b.operator))]

const ASSISTANTS = [
  ['ChatGPT', /(^|\.)(chatgpt\.com|chat\.openai\.com)$/],
  ['Perplexity', /(^|\.)perplexity\.ai$/],
  ['Claude', /(^|\.)claude\.ai$/],
  ['Gemini', /^gemini\.google\.com$/],
  ['Copilot', /^copilot\.microsoft\.com$/],
]

if (help || !all('logs').length) {
  console.log(`ai-logs.mjs: AI crawler fetches and AI assistant visits from access logs
  --logs FILE           combined-format or JSON log, plain or .gz (repeatable)
  --ranges NAME=FILE    an operator's published IP ranges, to verify its requests
                        (repeatable; NAME is one of ${OPERATORS.join(', ')})
  --checker FILE        a seo-check --json run: lists its sitemap pages no AI search
                        crawler or assistant fetched
  --top N               rows per section (default 25)
  --json FILE           write the result as JSON
  --md FILE             write the report as Markdown`)
  process.exit(help ? 0 : 2)
}
const TOP = Number(opt('top', 25))

// ---------------------------------------------------------------- reading

const COMBINED = /(\S+) \S+ .*?\[([^\]]+)\] "(?:[A-Z]+) (\S+)[^"]*" (\d{3}) \S+(?: "((?:[^"\\]|\\.)*)" "((?:[^"\\]|\\.)*)")?/

const FIELDS = {
  ua: ['useragent', 'http_user_agent', 'clientrequestuseragent', 'user_agent', 'user-agent', 'ua'],
  path: ['path', 'request_uri', 'clientrequesturi', 'clientrequestpath', 'uri', 'url', 'requestpath'],
  status: ['statuscode', 'status', 'edgeresponsestatus', 'status_code', 'responsestatuscode'],
  referer: ['referer', 'referrer', 'http_referer', 'clientrequestreferer'],
  ip: ['clientip', 'remote_addr', 'ip', 'client_ip', 'remote_ip'],
  time: ['timestamp', 'time', 'edgestarttimestamp', 'time_local', 'date', 'ts', '@timestamp'],
}

function fromJson(o) {
  const flat = {}
  const walk = (x) => {
    for (const [k, v] of Object.entries(x)) {
      if (v && typeof v === 'object' && !Array.isArray(v)) walk(v)
      else flat[k.toLowerCase()] ??= Array.isArray(v) ? v[0] : v
    }
  }
  // Vercel puts the request under `proxy`; its fields win over the outer ones
  if (o.proxy && typeof o.proxy === 'object') walk(o.proxy)
  walk(o)
  const out = {}
  for (const [f, keys] of Object.entries(FIELDS)) out[f] = keys.map((k) => flat[k]).find((v) => v != null && v !== '')
  return out.path != null && out.ua != null ? out : null
}

function fromLine(line) {
  const t = line.trim().replace(/,$/, '')
  if (!t || t === '[' || t === ']') return undefined
  if (t.startsWith('{')) {
    try {
      return fromJson(JSON.parse(t))
    } catch {
      return null
    }
  }
  const m = t.match(COMBINED)
  return m && m[6] != null ? { ip: m[1], time: m[2], path: m[3], status: m[4], referer: m[5], ua: m[6] } : null
}

const day = (v) => {
  if (v == null) return null
  let s = v
  if (/^\d+$/.test(String(v))) {
    // seconds, milliseconds or nanoseconds since 1970
    s = Number(v)
    while (s > 1e14) s /= 1000
    if (s < 1e11) s *= 1000
  } else s = String(v).replace(/^(\d{2})\/(\w{3})\/(\d{4}):/, '$1 $2 $3 ')
  const d = new Date(s)
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10)
}

async function* entries(file) {
  let input = createReadStream(file)
  if (/\.gz$/i.test(file)) {
    const raw = input
    input = raw.pipe(createGunzip())
    raw.on('error', (e) => input.destroy(e))
  }
  let first = true
  for await (const line of createInterface({ input, crlfDelay: Infinity })) {
    if (first && /^\uFEFF?\s*\[\s*\{.+\]\s*$/.test(line)) {
      for (const o of JSON.parse(line.replace(/^\uFEFF/, ''))) yield fromJson(o)
    } else {
      const e = fromLine(line)
      if (e !== undefined) yield e
    }
    first = false
  }
}

const ASSET = /\.(css|js|mjs|map|png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|otf|mp4|webm|json|xml|txt|webmanifest)$/i
const parse = (p) => {
  try {
    return new URL(p, 'http://site.invalid')
  } catch {
    return null
  }
}
const hostOf = (u) => {
  try {
    return new URL(u).hostname.toLowerCase()
  } catch {
    return ''
  }
}

// ---------------------------------------------------------------- main

const bump = (m, k, by = 1) => m.set(k, (m.get(k) || 0) + by)
const sorted = (m) => [...m].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])))

async function main() {
  const ranges = new Map()
  for (const r of all('ranges')) {
    const i = r.indexOf('=')
    const operator = OPERATORS.find((o) => o.toLowerCase() === r.slice(0, i).trim().toLowerCase())
    if (i < 1 || !operator) throw new Error(`--ranges needs NAME=FILE, with NAME one of ${OPERATORS.join(', ')}`)
    const list = ranges.get(operator) || new BlockList()
    for (const p of JSON.parse(readFileSync(r.slice(i + 1), 'utf8')).prefixes || []) {
      const [net, bits] = String(p.ipv4Prefix || p.ipv6Prefix || '').split('/')
      const v = isIP(net)
      if (v) list.addSubnet(net, Number(bits ?? (v === 4 ? 32 : 128)), `ipv${v}`)
    }
    ranges.set(operator, list)
  }
  const verify = (bot, ip) => {
    const list = ranges.get(bot.operator)
    const v = isIP(String(ip || ''))
    return !list ? null : v ? list.check(String(ip), `ipv${v}`) : false
  }

  let lines = 0
  let unread = 0
  const days = new Set()
  const bots = new Map()
  const fetched = new Map() // path -> Map(bot -> count), search and user fetchers only
  const errors = new Map()
  const visits = new Map()
  const landings = new Map()
  for (const f of all('logs')) {
    for await (const e of entries(f)) {
      lines++
      if (!e) {
        unread++
        continue
      }
      const d = day(e.time)
      if (d) days.add(d)
      const url = parse(String(e.path))
      if (!url) {
        unread++
        continue
      }
      const path = url.pathname
      const status = Number(e.status) || 0
      const ua = String(e.ua).toLowerCase()
      const bot = BOTS.find((b) => ua.includes(b.token))
      if (bot) {
        const b = bots.get(bot.name) || { ...bot, requests: 0, verified: ranges.has(bot.operator) ? 0 : null, ok: 0, redirect: 0, clientError: 0, serverError: 0, pages: new Set(), last: null }
        bots.set(bot.name, b)
        b.requests++
        const v = verify(bot, e.ip)
        if (v) b.verified++
        if (d && (!b.last || d > b.last)) b.last = d
        // a request that fails verification is somebody else using the name
        if (v === false) continue
        if (status >= 500) b.serverError++
        else if (status >= 400) b.clientError++
        else if (status >= 300) b.redirect++
        else if (status >= 200) b.ok++
        if (status >= 400) {
          const k = `${status} ${path}`
          const x = errors.get(k) || { path, status, requests: 0, bots: new Set() }
          x.requests++
          x.bots.add(bot.name)
          errors.set(k, x)
        } else if (!ASSET.test(path)) {
          b.pages.add(path)
          if (bot.kind !== 'training') {
            if (!fetched.has(path)) fetched.set(path, new Map())
            bump(fetched.get(path), bot.name)
          }
        }
        continue
      }
      if (/bot\b|crawl|spider|slurp/.test(ua) || ASSET.test(path) || status >= 400) continue
      const from = [hostOf(e.referer), String(url.searchParams.get('utm_source') || '').toLowerCase()]
      const assistant = ASSISTANTS.find(([, re]) => from.some((h) => re.test(h)))
      if (assistant) {
        bump(visits, assistant[0])
        bump(landings, `${path}\u0000${assistant[0]}`)
      }
    }
  }
  if (!lines || unread === lines) throw new Error('No log lines could be read. Expected the combined log format (with referrer and user agent) or JSON with a path and a user agent.')

  const kinds = { search: 0, user: 1, training: 2 }
  const result = {
    lines,
    unread,
    days: [...days].sort().filter((_, i, a) => i === 0 || i === a.length - 1),
    verifiedOperators: [...ranges.keys()],
    bots: [...bots.values()].map(({ pages, token, ...b }) => ({ ...b, pages: pages.size })).sort((a, b) => kinds[a.kind] - kinds[b.kind] || b.requests - a.requests),
    pages: [...fetched].map(([path, m]) => ({ path, requests: [...m.values()].reduce((s, n) => s + n, 0), by: Object.fromEntries(sorted(m)) })).sort((a, b) => b.requests - a.requests || a.path.localeCompare(b.path)),
    errors: [...errors.values()].map((x) => ({ ...x, bots: [...x.bots].sort() })).sort((a, b) => b.requests - a.requests || a.path.localeCompare(b.path)),
    visits: sorted(visits).map(([assistant, requests]) => ({ assistant, requests })),
    landings: sorted(landings).map(([k, requests]) => ({ path: k.split('\u0000')[0], assistant: k.split('\u0000')[1], requests })),
    notFetched: null,
  }
  if (opt('checker')) {
    const strip = (p) => p.replace(/(.)\/$/, '$1')
    const seen = new Set(result.pages.map((p) => strip(p.path)))
    result.notFetched = (JSON.parse(readFileSync(opt('checker'), 'utf8')).pages || []).filter((p) => p.inSitemap && p.status === 200).map((p) => new URL(p.finalUrl || p.url).pathname).filter((p) => !seen.has(strip(p)))
  }

  const md = report(result)
  if (opt('json')) writeFileSync(opt('json'), JSON.stringify(result, null, 2))
  if (opt('md')) writeFileSync(opt('md'), md)
  console.log(md)
}

function report(r) {
  const cell = (v, n = 100) => String(v).replace(/\|/g, '\\|').slice(0, n)
  const L = ['# AI traffic in the access logs', '']
  L.push(`${r.lines} log lines${r.days.length ? `, ${r.days.join(' to ')}` : ''}${r.unread ? ` (${r.unread} could not be read)` : ''}. ${r.verifiedOperators.length ? `Checked against published IP ranges: ${r.verifiedOperators.join(', ')}. Other crawlers are` : 'Crawlers are'} identified by user agent only, which can be faked.`)
  L.push('', '## AI crawlers and fetchers', '')
  if (!r.bots.length) L.push('None in these logs. A CDN may have answered or blocked them before they reached this server.')
  else {
    L.push('| Fetcher | What it does | Requests | Verified | Pages | OK / redirect / 4xx / 5xx | Last seen |', '| --- | --- | --- | --- | --- | --- | --- |')
    const what = { search: 'builds a search index', user: 'fetches for a user', training: 'training' }
    for (const b of r.bots) L.push(`| ${b.name} (${b.operator}) | ${what[b.kind]} | ${b.requests} | ${b.verified ?? '—'} | ${b.pages} | ${b.ok} / ${b.redirect} / ${b.clientError} / ${b.serverError} | ${b.last || '—'} |`)
  }
  if (r.pages.length) {
    L.push('', '## Pages fetched for AI search and by assistants', '', 'A fetch means the page was read, not that an answer cited it.', '', '| Page | Requests | By |', '| --- | --- | --- |')
    for (const p of r.pages.slice(0, TOP)) L.push(`| ${cell(p.path)} | ${p.requests} | ${Object.entries(p.by).map(([b, n]) => `${b} ${n}`).join(', ')} |`)
  }
  if (r.errors.length) {
    L.push('', '## Errors AI fetchers got', '', 'Redirect a missing URL to its real page; a 403 or 429 points to a firewall or rate limit.', '', '| URL | Status | Requests | Fetchers |', '| --- | --- | --- | --- |')
    for (const e of r.errors.slice(0, TOP)) L.push(`| ${cell(e.path)} | ${e.status} | ${e.requests} | ${e.bots.join(', ')} |`)
  }
  L.push('', '## Visits from AI assistants', '', "Page requests with an assistant as the referrer or utm_source. Apps and copied links often send neither, so this is a minimum. Clicks from Google's AI Overviews and AI Mode look like any other Google visit.", '')
  if (!r.visits.length) L.push('None found.')
  else {
    L.push(r.visits.map((v) => `${v.assistant} ${v.requests}`).join(' · '), '', '| Landing page | From | Requests |', '| --- | --- | --- |')
    for (const l of r.landings.slice(0, TOP)) L.push(`| ${cell(l.path)} | ${l.assistant} | ${l.requests} |`)
  }
  if (r.notFetched) L.push('', '## Sitemap pages no AI search crawler or assistant fetched', '', r.notFetched.length ? `Of the pages in the checker run: ${r.notFetched.slice(0, 50).join(', ')}${r.notFetched.length > 50 ? ` … (${r.notFetched.length})` : ''}` : 'None: every sitemap page in the checker run was fetched.')
  return L.join('\n') + '\n'
}

main().catch((e) => {
  console.error(e.message)
  process.exit(2)
})
