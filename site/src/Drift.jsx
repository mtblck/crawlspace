import { useState } from 'react'
import { Shell } from './Shell.jsx'
import { sevClass } from './data.js'

// Example changes. The ids, grades and messages are the checker's own wording.
const SCENARIOS = [
  {
    label: 'A staging robots.txt ships',
    page: '/robots.txt',
    sev: 'P1',
    id: 'drift.robots-search',
    before: 'User-agent: *\nAllow: /\n\nGooglebot: allowed',
    after: 'User-agent: *\nDisallow: /\n\nGooglebot: blocked',
    msg: 'robots.txt now blocks Googlebot from the home page (Disallow: /); it was allowed at the baseline.',
  },
  {
    label: 'Someone noindexes pricing',
    page: '/pricing',
    sev: 'P1',
    id: 'drift.noindex',
    before: 'status 200\nrobots: (none)\nindexable',
    after: 'status 200\nrobots: noindex\nnot indexable',
    msg: 'Indexable at the baseline, now noindex (noindex).',
  },
  {
    label: 'A route starts failing',
    page: '/blog',
    sev: 'P1',
    id: 'drift.status',
    before: 'status 200',
    after: 'status 500',
    msg: 'Answered 200 at the baseline and now answers 500.',
  },
  {
    label: 'SSR breaks; the words vanish',
    page: '/features',
    sev: 'P2',
    id: 'drift.content-lost',
    before: 'served HTML: 192 words\nrendered:    192 words',
    after: 'served HTML:   0 words\nrendered:    192 words',
    msg: 'The served HTML had 192 words at the baseline and has 0 now.',
  },
  {
    label: 'The share image goes missing',
    page: '/blog/read-it-later…',
    sev: 'P2',
    id: 'drift.social-image-lost',
    before: 'og:image  /og/post.png',
    after: 'og:image  (none)',
    msg: 'Had a share image (/og/post.png) at the baseline, now has none: shared links lose their picture.',
  },
  {
    label: 'An edit drops the canonical',
    page: '/about',
    sev: 'P2',
    id: 'drift.canonical-lost',
    before: 'canonical  /about',
    after: 'canonical  (none)',
    msg: 'Had a canonical (/about) at the baseline, now has none.',
  },
]

const STATS = [
  ['10', 'kinds of drift graded', '4 of them P1: status, noindex, canonical, search crawler blocked'],
  ['3', 'changes listed to confirm', 'titles, descriptions and H1s that changed: maybe on purpose'],
  ['±', 'score and kinds, gained and gone', 'the audit uses it to prove its own fixes'],
]

export function Drift() {
  const [i, setI] = useState(0)
  const c = SCENARIOS[i]
  const p1 = c.sev === 'P1'
  const tone = p1 ? 'var(--cs-red)' : 'var(--cs-amber)'

  return (
    <Shell current="drift">
      <div className="cs-wrap cs-main cs-in">
        <p className="cs-kicker">{'// seo-check.mjs --baseline last.json'}</p>
        <h1 className="cs-h1" style={{ maxWidth: '14em' }}>
          Catch the deploy that quietly broke your SEO.
        </h1>
        <p className="cs-lead">
          Save a run, then compare the next one against it. Crawlspace re-checks every page from the baseline and grades
          what got worse. A P1 regression makes the run exit 1, so it can stop a deploy before anyone notices the
          traffic dip.
        </p>

        <div className="cs-side">
          <div className="cs-stack" style={{ gap: 8 }} role="group" aria-label="Ship a change">
            <span className="cs-note">Ship a change (examples)</span>
            {SCENARIOS.map((s, n) => (
              <button
                key={s.id}
                type="button"
                className="cs-fam cs-fam-row"
                aria-pressed={i === n}
                onClick={() => setI(n)}
              >
                <span style={{ fontSize: 15 }}>{s.label}</span>
                <span className={`cs-sev ${sevClass(s.sev)}`}>{s.sev}</span>
              </button>
            ))}
          </div>

          <section className="cs-panel cs-in" key={i} style={{ overflow: 'hidden' }} aria-live="polite">
            <div className="cs-fig-bar cs-note">
              <span>{c.page}</span>
              <span>baseline → this run</span>
            </div>
            <div className="cs-diff">
              <div className="cs-diff-side">
                <div className="cs-note">BASELINE</div>
                <pre>{c.before}</pre>
              </div>
              <div aria-hidden="true" className="cs-diff-arrow cs-nudge">
                →
              </div>
              <div className="cs-diff-side" style={{ borderColor: tone }}>
                <div className="cs-note" style={{ color: tone }}>
                  THIS RUN
                </div>
                <pre style={{ color: 'var(--cs-ink)' }}>{c.after}</pre>
              </div>
            </div>
            <div className="cs-stack" style={{ padding: '0 18px 18px' }}>
              <div className="cs-finding">
                <span className="cs-mono" style={{ fontSize: 13 }}>
                  <b className={sevClass(c.sev)}>{c.sev}</b> {c.id}
                </span>
                <p>{c.msg}</p>
              </div>
              <div className="cs-row" style={{ gap: 14 }}>
                <span className="cs-note">deploy gate</span>
                <span className="cs-gate cs-grow" style={{ background: tone }}>
                  {p1 ? 'exit 1 · deploy blocked' : 'exit 0 · reported'}
                </span>
                <span style={{ fontSize: 13, color: 'var(--cs-muted)' }}>
                  {p1 ? 'P1 drift fails the run.' : 'Graded and listed; the deploy goes ahead.'}
                </span>
              </div>
            </div>
          </section>
        </div>

        <section className="cs-g3 cs-section" aria-label="Drift in numbers">
          {STATS.map(([n, label, note]) => (
            <div key={label} className="cs-panel cs-pad">
              <div className="cs-stat-n">{n}</div>
              <div style={{ marginTop: 6 }}>{label}</div>
              <div className="cs-note" style={{ marginTop: 6 }}>
                {note}
              </div>
            </div>
          ))}
        </section>

        <section className="cs-section" aria-labelledby="ci">
          <h2 id="ci" className="cs-h3" style={{ marginBottom: 12 }}>
            In CI
          </h2>
          <pre className="cs-code cs-panel">
            <span className="cs-dim"># save a run from production once</span>
            {'\nnode scripts/seo-check.mjs --url https://your-site.com --json seo-main.json\n'}
            <span className="cs-dim"># then on every preview deploy</span>
            {'\nnode scripts/seo-check.mjs --url $PREVIEW_URL --baseline seo-main.json   '}
            <span className="cs-p1"># exits 1 on P1 drift</span>
          </pre>
        </section>
      </div>
    </Shell>
  )
}
