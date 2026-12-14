import test from 'node:test'
import assert from 'node:assert/strict'
import { Card } from '../../shared/game'
import { deck, move, nextRound, score, start, State, view } from '../src/engine'

function setup(...draws: Card[]): State {
  return {
    ...start(3, 'test'),
    hands: [0, 1, 2].map(() => ({ cards: [], status: 'active', total: 0 })),
    pile: draws.reverse(),
    discard: [],
    queue: [],
    batch: null,
    history: [],
    actor: 0,
    cursor: 0,
    phase: 'turn',
    action: null,
    targets: [],
    winner: null,
  }
}
const hit = (s: State) => move(s, s.actor, { type: 'hit' })
const stay = (s: State) => move(s, s.actor, { type: 'stay' })
const pick = (s: State, seat: number) => move(s, s.actor, { type: 'target', seat })
test('94 cards with exact multiplicities and private order', () => {
  const cards = deck()
  assert.equal(cards.length, 94)
  for (let i = 0; i <= 12; i++) assert.equal(cards.filter((c) => c === i).length, i || 1)
  for (const a of ['freeze', 'flip-three', 'second-chance'])
    assert.equal(cards.filter((c) => c === a).length, 3)
  assert.equal(new Set(cards).size, 22)
  const v = view(start(3, 'abc'))
  for (const key of ['seed', 'pile', 'discard', 'queue']) assert.ok(!(key in v))
  for (const n of [1, 9, 3.5]) assert.throws(() => start(n, 'x'))
})
test('deal pauses for actions, resumes in order and skips frozen seats', () => {
  let s = start(3, '0')
  for (let i = 1; i < 500 && !(s.action === 'freeze' && s.actor === 0); i++) s = start(3, String(i))
  assert.equal(s.action, 'freeze')
  assert.deepEqual(
    s.hands.map((h) => h.cards),
    [[], [], []],
  )
  s = pick(s, 1)
  assert.equal(s.hands[1].status, 'frozen')
  assert.equal(s.history.filter((n) => n.cue === 'deal')[1].seat, 2)
})
test('numbers double first, then adds, then seven bonus', () => {
  const h = setup().hands[0]
  h.cards = [0, 1, 2, 3, 4, 5, '+2', '+4', 'x2', 'second-chance']
  assert.equal(score(h), 36)
  h.cards.push(6)
  assert.equal(score(h), 63)
  h.status = 'bust'
  assert.equal(score(h), 0)
})
test('duplicate busts without mutating input, stale moves rejected', () => {
  const s = setup(12)
  s.hands[0].cards = [12, '+8']
  const after = hit(s)
  assert.equal(after.hands[0].status, 'bust')
  assert.equal(s.hands[0].status, 'active')
  assert.throws(() => move(after, 0, { type: 'hit' }))
  assert.throws(() => pick(s, 0))
  assert.throws(() => nextRound(after))
})
test('freeze banks self, skips inactive players and has a forced last target', () => {
  let s = setup('freeze', 'freeze')
  s.hands[0].cards = [5]
  s = hit(s)
  assert.throws(() => stay(s))
  assert.throws(() => pick(s, 3))
  s = hit(stay(pick(s, 0)))
  assert.equal(s.phase, 'summary')
  assert.equal(s.hands[0].total, 5)
  assert.equal(s.hands[2].status, 'frozen')
})
test('shields protect once, discard both cards and expire on round end', () => {
  const s = setup('second-chance', 8, 8)
  s.hands[0].cards = [8]
  s.hands[1].status = s.hands[2].status = 'stayed'
  const protectedHand = hit(hit(s))
  assert.deepEqual(protectedHand.hands[0].cards, [8])
  assert.deepEqual(protectedHand.discard, [8, 'second-chance'])
  assert.equal(hit(protectedHand).hands[0].status, 'bust')
  assert.deepEqual(stay(hit(s)).hands[0].cards, [8])
})
test('give an extra shield only to eligible players, discard if none', () => {
  const s = setup('second-chance')
  s.hands[0].cards = ['second-chance']
  const t = hit(s)
  assert.deepEqual(t.targets, [1, 2])
  assert.throws(() => pick(t, 0))
  assert.deepEqual(pick(t, 2).hands[2].cards, ['second-chance'])
  s.hands[1].status = 'stayed'
  assert.deepEqual(hit(s).hands[2].cards, ['second-chance'])
  s.hands[2].cards = ['second-chance']
  assert.deepEqual(hit(s).discard, ['second-chance'])
})
test('Flip Three defers actions in order, nested batch resumes original turn', () => {
  let s = pick(hit(setup('flip-three', 'freeze', 'flip-three', 8, 1, 2, 3)), 2)
  assert.deepEqual(s.hands[2].cards, [8])
  assert.equal(s.action, 'freeze')
  assert.equal(s.actor, 2)
  s = pick(s, 0)
  assert.equal(s.action, 'flip-three')
  s = pick(s, 2)
  assert.deepEqual(s.hands[2].cards, [8, 1, 2, 3])
  assert.equal(s.actor, 1)
})
test('Flip Three stops on bust and cancels pending actions', () => {
  const s = setup('flip-three', 'freeze', 8, 3)
  s.hands[1].cards = [8]
  const t = pick(hit(s), 1)
  assert.equal(t.hands[1].status, 'bust')
  assert.deepEqual(t.pile, [3])
  assert.equal(t.phase, 'turn')
  assert.equal(t.actor, 2)
})
test('during Flip Three an extra shield is passed immediately and a shield saves a draw', () => {
  const s = setup('flip-three', 'second-chance', 7, 5)
  s.hands[0].cards = [7, 'second-chance']
  const mid = pick(hit(s), 0)
  assert.equal(mid.action, 'second-chance')
  const t = pick(mid, 1)
  assert.deepEqual(t.hands[0].cards, [7, 5])
  assert.deepEqual(t.hands[1].cards, ['second-chance'])
})
test('seven stops batch and round, scoring everyone, even before a queued freeze', () => {
  const s = setup('flip-three', 'freeze', 7, 8)
  s.hands[1].cards = [1, 2, 3, 4, 5, 6]
  s.hands[2].cards = [10]
  const t = pick(hit(s), 1)
  assert.equal(t.phase, 'summary')
  assert.deepEqual(t.pile, [8])
  assert.deepEqual(
    t.hands.map((h) => h.total),
    [0, 43, 10],
  )
})
test('tie at goal continues with rotated dealer and recycled discard, highest wins', () => {
  const s = setup()
  s.dealer = 2
  s.discard = [2, 3, 4, 5]
  s.hands.forEach((h) => {
    h.cards = [9]
    h.total = 191
  })
  const t = stay(stay(stay(s)))
  assert.equal(t.phase, 'summary')
  const n = nextRound(t)
  assert.equal(n.dealer, 0)
  assert.equal(n.actor, 1)
  assert.equal(n.shuffles, t.shuffles + 1)
  assert.equal(n.pile.length, 4)
  s.hands[2].total++
  const won = stay(stay(stay(s)))
  assert.equal(won.phase, 'winner')
  assert.equal(won.winner, 2)
  assert.throws(() => nextRound(won))
})
test('complete seeded matches preserve every card, including across reshuffles', () => {
  const expected = deck().sort()
  for (let i = 0; i < 42; i++) {
    let s = start(2 + (i % 7), String(i))
    let turns = 0
    while (s.phase !== 'winner') {
      assert.ok(++turns < 3000)
      const cards = [...s.pile, ...s.discard, ...s.hands.flatMap((h) => h.cards)]
      assert.deepEqual(cards.sort(), expected)
      if (s.phase === 'summary') s = nextRound(s)
      else if (s.action) s = pick(s, s.targets[turns % s.targets.length])
      else s = score(s.hands[s.actor]) >= 24 ? stay(s) : hit(s)
    }
  }
})
