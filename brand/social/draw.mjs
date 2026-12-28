// Crawlspace's GitHub social preview (repo Settings > Social preview), 1280 × 640.
//
// Built with logowright (mtblck/logowright) the way its social templates are: the
// Blueprint field with the dark lockup, the tagline in Space Grotesk, and the Flag
// bar along the bottom edge, so it reads as one set with og-image and the posts.
// The right half is the portfolio cover's crawl map, so the scene matches the site.
// GitHub crops and scales the card in places: everything sits inside a 40 px margin.
//
//   node draw.mjs    writes github-social-preview.svg and .png next to this file
//
// Set BRAND_KIT to logowright's skills/logo folder if it isn't at the default path.
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const KIT = process.env.BRAND_KIT || '/home/claude/ext/logowright/skills/logo'
const { svg, write, loadFont, text } = await import(join(KIT, 'scripts/brand.mjs'))
const { browser, png } = await import(join(KIT, 'scripts/render.mjs'))
const here = dirname(fileURLToPath(import.meta.url))

const W = 1280, H = 640, BAR = 14
const C = {
  blueprint: '#0b1424', grid: '#14213a', panel: '#0d1a2e', raise: '#13233d', edge: '#2c3d5e',
  signal: '#5ad1e6', flag: '#f2b84b', muted: '#a9b8cf', tracing: '#eef3f9',
}
const ALT = 'Crawlspace: find out where crawlers get stuck. The Crawlspace logo and tagline on blueprint paper beside a site map whose cyan crawl trail stops at one page ringed in amber.'

/** A page node, as on the portfolio cover: disc, ring, three text lines. */
function node(x, y, r, state) {
  const ring = state === 'visited' ? C.signal : state === 'flag' ? C.flag : C.edge
  const fill = state === 'idle' ? C.panel : C.raise
  const line = state === 'idle' ? C.edge : C.muted
  const lw = r * 0.9, lh = r * 0.16
  const rows = [[-0.32, 0.62, line], [0, 0.9, state === 'flag' ? C.flag : line], [0.32, 0.5, line]]
  let s = ''
  if (state === 'flag') s += `<circle cx="${x}" cy="${y}" r="${r + 17}" fill="none" stroke="${C.flag}" stroke-width="4" stroke-dasharray="8 7"/>`
  s += `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${ring}" stroke-width="6"/>`
  for (const [dy, w, col] of rows) s += `<rect x="${(x - lw / 2).toFixed(1)}" y="${(y + dy * r - lh / 2).toFixed(1)}" width="${(lw * w).toFixed(1)}" height="${lh.toFixed(1)}" rx="${(lh / 2).toFixed(1)}" fill="${col}"/>`
  return s
}
const link = (a, b) => `M${a.x} ${a.y}C${a.x} ${(a.y + b.y) / 2} ${b.x} ${(a.y + b.y) / 2} ${b.x} ${b.y}`

// The phone cover's map, three sections deep, centred on the right half.
const cx = 990, r = 40
const nodes = [
  { dx: 0, y: 150, state: 'visited' },
  { dx: -170, y: 310, parent: 0, state: 'visited' },
  { dx: 0, y: 310, parent: 0, state: 'visited' },
  { dx: 170, y: 310, parent: 0, state: 'flag' },
  { dx: -190, y: 470, parent: 1, state: 'visited' },
  { dx: -60, y: 470, parent: 2, state: 'visited' },
  { dx: 95, y: 470, parent: 3, state: 'idle' },
  { dx: 195, y: 470, parent: 3, state: 'idle' },
].map((n) => ({ ...n, x: cx + n.dx }))

const parts = [`<rect width="${W}" height="${H}" fill="${C.blueprint}"/>`]
let g = ''
for (let x = 40; x < W; x += 40) g += `M${x} 0V${H}`
for (let y = 40; y < H; y += 40) g += `M0 ${y}H${W}`
parts.push(`<path d="${g}" stroke="${C.grid}" stroke-width="2" fill="none"/>`)

let dashed = '', trail = ''
for (const n of nodes) {
  if (n.parent == null) continue
  const p = nodes[n.parent]
  dashed += link(p, n)
  if (p.state === 'visited' && n.state !== 'idle') trail += link(p, n)
}
parts.push(`<path d="${dashed}" fill="none" stroke="${C.edge}" stroke-width="4" stroke-linecap="round" stroke-dasharray="2 11"/>`)
parts.push(`<path d="${trail}" fill="none" stroke="${C.signal}" stroke-width="6" stroke-linecap="round"/>`)
for (const n of nodes) parts.push(node(n.x, n.y, r, n.state))

// Left column: the dark horizontal lockup, then the tagline and a kicker in the brand faces.
const X = 88
const logo = readFileSync(join(here, '..', 'logo-horizontal-dark.svg'), 'utf8')
const vb = logo.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number)
const logoW = 520, logoH = (logoW * vb[3]) / vb[2]
const logoY = 196
parts.push(logo.replace(/<title>[^<]*<\/title>/, '').replace('<svg ', `<svg x="${X}" y="${logoY}" width="${logoW}" height="${logoH.toFixed(1)}" `))

const bold = await loadFont('Space Grotesk', 700)
const reg = await loadFont('Space Grotesk', 400)
const tag = text(bold, 'Find out where crawlers get stuck.', { size: 38, tracking: -0.01, x: X, y: logoY + logoH + 70 })
const kick = text(reg, 'SEO skills for Claude Code', { size: 28, x: X, y: tag.y + 52 })
parts.push(`<path d="${tag.d}" fill="${C.tracing}"/>`, `<path d="${kick.d}" fill="${C.signal}"/>`)
if (tag.x + tag.width > 740) console.warn(`tagline runs into the map (${tag.x + tag.width})`)

// The Flag bar the og-image and posts share.
parts.push(`<rect y="${H - BAR}" width="${W}" height="${BAR}" fill="${C.flag}"/>`)

const out = join(here, 'github-social-preview.svg')
const doc = svg({ w: W, h: H, title: ALT, body: parts.join('') })
write(out, doc)
const b = await browser()
await png(b, doc, out.replace(/\.svg$/, '.png'), { width: W, height: H })
await b.close()
console.log('wrote', out, 'and .png')
