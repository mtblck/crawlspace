import { useState } from 'react'
import { Shell } from './Shell.jsx'

// What /crawlspace:search-console and gsc.mjs find, in the order the skill reports them.
const TABS = {
  striking: {
    label: 'Striking distance',
    kicker: 'average position 8 to 20',
    title: 'Queries one push from page one.',
    body: 'Pages already ranking 8 to 20 have proved they’re relevant. A better title, a missing section or a few internal links can move them, and that’s cheaper than ranking a new page.',
    next: 'Opens each page with /crawlspace:page for that query and adds internal links with /crawlspace:links.',
    aria: 'positions 8 to 20 highlighted',
  },
  ctr: {
    label: 'Low CTR',
    kicker: 'against your own CTR at that position',
    title: 'Seen often, clicked rarely.',
    body: 'Each query’s CTR is compared with this site’s own CTR at the same position, not an industry curve. The gap usually means the title or description doesn’t answer the query.',
    next: 'Writes title and description options for each one, matched to the query’s intent.',
    aria: 'queries with low click-through highlighted',
  },
  cannibal: {
    label: 'Cannibalization',
    kicker: 'one query, several pages',
    title: 'Two of your pages fighting for one query.',
    body: 'Real cannibalization, from the data: one query where several of the site’s pages each take a real share of the impressions. Neither ranks as well as one strong page would.',
    next: 'Picks the page to keep, then merges, redirects or re-targets the other.',
    aria: 'one query split across two pages highlighted',
  },
  lost: {
    label: 'Lost clicks',
    kicker: 'with --previous earlier.csv',
    title: 'Why clicks dropped, by cause.',
    body: 'Compared with an earlier export, each query that lost clicks is put down to what moved: its position (ranking), its impressions (demand) or its CTR (the snippet).',
    next: 'Says which of the three moved for each query, so the fix matches the cause.',
    aria: 'queries that lost clicks shown with their previous position',
  },
  findings: {
    label: 'Findings first',
    kicker: 'with --checker seo.json',
    title: 'Fix the pages people already see.',
    body: 'Checker findings on pages that already get impressions go to the top of the list, so the first fixes land where people are already looking.',
    next: 'Hands the audit an ordered fix list.',
    aria: 'pages with impressions and checker findings highlighted',
  },
}

// Sample data, made up for the chart: [query, average position, impressions, tabs it shows in].
const SAMPLE = [
  ['read later app', 3, 900, ''],
  ['save articles offline', 5, 620, 'ctr'],
  ['read later alternative', 9, 840, 'striking findings'],
  ['read it later', 11, 1100, 'striking cannibal'],
  ['highlight web pages', 14, 520, 'striking'],
  ['save links app', 17, 380, 'striking lost'],
  ['read it later app free', 12, 300, 'striking cannibal'],
  ['article reader', 24, 260, ''],
  ['offline reading list', 7, 700, 'ctr findings'],
  ['save pdf to read later', 19, 210, 'striking'],
  ['bookmark manager', 27, 150, 'lost'],
  ['reading queue', 2, 450, ''],
  ['notes from articles', 15, 640, 'striking findings'],
  ['clip web page', 22, 330, 'lost'],
]
const X = (p) => 50 + ((p - 1) / 29) * 630
const Y = (imp) => 350 - (imp / 1200) * 320

const INDEXING = [
  [
    'Crawled, currently not indexed',
    'Google fetched it and chose not to index it. Usually thin or near-duplicate content, or weak internal links. The fix is content and links, not a resubmit.',
  ],
  [
    'Discovered, currently not indexed',
    'Known but not yet fetched. Internal links and a sitemap entry help; on big sites, crawl budget.',
  ],
  [
    'Google chose a different canonical',
    'Compare your declared canonical (from the checker) with Google’s, then consolidate the duplicates or make the canonical consistent.',
  ],
  [
    'Excluded by noindex, robots.txt, soft 404',
    'Checked against what the site intends for that route. One that should rank is a P1.',
  ],
]

