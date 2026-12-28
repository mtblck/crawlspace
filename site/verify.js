/** Crawlspace's own browser checks, run by `site-kit verify` after the ones every site gets. */

/** Crawlspace's crawl map and check list answer their buttons. */
export default async function crawlspaceTools({ newContext, base, ok, fail }) {
  const context = await newContext({ viewport: { width: 1280, height: 800 } })
  const page = await context.newPage()
  const problems = []
  const expect = async (what, locator) => {
    if (!(await locator.count())) problems.push(what)
  }
  await page.goto(`${base}/skills/crawlspace/`, { waitUntil: 'networkidle' })
  const details = page.locator('aside[aria-live]')
  const pick = page.getByRole('group', { name: 'Pick a page' })
  await pick.getByRole('button', { name: '/app' }).click()
  await expect("picking a page doesn't show its findings", details.getByText('sitemap.redirect'))
  await page.locator('.cs-node').first().click()
  await expect("a circle on the map doesn't pick its page", details.getByText('crawl.no-links'))
  // /app isn't in the fixed run, so picking it and switching goes to the home page.
  await pick.getByRole('button', { name: '/app' }).click()
  await page.getByRole('button', { name: 'Run 2 · fixed' }).click()
  await expect('the fixed run still has findings', details.getByText('No findings on this page.'))
  await expect('switching runs keeps /app selected', details.locator('b').first().filter({ hasText: /^\/$/ }))
  if (await pick.getByRole('button', { name: '/app' }).count()) problems.push('the fixed run still lists /app')

  await page.goto(`${base}/skills/crawlspace/checks/`, { waitUntil: 'networkidle' })
  const rows = page.locator('.cs-ids li')
  const all = await rows.count()
  await page.getByRole('group', { name: 'Grade' }).getByRole('button', { name: /^P1/ }).click()
  const p1 = await rows.count()
  await page.getByRole('group', { name: 'Family' }).getByRole('button').nth(1).click()
  const family = await rows.count()
  if (!(all > p1 && p1 > family)) problems.push(`the grade and family filters don't narrow the list (${all}, ${p1}, ${family})`)
  await page.getByRole('searchbox').fill('no such check')
  await expect('a search without a match says nothing', page.getByText('No check matches that.'))
  if (problems.length) fail(`crawlspace: ${problems.join('; ')}`)
  else ok("crawlspace's crawl map and check list answer their buttons")
  await context.close()
}
