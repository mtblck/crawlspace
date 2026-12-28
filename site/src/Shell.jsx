import { AlsoBy, useDismissableDetails, useSupportButton } from 'site-kit'
import PAGES from './pages.json'
import starData from './stars.json'
import { REPO, KOFI, VERSION, pathOf } from './data.js'

/** The logo: three crawled pages, one of them flagged. */
export function Mark({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 26 26" aria-hidden="true">
      <path d="M5 20 L13 6 L21 20" fill="none" stroke="#5ad1e6" strokeWidth="1.5" />
      <circle cx="5" cy="20" r="3" fill="#5ad1e6" />
      <circle cx="13" cy="6" r="3" fill="#5ad1e6" />
      <circle cx="21" cy="20" r="3" fill="#f2b84b" />
    </svg>
  )
}

/**
 * The header's groups. A page joins one with "group" and "blurb" in pages.json and
 * shows up in the menu; pages without a group are placed by hand in the header below.
 */
const NAV_GROUPS = [
  ['audit', 'Find and fix'],
  ['found', 'Get found'],
]
const inGroup = (group) => PAGES.filter((p) => p.group === group)
const page = (key) => PAGES.find((p) => p.key === key)

function PageLink({ to, current, className }) {
  return (
    <a href={to.path} aria-current={to.key === current ? 'page' : undefined} className={className}>
      {to.blurb ? (
        <>
          <b>{to.label}</b>
          <span>{to.blurb}</span>
        </>
      ) : (
        to.label
      )}
    </a>
  )
}

function NavGroups({ current }) {
  return (
    <div className="cs-nav-groups">
      {NAV_GROUPS.map(([group, title]) => (
        <div key={group} className="cs-nav-group">
          <p className="cs-note">{title}</p>
          <ul>
            {inGroup(group).map((p) => (
              <li key={p.key}>
                <PageLink to={p} current={current} className="cs-nav-item" />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

/** A button that opens a panel below the header. */
function Disclosure({ className = '', summary, children }) {
  const ref = useDismissableDetails()
  return (
    <details ref={ref} className={`cs-menu ${className}`}>
      <summary>{summary}</summary>
      <div className="cs-menu-panel">
        <div className="cs-wrap">{children}</div>
      </div>
    </details>
  )
}

/** Wide screens: a Features menu and two links. The logo goes home. */
function WideNav({ current }) {
  return (
    <nav className="cs-nav-wide" aria-label="Crawlspace">
      <Disclosure
        className={page(current)?.group ? 'cs-menu-here' : ''}
        summary={
          <>
            Features
            <svg className="cs-menu-caret" width="10" height="6" viewBox="0 0 10 6" aria-hidden="true">
              <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </>
        }
      >
        <NavGroups current={current} />
      </Disclosure>
      <PageLink to={page('run')} current={current} className="cs-nav-link" />
      <PageLink to={page('start')} current={current} className="cs-nav-link" />
    </nav>
  )
}

/** Phones and small tablets: every page behind one Menu button. */
function NarrowNav({ current }) {
  return (
    <nav className="cs-nav-narrow" aria-label="Crawlspace">
      <Disclosure
        summary={
          <>
            <span className="cs-menu-icon" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            Menu
          </>
        }
      >
        <div className="cs-nav-top">
          {['home', 'run', 'start'].map((key) => (
            <PageLink key={key} to={page(key)} current={current} className="cs-nav-link" />
          ))}
        </div>
        <NavGroups current={current} />
      </Disclosure>
    </nav>
  )
}

function Header({ current }) {
  return (
    <header className="cs-header">
      <div className="cs-wrap cs-header-in">
        <a className="cs-brand" href={pathOf('home')} aria-current={current === 'home' ? 'page' : undefined}>
          <Mark />
          <b>Crawlspace</b>
          <span className="cs-version">{VERSION}</span>
        </a>
        <WideNav current={current} />
        <NarrowNav current={current} />
      </div>
    </header>
  )
}

function Footer() {
  return (
    <footer className="cs-footer">
      <div className="cs-wrap cs-footer-in">
        <p>
          Crawlspace {VERSION} · MIT · made by <a href="/">Matt Black</a>
        </p>
        <p>
          <a href={REPO}>GitHub</a> · <a href={`${REPO}/blob/main/CHANGELOG.md`}>Changelog</a> ·{' '}
          <a href={KOFI}>Tip on Ko-fi</a> · <a href="/privacy">Privacy</a>
        </p>
        <p>
          <AlsoBy slug="crawlspace" />
        </p>
      </div>
    </footer>
  )
}

/** Every Crawlspace page: skip link, header with the page menu, main, footer. */
export function Shell({ current, children }) {
  useSupportButton({ kofi: KOFI, stars: starData, className: 'bk-tipjar', footer: '.cs-footer' })
  return (
    <div className="cs">
      <a href="#main" className="cs-skip">
        Skip to the content
      </a>
      <Header current={current} />
      <main id="main">{children}</main>
      <Footer />
    </div>
  )
}

/** A two- to five-way toggle drawn as joined buttons. */
export function Segmented({ label, options, value, onChange, warnFirst = false }) {
  return (
    <div className="cs-seg" role="group" aria-label={label}>
      {options.map(([key, text], i) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          className={warnFirst && i === 0 ? 'cs-seg-warn' : undefined}
          onClick={() => onChange(key)}
        >
          {text}
        </button>
      ))}
    </div>
  )
}
