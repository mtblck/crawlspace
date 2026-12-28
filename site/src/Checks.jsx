import { useState } from 'react'
import { Shell } from './Shell.jsx'
import { CHECK_COUNT as TOTAL, CHECK_GROUPS, NEWS_VERSION, isNewCheck, sevClass } from './data.js'

const ALL = CHECK_GROUPS.flatMap((g) => g.checks)
const NEW_COUNT = ALL.filter(([id]) => isNewCheck(id)).length
const LARGEST = Math.max(...CHECK_GROUPS.map((g) => g.checks.length))
// A two-grade check (P1/P2) counts under both grades in the filters, and under its worse one in the bar.
const canBe = (p) => ALL.filter(([, sev]) => sev.includes(p)).length
const worst = (p) => ALL.filter(([, sev]) => sev.startsWith(p)).length

const GRADES = [
  ['all', 'All', TOTAL, 'var(--cs-cyan)'],
  ['P1', 'P1 can block indexing', canBe('P1'), 'var(--cs-red)'],
  ['P2', 'P2 costs clicks', canBe('P2'), 'var(--cs-amber)'],
  ['P3', 'P3 polish', canBe('P3'), 'var(--cs-faint)'],
]
const FAMILIES = [{ name: 'All families', checks: ALL, idx: -1 }, ...CHECK_GROUPS.map((g, idx) => ({ ...g, idx }))]
const pct = (n) => `${((n / TOTAL) * 100).toFixed(1)}%`

/** The share of each grade as a bar, then the grade buttons and the search. */
function Filters({ grade, onGrade, q, onQ }) {
  return (
    <section className="cs-panel cs-pad cs-stack" style={{ marginBottom: 20 }} aria-label="Filter the checks">
      <div
        className="cs-gradebar"
        role="img"
        aria-label={`${worst('P1')} checks are P1 at worst, ${worst('P2')} P2 and the rest P3`}
      >
        <span className="cs-w" style={{ width: pct(worst('P1')), background: 'var(--cs-red)' }} />
        <span className="cs-w" style={{ width: pct(worst('P2')), background: 'var(--cs-amber)' }} />
        <span
          className="cs-w"
          style={{
            width: pct(TOTAL - worst('P1') - worst('P2')),
            background: 'var(--cs-faint)',
          }}
        />
      </div>
      <div className="cs-row">
        <div className="cs-row" role="group" aria-label="Grade" style={{ gap: 8 }}>
          {GRADES.map(([id, label, n, dot]) => (
            <button
              key={id}
              type="button"
              className="cs-chip cs-chip-soft"
              aria-pressed={grade === id}
              onClick={() => onGrade(id)}
            >
              <span
                aria-hidden="true"
                style={{
                  display: 'inline-block',
                  width: 8,
                  height: 8,
                  borderRadius: 2,
                  background: dot,
                }}
              />{' '}
              {label} · {n}
            </button>
          ))}
        </div>
        <label className="cs-search">
          <span className="cs-note">search</span>
          <input
            type="search"
            value={q}
            onChange={(e) => onQ(e.target.value)}
            placeholder="canonical, img, drift…"
          />
        </label>
      </div>
    </section>
  )
}

/** The families, each with how many of its checks pass the filters (`match`). */
function Families({ fam, onFam, match }) {
  return (
    <div className="cs-stack" style={{ gap: 8 }} role="group" aria-label="Family">
      {FAMILIES.map((f) => {
        const shown = f.checks.filter(match).length
        return (
          <button
            key={f.name}
            type="button"
            className="cs-fam"
            aria-pressed={fam === f.idx}
            onClick={() => onFam(f.idx)}
          >
            <span className="cs-card-meta" style={{ fontSize: 13 }}>
              <b
                style={{
                  fontFamily: 'var(--cs-sans)',
                  fontSize: 15,
                  color: 'var(--cs-ink)',
                }}
              >
                {f.name}
              </b>
              <span style={{ color: 'var(--cs-cyan)' }}>
                {shown}/{f.checks.length}
              </span>
            </span>
            <span className="cs-pipe-bar" aria-hidden="true">
              <span
                className="cs-w"
                style={{
                  width: f.idx === -1 ? '100%' : `${Math.round((f.checks.length / LARGEST) * 100)}%`,
                }}
              />
            </span>
          </button>
        )
      })}
    </div>
  )
}

/** The checks that pass, in the picked family (`group`) or in all of them. */
function Results({ group, ids }) {
  return (
    <section className="cs-panel cs-pad cs-stack" style={{ minHeight: 520 }} aria-live="polite">
      <div
        className="cs-row"
        style={{
          justifyContent: 'space-between',
          alignItems: 'baseline',
        }}
      >
        <h2 className="cs-h3">{group ? group.name : 'All families'}</h2>
        <span className="cs-note">
          {ids.length} shown · {ids.filter(([id]) => isNewCheck(id)).length} new
        </span>
      </div>
      <p style={{ margin: 0, color: 'var(--cs-muted)', maxWidth: '52em' }}>
        {group
          ? group.blurb
          : `${TOTAL} checks in ${CHECK_GROUPS.length} families. ${NEW_COUNT} of them are new in ${NEWS_VERSION}.`}
      </p>
      {ids.length ? (
        <ul className="cs-ids">
          {ids.map(([id, sev]) => (
            <li key={id}>
              <span className={`cs-sev ${sevClass(sev)}`} style={{ minWidth: 38 }}>
                {sev}
              </span>
              <span
                className="cs-mono"
                style={{
                  flex: 1,
                  fontSize: 13,
                  overflowWrap: 'anywhere',
                }}
              >
                {id}
              </span>
              {isNewCheck(id) && <span className="cs-new">NEW</span>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="cs-note">No check matches that.</p>
      )}
    </section>
  )
}

export function Checks() {
  const [fam, setFam] = useState(-1)
  const [grade, setGrade] = useState('all')
  const [q, setQ] = useState('')
  const query = q.trim().toLowerCase()
  const match = ([id, sev]) => (grade === 'all' || sev.includes(grade)) && (!query || id.includes(query))

  const group = fam === -1 ? null : CHECK_GROUPS[fam]
  const ids = (group ? group.checks : ALL).filter(match)

  return (
    <Shell current="checks">
      <div className="cs-wrap cs-main cs-in">
        <p className="cs-kicker">{'// every check, counted from the source'}</p>
        <h1 className="cs-h1">{TOTAL} checks. Here’s every one.</h1>
        <p className="cs-lead">
          Each check has an id you’ll see in the report, a grade, and evidence behind it. Pick a family, filter by
          grade, or search. The ones marked new arrived in {NEWS_VERSION}.
        </p>

        <Filters grade={grade} onGrade={setGrade} q={q} onQ={setQ} />

        <div className="cs-side">
          <Families fam={fam} onFam={setFam} match={match} />

          <Results group={group} ids={ids} />
        </div>

        <p className="cs-note" style={{ marginTop: 28, maxWidth: '60em' }}>
          Four checks grade by how bad it is (page.status, img.heavy, social.image-heavy, social.image-small), so they
          show two grades and count under both in the filters. Drift and redirect checks run only with --baseline and
          --redirects.
        </p>
      </div>
    </Shell>
  )
}
