// Drawing pieces shared by every pattern in the pattern book.
//
// Each <Piece> is one part of the toy filled with a yarn, with a crochet-stitch texture on top (rows of little
// V's, STITCH pixels apart). Solid yarn is one color; multicolor yarn changes color every couple of stitches;
// self-striping changes every few rows; ombre fades; speckled has flecks; sparkle yarn gets glints.
import { hexToRgb, rgbToHex } from '../color'

export const shade = (hex, f) => rgbToHex(hexToRgb(hex).map((v) => (f < 0 ? v * (1 + f) : v + (255 - v) * f)))
export const STITCH = 12 // the size of one stitch in the drawings
export const NO_YARN = { colors: ['#d9d4cc'], style: 'solid', name: 'not picked' }

// A block of stitches as an SVG pattern. `grid[row][col]` is the color of each stitch: every stitch is a V of
// two leaning loops in its color, with a darker gap around it (that's what makes it look crocheted).
function stitchPattern(id, grid, scale = 1) {
  const rows = grid.length
  const cols = grid[0].length
  const cells = []
  grid.forEach((line, r) => line.forEach((c, k) => {
    const x = k * STITCH
    const y = r * STITCH
    const edge = shade(c, -0.3)
    cells.push(
      <g key={`${r}-${k}`}>
        <rect x={x} y={y} width={STITCH} height={STITCH} fill={shade(c, -0.34)} />
        <ellipse cx={x + 3.3} cy={y + 6} rx="3.3" ry="5.9" transform={`rotate(22 ${x + 3.3} ${y + 6})`} fill={c} stroke={edge} strokeWidth="0.7" />
        <ellipse cx={x + 8.7} cy={y + 6} rx="3.3" ry="5.9" transform={`rotate(-22 ${x + 8.7} ${y + 6})`} fill={c} stroke={edge} strokeWidth="0.7" />
        <path d={`M${x + 2},${y + 2.5} q1.2,2.5 1.6,6 M${x + 10},${y + 2.5} q-1.2,2.5 -1.6,6`} stroke="#fff" strokeOpacity="0.18" strokeWidth="0.8" fill="none" />
      </g>,
    )
  }))
  return <pattern id={id} width={cols * STITCH} height={rows * STITCH} patternUnits="userSpaceOnUse" patternTransform={`scale(${scale})`}>{cells}</pattern>
}

const mix = (a, b, t) => rgbToHex(hexToRgb(a).map((v, i) => v + (hexToRgb(b)[i] - v) * t))

// How a yarn fills a shape: { fill, defs }. Solid yarn: every stitch one color. Multicolor: the color changes
// every couple of stitches and each row starts somewhere different. Self-striping: a new color every two rows.
// Ombre: a slow fade across the stitches. Speckled: the odd flecked stitch.
export function yarnFill(yarn, id, scale = 1) {
  const c = yarn?.colors?.length ? yarn.colors : NO_YARN.colors
  const n = c.length
  const style = n === 1 ? 'solid' : yarn.style
  let grid
  if (style === 'solid') grid = [[c[0]]]
  else if (style === 'stripe') grid = c.flatMap((x) => [[x], [x]])
  else if (style === 'ombre') {
    const steps = (n - 1) * 8
    const line = Array.from({ length: steps * 2 }, (_, i) => {
      const t = (i < steps ? i : steps * 2 - i) / steps * (n - 1) // there and back, so it repeats smoothly
      const k = Math.min(n - 2, Math.floor(t))
      return mix(c[k], c[k + 1], t - k)
    })
    grid = [line]
  } else if (style === 'speckle') {
    const flecks = { '1,0': 1, '4,2': 2, '2,4': 3, '0,3': 1, '5,5': 2 }
    grid = Array.from({ length: 6 }, (_, r) => Array.from({ length: 6 }, (_, k) => {
      const f = flecks[`${k},${r}`]
      return f ? c[1 + ((f - 1) % (n - 1))] : c[0]
    }))
  } else {
    const run = 2
    grid = Array.from({ length: 3 }, (_, r) => Array.from({ length: n * run }, (_, k) => c[(Math.floor(k / run) + r * 2) % n]))
  }
  return { fill: `url(#${id})`, defs: stitchPattern(id, grid, scale) }
}

