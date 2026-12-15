export const hues = ['Coral', 'Sky', 'Mint', 'Gold'] as const
export type Hue = (typeof hues)[number]
export type PrismCard =
  { id: number; hue: Hue; rank: number | 'Spin' } | { id: number; hue: null; rank: 'Prism' }
export type Pile = { card: PrismCard; hue: Hue }
export type PrismMove = { type: 'draw' } | { type: 'place'; id: number; pile: 0 | 1; hue?: Hue }
export type PrismView = {
  piles: [Pile, Pile]
  hand: PrismCard[]
  counts: number[]
  actor: number
  direction: number
  bonus: boolean
  winner: number | null
  cue: 'deal' | 'bridge' | 'shift' | 'spin' | 'draw'
  last: string
  by: number
  turns: number
}
export function fits(card: PrismCard, pile: Pile) {
  return !card.hue || card.hue === pile.hue || card.rank === pile.card.rank
}
export function bridges(card: PrismCard, piles: Pile[]) {
  return !!card.hue && piles.every((p) => fits(card, p))
}
