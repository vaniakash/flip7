'use client'

import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  Gem,
  Dices,
  Star,
  Flag,
  Bot,
  BookOpen,
  Check,
  ChevronRight,
  Clock3,
  Copy,
  Crown,
  Hash,
  History,
  Layers,
  LoaderCircle,
  LogIn,
  LogOut,
  Music2,
  Play,
  Plus,
  ShieldPlus,
  Snowflake,
  Trophy,
  UserRound,
  UsersRound,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { actionNames, isNumber, MIN, MAX, GOAL } from '../../shared/game'
import type { Leader, RoomView } from '../../shared/socket'
import { Mark, Poster, PlayingCard } from './art'
import { VoiceChat } from './VoiceChat'
import { Reactions } from './Reactions'
import { Account, Feedback, useCommunity, titles } from './community'
import { PrismTable, PrismGuide } from './Prism'
import { useAudio } from './audio'
import { useRoom, server } from './useRoom'

type Table = ReturnType<typeof useRoom>
type Modal =
  | 'Account'
  | 'Rate game'
  | 'Report issue'
  | 'Privacy'
  | 'How to play'
  | 'Leaderboard'
  | 'Credits'
  | 'Leave room?'
const tints = [
  '#9863f4',
  '#1abfae',
  '#f4568d',
  '#398fe6',
  '#fa963e',
  '#cd57d8',
  '#63ae42',
  '#eb5960',
]
function Avatar({ name, i }: { name: string; i: number }) {
  return (
    <span className="avatar" style={{ backgroundColor: tints[i] }}>
      {Array.from(name)[0].toUpperCase()}
    </span>
  )
}
function Home({ table: t, signed }: { table: Table; signed: boolean }) {
  return (
    <main className="home">
      <Poster prism={t.mode === 'prism'} />
      <form
        className="panel create"
        onSubmit={(e) => {
          e.preventDefault()
          t.submit()
        }}
      >
        {!t.joining && (
          <div className="switcher" role="group" aria-label="Choose game">
            {(['lucky', 'prism'] as const).map((mode) => (
              <button
                type="button"
                key={mode}
                disabled={t.pending}
                aria-pressed={t.mode === mode}
                onClick={() => {
                  t.setMode(mode)
                  t.setError('')
                }}
              >
                {mode === 'lucky' ? <Dices /> : <Gem />}
                {titles[mode]}
              </button>
            ))}
          </div>
        )}
        <h1 className="headline">{t.joining ? 'Join a room' : 'Play with friends'}</h1>
        <div className="meta">
          <UsersRound />
          {MIN}–{MAX} players <i />
          <Trophy />
          {t.joining ? 'Join by code' : t.mode === 'lucky' ? 'First to ' + GOAL : 'Empty your hand'}
        </div>
        <label>
          Nickname{!signed && <small className="float-right">Playing as guest</small>}
          <span className="field">
            <UserRound />
            <input
              required
              autoComplete="nickname"
              placeholder="Enter your nickname"
              maxLength={18}
              value={t.name}
              onChange={(e) => {
                t.setName(e.target.value)
                t.setError('')
              }}
            />
          </span>
        </label>
        {t.joining && (
          <label>
            Room code
            <span className="field">
              <Hash />
              <input
                required
                autoCapitalize="characters"
                autoComplete="off"
                placeholder="6-character code"
                value={t.code}
                maxLength={6}
                onChange={(e) => {
                  t.setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                  t.setError('')
                }}
              />
            </span>
          </label>
        )}
        {t.error && (
          <p className="error" role="alert">
            {t.error}
          </p>
        )}
        <button className="btn primary" disabled={t.pending}>
          {t.pending ? <LoaderCircle className="animate-spin" /> : t.joining ? <LogIn /> : <Plus />}
          {t.joining ? 'Join room' : 'Create room'}
        </button>
        {t.joining ? (
          <button
            type="button"
            className="text-btn"
            disabled={t.pending}
            onClick={() => {
              t.setJoining(false)
              t.setError('')
              window.history.replaceState(null, '', '/')
            }}
          >
            <ArrowLeft />
            Back to home
          </button>
        ) : (
          <>
            <div className="divider">or</div>
            <button
              className="btn purple"
              disabled={t.pending}
              type="button"
              onClick={() => {
                t.setJoining(true)
                t.setError('')
              }}
            >
              <LogIn />
              Join room
            </button>
          </>
        )}
      </form>
    </main>
  )
}
function Lobby({ t, room: r }: { t: Table; room: RoomView }) {
  const [copied, setCopied] = useState('')
  const ready = r.players.length >= MIN && r.players.every((p) => p.online)
  async function copy(type: string) {
    const value =
      type === 'link'
        ? location.origin + '/?room=' + r.code + (r.mode === 'prism' ? '&game=prism' : '')
        : r.code
    try {
      await navigator.clipboard.writeText(value)
      setCopied(type)
      setTimeout(() => setCopied(''), 2000)
    } catch {
      window.prompt('Copy your invite', value)
    }
  }
  return (
    <section className="panel lobby stack">
      <h1 className="headline">Game lobby</h1>
      <p className="hint">{titles[r.mode]}</p>
      <div className="invite">
        <span className="sub">Room code</span>
        <button onClick={() => copy('code')} aria-label="Copy room code">
          {r.code}
          {copied === 'code' ? <Check /> : <Copy />}
        </button>
        <button className="text-btn" onClick={() => copy('link')}>
          {copied === 'link' ? 'Link copied!' : 'Copy invite link'}
        </button>
      </div>
      <div className="flex justify-between">
        <b>Players</b>
        <b>
          {r.players.length} / {MAX}
        </b>
      </div>
      {r.players.map((p, i) => (
        <div key={p.id} className="person">
          <Avatar i={i} name={p.name} />
          <b>
            {p.name}
            {p.id === t.id ? ' (you)' : ''}
          </b>
          {p.id === r.host && <Crown className="gold" />}
          <small className="ml-auto">{p.online ? 'Ready' : 'Away'}</small>
        </div>
      ))}
      {!ready && (
        <p className="hint">
          {r.players.length < MIN
            ? 'Waiting for ' + (MIN - r.players.length) + ' more to play…'
            : 'Waiting for players to reconnect…'}
        </p>
      )}
      {t.host && r.mode === 'prism' && r.players.length === 1 && (
        <button
          className="btn purple"
          disabled={t.waiting || t.pending}
          onClick={() => t.send({ type: 'practice' })}
        >
          <Bot />
          Practice with Nova
        </button>
      )}
      {t.host ? (
        <button
          className="btn primary"
          disabled={!ready || t.pending || t.waiting}
          onClick={() => t.send({ type: 'start' })}
        >
          <Play />
          Start game
        </button>
      ) : (
        <p className="hint">The host will start the game.</p>
      )}
    </section>
  )
}
function Results({ t, r }: { t: Table; r: RoomView }) {
  const g = r.game!
  const winner = g.winner
  useEffect(() => {
    if (winner !== null && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      void import('canvas-confetti').then(({ default: burst }) =>
        burst({
          particleCount: 180,
          spread: 100,
          origin: { y: 0.6 },
          colors: ['#ffd336', '#ab66ff', '#ff5495', '#62ffe8'],
        }),
      )
  }, [winner])
  const order = g.hands.map((_, i) => i).sort((a, b) => g.hands[b].total - g.hands[a].total)
  return (
    <section className="panel lobby stack">
      {winner !== null ? (
        <>
          <Trophy className="mx-auto gold" size={60} />
          <h1>{winner === t.seat ? 'You win!' : r.players[winner].name + ' wins!'}</h1>
          <p className="hint">Final scores after {g.round} rounds</p>
        </>
      ) : (
        <>
          <h1>Round {g.round} results</h1>
          <p className="hint">
            {g.hands[order[0]].total >= GOAL
              ? 'Tied for first! Play another round.'
              : g.hands.some((h) => h.status === 'seven')
                ? 'Seven unique numbers! +15 bonus.'
                : 'Race to ' + GOAL + ' points'}
          </p>
        </>
      )}
      {order.map((i, pos) => (
        <div key={i} className="person">
          <span>{pos + 1}</span>
          <Avatar i={i} name={r.players[i].name} />
          <div className="min-w-0">
            <b>
              {r.players[i].name}
              {i === t.seat ? ' (you)' : ''}
            </b>
            <small className="block capitalize">{g.hands[i].status}</small>
          </div>
          <span className="ml-auto text-emerald-300">+{g.scores[i]}</span>
          <strong className="gold w-10 text-right">{g.hands[i].total}</strong>
        </div>
      ))}
      {t.host ? (
        <button
          className="btn primary"
          disabled={t.pending || t.waiting}
          onClick={() => t.send({ type: winner === null ? 'next' : 'rematch' })}
        >
          {winner === null ? 'Next round' : 'Play again'}
          <ChevronRight />
        </button>
      ) : (
        <p className="hint">Waiting for the host…</p>
      )}
    </section>
  )
}
function Recent({ room }: { room: RoomView }) {
  const history = room.game!.history
  const latest = history.at(-1)
  if (!latest) return null
  return (
    <details className="recent">
      <summary aria-live="polite" title="Recent plays">
        <History size={17} />
        {room.players[latest.seat].name} {latest.text}
      </summary>
      <ol>
        {history
          .slice()
          .reverse()
          .map(({ seat, text }, i) => (
            <li key={i}>
              <b>{room.players[seat].name}</b> {text}
            </li>
          ))}
      </ol>
    </details>
  )
}
function Game({ t, r }: { t: Table; r: RoomView }) {
  const g = r.game!
  const me = g.hands[t.seat]
  if (!me) return null
  if (g.phase === 'winner' || g.phase === 'summary') return <Results t={t} r={r} />
  const acting = r.players[g.actor].name

  const locked = t.pending || t.waiting || !t.seconds
  function hand(i: number) {
    const h = g.hands[i],
      p = r.players[i]
    return (
      <div
        key={i}
        className={'hand ' + (i === g.actor ? 'current ' : '') + (i === t.seat ? 'self' : '')}
      >
        <div className="person">
          <Avatar i={i} name={p.name} />
          <div className="min-w-0">
            <b>{i === t.seat ? 'You' : p.name}</b>
            <small className="block capitalize">
              {!p.online ? 'Away · ' : ''}
              {i === g.dealer ? 'Dealer · ' : ''}
              {h.status === 'active' ? h.cards.filter(isNumber).length + '/7' : h.status}
            </small>
          </div>
          <div className="ml-auto text-right shrink-0">
            <strong>{h.total} pts</strong>
            <small className="block gold">+{g.scores[i]} round</small>
          </div>
        </div>
        <div className="cards" data-many={h.cards.length > 5}>
          {h.cards.length ? (
            h.cards.map((c, j) => (
              <PlayingCard
                card={c}
                index={Math.max(0, j - h.cards.length + 3)}
                key={g.round + '-' + c}
              />
            ))
          ) : (
            <small>No cards yet</small>
          )}
        </div>
      </div>
    )
  }
  return (
    <section className="board stack">
      <div className="flex justify-between items-center flex-wrap gap-2">
        <h2>Round {g.round}</h2>
        <span className="meta">
          <Layers />
          {g.remaining} left
          <i />
          <Trophy />
          First to {GOAL}
        </span>
      </div>
      <div className="opponents">{r.players.map((_, i) => i !== t.seat && hand(i))}</div>
      <Recent key={g.round} room={r} />
      {hand(t.seat)}
      <div className="panel controls stack">
        <div className="flex items-center justify-between gap-2">
          <h2>
            {g.action
              ? t.myTurn
                ? actionNames[g.action] + ' · Pick a player'
                : acting + ' is choosing · ' + actionNames[g.action]
              : t.myTurn
                ? 'Your turn'
                : acting + '’s turn'}
          </h2>
          <span className={'clock ' + (t.seconds <= 5 ? 'urgent' : '')}>
            <Clock3 size={18} />
            {t.seconds}s
          </span>
        </div>
        {t.myTurn &&
          (g.action ? (
            <div className="targets">
              {g.targets.map((i) => (
                <button
                  className="btn purple"
                  key={i}
                  disabled={locked}
                  onClick={() => t.send({ type: 'target', seat: i })}
                >
                  {i === t.seat ? 'You' : r.players[i].name}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex gap-3">
              <button
                className="btn purple"
                disabled={locked}
                onClick={() => t.send({ type: 'stay' })}
              >
                Stay +{g.scores[t.seat]}
              </button>
              <button
                className="btn primary"
                disabled={locked}
                onClick={() => t.send({ type: 'hit' })}
              >
                Hit
              </button>
            </div>
          ))}
      </div>
    </section>
  )
}
function Leaders({ prism }: { prism: boolean }) {
  const [rows, setRows] = useState<Leader[]>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    fetch(server + '/leaderboard' + (prism ? '?game=prism' : ''), { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw Error()
        return r.json()
      })
      .then(setRows)
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true)
      })
    return () => controller.abort()
  }, [prism])
  if (failed) return <p>Scores are temporarily unavailable. Try again shortly.</p>
  if (!rows) return <p>Loading scores…</p>
  if (!rows.length) return <p>Finish a match to earn the first spot!</p>
  return (
    <>
      <p className="hint">{prism ? 'Prism Rush' : 'Lucky Streak'} · All-time results by nickname</p>
      <table>
        <thead>
          <tr>
            <th>Player</th>
            <th>Wins</th>
            <th>Games</th>
            <th>Best</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={row.name}>
              <td>
                {i + 1}. {row.name}
              </td>
              <td className="gold">{row.wins}</td>
              <td>{row.games}</td>
              <td>{row.best}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
function Guide() {
  return (
    <div className="guide stack">
      <h3>Race to 200</h3>
      <p>
        Play with {MIN}–{MAX} players. Everyone starts with one draw. Actions take effect as they
        appear. On your turn, hit for another card or stay to lock in your points. After 30 seconds
        you automatically stay or pick a valid target.
      </p>
      <h3>Risk a draw</h3>
      <p>
        A repeated number wipes out your round. Collect seven different numbers to earn 15 extra
        points and end the round for everyone. Otherwise the round ends when everyone is out.
      </p>
      <p>
        Higher numbers are riskier. The 94-card deck has a single zero, one 1, two 2s and so on up
        to twelve 12s.
      </p>
      <h3>Special cards</h3>
      <div className="flex gap-2">
        <PlayingCard card="x2" index={0} />
        <PlayingCard card="+6" index={1} />
        <PlayingCard card="freeze" index={2} />
        <PlayingCard card="flip-three" index={3} />
        <PlayingCard card="second-chance" index={4} />
      </div>
      <p>
        Double your number sum with ×2. Then add any +2, +4, +6, +8 and +10 cards, followed by the
        seven-card bonus. Only numbers count toward seven or a bust.
      </p>
      <p>
        <Snowflake /> <b>Freeze</b> makes one active player bank their points and sit out the rest
        of the round.
      </p>
      <p>
        <Layers /> <b>Flip Three</b> makes one active player draw three times. Stop on a bust or
        seven. Resolve any Freeze or Flip Three cards afterward if still in play. You can target
        yourself with either action.
      </p>
      <p>
        <ShieldPlus /> <b>Second Chance</b> cancels one duplicate. Pass a spare shield to an active
        player without one or discard it if nobody qualifies. Shields expire each round.
      </p>
      <h3>Voice chat</h3>
      <p>
        Tap Join voice to listen. Tap Mic off and allow microphone access to talk. Only players in
        this room who join voice hear you. Mic on means your microphone is live. Mute or leave voice
        at any time.
      </p>
      <h3>Winning</h3>
      <p>
        After someone reaches 200, the highest total at round end wins. A tie means another round.
      </p>
    </div>
  )
}
function Overlay({
  title,
  close,
  leave,
  t,
  account,
}: {
  title: Modal
  close: () => void
  leave: () => void
  t: Table
  account: ReturnType<typeof useCommunity>
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
    >
      <div className="panel stack">
        <div className="flex justify-between items-center">
          <h1>{title}</h1>
          <button className="circle" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {title === 'Account' ? (
          <Account account={account} close={close} />
        ) : title === 'Rate game' || title === 'Report issue' ? (
          <Feedback
            report={title === 'Report issue'}
            mode={t.mode}
            name={t.room?.players[t.seat]?.name ?? account.lastName}
            close={close}
          />
        ) : title === 'Privacy' ? (
          <>
            <p>
              We count game page visits with a random browser ID kept on this device. The admin can
              see the time, game, device type, browser, operating system and any account name or
              room nickname. Visits expire after 90 days.
            </p>
            <p>
              Sign-in is optional. We store account emails and display names, and use a cookie to
              keep you signed in. Feedback and reports include your device details and any player
              name. Completed multiplayer results are public by nickname.
            </p>
          </>
        ) : title === 'How to play' ? (
          t.mode === 'prism' ? (
            <PrismGuide />
          ) : (
            <Guide />
          )
        ) : title === 'Leaderboard' ? (
          <Leaders prism={t.mode === 'prism'} />
        ) : title === 'Credits' ? (
          <>
            <h3>Lucky Streak</h3>
            <p>
              Original card illustrations and game design inspired by the push-your-luck tradition.
            </p>
            <h3>Prism Rush</h3>
            <p>Original two-pile card game with a synthesized score and action sounds.</p>
            <h3>Game audio</h3>
            <p>“Pocket Bluff” and sound effects from the Card Table Audio pack.</p>
            <h3>Music reference</h3>
            <p>
              "Sneaky Snitch" Kevin MacLeod (incompetech.com)
              <br />
              Licensed under Creative Commons: By Attribution 4.0
              <br />
              <a
                href="http://creativecommons.org/licenses/by/4.0/"
                target="_blank"
                rel="noreferrer"
              >
                http://creativecommons.org/licenses/by/4.0/
              </a>
            </p>
          </>
        ) : (
          <>
            <p>You’ll give up your seat. Other players can keep playing.</p>
            <button
              className="btn primary"
              onClick={() => {
                leave()
                close()
              }}
            >
              Leave room
            </button>
            <button className="text-btn" onClick={close}>
              Cancel
            </button>
          </>
        )}
      </div>
    </dialog>
  )
}

export default function Page() {
  const audio = useAudio()
  const t = useRoom(audio.play)
  const account = useCommunity(t.mode, t.room?.players[t.seat]?.name, t.setName)
  useEffect(() => audio.soundtrack(t.mode), [audio.soundtrack, t.mode])
  const [modal, setModal] = useState<Modal | null>(null)
  return (
    <div className="shell">
      <header>
        <Mark />
        <nav>
          <button aria-label="How to play" onClick={() => setModal('How to play')}>
            <BookOpen />
            <span>How to play</span>
          </button>
          <button aria-label="Leaderboard" onClick={() => setModal('Leaderboard')}>
            <Trophy />
            <span>Leaderboard</span>
          </button>
          <div className="sound">
            <button
              className={'circle ' + (audio.music ? '' : 'muted')}
              aria-pressed={audio.music}
              aria-label="Music"
              title={audio.music ? 'Mute music' : 'Enable music'}
              onClick={() => audio.toggle('music')}
            >
              <Music2 />
            </button>
            <button
              className="circle"
              aria-pressed={audio.effects}
              aria-label="Sound effects"
              title={audio.effects ? 'Mute effects' : 'Enable effects'}
              onClick={() => audio.toggle('effects')}
            >
              {audio.effects ? <Volume2 /> : <VolumeX />}
            </button>
          </div>
          <button
            aria-label={account.user ? 'Account' : 'Sign in'}
            title={account.user?.name ?? 'Sign in'}
            className="account-btn"
            onClick={() => setModal('Account')}
          >
            <UserRound />
            <span>{account.user?.name ?? 'Sign in'}</span>
          </button>
        </nav>
      </header>
      {t.waiting && (
        <div className="wake" role="status">
          <LoaderCircle size={17} className="animate-spin" />
          {t.room ? 'Reconnecting to your room…' : 'Server is waking up…'}
        </div>
      )}
      {t.room ? (
        <main className="room">
          {t.error && (
            <p className="error" role="alert">
              {t.error}
            </p>
          )}
          {t.socket && !t.waiting && (
            <div className="room-tools" key={t.id}>
              <VoiceChat socket={t.socket} players={t.room.players} />
              <Reactions socket={t.socket} players={t.room.players} self={t.id} />
            </div>
          )}
          {t.room.prism ? (
            <PrismTable t={t} />
          ) : t.room.game ? (
            <Game t={t} r={t.room} />
          ) : (
            <Lobby t={t} room={t.room} />
          )}
          <button className="text-btn" onClick={() => setModal('Leave room?')}>
            <LogOut /> Leave room
          </button>
        </main>
      ) : (
        <Home table={t} signed={!!account.user} />
      )}
      <footer>
        <button onClick={() => setModal('Rate game')}>
          <Star />
          Rate game
        </button>
        <button onClick={() => setModal('Report issue')}>
          <Flag />
          Report issue
        </button>
        <button onClick={() => setModal('Credits')}>Credits</button>
        <button onClick={() => setModal('Privacy')}>Privacy</button>
        {!t.room && <a href="/admin">Admin</a>}
      </footer>
      {modal && (
        <Overlay
          title={modal}
          t={t}
          account={account}
          close={() => setModal(null)}
          leave={t.leave}
        />
      )}
    </div>
  )
}
