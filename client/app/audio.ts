import { useCallback, useEffect, useRef, useState } from 'react'
import type { Howl } from 'howler'
import type { Cue } from '../../shared/game'

type Sound = Cue | 'win' | 'music' | 'tick' | 'turn'
export function useAudio() {
  const [music, setMusic] = useState(true)
  const [effects, setEffects] = useState(true)
  const enabled = useRef({ music: true, effects: true })
  const bank = useRef(new Map<Sound, Howl | null>())
  const active = useRef(false)
  const play = useCallback(async (name: Sound) => {
    const channel = name === 'music' ? 'music' : 'effects'
    if (!active.current || !enabled.current[channel]) return
    const { Howl } = await import('howler')
    if (!active.current || !enabled.current[channel]) return
    const sounds = bank.current
    if (!sounds.has(name)) {
      sounds.set(
        name,
        new Howl({
          src: ['/sounds/' + name + '.mp3'],
          volume: name === 'music' ? 0.26 : 0.75,
          loop: name === 'music',
          onloaderror: () => {
            sounds.get(name)?.unload()
            sounds.set(name, null)
          },
        }),
      )
    }
    const sound = sounds.get(name)
    if (name !== 'music' || !sound?.playing()) sound?.play()
  }, [])
  useEffect(() => {
    enabled.current = {
      music: localStorage.getItem('music') !== 'off',
      effects: localStorage.getItem('effects') !== 'off',
    }
    setMusic(enabled.current.music)
    setEffects(enabled.current.effects)
    const sounds = bank.current
    function unlock() {
      active.current = true
      void play('music')
    }
    window.addEventListener('click', unlock, { once: true })
    return () => {
      window.removeEventListener('click', unlock)
      active.current = false
      sounds.forEach((sound) => sound?.unload())
      sounds.clear()
    }
  }, [play])
  function toggle(channel: 'music' | 'effects') {
    const on = !enabled.current[channel]
    enabled.current[channel] = on
    localStorage.setItem(channel, on ? 'on' : 'off')
    if (channel === 'music') {
      setMusic(on)
      if (on) void play('music')
      else bank.current.get('music')?.pause()
    } else {
      setEffects(on)
      if (!on)
        bank.current.forEach((sound, name) => {
          if (name !== 'music') sound?.stop()
        })
    }
  }
  return { music, effects, toggle, play }
}