function Scatter({ tab }) {
  const striking = tab === 'striking'
  return (
    <figure className="cs-panel cs-fig" style={{ padding: '14px 14px 8px' }}>
      <div className="cs-svg-scroll" tabIndex={0} role="region" aria-label="Query chart, scrolls sideways">
        <svg
          viewBox="0 0 700 400"
          role="img"
          aria-label={`Sample queries plotted by average position and impressions; ${TABS[tab].aria}`}
          style={{ display: 'block', width: '100%', height: 'auto' }}
        >
          <rect
            x={X(8)}
            y="20"
            width={striking ? X(20) - X(8) : 0}
            height="330"
            fill="#5ad1e6"
            opacity="0.12"
            className="cs-w"
          />
          <line x1="50" y1="350" x2="680" y2="350" stroke="#2c3d5e" />
          <line x1="50" y1="20" x2="50" y2="350" stroke="#2c3d5e" />
          {[1, 5, 10, 15, 20, 25, 30].map((p) => (
            <text key={p} x={X(p)} y="370" textAnchor="middle" fontFamily="var(--cs-mono)" fontSize="11" fill="#8796ad">
              {p}
            </text>
          ))}
          <text x="365" y="392" textAnchor="middle" fontFamily="var(--cs-mono)" fontSize="11" fill="#8796ad">
            average position (1 is the top)
          </text>
          <text
            x="20"
            y="185"
            textAnchor="middle"
            fontFamily="var(--cs-mono)"
            fontSize="11"
            fill="#8796ad"
            transform="rotate(-90 20 185)"
          >
            impressions
          </text>
          {SAMPLE.map(([q, p, imp, tags]) => {
            const hit = tags.split(' ').includes(tab)
            const x = X(p)
            const y = Y(imp)
            const lost = tab === 'lost' && hit
            return (
              <g key={q}>
                {lost && (
                  <line x1={x} y1={y} x2={X(p - 6)} y2={y} stroke="#f2b84b" strokeDasharray="3 4" opacity="0.9" />
                )}
                {lost && <circle cx={X(p - 6)} cy={y} r="4" fill="none" stroke="#f2b84b" opacity="0.9" />}
                <circle
                  className="cs-dot"
                  cx={x}
                  cy={y}
                  r={hit ? 8 : 5}
                  fill={hit ? '#f2b84b' : '#5ad1e6'}
                  opacity={hit ? 1 : 0.35}
                />
                {hit && (
                  <text x={x + 12} y={y + 4} fontFamily="var(--cs-mono)" fontSize="11" fill="#dbe6f5">
                    {q}
                  </text>
                )}
              </g>
            )
          })}
        </svg>
      </div>
      <figcaption className="cs-note" style={{ padding: '6px 4px' }}>
        Sample data for illustration, not a real site.
        {tab === 'lost' && ' Hollow dots mark each query’s earlier position.'}
      </figcaption>
    </figure>
  )
}

export function SearchConsole() {
  const [tab, setTab] = useState('striking')
  const cur = TABS[tab]
  return (
    <Shell current="search-console">
      <div className="cs-wrap cs-main cs-in">
        <p className="cs-kicker">{'// /crawlspace:search-console · gsc.mjs'}</p>
        <h1 className="cs-h1" style={{ maxWidth: '14em' }}>
          Start from what Google already shows you.
        </h1>
        <p className="cs-lead">
          Hand it a Search Console export, or connect a Search Console MCP server. gsc.mjs reads the rows offline, never
          calls an API, and puts checker findings on the pages that already get impressions first.
        </p>

        <div className="cs-row" role="group" aria-label="What it finds" style={{ gap: 6, marginBottom: 14 }}>
          {Object.entries(TABS).map(([k, t]) => (
            <button key={k} type="button" className="cs-chip" aria-pressed={tab === k} onClick={() => setTab(k)}>
              {t.label}
            </button>
          ))}
        </div>

        <div className="cs-split">
          <Scatter tab={tab} />
          <aside className="cs-panel cs-pad cs-stack cs-in" key={tab} aria-live="polite">
            <span className="cs-note cs-p2">{cur.kicker}</span>
            <h2 className="cs-h3" style={{ fontSize: 26, lineHeight: 1.15 }}>
              {cur.title}
            </h2>
            <p style={{ margin: 0, color: 'var(--cs-muted)' }}>{cur.body}</p>
            <div className="cs-finding" style={{ background: 'var(--cs-bg)' }}>
              <div className="cs-note" style={{ fontSize: 11, marginBottom: 6 }}>
                WHAT CLAUDE DOES NEXT
              </div>
              <div style={{ fontSize: 14 }}>{cur.next}</div>
            </div>
          </aside>
        </div>

        <section className="cs-section" aria-labelledby="indexing">
          <h2 id="indexing" className="cs-h2">
            Indexing, sorted into what each needs
          </h2>
          <p className="cs-sub">
            URL Inspection and Page indexing reasons, read alongside the checker’s evidence, so a status turns into a
            task.
          </p>
          <div className="cs-g4">
            {INDEXING.map(([status, need]) => (
              <div key={status} className="cs-card" style={{ cursor: 'default' }}>
                <span className="cs-mono cs-p2" style={{ fontSize: 13 }}>
                  “{status}”
                </span>
                <p>{need}</p>
              </div>
            ))}
          </div>
        </section>

        <p className="cs-note" style={{ marginTop: 32 }}>
          Takes Search Console’s own export names (Top queries, Top pages, Clicks, Impressions, CTR, Position). Query +
          page rows allow every analysis; the UI’s separate Queries.csv and Pages.csv each allow some, and the report
          says which it skipped.
        </p>
      </div>
    </Shell>
  )
}
