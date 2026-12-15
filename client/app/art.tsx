import { cardArt } from './prismArt'
import { motion } from 'framer-motion'
import { Layers3, ShieldPlus, Snowflake } from 'lucide-react'
import { Card, actionNames } from '../../shared/game'

export function Mark() {
  return (
    <span className="mark" aria-label="Lucky Streak">
      <svg width="48" height="46" viewBox="0 0 52 48" aria-hidden>
        <g transform="rotate(-17 19 24)">
          <rect
            x="5"
            y="7"
            width="26"
            height="35"
            rx="5"
            fill="#9762ff"
            stroke="#c5a7ff"
            strokeWidth="2"
          />
        </g>
        <g transform="rotate(12 31 23)">
          <rect
            x="15"
            y="3"
            width="30"
            height="40"
            rx="6"
            fill="#ffce39"
            stroke="#170f32"
            strokeWidth="3"
          />
          <path d="M21 11H39V16L30 36H22L31 18H21Z" fill="#281848" />
        </g>
      </svg>
      Lucky<span>Streak</span>
    </span>
  )
}

const colors = [
  '#8382b6',
  '#4699ff',
  '#a35bf6',
  '#10c7b9',
  '#f58339',
  '#f43c81',
  '#4767ee',
  '#ffbe16',
  '#52bd4a',
  '#fa5161',
  '#4fc1f7',
  '#b94bc7',
  '#fc834f',
]
function Star({
  x,
  y,
  size,
  color = '#ffe173',
  angle = 0,
}: {
  x: number
  y: number
  size: number
  color?: string
  angle?: number
}) {
  return (
    <path
      transform={`translate(${x} ${y}) rotate(${angle}) scale(${size / 40})`}
      fill={color}
      d="M0-23Q3-3 17 0Q3 3 0 23Q-3 3-17 0Q-3-3 0-23Z"
    />
  )
}
function HeroCard({
  n,
  shade,
  stroke,
  transform,
}: {
  n: number
  shade: string
  stroke: string
  transform: string
}) {
  const id = 'suit' + n
  return (
    <g transform={transform}>
      <defs>
        <linearGradient id={id} x2=".25" y2="1">
          <stop stopColor={colors[n]} />
          <stop offset="1" stopColor={shade} />
        </linearGradient>
        <clipPath id={id + 'cut'}>
          <rect x="-83" y="-118" width="166" height="236" rx="16" />
        </clipPath>
      </defs>
      <rect
        x="-88"
        y="-119"
        width="176"
        height="249"
        rx="22"
        fill={stroke}
        stroke="#160c37"
        strokeWidth="6"
      />
      <rect
        x="-88"
        y="-123"
        width="176"
        height="246"
        rx="21"
        fill={`url(#${id})`}
        stroke="#fff8e4"
        strokeWidth="8"
      />
      <g clipPath={`url(#${id}cut)`}>
        {Array.from({ length: 19 }, (_, i) => (
          <path
            key={i}
            d="M0 0L-13 -160H13Z"
            transform={`rotate(${(i * 360) / 19})`}
            fill="#fff"
            opacity=".12"
          />
        ))}
        <rect x="-84" y="-118" width="168" height="236" fill="url(#dots)" opacity=".19" />
        <path d="M-98 37L26-136H79L-87 95Z" fill="#fff" opacity=".09" />
        <rect
          x="-76"
          y="-111"
          width="152"
          height="222"
          rx="11"
          stroke="white"
          strokeOpacity=".52"
          fill="none"
          strokeWidth="2"
        />
        <path
          d="M-78-84V-98Q-78-113-63-113H9"
          fill="none"
          stroke="#fff"
          strokeWidth="3"
          strokeLinecap="round"
        />
        {[0, 180].map((r) => (
          <g key={r} transform={`rotate(${r})`}>
            <text x="-57" y="-72" fontSize="34" fill={stroke}>
              {n}
            </text>
            <text x="-57" y="-74" fontSize="34" fill="#fffbea">
              {n}
            </text>
            <Star x={-57} y={-57} size={17} color="#fffbea" />
            <Star x={51} y={-62} size={25} color="#fffbea" />
            <Star x={63} y={-76} size={10} color="#fffbea" />
          </g>
        ))}
        <g transform="skewX(-6)" strokeLinejoin="round">
          <text y="60" fontSize="166" fill={stroke} stroke={stroke} strokeWidth="9">
            {n}
          </text>
          <text y="52" fontSize="166" fill="#fff5c6" stroke={stroke} strokeWidth="9">
            {n}
          </text>
          <text y="51" fontSize="166" fill="url(#cream)">
            {n}
          </text>
        </g>
      </g>
    </g>
  )
}

