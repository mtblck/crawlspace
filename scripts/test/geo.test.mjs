// The GEO side: snippet controls, prompt matching, AI visibility and AI logs.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { execFile } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { tmpdir } from 'node:os'
import { aiLimits } from '../lib/snippets.mjs'
import { matchPrompts, parsePrompts, terms } from '../lib/prompts.mjs'
import { readTable, toNumber } from '../lib/table.mjs'

const S = join(dirname(fileURLToPath(import.meta.url)), '..')
const node = (script, args) => new Promise((resolve) => execFile('node', [join(S, script), ...args], (err, stdout, stderr) => resolve({ code: err ? err.code : 0, stdout, stderr })))
const tmp = () => mkdtempSync(join(tmpdir(), 'geo-'))
const json = (f) => JSON.parse(readFileSync(f, 'utf8'))

test('snippet controls: which engine each setting limits', () => {
  const m = (content, name = 'robots') => [{ name, content }]
  assert.deepEqual(aiLimits(m('index, follow, max-image-preview:large, max-snippet:-1'), null), { google: null, bing: null })
  assert.deepEqual(aiLimits(m('nosnippet'), null), { google: 'nosnippet', bing: null })
  assert.deepEqual(aiLimits(m('max-snippet: 0'), null), { google: 'max-snippet:0', bing: null })
  assert.deepEqual(aiLimits(m('max-snippet:50'), null), { google: null, bing: null })
  assert.deepEqual(aiLimits(m('noarchive'), null), { google: null, bing: 'noarchive' })
  assert.deepEqual(aiLimits(m('noarchive, nocache'), null), { google: null, bing: 'nocache' }, 'Bing applies nocache when both are set')
  assert.deepEqual(aiLimits(m('noarchive', 'googlebot'), null), { google: null, bing: null })
  assert.deepEqual(aiLimits([], 'otherbot: nosnippet, bingbot: noarchive'), { google: null, bing: 'noarchive' })
  assert.deepEqual(aiLimits([], 'unavailable_after: 25 Jun 2030 15:00:00 PST, nosnippet'), { google: 'nosnippet', bing: null })
})

test('prompts: parsing, terms and the closest passage', () => {
  assert.deepEqual(parsePrompts('# a note\nHow do I trace a photo?\n\nHow do I trace a photo?\nbest svg tools\n'), ['How do I trace a photo?', 'best svg tools'])
  assert.deepEqual(parsePrompts('prompt,intent\n"free tool, no sign-up",tool\n'), ['free tool, no sign-up'])
  assert.deepEqual(terms("What are the best tools for a baker's class?"), ['tool', 'baker', 'class'])
  const [hit, miss] = matchPrompts(
    ['How much does boat storage cost?', 'quantum llama grooming'],
    [
      { url: '/a', title: 'About us', passages: [{ heading: null, text: 'We store things.' }] },
      { url: '/b', title: 'Boat storage prices', passages: [{ heading: 'Contact', text: 'Call us.' }, { heading: 'What boat storage costs', text: 'From $90 a month.' }] },
    ],
  )
  assert.equal(hit.matches[0].url, '/b')
  assert.equal(hit.matches[0].passage.heading, 'What boat storage costs')
  assert.deepEqual(hit.missing, [])
  assert.deepEqual(miss.matches, [])
})

test('tables: separators, decimal commas and blanks', () => {
  const { rows, decimalComma } = readTable('\uFEFFquery;citation_share\n"a;b";12,5%\n', { query: /^query$/, share: /^citation share$/ })
  assert.equal(rows[0].query, 'a;b')
  assert.equal(toNumber(rows[0].share, { decimalComma }), 0.125)
  assert.equal(toNumber('1,234'), 1234)
  assert.equal(toNumber('1.234,5', { decimalComma: true }), 1234.5)
  assert.equal(toNumber('~'), null)
})

test('gsc.mjs reads a semicolon export with decimal commas', async () => {
  const dir = tmp()
  writeFileSync(join(dir, 'q.csv'), 'Top queries;Clicks;Impressions;CTR;Position\nsvg;15;1.000;1,5%;9,5\n')
  await node('gsc.mjs', ['--rows', join(dir, 'q.csv'), '--json', join(dir, 'o.json')])
  const [u] = json(join(dir, 'o.json')).striking
  assert.deepEqual([u.impressions, u.ctr, u.position], [1000, 0.015, 9.5])
})

