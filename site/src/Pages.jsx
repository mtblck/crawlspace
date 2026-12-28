import { Home } from './Home.jsx'
import { Run } from './Run.jsx'
import { Checks } from './Checks.jsx'
import { Drift } from './Drift.jsx'
import { Migrations } from './Migrations.jsx'
import { SearchConsole } from './SearchConsole.jsx'
import { Links } from './Links.jsx'
import { Content } from './Content.jsx'
import { Geo } from './Geo.jsx'
import { Start } from './Start.jsx'
import { Missing } from './Missing.jsx'

/** Each Crawlspace page's component, by its key in pages.json (and its body's data-page). '404' is the not-found page. */
export const PAGE_COMPONENTS = {
  home: Home,
  run: Run,
  checks: Checks,
  drift: Drift,
  migrations: Migrations,
  'search-console': SearchConsole,
  links: Links,
  content: Content,
  geo: Geo,
  start: Start,
  404: Missing,
}