export function Poster({ prism = false }: { prism?: boolean }) {
  return (
    <svg
      className="poster"
      key={String(prism)}
      viewBox="0 0 560 530"
      role="img"
      aria-label={prism ? 'Prism Rush' : 'Lucky Streak'}
      textAnchor="middle"
    >
      <defs>
        <pattern width="7" height="7" patternUnits="userSpaceOnUse" id="dots">
          <circle cx="2" cy="2" r="1" fill="#fff" />
        </pattern>
        <linearGradient id="cream" x2="0" y2="1">
          <stop stopColor="#ffffff" />
          <stop offset=".5" stopColor="#fffef9" />
          <stop offset="1" stopColor="#fff0c5" />
        </linearGradient>
        <linearGradient id="ice" x2="0" y2="1">
          <stop stopColor="#a2fff5" />
          <stop offset=".54" stopColor="#35f4ec" />
          <stop offset="1" stopColor="#02b5fb" />
        </linearGradient>
        <linearGradient id="gold" x2="0" y2="1">
          <stop stopColor="#fff67d" />
          <stop offset=".58" stopColor="#ffce27" />
          <stop offset="1" stopColor="#ff9912" />
        </linearGradient>
      </defs>
      <g fill="none" strokeLinecap="round" strokeWidth="7">
        <path d="M85 125l-27-17m41 0L82 74m31 24-2-19" stroke="#ab71fc" />
        <path d="M476 113l28-18m-42 0 14-33m12 66 19-3" stroke="#b373ff" />
      </g>
      {prism ? (
        <>
          <g className="hero-deck">
            <image
              href={cardArt('Sky', 1)}
              x="-90"
              y="-130"
              width="180"
              height="260"
              transform="translate(159 206) rotate(-23)"
            />
            <image
              href={cardArt('Mint', 8)}
              x="-90"
              y="-130"
              width="180"
              height="260"
              transform="translate(401 206) rotate(23)"
            />
            <image
              href={cardArt('Coral', 'Prism')}
              x="-90"
              y="-130"
              width="180"
              height="260"
              transform="translate(280 152) rotate(-3)"
            />
          </g>
        </>
      ) : (
        <>
          <HeroCard
            n={3}
            shade="#008eae"
            stroke="#006577"
            transform="translate(159 206) rotate(-23)"
          />
          <HeroCard
            n={5}
            shade="#dc165a"
            stroke="#a10e48"
            transform="translate(401 206) rotate(23)"
          />
          <HeroCard
            n={7}
            shade="#ff8409"
            stroke="#da5900"
            transform="translate(280 152) rotate(-3)"
          />
        </>
      )}
      <g transform="rotate(-6 280 329) skewX(-9)" strokeLinejoin="round">
        {(prism ? ['PRISM', 'RUSH'] : ['LUCKY', 'STREAK']).map((word, i) => {
          const y = i ? 445 : 338
          const size = i ? (prism ? 157 : 139) : 142
          const x = i ? 346 : 330
          return (
            <g key={word} fontSize={size} letterSpacing="-3">
              <text x={x} y={y + 14} stroke="#190935" strokeWidth="25" fill="#190935">
                {word}
              </text>
              <text x={x} y={y + 6} stroke="#220c45" strokeWidth="24" fill="#220c45">
                {word}
              </text>
              <text
                x={x}
                y={y + 9}
                stroke={i ? (prism ? '#007d9e' : '#bd4204') : '#8151c4'}
                strokeWidth="4"
                fill={i ? (prism ? '#007d9e' : '#bd4204') : '#8151c4'}
              >
                {word}
              </text>
              <text
                x={x}
                y={y}
                stroke={i && !prism ? '#fff088' : 'white'}
                strokeWidth="2"
                fill={i ? (prism ? 'url(#ice)' : 'url(#gold)') : 'url(#cream)'}
              >
                {word}
              </text>
            </g>
          )
        })}
      </g>
      <path
        d="M91 504Q206 446 440 447L394 467L421 475Q281 459 91 504Z"
        fill="#180a39"
        stroke="#180a39"
        strokeLinejoin="round"
        strokeWidth="10"
      />
      <path d="M90 502Q206 444 440 445L394 463L421 471Q281 455 90 502Z" fill="url(#gold)" />
      <Star x={160} y={54} size={49} angle={9} />
      <Star x={127} y={37} size={17} color="white" />
      <Star x={408} y={75} size={27} color="white" angle={-8} />
      <Star x={39} y={224} size={36} color="#fff" />
      <Star x={71} y={301} size={60} angle={-10} />
      <Star x={48} y={320} size={18} color="white" />
      <Star x={496} y={261} size={63} angle={9} />
      <Star x={528} y={237} size={26} color="white" />
      <Star x={464} y={459} size={32} color="#ffbf1a" />
      <Star x={417} y={320} size={32} color="#fff" />
      <Star x={187} y={236} size={39} color="white" />
    </svg>
  )
}
export function PlayingCard({ card, index }: { card: Card; index: number }) {
  const action = typeof card === 'string' && card in actionNames
  const Icon = card === 'freeze' ? Snowflake : card === 'second-chance' ? ShieldPlus : Layers3
  const label = action ? actionNames[card as keyof typeof actionNames] : card === 'x2' ? '×2' : card
  const color =
    typeof card === 'number'
      ? colors[card]
      : card === 'freeze'
        ? '#149dec'
        : card === 'second-chance'
          ? '#1bc88e'
          : card === 'flip-three'
            ? '#d54df1'
            : '#fc9023'
  return (
    <motion.span
      className="card"
      title={String(label)}
      aria-label={String(label)}
      style={{ backgroundColor: color }}
      initial={{ rotateY: 100, y: -10, opacity: 0 }}
      animate={{ rotateY: 0, y: 0, opacity: 1 }}
      transition={{ duration: 0.32, delay: index * 0.105 }}
    >
      <span className="corner">{action ? '✦' : label}</span>
      {action ? <Icon strokeWidth={2.6} /> : label}
      <span className="corner bottom">{action ? '✦' : label}</span>
    </motion.span>
  )
}
