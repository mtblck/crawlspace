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
import { parseRecords, pickColumns, toNumber, usesDecimalComma } from '../lib/table.mjs'
import { cell } from '../lib/text.mjs'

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
  assert.deepEqual(parsePrompts('[asked twice] how much?\nother'), ['[asked twice] how much?', 'other'])
  assert.deepEqual(parsePrompts('["a b", "c d"]'), ['a b', 'c d'])
  assert.deepEqual(parsePrompts('id,prompt,stage\n1,"best, tool",x\n'), ['best, tool'], 'the prompt column can be anywhere')
  assert.ok(terms('写真をSVGに変換する方法は？').length > 3, 'languages without spaces are split into words')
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
  // an answer past the 300 characters shown still counts
  const long = `${'Filler words here. '.repeat(25)}Winter storage costs ninety dollars.`
  const [late] = matchPrompts(['winter storage costs'], [{ url: '/news', title: 'Winter news', passages: [{ heading: null, text: 'We had storage.' }] }, { url: '/long', title: 'Page', passages: [{ heading: null, text: long }] }])
  assert.equal(late.matches[0].url, '/long')
  assert.deepEqual(late.missing, [])
  assert.equal(late.matches[0].passage.text.length, 300)
})

test('tables: separators, decimal commas and blanks', () => {
  const { rows, decimalComma } = pickColumns(parseRecords('\uFEFFquery;citation_share\n"a;b";12,5%\n'), { query: /^query$/, share: /^citation share$/ }, ['share'])
  assert.equal(rows[0].query, 'a;b')
  assert.equal(toNumber(rows[0].share, { decimalComma }), 0.125)
  assert.equal(toNumber('1,234'), 1234)
  assert.equal(toNumber('1.234,5', { decimalComma: true }), 1234.5)
  assert.equal(toNumber('~'), null)
  assert.equal(usesDecimalComma(['1000', '1.5%', '9.5'], ';'), false, 'the numbers outrank the separator')
  assert.equal(usesDecimalComma(['1.000', '1,5%'], '\t'), true)
  assert.equal(usesDecimalComma(['1,234', '40'], ','), false)
})

test('cell: page, log and answer text is inert in Markdown and a terminal', () => {
  assert.equal(cell('a\u001b[31m b\n| <img src=x> ![x](https://evil.example)'), 'a \\[31m b \\| \\<img src=x\\> !\\[x\\](https://evil.example)')
  assert.equal(cell('abcdef', 4), 'abc…')
  assert.equal(cell(null), '—')
})

test('gsc.mjs reads a semicolon export with decimal commas', async () => {
  const dir = tmp()
  writeFileSync(join(dir, 'q.csv'), 'Top queries;Clicks;Impressions;CTR;Position\nsvg;15;1.000;1,5%;9,5\n')
  await node('gsc.mjs', ['--rows', join(dir, 'q.csv'), '--json', join(dir, 'o.json')])
  const first = () => { const [u] = json(join(dir, 'o.json')).striking; return [u.impressions, u.ctr, u.position] }
  assert.deepEqual(first(), [1000, 0.015, 9.5])
  writeFileSync(join(dir, 'q.csv'), 'Top queries;Clicks;Impressions;CTR;Position\nsvg;15;1000;1.5%;9.5\n')
  await node('gsc.mjs', ['--rows', join(dir, 'q.csv'), '--json', join(dir, 'o.json')])
  assert.deepEqual(first(), [1000, 0.015, 9.5], 'semicolons with decimal points')
})

