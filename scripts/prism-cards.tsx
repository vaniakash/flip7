// Run from the repo root with node --import tsx scripts/prism-cards.tsx.
// The deck uses only paths and fills so every SVG is also a standalone print asset.
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { mkdirSync, writeFileSync } from 'node:fs'
import { hues, type Hue, type PrismCard } from '../shared/prism'

type Ink = Hue | 'Night'
const palettes = {
  Coral: ['#dc0e42', '#ff3648', '#ff9562', '#90062e'],
  Sky: ['#0854e0', '#078dff', '#53e4ff', '#072e89'],
  Mint: ['#008553', '#04bc79', '#8cee8b', '#004e45'],
  Gold: ['#ff9809', '#ffcb10', '#ffe766', '#a64105'],
  Night: ['#181146', '#43259d', '#ad5bfe', '#1c0c51'],
}
const suits = {
  Coral: 'M0 10C-23-5-8-17 0-7C8-17 23-5 0 10Z',
  Sky: 'M-10 0a10 10 0 1 0 20 0a10 10 0 1 0-20 0',
  Mint: 'M0-11L12 9H-12Z',
  Gold: 'M0-12L11 0L0 12L-11 0Z',
  Night: 'M0-14Q2-2 12 0Q2 2 0 14Q-2 2-12 0Q-2-2 0-14',
}
// Hand-lettered ranks share a 100 by 128 unit cap box.
const digits: Record<number, string> = {
  1: 'M10 24L46 0H74V98H95V128H7V98H34V45L19 54Z',
  2: 'M1 30Q15-2 52-2Q97-2 97 36C97 64 67 78 45 97H98V128H3V102C15 77 60 56 60 39Q60 29 49 29Q36 29 30 45Z',
  3: 'M3 19Q23-2 54-2Q95-2 95 31Q95 54 74 61Q99 66 99 91Q99 130 49 130Q15 130 0 109L19 85Q31 99 48 99Q61 99 61 88Q61 76 40 76H27V49H43Q58 49 58 38Q58 29 46 29Q34 29 22 41Z',
  4: 'M43 0H86V72H101V102H86V128H51V102H-2V76ZM51 72V35L30 72Z',
  5: 'M9 0H94V31H39L38 49Q45 45 57 45Q98 45 98 85Q98 130 49 130Q15 130 0 111L17 86Q33 100 48 100Q62 100 62 87Q62 74 46 74Q34 74 26 81L4 71Z',
  6: 'M94 12L80 39Q69 30 56 30Q36 30 36 54Q45 46 62 46Q100 46 100 86Q100 130 51 130Q0 130 0 69Q0-2 57-2Q78-2 94 12ZM37 88Q37 103 51 103Q64 103 64 88Q64 73 51 73Q37 73 37 88Z',
  7: 'M2 0H99V27Q64 77 57 128H16Q21 81 57 33H2Z',
  8: 'M2 33Q2-2 50-2Q98-2 98 33Q98 53 80 61Q101 69 101 93Q101 130 50 130Q-1 130-1 93Q-1 69 20 61Q2 53 2 33ZM37 38Q37 51 50 51Q63 51 63 38Q63 25 50 25Q37 25 37 38ZM35 89Q35 103 50 103Q65 103 65 89Q65 76 50 76Q35 76 35 89Z',
}
function Glint({ x, y, r = 10 }: { x: number; y: number; r?: number }) {
  return <path transform={`translate(${x} ${y}) scale(${r / 14})`} d={suits.Night} fill="#fffef2" />
}
function SkyDetails({ ink }: { ink: Ink }) {
  return (
    <>
      {ink === 'Night' ? (
        <g fill="#a49bff">
          <path
            d="M-10 67L119 143L-10 112ZM53 0L113 153L88 0ZM207 8L95 155L203 65ZM208 113L98 146L200 166Z"
            opacity=".34"
          />
          <path
            fill="#ff66df"
            d="M0 168L100 139L0 206ZM200 74L100 144L200 94ZM152 0L100 144L179 0Z"
            opacity=".44"
          />
        </g>
      ) : (
        <>
          <g opacity=".15" fill="white">
            {Array.from({ length: 18 }, (_, i) => (
              <path key={i} d="M100 169L78-72H119Z" transform={`rotate(${i * 20} 100 169)`} />
            ))}
          </g>
          <g fill="#fff8cc">
            <circle cx="150" cy="56" r="32" opacity=".14" />
            <circle cx="150" cy="56" r="24" opacity=".18" />
            {ink === 'Sky' ? (
              <path d="M157 38A19 19 0 1 0 168 62A17 17 0 0 1 157 38" />
            ) : (
              <circle cx="150" cy="56" r="17" />
            )}
            <path d="M97 71Q105 65 121 66Q131 55 144 64Q156 60 163 68L185 71Z" opacity=".75" />
            <path d="M7 114L22 112Q29 100 39 106Q48 90 63 104Q80 102 85 114Z" opacity=".43" />
          </g>
        </>
      )}
      <Glint x={80} y={53} r={10} />
      <Glint x={94} y={40} r={5} />
      <Glint x={169} y={125} r={11} />
      <Glint x={178} y={111} r={5} />
      <Glint x={30} y={149} r={8} />
    </>
  )
}
function Coast() {
  return (
    <>
      <path fill="#ed2444" d="M0 213L40 191L71 204L130 211L172 188L200 195V290H0Z" />
      <path fill="#ff6970" d="M0 213H200V290H0Z" />
      <path
        fill="#ffcf92"
        d="M42 216H163L97 220L133 223L72 225L120 229L90 232L118 236L79 235L107 231L54 228L87 223L39 223L93 218Z"
      />
      <path
        fill="#c71345"
        d="M0 221L63 227L0 226ZM200 219L133 226L200 223ZM0 232L69 236L32 239L110 241L200 229V291H0Z"
      />
      <path fill="#870634" d="M0 238Q34 229 79 249Q118 266 147 244L200 221V290H0Z" />
      <g fill="#850735">
        <path d="M12 250Q50 215 39 178Q60 213 26 253Z" />
        <path d="M40 181Q4 183-3 206Q9 194 20 194L23 189L23 194Q33 187 40 185Q13 207 37 226Q32 212 39 203L38 198L41 201L44 185Q61 198 63 217Q78 194 49 181Q67 173 86 186Q76 163 47 175Q59 154 77 156Q50 144 41 172Q17 146 1 172Q19 162 40 181Z" />
        <path d="M194 227Q173 209 177 177Q163 215 186 232ZM177 177Q164 153 148 172Q164 166 171 178Q148 173 146 196Q159 181 173 182Q155 192 163 204Q166 192 178 182Q188 211 198 203Q186 195 182 182Q200 169 207 186Q203 161 181 176Q186 162 197 156Q182 152 177 177Z" />
      </g>
      <path fill="#fc3155" d="M0 270Q38 244 103 266Q50 257 0 285Z" />
    </>
  )
}
function Surf() {
  return (
    <>
      <path fill="#1386f4" d="M0 190Q45 179 82 207Q137 233 200 163V290H0Z" />
      <path
        fill="#a1f8ff"
        d="M0 169C59 138 86 190 61 206Q57 191 41 200C30 230 129 244 161 197Q170 177 200 181V300H0Z"
      />
      <path
        fill="#0064e9"
        d="M0 176Q46 155 61 188Q43 174 32 200C33 231 102 247 151 215L200 177V290H0Z"
      />
      <path
        fill="#30cfff"
        d="M0 195Q13 169 42 180Q11 185 22 220Q2 208 0 227ZM46 220Q70 241 112 234Q86 249 46 220Z"
      />
      <path
        fill="#c8ffff"
        d="M0 207Q33 199 40 225Q26 214 28 230C71 270 140 237 161 197Q177 168 210 172V290H0Z"
      />
      <path
        fill="#1146bf"
        d="M0 215Q19 207 31 221C-5 213 40 288 143 230Q127 246 120 250Q170 226 163 201Q182 171 204 181V290H0Z"
      />
      <path fill="#0a2691" d="M0 230Q63 292 163 237Q188 221 200 199V290H0Z" />
      <path fill="#11b6ff" d="M0 242Q50 276 116 255Q63 284 0 259Z" />
      <path
        fill="white"
        d="M14 162Q34 127 49 169Q31 151 14 162ZM145 204Q156 189 148 179Q143 181 145 204Z"
      />
      <g fill="#e4ffff">
        {[
          [58, 177, 3],
          [48, 158, 4],
          [71, 191, 4],
          [28, 137, 3],
          [158, 173, 3],
          [137, 212, 3],
          [18, 202, 3],
          [81, 219, 3],
        ].map(([x, y, r]) => (
          <circle key={x} cx={x} cy={y} r={r} />
        ))}
      </g>
    </>
  )
}
function Peaks() {
  return (
    <>
      <path fill="#18a865" d="M0 196L48 164L100 208L158 144L207 190V290H0Z" />
      <path fill="#007955" d="M0 213L39 153L104 228L143 185L166 154L200 179V290H0Z" />
      <path
        fill="#e1ffce"
        d="M16 188L39 153L67 185L44 173L45 186L34 172ZM145 182L166 154L200 179L173 169L175 181L163 170Z"
      />
      <path fill="#54d678" d="M0 192Q37 181 97 221Q145 240 200 183V289H0Z" />
      <path fill="#009f64" d="M0 218Q56 241 131 206Q183 178 200 208V288H0Z" />
      <path
        fill="#acffd1"
        d="M118 216Q61 225 118 228Q164 234 108 245Q68 250 97 275H46Q18 245 90 239Q142 233 99 232Q56 226 118 216Z"
      />
      <path fill="#005648" d="M0 219Q45 209 93 260Q124 244 200 225V290H0Z" />
      <g fill="#004f44">
        {[
          [18, 237, 1.2],
          [45, 244, 0.92],
          [62, 251, 0.54],
          [177, 235, 1.14],
          [150, 250, 0.75],
          [121, 263, 0.5],
        ].map(([x, y, s]) => (
          <path
            key={x}
            transform={`translate(${x} ${y}) scale(${s})`}
            d="M0-68L-12-42L-6-44L-18-25L-9-29L-22-8L-3-13V5H3V-13L22-8L9-29L18-25L6-44L12-42Z"
          />
        ))}
      </g>
      <path fill="#0c9863" d="M0 246Q80 274 138 258Q88 281 0 262Z" />
    </>
  )
}
function Dunes() {
  return (
    <>
      <path fill="#f9a510" d="M0 177Q63 165 99 213Q135 169 201 184V292H0Z" />
      <path
        fill="#ea7310"
        d="M0 193L21 189L27 165L34 164L38 143L54 143L55 177L69 192L101 225L0 239ZM125 217L160 165L167 165L171 150L183 150L188 192H200V239Z"
      />
      <path fill="#ffbf08" d="M0 192Q52 245 119 208Q177 184 200 202V290H0Z" />
      <path
        fill="#fff29a"
        d="M0 223Q42 257 117 217Q170 192 199 211Q148 204 109 234Q37 270 0 250Z"
      />
      <path fill="#f58308" d="M0 219Q67 241 111 247Q168 246 200 218V290H0Z" />
      <path fill="#a63a07" d="M0 240Q60 236 104 259Q152 252 200 219V290H0Z" />
      <path
        stroke="#a63a07"
        strokeWidth="11"
        strokeLinecap="round"
        fill="none"
        d="M44 245V174M43 222Q19 222 19 210V199M44 210Q62 210 62 201V193M146 250V211M145 233Q132 233 132 220"
      />
      <path fill="#ff920a" d="M0 251Q51 245 119 274L0 265Z" />
    </>
  )
}
function Crystals() {
  return (
    <g>
      <path fill="#2e1684" d="M0 171L48 237L112 257L163 210L200 132V290H0Z" />
      <path
        fill="#eb7eff"
        d="M0 158L31 180L54 256L11 218ZM56 290L96 216L108 265L139 218L162 290Z"
      />
      <path
        fill="#672dce"
        d="M0 158L54 256L11 218ZM96 216L106 276L77 259L56 290ZM108 265L139 218L115 285Z"
      />
      <path fill="#56c0ff" d="M0 211L48 226L80 290L0 281ZM200 159L165 193L134 259L200 248Z" />
      <path fill="#6247fd" d="M0 211L80 290L0 281ZM200 159L165 193L134 259Z" />
      <path fill="#331693" d="M0 223L66 270L113 252L200 197V292H0Z" />
    </g>
  )
}

