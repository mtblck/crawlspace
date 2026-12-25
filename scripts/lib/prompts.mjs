// prompts.mjs: which page, and which passage on it, uses the words of a question
// people ask an AI assistant. Word overlap only: it finds candidates and gaps for
// a person (or Claude) to read, and says nothing about whether the answer is good.
// Pure functions; the checker does the fetching.

import { readTable } from './table.mjs'

const STOP = new Set(
  ("a an and any are as at be best by can could did do does doing for from get give good had has have how i i'm if in into is it its " +
    "know let lets like make many me much my need of on or our out should some than that the their them then there these they this to too up us use " +
    "using want was we were what what's when where which who why will with without would you your").split(' '),
)

// Content words, lower-cased, with plural and possessive endings folded.
export function terms(s) {
  const words = String(s || '').toLowerCase().replace(/[\u2019]/g, "'").match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}'+#]*/gu) || []
  return [...new Set(words.filter((w) => !STOP.has(w)).map((w) => w.replace(/'s?$/, '')).map((w) => (w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w)))]
}

// One prompt per line, or a CSV / JSON with a "prompt" column. # starts a comment.
export function parsePrompts(text) {
  const t = text.replace(/^\uFEFF/, '').trim()
  const head = t.split(/\r?\n/, 1)[0]
  const table = /^[[{]/.test(t) || /^"?(prompt|question|query)"?\s*([,;\t]|$)/i.test(head)
  const list = table
    ? readTable(t, { prompt: /^(prompt|question|query)$/i }).rows.map((r) => r.prompt)
    : t.split(/\r?\n/).filter((l) => !/^\s*#/.test(l))
  return [...new Set(list.map((l) => String(l ?? '').trim()).filter(Boolean))]
}

const share = (want, text) => {
  const have = new Set(terms(text))
  return want.length ? want.filter((w) => have.has(w)).length / want.length : 0
}

// pages: [{ url, title, passages: [{ heading, text }] }]. For each prompt, the
// closest pages, each with the share of the prompt's words in its title and in
// its best single passage (with the heading above it).
export function matchPrompts(prompts, pages, top = 3) {
  return prompts.map((prompt) => {
    const want = terms(prompt)
    const scored = pages
      .map((p) => {
        let best = { share: 0, heading: null, text: null }
        for (const x of p.passages) {
          const s = share(want, `${x.heading || ''} ${x.text}`)
          if (s > best.share) best = { share: s, heading: x.heading, text: x.text.slice(0, 300) }
        }
        // title and passage together: a page whose title only repeats the brand
        // name shouldn't beat the one that has the answer
        const covered = share(want, `${p.title} ${best.heading || ''} ${best.text || ''}`)
        return { url: p.url, title: p.title, covered, titleShare: share(want, p.title), passage: best }
      })
      .filter((m) => m.titleShare || m.passage.share)
      .sort((a, b) => b.covered - a.covered || b.passage.share + b.titleShare - (a.passage.share + a.titleShare))
      .slice(0, top)
    const missing = scored.length ? want.filter((w) => !terms(`${scored[0].title} ${scored[0].passage.heading || ''} ${scored[0].passage.text || ''}`).includes(w)) : want
    return { prompt, terms: want, matches: scored, missing }
  })
}
