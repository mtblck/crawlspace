// table.mjs: read the CSV, TSV and JSON files people export from search tools.
// Pure functions, no dependencies.

const SEPARATORS = [',', '\t', ';']

// The separator the header row uses. Exports from a Spanish or German browser
// use semicolons, with commas as the decimal mark.
export function separatorOf(text) {
  const firstLine = text.replace(/^\uFEFF/, '').split(/\r?\n/, 1)[0].replace(/"[^"]*"/g, '')
  const count = (s) => firstLine.split(s).length - 1
  return SEPARATORS.reduce((best, s) => (count(s) > count(best) ? s : best), ',')
}

export function parseCsv(text) {
  text = text.replace(/^\uFEFF/, '')
  const sep = separatorOf(text)
  const rows = []
  let row = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') (cell += '"'), i++
      else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"') quoted = true
    else if (c === sep) row.push(cell), (cell = '')
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(cell), rows.push(row), (row = []), (cell = '')
    } else cell += c
  }
  if (cell || row.length) row.push(cell), rows.push(row)
  return rows.filter((r) => r.some((c) => c.trim()))
}

// A number as exported: "1,234", "3.2%" (0.032), or with decimalComma "1.234,5".
// "~" and "-" (Google's "too few to show") are null.
export function toNumber(v, { decimalComma = false } = {}) {
  if (v == null) return null
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  let s = String(v).trim().replace(/\s/g, '')
  if (!s) return null
  s = decimalComma ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '')
  const pct = s.endsWith('%')
  const n = Number(pct ? s.slice(0, -1) : s)
  if (!Number.isFinite(n) || s === '%') return null
  return pct ? n / 100 : n
}

// Records keyed by the names in `columns` ({ page: /^url$/i, … }). Headers no
// pattern matches are dropped; the first matching column wins.
export function readTable(text, columns) {
  const t = text.replace(/^\uFEFF/, '').trim()
  let records
  let decimalComma = false
  if (t.startsWith('[') || t.startsWith('{')) {
    const j = JSON.parse(t)
    records = Array.isArray(j) ? j : j.rows || []
  } else {
    decimalComma = separatorOf(t) === ';'
    const [head = [], ...body] = parseCsv(t)
    records = body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])))
  }
  const rows = records.map((r) => {
    const out = {}
    for (const [k, v] of Object.entries(r)) {
      const name = k.trim().replace(/_/g, ' ')
      const col = Object.keys(columns).find((c) => columns[c].test(name))
      if (col && out[col] == null) out[col] = v
    }
    return out
  })
  return { rows, decimalComma }
}
