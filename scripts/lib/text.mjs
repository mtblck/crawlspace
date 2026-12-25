// text.mjs: text helpers the scripts share. Pure functions.

// Scripts written without spaces between words.
export const SPACELESS = '\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}\\p{Script=Thai}\\p{Script=Lao}\\p{Script=Khmer}\\p{Script=Myanmar}'

// One form for text that looks the same: composed accents, straight apostrophes.
export const normalise = (s) => String(s ?? '').normalize('NFC').replace(/[\u2018\u2019\u02BC]/g, "'")

// Text from a page, a log or an answer, safe in a Markdown table and a terminal:
// no control characters, HTML, images or links that hide where they go. (A plain
// web address stays as it is, and some viewers make it clickable.)
export function cell(v, max = 100) {
  // eslint-disable-next-line no-control-regex
  const s = String(v ?? '').replace(/[\u0000-\u001F\u007F-\u009F\u200E\u200F\u2028-\u202E\u2066-\u2069]+/g, ' ').replace(/\s+/g, ' ').trim()
  if (!s) return '—'
  const short = s.length > max ? `${s.slice(0, max - 1)}…` : s
  return short.replace(/[\\`|[\]<>]/g, '\\$&')
}