const scenes = { Coral: Coast, Sky: Surf, Mint: Peaks, Gold: Dunes, Night: Crystals }
const spin = 'M-62 9C-70-41-26-73 20-55L24-75L61-26L5-8L12-27Q-26-49-62 9Z'
const diamond = 'M-70-12L-39-51H39L70-12L0 58Z'
function Jewel() {
  return (
    <g>
      <path d={diamond} fill="#fff" stroke="#211354" strokeWidth="16" transform="translate(0 6)" />
      <path d={diamond} fill="#ffd72b" stroke="#fff8df" strokeWidth="10" />
      <path fill="#ff6b36" d="M-70-12L-39-51L-25-12Z" />
      <path fill="#ffe85c" d="M-39-51H0L-25-12Z" />
      <path fill="#fffabc" d="M0-51L26-12H-25Z" />
      <path fill="#7bf7a3" d="M0-51H39L26-12Z" />
      <path fill="#08c89d" d="M39-51L70-12H26Z" />
      <path fill="#fe205c" d="M-70-12H-25L0 58Z" />
      <path fill="#ff72dc" d="M-25-12H0V58Z" />
      <path fill="#8c52ff" d="M0-12H26L0 58Z" />
      <path fill="#0a74ed" d="M26-12H70L0 58Z" />
      <path fill="#49ddff" d="M26-12H70L15 18Z" />
      <path
        d="M-70-12H70M-39-51L-25-12L0-51L26-12L39-51M-25-12L0 58L26-12"
        fill="none"
        stroke="white"
        strokeWidth="2.6"
        opacity=".75"
      />
      <Glint x={-36} y={-26} r={23} />
      <Glint x={43} y={-8} r={12} />
    </g>
  )
}
function Badge({ rank, ink }: { rank: PrismCard['rank']; ink: Ink }) {
  const shadow = palettes[ink][3]
  const number = typeof rank === 'number'
  return (
    <>
      <defs>
        <g id="mark" fillRule="evenodd">
          {number ? (
            <path d={digits[rank]} transform="skewX(-7) translate(-50 -64)" />
          ) : rank === 'Spin' ? (
            <g>
              <path d={spin} />
              <path d={spin} transform="rotate(180)" />
            </g>
          ) : (
            <path d={diamond} />
          )}
        </g>
      </defs>
      {[0, 180].map((turn) => (
        <g key={turn} transform={`rotate(${turn} 100 144)`}>
          <g transform="translate(37 40) scale(.286)">
            <use href="#mark" stroke={shadow} strokeWidth="11" fill={shadow} y="4" />
            <use href="#mark" fill="white" />
          </g>
          <path
            transform="translate(37 74) scale(.95)"
            d={suits[ink]}
            fill="#fffef1"
            stroke={shadow}
            strokeWidth="2"
          />
        </g>
      ))}
      <g transform="translate(100 138)">
        {rank === 'Prism' ? (
          <Jewel />
        ) : (
          <>
            <use href="#mark" stroke={shadow} strokeWidth="14" y="8" fill={shadow} />
            <use href="#mark" stroke={shadow} strokeWidth="14" fill={shadow} />
            <use href="#mark" stroke={palettes[ink][2]} strokeWidth="3" y="5" fill="#ffdfac" />
            <use href="#mark" stroke="white" strokeWidth="3" fill="url(#ivory)" />
            {rank === 'Spin' && <path d={suits.Night} fill="white" transform="scale(.87)" />}
          </>
        )}
      </g>
    </>
  )
}
function Reverse() {
  return (
    <g>
      {[0, 180].map((r) => (
        <g key={r} transform={`rotate(${r} 100 144)`}>
          <path
            d="M14 89L100 17L186 89M14 106L100 35L186 106"
            stroke="#deb6ff"
            strokeWidth="3"
            fill="none"
          />
          <path d="M14 43L46 15H14Z" fill="#69fcf9" />
          <path d="M186 43L154 15H186Z" fill="#ff6699" />
          <Glint x={100} y={49} r={10} />
          <Glint x={76} y={72} r={7} />
          <Glint x={124} y={72} r={7} />
        </g>
      ))}
      <path fill="#301457" stroke="#fabe4b" strokeWidth="5" d="M100 59L190 144L100 229L10 144Z" />
      <g transform="translate(100 145) scale(.83)">
        <Jewel />
      </g>
    </g>
  )
}
function Art({ ink, rank }: { ink: Ink; rank: PrismCard['rank'] | 'back' }) {
  const [top, mid, light, shadow] = palettes[ink]
  const Scene = scenes[ink]
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 200 288"
      width="400"
      height="576"
      strokeLinejoin="round"
    >
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor={top} />
          <stop offset=".41" stopColor={mid} />
          <stop offset=".76" stopColor={light} />
          <stop offset="1" stopColor={top} />
        </linearGradient>
        <linearGradient id="ivory" x2="0" y2="1">
          <stop stopColor="white" />
          <stop offset=".52" stopColor="#fffefa" />
          <stop offset="1" stopColor="#fff3c9" />
        </linearGradient>
        <clipPath id="window">
          <rect x="8" y="8" width="184" height="272" rx="14" />
        </clipPath>
      </defs>
      <rect width="200" height="288" rx="21" fill="#fffbed" />
      <g clipPath="url(#window)">
        <path d="M0 0H200V288H0Z" fill="url(#sky)" />
        {rank === 'back' ? (
          <Reverse />
        ) : (
          <>
            <SkyDetails ink={ink} />
            <Scene />
          </>
        )}
        <path d="M-45 157L109-16H169L-44 224ZM-3 237L203-4V10Z" opacity=".08" fill="white" />
        <rect
          x="13"
          y="13"
          width="174"
          height="262"
          rx="10"
          stroke="white"
          strokeWidth="2"
          opacity=".48"
          fill="none"
        />
        <path
          d="M14 78V26Q14 14 25 14H81M119 274H175Q186 274 186 263V209"
          stroke="white"
          strokeOpacity=".84"
          strokeWidth="2"
          fill="none"
        />
        {rank !== 'back' && <Badge ink={ink} rank={rank} />}
      </g>
      <rect
        x="8"
        y="8"
        width="184"
        height="272"
        rx="14"
        stroke={shadow}
        strokeWidth="1.6"
        strokeOpacity=".48"
        fill="none"
      />
    </svg>
  )
}
const dir = 'client/public/prism'
mkdirSync(dir, { recursive: true })
function save(name: string, ink: Ink, rank: PrismCard['rank'] | 'back') {
  writeFileSync(
    dir + '/' + name + '.svg',
    renderToStaticMarkup(<Art ink={ink} rank={rank} />) + '\n',
  )
}
for (const hue of hues) {
  for (const rank of [1, 2, 3, 4, 5, 6, 7, 8, 'Spin', 'Prism'] as const)
    save(hue + '-' + rank, hue, rank)
}
save('Prism', 'Night', 'Prism')
save('back', 'Night', 'back')
