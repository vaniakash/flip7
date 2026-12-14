import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'

const url = 'http://127.0.0.1:3017'
const duo = process.argv.includes('--duo')
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const pages = []
const errors = []
async function openPlayer(width, height, address = url) {
  const page = await browser.newPage({ viewport: { width, height } })
  page.setDefaultTimeout(6000)
  page.on('pageerror', (err) => errors.push(err.message))
  await page.goto(address, { waitUntil: 'networkidle' })
  pages.push(page)
  return page
}
const click = (page, name) => page.getByRole('button', { name, exact: true }).click()
const nickname = (page, name) => page.getByPlaceholder('Enter your nickname').fill(name)
try {
  const a = await openPlayer(390, 844)
  for (const control of ['Music', 'Sound effects']) await click(a, control)
  for (const title of ['Credits', 'How to play', 'Leaderboard']) {
    await click(a, title)
    await a.getByRole('dialog', { name: title }).waitFor()
    await click(a, 'Close')
  }
  await nickname(a, 'Maple')
  await click(a, 'Create room')
  await a.getByText('Game lobby').waitFor()
  const start = a.getByRole('button', { name: 'Start game' })
  assert.ok(await start.isDisabled())
  const invite = a.url()
  const b = await openPlayer(1280, 800, invite)
  await nickname(b, 'Berry')
  await click(b, 'Join room')
  await a.getByText('Berry').waitFor()
  assert.ok(await start.isEnabled())
  if (!duo) {
    const c = await openPlayer(360, 760)
    await click(c, 'Join room')
    await nickname(c, 'Kiwi')
    await c.getByPlaceholder('6-character code').fill(new URL(invite).searchParams.get('room'))
    await click(c, 'Join room')
    await a.getByText('Kiwi').waitFor()
  }
  await click(a, 'Start game')
  await a.locator('.board').waitFor()
  if (duo) {
    const opponent = await a.locator('.opponents .hand').boundingBox()
    const own = await a.locator('.hand.self').boundingBox()
    assert.equal(opponent.width, own.width)
  }
  await a.reload({ waitUntil: 'networkidle' })
  await a.locator('.board').waitFor()
  for (const control of ['Music', 'Sound effects']) {
    assert.equal(
      await a.getByRole('button', { name: control }).getAttribute('aria-pressed'),
      'false',
    )
  }
  let finished = false
  for (let i = 0; i < 1500; i++) {
    const choices = await Promise.all(
      pages.map((p) =>
        p.evaluate(() => {
          const panel = document.querySelector('.controls,.lobby')
          const first = panel?.querySelector('button:enabled')?.textContent
          if (first?.startsWith('Stay')) return Number(first.split('+')[1]) >= 22 ? first : 'Hit'
          return first
        }),
      ),
    )
    const turn = choices.findIndex(Boolean)
    if (turn < 0) {
      await a.waitForTimeout(100)
      continue
    }
    if (choices[turn] === 'Play again') {
      await Promise.all(pages.map((p) => p.getByText(/Final scores after/).waitFor()))
      console.log(await a.locator('.lobby').innerText())
      finished = true
      break
    }
    await click(pages[turn], choices[turn])
    await a.waitForTimeout(130)
  }
  assert.ok(finished)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
