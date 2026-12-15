import type { PrismMove, PrismView } from './prism'
import type { GameView, Move } from './game'

export const events = {
  enter: 'room:enter',
  state: 'room:state',
  play: 'room:play',
  leave: 'room:leave',
  replaced: 'room:replaced',
  reaction: 'room:reaction',
  voice: 'voice:mode',
  frame: 'voice:frame',
} as const
export const reactions = {
  Laugh: '😂',
  Angry: '😡',
  Cry: '😭',
  Shocked: '😱',
  Love: '😍',
  Celebrate: '🥳',
  Cool: '😎',
  Thinking: '🤔',
  Nervous: '😅',
  'Eye roll': '🙄',
  Applause: '👏',
  'Thumbs up': '👍',
  Fire: '🔥',
  Heart: '❤️',
  Cheeky: '😜',
  Mischief: '😈',
} as const
export type Reaction = keyof typeof reactions
export const reactionCooldown = 900
export type VoiceMode = 'off' | 'listen' | 'talk'
export const voiceRate = 16000
export const frameSamples = 640 // 40 ms of mono PCM
export interface Session {
  code: string
  id: string
  token: string
}
export type Mode = 'lucky' | 'prism'
export type Entry =
  | { type: 'create'; name: string; mode?: Mode }
  | { type: 'join'; code: string; name: string }
  | { type: 'resume'; code: string; token: string }
export type Command = (
  Move | PrismMove | { type: 'practice' } | { type: 'start' | 'next' | 'rematch' }
) & { revision: number }
export interface RoomView {
  mode: Mode
  prism: PrismView | null
  code: string
  players: { id: string; name: string; online: boolean; bot?: boolean; voice: VoiceMode }[]
  host: string
  revision: number
  now: number
  deadline: number | null
  game: (GameView & { scores: number[] }) | null
}
export type Reply = { error: string } | { session: Session }
export interface ServerEvents {
  [events.reaction]: (sender: string, reaction: Reaction) => void
  [events.frame]: (speaker: string, audio: ArrayBuffer | Uint8Array) => void
  [events.state]: (view: RoomView) => void
  [events.replaced]: () => void
}
export interface ClientEvents {
  [events.reaction]: (reaction: Reaction) => void
  [events.voice]: (mode: VoiceMode, ack: (success: boolean) => void) => void
  [events.frame]: (audio: ArrayBuffer | Uint8Array) => void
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
