import { useState, useEffect } from 'react'
import { Clock3, Gem, RotateCcw, RotateCw, Trophy, Sparkles } from 'lucide-react'
import { bridges, fits, hues, Hue, PrismCard } from '../../shared/prism'
import { cardArt } from './prismArt'
import type { useRoom } from './useRoom'

const symbols = { Coral: '♥', Sky: '●', Mint: '▲', Gold: '◆' }

type FaceCard = Pick<PrismCard, 'hue' | 'rank'>
const label = (card: FaceCard) => [card.hue, card.rank].filter(Boolean).join(' ')
function Face({ card, hue }: { card: FaceCard; hue?: Hue }) {
  const color = hue ?? card.hue
  return (
    <img
      className="facet"
      src={cardArt(color, card.rank)}
      width={200}
      height={288}
      draggable={false}
      alt={label({ ...card, hue: color })}
    />
  )
}
function CardLibrary() {
  return (
    <details className="prism-library">
      <summary>Explore the deck</summary>
      {hues.map((hue) => (
        <section key={hue}>
          <h3>
            {symbols[hue]} {hue}
          </h3>
          <div>
            {([1, 2, 3, 4, 5, 6, 7, 8, 'Spin'] as const).map((rank) => (
              <Face key={rank} card={{ hue, rank }} />
            ))}
          </div>
        </section>
      ))}
      <section>
        <h3>Prism</h3>
        <div>
          <Face card={{ hue: null, rank: 'Prism' }} />
          {hues.map((hue) => (
            <Face key={hue} card={{ hue: null, rank: 'Prism' }} hue={hue} />
          ))}
        </div>
        <p>Choose a color when you play a Prism. Its background changes to show the next match.</p>
      </section>
    </details>
  )
}

