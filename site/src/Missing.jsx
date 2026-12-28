import { Shell } from './Shell.jsx'
import { pathOf } from './data.js'

/** What an address the site doesn't have shows. */
export function Missing() {
  return (
    <Shell>
      <div className="cs-wrap cs-main cs-in">
        <p className="cs-kicker">{'// 404'}</p>
        <h1 className="cs-h1">Nothing to crawl here.</h1>
        <p className="cs-lead">
          The page may have moved, or the link may be mistyped. The <a href={pathOf('home')}>map</a> is the way in, and the menu has
          every other page.
        </p>
      </div>
    </Shell>
  )
}
