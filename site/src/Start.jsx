import { useState } from 'react'
import { CopyButton } from 'site-kit'
import { Shell } from './Shell.jsx'
import { CHECK_COUNT, REPO, SKILLS, pathOf } from './data.js'

const METHODS = [
  {
    key: 'cc',
    label: 'Claude Code',
    note: 'In Claude Code 2.1.275 or later:',
    code: '/plugin install crawlspace --marketplace mtblck/crawlspace',
  },
  {
    key: 'older',
    label: 'Older versions',
    note: 'Add the marketplace first, then install:',
    code: '/plugin marketplace add mtblck/crawlspace\n/plugin install crawlspace@crawlspace',
  },
  {
    key: 'repo',
    label: 'Every session on a repo',
    note: 'Commit this as .claude/settings.json (or merge it into yours). Everyone who opens the repo gets the plugin, including cloud sessions on claude.ai/code and the Claude GitHub Action.',
    code: `{
  "extraKnownMarketplaces": {
    "crawlspace": {
      "source": { "source": "github", "repo": "mtblck/crawlspace" },
      "autoUpdate": true
    }
  },
  "enabledPlugins": {
    "crawlspace@crawlspace": true
  }
}`,
  },
  {
    key: 'cli',
    label: 'Just the checker',
    note: 'From a clone of the repo, with Node 18 or newer and nothing to install:',
    code: 'node scripts/seo-check.mjs --url https://example.com --md seo.md --json seo.json',
  },
]

const SCRIPTS = [
  [
    'seo-check.mjs',
    `The checker: ${CHECK_COUNT} checks, raw and rendered, with --crawl, --baseline, --redirects and --prompts. GET requests only.`,
  ],
  ['social-preview.mjs', 'Draws how each page unfurls on five platforms, as HTML and a PNG.'],
  ['checklist.mjs', 'Turns a run into a launch checklist you tick off; ticks carry over between runs.'],
  ['gsc.mjs', 'Reads Search Console exports offline. Never calls an API.'],
  ['ai-visibility.mjs', 'Reads Bing’s and Google’s AI reports, and answers you logged, for who gets cited. Offline.'],
  ['ai-logs.mjs', 'Reads your server logs for AI crawler fetches, their errors, and visits from assistants. Offline.'],
  ['field-cwv.mjs', 'Real-user Core Web Vitals from PageSpeed Insights. No key needed; a free one adds quota.'],
]

const FAQ = [
  [
    'Is it really free?',
    'Yes. MIT licensed, no account, no API keys and no paid data sources. The optional PageSpeed key is a free Google Cloud key and only raises the quota.',
  ],
  [
    'Will it change my code?',
    'Not unless you ask. Every skill reports first. With fix, the audit fixes shared code first and re-measures to prove it.',
  ],
  [
    'What does it send to my site?',
    'GET requests only, with a user agent that links to the repo, plus the old URLs you list with --redirects.',
  ],
  [
    'What’s the difference between SEO and GEO?',
    'SEO gets a page found and clicked. GEO (generative engine optimization) gets it used as a source when someone asks ChatGPT, Copilot, Perplexity or Google’s AI Mode. They share the same foundations, so Crawlspace checks both.',
  ],
  [
    'Does it work on single-page apps?',
    'That’s what it was built for: Vite and React SPAs and Next.js on Vercel. It works on any site, and on a local build when the live site is out of reach.',
  ],
  [
    'How is this different from Semrush?',
    'Semrush sells data about the web: backlinks, rankings, competitors, from $139.95 a month for Pro (seo.com, Nov 2026). Crawlspace audits your own site against your own code, for free. They answer different questions.',
  ],
]

