import { useEffect, useRef, useState } from 'react'
import { Shell } from './Shell.jsx'

const TABS = [
  ['brief', 'Brief a new page'],
  ['refresh', 'Refresh queue'],
  ['templates', 'Template pages'],
]

// An example brief, for illustration.
const BRIEF = [
  ['Check first', 'No existing page targets this query.'],
  ['Intent', 'How-to, from what ranks: steps with screenshots.'],
  ['Title', 'Export your reading highlights (Markdown, CSV, Notion)'],
  ['Description', 'Every highlight in one file, in three clicks. Steps for each format.'],
  ['Slug', '/guides/export-highlights'],
  [
    'Outline',
    'Which formats and why\nStep by step, per format\nWhat only this app can say: highlights keep their notes\nQuestions people ask',
  ],
  ['Links + schema', 'From /features and /guides; HowTo-style steps, Article markup'],
  ['Evidence', 'Screenshots of each export; a sample file to download'],
]

function Brief() {
  const [built, setBuilt] = useState(BRIEF.length)
  const timer = useRef(null)
  useEffect(() => () => clearInterval(timer.current), [])
  const build = () => {
    clearInterval(timer.current)
    setBuilt(0)
    timer.current = setInterval(() => {
      setBuilt((b) => {
        if (b + 1 >= BRIEF.length) clearInterval(timer.current)
        return b + 1
      })
    }, 380)
  }
  const building = built < BRIEF.length

  return (
    <div className="cs-side cs-side-wide cs-in">
      <div className="cs-stack">
        <h2 className="cs-h3" style={{ fontSize: 28 }}>
          A brief for a page that doesn’t exist yet
        </h2>
        <p style={{ margin: 0, color: 'var(--cs-muted)' }}>
          First it checks no existing page already targets the query, so you don’t build your own competitor. Then it
          reads what ranks and writes the brief.
        </p>
        <pre className="cs-code cs-panel" style={{ whiteSpace: 'pre-wrap' }}>
          {'/crawlspace:page brief "export reading highlights"'}
        </pre>
        <button
          type="button"
          className="cs-btn"
          style={{ alignSelf: 'flex-start' }}
          onClick={() => !building && build()}
          aria-disabled={building}
        >
          {building ? 'Building…' : 'Watch it build'}
        </button>
        <p className="cs-note">Example query and brief, for illustration.</p>
      </div>
      <dl className="cs-panel cs-pad cs-brief" aria-live="polite" aria-busy={building}>
        {BRIEF.map(([k, v], i) => {
          const done = built > i
          return (
            <div key={k} className={done ? 'cs-in' : undefined} style={{ opacity: done ? 1 : 0.3 }}>
              <dt className="cs-mono" style={{ color: done ? 'var(--cs-cyan)' : 'var(--cs-faint)' }}>
                {k}
              </dt>
              <dd>{done ? v : '…'}</dd>
            </div>
          )
        })}
      </dl>
    </div>
  )
}

// Example pages, for illustration: [page, signals, what to do].
const QUEUE = [
  [
    '/blog/best-read-later-apps',
    ['lost', 'dated'],
    'Two of the apps it compares have shut down. Update the list and the date.',
  ],
  ['/guides/setup', ['striking'], 'Ranks 11 for “read later setup”. Add the missing section on browser extensions.'],
  ['/pricing', ['stale', 'lost'], 'Plan names changed in the app but not on the page.'],
  ['/blog/reading-habits', ['stale'], 'Still accurate. Refresh the examples; keep the URL.'],
  ['/features/highlights', ['striking', 'dated'], 'Screenshots show the old editor.'],
]
const SIGNALS = {
  all: 'All',
  lost: 'Lost clicks',
  dated: 'Out of date',
  stale: 'No edit in 12 months',
  striking: 'Striking distance',
}

