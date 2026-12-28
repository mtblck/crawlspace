import { useState } from 'react'
import { Shell } from './Shell.jsx'

// An example site: id → [x, y, path, clicks from home (null: never reached), inbound content links].
const NODES = {
  home: [350, 60, '/', 0, 0],
  guides: [180, 160, '/guides', 1, 2],
  tools: [520, 160, '/tools', 1, 1],
  faq: [360, 300, '/faq', 1, 4],
  g1: [90, 270, '/guides/setup', 2, 3],
  g2: [260, 230, '/guides/export', 2, 1],
  g3: [160, 370, '/guides/sync', 3, 0],
  t1: [450, 270, '/tools/csv', 2, 1],
  t2: [600, 270, '/tools/json', 3, 1],
  t3: [640, 380, '/tools/xml', 4, 1],
  old: [500, 400, '/2023-roadmap', null, 0],
}
const EDGES = [
  ['home', 'guides'],
  ['home', 'tools'],
  ['home', 'faq'],
  ['guides', 'g1'],
  ['guides', 'g2'],
  ['g2', 'g3'],
  ['tools', 't1'],
  ['t1', 't2'],
  ['t2', 't3'],
  ['g1', 'faq'],
  ['t1', 'faq'],
]
// [from, to, kind, anchor]
const PLAN = [
  ['g1', 'g3', 'Add a link', 'sync across devices'],
  ['faq', 't2', 'Add a link', 'convert to JSON'],
  ['tools', 't3', 'Bring it closer', 'XML converter'],
  ['guides', 'g2', 'Rewrite an anchor', 'export your data (was “read more”)'],
]
const LAYERS = {
  inbound: [
    'Inbound content links',
    'Circle size and number: links from content pointing at each page. Amber has one or none.',
  ],
  depth: ['Click depth', 'Clicks from the home page. Amber is more than three; red is never reached.'],
  orphans: ['Orphans', 'Red is in the sitemap but nothing links to it.'],
}
const CYAN = '#5ad1e6'
const AMBER = '#f2b84b'
const RED = '#ff7b7b'
const EDGE = '#2c3d5e'

function nodeLook(k, layer) {
  const [, , , depth, inbound] = NODES[k]
  const orphan = depth === null
  if (layer === 'inbound') {
    if (k === 'home') return { value: 'nav', stroke: CYAN, r: 16 }
    return {
      value: inbound,
      stroke: inbound <= 1 ? AMBER : CYAN,
      r: 16 + Math.min(inbound, 4) * 3,
    }
  }
  if (layer === 'depth')
    return {
      value: orphan ? '–' : depth,
      stroke: orphan ? RED : depth > 3 ? AMBER : CYAN,
      r: 22,
    }
  return { value: orphan ? '0' : '', stroke: orphan ? RED : EDGE, r: 22 }
}

const line = ([a, b]) => ({
  x1: NODES[a][0],
  y1: NODES[a][1],
  x2: NODES[b][0],
  y2: NODES[b][1],
})

