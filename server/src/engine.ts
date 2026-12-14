import { createHash } from 'node:crypto'
import {
  Action,
  Card,
  GameView,
  Hand,
  GOAL,
  MIN,
  MAX,
  Move,
  Notice,
  actionNames,
  isNumber,
} from '../../shared/game'

export function deck(): Card[] {
  const cards: Card[] = [0, '+2', '+4', '+6', '+8', '+10', 'x2']
  for (let n = 1; n <= 12; n++) for (let i = 0; i < n; i++) cards.push(n)
  for (let i = 0; i < 3; i++) cards.push('freeze', 'flip-three', 'second-chance')
  return cards
}

// The seed is private. A replay with the same seed and decisions is deterministic.
function shuffle(cards: Card[], seed: string) {
  const result = cards.slice()
  for (let i = result.length - 1; i > 0; i--) {
    const bits = createHash('sha256')
      .update(seed + ':' + i)
      .digest()
      .readUInt32BE()
    const j = Math.floor((bits / 2 ** 32) * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}
export function score({ cards, status }: Hand) {
  if (status === 'bust') return 0
  const numbers = cards.filter(isNumber)
  const sum = numbers.reduce((s, n) => s + n, 0)
  const adds = cards.reduce<number>(
    (s, c) => s + (typeof c === 'string' && c.startsWith('+') ? Number(c) : 0),
    0,
  )
  return sum * (cards.includes('x2') ? 2 : 1) + adds + (new Set(numbers).size === 7 ? 15 : 0)
}

type Job = { seat: number; kind: 'draw' | 'batch' | Action }
export interface State extends GameView {
  pile: Card[]
  discard: Card[]
  seed: string
  shuffles: number
  cursor: number
  queue: Job[]
  batch: null | { seat: number; left: number; deferred: Job[] }
}
function notice(s: State, seat: number, cue: Notice['cue'], text: string) {
  s.history.push({ seat, cue, text })
  if (s.history.length > 20) s.history.shift()
}
export function view(s: State): GameView {
  const { round, dealer, hands, actor, action, targets, phase, winner, history } = s
  return {
    round,
    dealer,
    hands,
    actor,
    action,
    targets,
    phase,
    winner,
    history,
    remaining: s.pile.length,
  }
}
function finish(s: State) {
  for (const h of s.hands) {
    if (h.status === 'active') h.status = 'banked'
    h.total += score(h)
    if (h.cards.includes('second-chance')) {
      h.cards.splice(h.cards.indexOf('second-chance'), 1)
      s.discard.push('second-chance')
    }
  }
  const totals = s.hands.map((h) => h.total)
  const high = Math.max(...totals)
  s.winner =
    high >= GOAL && totals.indexOf(high) === totals.lastIndexOf(high) ? totals.indexOf(high) : null
  s.phase = s.winner === null ? 'summary' : 'winner'
  s.queue = []
  s.batch = null
  s.actor = -1
  s.targets = []
  s.action = null
}
function draw(s: State, seat: number) {
  if (!s.pile.length) {
    s.pile = shuffle(s.discard, s.seed + ':' + ++s.shuffles)
    s.discard = []
  }
  const card = s.pile.pop()
  if (card === undefined) throw Error('Deck exhausted')
  const h = s.hands[seat]
  const label =
    typeof card === 'string' && card in actionNames ? actionNames[card as Action] : String(card)
  notice(s, seat, 'deal', 'drew ' + label)
  if (isNumber(card) && h.cards.includes(card)) {
    s.discard.push(card)
    const shield = h.cards.indexOf('second-chance')
    if (shield >= 0) {
      s.discard.push(...h.cards.splice(shield, 1))
      notice(s, seat, 'second-chance', 'used Second Chance on ' + card)
    } else {
      h.status = 'bust'
      notice(s, seat, 'bust', 'busted on ' + card)
      s.batch = null
    }
  } else if (card === 'second-chance' && !h.cards.includes(card)) {
    h.cards.push(card)
    notice(s, seat, card, 'gained Second Chance')
  } else if (card === 'freeze' || card === 'flip-three' || card === 'second-chance') {
    s.discard.push(card)
    if (s.batch && card !== 'second-chance') s.batch.deferred.push({ seat, kind: card })
    else s.queue.unshift({ seat, kind: card })
  } else {
    h.cards.push(card)
    if (h.cards.filter(isNumber).length === 7) {
      h.status = 'seven'
      notice(s, seat, 'seven', 'hit seven! +15 bonus')
      finish(s)
    }
  }
}
function resolve(s: State, action: Action, target: number) {
  const h = s.hands[target]
  if (action === 'freeze') {
    h.status = 'frozen'
    notice(s, target, action, 'was frozen')
  } else if (action === 'flip-three') {
    notice(s, target, action, 'must draw three')
    s.queue.unshift({ seat: target, kind: 'batch' })
  } else {
    s.discard.splice(s.discard.lastIndexOf(action), 1)
    h.cards.push(action)
    notice(s, target, action, 'received Second Chance')
  }
}

// Drain automatic work until a choice is required. Only passing a shield can
// interrupt a batch. Nested batches run before the remaining queued actions.
function advance(s: State): State {
  s.action = null
  s.targets = []
  while (s.phase !== 'summary' && s.phase !== 'winner') {
    s.remaining = s.pile.length
    const active = s.hands.flatMap((h, i) => (h.status === 'active' ? [i] : []))
    if (!active.length) {
      finish(s)
      break
    }
    if (s.batch && s.queue[0]?.kind !== 'second-chance') {
      if (s.batch.left > 0) {
        s.batch.left--
        draw(s, s.batch.seat)
      } else {
        s.queue.unshift(...s.batch.deferred)
        s.batch = null
      }
      continue
    }
    const job = s.queue.shift()
    if (!job) {
      while (!active.includes(s.cursor)) s.cursor = (s.cursor + 1) % s.hands.length
      s.actor = s.cursor
      s.phase = 'turn'
      return s
    }
    const { seat, kind } = job
    if (kind === 'draw') {
      if (active.includes(seat)) draw(s, seat)
    } else if (kind === 'batch') {
      s.batch = { seat, left: 3, deferred: [] }
    } else {
      const targets = active.filter(
        (i) => kind !== 'second-chance' || (i !== seat && !s.hands[i].cards.includes(kind)),
      )
      if (!targets.length) notice(s, seat, kind, 'discarded extra Second Chance')
      else if (targets.length === 1) resolve(s, kind, targets[0])
      else {
        s.phase = 'target'
        s.actor = seat
        s.action = kind
        s.targets = targets
        return s
      }
    }
  }
  s.remaining = s.pile.length
  return s
}
function deal(s: State) {
  s.phase = 'turn'
  s.cursor = (s.dealer + 1) % s.hands.length
  s.queue = s.hands.map((_, i) => ({ kind: 'draw', seat: (s.cursor + i) % s.hands.length }))
  return advance(s)
}
export function start(count: number, seed: string) {
  if (!Number.isInteger(count) || count < MIN || count > MAX) throw Error('Invalid player count')
  return deal({
    hands: Array.from({ length: count }, () => ({ cards: [], status: 'active', total: 0 })),
    seed,
    pile: shuffle(deck(), seed),
    shuffles: 0,
    discard: [],
    dealer: count - 1,
    round: 1,
    history: [],
    queue: [],
    cursor: 0,
    actor: 0,
    batch: null,
    action: null,
    phase: 'turn',
    targets: [],
    remaining: 94,
    winner: null,
  })
}
export function nextRound(state: State) {
  if (state.phase !== 'summary') throw Error('Round not finished')
  const s = structuredClone(state)
  s.round++
  s.dealer = (s.dealer + 1) % s.hands.length
  s.history = []
  for (const h of s.hands) {
    s.discard.push(...h.cards)
    h.cards = []
    h.status = 'active'
  }
  return deal(s)
}
export function move(state: State, seat: number, decision: Move) {
  if (seat !== state.actor) throw Error('Wait for your turn')
  const s = structuredClone(state)
  if (decision.type === 'target') {
    if (s.phase !== 'target' || !s.action || !s.targets.includes(decision.seat))
      throw Error('Invalid target')
    resolve(s, s.action, decision.seat)
  } else {
    if (s.phase !== 'turn' || (decision.type !== 'hit' && decision.type !== 'stay'))
      throw Error('Invalid turn')
    s.cursor = (seat + 1) % s.hands.length
    if (decision.type === 'hit') draw(s, seat)
    else {
      s.hands[seat].status = 'stayed'
      notice(s, seat, 'stay', 'stayed')
    }
  }
  return advance(s)
}
