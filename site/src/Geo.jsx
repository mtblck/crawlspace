import { useState } from 'react'
import { Shell } from './Shell.jsx'
import { REPO } from './data.js'
import { EVIDENCE, PROMPTS, SOURCES } from './geo-data.js'

/** The 95% Wilson range for k of n, in whole percent: the same math as ai-visibility.mjs. */
function range(k, n) {
  const z = 1.96
  const p = k / n
  const mid = p + (z * z) / (2 * n)
  const half = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))
  const at = (x) => Math.min(1, Math.max(0, x / (1 + (z * z) / n)))
  return { low: at(mid - half), high: at(mid + half) }
}
const pct = (x) => `${Math.round(x * 100)}%`

function Meter({ label, value }) {
  return (
    <div>
      <div className="cs-card-meta" style={{ fontSize: 12 }}>
        <span>{label}</span>
        <b style={{ color: 'var(--cs-ink)' }}>{value}%</b>
      </div>
      <span className="cs-pipe-bar" aria-hidden="true">
        <span className="cs-w" style={{ width: `${value}%` }} />
      </span>
    </div>
  )
}

function Matcher() {
  const [at, setAt] = useState(1)
  const p = PROMPTS[at]
  return (
    <section aria-labelledby="questions">
      <h2 id="questions" className="cs-h2">
        Start from what customers ask
      </h2>
      <p className="cs-sub">
        Crawlspace writes 10 to 25 questions people would ask an assistant, then finds the page that should answer each
        one. Here are four for Harbor, a made-up app. Pick one.
      </p>
      <div className="cs-geo-match">
        <div className="cs-stack" role="group" aria-label="Pick a question" style={{ gap: 8 }}>
          {PROMPTS.map((x, i) => (
            <button key={x.q} type="button" className="cs-ask" aria-pressed={at === i} onClick={() => setAt(i)}>
              {x.q}
            </button>
          ))}
        </div>
        <div className="cs-panel cs-pad cs-stack" aria-live="polite">
          <div className="cs-row" style={{ justifyContent: 'space-between' }}>
            <span className="cs-note">
              closest page <b style={{ color: 'var(--cs-ink)' }}>{p.page}</b>
            </span>
            <b className={`cs-verdict ${p.tone}`}>{p.verdict}</b>
          </div>
          <blockquote className="cs-quote">{p.quote}</blockquote>
          <div className="cs-g2">
            <Meter label="question’s words in the title" value={p.title} />
            <Meter label="in the best passage" value={p.passage} />
          </div>
          <p className="cs-note">
            missing: <span className="cs-p2">{p.missing.join(', ')}</span>
          </p>
          <div className="cs-finding" style={{ background: 'var(--cs-bg)' }}>
            <h3 className="cs-note" style={{ fontWeight: 400 }}>
              What Claude makes of it
            </h3>
            <p>{p.next}</p>
          </div>
        </div>
      </div>
      <p className="cs-note" style={{ marginTop: 14 }}>
        Page, percentages and missing words are real output from seo-check.mjs --prompts on Harbor’s fixed build.
      </p>
    </section>
  )
}

function RangeRow({ label, k, n, onChange, tone }) {
  const { low, high } = range(k, n)
  return (
    <div className="cs-stack" style={{ gap: 6 }}>
      <label className="cs-slider">
        <span className="cs-mono" style={{ fontSize: 13 }}>
          {label}: cited in{' '}
          <b style={{ color: tone }}>
            {k} of {n}
          </b>
        </span>
        <input type="range" min="0" max={n} value={k} onChange={(e) => onChange(Number(e.target.value))} />
      </label>
      <div className="cs-range" aria-hidden="true">
        <span style={{ left: pct(low), width: `${(high - low) * 100}%`, background: tone }} />
      </div>
      <span className="cs-note">
        The true rate could be anywhere from {pct(low)} to {pct(high)}
      </span>
    </div>
  )
}

