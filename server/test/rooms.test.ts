import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import { Server } from 'socket.io'
import { io, Socket } from 'socket.io-client'
import { events, ServerEvents, ClientEvents, RoomView } from '../../shared/socket'
import { register } from '../src/rooms'

test(
  'socket validation, disconnect, host migration and automatic decisions',
  { timeout: 7000 },
  async (t) => {
    const http = createServer()
    const server = new Server<ClientEvents, ServerEvents>(http)
    register(server, () => {}, 140)
    http.listen(0, '127.0.0.1')
    await once(http, 'listening')
    const url = 'http://127.0.0.1:' + (http.address() as AddressInfo).port
    const clients: Socket<ServerEvents, ClientEvents>[] = Array.from({ length: 4 }, () =>
      io(url, { forceNew: true }),
    )
    const [a, b, c, d] = clients
    t.after(() => {
      clients.forEach((client) => client.disconnect())
      server.close()
    })
    const created = await a.emitWithAck(events.enter, { type: 'create', name: 'A' })
    assert.ok('session' in created)
    const { code, token } = created.session
    assert.match(code, /^[A-Z2-9]{6}$/)
    assert.match((await a.emitWithAck(events.play, { type: 'start', revision: 0 }))!, /host/)
    assert.ok('error' in (await b.emitWithAck(events.enter, { type: 'join', name: 'a', code })))
    assert.ok(
      'error' in
        (await b.emitWithAck(events.enter, { type: 'resume', code, token: 'a'.repeat(64) })),
    )
    const joined = await b.emitWithAck(events.enter, { type: 'join', code, name: 'B' })
    assert.ok('session' in joined)
    await c.emitWithAck(events.enter, { type: 'join', code, name: 'C' })
    assert.ok(await b.emitWithAck(events.play, { type: 'start', revision: 0 }))
    assert.ok(await a.emitWithAck(events.play, { type: 'target', seat: -1, revision: 0 }))
    const updates: RoomView[] = []
    b.on(events.state, (v) => updates.push(v))
    const transferred = new Promise<RoomView>((resolve) => b.once(events.state, resolve))
    a.disconnect()
    assert.equal((await transferred).host, joined.session.id)
    const resumed = await d.emitWithAck(events.enter, { type: 'resume', code, token })
    assert.ok('session' in resumed)
    assert.equal(resumed.session.id, created.session.id)
    const ended = new Promise<RoomView>((resolve) =>
      b.on(events.state, (v) => {
        if (v.game?.phase === 'summary') resolve(v)
      }),
    )
    assert.equal(await b.emitWithAck(events.play, { type: 'start', revision: 0 }), null)
    assert.ok(await b.emitWithAck(events.play, { type: 'stay', revision: 0 }))
    const summary = await ended
    assert.equal(summary.deadline, null)
    assert.ok(summary.game!.hands.every((h) => h.status !== 'active'))
    assert.ok(updates.every((v) => !JSON.stringify(v).includes(token)))
    assert.ok(updates.some((v) => v.deadline !== null))
  },
)

test(
  'voice only relays valid frames from a current, unmuted seat to opted-in peers in its room',
  { timeout: 8000 },
  async (t) => {
    const http = createServer()
    const server = new Server<ClientEvents, ServerEvents>(http)
    register(server, () => {})
    http.listen(0, '127.0.0.1')
    await once(http, 'listening')
    const url = 'http://127.0.0.1:' + (http.address() as AddressInfo).port
    const clients: Socket<ServerEvents, ClientEvents>[] = Array.from({ length: 5 }, () =>
      io(url, { forceNew: true, transports: ['websocket'] }),
    )
    const [speaker, listener, silent, outsider, replacement] = clients
    t.after(() => {
      clients.forEach((c) => c.disconnect())
      server.close()
    })
    const created = await speaker.emitWithAck(events.enter, { type: 'create', name: 'Pia' })
    assert.ok('session' in created)
    const { code, id, token } = created.session
    await listener.emitWithAck(events.enter, { type: 'join', code, name: 'Ed' })
    await silent.emitWithAck(events.enter, { type: 'join', code, name: 'Kay' })
    await outsider.emitWithAck(events.enter, { type: 'create', name: 'Jo' })
    assert.equal(await replacement.emitWithAck(events.voice, 'talk'), false)
    for (const c of [listener, outsider]) assert.ok(await c.emitWithAck(events.voice, 'listen'))
    const received: string[][] = clients.map(() => [])
    clients.forEach((c, i) =>
      c.on(events.frame, (from, data) => received[i].push(from + ':' + data.byteLength)),
    )
    const frame = new Uint8Array(1280)
    speaker.emit(events.frame, frame)
    assert.equal(await speaker.emitWithAck(events.voice, 'talk'), true)
    speaker.emit(events.frame, new Uint8Array(64))
    const arrival = new Promise<void>((done) => listener.once(events.frame, () => done()))
    speaker.emit(events.frame, frame)
    await arrival
    assert.ok(await speaker.emitWithAck(events.voice, 'listen'))
    speaker.emit(events.frame, frame)
    assert.ok(await speaker.emitWithAck(events.voice, 'talk'))
    await replacement.emitWithAck(events.enter, { type: 'resume', code, token })
    assert.equal(await speaker.emitWithAck(events.voice, 'talk'), false)
    speaker.emit(events.frame, frame)
    replacement.emit(events.frame, frame)
    assert.ok(await listener.emitWithAck(events.voice, 'off'))
    assert.ok(await replacement.emitWithAck(events.voice, 'talk'))
    replacement.emit(events.frame, frame)
    await new Promise((resolve) => setTimeout(resolve, 120))
    assert.deepEqual(received, [[], [id + ':1280'], [], [], []])
  },
)

