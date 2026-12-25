#!/usr/bin/env node
// ai-logs.mjs: what AI crawlers fetched and which visits AI assistants sent, from
// a site's own access logs. Zero-dependency (Node 18+), offline.
//
//   node ai-logs.mjs --logs access.log [--logs access.log.1.gz]
//        [--ranges OAI-SearchBot=searchbot.json] [--checker seo.json]
//        [--json out.json] [--md out.md]
//
// Reads the combined log format (nginx, Apache) and JSON logs with one object per
// line, or an array on a single line (Vercel log drains, Cloudflare Logpush,
// Caddy and similar), plain or .gz.
//
// Everything in a log except the connecting address and the status is written by
// the visitor, so nothing here trusts it: user agents can be faked (--ranges
// checks a crawler against its operator's published IP list), request headers
// never stand in for the log's own fields, and paths are cleaned before printing.
// The report has no IP addresses or query strings, and hides path segments that
// look like email addresses or tokens.

import { createReadStream, writeFileSync } from 'node:fs'
import { createGunzip } from 'node:zlib'
import { createInterface } from 'node:readline'
import { BlockList, isIP } from 'node:net'
import { args, readJson } from './lib/cli.mjs'
import { CRAWLERS } from './lib/crawlers.mjs'
import { cell } from './lib/text.mjs'

const { all, opt, count, help } = args(process.argv.slice(2))
const BOTS = CRAWLERS.filter((c) => c.kind.startsWith('ai-')).map((c) => ({ name: c.agent, kind: c.kind, operator: c.operator, token: c.agent.toLowerCase() }))

const ASSISTANTS = [
  ['ChatGPT', /(^|\.)(chatgpt\.com|chat\.openai\.com)$/],
  ['Perplexity', /(^|\.)perplexity\.ai$/],
  ['Claude', /(^|\.)claude\.ai$/],
  ['Gemini', /^gemini\.google\.com$/],
  ['Copilot', /^copilot\.microsoft\.com$/],
]

if (help || !all('logs').length) {
  console.log(`ai-logs.mjs: AI crawler fetches and AI assistant visits from access logs
  --logs FILE           combined-format log, or JSON with one object per line,
                        plain or .gz (repeatable)
  --ranges NAME=FILE    a crawler's published IP ranges, to tell its real requests
                        from fakes (repeatable, one per crawler), for example
                        --ranges OAI-SearchBot=searchbot.json. NAME is one of
                        ${BOTS.map((b) => b.name).join(', ').replace(/(.{1,52})(?: |$)/g, '$1\n                        ').trim()}
  --checker FILE        a seo-check --json run: lists its sitemap pages no AI search
                        crawler or assistant fetched
  --top N               rows per section (default 25)
  --json FILE           write the result as JSON
  --md FILE             write the report as Markdown
Paths can still identify people. Read the report before sharing it.`)
  process.exit(help ? 0 : 2)
}

// ---------------------------------------------------------------- reading

// Longer lines than this are counted as unread: no real request needs it.
const MAX_LINE = 32 * 1024