export function Links() {
  const [layer, setLayer] = useState('inbound')
  const [plan, setPlan] = useState(false)

  return (
    <Shell current="links">
      <div className="cs-wrap cs-main cs-in">
        <p className="cs-kicker">{'// /crawlspace:links'}</p>
        <h1 className="cs-h1" style={{ maxWidth: '16em' }}>
          Links are how crawlers find your best pages. Most sites leave some stranded.
        </h1>
        <p className="cs-lead">
          Crawlspace crawls the served HTML from the home page and counts the links pointing at each page, keeping
          navigation (links on 80% or more of pages) apart from links in the content. Then it writes a plan: the exact
          links to add, with anchor text.
        </p>

        <div className="cs-row" role="group" aria-label="Map layer" style={{ gap: 6, marginBottom: 14 }}>
          {Object.entries(LAYERS).map(([k, [label]]) => (
            <button key={k} type="button" className="cs-chip" aria-pressed={layer === k} onClick={() => setLayer(k)}>
              {label}
            </button>
          ))}
        </div>

        <div className="cs-split">
          <figure className="cs-panel cs-fig">
            <div className="cs-svg-scroll" tabIndex={0} role="region" aria-label="Link graph, scrolls sideways">
              <svg
                viewBox="0 0 700 440"
                role="img"
                aria-label={`Example site link graph, ${LAYERS[layer][0].toLowerCase()}`}
              >
                {EDGES.map((e) => (
                  <line key={e.join()} {...line(e)} stroke={EDGE} strokeWidth="1.5" />
                ))}
                {plan &&
                  PLAN.map((p) => (
                    <line key={p.join()} className="cs-flow" {...line(p)} stroke={AMBER} strokeWidth="2" />
                  ))}
                {Object.keys(NODES).map((k) => {
                  const [x, y, path, depth] = NODES[k]
                  const { value, stroke, r } = nodeLook(k, layer)
                  return (
                    <g key={k}>
                      <circle
                        className={depth === null ? 'cs-throb' : 'cs-w'}
                        cx={x}
                        cy={y}
                        r={r}
                        fill="#0b1424"
                        stroke={stroke}
                        strokeWidth="2"
                      />
                      <text x={x} y={y + 5} textAnchor="middle" fontWeight="700" fontSize="13" fill={stroke}>
                        {value}
                      </text>
                      <text
                        x={x}
                        y={y + r + 15}
                        textAnchor="middle"
                        fontFamily="var(--cs-mono)"
                        fontSize="11"
                        fill="#a9b8cf"
                      >
                        {path}
                      </text>
                    </g>
                  )
                })}
              </svg>
            </div>
            <figcaption
              className="cs-note"
              style={{
                padding: '10px 14px',
                borderTop: '1px solid var(--cs-rule)',
              }}
            >
              An example site for illustration. {LAYERS[layer][1]}
            </figcaption>
          </figure>

          <aside className="cs-panel cs-pad cs-stack">
            <div className="cs-row" style={{ justifyContent: 'space-between' }}>
              <h2 className="cs-h3">The plan</h2>
              <button
                type="button"
                className="cs-btn cs-btn-amber"
                style={{ minHeight: 40 }}
                aria-pressed={plan}
                onClick={() => setPlan(!plan)}
              >
                {plan ? 'Hide on the map' : 'Show on the map'}
              </button>
            </div>
            <ul className="cs-stack" style={{ margin: 0, padding: 0, listStyle: 'none', gap: 10 }}>
              {PLAN.map(([from, to, kind, anchor]) => (
                <li
                  key={from + to}
                  className="cs-finding"
                  style={{
                    background: 'var(--cs-bg)',
                    borderColor: plan ? 'var(--cs-amber)' : undefined,
                  }}
                >
                  <span className="cs-note">{kind}</span>
                  <div style={{ fontSize: 14, marginTop: 4 }}>
                    On <b>{NODES[from][2]}</b>, link “<span className="cs-p2">{anchor}</span>” to <b>{NODES[to][2]}</b>
                  </div>
                </li>
              ))}
            </ul>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--cs-muted)' }}>
              With a keyword map from /crawlspace:keywords, anchors use each target’s primary query.
            </p>
          </aside>
        </div>

        <section className="cs-g3 cs-section" aria-label="The link checks">
          {[
            [
              'P3 links.few-inbound',
              'Pages outside the navigation with one internal link pointing at them, or none.',
              'cs-p3',
            ],
            [
              'P3 links.generic-anchor',
              'Links that say “read more” or “click here” instead of what’s on the other side.',
              'cs-p3',
            ],
            [
              'P2 crawl.orphan · P3 crawl.deep',
              'Sitemap pages nothing links to, and pages more than three clicks from home.',
              'cs-p2',
            ],
          ].map(([id, body, c]) => (
            <div key={id} className="cs-panel cs-pad">
              <div className={`cs-mono ${c}`} style={{ fontSize: 13 }}>
                {id}
              </div>
              <div style={{ marginTop: 10 }}>{body}</div>
            </div>
          ))}
        </section>
      </div>
    </Shell>
  )
}
