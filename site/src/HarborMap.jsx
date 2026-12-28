import { useState } from 'react'
import { Segmented } from './Shell.jsx'
import { CRAWL_PATH, EDGES, HARBOR, findingsOn } from './harbor-map-data.js'
import { HARBOR_FILES, pathOf, sevClass } from './data.js'

/** One page on the map: a ring, its number of findings and its path. */
function MapNode({ k, before, on, onSelect }) {
  const p = HARBOR[k]
  const n = findingsOn(k, before).length
  return (
    <g
      className="cs-node"
      opacity={before && k !== 'home' ? 0.6 : 1}
      onClick={() => onSelect(k)}
      aria-hidden="true"
    >
      <circle
        className="cs-node-ring"
        cx={p.x}
        cy={p.y}
        r="26"
        fill="#0b1424"
        stroke={on ? '#a6ecf7' : n ? '#f2b84b' : '#5ad1e6'}
        strokeWidth={on ? 3 : 1.5}
      />
      <text
        x={p.x}
        y={p.y + 5}
        textAnchor="middle"
        fontWeight="700"
        fontSize="15"
        fill={n ? '#f2b84b' : '#5ad1e6'}
      >
        {n}
      </text>
      <text
        x={p.x}
        y={p.y + 44}
        textAnchor="middle"
        fontFamily="var(--cs-mono)"
        fontSize="13"
        fill="#dbe6f5"
      >
        {p.label}
      </text>
    </g>
  )
}

/** The map itself: dashed links and a pulse before the fixes, a dot walking real links after. */
function MapDrawing({ keys, shown, before, caption, onSelect }) {
  return (
    <svg viewBox="0 0 800 470" role="img" aria-label={`Harbor’s site map: ${caption}`}>
      <g fill="none" strokeWidth="1.5">
        {EDGES.map(([a, b]) => (
          <path
            key={a + b}
            className={before ? 'cs-dash' : undefined}
            d={`M${HARBOR[a].x} ${HARBOR[a].y} L${HARBOR[b].x} ${HARBOR[b].y}`}
            stroke={before ? '#3b4e72' : '#5ad1e6'}
          />
        ))}
      </g>
      {before ? (
        <>
          <circle className="cs-pulse" cx="400" cy="90" r="10" fill="none" stroke="#f2b84b" strokeWidth="2" />
          <text x="400" y="40" textAnchor="middle" fontFamily="var(--cs-mono)" fontSize="12" fill="#f2b84b">
            0 &lt;a href&gt; links in the served HTML
          </text>
        </>
      ) : (
        <circle className="cs-motion-only" r="6" fill="#f2b84b">
          <animateMotion dur="7s" repeatCount="indefinite" path={CRAWL_PATH} />
        </circle>
      )}
      {keys.map((k) => (
        <MapNode key={k} k={k} before={before} on={shown === k} onSelect={onSelect} />
      ))}
    </svg>
  )
}

/** The map's pages as buttons, since its circles are for the mouse only. */
function PagePicker({ keys, shown, onSelect }) {
  return (
    <div
      className="cs-row"
      role="group"
      aria-label="Pick a page"
      style={{
        padding: '10px 14px',
        borderTop: '1px solid var(--cs-rule)',
      }}
    >
      {keys.map((k) => (
        <button
          key={k}
          type="button"
          className="cs-chip cs-chip-soft"
          style={{ minHeight: 36, fontSize: 12 }}
          aria-pressed={shown === k}
          onClick={() => onSelect(k)}
        >
          {HARBOR[k].label}
        </button>
      ))}
    </div>
  )
}

function PageDetails({ shown, before }) {
  const page = HARBOR[shown]
  const items = findingsOn(shown, before)
  return (
    <aside className="cs-panel cs-pad cs-stack" aria-live="polite">
      <span className="cs-note">selected page</span>
      <b className="cs-mono" style={{ fontSize: 22, overflowWrap: 'anywhere' }}>
        {page.path}
      </b>
      <div className="cs-row" style={{ gap: 18, fontSize: 13, color: 'var(--cs-muted)' }}>
        <span>
          depth <b style={{ color: 'var(--cs-ink)' }}>{page.depth}</b>
        </span>
        <span>
          raw words <b style={{ color: 'var(--cs-ink)' }}>{before ? 0 : 'prerendered'}</b>
        </span>
        <span>
          rendered <b style={{ color: 'var(--cs-ink)' }}>{page.rendered}</b>
        </span>
      </div>
      <hr
        style={{
          width: '100%',
          border: 0,
          borderTop: '1px solid var(--cs-rule)',
          margin: 0,
        }}
      />
      {items.length === 0 ? (
        <p className="cs-ok" style={{ margin: 0 }}>
          No findings on this page.
        </p>
      ) : (
        <ul
          className="cs-findings"
          style={{ maxHeight: 330, overflow: 'auto' }}
          tabIndex={0}
          aria-label={`Findings on ${page.path}`}
        >
          {items.map((f) => (
            <li key={f}>
              <span className={`cs-sev ${sevClass(f)}`}>{f.slice(0, 2)}</span>
              {f.slice(3)}
            </li>
          ))}
        </ul>
      )}
      <p className="cs-note" style={{ marginTop: 'auto' }}>
        Read Harbor’s real reports: <a href={`${HARBOR_FILES}/harbor-seo-before.md`}>before</a> ·{' '}
        <a href={`${HARBOR_FILES}/harbor-seo-after.md`}>after</a> · <a href={pathOf('checks')}>every check →</a>
      </p>
    </aside>
  )
}

/** Harbor's crawl map, before and after the fixes, on Crawlspace's home page. */
export function HarborMap() {
  const [run, setRun] = useState('before')
  const [sel, setSel] = useState('home')
  const before = run === 'before'
  const shown = !before && sel === 'app' ? 'home' : sel
  const keys = Object.keys(HARBOR).filter((k) => before || k !== 'app')
  const caption = before
    ? '7 pages · 1 reachable without JavaScript · 83 findings · 55/100'
    : '6 pages · all reached · deepest 2 clicks · 0 findings · 100/100'

  return (
    <div className="cs-split">
      <figure className="cs-panel cs-fig">
        <div className="cs-fig-bar">
          <Segmented
            label="Which run"
            value={run}
            onChange={setRun}
            warnFirst
            options={[
              ['before', 'Run 1 · as built'],
              ['after', 'Run 2 · fixed'],
            ]}
          />
          <span className="cs-note">{caption}</span>
        </div>
        <div className="cs-svg-scroll" tabIndex={0} role="region" aria-label="Harbor’s site map, scrolls sideways">
          <MapDrawing shown={shown} before={before} caption={caption} onSelect={setSel} keys={keys} />
        </div>
        <PagePicker keys={keys} shown={shown} onSelect={setSel} />
      </figure>

      <PageDetails shown={shown} before={before} />
    </div>
  )
}
