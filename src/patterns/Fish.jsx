import { useId, useMemo } from 'react'
import { Bead, CommonDefs, NO_YARN, Piece, Shadow, shade } from './paint'

// Your fish, from the side: a rounded body that tapers a little toward the tail, worked in three lengthwise
// bands (top, midbody, belly), a flower-shaped eye ring in the belly color, and a tail of two little curled
// bobbles in the top color.
const CY = 150
const HEAD = { x: 135, r: 68 } // the round head end
const TAIL = { x: 440, r: 56 } // the tail end (only a little narrower)

function halfHeight(x) {
  if (x < HEAD.x) return Math.sqrt(Math.max(0, HEAD.r ** 2 - (HEAD.x - x) ** 2))
  if (x > TAIL.x) return Math.sqrt(Math.max(0, TAIL.r ** 2 - (x - TAIL.x) ** 2))
  return HEAD.r + (TAIL.r - HEAD.r) * ((x - HEAD.x) / (TAIL.x - HEAD.x)) ** 1.6
}

function bodyPath() {
  const top = []
  const bottom = []
  for (let x = HEAD.x - HEAD.r; x <= TAIL.x + TAIL.r + 0.1; x += 2.5) {
    const h = halfHeight(x)
    top.push(`${x.toFixed(1)},${(CY - h).toFixed(1)}`)
    bottom.unshift(`${x.toFixed(1)},${(CY + h).toFixed(1)}`)
  }
  return `M${top.join(' L')} L${bottom.join(' L')} Z`
}

// Where one color band meets the next. `band` is how far round the body it sits (0 = top of the back,
// 1 = bottom of the belly). The little zigzag is how a color change looks in crochet.
function edge(band, toward) {
  const angle = -Math.PI / 2 + band * Math.PI
  const pts = []
  for (let x = HEAD.x - HEAD.r - 4, i = 0; x <= TAIL.x + TAIL.r + 4; x += 7, i++) {
    const y = CY + halfHeight(x) * Math.sin(angle) + (i % 2 ? 1.3 : -1.3) + 1.6 * Math.sin(i * 0.9)
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`)
  }
  const end = toward === 'up' ? -50 : 350
  return `M${pts[0].split(',')[0]},${end} L${pts.join(' L')} L${pts.at(-1).split(',')[0]},${end} Z`
}

// A flower-shaped ring with little scallops, like the eye rings on your fish
function flower(r, bumps = 7) {
  const pts = []
  for (let a = 0; a <= Math.PI * 2 + 0.001; a += Math.PI / 60) {
    const rr = r + 2.4 * Math.cos(bumps * a)
    pts.push(`${(Math.cos(a) * rr).toFixed(1)},${(Math.sin(a) * rr).toFixed(1)}`)
  }
  return `M${pts.join(' L')} Z`
}

export const FISH = {
  id: 'fish',
  name: 'Fish',
  eyes: 1,
  parts: [['top', 'Top', 'and the tail'], ['mid', 'Midbody', ''], ['belly', 'Belly', 'and the eye ring']],
  defaults: { top: 'forest', mid: 'spa', belly: 'white', eye: 'green', eyeSize: 10, topBand: 0.32, bellyBand: 0.42 },
  sliders: [
    ['topBand', 'How far the top comes down', 0.12, 0.7, 0.02],
    ['bellyBand', 'How far the belly comes up', 0.12, 0.8, 0.02],
  ],
  viewBox: '0 0 600 300',
}

export default function FishArt({ design, yarnsById, eyes, svgRef, className }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const d = { ...FISH.defaults, ...design }
  const top = yarnsById[d.top] ?? NO_YARN
  const mid = yarnsById[d.mid] ?? NO_YARN
  const belly = yarnsById[d.belly] ?? NO_YARN
  const body = useMemo(bodyPath, [])
  const eye = eyes.find((e) => e.id === d.eye) ?? eyes[0]
  const eyeAt = { x: HEAD.x - 18, y: CY - 16 }
  const tailX = TAIL.x + TAIL.r - 8

  return (
    <svg ref={svgRef} viewBox={FISH.viewBox} xmlns="http://www.w3.org/2000/svg" className={className} role="img"
      aria-label={`Fish: top ${top.name}, midbody ${mid.name}, belly ${belly.name}`}>
      <CommonDefs uid={uid} />
      <defs>
        <clipPath id={`${uid}body`}><path d={body} /></clipPath>
        <linearGradient id={`${uid}round`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.14" />
          <stop offset="0.3" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.7" stopColor="#000" stopOpacity="0.04" />
          <stop offset="1" stopColor="#000" stopOpacity="0.3" />
        </linearGradient>
        <linearGradient id={`${uid}ends`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#000" stopOpacity="0.2" />
          <stop offset="0.09" stopColor="#000" stopOpacity="0" />
          <stop offset="0.9" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.18" />
        </linearGradient>
      </defs>

      <Shadow uid={uid} cx={290} cy={CY + 80} rx={225} />

      {/* tail: two curled bobbles */}
      {[[-1, -26], [1, 26]].map(([s, rot]) => (
        <g key={s}>
          <Piece uid={uid} name={`tail${s}`} yarn={top} light={{ x: tailX + 18, y: CY + s * 22 - 8, r: 30 }}>
            <ellipse cx={tailX + 22} cy={CY + s * 22} rx="21" ry="16" transform={`rotate(${rot} ${tailX + 22} ${CY + s * 22})`} />
          </Piece>
          <path d={`M${tailX + 14},${CY + s * 22} a7,7 0 1,1 9,${s * 6} a4,4 0 1,1 -5,${-s * 4}`} fill="none"
            stroke={shade(top.colors[0], -0.35)} strokeWidth="1.6" strokeLinecap="round" opacity="0.6" />
        </g>
      ))}
      <Piece uid={uid} name="knot" yarn={top} light={{ x: tailX, y: CY - 8, r: 22 }}>
        <ellipse cx={tailX + 2} cy={CY} rx="13" ry="17" />
      </Piece>

      {/* body: the three bands, then light and shadow so it looks round */}
      <g filter={`url(#${uid}lift)`}>
        <g clipPath={`url(#${uid}body)`}>
          <Piece uid={uid} name="mid" yarn={mid} lift={false}><rect x="0" y="0" width="600" height="300" /></Piece>
          <Piece uid={uid} name="top" yarn={top} lift={false}><path d={edge(d.topBand, 'up')} /></Piece>
          <Piece uid={uid} name="belly" yarn={belly} lift={false}><path d={edge(1 - d.bellyBand, 'down')} /></Piece>
          <path d={body} fill={`url(#${uid}round)`} />
          <path d={body} fill={`url(#${uid}ends)`} />
        </g>
      </g>

      {/* eye ring (belly color) and eye */}
      <g transform={`translate(${eyeAt.x} ${eyeAt.y})`}>
        <Piece uid={uid} name="ring" yarn={belly} light={{ x: -4, y: -6, r: d.eyeSize + 18 }}>
          <path d={flower(d.eyeSize + 12)} />
        </Piece>
        <Bead eye={eye} r={d.eyeSize} uid={uid} />
      </g>
    </svg>
  )
}
