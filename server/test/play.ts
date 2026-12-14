import assert from 'node:assert/strict'
import { setTimeout as sleep } from 'node:timers/promises'
import { io, Socket } from 'socket.io-client'
import {
  events,
  ClientEvents,
  ServerEvents,
  RoomView,
  Entry,
  Session,
  Command,
  Leader,
} from '../../shared/socket'

const url = 'http://127.0.0.1:4000'
const clients: Socket<ServerEvents, ClientEvents>[] = []
const sessions: Session[] = []
const states: RoomView[] = []
async function enter(i: number, request: Entry) {
  const socket: Socket<ServerEvents, ClientEvents> = io(url, {
    forceNew: true,
    reconnection: false,
  })
  clients[i] = socket
  const first = new Promise<void>((resolve) =>
    socket.on(events.state, (v) => {
      states[i] = v
      resolve()
    }),
  )
  const reply = await socket.timeout(3000).emitWithAck(events.enter, request)
  if ('error' in reply) throw Error(reply.error)
  sessions[i] = reply.session
  await first
}
async function waitFor(condition: () => boolean) {
  for (let i = 0; i < 200; i++) {
    if (condition()) return
    await sleep(15)
  }
  throw Error('State synchronization timed out')
}
const play = (i: number, cmd: Command) => clients[i].timeout(3000).emitWithAck(events.play, cmd)
async function main() {
  assert.ok((await fetch(url + '/health')).ok)
  const names = ['Pip', 'Jo', 'Sky'].map((n) => n + Date.now().toString().slice(-6))
  await enter(0, { type: 'create', name: names[0] })
  const code = sessions[0].code
  for (let i = 1; i < 3; i++) await enter(i, { type: 'join', code, name: names[i] })
  assert.ok(await play(1, { type: 'start', revision: 0 }))
  assert.equal(await play(0, { type: 'start', revision: 0 }), null)
  await waitFor(() => states.every((v) => v.revision === 1))
  assert.ok(!JSON.stringify(states).match(/token|seed|pile|discard":|queue/))
  const first = states[0].game!
  assert.ok(await play((first.actor + 1) % 3, { type: 'hit', revision: 1 }))
  assert.ok(await play(0, { type: 'stay', revision: 0 }))
  clients[0].disconnect()
  await waitFor(() => states[1].host === sessions[1].id && !states[1].players[0].online)
  const old = sessions[0]
  await enter(0, { type: 'resume', code, token: old.token })
  assert.equal(sessions[0].id, old.id)
  assert.deepEqual(states[0].game, first)
  assert.equal(states[0].deadline, states[1].deadline)
  console.log('Reconnected to the same hand and clock. Host transferred.')
  for (let turn = 0; turn < 3000; turn++) {
    const g: RoomView['game'] = states[0].game
    const revision: number = states[0].revision
    assert.ok(g)
    if (g.phase === 'winner') {
      const winner = g.winner!
      assert.ok(g.hands[winner].total >= 200)
      assert.ok(states.every((v) => v.game!.winner === winner))
      await sleep(350)
      const rows = (await (await fetch(url + '/leaderboard')).json()) as Leader[]
      assert.ok(
        rows.some(
          (row) =>
            row.name === names[winner] && row.wins === 1 && row.best === g.hands[winner].total,
        ),
      )
      console.log(
        'Winner persisted after',
        g.round,
        'rounds and',
        turn,
        'moves. Totals',
        g.hands.map((h) => h.total),
      )
      assert.equal(await play(1, { type: 'rematch', revision }), null)
      await waitFor(() => states.every((v) => v.game === null))
      return
    }
    const actor: number = g.phase === 'summary' ? 1 : g.actor
    const cmd: Command =
      g.phase === 'target'
        ? { type: 'target', seat: g.targets.at(-1)!, revision }
        : {
            type: g.phase === 'summary' ? 'next' : g.scores[actor] >= 23 ? 'stay' : 'hit',
            revision,
          }
    assert.equal(await play(actor, cmd), null)
    await waitFor(() => states.every((v) => v.revision === revision + 1))
    await sleep(90)
  }
  throw Error('Game did not finish')
}
main()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => clients.forEach((c) => c.disconnect()))
