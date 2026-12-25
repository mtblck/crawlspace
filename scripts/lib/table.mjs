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

// Whether numbers use a decimal comma, judged from the numbers themselves: groups
// of thousands always have three digits, so "1,5" and "1.5" give the mark away.
// With no such number, a semicolon-separated file is taken to use commas.
export function usesDecimalComma(values, separator) {
  const numbers = values.filter((v) => typeof v === 'string').map((v) => v.trim()).filter((v) => /^\d[\d.,\s]*%?$/.test(v))
  const mark = (c) => new RegExp(`\\${c}(\\d{1,2}|\\d{4,})\\s*%?$|^0\\${c}\\d`)
  if (numbers.some((v) => mark('.').test(v))) return false
  return numbers.some((v) => mark(',').test(v)) || separator === ';'
}

// { records, separator } from CSV, TSV or JSON (an array, or an object with rows).
export function parseRecords(text) {
  const t = text.replace(/^\uFEFF/, '').trim()
  if (t.startsWith('[') || t.startsWith('{')) {
    const j = JSON.parse(t)
    return { records: Array.isArray(j) ? j : j.rows || [], separator: null }
  }
  const [head = [], ...body] = parseCsv(t)
  return { records: body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]]))), separator: separatorOf(t) }
}

// Rows keyed by the names in `columns` ({ page: /^url$/i, … }). Headers no pattern
// matches are dropped; the first matching column with a value wins. `numeric` names
// the columns to judge the decimal mark by; `headers` has each name's own header.
export function pickColumns({ records, separator }, columns, numeric = []) {
  const headers = {}
  const rows = records.map((r) => {
    const out = {}
    for (const [k, v] of Object.entries(r || {})) {
      const name = k.trim().replace(/_/g, ' ')
      const col = Object.keys(columns).find((c) => columns[c].test(name))
      if (!col) continue
      headers[col] ??= k
      if (out[col] == null || out[col] === '') out[col] = v
    }
    return out
  })
  return { rows, headers, decimalComma: usesDecimalComma(rows.flatMap((r) => numeric.map((c) => r[c])), separator) }
}
