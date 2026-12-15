// Render the original Prism Rush score and short cues with Node and LAME.
import { execFileSync } from 'node:child_process'
const rate = 44100,
  beat = 60 / 112,
  tau = Math.PI * 2
let samples = new Float32Array(Math.round(rate * beat * 64))
let seed = 71
function noise() {
  seed = (seed * 16807) % 2147483647
  return seed / 1073741824 - 1
}
function voice(at, length, volume, wave, attack = 0.006) {
  const start = Math.round(rate * at)
  for (let i = 0; i < rate * length; i++) {
    const t = i / rate
    samples[(start + i) % samples.length] +=
      volume * wave(t, i) * Math.min(t / attack, 1, (length - t) / 0.03)
  }
}
function note(at, n, volume, len = 0.55, type = 'bell') {
  const f = tau * 440 * 2 ** ((n - 69) / 12)
  voice(
    at,
    len,
    volume,
    (t) => {
      const phase = f * t
      if (type === 'bass') return (Math.sin(phase) + 0.27 * Math.sin(phase * 2)) * Math.exp(-2 * t)
      if (type === 'pad')
        return (0.55 * Math.sin(phase) + 0.45 * Math.sin(phase * 1.005)) * Math.exp(-1.6 * t)
      return (
        (Math.sin(phase + 0.62 * Math.sin(phase * 2) * Math.exp(-14 * t)) +
          0.17 * Math.sin(phase * 3.01) * Math.exp(-7 * t)) *
        Math.exp(-4.7 * t)
      )
    },
    type === 'pad' ? 0.06 : 0.005,
  )
}
function render(name) {
  let peak = 0
  for (const x of samples) peak = Math.max(peak, Math.abs(x))
  const buffer = Buffer.alloc(samples.length * 2)
  samples.forEach((x, i) => buffer.writeInt16LE(Math.round((28500 * x) / peak), i * 2))
  execFileSync(
    'lame',
    [
      '--silent',
      '-r',
      '-s',
      '44.1',
      '-m',
      'm',
      '-b',
      '112',
      '-',
      'client/public/sounds/' + name + '.mp3',
    ],
    { input: buffer },
  )
}
const progression = [
  [38, 57, 60, 65, 69, 72, 76],
  [34, 53, 57, 62, 65, 69, 72],
  [41, 57, 60, 64, 67, 72, 76],
  [36, 55, 58, 62, 64, 67, 74],
  [38, 57, 60, 65, 69, 72, 76],
  [43, 58, 62, 65, 69, 74, 77],
  [34, 57, 62, 65, 69, 72, 77],
  [33, 55, 61, 64, 69, 73, 76],
]
for (let bar = 0; bar < 16; bar++) {
  const [root, ...chord] = progression[bar % 8]
  const start = bar * 4 * beat
  for (let k = 0; k < 8; k++) {
    const t = start + (k * 0.5 + (k % 2) * 0.045) * beat
    if (k === 0 || k === 5 || (k === 4 && bar % 4 === 3))
      voice(
        t,
        0.32,
        0.38,
        (s) => Math.sin(tau * (48 * s + 1.7 * (1 - Math.exp(-44 * s)))) * Math.exp(-13 * s),
        0.002,
      )
    if (k === 2 || k === 6)
      voice(t, 0.15, 0.15, (s) => (noise() + 0.55 * Math.sin(1160 * s)) * Math.exp(-24 * s))
    let prev = 0
    voice(
      t,
      k % 2 ? 0.09 : 0.045,
      k % 2 ? 0.06 : 0.035,
      (s) => {
        let x = noise()
        let h = x - prev
        prev = x
        return h * Math.exp(-38 * s)
      },
      0.001,
    )
    if ([0, 3, 5, 7].includes(k))
      note(t, k === 7 ? root + 7 : root, 0.23, k === 0 ? 0.56 : 0.23, 'bass')
    if (k === 1 || k === 4 || k === 6)
      chord.slice(0, 4).forEach((n, i) => note(t + i * 0.012, n, 0.082, 0.58, 'pad'))
    const motif = [
      [3, -1, 4, 5, -1, 4, 2, -1],
      [-1, 2, -1, 3, 4, -1, 2, 1],
      [2, -1, 3, -1, -1, 4, 3, -1],
      [-1, 3, 2, 1, -1, 2, -1, -1],
    ][bar % 4]
    const idx = motif[k]
    if (idx >= 0 && !(bar === 15 && k > 3)) {
      const pitch = chord[bar >= 8 && k === 0 ? 5 : idx]
      note(t, pitch, 0.139)
      note(t + 0.75 * beat, pitch, 0.037)
      note(t + 1.5 * beat, pitch, 0.015)
    }
  }
}
render('prism')
for (const [cue, notes] of Object.entries({
  bridge: [67, 72, 76, 79],
  shift: [72, 79, 86],
  spin: [79, 74, 69, 74],
  draw: [56, 50],
})) {
  samples = new Float32Array(Math.round(rate * 0.72))
  notes.forEach((n, i) => note(0.068 * i, n, 0.24, 0.41))
  render(cue)
}
