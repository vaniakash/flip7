export type Action = 'freeze' | 'flip-three' | 'second-chance'
export type Card = number | '+2' | '+4' | '+6' | '+8' | '+10' | 'x2' | Action
export type Status = 'active' | 'bust' | 'stayed' | 'frozen' | 'seven' | 'banked'
export interface Hand {
  cards: Card[]
  status: Status
  total: number
}
export type Cue = 'deal' | 'stay' | 'bust' | 'seven' | Action
export type Notice = { seat: number; cue: Cue; text: string }
export type Move = { type: 'stay' | 'hit' } | { type: 'target'; seat: number }
export interface GameView {
  round: number
  dealer: number
  hands: Hand[]
  actor: number
  action: Action | null
  targets: number[]
  remaining: number
  phase: 'turn' | 'target' | 'summary' | 'winner'
  winner: number | null
  history: Notice[]
}
export const GOAL = 200
export const MIN = 2,
  MAX = 8
export const actionNames: Record<Action, string> = {
  freeze: 'Freeze',
  'flip-three': 'Flip Three',
  'second-chance': 'Second Chance',
}
export const isNumber = (card: Card): card is number => typeof card === 'number'
