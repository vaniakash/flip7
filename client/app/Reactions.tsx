import { SmilePlus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Socket } from 'socket.io-client'
import {
  events,
  reactions,
  reactionCooldown,
  type Reaction,
  type RoomView,
  type ServerEvents,
  type ClientEvents,
} from '../../shared/socket'

type Props = {
  socket: Socket<ServerEvents, ClientEvents>
  players: RoomView['players']
  self: string
}
type Bubble = { sender: string; reaction: Reaction; key: number }
const choices = Object.keys(reactions) as Reaction[]

export function Reactions({ socket, players, self }: Props) {
  const [open, setOpen] = useState(false)
  const [cooling, setCooling] = useState(false)
  const [bubbles, setBubbles] = useState<Bubble[]>([])
  const picker = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const cooldown = useRef<number | undefined>(undefined)

  useEffect(() => {
    let sequence = 0
    const timers = new Map<string, number>()
    function receive(sender: string, reaction: Reaction) {
      const bubble = { sender, reaction, key: ++sequence }
      setBubbles((previous) => [...previous.filter((b) => b.sender !== sender), bubble].slice(-3))
      window.clearTimeout(timers.get(sender))
      timers.set(
        sender,
        window.setTimeout(() => {
          timers.delete(sender)
          setBubbles((previous) => previous.filter((b) => b !== bubble))
        }, 3100),
      )
    }
    socket.on(events.reaction, receive)
    return () => {
      socket.off(events.reaction, receive)
      timers.forEach((timer) => window.clearTimeout(timer))
      window.clearTimeout(cooldown.current)
    }
  }, [socket])

  useEffect(() => {
    if (!open) return
    function outside(event: PointerEvent) {
      if (!picker.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  function close() {
    setOpen(false)
    trigger.current?.focus({ preventScroll: true })
  }
  function send(reaction: Reaction) {
    if (cooling || !socket.connected) return
    socket.emit(events.reaction, reaction)
    close()
    setCooling(true)
    cooldown.current = window.setTimeout(() => setCooling(false), reactionCooldown)
  }
  return (
    <>
      <div
        className="reaction-picker"
        ref={picker}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && open) close()
        }}
        onBlur={(e) => {
          if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false)
        }}
      >
        <button
          className="react-trigger"
          ref={trigger}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <SmilePlus size={20} />
          React
        </button>
        {open && (
          <div className="emoji-grid" role="group" aria-label="Send a reaction">
            {choices.map((reaction) => (
              <button
                key={reaction}
                aria-label={reaction}
                title={reaction}
                disabled={cooling}
                onClick={() => send(reaction)}
              >
                {reactions[reaction]}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="reaction-feed" aria-live="polite" aria-relevant="additions">
        {bubbles.map(({ sender, reaction, key }) => {
          const name = sender === self ? 'You' : players.find((p) => p.id === sender)?.name
          return (
            name && (
              <div key={key} className="reaction-bubble">
                <span role="img" aria-label={reaction}>
                  {reactions[reaction]}
                </span>
                <b>{name}</b>
              </div>
            )
          )
        })}
      </div>
    </>
  )
}
