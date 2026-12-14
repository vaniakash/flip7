import type { GameView, Move } from './game'

export const events = {
  enter: 'room:enter',
  state: 'room:state',
  play: 'room:play',
  leave: 'room:leave',
  replaced: 'room:replaced',
} as const
export interface Session {
  code: string
  id: string
  token: string
}
export type Entry =
  | { type: 'create'; name: string }
  | { type: 'join'; code: string; name: string }
  | { type: 'resume'; code: string; token: string }
export type Command = (Move | { type: 'start' | 'next' | 'rematch' }) & { revision: number }
export interface RoomView {
  code: string
  players: { id: string; name: string; online: boolean }[]
  host: string
  revision: number
  now: number
  deadline: number | null
  game: (GameView & { scores: number[] }) | null
}
export type Reply = { error: string } | { session: Session }
export interface ServerEvents {
  [events.state]: (view: RoomView) => void
  [events.replaced]: () => void
}
export interface ClientEvents {
  [events.enter]: (input: Entry, ack: (reply: Reply) => void) => void
  [events.play]: (input: Command, ack: (error: string | null) => void) => void
  [events.leave]: (ack: () => void) => void
}
export interface Leader {
  name: string
  best: number
  wins: number
  games: number
}