function Repeats() {
  const [n, setN] = useState(5)
  const [before, setBefore] = useState(1)
  const [after, setAfter] = useState(3)
  const a = range(before, n)
  const b = range(after, n)
  const up = b.low > a.high
  const down = b.high < a.low
  const resize = (next) => {
    setBefore(Math.round((before / n) * next))
    setAfter(Math.round((after / n) * next))
    setN(next)
  }
  return (
    <section className="cs-section" aria-labelledby="repeats">
      <h2 id="repeats" className="cs-h2">
        One answer proves nothing
      </h2>
      <p className="cs-sub">
        Ask an assistant the same thing twice and it names different sources. So Crawlspace asks for repeats, shows the
        range they support, and only calls a change real when the two ranges don’t overlap.
      </p>
      <div className="cs-g2">
        <div className="cs-panel cs-pad cs-stack" style={{ gap: 20 }}>
          <div className="cs-row" role="group" aria-label="Times each question was asked">
            {[5, 10, 20, 40].map((x) => (
              <button key={x} type="button" className="cs-chip" aria-pressed={n === x} onClick={() => resize(x)}>
                {x} runs
              </button>
            ))}
          </div>
          <RangeRow label="Before" k={before} n={n} onChange={setBefore} tone="var(--cs-amber)" />
          <RangeRow label="After" k={after} n={n} onChange={setAfter} tone="var(--cs-cyan)" />
        </div>
        <div className="cs-panel cs-pad cs-stack" aria-live="polite">
          <span className="cs-note">verdict</span>
          <h3 className={`cs-h3 ${up || down ? 'cs-ok' : 'cs-p2'}`} style={{ fontSize: 28, lineHeight: 1.15 }}>
            {up ? 'A real gain' : down ? 'A real loss' : 'Could be chance'}
          </h3>
          <p style={{ margin: 0, color: 'var(--cs-muted)' }}>
            {up || down
              ? 'The two ranges don’t overlap, so the difference is bigger than luck explains. It still doesn’t say what caused it.'
              : 'The two ranges overlap. Ask more times before crediting, or blaming, the change you made.'}
          </p>
          <p className="cs-note" style={{ marginTop: 'auto' }}>
            Try the same rates at 40 runs. The numbers are yours to move; the math is the script’s own (95% Wilson
            interval).
          </p>
        </div>
      </div>
    </section>
  )
}

function Evidence() {
  return (
    <section className="cs-section" aria-labelledby="evidence">
      <h2 id="evidence" className="cs-h2">
        What gets pages cited, and what doesn’t
      </h2>
      <p className="cs-sub">
        GEO advice is full of guesses, so every recommendation carries a grade: documented by the operator, tested in an
        experiment, observed in real data, or plain judgment.
      </p>
      <div className="cs-g2">
        {[
          ['do', 'Worth doing', 'cs-ok'],
          ['skip', 'Skip it', 'cs-p2'],
        ].map(([key, title, tone]) => (
          <div key={key}>
            <h3 className={`cs-h3 ${tone}`} style={{ marginBottom: 12 }}>
              {title}
            </h3>
            <ul className="cs-panel cs-list">
              {EVIDENCE[key].map(([claim, detail, grade, source, href]) => (
                <li key={claim}>
                  <b>{claim}</b>
                  <span>{detail}</span>
                  <span className="cs-mono" style={{ fontSize: 12 }}>
                    {grade} · <a href={href}>{source}</a>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="cs-note" style={{ marginTop: 14 }}>
        <a href={`${REPO}/blob/main/skills/geo/evidence.md`}>Every source and its limits →</a>
      </p>
    </section>
  )
}

export function Geo() {
  return (
    <Shell current="geo">
      <div className="cs-wrap cs-main cs-in">
        <p className="cs-kicker">{'// /crawlspace:geo'}</p>
        <h1 className="cs-h1">When people ask an AI, does it cite you?</h1>
        <p className="cs-lead">
          SEO gets a page found and clicked. GEO, generative engine optimization, gets it used as a source in answers
          from ChatGPT, Google’s AI Mode, Copilot and Perplexity. Crawlspace finds which questions you answer, measures
          who gets cited, and says what to change.
        </p>

        <Matcher />
        <Repeats />

        <section className="cs-section" aria-labelledby="sources">
          <h2 id="sources" className="cs-h2">
            Measured from data you own
          </h2>
          <p className="cs-sub">
            Give it any of these four. The scripts read them as files, without calling any service, and keep them apart
            because each counts something different.
          </p>
          <ul className="cs-g4" style={{ margin: 0, padding: 0, listStyle: 'none' }}>
            {SOURCES.map((s) => (
              <li key={s.name} className="cs-panel cs-pad cs-stack">
                <h3 className="cs-h3" style={{ fontSize: 18 }}>
                  {s.name}
                </h3>
                <p style={{ margin: 0, fontSize: 14, color: 'var(--cs-muted)' }}>{s.what}</p>
                <p className="cs-note" style={{ marginTop: 'auto' }}>
                  {s.limit}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <Evidence />

        <section className="cs-panel cs-pad cs-stack cs-section" aria-labelledby="run-it">
          <h2 id="run-it" className="cs-h3">
            Try it on your site
          </h2>
          <pre className="cs-code">/crawlspace:geo https://your-site.com</pre>
          <p style={{ margin: 0, color: 'var(--cs-muted)' }}>
            You get a report with each question, the page for it, who is cited instead, and changes in order. No made-up
            GEO score, no traffic promises, and nothing changes on your site unless you ask.
          </p>
        </section>
      </div>
    </Shell>
  )
}
