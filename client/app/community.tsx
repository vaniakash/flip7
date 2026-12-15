import { useEffect, useRef, useState } from 'react'
import { Mail, LockKeyhole, UserRound, Star, CheckCircle2, LogOut } from 'lucide-react'
import type { Profile } from '../../shared/community'
import type { Mode } from '../../shared/socket'

export const titles = { lucky: 'Lucky Streak', prism: 'Prism Rush' }
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message)
  }
}
export async function api<T>(path: string, body: unknown = {}): Promise<T> {
  const r = await fetch('/community/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await r.json().catch(() => null)
  if (!r.ok) throw new ApiError(data?.error ?? 'Service unavailable. Try again shortly.', r.status)
  return data
}
function visitId() {
  // LAN previews over HTTP may lack randomUUID.
  if (crypto.randomUUID) return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  return [...bytes]
    .map((b, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + b.toString(16).padStart(2, '0'))
    .join('')
}
export function useCommunity(
  mode: Mode,
  nickname: string | undefined,
  setName: (value: string) => void,
) {
  const [user, setUser] = useState<Profile | null>(null)
  const [lastName, setLastName] = useState<string>()
  const [ready, setReady] = useState(false)
  const visit = useRef<{ visitor: string; id: string } | null>(null)
  useEffect(() => {
    let ignore = false
    const lookup = () =>
      api<Profile | null>('me')
        .then((profile) => {
          if (ignore) return
          setUser(profile)
          if (profile && !sessionStorage.getItem('lucky-session')) setName(profile.name)
          setReady(true)
        })
        .catch(() => {
          if (!ignore) setReady(true)
        })
    void lookup()
    return () => {
      ignore = true
    }
  }, [setName])
  useEffect(() => {
    if (nickname) setLastName(nickname)
    if (!ready) return
    if (!visit.current) {
      const visitor = localStorage.getItem('ls-visitor') || visitId()
      localStorage.setItem('ls-visitor', visitor)
      visit.current = { visitor, id: visitId() }
    }
    const payload = { ...visit.current, mode, name: nickname }
    let retry: ReturnType<typeof setTimeout> | undefined,
      active = true
    function record(attempt: number) {
      void api('visit', payload).catch((error) => {
        if (active && attempt < 3 && (!error.status || error.status >= 500))
          retry = setTimeout(() => record(attempt + 1), 3000 * (attempt + 1))
      })
    }
    record(0)
    return () => {
      active = false
      clearTimeout(retry)
    }
  }, [ready, mode, nickname, user])
  function change(profile: Profile | null) {
    setUser(profile)
    setLastName(undefined)
    setName(profile?.name ?? '')
    localStorage.removeItem('lucky-name')
  }
  return { user, change, lastName }
}
export function LoginForm({
  admin = false,
  done,
  close,
}: {
  admin?: boolean
  done: (user: Profile) => void
  close?: () => void
}) {
  const [register, setRegister] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return (
    <form
      className="entry"
      onSubmit={async (e) => {
        e.preventDefault()
        const data = Object.fromEntries(new FormData(e.currentTarget))
        setBusy(true)
        setError('')
        try {
          done(await api<Profile>(admin ? 'admin-login' : register ? 'register' : 'login', data))
        } catch (err) {
          setError((err as Error).message)
        } finally {
          setBusy(false)
        }
      }}
    >
      {!admin && (
        <div className="switcher">
          {['Sign in', 'Create account'].map((s, i) => (
            <button
              key={s}
              type="button"
              disabled={busy}
              aria-pressed={register === !!i}
              onClick={() => {
                setRegister(!!i)
                setError('')
              }}
            >
              {s}
            </button>
          ))}
        </div>
      )}
      {register && (
        <label>
          Display name
          <span className="field">
            <UserRound />
            <input
              name="name"
              required
              autoComplete="nickname"
              maxLength={18}
              placeholder="Your nickname"
            />
          </span>
        </label>
      )}
      <label>
        Email
        <span className="field">
          <Mail />
          <input
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="username"
            placeholder="you@example.com"
          />
        </span>
      </label>
      <label>
        Password
        <span className="field">
          <LockKeyhole />
          <input
            name="password"
            type="password"
            minLength={register ? 8 : 1}
            maxLength={128}
            autoComplete={register ? 'new-password' : 'current-password'}
            required
            placeholder={register ? 'At least 8 characters' : 'Enter your password'}
          />
        </span>
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="btn primary" disabled={busy}>
        {busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
      </button>
      {!admin && (
        <button type="button" className="text-btn" disabled={busy} onClick={close}>
          Continue as guest
        </button>
      )}
    </form>
  )
}
export function Account({
  account,
  close,
}: {
  account: ReturnType<typeof useCommunity>
  close: () => void
}) {
  const [error, setError] = useState('')
  if (!account.user)
    return (
      <LoginForm
        done={(profile) => {
          account.change(profile)
          close()
        }}
        close={close}
      />
    )
  return (
    <>
      <h2>{account.user.name}</h2>
      <p className="break-all">{account.user.email}</p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button
        className="btn purple"
        onClick={async () => {
          try {
            await api('logout')
            account.change(null)
            close()
          } catch (e) {
            setError((e as Error).message)
          }
        }}
      >
        <LogOut />
        Sign out
      </button>
    </>
  )
}
export function Feedback({
  report,
  mode,
  name,
  close,
}: {
  report: boolean
  mode: Mode
  name?: string
  close: () => void
}) {
  const [stars, rate] = useState(0)
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  if (sent)
    return (
      <div className="stack items-center">
        <CheckCircle2 className="text-emerald-300" size={48} />
        <h2>{report ? 'Report received' : 'Thanks for rating!'}</h2>
        <button className="btn primary" onClick={close}>
          Done
        </button>
      </div>
    )
  return (
    <form
      className="entry"
      onSubmit={async (e) => {
        e.preventDefault()
        const data = Object.fromEntries(new FormData(e.currentTarget))
        setBusy(true)
        setError('')
        try {
          await api('message', { kind: report ? 'reports' : 'feedback', stars, name, ...data })
          setSent(true)
        } catch (err) {
          setError((err as Error).message)
        } finally {
          setBusy(false)
        }
      }}
    >
      <label>
        Game
        <select className="field" name="mode" defaultValue={mode}>
          <option value="lucky">Lucky Streak</option>
          <option value="prism">Prism Rush</option>
        </select>
      </label>
      {report ? (
        <label>
          Issue
          <select className="field" name="category">
            {['Game bug', 'Player conduct', 'Audio or connection', 'Other'].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      ) : (
        <div className="stars">
          {[1, 2, 3, 4, 5].map((i) => (
            <button
              type="button"
              aria-pressed={stars === i}
              aria-label={i + (i === 1 ? ' star' : ' stars')}
              onClick={() => rate(i)}
              key={i}
            >
              <Star size={34} fill={i <= stars ? 'currentColor' : 'none'} />
            </button>
          ))}
        </div>
      )}
      <label>
        {report ? 'What happened?' : 'Comments (optional)'}
        <textarea
          className="field"
          name="message"
          maxLength={1500}
          required={report}
          placeholder={
            report
              ? 'Include the steps or player name.'
              : 'What did you like? What could be better?'
          }
        />
      </label>
      <p className="hint mb-4">
        Shared privately with the admin, including your device type and any player name.
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="btn primary" disabled={busy || (!report && !stars)}>
        {busy ? 'Sending…' : report ? 'Send report' : 'Send feedback'}
      </button>
    </form>
  )
}
