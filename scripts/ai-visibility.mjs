#!/usr/bin/env node
// ai-visibility.mjs: how often AI answers cite and name a site, from data you
// already have. Zero-dependency (Node 18+), offline: it reads files and never
// calls an AI product or an API.
//
//   node ai-visibility.mjs --site example.com [--brand "Example"] [--competitor "Rival"]
//        [--answers answers.csv] [--previous-answers earlier.csv]
//        [--bing queries.csv] [--previous-bing earlier.csv]
//        [--google pages.csv] [--previous-google earlier.csv]
//        [--checker seo.json] [--json out.json] [--md out.md]
//
// --answers: one row per answer you collected, as CSV or JSON, with columns
//   prompt, engine, date, answer (the text) and citations (its source URLs,
//   separated by spaces, | or new lines; an array in JSON). Ask each prompt
//   several times: AI answers change from one run to the next.
// --bing: Bing Webmaster Tools → AI Performance exports (grounding queries,
//   pages, or query + page). Repeatable.
// --google: Search Console → Generative AI performance export (Pages.csv).
//   It has pages but no queries and no position. Repeatable.
//
// There is no combined score: the sources count different things.

import { readFileSync, writeFileSync } from 'node:fs'
import { readTable, toNumber } from './lib/table.mjs'

const argv = process.argv.slice(2)
const all = (n) => argv.flatMap((a, i) => (a === `--${n}` && argv[i + 1] && !argv[i + 1].startsWith('--') ? [argv[i + 1]] : []))
const opt = (n, d) => all(n)[0] ?? d
const SOURCES = ['answers', 'bing', 'google']
const help = argv.includes('--help') || argv.includes('-h')
if (help || !opt('site') || !SOURCES.some((s) => all(s).length)) {
  console.log(`ai-visibility.mjs: AI citations from logged answers, Bing and Google exports
  --site HOST              the site, e.g. example.com (required; subdomains count as the site)
  --brand NAME             a name to look for in answers (repeatable)
  --competitor NAME        a competitor's name to count the same way (repeatable)
  --answers FILE           logged answers: prompt, engine, date, answer, citations (repeatable)
  --bing FILE              Bing Webmaster Tools AI Performance export (repeatable)
  --google FILE            Search Console generative AI report export, Pages.csv (repeatable)
  --previous-answers FILE  --previous-bing FILE  --previous-google FILE
                           the same data for an earlier period (repeatable)
  --checker FILE           a seo-check --json run, to join P1/P2 findings onto cited pages
  --top N                  rows per section (default 25)
  --json FILE              write the result as JSON
  --md FILE                write the report as Markdown
Give at least one of --answers, --bing or --google.`)
  process.exit(help ? 0 : 2)
}
const TOP = Number(opt('top', 25))
const MIN_RUNS = 5
const SITE = opt('site').replace(/^https?:\/\//i, '').replace(/\/.*$/, '').replace(/^www\./i, '').toLowerCase()

// ---------------------------------------------------------------- helpers

const hostOf = (u) => {
  try {
    return new URL(u).hostname.replace(/^www\./, '').toLowerCase()
  } catch {
    return null
  }
}
const isOwn = (host) => host === SITE || !!host?.endsWith(`.${SITE}`)
// Host and path, so a page is one row whatever tracking parameters a link carries.
const pageKey = (u) => {
  try {
    const x = new URL(u)
    return `${x.hostname.replace(/^www\./, '')}${x.pathname.replace(/(.)\/$/, '$1')}`
  } catch {
    return u
  }
}
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const names = (list) => (list.length ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${list.map(escapeRe).join('|')})(?![\\p{L}\\p{N}])`, 'iu') : null)

// 95% Wilson interval for k of n: honest about how little a few runs say.
export function wilson(k, n) {
  if (!n) return [0, 1]
  const z = 1.96
  const p = k / n
  const mid = p + (z * z) / (2 * n)
  const half = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))
  const d = 1 + (z * z) / n
  return [Math.max(0, (mid - half) / d), Math.min(1, (mid + half) / d)]
}

const read = (files, columns) => files.flatMap((f) => {
  const { rows, decimalComma } = readTable(readFileSync(f, 'utf8'), columns)
  return rows.map((r) => ({ ...r, decimalComma }))
})

// ---------------------------------------------------------------- logged answers

const ANSWER_COLS = {
  prompt: /^(prompt|question|query)$/i,
  engine: /^(engine|assistant|platform|product|model)$/i,
  date: /^(date|time|timestamp)$/i,
  answer: /^(answer|response|text)$/i,
  citations: /^(citations?|sources?|urls?|links?|cited urls?)$/i,
}

function readAnswers(files) {
  return read(files, ANSWER_COLS)
    .filter((r) => r.prompt && (r.answer || r.citations != null))
    .map((r) => {
      const list = Array.isArray(r.citations) ? r.citations.map((c) => (typeof c === 'string' ? c : c?.url || '')) : String(r.citations || '').split(/[\s|]+|[,;]\s*(?=https?:\/\/)/)
      return {
        prompt: String(r.prompt).trim(),
        engine: String(r.engine || 'unknown').trim(),
        date: r.date || null,
        answer: r.answer ? String(r.answer) : null,
        citations: [...new Set(list.map((u) => u.trim()).filter((u) => /^https?:\/\//i.test(u)))],
      }
    })
}

function analyseAnswers(rows, brands, competitors) {
  const brandRe = names(brands)
  const groups = new Map()
  for (const r of rows) {
    const k = `${r.engine}\u0000${r.prompt.toLowerCase()}`
    if (!groups.has(k)) groups.set(k, { engine: r.engine, prompt: r.prompt, runs: [] })
    groups.get(k).runs.push(r)
  }
  const cites = (r) => r.citations.some((u) => isOwn(hostOf(u)))
  const domains = (runs) => {
    const m = new Map()
    for (const r of runs) for (const h of new Set(r.citations.map(hostOf).filter(Boolean))) m.set(h, (m.get(h) || 0) + 1)
    return [...m].map(([host, answers]) => ({ host, answers, own: isOwn(host) })).sort((a, b) => b.answers - a.answers || a.host.localeCompare(b.host))
  }
  const prompts = [...groups.values()].map((g) => {
    const n = g.runs.length
    const cited = g.runs.filter(cites).length
    const withText = g.runs.filter((r) => r.answer)
    return {
      engine: g.engine,
      prompt: g.prompt,
      runs: n,
      cited,
      citedInterval: wilson(cited, n),
      named: brandRe && withText.length ? withText.filter((r) => brandRe.test(r.answer)).length : null,
      runsWithText: withText.length,
      others: domains(g.runs).filter((d) => !d.own).slice(0, 5),
    }
  })
  const engines = [...new Set(rows.map((r) => r.engine))].map((engine) => {
    const ps = prompts.filter((p) => p.engine === engine)
    const sum = (f) => ps.reduce((s, p) => s + (f(p) || 0), 0)
    return { engine, prompts: ps.length, answers: sum((p) => p.runs), cited: sum((p) => p.cited), promptsCited: ps.filter((p) => p.cited).length, named: brandRe ? sum((p) => p.named) : null, answersWithText: sum((p) => p.runsWithText) }
  })
  const own = new Map()
  for (const r of rows) for (const k of new Set(r.citations.filter((u) => isOwn(hostOf(u))).map(pageKey))) own.set(k, (own.get(k) || 0) + 1)
  const withText = rows.filter((r) => r.answer)
  const count = (name) => ({ name, answers: withText.filter((r) => names([name]).test(r.answer)).length, of: withText.length })
  return {
    answers: rows.length,
    dates: rows.map((r) => r.date).filter(Boolean).map(String).sort().filter((_, i, a) => i === 0 || i === a.length - 1),
    engines,
    prompts,
    domains: domains(rows),
    ownPages: [...own].map(([page, answers]) => ({ page, answers })).sort((a, b) => b.answers - a.answers),
    names: withText.length ? [...brands.map((b) => ({ ...count(b), own: true })), ...competitors.map((c) => ({ ...count(c), own: false }))] : [],
    thin: prompts.filter((p) => p.runs < MIN_RUNS).length,
  }
}

// Only a change the two samples can support: intervals that don't overlap.
function compareAnswers(now, before) {
  const old = new Map(before.prompts.map((p) => [`${p.engine}\u0000${p.prompt.toLowerCase()}`, p]))
  const shared = now.prompts.map((p) => [p, old.get(`${p.engine}\u0000${p.prompt.toLowerCase()}`)]).filter(([, b]) => b)
  const changed = shared
    .filter(([a, b]) => a.citedInterval[0] > b.citedInterval[1] || a.citedInterval[1] < b.citedInterval[0])
    .map(([a, b]) => ({ engine: a.engine, prompt: a.prompt, before: `${b.cited}/${b.runs}`, now: `${a.cited}/${a.runs}`, up: a.cited / a.runs > b.cited / b.runs }))
  return { compared: shared.length, changed }
}

// ---------------------------------------------------------------- Bing and Google exports

const BING_COLS = {
  query: /^(grounding )?quer(y|ies)$/i,
  page: /^(cited )?(pages?|urls?)$/i,
  citations: /^(total )?citations?( count)?$/i,
  share: /^citation share( ?\(?%\)?)?$/i,
  intent: /^intents?$/i,
  topic: /^topics?$/i,
  date: /^date$/i,
}
const GOOGLE_COLS = {
  page: /^(top )?pages?$|^url$/i,
  date: /^date$/i,
  clicks: /^clicks$/i,
  impressions: /^impressions$/i,
}

function readBing(files) {
  const rows = read(files, BING_COLS)
  // "12" and "0.12" both occur; one value over 1 means the column is in percent
  const inPercent = rows.some((r) => r.share != null && !String(r.share).includes('%') && toNumber(r.share, r) > 1)
  return rows
    .map((r) => {
      const share = toNumber(r.share, r)
      const scale = inPercent && !String(r.share).includes('%') ? 100 : 1
      return { query: r.query || null, page: r.page || null, date: r.date || null, intent: r.intent || null, topic: r.topic || null, citations: toNumber(r.citations, r), share: share == null ? null : share / scale }
    })
    .filter((r) => r.citations != null && (r.query || r.page))
}

// Sum by key within the rows of one shape. Exports of queries and of pages count
// the same citations twice, so they are never added together.
function sumBy(rows, key, fields) {
  const m = new Map()
  for (const r of rows) {
    const k = key(r)
    if (!k) continue
    const g = m.get(k) || { ...r, key: k, ...Object.fromEntries(fields.map((f) => [f, 0])) }
    for (const f of fields) g[f] += r[f] || 0
    m.set(k, g)
  }
  return [...m.values()].sort((a, b) => b[fields[0]] - a[fields[0]])
}
function shapes(rows) {
  const both = rows.filter((r) => r.query && r.page)
  const pick = (one, other) => {
    const only = rows.filter((r) => r[one] && !r[other])
    return only.length ? only : both
  }
  return { queries: pick('query', 'page'), pages: pick('page', 'query'), both }
}

const lost = (now, before, field) => {
  const cur = new Map(now.map((r) => [r.key, r[field]]))
  return before
    .map((b) => ({ key: b.key, before: b[field], now: cur.get(b.key) || 0 }))
    .filter((d) => d.before >= 10 && d.before - d.now >= d.before * 0.2)
    .sort((a, b) => b.before - b.now - (a.before - a.now))
}

function analyseBing(rows, previous) {
  const s = shapes(rows)
  // daily rows of one query would repeat its share, so only undated rows keep it
  const queries = sumBy(s.queries, (r) => r.query, ['citations'])
  const pages = sumBy(s.pages, (r) => r.page && pageKey(r.page), ['citations'])
  const seen = new Map()
  for (const r of s.queries) seen.set(r.query, new Set([...(seen.get(r.query) || []), r.share]))
  for (const q of queries) if (seen.get(q.query).size > 1) q.share = null
  const out = {
    queries: queries.map(({ query, citations, share, intent, topic }) => ({ query, citations, share, intent, topic })),
    pages: pages.map((p) => ({ page: p.key, citations: p.citations })),
    lostQueries: null,
    lostPages: null,
  }
  const withShare = queries.filter((q) => q.share != null)
  out.lowShare = withShare.filter((q) => q.share < 0.1).slice(0, TOP).map(({ query, citations, share }) => ({ query, citations, share }))
  out.hasShare = withShare.length > 0
  if (previous) {
    const b = shapes(previous)
    out.lostQueries = lost(queries, sumBy(b.queries, (r) => r.query, ['citations']), 'citations')
    out.lostPages = lost(pages, sumBy(b.pages, (r) => r.page && pageKey(r.page), ['citations']), 'citations')
  }
  return out
}

function readGoogle(files) {
  return read(files, GOOGLE_COLS)
    .map((r) => ({ page: r.page || null, date: r.date || null, clicks: toNumber(r.clicks, r), impressions: toNumber(r.impressions, r) }))
    .filter((r) => r.page && r.impressions != null)
}
function analyseGoogle(rows, previous) {
  const hasClicks = rows.some((r) => r.clicks != null)
  const sum = (rs) => sumBy(rs, (r) => pageKey(r.page), ['impressions', 'clicks'])
  const pages = sum(rows)
  return {
    hasClicks,
    pages: pages.map((p) => ({ page: p.key, impressions: p.impressions, clicks: hasClicks ? p.clicks : null })),
    lostPages: previous ? lost(pages, sum(previous), 'impressions') : null,
  }
}

// ---------------------------------------------------------------- report

const pct = (x) => `${Math.round(x * 100)}%`
const cell = (v, n = 90) => (v == null || v === '' ? '—' : String(v).replace(/\s+/g, ' ').replace(/\|/g, '\\|').slice(0, n))

function report(r) {
  const L = [`# AI visibility: ${r.site}`, '', 'Each source counts something different, so there is no combined score.']
  const table = (head, rows) => L.push('', `| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((x) => `| ${x.join(' | ')} |`))
  if (r.answers) {
    const a = r.answers
    L.push('', '## Logged answers', '', `${a.answers} answers${a.dates.length ? `, ${a.dates.join(' to ')}` : ''}. "Cited" means a link to ${r.site}; "named" means the answer's text uses the brand name.`)
    if (a.thin) L.push('', `**${a.thin} of ${a.prompts.length} prompt and engine pairs have under ${MIN_RUNS} runs.** AI answers change from run to run, so read those as anecdotes.`)
    table(['Engine', 'Answers citing the site', 'Prompts cited at least once', 'Answers naming the brand'], a.engines.map((e) => [cell(e.engine), `${e.cited} of ${e.answers}`, `${e.promptsCited} of ${e.prompts}`, e.named == null || !e.answersWithText ? '—' : `${e.named} of ${e.answersWithText}`]))
    L.push('', '### By prompt', '', 'The range is where the true rate plausibly sits (95% interval) given that few runs.')
    table(['Prompt', 'Engine', 'Cited', 'Range', 'Named', 'Cited instead or as well'], a.prompts.slice().sort((x, y) => x.cited / x.runs - y.cited / y.runs || x.prompt.localeCompare(y.prompt)).slice(0, TOP * 4).map((p) => [cell(p.prompt), cell(p.engine, 30), `${p.cited}/${p.runs}`, p.citedInterval.map(pct).join(' to '), p.named == null ? '—' : `${p.named}/${p.runsWithText}`, p.others.map((o) => `${o.host} ${o.answers}`).join(', ') || '—']))
    if (a.domains.length) {
      L.push('', '### Most cited sites')
      table(['Site', 'Answers citing it'], a.domains.slice(0, TOP).map((d) => [d.own ? `**${d.host}**` : d.host, `${d.answers} of ${a.answers}`]))
    }
    if (a.ownPages.length) {
      L.push('', "### The site's cited pages")
      table(['Page', 'Answers citing it'], a.ownPages.slice(0, TOP).map((p) => [cell(p.page, 120), p.answers]))
    }
    if (a.names.length) {
      L.push('', '### Names in the answers')
      table(['Name', 'Answers naming it'], a.names.map((n) => [n.own ? `**${cell(n.name)}**` : cell(n.name), `${n.answers} of ${n.of}`]))
    }
    if (a.change) {
      L.push('', '### Change since the earlier answers', '', `${a.change.compared} prompt and engine pairs are in both. ${a.change.changed.length ? 'These moved by more than chance is likely to explain:' : 'None moved by more than run-to-run chance could explain.'}`)
      for (const c of a.change.changed) L.push(`- ${c.up ? 'Up' : 'Down'}: "${cell(c.prompt)}" on ${c.engine}, cited ${c.before} → ${c.now}`)
    }
  }
  const lostList = (title, list, unit) => {
    if (!list) return
    L.push('', `### ${title}`, '')
    if (!list.length) L.push('Nothing lost 20% or more.')
    for (const d of list.slice(0, TOP)) L.push(`- ${cell(d.key, 120)}: ${d.before} → ${d.now} ${unit}`)
  }
  if (r.bing) {
    const b = r.bing
    L.push('', '## Bing AI Performance (Copilot, Bing AI answers and partners)', '', 'Bing samples this data. Grounding queries are the searches the AI ran, not what people typed.')
    if (b.queries.length) table(['Grounding query', 'Citations', 'Citation share', 'Intent', 'Topic'], b.queries.slice(0, TOP).map((q) => [cell(q.query), q.citations, q.share == null ? '—' : pct(q.share), cell(q.intent, 30), cell(q.topic, 40)]))
    if (b.pages.length) table(['Page', 'Citations'], b.pages.slice(0, TOP).map((p) => [cell(p.page, 120), p.citations]))
    if (b.hasShare) {
      L.push('', '### Cited, but with under 10% of the citations for the query', '')
      if (!b.lowShare.length) L.push('None.')
      for (const q of b.lowShare) L.push(`- "${cell(q.query)}": ${q.citations} citations, ${pct(q.share)} share`)
    }
    lostList('Grounding queries that lost citations', b.lostQueries, 'citations')
    lostList('Pages that lost citations', b.lostPages, 'citations')
  }
  if (r.google) {
    const g = r.google
    L.push('', '## Google generative AI report (AI Overviews and AI Mode)', '', "Google gives pages only: no queries and no position. The Gemini app isn't included.")
    table(['Page', 'Impressions', 'Clicks'], g.pages.slice(0, TOP).map((p) => [cell(p.page, 120), p.impressions, p.clicks ?? '—']))
    lostList('Pages that lost AI impressions', g.lostPages, 'impressions')
  }
  if (r.atRisk) {
    L.push('', '## Pages AI answers already use, with checker findings', '')
    if (!r.atRisk.length) L.push('No cited page has a P1 or P2 finding.')
    for (const p of r.atRisk) L.push(`- ${p.page} (${p.seen.join(', ')}): ${p.findings.join(', ')}`)
  }
  return L.join('\n') + '\n'
}

