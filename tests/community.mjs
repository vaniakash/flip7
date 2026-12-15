import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const url = 'http://127.0.0.1:3017'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const errors = []
const email = 'user' + Date.now() + '@example.test'
const click = (p, name) => p.getByRole('button', { name, exact: true }).click()
const open = async (width = 1280, address = url) => {
  const p = await browser.newPage({ viewport: { width, height: width < 600 ? 844 : 850 } })
  p.setDefaultTimeout(6000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('response', (r) => {
    if (!r.ok() && r.status() !== 401 && r.status() !== 304)
      console.log(r.status(), r.url().split('?')[0])
  })
  await p.addInitScript(() => {
    window.prismPlaying = false
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (
        this.loop &&
        this.buffer?.duration > 33 &&
        this.buffer?.duration < 35 &&
        this.buffer.getChannelData(0).some((sample) => Math.abs(sample) > 0.01)
      )
        window.prismPlaying = true
      return start.apply(this, args)
    }
  })
  await p.goto(address, { waitUntil: 'networkidle' })
  return p
}
async function shot(p, name) {
  if (process.env.LS_SCREENSHOTS)
    await p.screenshot({ path: process.env.LS_SCREENSHOTS + '/' + name + '.png', fullPage: true })
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
}
async function credentials(p, user, pass) {
  await p.getByLabel('Email', { exact: true }).fill(user)
  await p.getByLabel('Password', { exact: true }).fill(pass)
  await p.locator('form.entry .primary').click()
}
let a, b
try {
  a = await open(390)
  await shot(a, 'guest')
  await click(a, 'Sign in')
  await click(a, 'Continue as guest')
  await click(a, 'Prism Rush')
  await a.getByPlaceholder('Enter your nickname').fill('Aurora')
  await click(a, 'Create room')
  await a.getByText('Game lobby').waitFor()
  b = await open(1280, a.url())
  await b.getByPlaceholder('Enter your nickname').fill('Basil')
  await click(b, 'Join room')
  await click(a, 'Start game')
  await a.locator('.prism').waitFor()
  await b.reload({ waitUntil: 'networkidle' })
  await b.locator('.prism').waitFor()
  await a.waitForFunction(() => window.prismPlaying)
  await shot(a, 'board')
  await shot(b, 'desktop-board')
  for (let i = 0; i < 150; i++) {
    if (await a.getByText('Play again').count()) break
    const actor = (await a.locator('.rack.current').count()) ? a : b
    const action = actor
      .locator('.rack.current .fan button:enabled,.rack.current .btn:enabled')
      .first()
    await action.click()
    if (await actor.locator('.piles .valid').count()) {
      await actor.locator('.piles .valid').first().click()
      if (await actor.locator('.shade').count()) await actor.locator('.shade').first().click()
    }
    await a.waitForTimeout(135)
  }
  await click(a, 'Play again')
  await a.getByText('Game lobby').waitFor()
  await b.close()
  await click(a, 'Leave room')
  await click(a.locator('dialog'), 'Leave room')
  await a.getByPlaceholder('Enter your nickname').waitFor()
  await a.setViewportSize({ width: 1366, height: 820 })
  await shot(a, 'prism')
  await click(a, 'Rate game')
  await click(a, '4 stars')
  await a.locator('textarea').fill('Smooth match')
  await click(a, 'Send feedback')
  await click(a, 'Done')
  await click(a, 'Sign in')
  await click(a, 'Create account')
  await a.getByLabel('Display name').fill('Maya')
  await credentials(a, email, 'local-player-only')
  await a.getByRole('button', { name: 'Account', exact: true }).waitFor()
  await a.reload({ waitUntil: 'networkidle' })
  assert.equal(await a.getByPlaceholder('Enter your nickname').inputValue(), 'Maya')
  await click(a, 'Report issue')
  await a.locator('textarea').fill('Local test ' + email)
  await click(a, 'Send report')
  await click(a, 'Done')
  const denied = await a.evaluate(
    async () =>
      (
        await fetch('/community/admin/dashboard', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: '{}',
        })
      ).status,
  )
  assert.equal(denied, 401)
  await click(a, 'Account')
  await click(a, 'Sign out')
  await click(a, 'Sign in')
  await credentials(a, email, 'local-player-only')
  await a.getByRole('button', { name: 'Account', exact: true }).waitFor()
  await a.getByRole('link', { name: 'Admin' }).click()
  await credentials(a, 'owner@example.test', 'wrong-password')
  await a.getByText('Incorrect email or password.').waitFor()
  await credentials(a, 'owner@example.test', 'local-demo-only')
  await a.getByText('Admin dashboard').waitFor()
  await a.locator('.record').first().waitFor()
  assert.ok((await a.locator('.record').filter({ hasText: 'Maya' }).count()) > 0)
  assert.ok((await a.locator('.record').filter({ hasText: 'Basil' }).count()) > 0)
  assert.ok((await a.locator('.record').filter({ hasText: 'Chrome' }).count()) > 0)
  await shot(a, 'admin')
  await click(a, 'players')
  await a.getByText(email, { exact: true }).waitFor()
  await click(a, 'feedback')
  await a.getByText('Smooth match').first().waitFor()
  await click(a, 'reports')
  await a.getByText('Local test ' + email).waitFor()
  await a.getByLabel('Search records').fill(email)
  const searched = a.waitForResponse(
    (r) => r.url().endsWith('admin/dashboard') && r.request().postDataJSON().search === email,
  )
  await click(a, 'Search')
  const filtered = await (await searched).json()
  assert.equal(filtered.total, 1)
  await a.locator('.record').waitFor()
  await click(a, 'Resolve')
  await a.getByText('Game bug · Resolved').waitFor()
  await a.setViewportSize({ width: 360, height: 760 })
  await shot(a, 'mobile-admin')
  await click(a, 'Reopen')
  await a.getByText('Game bug · Open').waitFor()
  await click(a, 'Sign out')
  await a.reload({ waitUntil: 'networkidle' })
  await a.getByText('Admin sign in').waitFor()
  await a.goto(url + '/?game=prism', { waitUntil: 'networkidle' })
  await click(a, 'Create room')
  await click(a, 'Practice with Nova')
  await a.locator('.prism').waitFor()
  assert.deepEqual(errors, [])
  console.log('Verified Prism multiplayer, practice, accounts, feedback, reports and admin access.')
} catch (e) {
  console.log(errors)
  for (const p of [a, b])
    if (p && !p.isClosed()) console.log((await p.locator('body').innerText()).slice(0, 720))
  throw e
} finally {
  await browser.close()
}
