import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'

const url = process.argv[2] || 'http://127.0.0.1:3017'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--mute-audio'],
})
const errors = []
async function open(address, width) {
  const p = await browser.newPage({ viewport: { width, height: 844 } })
  p.setDefaultTimeout(15000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('response', (r) => {
    if (r.url().includes('/sounds/') && !r.ok()) errors.push('Sound status ' + r.status())
  })
  await p.addInitScript(() => {
    window.probe = { music: 0, effects: 0, voice: 0, tracks: [] }
    const media = navigator.mediaDevices
    const request = media.getUserMedia.bind(media)
    media.getUserMedia = async (options) => {
      const stream = await request(options)
      window.probe.tracks.push(...stream.getTracks())
      return stream
    }
    // Count non-silent buffers scheduled in running audio contexts only.
    const original = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      const result = original.apply(this, args)
      const b = this.buffer
      if (
        this.context.state === 'running' &&
        b &&
        b.getChannelData(0).some((n) => Math.abs(n) > 0.002)
      ) {
        if (b.sampleRate === 16000 && b.length === 640) window.probe.voice++
        else if (this.loop) window.probe.music++
        else window.probe.effects++
      }
      return result
    }
  })
  await p.goto(address, { waitUntil: 'networkidle', timeout: 80000 })
  return p
}
const button = (p, name) => p.getByRole('button', { name, exact: true })
const click = (p, name) => button(p, name).click()
const counts = (p) =>
  p.evaluate(() => ({
    music: probe.music,
    effects: probe.effects,
    voice: probe.voice,
    tracks: probe.tracks.map((t) => t.readyState),
  }))
try {
  const a = await open(url, 390)
  assert.deepEqual(await counts(a), { music: 0, effects: 0, voice: 0, tracks: [] })
  await a.getByPlaceholder('Enter your nickname').fill('Melody')
  await click(a, 'Create room')
  await a.getByText('Game lobby').waitFor({ timeout: 75000 })
  await a.waitForFunction(() => probe.music && probe.effects)
  await click(a, 'Music')
  await click(a, 'Music')
  await click(a, 'Sound effects')
  await click(a, 'Sound effects')
  await a.waitForFunction(() => probe.music >= 2 && probe.effects >= 2)
  console.log('Music, effects and re-enable verified', await counts(a))
  const b = await open(a.url(), 1280)
  await b.getByPlaceholder('Enter your nickname').fill('Tempo')
  await click(b, 'Join room')
  await b.getByText('Game lobby').waitFor()
  for (const p of [a, b]) {
    await click(p, 'Join voice')
    await button(p, 'Turn on microphone').waitFor()
    assert.deepEqual((await counts(p)).tracks, [])
  }
  await click(a, 'Turn on microphone')
  await button(a, 'Mute microphone').waitFor()
  await b.waitForFunction(() => probe.voice >= 3)
  assert.equal((await counts(a)).voice, 0)
  await click(b, 'Turn on microphone')
  await a.waitForFunction(() => probe.voice >= 3)
  console.log('Two-way voice received', await counts(a), await counts(b))
  assert.ok(await a.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await click(a, 'Mute microphone')
  await button(a, 'Turn on microphone').waitFor()
  assert.deepEqual((await counts(a)).tracks, ['ended'])
  await b.waitForTimeout(600)
  const received = (await counts(b)).voice
  await b.waitForTimeout(1300)
  assert.equal((await counts(b)).voice, received)
  await click(b, 'Leave voice')
  assert.deepEqual((await counts(b)).tracks, ['ended'])
  await click(a, 'Turn on microphone')
  await button(a, 'Mute microphone').waitFor()
  await click(a, 'Leave room')
  await a.getByRole('dialog').getByRole('button', { name: 'Leave room' }).click()
  await a.getByText('Play with friends').waitFor()
  await a.waitForFunction(() => probe.tracks.every((t) => t.readyState === 'ended'))
  await b.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException('Denied', 'NotAllowedError')
    }
  })
  await click(b, 'Join voice')
  await click(b, 'Turn on microphone')
  await b.getByText(/Mic blocked/).waitFor()
  await click(b, 'Leave voice')
  await click(b, 'Leave room')
  await b.getByRole('dialog').getByRole('button', { name: 'Leave room' }).click()
  await b.getByText('Play with friends').waitFor()
  assert.deepEqual(errors, [])
  console.log('Mute, leave, permission denial and room cleanup passed')
} finally {
  await browser.close()
}
