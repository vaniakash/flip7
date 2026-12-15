import { useEffect, useRef, useState } from 'react'
import { io, Socket } from 'socket.io-client'
import { ClientEvents, ServerEvents, Session, events, RoomView, Entry } from '../../shared/socket'
import { Move, Cue } from '../../shared/game'
import type { Mode } from '../../shared/socket'
import type { PrismMove, PrismView } from '../../shared/prism'

export const server = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:4000').replace(
  /\/$/,
  '',
)
type Connection = Socket<ServerEvents, ClientEvents>
type Intent = Move | PrismMove | { type: 'practice' } | { type: 'start' | 'rematch' | 'next' }
const storageKey = 'lucky-session'
export function useRoom(play: (cue: Cue | PrismView['cue'] | 'win' | 'turn' | 'tick') => void) {
  const [mode, setMode] = useState<Mode>('lucky')
  const [room, setRoom] = useState<RoomView | null>(null)
  const [id, setId] = useState('')
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [joining, setJoining] = useState(false)
  const [pending, setPending] = useState(false)
  const [waiting, setWaiting] = useState(false)
  const [error, setError] = useState('')
  const [seconds, setSeconds] = useState(30)
  const [socket, setSocket] = useState<Connection | null>(null)
  const session = useRef<Session | null>(null)
  const request = useRef<Entry | null>(null)
  const previous = useRef<RoomView | null>(null)
  const offset = useRef(0)
  function reset() {
    request.current = null
    previous.current = null
    session.current = null
    sessionStorage.removeItem(storageKey)
    setRoom(null)
    setId('')
    setPending(false)
    setWaiting(false)
    setJoining(false)
    setCode('')
    window.history.replaceState(null, '', '/')
  }
  function enter(client: Connection, input: Entry) {
    setPending(true)
    client.timeout(12000).emit(events.enter, input, (err, reply) => {
      if (err) {
        setWaiting(true)
        if (client.connected) client.disconnect().connect()
        return
      }
      setPending(false)
      setWaiting(false)
      request.current = null
      if ('error' in reply) {
        if (input.type === 'resume') reset()
        setError(reply.error)
        return
      }
      if (input.type !== 'resume') play('deal')
      session.current = reply.session
      setId(reply.session.id)
      sessionStorage.setItem(storageKey, JSON.stringify(reply.session))
      window.history.replaceState(null, '', '/?room=' + reply.session.code)
      setError('')
    })
  }
  useEffect(() => {
    setName(localStorage.getItem('lucky-name') || '')
    const invite = new URLSearchParams(location.search).get('room')?.toUpperCase()
    if (new URLSearchParams(location.search).get('game') === 'prism') setMode('prism')
    if (invite) {
      setJoining(true)
      setCode(invite.slice(0, 6))
    }
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) || 'null')
      if (saved && (!invite || saved.code === invite)) session.current = saved
    } catch {
      sessionStorage.removeItem(storageKey)
    }
    const client: Connection = io(server, { autoConnect: false, reconnectionDelayMax: 4000 })
    setSocket(client)
    const wake = setTimeout(() => {
      if (!client.connected) setWaiting(true)
    }, 900)
    client.on('connect', () => {
      const s = session.current
      if (s) enter(client, { type: 'resume', token: s.token, code: s.code })
      else if (request.current) enter(client, request.current)
      else setWaiting(false)
    })
    client.on('disconnect', () => {
      setWaiting(true)
      setPending(false)
    })
    client.on(events.replaced, () => {
      reset()
      setError('Your seat was opened in another tab.')
      client.disconnect().connect()
    })
    client.on(events.state, (state) => {
      const old = previous.current
      const game = state.game
      const me = state.players.findIndex((p) => p.id === session.current?.id)
      if (game && old && old.revision !== state.revision) {
        const before = old.game?.round === game.round ? old.game.history : []
        let overlap = Math.min(before.length, game.history.length)
        while (
          overlap &&
          JSON.stringify(before.slice(-overlap)) !== JSON.stringify(game.history.slice(0, overlap))
        )
          overlap--
        const cues = new Set(game.history.slice(overlap).map((n) => n.cue))
        cues.forEach((c) => play(c))
        if (game.phase === 'winner') play('win')
        if (game.actor === me) play('turn')
      }
      setMode(state.mode)
      if (state.prism && old && old.revision !== state.revision) {
        play(state.prism.winner !== null ? 'win' : state.prism.cue)
        if (state.prism.winner === null && state.prism.actor === me) play('turn')
      }
      previous.current = state
      offset.current = state.now - Date.now()
      setSeconds(state.deadline ? Math.ceil((state.deadline - state.now) / 1000) : 0)
      setRoom(state)
    })
    client.connect()
    return () => {
      clearTimeout(wake)
      client.removeAllListeners()
      client.disconnect()
    }
  }, [play])
  const seat = room?.players.findIndex((p) => p.id === id) ?? -1
  const myTurn = seat !== -1 && (room?.game ?? room?.prism)?.actor === seat
  const deadline = room?.deadline
  useEffect(() => {
    if (!deadline) return
    let last = 6
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now() - offset.current) / 1000))
      setSeconds(left)
      if (myTurn && left > 0 && left < last) {
        last = left
        play('tick')
      }
    }, 150)
    return () => clearInterval(timer)
  }, [deadline, myTurn, play])
  function submit() {
    const nick = name.trim()
    if (!nick) {
      setError('Enter a nickname to play.')
      return
    }
    if (joining && code.length !== 6) {
      setError('Enter a six-character room code.')
      return
    }
    setError('')
    localStorage.setItem('lucky-name', nick)
    request.current = joining
      ? { type: 'join', name: nick, code }
      : { type: 'create', name: nick, mode }
    const client = socket
    if (client?.connected) enter(client, request.current)
    else {
      setPending(true)
      setWaiting(true)
      client?.connect()
    }
  }
  function send(intent: Intent) {
    const client = socket
    if (!room || !client?.connected || pending || waiting) return
    setPending(true)
    setError('')
    client
      .timeout(7000)
      .emit(events.play, { ...intent, revision: room.revision }, (err, message) => {
        setPending(false)
        if (err) setError('Connection interrupted. Check the table before trying again.')
        else if (message) setError(message)
      })
  }
  function leave() {
    const client = socket
    if (client?.connected) client.emit(events.leave, () => {})
    reset()
    setError('')
  }
  return {
    mode,
    setMode,
    room,
    socket,
    id,
    name,
    setName,
    code,
    setCode,
    joining,
    setJoining,
    submit,
    seat,
    myTurn,
    send,
    leave,
    pending,
    waiting,
    error,
    setError,
    seconds,
    host: room?.host === id,
  }
}
