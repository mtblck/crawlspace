import { useEffect, useRef, useState } from 'react'
import { Shell } from './Shell.jsx'
import { pathOf } from './data.js'

const FLAGS = [
  ['crawl', '--crawl 300', 'walk the links'],
  ['baseline', '--baseline last.json', 'compare runs'],
  ['redirects', '--redirects old-urls.csv', 'check a migration'],
  ['prompts', '--prompts prompts.csv', 'match AI questions'],
]

// [script, what it does, the page about it, that link's text]
const HELPERS = [
  [
    'field-cwv.mjs',
    'Real-user LCP, INP and CLS at the 75th percentile from the PageSpeed Insights API. Works without a key; a free key adds quota.',
  ],
  ['gsc.mjs', 'Reads a Search Console export.', 'search-console', 'See what it finds →'],
  [
    'ai-visibility.mjs',
    'Reads Bing’s and Google’s AI reports, and answers you logged yourself.',
    'geo',
    'See what it measures →',
  ],
  ['ai-logs.mjs', 'Reads server logs for AI crawlers and the visits assistants send. Leaves out IP addresses.'],
]

// The order seo-check.mjs works in. Flagged stages only run with their flag.
function stagesFor(on) {
  const s = [
    ['robots.txt', 'RFC 9309 matching, an access table for 21 crawlers, Content-Signal lines', '21 crawlers checked'],
    ['Sitemap', 'The sitemap or index: limits, redirects, hosts, real lastmod dates', 'URLs listed'],
    ['Sample', 'An even sample of sitemap URLs, plus a made-up URL to catch soft 404s', 'pages picked'],
  ]
  if (on.crawl)
    s.push([
      'Walk links',
      'From the home page: depth, orphans, inbound links per page, anchor text',
      'link graph',
      '--crawl',
    ])
  s.push(
    ['Fetch raw', 'What a crawler gets, with no JavaScript: titles, canonicals, tags, words', 'served HTML'],
    ['Render', 'The same pages in Playwright when it’s installed, and what changed', 'rendered HTML'],
    ['Images', 'Up to 150 same-site images: weight, format, srcset, a lazy LCP image', 'images measured'],
    ['Templates', 'Groups like /tools/* or x-vs-y, sampled and compared for near-duplicates', 'template groups'],
    [
      'AI fetchers',
      'Requests as OAI-SearchBot, ChatGPT-User, Claude-User and PerplexityBot to spot firewalls',
      'agent access',
    ],
  )
  if (on.redirects)
    s.push([
      'Old URLs',
      'Each old URL followed: one 301 hop to a live, indexable, self-canonical page',
      'redirect.* findings',
      '--redirects',
    ])
  if (on.baseline)
    s.push([
      'Compare',
      'Every baseline page re-checked: status, noindex, canonical, words, share image, schema',
      'drift.* findings',
      '--baseline',
    ])
  if (on.prompts)
    s.push([
      'Match questions',
      'The page and passage closest to each question people ask AI assistants, and the words missing',
      'prompt table',
      '--prompts',
    ])
  s.push(['Grade', 'Each finding verified, graded P1, P2 or P3, then scored. Exit 1 on a P1', 'seo.md + seo.json'])
  return s
}

