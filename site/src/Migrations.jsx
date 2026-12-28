import { useId, useState } from 'react'
import { Shell } from './Shell.jsx'
import { sevClass } from './data.js'

// An example migration. Each row's hops are [path, status]; the ids and messages
// are the checker's own wording for what it finds.
const ROWS = [
  {
    old: '/blog/old-post',
    hops: [
      ['/blog/old-post', '301'],
      ['/blog/new-post', '200 · indexable'],
    ],
    sev: 'OK',
    id: '',
    msg: 'One permanent hop to a live, indexable page that is its own canonical. This is what every row should look like.',
  },
  {
    old: '/pricing.html',
    hops: [
      ['/pricing.html', '302'],
      ['/pricing', '200'],
    ],
    sev: 'P2',
    id: 'redirect.temporary',
    msg: 'Uses a temporary redirect (302) for a permanent move; use 301 or 308 so search engines move the old URL’s signals.',
  },
  {
    old: '/features',
    hops: [
      ['/features', '301'],
      ['/product', '301'],
      ['/product/', '200'],
    ],
    sev: 'P2',
    id: 'redirect.chain',
    msg: '2 hops before the final page. Point the old URL straight at the final one.',
  },
  {
    old: '/team',
    hops: [
      ['/team', '301'],
      ['/', '200 · home'],
    ],
    sev: 'P2',
    id: 'redirect.to-home',
    msg: 'Redirects to the home page. Google treats a redirect to an unrelated page as a soft 404; send it to the closest matching page or let it 404.',
  },
  {
    old: '/docs/v1',
    hops: [['/docs/v1', '200']],
    sev: 'P1',
    id: 'redirect.missing',
    msg: 'Still answers 200 instead of redirecting to /docs: two copies of the page compete and the old one keeps the links.',
  },
  {
    old: '/careers',
    hops: [
      ['/careers', '301'],
      ['/jobs', '404'],
    ],
    sev: 'P1',
    id: 'redirect.broken-target',
    msg: 'Redirects to /jobs, which answers 404.',
  },
  {
    old: '/shop/lamp',
    hops: [
      ['/shop/lamp', '301'],
      ['/shop/lamp-2', '200 · noindex'],
    ],
    sev: 'P1',
    id: 'redirect.target-noindex',
    msg: 'Redirects to /shop/lamp-2, which is noindex: the moved page drops out of search.',
  },
  {
    old: '/a',
    hops: [
      ['/a', '301'],
      ['/b', '301'],
      ['/a', '…'],
    ],
    sev: 'P1',
    id: 'redirect.loop',
    msg: 'Redirects more than once without settling (a loop or a long chain): /a → /b → /a.',
  },
  {
    old: '/spring-sale',
    hops: [['/spring-sale', '410 Gone']],
    sev: 'P3',
    id: 'redirect.gone',
    msg: 'Answers 410 Gone: fine for a page retired on purpose, but links to it are lost; redirect it if a page replaced it.',
  },
]
const STROKE = { P1: '#ff7b7b', P2: '#f2b84b', P3: '#a9b8cf', OK: '#5ad1e6' }
const pathText = (r) => r.hops.map(([p, s]) => `${p} ${s}`).join(' → ')
const count = (sev) => ROWS.filter((r) => r.sev === sev).length

const STATS = [
  ['11', 'redirect checks', '5 of them P1: missing, looping, broken, wrong or noindex targets'],
  ['1', 'hop, permanent', '301 or 308 straight to the final page'],
  ['3', 'ways to give old URLs', 'a list, an old,new CSV, or the old sitemap'],
]

/** An outlined arrow whose inside fills with amber from left to right, again and again. */
function HopArrow({ code, delay }) {
  const id = useId()
  return (
    <span className="cs-hop-arrow">
      <span className={`cs-mono ${code === '301' ? 'cs-ok' : 'cs-p2'}`}>{code}</span>
      <svg viewBox="0 0 48 20" width="48" height="20" aria-hidden="true">
        <defs>
          <clipPath id={id}>
            <path d="M1 6 H32 V1 L47 10 L32 19 V14 H1 Z" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${id})`}>
          <rect className="cs-hop-fill" x="0" y="0" width="48" height="20" style={{ animationDelay: `${delay}s` }} />
        </g>
        <path
          d="M1 6 H32 V1 L47 10 L32 19 V14 H1 Z"
          fill="none"
          stroke="#f2b84b"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  )
}

/** The redirect path: each URL in a box, an arrow with its status code between them. */
function Hops({ row }) {
  const n = row.hops.length
  return (
    <ol className="cs-hops" aria-label={`Redirect path for ${row.old}: ${pathText(row)}`}>
      {row.hops.map(([p, status], i) => {
        const last = i === n - 1
        return (
          <li key={i} className="cs-hop-step">
            <span className="cs-hop" style={last ? { borderColor: STROKE[row.sev] } : undefined}>
              <span className="cs-mono">{p}</span>
              {last && (
                <span className="cs-mono" style={{ color: STROKE[row.sev], fontSize: 12 }}>
                  {status}
                </span>
              )}
            </span>
            {!last && <HopArrow code={status} delay={i * 0.6} />}
          </li>
        )
      })}
    </ol>
  )
}

export function Migrations() {
  const [i, setI] = useState(1)
  const c = ROWS[i]
  const hops = c.hops.length - 1

  return (
    <Shell current="migrations">
      <div className="cs-wrap cs-main cs-in">
        <p className="cs-kicker">{'// seo-check.mjs --redirects old-urls.csv'}</p>
        <h1 className="cs-h1" style={{ maxWidth: '14em' }}>
          Move the site without losing what it earned.
        </h1>
        <p className="cs-lead">
          Give it the old URLs as a list, an old,new CSV or the old sitemap. Every one should 301 in one hop to a live,
          indexable page that is its own canonical. Pick a row to follow its hops.
        </p>

        <section className="cs-panel cs-pad cs-in" key={i} style={{ marginBottom: 18 }} aria-live="polite">
          <div className="cs-card-meta cs-note" style={{ fontSize: 12 }}>
            <span>{c.old}</span>
            <span>
              {hops} {hops === 1 ? 'hop' : 'hops'}
            </span>
          </div>
          <Hops row={c} />
          <div className="cs-finding" style={{ marginTop: 10 }}>
            <span className="cs-mono" style={{ fontSize: 13 }}>
              <b className={sevClass(c.sev)}>{c.sev}</b> {c.id}
            </span>
            <p>{c.msg}</p>
          </div>
        </section>

        <div className="cs-panel cs-table-wrap">
          <table className="cs-table">
            <caption className="cs-note">
              An example migration · {ROWS.length} old URLs · {count('P1')} P1 · {count('P2')} P2 · {count('P3')} P3 ·{' '}
              {count('OK')} clean
            </caption>
            <thead>
              <tr>
                <th scope="col">Old URL</th>
                <th scope="col">What happens</th>
                <th scope="col">Grade</th>
                <th scope="col">Check</th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map((r, n) => (
                <tr key={r.old} data-selected={i === n}>
                  <td style={{ padding: 0 }}>
                    <button type="button" className="cs-row-btn" aria-pressed={i === n} onClick={() => setI(n)}>
                      {r.old}
                    </button>
                  </td>
                  <td className="cs-dimtext">{pathText(r)}</td>
                  <td>
                    <b className={`cs-sev ${sevClass(r.sev)}`}>{r.sev}</b>
                  </td>
                  <td>{r.id || '(no finding)'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <section className="cs-g3 cs-section" aria-label="Migrations in numbers">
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
      </div>
    </Shell>
  )
}
