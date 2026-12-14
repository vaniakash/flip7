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
