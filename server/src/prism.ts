import { randomInt } from 'node:crypto'
import { bridges, fits, hues, PrismCard, PrismMove, PrismView, Pile } from '../../shared/prism'

export type PrismState = Omit<PrismView, 'hand' | 'counts'> & {
  hands: PrismCard[][]
  stock: PrismCard[]
  spent: PrismCard[]
}
function shuffle(cards: PrismCard[]) {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[cards[i], cards[j]] = [cards[j], cards[i]]
  }
  return cards
}
export function startPrism(seats: number): PrismState {
  const stock: PrismCard[] = []
  for (const hue of hues) {
    for (let copy = 0; copy < 3; copy++) {
      for (let rank = 1; rank <= 8; rank++) stock.push({ id: stock.length, hue, rank })
      stock.push({ id: stock.length, hue, rank: 'Spin' })
    }
    stock.push({ id: stock.length, hue: null, rank: 'Prism' })
  }
  shuffle(stock)
  function pile(): Pile {
    const [card] = stock.splice(
      stock.findIndex((c) => typeof c.rank === 'number'),
      1,
    )
    return { card, hue: card.hue! }
  }
  return {
    stock,
    spent: [],
    piles: [pile(), pile()],
    hands: Array.from({ length: seats }, () => stock.splice(-6)),
    actor: 0,
    bonus: false,
    direction: 1,
    winner: null,
    turns: 0,
    by: -1,
    last: 'Match a color or a number on either pile.',
    cue: 'deal',
  }
}
export function prismView(g: PrismState, seat: number): PrismView {
  const { stock, spent, hands, ...visible } = g
  return { ...visible, hand: hands[seat], counts: hands.map((h) => h.length) }
}
export function playPrism(g: PrismState, seat: number, m: PrismMove) {
  if (g.winner !== null || g.actor !== seat) throw Error('Wait for your turn.')
  const hand = g.hands[seat]
  let bonus = false
  if (m.type === 'draw') {
    if (hand.some((c) => g.piles.some((p) => fits(c, p)))) throw Error('Play a matching card.')
    if (!g.stock.length) g.stock = shuffle(g.spent.splice(0))
    const card = g.stock.pop()
    if (card) hand.push(card)
    g.last = card ? 'drew a card' : 'passed'
    g.cue = 'draw'
  } else {
    const i = hand.findIndex((c) => c.id === m.id)
    const card = hand[i]
    if (!card || !fits(card, g.piles[m.pile]) || (card.hue ? !!m.hue : !m.hue))
      throw Error('Invalid match.')
    const hue = card.hue ?? m.hue!
    bonus = !g.bonus && bridges(card, g.piles) && hand.length > 1
    g.spent.push(g.piles[m.pile].card)
    g.piles[m.pile] = { card, hue }
    hand.splice(i, 1)
    if (card.rank === 'Spin') g.direction *= -1
    g.cue = bonus
      ? 'bridge'
      : card.rank === 'Prism'
        ? 'shift'
        : card.rank === 'Spin'
          ? 'spin'
          : 'deal'
    g.last =
      (card.rank === 'Prism'
        ? 'set the color to ' + hue
        : card.rank === 'Spin'
          ? 'reversed play'
          : 'played ' + hue + ' ' + card.rank) + (bonus ? ' · Bonus turn!' : '')
    if (!hand.length) g.winner = seat
  }
  g.by = seat
  g.turns++
  g.bonus = bonus
  if (!bonus) g.actor = (g.actor + g.direction + g.hands.length) % g.hands.length
}
export function autoPrism(g: PrismState) {
  const hand = g.hands[g.actor]
  const card =
    hand.find((c) => bridges(c, g.piles)) ??
    hand.find((c) => c.hue && g.piles.some((p) => fits(c, p))) ??
    hand.find((c) => !c.hue)
  if (!card) return playPrism(g, g.actor, { type: 'draw' })
  const hue = card.hue ? undefined : (hand.find((c) => c.hue)?.hue ?? hues[randomInt(hues.length)])
  playPrism(g, g.actor, { type: 'place', id: card.id, pile: fits(card, g.piles[0]) ? 0 : 1, hue })
}
