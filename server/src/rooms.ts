import { hues } from '../../shared/prism'
import { autoPrism, playPrism, startPrism, prismView, PrismState } from './prism'
import { randomBytes, randomInt, randomUUID } from 'node:crypto'
import type { Server, Socket } from 'socket.io'
import { z } from 'zod'
import { MIN, MAX } from '../../shared/game'
import {
  events,
  reactions,
  reactionCooldown,
  ClientEvents,
  ServerEvents,
  RoomView,
  VoiceMode,
  frameSamples,
} from '../../shared/socket'
import { move, start, nextRound, score, State, view } from './engine'
import type { Result } from './database'

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const codeSchema = z
  .string()
  .length(6)
  .regex(/^[A-Z2-9]+$/)
const name = z
  .string()
  .trim()
  .min(1)
  .max(18)
  .regex(/^[\p{L}\p{M}\p{N} _.'-]+$/u)
const entrySchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('create'), name, mode: z.enum(['lucky', 'prism']).optional() }),
  z.strictObject({ type: z.literal('join'), name, code: codeSchema }),
  z.strictObject({
    type: z.literal('resume'),
    code: codeSchema,
    token: z.string().regex(/^[a-f0-9]{64}$/),
  }),
])
const revision = z.int().nonnegative()
const playSchema = z.union([
  z.strictObject({ type: z.literal('practice'), revision }),
  z.strictObject({ type: z.literal('draw'), revision }),
  z.strictObject({
    type: z.literal('place'),
    id: z.int().nonnegative(),
    pile: z.union([z.literal(0), z.literal(1)]),
    hue: z.enum(hues).optional(),
    revision,
  }),
  z.strictObject({ type: z.enum(['start', 'next', 'rematch']), revision }),
  z.strictObject({ type: z.enum(['hit', 'stay']), revision }),
  z.strictObject({
    type: z.literal('target'),
    seat: z
      .int()
      .min(0)
      .max(MAX - 1),
    revision,
  }),
])
type Client = Socket<ClientEvents, ServerEvents>
type Player = {
  name: string
  token: string
  id: string
  client?: Client
  away?: NodeJS.Timeout
  bot?: boolean
  voice?: VoiceMode
  nextReaction?: number
}
type Room = {
  code: string
  players: Player[]
  host: string
  mode: RoomView['mode']
  prism: PrismState | null
  game: State | null
  revision: number
  deadline: number | null
  timer?: NodeJS.Timeout
  expiry?: NodeJS.Timeout
}
export function register(
  io: Server<ClientEvents, ServerEvents>,
  save: (result: Result) => void,
  turnMs = 30000,
) {
  const rooms = new Map<string, Room>()
  function publish(r: Room) {
    const g = r.game
    const state: RoomView = {
      code: r.code,
      mode: r.mode,
      prism: null,
      host: r.host,
      revision: r.revision,
      deadline: r.deadline,
      now: Date.now(),
      players: r.players.map((p) => ({
        id: p.id,
        name: p.name,
        online: !!p.client || !!p.bot,
        bot: p.bot,
        voice: p.voice ?? 'off',
      })),
      game: g ? { ...view(g), scores: g.hands.map(score) } : null,
    }
    r.players.forEach((p, i) =>
      p.client?.emit(events.state, r.prism ? { ...state, prism: prismView(r.prism, i) } : state),
    )
  }
  function schedule(r: Room) {
    clearTimeout(r.timer)
    const g = r.game
    const prism = r.prism
    if (prism && prism.winner === null && r.players.some((p) => p.client)) {
      const delay = r.players[prism.actor].token ? turnMs : 1100
      r.deadline = Date.now() + delay
      r.timer = setTimeout(() => {
        autoPrism(prism)
        commitPrism(r, prism)
      }, delay)
      r.timer.unref()
      return
    }
    if (!g || g.phase === 'winner' || g.phase === 'summary' || !r.players.some((p) => p.client)) {
      r.deadline = null
      return
    }
    const delay = r.players[g.actor].token ? turnMs : 500
    r.deadline = Date.now() + delay
    r.timer = setTimeout(() => {
      const choice =
        g.phase === 'target'
          ? { type: 'target' as const, seat: g.targets[randomInt(g.targets.length)] }
          : { type: 'stay' as const }
      commit(r, move(g, g.actor, choice))
    }, delay)
    r.timer.unref()
  }
  function commitPrism(r: Room, g: PrismState | null) {
    r.prism = g
    r.revision++
    if (g && g.winner !== null && !r.players.some((p) => p.bot)) {
      const points = g.hands.reduce((n, h) => n + h.length, 0)
      save({
        _id: randomUUID(),
        date: new Date(),
        rounds: 1,
        mode: 'prism',
        players: r.players.map((p, i) => ({
          name: p.name,
          points: g.winner === i ? points : 0,
          won: g.winner === i,
        })),
      })
    }
    schedule(r)
    publish(r)
  }
  function commit(r: Room, g: State | null) {
    r.game = g
    r.revision++
    if (g?.phase === 'winner') {
      save({
        _id: randomUUID(),
        date: new Date(),
        rounds: g.round,
        players: r.players.map((p, i) => ({
          name: p.name,
          points: g.hands[i].total,
          won: i === g.winner,
        })),
      })
    }
    schedule(r)
    publish(r)
  }
  function remove(r: Room, p: Player) {
    if (!r.game && !r.prism) {
      r.players = r.players.filter((other) => other !== p)
      if (!r.players.length) {
        clearTimeout(r.expiry)
        rooms.delete(r.code)
        return
      }
    }
    if (!r.players.some((other) => other.client && other.id === r.host))
      r.host = r.players.find((other) => other.client)?.id ?? r.players[0].id
    publish(r)
  }
  io.on('connection', (client) => {
    let current: { r: Room; p: Player } | undefined
    let last = Date.now(),
      budget = 20
    function allowed() {
      const now = Date.now()
      budget = Math.min(20, budget + (now - last) / 200)
      last = now
      if (budget < 1) return false
      budget--
      return true
    }
    client.on(events.enter, (raw, ack) => {
      if (typeof ack !== 'function') return
      const fail = (error: string) => ack({ error })
      if (!allowed()) return fail('Slow down and try again.')
      if (current) return fail('Already at a table.')
      const parsed = entrySchema.safeParse(raw)
      if (!parsed.success)
        return fail('Check the room code and nickname. Use up to 18 letters or numbers.')
      const input = parsed.data
      let r: Room
      if (input.type === 'create') {
        let code: string
        do {
          code = Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('')
        } while (rooms.has(code))
        r = {
          code,
          mode: input.mode ?? 'lucky',
          prism: null,
          host: '',
          players: [],
          game: null,
          revision: 0,
          deadline: null,
        }
        rooms.set(code, r)
      } else {
        const room = rooms.get(input.code)
        if (!room) return fail('Room not found. Check the code or create a new room.')
        r = room
      }
      let p: Player
      if (input.type === 'resume') {
        const seat = r.players.find((other) => other.token === input.token)
        if (!seat) return fail('This seat has expired.')
        p = seat
        clearTimeout(p.away)
        p.client?.emit(events.replaced)
      } else {
        if (r.game || r.prism) return fail('This game has already started.')
        if (r.players.length >= MAX) return fail('This room is full.')
        if (r.players.some((other) => other.name.toLowerCase() === input.name.toLowerCase()))
          return fail('That nickname is taken.')
        p = { id: randomUUID(), name: input.name, token: randomBytes(32).toString('hex') }
        r.players.push(p)
      }
      clearTimeout(r.expiry)
      p.voice = 'off'
      p.client = client
      current = { r, p }
      if (!r.players.some((other) => other.client && other.id === r.host)) r.host = p.id
      if (!r.deadline) schedule(r)
      ack({ session: { id: p.id, token: p.token, code: r.code } })
      publish(r)
    })
    client.on(events.reaction, (reaction) => {
      if (!current || current.p.client !== client) return
      if (typeof reaction !== 'string' || !Object.hasOwn(reactions, reaction)) return
      const { p, r } = current
      const now = Date.now()
      if (now < (p.nextReaction ?? 0)) return
      p.nextReaction = now + reactionCooldown
      for (const recipient of r.players) recipient.client?.emit(events.reaction, p.id, reaction)
    })
    client.on(events.voice, (mode, ack) => {
      if (typeof ack !== 'function') return
      if (!current || current.p.client !== client || !['off', 'listen', 'talk'].includes(mode))
        return ack(false)
      if ((mode === 'talk' || (mode === 'listen' && current.p.voice !== 'talk')) && !allowed())
        return ack(false)
      if (current.p.voice !== mode) {
        current.p.voice = mode
        publish(current.r)
      }
      ack(true)
    })
    // The sender cannot specify a recipient, room or speaker identity.
    // Drop excess frames independently of the player's turn budget.
    let voiceLast = Date.now(),
      frames = 10
    client.on(events.frame, (audio) => {
      if (!current || current.p.client !== client || current.p.voice !== 'talk') return
      if (!Buffer.isBuffer(audio) || audio.byteLength !== frameSamples * 2) return
      const now = Date.now()
      frames = Math.min(10, frames + (now - voiceLast) / 35)
      voiceLast = now
      if (frames < 1) return
      frames--
      for (const other of current.r.players) {
        if (other !== current.p && (other.voice === 'listen' || other.voice === 'talk')) {
          other.client?.volatile.emit(events.frame, current.p.id, audio)
        }
      }
    })
    client.on(events.play, (raw, ack) => {
      if (typeof ack !== 'function') return
      if (!current || current.p.client !== client) return ack('Join a room first.')
      if (!allowed()) return ack('Slow down and try again.')
      const parsed = playSchema.safeParse(raw)
      if (!parsed.success) return ack('Invalid move.')
      const command = parsed.data
      const { r, p } = current
      if (command.revision !== r.revision || (r.deadline !== null && Date.now() >= r.deadline))
        return ack('Turn expired.')
      const g = r.game
      const host = r.host === p.id
      try {
        switch (command.type) {
          case 'practice':
            if (!host || r.mode !== 'prism' || r.prism || r.players.length !== 1)
              return ack('Practice is for one player.')
            r.players.push({ id: randomUUID(), name: 'Nova · Bot', bot: true, token: '' })
            commitPrism(r, startPrism(2))
            break
          case 'draw':
          case 'place':
            if (!r.prism) return ack('Start Prism Rush first.')
            playPrism(r.prism, r.players.indexOf(p), command)
            commitPrism(r, r.prism)
            break
          case 'start':
            if (
              !host ||
              g ||
              r.prism ||
              r.players.length < MIN ||
              r.players.some((other) => !other.client)
            )
              return ack(`Only the host can start with ${MIN}–${MAX} connected players.`)
            if (r.mode === 'prism') commitPrism(r, startPrism(r.players.length))
            else commit(r, start(r.players.length, randomBytes(32).toString('hex')))
            break
          case 'next':
            if (!host || g?.phase !== 'summary') return ack('Waiting for the host.')
            commit(r, nextRound(g))
            break
          case 'rematch':
            if (r.prism) {
              if (!host || r.prism.winner === null) return ack('Game must be finished.')
              r.players = r.players.filter((other) => other.client)
              commitPrism(r, null)
              break
            }
            if (!host || g?.phase !== 'winner') return ack('Game must be finished.')
            r.players = r.players.filter((other) => other.client)
            commit(r, null)
            break
          default:
            if (!g) return ack('Game has not started.')
            commit(r, move(g, r.players.indexOf(p), command))
        }
        ack(null)
      } catch {
        ack('That move is not available.')
      }
    })
    function detach(leave: boolean) {
      if (!current) return
      const { r, p } = current
      current = undefined
      if (p.client !== client) return
      p.voice = 'off'
      p.client = undefined
      if (leave) {
        p.token = ''
        if ((r.game ?? r.prism)?.actor === r.players.indexOf(p)) schedule(r)
      }
      if (!r.players.some((other) => other.client)) {
        clearTimeout(r.timer)
        r.deadline = null
        r.expiry = setTimeout(() => rooms.delete(r.code), 15 * 60 * 1000)
        r.expiry.unref()
      }
      if (!r.game && !r.prism && !leave) {
        p.away = setTimeout(() => remove(r, p), 30000)
        p.away.unref()
        if (r.host === p.id) r.host = r.players.find((other) => other.client)?.id ?? p.id
        publish(r)
      } else remove(r, p)
    }
    client.on(events.leave, (ack) => {
      if (typeof ack === 'function') {
        detach(true)
        ack()
      }
    })
    client.on('disconnect', () => detach(false))
  })
  return () => ({
    connected: io.engine.clientsCount,
    rooms: [...rooms.values()]
      .filter((r) => r.players.some((p) => p.client))
      .map((r) => ({
        mode: r.mode,
        players: r.players.filter((p) => p.client).length,
        status:
          r.game?.phase === 'winner' || r.prism?.winner != null
            ? 'Finished'
            : r.game || r.prism
              ? 'Playing'
              : 'Lobby',
      })),
  })
}