test(
  'only the host can start with one guest and both seats get a hand',
  { timeout: 5000 },
  async (t) => {
    const http = createServer()
    const server = new Server<ClientEvents, ServerEvents>(http)
    register(server, () => {})
    http.listen(0, '127.0.0.1')
    await once(http, 'listening')
    const url = 'http://127.0.0.1:' + (http.address() as AddressInfo).port
    const host: Socket<ServerEvents, ClientEvents> = io(url)
    const guest: Socket<ServerEvents, ClientEvents> = io(url)
    t.after(() => {
      host.disconnect()
      guest.disconnect()
      server.close()
    })
    const entry = await host.emitWithAck(events.enter, { type: 'create', name: 'Maple' })
    assert.ok('session' in entry)
    const start = { type: 'start', revision: 0 } as const
    assert.ok(await host.emitWithAck(events.play, start))
    const joined = await guest.emitWithAck(events.enter, {
      type: 'join',
      code: entry.session.code,
      name: 'Berry',
    })
    assert.ok('session' in joined)
    assert.ok(await guest.emitWithAck(events.play, start))
    const inGame = new Promise<RoomView>((resolve) => guest.once(events.state, resolve))
    assert.equal(await host.emitWithAck(events.play, start), null)
    const view = await inGame
    assert.equal(view.game?.hands.length, 2)
    assert.equal(view.game?.round, 1)
    assert.deepEqual(
      view.players.map((p) => p.id),
      [entry.session.id, joined.session.id],
    )
  },
)

test(
  'reactions belong to the current seat and room and never consume a move',
  { timeout: 5000 },
  async (t) => {
    const server = new Server<ClientEvents, ServerEvents>(createServer())
    register(server, () => {})
    const http = server.httpServer
    http.listen(0, '127.0.0.1')
    await once(http, 'listening')
    const url = 'http://127.0.0.1:' + (http.address() as AddressInfo).port
    const clients: Socket<ServerEvents, ClientEvents>[] = Array.from({ length: 4 }, () =>
      io(url, { forceNew: true }),
    )
    t.after(() => {
      clients.forEach((c) => c.disconnect())
      server.close()
    })
    const [a, b, outsider, replacement] = clients
    const received: string[][] = clients.map(() => [])
    clients.forEach((client, i) =>
      client.on(events.reaction, (sender, reaction) => received[i].push(sender + ':' + reaction)),
    )
    const created = await a.emitWithAck(events.enter, { type: 'create', name: 'A' })
    assert.ok('session' in created)
    const { code, id, token } = created.session
    const joined = await b.emitWithAck(events.enter, { type: 'join', code, name: 'B' })
    assert.ok('session' in joined)
    await outsider.emitWithAck(events.enter, { type: 'create', name: 'C' })
    a.emit(events.reaction, 'constructor' as never)
    a.emit(events.reaction, { reaction: 'Angry', sender: joined.session.id } as never)
    a.emit(events.reaction, 'Laugh')
    a.emit(events.reaction, 'Heart')
    assert.equal(await a.emitWithAck(events.play, { type: 'start', revision: 0 }), null)
    await replacement.emitWithAck(events.enter, { type: 'resume', code, token })
    a.emit(events.reaction, 'Mischief')
    replacement.emit(events.reaction, 'Fire')
    b.emit(events.reaction, 'Angry')
    await b.emitWithAck(events.leave)
    b.emit(events.reaction, 'Celebrate')
    await new Promise((resolve) => setTimeout(resolve, 100))
    const laugh = id + ':Laugh',
      angry = joined.session.id + ':Angry'
    assert.deepEqual(received, [[laugh], [laugh, angry], [], [angry]])
  },
)
