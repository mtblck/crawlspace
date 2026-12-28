import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EDGES, HARBOR, findingsOn } from '../src/harbor-map-data.js'

test("the crawl map adds up to the report's 83 findings before, and none after", () => {
  const total = (before) => Object.keys(HARBOR).reduce((n, key) => n + findingsOn(key, before).length, 0)
  assert.equal(total(true), 83)
  assert.equal(total(false), 0)
})
test('every link on the map joins two pages that are on it', () => {
  for (const key of EDGES.flat()) assert.ok(HARBOR[key], key)
})
