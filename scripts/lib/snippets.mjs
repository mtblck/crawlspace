// snippets.mjs: robots meta and X-Robots-Tag settings that leave a page indexed
// but keep its text out of AI answers. Pure functions.
//
// Google: nosnippet and max-snippet:0 stop the text being a direct input to AI
// Overviews and AI Mode, which also require snippet eligibility.
// Bing: noarchive keeps the page out of Copilot answers; nocache leaves only the
// URL, title and snippet; with both, Bing applies nocache.

const VALUED = /^(max-snippet|max-image-preview|max-video-preview|unavailable_after)$/

// "nosnippet, max-snippet:0" or a header with crawler scopes
// ("googlebot: nosnippet, bingbot: noarchive") -> [{ agent, name, value }]
export function directives(value, agent = '*') {
  const out = []
  let scope = agent
  for (const raw of String(value || '').split(',')) {
    let part = raw.trim().toLowerCase()
    const m = part.match(/^([a-z0-9_-]+)\s*:\s*(.*)$/)
    if (m && !VALUED.test(m[1])) {
      scope = m[1]
      part = m[2].trim()
    }
    if (!part) continue
    const [name, ...rest] = part.split(':')
    out.push({ agent: scope, name: name.trim(), value: rest.join(':').trim() || null })
  }
  return out
}

// `metas` is [{ name, content }] for robots, googlebot and bingbot; `header` is
// the X-Robots-Tag value. Returns what limits each engine, or null.
export function aiLimits(metas, header) {
  const all = [...metas.flatMap((m) => directives(m.content, m.name === 'robots' ? '*' : m.name)), ...directives(header)]
  const has = (agent, test) => all.find((d) => (d.agent === '*' || d.agent === agent) && test(d))
  const g = has('googlebot', (d) => d.name === 'nosnippet' || (d.name === 'max-snippet' && d.value === '0'))
  const nocache = has('bingbot', (d) => d.name === 'nocache')
  const noarchive = has('bingbot', (d) => d.name === 'noarchive')
  return {
    google: g ? (g.value == null ? g.name : `${g.name}:${g.value}`) : null,
    bing: nocache ? 'nocache' : noarchive ? 'noarchive' : null,
  }
}