// ---------------------------------------------------------------- main

try {
  const load = (name, reader) => {
    const files = all(name)
    if (!files.length) return null
    const rows = reader(files)
    if (!rows.length) throw new Error(`No usable rows in --${name} ${files.join(', ')}. Check its column names (see --help).`)
    return rows
  }
  const brands = all('brand')
  const result = { site: SITE, answers: null, bing: null, google: null, atRisk: null }
  const answers = load('answers', readAnswers)
  if (answers) {
    result.answers = analyseAnswers(answers, brands, all('competitor'))
    const before = load('previous-answers', readAnswers)
    if (before) result.answers.change = compareAnswers(result.answers, analyseAnswers(before, brands, []))
  }
  const bing = load('bing', readBing)
  if (bing) result.bing = analyseBing(bing, load('previous-bing', readBing))
  const google = load('google', readGoogle)
  if (google) result.google = analyseGoogle(google, load('previous-google', readGoogle))

  if (opt('checker')) {
    // join by path, so a run against a local build still matches
    const path = (k) => (k.startsWith('/') ? k : k.slice(k.indexOf('/') === -1 ? k.length : k.indexOf('/'))) || '/'
    const byPath = new Map()
    for (const f of JSON.parse(readFileSync(opt('checker'), 'utf8')).findings || []) {
      if (!f.url || f.sev === 'P3') continue
      const k = path(pageKey(f.url))
      byPath.set(k, new Set([...(byPath.get(k) || []), `${f.sev} ${f.id}`]))
    }
    const seen = new Map()
    const note = (page, text) => seen.set(path(page), { page, seen: [...(seen.get(path(page))?.seen || []), text] })
    for (const p of result.answers?.ownPages || []) note(p.page, `${p.answers} logged answers`)
    for (const p of result.bing?.pages || []) note(p.page, `${p.citations} Bing citations`)
    for (const p of result.google?.pages || []) note(p.page, `${p.impressions} Google AI impressions`)
    result.atRisk = [...seen].filter(([k]) => byPath.has(k)).map(([k, v]) => ({ ...v, findings: [...byPath.get(k)] })).slice(0, TOP)
  }

  const md = report(result)
  if (opt('json')) writeFileSync(opt('json'), JSON.stringify(result, null, 2))
  if (opt('md')) writeFileSync(opt('md'), md)
  console.log(md)
} catch (e) {
  console.error(e.message)
  process.exit(2)
}