test('seo-check --prompts and the ai.* findings', async () => {
  const words = 'Plenty of words about the subject. '.repeat(20)
  const doc = (title, head, body) => `<!doctype html><html lang="en"><head><title>${title}</title>${head}</head><body><nav>pricing refund</nav><h1>${title}</h1>${body}<p>${words}</p><a href="/plans">Plans</a><a href="/hidden">Hidden</a><a href="/private">Private</a></body></html>`
  const server = createServer((req, res) => {
    const path = new URL(req.url, 'http://x').pathname
    const pages = {
      '/': doc('Harbor home page', '', ''),
      '/plans': doc('Harbor plans and pricing', '<meta name="robots" content="max-snippet:0">', '<nav-menu>Menu</nav-menu><h2>Can I get a refund?</h2><p>Yes, within 30 days.</p><footer><nav>x</nav></footer>'),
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
  assert.match(stdout, /read these as anecdotes/)
})

test('ai-visibility.mjs: blank rows, citation formats, names and hosts', async () => {
  const dir = tmp()
  const f = (t) => (writeFileSync(join(dir, 'a.csv'), t), join(dir, 'a.csv'))
  const go = async (site, text, ...more) => {
    const r = await node('ai-visibility.mjs', ['--site', site, '--answers', f(text), '--json', join(dir, 'o.json'), ...more])
    return { ...r, a: r.code ? null : json(join(dir, 'o.json')).answers }
  }
  const head = 'prompt,source,engine,date,answer,citations\n'
  const { a, stdout } = await go('example.com', `${head}q,forum,X,,,\nq,forum,X,,,\nq,forum,X,,Yes,example.com/a\nq,forum,X,,Yes,[Example](https://example.com/b)\nq,forum,X,,No,[1]\nq,forum,X,,Yes,see note\n`)
  assert.deepEqual([a.answers, a.skipped, a.engines[0].cited, a.unreadCitations], [4, 2, 2, 2], 'unfilled rows are not uncited answers; the source column is not citations')
  assert.match(stdout, /2 row\(s\) skipped/)
  assert.equal((await go('münchen.de', `${head}q,,X,,a,https://www.münchen.de/x\n`)).a.engines[0].cited, 1)
  const names = async (brand, answer) => (await go('example.com', `${head}q,,X,,${answer},\n`, '--brand', brand)).a.engines[0].named
  assert.equal(await names('トヨタ', 'おすすめはトヨタです'), 1)
  assert.equal(await names("L'Oréal", 'Try L\u2019Ore\u0301al today'), 1)
  assert.equal(await names('C++', 'Use C++ here'), 1)
  const none = await go('example.com', 'prompt,engine,answer\nq,X,hi\n')
  assert.equal(none.code, 2)
  assert.match(none.stderr, /needs a citations column/)
  assert.equal((await go('https://', head)).code, 2)
  assert.match((await go('example.com', `${head}q,,X,,a,\n`, '--top', 'abc')).stderr, /--top needs a whole number/)
  writeFileSync(join(dir, 'bad.json'), '{"email": jane@example.com}')
  const bad = await node('ai-visibility.mjs', ['--site', 'example.com', '--answers', join(dir, 'bad.json')])
  assert.equal(bad.code, 2)
  assert.doesNotMatch(bad.stderr, /jane/, 'errors never quote the file')
  writeFileSync(join(dir, 'old.csv'), `${head}other,,X,,a,\n`)
  assert.match((await go('example.com', `${head}q,,X,,a,\n`, '--previous-answers', join(dir, 'old.csv'))).stdout, /nothing was compared/)
})

test('ai-visibility.mjs: Bing and Google exports, losses and the checker join', async () => {
  const dir = tmp()
  const w = (n, t) => (writeFileSync(join(dir, n), t), join(dir, n))
  const out = join(dir, 'o.json')
  const { code, stdout } = await node('ai-visibility.mjs', [
    '--site', 'example.com',
    '--bing', w('q.csv', 'Grounding Query,Citations,Citation Share,Intent\nsvg converter,40,5.5,Commercial\nlaser file,20,60,Research\ntiny,1,0.5,Research\n'),
    '--bing', w('p.csv', 'Page,Citations\nhttps://example.com/tool,"1,050"\n'),
    '--previous-bing', w('pq.csv', 'Grounding Query,Citations\nsvg converter,100\nlaser file,21\n'),
    '--google', w('g.csv', 'Top pages,Clicks,Impressions,CTR\nhttps://example.com/tool/,3,900,0.33%\nhttps://example.com/blog,0,50,0%\n'),
    '--checker', w('seo.json', JSON.stringify({ url: 'http://localhost:4173/', findings: [{ sev: 'P2', id: 'ai.nosnippet', url: 'http://localhost:4173/tool' }, { sev: 'P1', id: 'redirect.missing', url: 'https://old.example/blog' }, { sev: 'P3', id: 'x', url: 'http://localhost:4173/blog' }] })),
    '--json', out,
  ])
  assert.equal(code, 0)
  const r = json(out)
  assert.deepEqual(r.bing.queries.map((q) => [q.query, q.citations, q.share]), [['svg converter', 40, 0.055], ['laser file', 20, 0.6], ['tiny', 1, 0.005]])
  assert.deepEqual(r.bing.pages, [{ page: 'example.com/tool', citations: 1050 }])
  assert.deepEqual(r.bing.lowShare.map((q) => q.query), ['svg converter', 'tiny'])
  assert.deepEqual(r.bing.lostQueries, [{ key: 'svg converter', before: 100, now: 40 }])
  assert.equal(r.bing.lostPages, null)
  assert.match(stdout, /Pages that lost citations\n\nNot compared/)
  assert.deepEqual(r.google.pages[0], { page: 'example.com/tool', impressions: 900, clicks: 3 })
  assert.deepEqual(r.atRisk.map((p) => [p.seen, p.findings]), [[['1050 Bing citations', '900 Google AI impressions'], ['P2 ai.nosnippet']]])

  // pages only in the earlier period are not losses; % in the header; subdomains stay apart
  await node('ai-visibility.mjs', [
    '--site', 'example.com',
    '--bing', w('h.csv', 'Grounding Query,Citations,Citation Share (%)\nx,40,0.8\n'),
    '--previous-bing', join(dir, 'p.csv'),
    '--google', w('g2.csv', 'Top pages,Impressions\nhttps://blog.example.com/,90\nhttps://example.com/,5\n'),
    '--checker', w('live.json', JSON.stringify({ url: 'https://www.example.com/', findings: [{ sev: 'P1', id: 'title.missing', url: 'https://www.example.com/' }] })),
    '--json', out,
  ])
  const h = json(out)
  assert.deepEqual([h.bing.lostPages, h.bing.queries[0].share], [null, 0.008])
  assert.deepEqual(h.atRisk.map((p) => [p.page, p.seen]), [['example.com/', ['5 Google AI impressions']]])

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
    line('198.51.100.2', '/moved', 301, 'https://chatgpt.com/', chrome),
    line('192.0.2.6', '/moved', 301, '-', 'OAI-SearchBot/1.4'),
    line('192.0.2.6', '/cached', 304, '-', 'OAI-SearchBot/1.4'),
    'not a log line',
  ].join('\n')))
  writeFileSync(join(dir, 'b.jsonl'), [
    { timestamp: 1798106400000, proxy: { path: '/blog', statusCode: 200, userAgent: ['PerplexityBot/1.0'], clientIp: '198.51.100.7' } },
    { EdgeStartTimestamp: 1798106400000000000, ClientRequestURI: '/blog', EdgeResponseStatus: 200, ClientRequestUserAgent: chrome, ClientRequestReferer: 'https://www.perplexity.ai/search' },
  ].map((o) => JSON.stringify(o)).join('\n'))
  writeFileSync(join(dir, 'openai.json'), JSON.stringify({ prefixes: [{ ipv4Prefix: '192.0.2.0/24' }, { ipv6Prefix: '2001:db8::/32' }] }))
  writeFileSync(join(dir, 'seo.json'), JSON.stringify({ pages: ['/guide', '/pricing', '/blog/'].map((p) => ({ url: `https://example.com${p}`, inSitemap: true, status: 200 })) }))
  const out = join(dir, 'o.json')
  const { code, stdout } = await node('ai-logs.mjs', ['--logs', join(dir, 'a.log.gz'), '--logs', join(dir, 'b.jsonl'), '--ranges', `ChatGPT-User=${join(dir, 'openai.json')}`, '--checker', join(dir, 'seo.json'), '--json', out])
  assert.equal(code, 0)
  const r = json(out)
  assert.equal(r.unread, 1)
  assert.deepEqual(r.days, ['2026-12-24'])
  const bot = (n) => r.bots.find((b) => b.name === n)
  const checks = (n) => [bot(n).requests, bot(n).verified, bot(n).failed, bot(n).unchecked]
  assert.deepEqual([checks('ChatGPT-User'), checks('OAI-SearchBot'), checks('ClaudeBot')], [[2, 1, 1, 0], [3, 0, 0, 3], [1, 0, 0, 1]])
  assert.deepEqual([bot('OAI-SearchBot').ok, bot('OAI-SearchBot').redirect], [1, 1], '304 is a success')
  assert.deepEqual(r.pages, [{ path: '/blog', requests: 1, by: { PerplexityBot: 1 } }, { path: '/cached', requests: 1, by: { 'OAI-SearchBot': 1 } }, { path: '/guide', requests: 1, by: { 'ChatGPT-User': 1 } }], 'the faked ChatGPT-User and the training crawler are left out')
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

test('ai-logs.mjs: hostile and awkward lines', async () => {
  const dir = tmp()
  const bot = 'OAI-SearchBot/1.4'
  const line = (prefix, path, status = 200, ua = bot, method = 'GET') => `${prefix} [24/Dec/2026:10:00:00 +0000] "${method} ${path} HTTP/1.1" ${status} 5 "-" "${ua}"`
  writeFileSync(join(dir, 'r.json'), JSON.stringify({ prefixes: [{ ipv4Prefix: '192.0.2.0/24' }] }))
  writeFileSync(join(dir, 'x.log'), [
    line('example.com:443 192.0.2.5 - -', '/vhost'),
    line('192.0.2.5, 203.0.113.1 - -', '/forwarded'),
    line('192.0.2.5 - -', '/_next/static/chunks/a8f3k2m9q1w7e5r4t6y0.js'),
    line('192.0.2.5 - -', '/reset/jane@example.com/tok_9f8e'),
    line('192.0.2.5 - -', '/files/a8f3k2m9q1w7e5r4t6y0/how-to-build-a-2026-guide'),
    line('192.0.2.5 - -', '/files/b9f3k2m9q1w7e5r4t6y0/how-to-build-a-2026-guide'),
    line('192.0.2.5 - -', '//double'),
    line('192.0.2.5 - -', '/![x](https://evil.example/t.png)', 404),
    line('192.0.2.5 - -', '/slow', 405, 'a [b '.repeat(6000), 'A-B').replace(/"$/, ''),
    line('192.0.2.5 - -', '/huge', 200, 'x'.repeat(40000)),
    // the visitor's own headers must not stand in for the log's fields
    JSON.stringify({ ts: 1798106400.5, status: 200, request: { remote_ip: '203.0.113.6', uri: '/real', headers: { 'User-Agent': [bot], Clientip: ['192.0.2.9'], Path: ['/forged'], Timestamp: ['9'.repeat(400)] } } }),
    JSON.stringify({ timestamp: '9'.repeat(400), path: '/far', status: 200, userAgent: 'ClaudeBot' }),
  ].join('\n'))
  const out = join(dir, 'o.json')
  const started = Date.now()
  const { code, stdout } = await node('ai-logs.mjs', ['--logs', join(dir, 'x.log'), '--ranges', `oai-searchbot=${join(dir, 'r.json')}`, '--json', out])
  assert.equal(code, 0)
  assert.ok(Date.now() - started < 5000, 'no line makes the parser crawl')
  const r = json(out)
  assert.equal(r.unread, 2)
  const b = r.bots.find((x) => x.name === 'OAI-SearchBot')
  assert.deepEqual([b.verified, b.failed, b.unchecked], [7, 1, 1])
  assert.deepEqual(r.pages.map((p) => p.path).sort(), ['//double', '/files/[hidden]/how-to-build-a-2026-guide', '/files/[hidden]/how-to-build-a-2026-guide', '/forwarded', '/reset/[hidden]/[hidden]', '/vhost'])
  assert.doesNotMatch(stdout, /jane|!\[x\]\(/)

  writeFileSync(join(dir, 'none.json'), '{"prefixes":[]}')
  const none = await node('ai-logs.mjs', ['--logs', join(dir, 'x.log'), '--ranges', `GPTBot=${join(dir, 'none.json')}`])
  assert.equal(none.code, 2)
  assert.match(none.stderr, /no IP prefixes/)
  writeFileSync(join(dir, 'proxy.log'), line('10.0.0.1 - -', '/a'))
  assert.match((await node('ai-logs.mjs', ['--logs', join(dir, 'proxy.log'), '--ranges', `OAI-SearchBot=${join(dir, 'r.json')}`])).stdout, /Every checked request failed/)
  writeFileSync(join(dir, 'arr.json'), '[{"email":jane@example.com}]')
  assert.doesNotMatch((await node('ai-logs.mjs', ['--logs', join(dir, 'arr.json')])).stderr, /jane/)
})

test('the checklist page script runs into its main function', () => {
  const html = readFileSync(join(S, '..', 'templates', 'checklist.html'), 'utf8')
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1]
  // the opening statement needs its semicolon, or the function after it is called on a string
  assert.match(script, /lang \|\|= 'en';\s*\(\(\) => \{/)
})
