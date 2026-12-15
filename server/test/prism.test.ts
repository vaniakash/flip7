import { test } from 'node:test'
import assert from 'node:assert/strict'
import { startPrism, prismView, autoPrism, playPrism } from '../src/prism'

test('private hands, complete games, and conservation across 2–8 seats', () => {
  for (let seats = 2; seats <= 8; seats++) {
    for (let i = 0; i < 25; i++) {
      const g = startPrism(seats)
      const view = prismView(g, 0)
      assert.equal(view.hand.length, 6)
      assert.ok(!('hands' in view || 'stock' in view || 'spent' in view))
      while (g.winner === null && g.turns < 800) autoPrism(g)
      assert.notEqual(g.winner, null)
      assert.equal(g.hands[g.winner!].length, 0)
      const cards = [...g.hands.flat(), ...g.spent, ...g.stock, ...g.piles.map((p) => p.card)]
      assert.equal(cards.length, 112)
      assert.equal(new Set(cards.map((c) => c.id)).size, 112)
    }
  }
})
test('matching both piles gives one bonus only, spins reverse, Prisms choose a color', () => {
  const g = startPrism(3)
  g.piles = [
    { card: { id: 50, hue: 'Sky', rank: 3 }, hue: 'Sky' },
    { card: { id: 51, hue: 'Mint', rank: 1 }, hue: 'Mint' },
  ]
  g.hands[0] = [
    { id: 1, hue: 'Sky', rank: 1 },
    { id: 2, hue: 'Mint', rank: 1 },
    { id: 3, hue: 'Gold', rank: 5 },
  ]
  assert.throws(() => playPrism(g, 1, { type: 'draw' }))
  assert.throws(() => playPrism(g, 0, { type: 'draw' }))
  assert.throws(() => playPrism(g, 0, { type: 'place', id: 3, pile: 0 }))
  playPrism(g, 0, { type: 'place', id: 1, pile: 0 })
  assert.equal(g.actor, 0)
  assert.equal(g.bonus, true)
  playPrism(g, 0, { type: 'place', id: 2, pile: 1 })
  assert.equal(g.actor, 1)
  g.hands[1] = [
    { id: 4, hue: 'Sky', rank: 'Spin' },
    { id: 5, hue: null, rank: 'Prism' },
  ]
  playPrism(g, 1, { type: 'place', id: 4, pile: 0 })
  assert.equal(g.actor, 0)
  g.hands[0] = [{ id: 6, hue: null, rank: 'Prism' }]
  assert.throws(() => playPrism(g, 0, { type: 'place', id: 6, pile: 0 }))
  playPrism(g, 0, { type: 'place', id: 6, pile: 0, hue: 'Gold' })
  assert.equal(g.piles[0].hue, 'Gold')
  assert.equal(g.winner, 0)
})