test('seo-check --prompts and the ai.* findings', async () => {
  const words = 'Plenty of words about the subject. '.repeat(20)
  const doc = (title, head, body) => `<!doctype html><html lang="en"><head><title>${title}</title>${head}</head><body><nav>pricing refund</nav><h1>${title}</h1>${body}<p>${words}</p><a href="/plans">Plans</a><a href="/hidden">Hidden</a><a href="/private">Private</a></body></html>`
  const server = createServer((req, res) => {
    const path = new URL(req.url, 'http://x').pathname
    const pages = {
      '/': doc('Harbor home page', '', ''),
      '/plans': doc('Harbor plans and pricing', '<meta name="robots" content="max-snippet:0">', '<h2>Can I get a refund?</h2><p>Yes, within 30 days.</p>'),
      '/hidden': doc('Hidden from Copilot', '<meta name="bingbot" content="noarchive">', ''),
      '/private': doc('Private refund refund page', '<meta name="robots" content="noindex, nosnippet">', '<p>refund harbor</p>'),
    }
    if (path === '/robots.txt') return res.writeHead(200, { 'content-type': 'text/plain' }).end('User-agent: ChatGPT-User\nUser-agent: Claude-User\nDisallow: /\n')
    if (!pages[path]) return res.writeHead(404).end()
    res.writeHead(200, { 'content-type': 'text/html' }).end(pages[path])
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const dir = tmp()
  writeFileSync(join(dir, 'p.txt'), 'Can I get a refund from Harbor?\nzebra migration\n')
  const base = ['--url', `http://localhost:${server.address().port}/`, '--render', 'off', '--delay', '0', '--max-links', '0']
  const { stdout } = await node('seo-check.mjs', [...base, '--prompts', join(dir, 'p.txt'), '--json', join(dir, 'r.json')])
  const plain = await node('seo-check.mjs', [...base, '--json', join(dir, 'plain.json')])
  writeFileSync(join(dir, 'empty.txt'), '\n# nothing\n')
  const empty = await node('seo-check.mjs', [...base, '--prompts', join(dir, 'empty.txt')])
  server.close()
  const r = json(join(dir, 'r.json'))
  const at = (id) => r.findings.filter((f) => f.id === id).map((f) => new URL(f.url).pathname)
  assert.deepEqual(at('ai.nosnippet'), ['/plans'], 'a noindex page is not reported')
  assert.deepEqual(at('ai.copilot-noarchive'), ['/hidden'])
  const robots = r.findings.filter((f) => f.id === 'robots.blocks-ai-search').map((f) => f.msg)
  assert.match(robots.find((m) => m.includes('ChatGPT-User')), /may ignore robots\.txt/)
  assert.match(robots.find((m) => m.includes('Claude-User')), /cannot be cited/)
  const [refund, zebra] = r.prompts
  assert.equal(new URL(refund.matches[0].url).pathname, '/plans', 'noindex pages and navigation text are left out')
  assert.equal(refund.matches[0].passage.heading, 'Can I get a refund?')
  assert.deepEqual(zebra.matches, [])
  assert.match(stdout, /## Prompts/)
  assert.equal(json(join(dir, 'plain.json')).prompts, null)
  assert.doesNotMatch(plain.stdout, /## Prompts/)
  assert.equal(empty.code, 2)
})

test('ai-visibility.mjs: logged answers', async () => {
  const dir = tmp()
  const row = (prompt, engine, answer, ...urls) => ({ prompt, engine, date: '2026-12-01', answer, citations: urls })
  const now = [
    ...Array.from({ length: 10 }, () => row('best svg tool', 'ChatGPT', 'Try Inlay or Tracer.', 'https://www.inlay.app/tool?utm_source=chatgpt.com', 'https://tracer.io/')),
    row('photo to svg', 'ChatGPT', 'Tracer is good. Inlaying is a craft.', 'https://tracer.io/x', 'https://notinlay.app/'),
  ]
  writeFileSync(join(dir, 'now.json'), JSON.stringify(now))
  writeFileSync(join(dir, 'before.csv'), `prompt,engine,date,answer,citations\n${'best svg tool,ChatGPT,2026-11-01,Tracer.,https://tracer.io/ | https://docs.inlayx.app/\n'.repeat(10)}`)
  const out = join(dir, 'o.json')
  const { code, stdout } = await node('ai-visibility.mjs', ['--site', 'https://inlay.app/', '--brand', 'Inlay', '--competitor', 'Tracer', '--answers', join(dir, 'now.json'), '--previous-answers', join(dir, 'before.csv'), '--json', out])
  assert.equal(code, 0)
  const { answers: a } = json(out)
  assert.deepEqual(a.engines, [{ engine: 'ChatGPT', prompts: 2, answers: 11, cited: 10, promptsCited: 1, named: 10, answersWithText: 11 }], 'Inlaying is not Inlay; notinlay.app is not the site')
  assert.deepEqual(a.ownPages, [{ page: 'inlay.app/tool', answers: 10 }])
  assert.deepEqual(a.names.map((n) => [n.name, n.answers]), [['Inlay', 10], ['Tracer', 11]])
  assert.equal(a.thin, 1)
  const once = a.prompts.find((p) => p.prompt === 'photo to svg')
  assert.equal(once.cited, 0)
  assert.ok(once.citedInterval[1] > 0.7, 'one run without a citation proves little')
  assert.deepEqual(a.change, { compared: 1, changed: [{ engine: 'ChatGPT', prompt: 'best svg tool', before: '0/10', now: '10/10', up: true }] })
  assert.match(stdout, /read those as anecdotes/)
})

test('ai-visibility.mjs: Bing and Google exports, losses and the checker join', async () => {
  const dir = tmp()
  const w = (n, t) => (writeFileSync(join(dir, n), t), join(dir, n))
  const out = join(dir, 'o.json')
  const { code } = await node('ai-visibility.mjs', [
    '--site', 'example.com',
    '--bing', w('q.csv', 'Grounding Query,Citations,Citation Share,Intent\nsvg converter,40,5.5,Commercial\nlaser file,20,60,Research\ntiny,1,0.5,Research\n'),
    '--bing', w('p.csv', 'Page,Citations\nhttps://example.com/tool,"1,050"\n'),
    '--previous-bing', w('pq.csv', 'Grounding Query,Citations\nsvg converter,100\nlaser file,21\n'),
    '--google', w('g.csv', 'Top pages,Clicks,Impressions,CTR\nhttps://example.com/tool/,3,900,0.33%\nhttps://example.com/blog,0,50,0%\n'),
    '--checker', w('seo.json', JSON.stringify({ findings: [{ sev: 'P2', id: 'ai.nosnippet', url: 'http://localhost:4173/tool' }, { sev: 'P3', id: 'x', url: 'http://localhost:4173/blog' }] })),
    '--json', out,
  ])
  assert.equal(code, 0)
  const r = json(out)
  assert.deepEqual(r.bing.queries.map((q) => [q.query, q.citations, q.share]), [['svg converter', 40, 0.055], ['laser file', 20, 0.6], ['tiny', 1, 0.005]])
  assert.deepEqual(r.bing.pages, [{ page: 'example.com/tool', citations: 1050 }])
  assert.deepEqual(r.bing.lowShare.map((q) => q.query), ['svg converter', 'tiny'])
  assert.deepEqual(r.bing.lostQueries, [{ key: 'svg converter', before: 100, now: 40 }])
  assert.deepEqual(r.google.pages[0], { page: 'example.com/tool', impressions: 900, clicks: 3 })
  assert.deepEqual(r.atRisk.map((p) => [p.seen, p.findings]), [[['1050 Bing citations', '900 Google AI impressions'], ['P2 ai.nosnippet']]])

  const bad = await node('ai-visibility.mjs', ['--site', 'example.com', '--bing', join(dir, 'g.csv')])
  assert.equal(bad.code, 2)
  assert.match(bad.stderr, /No usable rows in --bing/)
})

test('ai-logs.mjs: fetchers, errors, verified ranges, assistant visits', async () => {
  const dir = tmp()
  const line = (ip, path, status, ref, ua) => `${ip} - - [24/Dec/2026:10:00:00 +0000] "GET ${path} HTTP/1.1" ${status} 512 "${ref}" "${ua}"`
  const chrome = 'Mozilla/5.0 (Macintosh) Chrome/131.0 Safari/537.36'
  writeFileSync(join(dir, 'a.log.gz'), gzipSync([
    line('192.0.2.5', '/guide?token=secret', 200, '-', 'Mozilla/5.0; compatible; ChatGPT-User/1.0; +https://openai.com/bot'),
    line('203.0.113.9', '/guide', 200, '-', 'ChatGPT-User/1.0'),
    line('192.0.2.6', '/old-guide', 404, '-', 'OAI-SearchBot/1.4'),
    line('198.51.100.1', '/guide', 200, '-', 'ClaudeBot/1.0'),
    line('198.51.100.2', '/pricing?utm_source=chatgpt.com', 200, '-', chrome),
    line('198.51.100.2', '/app.js', 200, 'https://chatgpt.com/', chrome),
    line('198.51.100.3', '/guide', 200, 'https://www.google.com/', chrome),
    'not a log line',
  ].join('\n')))
  writeFileSync(join(dir, 'b.jsonl'), [
    { timestamp: 1798106400000, proxy: { path: '/blog', statusCode: 200, userAgent: ['PerplexityBot/1.0'], clientIp: '198.51.100.7' } },
    { EdgeStartTimestamp: 1798106400000000000, ClientRequestURI: '/blog', EdgeResponseStatus: 200, ClientRequestUserAgent: chrome, ClientRequestReferer: 'https://www.perplexity.ai/search' },
  ].map((o) => JSON.stringify(o)).join('\n'))
  writeFileSync(join(dir, 'openai.json'), JSON.stringify({ prefixes: [{ ipv4Prefix: '192.0.2.0/24' }, { ipv6Prefix: '2001:db8::/32' }] }))
  writeFileSync(join(dir, 'seo.json'), JSON.stringify({ pages: ['/guide', '/pricing', '/blog/'].map((p) => ({ url: `https://example.com${p}`, inSitemap: true, status: 200 })) }))
  const out = join(dir, 'o.json')
  const { code, stdout } = await node('ai-logs.mjs', ['--logs', join(dir, 'a.log.gz'), '--logs', join(dir, 'b.jsonl'), '--ranges', `OpenAI=${join(dir, 'openai.json')}`, '--checker', join(dir, 'seo.json'), '--json', out])
  assert.equal(code, 0)
  const r = json(out)
  assert.equal(r.unread, 1)
  assert.deepEqual(r.days, ['2026-12-24'])
  const bot = (n) => r.bots.find((b) => b.name === n)
  assert.deepEqual([bot('ChatGPT-User').requests, bot('ChatGPT-User').verified, bot('ClaudeBot').verified], [2, 1, null])
  assert.deepEqual(r.pages, [{ path: '/blog', requests: 1, by: { PerplexityBot: 1 } }, { path: '/guide', requests: 1, by: { 'ChatGPT-User': 1 } }], 'the faked ChatGPT-User and the training crawler are left out')
  assert.deepEqual(r.errors, [{ path: '/old-guide', status: 404, requests: 1, bots: ['OAI-SearchBot'] }])
  assert.deepEqual(r.landings, [{ path: '/blog', assistant: 'Perplexity', requests: 1 }, { path: '/pricing', assistant: 'ChatGPT', requests: 1 }])
  assert.deepEqual(r.notFetched, ['/pricing'])
  assert.doesNotMatch(stdout + readFileSync(out, 'utf8'), /secret|192\.0\.2|198\.51/, 'no query strings or IP addresses')

  writeFileSync(join(dir, 'junk.log'), 'hello\nworld\n')
  assert.equal((await node('ai-logs.mjs', ['--logs', join(dir, 'junk.log')])).code, 2)
  const missing = await node('ai-logs.mjs', ['--logs', join(dir, 'nope.gz')])
  assert.equal(missing.code, 2)
  assert.match(missing.stderr, /ENOENT/)
})