function Install() {
  const [m, setM] = useState('cc')
  const method = METHODS.find((x) => x.key === m)
  const onKeyDown = (event) => {
    const at = METHODS.findIndex((x) => x.key === m)
    const i = {
      ArrowRight: at + 1,
      ArrowLeft: at - 1,
      Home: 0,
      End: METHODS.length - 1,
    }[event.key]
    if (i === undefined) return
    event.preventDefault()
    const next = METHODS[(i + METHODS.length) % METHODS.length].key
    setM(next)
    document.getElementById(`cs-way-${next}`)?.focus()
  }
  return (
    <section className="cs-panel" style={{ overflow: 'hidden' }} aria-label="Install">
      <div className="cs-tabs" role="tablist" aria-label="Install method" onKeyDown={onKeyDown}>
        {METHODS.map((x) => (
          <button
            key={x.key}
            id={`cs-way-${x.key}`}
            type="button"
            role="tab"
            aria-selected={m === x.key}
            aria-controls="cs-way-panel"
            tabIndex={m === x.key ? 0 : -1}
            onClick={() => setM(x.key)}
          >
            {x.label}
          </button>
        ))}
      </div>
      <div id="cs-way-panel" role="tabpanel" aria-labelledby={`cs-way-${m}`} className="cs-pad cs-stack cs-in" key={m}>
        <p style={{ margin: 0, color: 'var(--cs-muted)' }}>{method.note}</p>
        <div className="cs-row" style={{ alignItems: 'stretch' }}>
          <pre className="cs-code" style={{ flex: '1 1 420px', fontSize: 14, lineHeight: 1.6 }}>
            {method.code}
          </pre>
          <CopyButton className="cs-copy" statusClass="cs-copy-status" text={method.code} label={`Copy the ${method.label} install`} />
        </div>
      </div>
    </section>
  )
}

export function Start() {
  const [open, setOpen] = useState(0)
  return (
    <Shell current="start">
      <div className="cs-wrap cs-main cs-in">
        <p className="cs-kicker">{'// get started'}</p>
        <h1 className="cs-h1">One install, nine skills, no bill.</h1>
        <p className="cs-lead">
          MIT licensed. No account, no API keys, no paid data. It reports until you ask it to fix something. Then type{' '}
          <code className="cs-mono cs-p2">/crawlspace:audit https://your-site.com</code>.
        </p>

        <Install />

        <section className="cs-section" aria-labelledby="skills">
          <h2 id="skills" className="cs-h2">
            The nine skills
          </h2>
          <p className="cs-sub">Call one by name, or just ask. Claude picks them up from what you say.</p>
          <div className="cs-g3">
            {SKILLS.map((k) => (
              <a key={k.name} className="cs-card" href={pathOf(k.page)} style={{ minHeight: 190 }}>
                <span className="cs-card-meta">
                  <span style={{ color: 'var(--cs-cyan)', fontSize: 12 }}>/crawlspace:{k.name}</span>
                  {k.isNew && <span className="cs-new">NEW</span>}
                </span>
                <p>{k.body}</p>
                <span
                  style={{
                    marginTop: 'auto',
                    fontSize: 13,
                    fontStyle: 'italic',
                  }}
                >
                  “{k.ask}”
                </span>
              </a>
            ))}
          </div>
        </section>

        <section className="cs-g2 cs-section">
          <div>
            <h2 className="cs-h3" style={{ fontSize: 26, marginBottom: 14 }}>
              Seven scripts underneath
            </h2>
            <ul className="cs-panel cs-list">
              {SCRIPTS.map(([name, body]) => (
                <li key={name}>
                  <a className="cs-mono" style={{ fontSize: 13 }} href={`${REPO}/blob/main/scripts/${name}`}>
                    {name}
                  </a>
                  <span>{body}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="cs-h3" style={{ fontSize: 26, marginBottom: 14 }}>
              Questions
            </h2>
            <div className="cs-stack" style={{ gap: 8 }}>
              {FAQ.map(([q, a], i) => (
                <div key={q} className="cs-faq" data-open={open === i}>
                  <h3 style={{ margin: 0 }}>
                    <button
                      type="button"
                      aria-expanded={open === i}
                      aria-controls={`cs-faq-${i}`}
                      onClick={() => setOpen(open === i ? -1 : i)}
                    >
                      {q}
                      <span aria-hidden="true" className="cs-mono" style={{ color: 'var(--cs-cyan)' }}>
                        {open === i ? '−' : '+'}
                      </span>
                    </button>
                  </h3>
                  <p id={`cs-faq-${i}`} className={open === i ? 'cs-in' : undefined} hidden={open !== i}>
                    {a}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </Shell>
  )
}
