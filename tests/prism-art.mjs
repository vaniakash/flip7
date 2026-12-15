import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { join } from 'node:path'

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1320, height: 900 } })
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.url().includes('/prism/') && !r.ok() && r.status() !== 304) errors.push(r.url())
  })
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  async function check(name) {
    await page
      .locator('img')
      .evaluateAll((images) => Promise.all(images.map((img) => img.decode())))
    await page.waitForTimeout(300)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    if (process.env.LS_SCREENSHOTS)
      await page.screenshot({
        path: join(process.env.LS_SCREENSHOTS, name + '.png'),
        fullPage: true,
      })
  }
  await page.goto('http://127.0.0.1:3017/?game=prism', { waitUntil: 'networkidle' })
  await check('poster')
  await click('How to play')
  await page.getByText('Explore the deck').click()
  const gallery = page.locator('.prism-library img')
  assert.equal(await gallery.count(), 41)
  assert.equal(await gallery.evaluateAll((imgs) => new Set(imgs.map((img) => img.src)).size), 41)
  await check('gallery')
  await click('Close')
  await page.getByPlaceholder('Enter your nickname').fill('River')
  await click('Create room')
  await click('Practice with Nova')
  await page.locator('.rack.current').waitFor()
  assert.equal(await page.locator('.fan img').count(), 6)
  assert.equal(await page.locator('.piles img').count(), 2)
  await check('desktop')
  for (const width of [320, 390, 600]) {
    await page.setViewportSize({ width, height: 844 })
    await check('phone-' + width)
    const ys = await page
      .locator('.fan img')
      .evaluateAll((imgs) => imgs.map((img) => img.offsetTop + img.parentElement.offsetTop))
    assert.equal(new Set(ys).size, width < 540 ? 2 : 1)
  }
  const playable = page.locator('.fan button:enabled')
  if (await playable.count()) {
    const card = playable.first()
    const source = await card.locator('img').getAttribute('src')
    await card.click()
    await check('selected')
    const pile = page.locator('.piles .valid').first()
    const pileIndex = (await pile.getAttribute('aria-label')).includes('Pile 1') ? 0 : 1
    await pile.click()
    if (source === '/prism/Prism.svg') await page.locator('.shade').first().click()
    await page
      .locator('.piles img')
      .nth(pileIndex)
      .evaluate((img) => img.decode())
    await page.waitForFunction(
      ([index, url]) => document.querySelectorAll('.piles img')[index]?.getAttribute('src') === url,
      [pileIndex, source.replace('/Prism.svg', '/Coral-Prism.svg')],
    )
  } else await click('Draw and pass')
  await click('Leave room')
  await page.getByRole('dialog').getByRole('button', { name: 'Leave room', exact: true }).click()
  assert.deepEqual(errors, [])
  console.log(
    'Verified all 41 face images, card backs, desktop and phone layouts and a live practice turn.',
  )
} finally {
  await browser.close()
}
