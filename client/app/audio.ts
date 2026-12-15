import { useCallback, useEffect, useRef, useState } from 'react'
import { Howl, Howler } from 'howler'
import type { Cue } from '../../shared/game'

type Sound =
  Cue | 'shift' | 'spin' | 'bridge' | 'draw' | 'prism' | 'win' | 'music' | 'tick' | 'turn'
export function useAudio() {
  const [music, setMusic] = useState(true)
  const [effects, setEffects] = useState(true)
  const enabled = useRef({ music: true, effects: true })
  const bank = useRef(new Map<Sound, Howl>())
  const active = useRef(false)
  const track = useRef<'music' | 'prism'>('music')
  const play = useCallback((name: Sound) => {
    if (name === 'music') name = track.current
    const bg = name === 'music' || name === 'prism'
    const channel = bg ? 'music' : 'effects'
    if (!active.current || !enabled.current[channel]) return
    const sounds = bank.current
    let sound = sounds.get(name)
    if (!sound) {
      sound = new Howl({
        src: ['/sounds/' + name + '.mp3'],
        volume: bg ? 0.32 : 0.75,
        loop: bg,
        onloaderror: () => {
          if (sounds.get(name) === sound) sounds.delete(name)
          sound?.unload()
        },
        onplayerror: () => {
          sound?.once('unlock', () => {
            if (
              active.current &&
              enabled.current[channel] &&
              (!bg || track.current === name) &&
              !sound?.playing()
            )
              sound?.play()
          })
        },
      })
      sounds.set(name, sound)
    }
    if (!bg || !sound.playing()) sound.play()
  }, [])
  useEffect(() => {
    enabled.current = {
      music: localStorage.getItem('music') !== 'off',
      effects: localStorage.getItem('effects') !== 'off',
    }
    setMusic(enabled.current.music)
    setEffects(enabled.current.effects)
    const sounds = bank.current
    // Create/resume the audio context inside the gesture, even on a mobile browser.
    function unlock(event: MouseEvent) {
      active.current = true
      if (!Howler.ctx && enabled.current.effects && !enabled.current.music) Howler.volume(1)
      if (!(event.target instanceof Element && event.target.closest('[aria-label="Music"]')))
        play('music')
      if (Howler.ctx && Howler.ctx.state !== 'running') void Howler.ctx.resume().catch(() => {})
    }
    window.addEventListener('click', unlock, true)
    return () => {
      window.removeEventListener('click', unlock, true)
      active.current = false
      sounds.forEach((sound) => sound.unload())
      sounds.clear()
    }
  }, [play])
  function toggle(channel: 'music' | 'effects') {
    const on = !enabled.current[channel]
    enabled.current[channel] = on
    localStorage.setItem(channel, on ? 'on' : 'off')
    if (channel === 'music') {
      setMusic(on)
      if (on) play('music')
      else bank.current.get(track.current)?.pause()
    } else {
      setEffects(on)
      if (on) play('stay')
      else
        bank.current.forEach((sound, name) => {
          if (name !== 'music' && name !== 'prism') sound.stop()
        })
    }
  }
  const soundtrack = useCallback(
    (mode: 'prism' | 'lucky') => {
      const next = mode === 'prism' ? 'prism' : 'music'
      if (track.current === next) return
      bank.current.get(track.current)?.stop()
      track.current = next
      play('music')
    },
    [play],
  )
  return { music, effects, toggle, play, soundtrack }
}