export function PrismGuide() {
  return (
    <div className="guide stack">
      <h3>Empty your hand first</h3>
      <p>
        Start with six cards. Select a card, then tap either pile that matches its color or number.
        Each color has its own symbol. If nothing fits, draw a card and pass the turn.
      </p>
      <div className="flex justify-center gap-3">
        <Face card={{ hue: 'Sky', rank: 3 }} />
        <Face card={{ hue: 'Mint', rank: 'Spin' }} />
        <Face card={{ hue: null, rank: 'Prism' }} />
      </div>
      <CardLibrary />
      <h3>Match both piles</h3>
      <p>
        A colored card that fits both piles earns one extra turn. Look for the sparkle. You can’t
        chain bonus turns.
      </p>
      <h3>Change the table</h3>
      <p>
        <RotateCcw /> Spin matches its color or another Spin and reverses the direction of play.
        With two players, turns still alternate.
      </p>
      <p>
        <Gem /> Play a Prism anywhere, then choose that pile’s next color. A Prism never earns a
        bonus.
      </p>
      <h3>Time and scoring</h3>
      <p>
        After 30 seconds, the table plays a valid card for you or draws. The winner earns one point
        for each card left in everyone else’s hands. Practice with Nova in an empty lobby. Practice
        games don’t count toward rankings.
      </p>
    </div>
  )
}
export function PrismTable({ t }: { t: ReturnType<typeof useRoom> }) {
  const room = t.room!,
    g = room.prism!
  const [choice, choose] = useState<{ id: number; pile?: 0 | 1 }>()
  const selected = g.hand.find((c) => c.id === choice?.id)
  const locked = !t.myTurn || t.pending || t.waiting || !t.seconds
  const canPlay = g.hand.some((c) => g.piles.some((p) => fits(c, p)))
  useEffect(() => {
    choose(undefined)
  }, [room.revision])
  useEffect(() => {
    if (g.winner === t.seat && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      void import('canvas-confetti').then(({ default: burst }) =>
        burst({ particleCount: 150, spread: 100 }),
      )
  }, [g.winner, t.seat])
  if (g.winner !== null)
    return (
      <section className="panel lobby stack">
        <Trophy className="mx-auto gold" size={56} />
        <h1>{g.winner === t.seat ? 'You win!' : room.players[g.winner].name + ' wins!'}</h1>
        <p className="hint">
          Prism Rush · {g.turns} turns ·{' '}
          {room.players.some((p) => p.bot)
            ? 'Practice'
            : g.counts.reduce((n, x) => n + x, 0) + ' points'}
        </p>
        {room.players.map((p, i) => (
          <div key={p.id} className="person">
            <b>{p.name}</b>
            <span className="ml-auto">{g.counts[i]} left</span>
          </div>
        ))}
        {t.host ? (
          <button
            className="btn primary"
            disabled={t.pending || t.waiting}
            onClick={() => t.send({ type: 'rematch' })}
          >
            Play again
          </button>
        ) : (
          <p className="hint">Waiting for the host…</p>
        )}
      </section>
    )
  return (
    <section className="board stack prism">
      <div className="flex items-center justify-between">
        <h2>Prism Rush</h2>
        <span className="meta">
          {g.direction === 1 ? <RotateCw /> : <RotateCcw />}
          {g.direction === 1 ? 'Clockwise' : 'Counterclockwise'}
        </span>
      </div>
      <div className="rivals">
        {room.players.map(
          (p, i) =>
            i !== t.seat && (
              <div className={'person hand ' + (i === g.actor ? 'current' : '')} key={p.id}>
                <b>
                  {p.name}
                  {!p.online ? ' · Away' : ''}
                </b>
                <span className="ml-auto flex items-center gap-1">
                  <span className="hidden-hand" aria-hidden>
                    {Array.from({ length: Math.min(3, g.counts[i]) }, (_, index) => (
                      <img src="/prism/back.svg" alt="" width="20" height="29" key={index} />
                    ))}
                  </span>
                  <span aria-label={g.counts[i] + ' cards'}>{g.counts[i]}</span>
                </span>
              </div>
            ),
        )}
      </div>
      <p className="hint" aria-live="polite">
        {g.by !== -1 && room.players[g.by].name + ' '}
        {g.last}
      </p>
      <div className="piles">
        {([0, 1] as const).map((i) => {
          const pile = g.piles[i]
          const ok = selected && fits(selected, pile)
          return (
            <button
              key={i}
              disabled={locked || !ok}
              className={ok ? 'valid' : ''}
              aria-label={'Pile ' + (i + 1) + ' · ' + pile.hue + ' ' + pile.card.rank}
              onClick={() => {
                if (!selected) return
                if (!selected.hue) choose({ id: selected.id, pile: i })
                else t.send({ type: 'place', id: selected.id, pile: i })
              }}
            >
              <Face key={pile.card.id} card={pile.card} hue={pile.hue} />
              <span>{ok ? 'Play here' : symbols[pile.hue] + ' ' + pile.hue}</span>
            </button>
          )
        })}
      </div>
      <div className={'panel stack rack ' + (t.myTurn ? 'current' : '')}>
        <div className="flex justify-between gap-2 items-center">
          <h2>
            {!t.myTurn
              ? room.players[g.actor].name + '’s turn'
              : choice?.pile !== undefined
                ? 'Choose a color'
                : selected
                  ? 'Pick a pile'
                  : g.bonus
                    ? 'Bonus turn!'
                    : canPlay
                      ? 'Your turn'
                      : 'No match'}
          </h2>
          <span className={'clock ' + (t.seconds <= 5 ? 'urgent' : '')}>
            <Clock3 size={17} />
            {t.seconds}s
          </span>
        </div>
        {t.myTurn && choice?.pile !== undefined ? (
          <div className="flex gap-2 flex-wrap justify-center">
            {hues.map((hue) => (
              <button
                className={'shade ' + hue}
                disabled={locked}
                key={hue}
                onClick={() => t.send({ type: 'place', id: choice.id, pile: choice.pile!, hue })}
              >
                {symbols[hue]} {hue}
              </button>
            ))}
          </div>
        ) : t.myTurn && !canPlay ? (
          <button
            className="btn primary"
            disabled={locked}
            onClick={() => t.send({ type: 'draw' })}
          >
            <img alt="" width="22" height="32" src="/prism/back.svg" />
            Draw and pass
          </button>
        ) : (
          <p className="hint">
            {!t.myTurn
              ? 'Your hand · ' + g.hand.length + ' cards'
              : selected
                ? 'Tap the highlighted pile to play.'
                : 'Select a matching card.'}{' '}
            {!g.bonus && g.hand.some((c) => bridges(c, g.piles)) ? '✦ earns a bonus turn.' : ''}
          </p>
        )}
        <div className="fan">
          {g.hand.map((c) => (
            <button
              key={c.id}
              aria-label={label(c)}
              title={label(c)}
              aria-pressed={selected === c}
              disabled={locked || !g.piles.some((p) => fits(c, p))}
              onClick={() => choose(selected === c ? undefined : { id: c.id })}
            >
              <Face card={c} />
              {!g.bonus && bridges(c, g.piles) && <Sparkles size={20} />}
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
