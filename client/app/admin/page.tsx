'use client'
import { useState, useEffect, useRef } from 'react'
import {
  ArrowLeft,
  RefreshCw,
  Star,
  ShieldCheck,
  LogOut,
  Search,
  ChevronLeft,
  ChevronRight,
  Users,
  Monitor,
  Flag,
  Activity,
} from 'lucide-react'
import { api, ApiError, LoginForm, titles } from '../community'
import type { Dashboard, Section } from '../../../shared/community'
import { Mark } from '../art'
import './admin.css'

const sections: Section[] = ['visits', 'players', 'feedback', 'reports']
const initial = { page: 0, search: '', section: 'visits' as Section, open: false }
export default function Admin() {
  const [query, updateQuery] = useState(initial)
  function setQuery(next: typeof initial) {
    setBusy(true)
    updateQuery(next)
  }
  const [data, setData] = useState<Dashboard>()
  const [loggedOut, setLoggedOut] = useState(false)
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [reload, refresh] = useState(0)
  const [saving, save] = useState(false)
  const version = useRef(0)
  const { section, page, open } = query
  useEffect(() => {
    if (loggedOut) return
    const id = ++version.current
    setError('')
    setBusy(true)
    api<Dashboard>('admin/dashboard', query)
      .then((d) => {
        if (version.current === id) setData(d)
      })
      .catch((e) => {
        if (version.current !== id) return
        if (e instanceof ApiError && e.status === 401) {
          setData(undefined)
          setLoggedOut(true)
        } else setError(e.message)
      })
      .finally(() => {
        if (version.current === id) setBusy(false)
      })
    return () => {
      version.current++
    }
  }, [query, reload, loggedOut])
  async function mutate(path: string, body?: object) {
    setError('')
    save(true)
    try {
      await api(path, body)
      if (path === 'admin-logout') {
        setData(undefined)
        setLoggedOut(true)
        setQuery(initial)
        setSearch('')
      } else if (data?.rows.length === 1 && page > 0 && open) setQuery({ ...query, page: page - 1 })
      else refresh((n) => n + 1)
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        setData(undefined)
        setLoggedOut(true)
      } else setError((e as Error).message)
    } finally {
      save(false)
    }
  }
  const refreshButton = (
    <button className="mini" disabled={busy || saving} onClick={() => refresh((n) => n + 1)}>
      <RefreshCw className={busy ? 'animate-spin' : ''} />
      Refresh
    </button>
  )
  return (
    <div className="shell">
      <header>
        <Mark />
        <a className="mini" href="/">
          <ArrowLeft />
          Games
        </a>
      </header>
      {loggedOut ? (
        <main className="room">
          <section className="panel create stack">
            <ShieldCheck size={42} className="gold mx-auto" />
            <h1>Admin sign in</h1>
            <LoginForm admin done={() => setLoggedOut(false)} />
          </section>
        </main>
      ) : !data ? (
        <main className="room stack">
          <p>{error || 'Loading dashboard…'}</p>
          {error && refreshButton}
        </main>
      ) : (
        <main className="dashboard stack">
          <div className="toolbar">
            <h1>Admin dashboard</h1>
            {refreshButton}
            <button className="mini" disabled={saving} onClick={() => mutate('admin-logout')}>
              <LogOut />
              Sign out
            </button>
          </div>
          <section className="metrics">
            <div>
              <Activity />
              Page visits<strong>{data.visits}</strong>
              <small>{data.today} in the last 24 hours</small>
            </div>
            <div>
              <Monitor />
              Unique browsers<strong>{data.visitors}</strong>
              <small>Estimated over 90 days</small>
            </div>
            <div>
              <Users />
              Accounts<strong>{data.players}</strong>
              <small>{data.connected} connected tabs</small>
            </div>
            <div>
              <Flag />
              Open reports<strong>{data.reports}</strong>
              <button
                className="gold"
                onClick={() => {
                  setSearch('')
                  setQuery({ ...initial, section: 'reports', open: true })
                }}
              >
                Review reports →
              </button>
            </div>
          </section>
          <section className="insights">
            <article>
              <h3>Devices · 90 days</h3>
              {data.devices.length === 0 && <small>No visits yet</small>}
              {data.devices.map((d) => (
                <div className="meter" key={d._id}>
                  {d._id}
                  <span>
                    <i style={{ width: (d.total * 100) / data.visits + '%' }} />
                  </span>
                  {d.total}
                </div>
              ))}
            </article>
            <article>
              <h3>Game ratings</h3>
              {(['lucky', 'prism'] as const).map((mode) => {
                const rating = data.ratings.find((r) => r._id === mode)
                return (
                  <div className="stat" key={mode}>
                    {titles[mode]}
                    <span>
                      {rating ? (
                        <>
                          <Star className="gold" fill="currentColor" /> {rating.stars.toFixed(1)} ·{' '}
                          {rating.total} {rating.total === 1 ? 'rating' : 'ratings'}
                        </>
                      ) : (
                        'No ratings'
                      )}
                    </span>
                  </div>
                )
              })}
            </article>
            <article>
              <h3>Active rooms · {data.rooms.length}</h3>
              {(['lucky', 'prism'] as const).map((mode) => {
                const rooms = data.rooms.filter((r) => r.mode === mode)
                return (
                  <div className="stat" key={mode}>
                    {titles[mode]}
                    <small>
                      {rooms.length} {rooms.length === 1 ? 'room' : 'rooms'} ·{' '}
                      {rooms.reduce((n, r) => n + r.players, 0)} online
                    </small>
                  </div>
                )
              })}
            </article>
          </section>
          <section className="panel records stack">
            <div className="toolbar">
              <div className="tabs">
                {sections.map((s) => (
                  <button
                    key={s}
                    aria-pressed={section === s}
                    onClick={() => {
                      setSearch('')
                      setQuery({ ...initial, section: s })
                    }}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <form
                className="field"
                onSubmit={(e) => {
                  e.preventDefault()
                  setQuery({ ...query, page: 0, search })
                }}
              >
                <input
                  type="search"
                  aria-label="Search records"
                  placeholder="Search records"
                  maxLength={64}
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value)
                    if (!e.target.value) setQuery({ ...query, page: 0, search: '' })
                  }}
                />
                <button aria-label="Search">
                  <Search size={18} />
                </button>
              </form>
            </div>
            {section === 'reports' && (
              <label className="open-only">
                <input
                  type="checkbox"
                  checked={open}
                  onChange={() => setQuery({ ...query, page: 0, open: !open })}
                />
                Open reports only
              </label>
            )}
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            {busy ? (
              <p className="hint">Loading…</p>
            ) : (
              !error && (
                <>
                  {!data.rows.length ? (
                    <p className="hint">No {section} found.</p>
                  ) : (
                    <div className="records-list">
                      {data.rows.map((row) => (
                        <div className="record" key={row._id}>
                          <div>
                            <b>{row.name || 'Guest'}</b>
                            <small>
                              {row.player
                                ? row.name === row.player
                                  ? 'Signed in'
                                  : 'Account · ' + row.player
                                : row.email || (row.name ? 'Guest' : 'No nickname')}
                            </small>
                          </div>
                          <div>
                            <b>{row.mode ? titles[row.mode] : row.email ? 'Registered' : ''}</b>
                            {row.device && (
                              <small>
                                {row.device} · {row.os} · {row.browser}
                              </small>
                            )}
                          </div>
                          <div className="message">
                            {row.stars && (
                              <b className="gold" aria-label={row.stars + ' stars'}>
                                {'★'.repeat(row.stars)}
                              </b>
                            )}
                            {row.category && (
                              <b className="gold">
                                {row.category} · {row.resolved ? 'Resolved' : 'Open'}
                              </b>
                            )}
                            {row.message && <p>{row.message}</p>}
                          </div>
                          <div className="when">
                            <small>{new Date(row.date).toLocaleString()}</small>
                            {section === 'reports' && (
                              <button
                                className="mini"
                                disabled={saving}
                                onClick={() =>
                                  mutate('admin/status', { id: row._id, resolved: !row.resolved })
                                }
                              >
                                {row.resolved ? 'Reopen' : 'Resolve'}
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="toolbar">
                    <small>
                      {data.total}{' '}
                      {data.total === 1 && section !== 'feedback' ? section.slice(0, -1) : section}
                      {section === 'visits' ? ' · Last 90 days' : ''}
                      {query.search ? ' matching “' + query.search + '”' : ''}
                    </small>
                    <button
                      className="mini"
                      aria-label="Previous page"
                      disabled={!page}
                      onClick={() => setQuery({ ...query, page: page - 1 })}
                    >
                      <ChevronLeft />
                    </button>
                    {page + 1} / {Math.max(1, Math.ceil(data.total / 20))}
                    <button
                      className="mini"
                      aria-label="Next page"
                      disabled={(page + 1) * 20 >= data.total}
                      onClick={() => setQuery({ ...query, page: page + 1 })}
                    >
                      <ChevronRight />
                    </button>
                  </div>
                </>
              )
            )}
          </section>
        </main>
      )}
    </div>
  )
}