function Refresh() {
  const [signal, setSignal] = useState('all')
  let n = 0
  return (
    <div className="cs-side cs-side-wide cs-in">
      <div className="cs-stack">
        <h2 className="cs-h3" style={{ fontSize: 28 }}>
          A queue of pages to update
        </h2>
        <p style={{ margin: 0, color: 'var(--cs-muted)' }}>
          Built from four signals: clicks lost in Search Console, content that’s out of date, the real last-edit date
          (not a build-time lastmod), and queries sitting in striking distance.
        </p>
        <div className="cs-row" role="group" aria-label="Filter by signal" style={{ gap: 6 }}>
          {Object.entries(SIGNALS).map(([k, label]) => (
            <button
              key={k}
              type="button"
              className="cs-chip cs-chip-soft"
              style={{ minHeight: 40, fontSize: 12 }}
              aria-pressed={signal === k}
              onClick={() => setSignal(k)}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="cs-note">Example pages, for illustration.</p>
      </div>
      <ol className="cs-panel cs-queue">
        {QUEUE.map(([page, keys, todo]) => {
          const on = signal === 'all' || keys.includes(signal)
          return (
            <li key={page} style={{ opacity: on ? 1 : 0.35 }}>
              <span className="cs-queue-n" aria-hidden="true">
                {on ? ++n : '·'}
              </span>
              <div className="cs-stack" style={{ gap: 6 }}>
                <span className="cs-mono" style={{ fontSize: 13, overflowWrap: 'anywhere' }}>
                  {page}
                </span>
                <span className="cs-row" style={{ gap: 6 }}>
                  {keys.map((k) => (
                    <span key={k} className="cs-tag">
                      {SIGNALS[k]}
                    </span>
                  ))}
                </span>
                <span style={{ fontSize: 13, color: 'var(--cs-muted)' }}>{todo}</span>
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

const PAGES3 = ['/integrations/slack', '/integrations/notion', '/integrations/drive']

function Slider({ label, value, unit = '', ...props }) {
  return (
    <label className="cs-slider">
      <span className="cs-mono" style={{ fontSize: 13 }}>
        {label}{' '}
        <b className="cs-p2">
          {value}
          {unit}
        </b>
      </span>
      <input type="range" value={value} {...props} />
    </label>
  )
}

function Templates() {
  const [sim, setSim] = useState(72)
  const [own, setOwn] = useState(140)
  const [share, setShare] = useState(55)
  const dup = sim >= 60
  const thin = own <= 200
  const bloat = (dup || thin) && share >= 50
  const verdicts = [
    ['programmatic.near-duplicate', dup && 'P2', '60% or more alike once the header and footer are set aside.'],
    ['programmatic.thin', thin && 'P3', 'About 200 words of their own or fewer.'],
    ['programmatic.bloat', bloat && 'P2', 'Weak template pages make up half the sitemap or more.'],
  ]
  return (
    <div className="cs-side cs-side-wide cs-in">
      <div className="cs-stack">
        <h2 className="cs-h3" style={{ fontSize: 28 }}>
          Template pages, checked as a group
        </h2>
        <p style={{ margin: 0, color: 'var(--cs-muted)' }}>
          The checker groups sitemap URLs by pattern (/tools/*, /integrations/*, x-vs-y), samples three pages of each
          large group, and compares their text with the header and footer set aside. Move the sliders.
        </p>
        <Slider
          label="How alike are the /integrations/* pages?"
          value={sim}
          unit="%"
          min="10"
          max="95"
          onChange={(e) => setSim(Number(e.target.value))}
        />
        <Slider
          label="Words of their own:"
          value={own}
          min="40"
          max="900"
          step="20"
          onChange={(e) => setOwn(Number(e.target.value))}
        />
        <Slider
          label="Share of the sitemap:"
          value={share}
          unit="%"
          min="5"
          max="90"
          onChange={(e) => setShare(Number(e.target.value))}
        />
      </div>
      <div className="cs-panel cs-pad cs-stack" aria-live="polite">
        <div className="cs-pages3" aria-hidden="true">
          {PAGES3.map((p) => (
            <div key={p}>
              <span className="cs-note" style={{ fontSize: 11, overflowWrap: 'anywhere' }}>
                {p}
              </span>
              <div className="cs-page3">
                <span className="cs-page3-band" />
                <span className="cs-page3-shared cs-w" style={{ height: `${sim}%` }} />
                <span style={{ flex: 1, background: 'var(--cs-raise)' }} />
                <span className="cs-page3-band" />
              </div>
            </div>
          ))}
        </div>
        <span className="cs-note">
          Header and footer set aside (dark bands). The middle band is the text the pages share.
        </span>
        {verdicts.map(([id, sev, rule]) => (
          <div
            key={id}
            className="cs-finding"
            style={{
              borderColor: sev === 'P2' ? 'var(--cs-amber)' : undefined,
            }}
          >
            <span className="cs-mono" style={{ fontSize: 13 }}>
              <b className={sev === 'P2' ? 'cs-p2' : sev === 'P3' ? 'cs-p3' : 'cs-ok'}>{sev || 'ok'}</b> {id}
            </span>
            <div style={{ fontSize: 13, color: 'var(--cs-muted)', marginTop: 4 }}>{rule}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function Content() {
  const [tab, setTab] = useState('brief')
  return (
    <Shell current="content">
      <div className="cs-wrap cs-main cs-in">
        <p className="cs-kicker">{'// /crawlspace:page brief · refresh · template pages'}</p>
        <h1 className="cs-h1">What to write next, what to update, and what to cut.</h1>
        <p className="cs-lead">
          Three jobs that used to need a content strategist and a paid keyword tool. All three start from what’s on your
          site and what already ranks.
        </p>
        <div className="cs-row" role="group" aria-label="Content tools" style={{ gap: 6, marginBottom: 18 }}>
          {TABS.map(([k, label]) => (
            <button key={k} type="button" className="cs-chip" aria-pressed={tab === k} onClick={() => setTab(k)}>
              {label}
            </button>
          ))}
        </div>
        {tab === 'brief' && <Brief />}
        {tab === 'refresh' && <Refresh />}
        {tab === 'templates' && <Templates />}
      </div>
    </Shell>
  )
}