function Pipeline() {
  const [on, setOn] = useState({
    crawl: true,
    baseline: false,
    redirects: false,
    prompts: false,
  })
  const [stage, setStage] = useState(-1)
  const timer = useRef(null)
  const stages = stagesFor(on)
  const n = stages.length

  useEffect(() => () => clearInterval(timer.current), [])

  const play = () => {
    clearInterval(timer.current)
    setStage(0)
    timer.current = setInterval(() => {
      setStage((s) => {
        if (s >= n - 1) {
          clearInterval(timer.current)
          return n
        }
        return s + 1
      })
    }, 650)
  }
  const flip = (k) => {
    clearInterval(timer.current)
    setStage(-1)
    setOn((o) => ({ ...o, [k]: !o[k] }))
  }

  const command = [
    'node scripts/seo-check.mjs --url https://your-site.com',
    ...FLAGS.filter(([k]) => on[k]).map(([, f]) => f),
    '--md seo.md --json seo.json',
  ].join(' ')

  return (
    <>
      <section className="cs-panel cs-pad cs-stack" aria-label="Build a run">
        <div className="cs-row" role="group" aria-label="Options">
          {FLAGS.map(([k, flag, what]) => (
            <button key={k} type="button" className="cs-chip" aria-pressed={on[k]} onClick={() => flip(k)}>
              {on[k] ? '■' : '□'} {flag} <span style={{ opacity: 0.75 }}>· {what}</span>
            </button>
          ))}
        </div>
        <pre className="cs-code" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
          <span className="cs-dim">$</span> {command}
          <span className="cs-caret" aria-hidden="true">
            ▍
          </span>
        </pre>
        <div className="cs-row">
          <button
            type="button"
            className="cs-btn"
            onClick={() => !(stage >= 0 && stage < n) && play()}
            aria-disabled={stage >= 0 && stage < n}
          >
            {stage >= n ? 'Replay' : stage >= 0 ? 'Running…' : 'Play the run'}
          </button>
          <span className="cs-note" aria-live="polite">
            {stage >= n
              ? `Done · ${n} stages`
              : stage >= 0
                ? `Stage ${stage + 1} of ${n}: ${stages[stage][0]}`
                : `${n} stages`}
          </span>
        </div>
      </section>

      <ol className="cs-pipe">
        {stages.map(([name, what, out, flag], i) => {
          const done = stage > i
          const active = stage === i
          return (
            <li
              key={name}
              className="cs-pipe-step cs-in"
              data-state={done ? 'done' : active ? 'active' : stage === -1 ? 'idle' : 'waiting'}
            >
              <span className="cs-card-meta">
                <span>{String(i + 1).padStart(2, '0')}</span>
                {flag && <span className="cs-p2">{flag}</span>}
              </span>
              <b style={{ fontSize: 17 }}>{name}</b>
              <span
                style={{
                  fontSize: 13,
                  color: 'var(--cs-muted)',
                  lineHeight: 1.45,
                }}
              >
                {what}
              </span>
              <span
                className="cs-mono"
                style={{
                  marginTop: 'auto',
                  fontSize: 12,
                  color: done ? 'var(--cs-cyan)' : 'var(--cs-faint)',
                }}
              >
                {done ? out : active ? 'running…' : stage === -1 ? `→ ${out}` : '·'}
              </span>
              <span className="cs-pipe-bar" aria-hidden="true">
                <span className="cs-w" style={{ width: done ? '100%' : active ? '50%' : '0%' }} />
              </span>
            </li>
          )
        })}
      </ol>
    </>
  )
}

export function Run() {
  return (
    <Shell current="run">
      <div className="cs-wrap cs-main cs-in">
        <p className="cs-kicker">{'// one run, start to finish'}</p>
        <h1 className="cs-h1" style={{ maxWidth: '14em' }}>
          What happens when you type /crawlspace:audit
        </h1>
        <p className="cs-lead">
          The checker is one Node file with zero dependencies. It only sends GET requests to the site it’s pointed at.
          Add a flag below to see what it adds to the run, then press play.
        </p>

        <Pipeline />

        <section className="cs-g2 cs-section">
          <div className="cs-panel cs-pad cs-stack">
            <h2 className="cs-h3">How the score is counted</h2>
            <p className="cs-dim" style={{ margin: 0, color: 'var(--cs-muted)' }}>
              Each kind of problem costs points once, however many pages have it. The score never goes below 0, and it’s
              a gauge for comparing runs, not a ranking prediction.
            </p>
            <div className="cs-g3 cs-mono" style={{ gap: 10 }}>
              {[
                ['P1 −12', 'blocks indexing', 'cs-p1'],
                ['P2 −4', 'costs visibility or clicks', 'cs-p2'],
                ['P3 −1', 'polish', 'cs-p3'],
              ].map(([n, what, c]) => (
                <div key={n} className="cs-finding">
                  <b className={c}>{n}</b>
                  <div
                    style={{
                      fontSize: 12,
                      color: 'var(--cs-muted)',
                      marginTop: 6,
                    }}
                  >
                    {what}
                  </div>
                </div>
              ))}
            </div>
            <p className="cs-mono" style={{ margin: 0, fontSize: 13 }}>
              Harbor: 100 − 9×4 − 9×1 = <b className="cs-p2">55</b>
            </p>
          </div>
          <div className="cs-panel cs-pad cs-stack">
            <h2 className="cs-h3">Four helpers that run apart</h2>
            <p style={{ margin: 0, color: 'var(--cs-muted)' }}>
              They’re kept out of the checker. One asks Google; the other three only read files you give them.
            </p>
            {HELPERS.map(([name, body, page, more]) => (
              <div key={name} className="cs-finding">
                <b className="cs-mono" style={{ fontSize: 13, color: 'var(--cs-cyan)' }}>
                  {name}
                </b>
                <p>
                  {body}
                  {page && (
                    <>
                      {' '}
                      <a href={pathOf(page)}>{more}</a>
                    </>
                  )}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </Shell>
  )
}
