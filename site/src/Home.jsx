import { useEffect, useState } from 'react'
import { Shell, Segmented } from './Shell.jsx'
import { NEWS_VERSION, VERCEL, SKILLS, pathOf } from './data.js'
import { HarborMap } from './HarborMap.jsx'
import { CHAIN, EARLIER, NEWS, STATS } from './home-data.js'

function Previews() {
  const [run, setRun] = useState('before')
  const before = run === 'before'
  return (
    <section className="cs-wrap cs-section" aria-labelledby="previews">
      <div className="cs-row" style={{ justifyContent: 'space-between', marginBottom: 18 }}>
        <div>
          <h2 id="previews" className="cs-h2">
            How Harbor’s links unfurled
          </h2>
          <p className="cs-sub" style={{ marginBottom: 0 }}>
            Drawn by social-preview.mjs from the served HTML, the way Slack, Facebook, X, LinkedIn and iMessage scrapers
            see it.
          </p>
        </div>
        <Segmented
          label="Which run"
          value={run}
          onChange={setRun}
          warnFirst
          options={[
            ['before', 'Before'],
            ['after', 'After'],
          ]}
        />
      </div>
      <figure className="cs-panel cs-fig cs-in" key={run} style={{ padding: 16 }}>
        <img
          src={`/skills/crawlspace/harbor/img/previews-${run}.webp`}
          srcSet={`/skills/crawlspace/harbor/img/previews-${run}-640.webp 640w, /skills/crawlspace/harbor/img/previews-${run}.webp 1148w`}
          sizes="(min-width: 840px) 760px, calc(100vw - 64px)"
          width="1148"
          height={before ? 716 : 1371}
          loading="lazy"
          decoding="async"
          style={{
            display: 'block',
            width: '100%',
            maxWidth: 760,
            height: 'auto',
            margin: '0 auto',
            borderRadius: 8,
          }}
          alt={
            before
              ? 'Before: on Slack, Facebook, X, LinkedIn and iMessage the blog post unfurls as just the word Harbor, with no picture and no summary, under four warnings'
              : 'After: on all five the post unfurls with its own title, a one-line summary and Harbor’s logo card, and no problems found'
          }
        />
      </figure>
    </section>
  )
}

function NewsCards({ items }) {
  return (
    <div className="cs-g4">
      {items.map((w) => (
        <a key={w.title} className="cs-card" href={pathOf(w.page)} style={{ minHeight: 150 }}>
          <span className="cs-card-meta">
            <span
              className="cs-blink"
              style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                background: w.dot,
              }}
            />
            {w.tag}
          </span>
          <b style={{ fontSize: 17 }}>{w.title}</b>
          <p>{w.body}</p>
        </a>
      ))}
    </div>
  )
}

export function Home() {
  // The old one-page site had #install and #notes; both now live on Get started.
  useEffect(() => {
    if (['#install', '#notes'].includes(window.location.hash)) window.location.replace(pathOf('start'))
  }, [])
  return (
    <Shell current="home">
      <section className="cs-wrap" style={{ paddingTop: 56, paddingBottom: 20 }}>
        <p className="cs-kicker">
          {'// '}
          <a href="/">mattblack.space</a> / skills / crawlspace
        </p>
        <h1 className="cs-h1">Claude walks your site the way a crawler does, then tells you where it got stuck.</h1>
        <p className="cs-lead" style={{ maxWidth: '42em' }}>
          Crawlspace is a free set of nine SEO and GEO skills for Claude Code. It fetches every page raw and rendered, reads
          the code that made them, and proves each finding. Below is Harbor, a made-up seven-page app, mapped from its
          real audit. Flip between runs and pick a page.
        </p>
        <p className="cs-row">
          <a className="cs-btn" href={pathOf('start')}>
            Install it free
          </a>
          <a className="cs-btn cs-btn-ghost" href={pathOf('run')}>
            Watch a run
          </a>
        </p>
      </section>

      <section
        id="how"
        className="cs-wrap"
        style={{ paddingTop: 24, paddingBottom: 48 }}
        aria-label="Harbor’s audit, mapped"
      >
        <HarborMap />
      </section>

      <section className="cs-stats" aria-label="Crawlspace in numbers">
        <div className="cs-wrap">
          <div className="cs-stats-in">
            {STATS.map((s) => (
              <div key={s.n} className="cs-stat">
                <span className={`cs-stat-n ${s.tone ?? ''}`}>{s.n}</span>
                <span>{s.label}</span>
                <span className="cs-note">{s.src === STATS[2].src ? <a href={VERCEL.href}>{s.src}</a> : s.src}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="cs-wrap cs-section" aria-labelledby="new">
        <div
          className="cs-row"
          style={{
            justifyContent: 'space-between',
            alignItems: 'baseline',
            marginBottom: 22,
          }}
        >
          <h2 id="new" className="cs-h2" style={{ margin: 0 }}>
            New in {NEWS_VERSION}
          </h2>
          <span className="cs-note">released 24 Dec 2026 · 3 new checks · 1 new skill</span>
        </div>
        <NewsCards items={NEWS} />
        <h3 className="cs-h3" style={{ margin: '36px 0 16px' }}>
          Added in 2.1.0
        </h3>
        <NewsCards items={EARLIER} />
      </section>

      <Previews />

      <section className="cs-wrap cs-section" style={{ paddingBottom: 80 }} aria-labelledby="skills">
        <h2 id="skills" className="cs-h2">
          Nine skills, one route through the site
        </h2>
        <p className="cs-sub">
          Start with the audit; it hands off to the others when a page, a link or a query needs a closer look. Or just
          ask: “why isn’t this page indexed?”
        </p>
        <ol className="cs-row" style={{ gap: 10, margin: 0, padding: 0, listStyle: 'none' }}>
          {SKILLS.map((k, i) => (
            <li key={k.name} className="cs-row" style={{ gap: 10, flexWrap: 'nowrap' }}>
              <a
                className="cs-card"
                href={pathOf(k.page)}
                style={{
                  minWidth: 150,
                  padding: '12px 14px',
                  borderColor: i === 0 ? 'var(--cs-amber)' : undefined,
                }}
              >
                <span
                  className="cs-mono"
                  style={{
                    fontSize: 12,
                    color: i === 0 ? 'var(--cs-amber)' : 'var(--cs-cyan)',
                  }}
                >
                  /crawlspace:{k.name}
                </span>
                <span style={{ fontSize: 14 }}>{CHAIN[k.name]}</span>
              </a>
              {i < SKILLS.length - 1 && (
                <span aria-hidden="true" className="cs-mono" style={{ color: 'var(--cs-edge)' }}>
                  →
                </span>
              )}
            </li>
          ))}
        </ol>
      </section>
    </Shell>
  )
}