// host ident user [time] "METHOD path protocol" status bytes "referrer" "user agent".
// Each part stops at the character that ends it, so a hostile line can't make the
// match backtrack.
const COMBINED = /^([^[]{1,1000})\[([^\]]{1,64})\] "[A-Za-z-]+ ((?:[^\s"\\]|\\.)+)(?: (?:[^"\\]|\\.)*)?" (\d{3}) \S+ "((?:[^"\\]|\\.)*)" "((?:[^"\\]|\\.)*)"/

// The address that connected: the first field, or the second after Apache's
// "vhost:port". A forwarded-for list ("a, b") is partly the visitor's own claim, so
// it counts as unknown.
function connectingIp(prefix) {
  if (prefix.includes(',')) return null
  const [first, second] = prefix.trim().split(/\s+/)
  return isIP(first) ? first : isIP(second || '') && /:\d+$/.test(first) ? second : null
}

const FIELDS = {
  ua: ['useragent', 'http_user_agent', 'clientrequestuseragent', 'user_agent', 'user-agent', 'ua'],
  path: ['path', 'request_uri', 'clientrequesturi', 'clientrequestpath', 'uri', 'url', 'requesturl', 'requestpath'],
  status: ['statuscode', 'status', 'edgeresponsestatus', 'status_code', 'responsestatuscode'],
  referer: ['referer', 'referrer', 'http_referer', 'clientrequestreferer'],
  ip: ['clientip', 'remote_addr', 'ip', 'client_ip', 'remote_ip', 'remoteip'],
  time: ['timestamp', 'time', 'edgestarttimestamp', 'time_local', 'date', 'ts', '@timestamp'],
}
// Objects a logger nests its own fields in. Others, such as headers, cookies and
// query, hold what the visitor sent.
const CONTAINERS = ['proxy', 'request', 'req', 'httprequest', 'http', 'response', 'res']

function fromJson(o) {
  if (!o || typeof o !== 'object') return null
  const own = Object.create(null)
  const headers = Object.create(null)
  const one = (v) => (Array.isArray(v) ? v[0] : v)
  const take = (x, into) => {
    for (const [k, v] of Object.entries(x)) if (v != null && typeof one(v) !== 'object') into[k.toLowerCase()] ??= one(v)
  }
  const nested = Object.entries(o).filter(([k, v]) => CONTAINERS.includes(k.toLowerCase()) && v && typeof v === 'object' && !Array.isArray(v)).map(([, v]) => v)
  // nested first: Vercel's outer path is the function's, proxy.path the request's
  for (const x of nested) take(x, own)
  take(o, own)
  for (const x of [...nested, o]) for (const [k, v] of Object.entries(x)) if (/headers$/i.test(k) && v && typeof v === 'object') take(v, headers)
  const out = {}
  for (const [f, keys] of Object.entries(FIELDS)) out[f] = keys.map((k) => own[k]).find((v) => v != null && v !== '')
  // only these two are the visitor's to state
  out.ua ??= headers['user-agent']
  out.referer ??= headers.referer
  if (out.ip != null && !isIP(String(out.ip))) out.ip = null
  return out.path != null && out.ua != null ? out : null
}

function fromLine(line) {
  const t = line.trim().replace(/,$/, '')
  if (!t || t === '[' || t === ']') return undefined
  if (t.length > MAX_LINE) return null
  if (t.startsWith('{')) {
    try {
      return fromJson(JSON.parse(t))
    } catch {
      return null
    }
  }
  const m = t.match(COMBINED)
  return m && { ip: connectingIp(m[1]), time: m[2], path: m[3], status: m[4], referer: m[5], ua: m[6] }
}

const day = (v) => {
  let s = String(v ?? '')
  if (/^\d{9,20}(\.\d+)?$/.test(s)) {
    // seconds, milliseconds, microseconds or nanoseconds since 1970
    s = Number(s)
    while (s > 1e14) s /= 1000
    if (s < 1e11) s *= 1000
  } else s = s.slice(0, 64).replace(/^(\d{2})\/(\w{3})\/(\d{4}):/, '$1 $2 $3 ')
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
  for await (const raw of createInterface({ input, crlfDelay: Infinity })) {
    const line = first ? raw.replace(/^\uFEFF/, '').trim() : raw
    if (first && /^\[\s*\{/.test(line) && line.endsWith(']')) {
      let list
      try {
        list = JSON.parse(line)
      } catch {
        throw new Error(`Could not read --logs ${file}: not valid JSON.`)
      }
      for (const o of list) yield fromJson(o)
    } else {
      const e = fromLine(line)
      if (e !== undefined) yield e
    }
    first = false
  }
}

// ---------------------------------------------------------------- paths

const ASSET = /\.(css|js|mjs|map|png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|otf|mp4|webm|json|xml|txt|webmanifest)$/i
const PRIVATE_AFTER = /^(reset|reset-password|password-reset|invite|invites|invitation|token|verify|confirm|magic|magic-link|unsubscribe|share|shared)$/i
const isToken = (s) => /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(s) || s.split(/[-_.~]/).some((x) => x.length >= 16 && /\d/.test(x) && /[a-z]/i.test(x))

// A path fit to print: segments that look like an email address or a token, and
// whatever follows "reset", "invite" and the like, become [hidden].
function printable(path) {
  let hide = false
  return path
    .split('/')
    .map((s) => {
      let plain = s
      try {
        plain = decodeURIComponent(s)
        plain = decodeURIComponent(plain) // some are encoded twice
      } catch {}
      const out = s && (hide || plain.includes('@') || isToken(plain)) ? '[hidden]' : s
      if (PRIVATE_AFTER.test(plain)) hide = true
      return out
    })
    .join('/')
}

const parse = (p) => {
  try {
    // "//about" in a request line is a path, not a host
    return new URL(p.startsWith('/') ? `http://site.invalid${p}` : p, 'http://site.invalid')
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

// Published IP lists ({ prefixes: [{ ipv4Prefix | ipv6Prefix }] }) by crawler name.
// By crawler, not operator: OpenAI publishes a separate list for each of its own.
function readRanges(values) {
  const ranges = new Map()
  for (const r of values) {
    const i = r.indexOf('=')
    const bot = BOTS.find((b) => b.token === r.slice(0, i).trim().toLowerCase())
    if (i < 1 || !bot) throw new Error(`--ranges needs NAME=FILE, with NAME one of ${BOTS.map((b) => b.name).join(', ')}`)
    const file = r.slice(i + 1)
    const list = ranges.get(bot.name) || new BlockList()
    let added = 0
    for (const p of [].concat(readJson(file, 'ranges')?.prefixes || [])) {
      const [net, bits] = String(p?.ipv4Prefix || p?.ipv6Prefix || '').split('/')
      const v = isIP(net)
      if (!v) continue
      try {
        list.addSubnet(net, Number(bits ?? (v === 4 ? 32 : 128)), `ipv${v}`)
        added++
      } catch {}
    }
    if (!added) throw new Error(`--ranges ${file} has no IP prefixes in it. Expected { "prefixes": [{ "ipv4Prefix": "192.0.2.0/24" }] }.`)
    ranges.set(bot.name, list)
  }
  return ranges
}

async function main() {
  const top = count('top', 25)
  const ranges = readRanges(all('ranges'))
  const checker = opt('checker') ? readJson(opt('checker'), 'checker') : null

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
      const path = url.pathname // cleaned on the way out, so two hidden URLs stay two pages
      const status = Number(e.status) || 0
      const redirect = status >= 300 && status < 400 && status !== 304
      const ua = String(e.ua).toLowerCase()
      const bot = BOTS.find((b) => ua.includes(b.token))
      if (bot) {
        const b = bots.get(bot.name) || { ...bot, requests: 0, verified: 0, failed: 0, unchecked: 0, ok: 0, redirect: 0, clientError: 0, serverError: 0, pages: new Set(), last: null }
        bots.set(bot.name, b)
        b.requests++
        const list = ranges.get(bot.name)
        if (!list || !e.ip) b.unchecked++
        else if (list.check(e.ip, `ipv${isIP(e.ip)}`)) b.verified++
        else {
          // somebody else using the name: counted, and kept out of everything below
          b.failed++
          continue
        }
        if (d && (!b.last || d > b.last)) b.last = d
        if (status >= 500) b.serverError++
        else if (status >= 400) b.clientError++
        else if (redirect) b.redirect++
        else if (status >= 200) b.ok++
        if (status >= 400) {
          const k = `${status} ${path}`
          const x = errors.get(k) || { path, status, requests: 0, bots: new Set() }
          x.requests++
          x.bots.add(bot.name)
          errors.set(k, x)
        } else if (!redirect && !ASSET.test(url.pathname)) {
          b.pages.add(path)
          if (bot.kind !== 'ai-training') {
            if (!fetched.has(path)) fetched.set(path, new Map())
            bump(fetched.get(path), bot.name)
          }
        }
        continue
      }
      if (/bot\b|crawl|spider|slurp/.test(ua) || ASSET.test(url.pathname) || redirect || status >= 400) continue
      const from = [hostOf(e.referer), String(url.searchParams.get('utm_source') || '').toLowerCase()]
      const assistant = ASSISTANTS.find(([, re]) => from.some((h) => re.test(h)))
      if (assistant) {
        bump(visits, assistant[0])
        bump(landings, `${path}\u0000${assistant[0]}`)
      }
    }
  }
  if (!lines || unread === lines) throw new Error('No log lines could be read. Expected the combined log format (with referrer and user agent) or JSON, one object per line, with a path and a user agent.')

  const kinds = { 'ai-search': 0, 'ai-user': 1, 'ai-training': 2 }
  const result = {
    lines,
    unread,
    days: [...days].sort().filter((_, i, a) => i === 0 || i === a.length - 1),
    checked: [...ranges.keys()],
    bots: [...bots.values()].map(({ pages, token, ...b }) => ({ ...b, pages: pages.size })).sort((a, b) => kinds[a.kind] - kinds[b.kind] || b.requests - a.requests),
    pages: [...fetched].map(([path, m]) => ({ path: printable(path), requests: [...m.values()].reduce((s, n) => s + n, 0), by: Object.fromEntries(sorted(m)) })).sort((a, b) => b.requests - a.requests || a.path.localeCompare(b.path)),
    errors: [...errors.values()].map((x) => ({ ...x, path: printable(x.path), bots: [...x.bots].sort() })).sort((a, b) => b.requests - a.requests || a.path.localeCompare(b.path)),
    visits: sorted(visits).map(([assistant, requests]) => ({ assistant, requests })),
    landings: sorted(landings).map(([k, requests]) => ({ path: printable(k.split('\u0000')[0]), assistant: k.split('\u0000')[1], requests })),
    notFetched: null,
  }
  if (checker) {
    const strip = (p) => p.replace(/(.)\/$/, '$1')
    const seen = new Set([...fetched.keys()].map(strip))
    result.notFetched = (checker.pages || []).filter((p) => p.inSitemap && p.status === 200).map((p) => new URL(p.finalUrl || p.url).pathname).filter((p) => !seen.has(strip(p))).map(printable)
  }

  const md = report(result, top)
  if (opt('json')) writeFileSync(opt('json'), JSON.stringify(result, null, 2))
  if (opt('md')) writeFileSync(opt('md'), md)
  console.log(md)
}

function report(r, TOP) {
  const L = ['# AI traffic in the access logs', '']
  L.push(`${r.lines} log lines${r.days.length ? `, ${r.days.join(' to ')}` : ''}${r.unread ? ` (${r.unread} could not be read)` : ''}. ${r.checked.length ? `Checked against published IP ranges: ${r.checked.join(', ')}. Other crawlers are` : 'Crawlers are'} identified by user agent only, which can be faked. Paths can identify people, so read this through before sharing it.`)
  L.push('', '## AI crawlers and fetchers', '')
  if (!r.bots.length) L.push('None in these logs. A CDN may have answered or blocked them before they reached this server.')
  else {
    L.push('| Fetcher | What it does | Requests | Verified / faked / not checked | Pages | OK / redirect / 4xx / 5xx | Last seen |', '| --- | --- | --- | --- | --- | --- | --- |')
    const what = { 'ai-search': 'builds a search index', 'ai-user': 'fetches for a user', 'ai-training': 'training' }
    for (const b of r.bots) L.push(`| ${b.name} (${b.operator}) | ${what[b.kind]} | ${b.requests} | ${b.verified} / ${b.failed} / ${b.unchecked} | ${b.pages} | ${b.ok} / ${b.redirect} / ${b.clientError} / ${b.serverError} | ${b.last || '—'} |`)
    if (r.bots.some((b) => b.failed)) L.push('', "Faked means the address isn't in the crawler's published ranges. Only the Requests column counts them.")
    const none = r.bots.filter((b) => b.failed && !b.verified && r.checked.includes(b.name)).map((b) => b.name)
    if (none.length) L.push('', `**Every checked request failed for ${none.join(', ')}.** If this log sits behind a CDN or proxy, it may hold the proxy's address instead of the visitor's; if so, run again without --ranges. An out-of-date list does the same.`)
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
  if (r.notFetched) L.push('', '## Sitemap pages no AI search crawler or assistant fetched', '', r.notFetched.length ? `Of the pages in the checker run: ${r.notFetched.slice(0, 50).map((p) => cell(p)).join(', ')}${r.notFetched.length > 50 ? ` … (${r.notFetched.length})` : ''}` : 'None: every sitemap page in the checker run was fetched.')
  return L.join('\n') + '\n'
}

main().catch((e) => {
  console.error(e.message)
  process.exit(2)
})