// Things every drawing needs once: a sparkle overlay, a soft lift so pieces stand apart, a blur for shadows
export function CommonDefs({ uid }) {
  return (
    <defs>
      <pattern id={`${uid}spark`} width="15" height="13" patternUnits="userSpaceOnUse">
        <circle cx="3" cy="4" r="1" fill="#fff" opacity="0.95" />
        <circle cx="10" cy="9" r="0.8" fill="#fff" opacity="0.8" />
      </pattern>
      <filter id={`${uid}lift`} x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="1.5" stdDeviation="1.6" floodColor="#000" floodOpacity="0.22" />
      </filter>
      <filter id={`${uid}blur`} x="-30%" y="-100%" width="160%" height="300%"><feGaussianBlur stdDeviation="8" /></filter>
    </defs>
  )
}

// One part of the toy in one yarn. `children` are the shapes (ellipse, circle, path) that make up the part.
// `light` (optional) adds round shading: a highlight near {x, y} fading to shadow at radius r.
// `stitch` scales the stitch size (smaller for bigger toys, so they look the right size).
export function Piece({ uid, name, yarn, light, lift = true, stitch = 1, children }) {
  const id = `${uid}${name}`
  const y = yarn ?? NO_YARN
  const { fill, defs } = yarnFill(y, `${id}f`, stitch)
  return (
    <g filter={lift ? `url(#${uid}lift)` : undefined}>
      <defs>
        {defs}
        <clipPath id={`${id}c`}>{children}</clipPath>
        {light && (
          <radialGradient id={`${id}s`} gradientUnits="userSpaceOnUse" cx={light.x} cy={light.y} r={light.r}>
            <stop offset="0" stopColor="#fff" stopOpacity="0.16" />
            <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.8" stopColor="#000" stopOpacity="0.1" />
            <stop offset="1" stopColor="#000" stopOpacity="0.28" />
          </radialGradient>
        )}
      </defs>
      <g clipPath={`url(#${id}c)`}>
        <rect x="-100" y="-100" width="1200" height="1200" fill={fill} />
        {y.sparkle && <rect x="-100" y="-100" width="1200" height="1200" fill={`url(#${uid}spark)`} />}
        {light && <rect x="-100" y="-100" width="1200" height="1200" fill={`url(#${id}s)`} />}
      </g>
    </g>
  )
}

// A safety eye. Finishes: 'glossy' (solid shiny plastic), 'clear' (see-through, jelly-like), 'metallic'.
// kind 'photo' shows your own photo of the eye.
export function Bead({ eye, r, x = 0, y = 0, uid = 'e' }) {
  const id = `${uid}bead${eye?.id ?? ''}`.replace(/[^a-zA-Z0-9]/g, '')
  if (eye?.kind === 'photo' && eye.photo) {
    return (
      <g transform={`translate(${x} ${y})`}>
        <clipPath id={id}><circle r={r} /></clipPath>
        <image href={eye.photo} x={-r} y={-r} width={r * 2} height={r * 2} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${id})`} />
        <circle r={r} fill="none" stroke="#000" strokeOpacity="0.3" />
        <ellipse cx={-r * 0.3} cy={-r * 0.4} rx={r * 0.3} ry={r * 0.18} fill="#fff" opacity="0.7" />
      </g>
    )
  }
  const c = eye?.color ?? '#4b2513'
  const finish = eye?.finish ?? 'glossy'
  return (
    <g transform={`translate(${x} ${y})`}>
      {finish === 'metallic' ? (
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={shade(c, 0.55)} />
          <stop offset="0.35" stopColor={c} />
          <stop offset="0.55" stopColor={shade(c, 0.35)} />
          <stop offset="1" stopColor={shade(c, -0.45)} />
        </linearGradient>
      ) : (
        <radialGradient id={id} cx={finish === 'clear' ? 0.5 : 0.38} cy={finish === 'clear' ? 0.58 : 0.32} r="0.75">
          <stop offset="0" stopColor={shade(c, finish === 'clear' ? 0.45 : 0.35)} />
          <stop offset="0.5" stopColor={c} />
          <stop offset="1" stopColor={shade(c, finish === 'clear' ? -0.2 : -0.4)} />
        </radialGradient>
      )}
      <circle r={r} fill={`url(#${id})`} stroke={shade(c, -0.55)} strokeWidth="0.6" strokeOpacity="0.6" />
      <ellipse cx={-r * 0.3} cy={-r * 0.38} rx={r * 0.34} ry={r * 0.2} fill="#fff" opacity={finish === 'metallic' ? 0.55 : 0.85} />
      {finish === 'clear' && <circle cx={r * 0.25} cy={r * 0.3} r={r * 0.28} fill="#fff" opacity="0.18" />}
    </g>
  )
}

// A soft shadow on the table under the toy
export const Shadow = ({ uid, cx, cy, rx, ry = 16 }) => <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="#000" opacity="0.17" filter={`url(#${uid}blur)`} />
