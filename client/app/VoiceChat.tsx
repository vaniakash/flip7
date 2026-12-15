import { Headphones, Mic, MicOff, PhoneOff, LoaderCircle } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Socket } from 'socket.io-client'
import {
  events,
  frameSamples,
  voiceRate,
  type ServerEvents,
  type ClientEvents,
  type RoomView,
  type VoiceMode,
} from '../../shared/socket'

type Connection = Socket<ServerEvents, ClientEvents>
type Call = {
  context: AudioContext
  capture?: AudioWorkletNode
  mic?: MediaStream
  module?: Promise<void>
  next: Map<string, number>
}

function stopMic(call: Call) {
  call.mic?.getTracks().forEach((track) => track.stop())
  call.mic = undefined
  if (call.capture) {
    call.capture.port.close()
    call.capture.disconnect()
    call.capture = undefined
  }
}

// Each speaker has a short independent playback queue. Discard late bursts
// instead of letting a slow connection build up seconds of delayed speech.
function receive(call: Call, speaker: string, data: ArrayBuffer | Uint8Array) {
  if (data.byteLength !== frameSamples * 2 || call.context.state !== 'running') return
  const { context, next } = call
  const now = context.currentTime
  const queued = next.get(speaker) ?? 0
  if (queued > now + 0.28) return
  const start = queued > now ? queued : now + 0.09
  const pcm =
    data instanceof Uint8Array
      ? new Int16Array(data.buffer, data.byteOffset, frameSamples)
      : new Int16Array(data)
  const buffer = context.createBuffer(1, pcm.length, voiceRate)
  const samples = buffer.getChannelData(0)
  for (let i = 0; i < pcm.length; i++) samples[i] = pcm[i] / 32768
  const source = context.createBufferSource()
  source.buffer = buffer
  source.connect(context.destination)
  source.start(start)
  next.set(speaker, start + buffer.duration)
}

export function VoiceChat({
  socket,
  players,
}: {
  socket: Connection
  players: RoomView['players']
}) {
  const current = useRef<Call | null>(null)
  const [mode, setMode] = useState<VoiceMode>('off')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [speaking, setSpeaking] = useState('')
  const members = players.filter((p) => p.voice === 'talk' || p.voice === 'listen')
  const speaker = members.find((p) => p.id === speaking)
  function leave() {
    const call = current.current
    current.current = null
    if (call) {
      stopMic(call)
      void call.context.close()
      if (socket.connected) socket.emit(events.voice, 'off', () => {})
    }
    setBusy(false)
    setMode('off')
    setError('')
    setSpeaking('')
  }
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    function incoming(id: string, data: ArrayBuffer | Uint8Array) {
      if (!current.current) return
      receive(current.current, id, data)
      setSpeaking(id)
      clearTimeout(timer)
      timer = setTimeout(() => setSpeaking(''), 500)
    }
    socket.on(events.frame, incoming)
    socket.on('disconnect', leave)
    window.addEventListener('pagehide', leave)
    return () => {
      window.removeEventListener('pagehide', leave)
      socket.off(events.frame, incoming)
      socket.off('disconnect', leave)
      clearTimeout(timer)
      leave()
    }
  }, [socket])
  async function announce(call: Call, mode: 'talk' | 'listen') {
    if (!socket.connected || current.current !== call) return false
    const ok = await socket
      .timeout(5000)
      .emitWithAck(events.voice, mode)
      .catch(() => false)
    if (current.current !== call) return false
    if (!ok) {
      leave()
      setError('Voice could not connect. Try joining again.')
      return false
    }
    setMode(mode)
    setBusy(false)
    return true
  }
  async function join() {
    if (!window.AudioContext) {
      setError('Voice needs a browser with Web Audio support.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const context = new AudioContext({ latencyHint: 'interactive' })
      const call: Call = { context, next: new Map() }
      current.current = call
      await context.resume()
      await announce(call, 'listen')
    } catch {
      leave()
      setError('Audio could not start. Tap Join voice to retry.')
    }
  }
  async function toggleMic() {
    const call = current.current
    if (!call) return
    setBusy(true)
    setError('')
    if (mode === 'talk') {
      stopMic(call)
      await announce(call, 'listen')
      return
    }
    const context = call.context
    if (!navigator.mediaDevices?.getUserMedia || !context.audioWorklet) {
      setError('Open this room over HTTPS in a browser that supports microphone access.')
      setBusy(false)
      return
    }
    try {
      await context.resume()
      call.module ??= context.audioWorklet.addModule('/voice-capture.js')
      await call.module
      if (current.current !== call) return
      const mic = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      })
      if (current.current !== call) {
        mic.getTracks().forEach((track) => track.stop())
        return
      }
      call.mic = mic
      const capture = new AudioWorkletNode(context, 'voice-input', {
        processorOptions: { rate: voiceRate, samples: frameSamples },
      })
      call.capture = capture
      const input = context.createMediaStreamSource(mic)
      mic.getAudioTracks()[0].onended = () => {
        if (call.mic === mic) {
          leave()
          setError('Microphone disconnected. Rejoin voice to retry.')
        }
      }
      if (!(await announce(call, 'talk'))) return
      capture.port.onmessage = ({ data }) => {
        if (socket.connected && current.current === call && call.mic === mic)
          socket.volatile.emit(events.frame, data)
      }
      input.connect(capture)
      capture.connect(context.destination)
    } catch (e) {
      if (current.current !== call) return
      stopMic(call)
      call.module = undefined
      await announce(call, 'listen')
      if (current.current === call)
        setError(
          e instanceof DOMException && e.name === 'NotAllowedError'
            ? 'Mic blocked. Allow microphone access in your browser’s site settings and try again.'
            : 'Could not start the mic. Check your input device and try again.',
        )
    }
  }
  const talking = mode === 'talk'
  return (
    <section aria-label="Room voice chat" className="voice">
      <div className="voice-row">
        <Headphones size={19} />
        <span className="voice-label">
          {speaker ? (
            speaker.name + ' speaking'
          ) : (
            <>
              Voice<span className="voice-word"> chat</span> · {members.length}
            </>
          )}
        </span>
        {mode === 'off' ? (
          <button onClick={join} disabled={busy}>
            {busy ? 'Joining…' : 'Join voice'}
          </button>
        ) : (
          <>
            <button
              aria-label={talking ? 'Mute microphone' : 'Turn on microphone'}
              aria-pressed={talking}
              disabled={busy}
              onClick={toggleMic}
            >
              {busy ? <LoaderCircle className="animate-spin" /> : talking ? <Mic /> : <MicOff />}
              {talking ? 'Mic on' : 'Mic off'}
            </button>
            <button
              className="hang-up"
              aria-label="Leave voice"
              title="Leave voice"
              onClick={leave}
            >
              <PhoneOff />
            </button>
          </>
        )}
      </div>
      {mode !== 'off' && (
        <p className="voice-members">
          {members.map((p) => p.name + (p.voice === 'talk' ? ' (mic on)' : '')).join(' · ')}
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
