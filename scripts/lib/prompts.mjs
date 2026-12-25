// prompts.mjs: which page, and which passage on it, uses the words of a question
// people ask an AI assistant. Word overlap only: it finds candidates and gaps for
// a person (or Claude) to read, and says nothing about whether the answer is good.
// Pure functions; the checker does the fetching.

import { parseCsv, parseRecords, pickColumns } from './table.mjs'
import { normalise, SPACELESS } from './text.mjs'

// English only. In other languages small words count too, which lowers every
// page's share by about the same amount.
const STOP = new Set(
  ("a an and any are as at be best by can could did do does doing for from get give good had has have how i i'm if in into is it its " +
    "know let lets like make many me much my need of on or our out should some than that the their them then there these they this to too up us use " +
    "using want was we were what what's when where which who why will with without would you your").split(' '),
)

const NO_SPACES = new RegExp(`[${SPACELESS}]`, 'u')
const segmenter = new Intl.Segmenter(undefined, { granularity: 'word' })

// Content words, lower-cased, with plural and possessive endings folded.
export function terms(s) {
  const words = (normalise(s).toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}'+#]*/gu) || []).flatMap((w) =>
    NO_SPACES.test(w) ? [...segmenter.segment(w)].filter((x) => x.isWordLike).map((x) => x.segment) : [w],
  )
  return [...new Set(words.filter((w) => !STOP.has(w)).map((w) => w.replace(/'s?$/, '')).map((w) => (w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w)))]
}

const isJson = (t) => {
  try {
    return /^[[{]/.test(t) && !!JSON.parse(t)
  } catch {
    return false // a plain list can start with a bracket
  }
}

const PROMPT = /^(prompt|question|query)$/i

const promptsIn = ({ records, separator }) =>
  records.every((r) => typeof r === 'string') ? records : pickColumns({ records, separator }, { prompt: PROMPT }).rows.map((r) => r.prompt)

// One prompt per line, or a CSV / JSON with a "prompt" column. # starts a comment.
export function parsePrompts(text) {
  const t = text.replace(/^\uFEFF/, '').trim()
  const header = parseCsv(t.split(/\r?\n/, 1)[0])[0] || []
  const table = isJson(t) || header.some((h) => PROMPT.test(h.trim()))
  const list = table ? promptsIn(parseRecords(t)) : t.split(/\r?\n/).filter((l) => !/^\s*#/.test(l))
  return [...new Set(list.map((l) => String(l ?? '').trim()).filter(Boolean))]
}

const share = (want, have) => (want.length ? want.filter((w) => have.has(w)).length / want.length : 0)

// pages: [{ url, title, passages: [{ heading, text }] }]. For each prompt, the
// closest pages, each with the share of the prompt's words in its title, in its
// best single passage (with the heading above it) and in the two together.
export function matchPrompts(prompts, pages, top = 3) {
  const index = pages.map((p) => ({ ...p, titleTerms: new Set(terms(p.title)), passages: p.passages.map((x) => ({ ...x, terms: new Set(terms(`${x.heading || ''} ${x.text}`)) })) }))
  return prompts.map((prompt) => {
    const want = terms(prompt)
    const scored = index
      .map((p) => {
        // the passage that adds most to the title, so a heading repeating the
        // title doesn't hide the passage with the answer
        let best = { share: 0, adds: 0, terms: new Set() }
        const rest = want.filter((w) => !p.titleTerms.has(w))
        for (const x of p.passages) {
          const s = share(want, x.terms)
          const adds = share(rest, x.terms)
          if (adds > best.adds || (adds === best.adds && s > best.share)) best = { share: s, adds, heading: x.heading, text: x.text, terms: x.terms }
        }
        // title and passage together: a page whose title only repeats the brand
        // name shouldn't beat the one that has the answer
        const missing = want.filter((w) => !p.titleTerms.has(w) && !best.terms.has(w))
        return {
          missing,
          match: {
            url: p.url,
            title: p.title,
            covered: want.length ? 1 - missing.length / want.length : 0,
            titleShare: share(want, p.titleTerms),
            passage: { share: best.share, heading: best.heading ?? null, text: best.text?.slice(0, 300) ?? null },
          },
        }
      })
      .filter(({ match }) => match.covered)
      .sort((a, b) => b.match.covered - a.match.covered || b.match.passage.share + b.match.titleShare - (a.match.passage.share + a.match.titleShare))
      .slice(0, top)
    return { prompt, terms: want, matches: scored.map((s) => s.match), missing: scored.length ? scored[0].missing : want }
  })
}
