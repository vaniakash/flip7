import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { join } from 'node:path'

const url = process.argv[2] || 'http://127.0.0.1:3017'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const click = (page, name) => page.getByRole('button', { name, exact: true }).click()
const errors = []
async function open(address, width, name) {
  const page = await browser.newPage({ viewport: { width, height: 844 }, hasTouch: width < 500 })
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(6000)
  await page.goto(address, { waitUntil: 'networkidle' })
  await page.getByPlaceholder('Enter your nickname').fill(name)
  return page
}
async function shot(page, name) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  if (process.env.LS_SCREENSHOTS)
    await page.screenshot({ path: join(process.env.LS_SCREENSHOTS, name + '.png'), fullPage: true })
}
async function expectReaction(page, emoji, name) {
  await page
    .locator('.reaction-bubble')
    .filter({ hasText: emoji + name })
    .waitFor()
}
try {
  for (const mode of ['lucky', 'prism']) {
    const a = await open(url + '/?game=' + mode, mode === 'lucky' ? 320 : 390, 'Maya')
    await click(a, 'Create room')
    await a.getByText('Game lobby').waitFor()
    const b = await open(a.url(), 1200, 'Kai')
    await click(b, 'Join room')
    await a.getByText('Kai', { exact: true }).waitFor()
    await click(a, 'React')
    assert.equal(await a.locator('.emoji-grid button').count(), 16)
    await shot(a, mode + '-picker')
    await a.getByRole('button', { name: 'Laugh' }).tap()
    await expectReaction(b, '😂', 'Maya')
    await expectReaction(a, '😂', 'You')
    await click(a, 'Start game')
    await b.locator('.board').waitFor()
    await click(b, 'React')
    await click(b, 'Angry')
    await expectReaction(a, '😡', 'Kai')
    await expectReaction(b, '😡', 'You')
    await a.waitForTimeout(300)
    await shot(a, mode + '-reactions')
    await click(b, 'React')
    await b.keyboard.press('Escape')
    await b.locator('.emoji-grid').waitFor({ state: 'detached' })
    await a.locator('.reaction-bubble').first().waitFor({ state: 'detached', timeout: 4500 })
    assert.equal(await a.locator('.reaction-bubble').count(), 0)
    await click(a, 'Join voice')
    await a.getByRole('button', { name: 'Leave voice' }).waitFor()
    await click(a, 'React')
    await shot(a, mode + '-voice')
    await click(a, 'Celebrate')
    await expectReaction(b, '🥳', 'Maya')
    await a.close()
    await b.close()
  }
  assert.deepEqual(errors, [])
  console.log(
    'Both games passed lobby and in-game reactions, sender names, expiry, keyboard, touch and voice checks.',
  )
} finally {
  await browser.close()
}
