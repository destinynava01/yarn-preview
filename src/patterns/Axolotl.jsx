import { useId } from 'react'
import { Bead, CommonDefs, NO_YARN, Piece, Shadow, shade } from './paint'

// The axolotl, from above: a big round head with three gills on each side, a chubby body, little arms and
// legs, a tail with a ruffle at the tip, two eyes, and stitched blush under the eyes.
export const AXOLOTL = {
  id: 'axolotl',
  name: 'Axolotl',
  eyes: 2,
  parts: [['body', 'Head and body', 'arms, legs and tail too'], ['gills', 'Gills', ''], ['frill', 'Tail ruffle', ''], ['blush', 'Blush', 'the stitches under the eyes']],
  defaults: { body: 'soft-pink', gills: 'pink', frill: 'pink', blush: 'hot-rose', eye: 'brown', eyeSize: 15, showBlush: true },
  toggles: [['showBlush', 'Blush under the eyes']],
  viewBox: '0 0 420 500',
}

// gills: [x, y, rotation] for the left side (the right side is mirrored)
const GILLS = [[112, 70, -40], [86, 122, -75], [92, 178, -105]]

function ruffle(cx, cy, rx, ry, bumps = 10) {
  const pts = []
  for (let a = 0; a <= Math.PI * 2 + 0.001; a += Math.PI / 60) {
    const k = 1 + 0.12 * Math.cos(bumps * a)
    pts.push(`${(cx + Math.cos(a) * rx * k).toFixed(1)},${(cy + Math.sin(a) * ry * k).toFixed(1)}`)
  }
  return `M${pts.join(' L')} Z`
}

export default function AxolotlArt({ design, yarnsById, eyes, svgRef, className }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const d = { ...AXOLOTL.defaults, ...design }
  const y = (part) => yarnsById[d[part]] ?? NO_YARN
  const eye = eyes.find((e) => e.id === d.eye) ?? eyes[0]
  const gill = ([x, gy, rot], side) => {
    const gx = side < 0 ? x : 420 - x
    const r = side < 0 ? rot : -rot
    return <ellipse key={`${side}${gx}${gy}`} cx={gx} cy={gy} rx="22" ry="40" transform={`rotate(${r} ${gx} ${gy})`} />
  }

  return (
    <svg ref={svgRef} viewBox={AXOLOTL.viewBox} xmlns="http://www.w3.org/2000/svg" className={className} role="img" aria-label={`Axolotl in ${y('body').name}`}>
      <CommonDefs uid={uid} />
      <Shadow uid={uid} cx={210} cy={470} rx={150} ry={14} />

      <Piece stitch={0.62} uid={uid} name="gills" yarn={y('gills')} light={{ x: 210, y: 60, r: 220 }}>
        {GILLS.map((g) => gill(g, -1))}
        {GILLS.map((g) => gill(g, 1))}
      </Piece>
      <Piece stitch={0.62} uid={uid} name="frill" yarn={y('frill')} light={{ x: 200, y: 440, r: 60 }}><path d={ruffle(196, 452, 42, 20)} /></Piece>

      {/* tail, legs, body, arms and head: all the body yarn */}
      <Piece stitch={0.62} uid={uid} name="lower" yarn={y('body')} light={{ x: 190, y: 330, r: 150 }}>
        <path d="M178,350 C170,400 176,430 196,448 C216,430 224,400 222,350 Z" />
        <ellipse cx="132" cy="352" rx="30" ry="36" transform="rotate(-20 132 352)" />
        <ellipse cx="282" cy="352" rx="30" ry="36" transform="rotate(20 282 352)" />
        <ellipse cx="208" cy="300" rx="80" ry="88" />
      </Piece>
      <Piece stitch={0.62} uid={uid} name="arms" yarn={y('body')} light={{ x: 200, y: 230, r: 170 }}>
        <ellipse cx="124" cy="248" rx="22" ry="34" transform="rotate(25 124 248)" />
        <ellipse cx="294" cy="248" rx="22" ry="34" transform="rotate(-25 294 248)" />
      </Piece>
      <Piece stitch={0.62} uid={uid} name="head" yarn={y('body')} light={{ x: 180, y: 90, r: 150 }}>
        <ellipse cx="210" cy="140" rx="104" ry="94" />
      </Piece>

      <Bead eye={eye} r={d.eyeSize} x={166} y={140} uid={`${uid}l`} />
      <Bead eye={eye} r={d.eyeSize} x={256} y={148} uid={`${uid}r`} />
      {d.showBlush && (
        <g stroke={shade(y('blush').colors[0], -0.05)} strokeWidth="3" strokeLinecap="round" opacity="0.9">
          <path d={`M${148 - d.eyeSize * 0.4},${160 + d.eyeSize} l10,1 M${150 - d.eyeSize * 0.4},${165 + d.eyeSize} l9,1`} />
          <path d={`M${262 + d.eyeSize * 0.2},${168 + d.eyeSize} l10,-1 M${263 + d.eyeSize * 0.2},${173 + d.eyeSize} l9,-1`} />
        </g>
      )}
    </svg>
  )
}
