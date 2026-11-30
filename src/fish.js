// The fish, worked out as shapes and stitches (drawn by components/Fish.jsx).
//
// Modeled on your fish: a rounded, sausage-shaped body worked in rounds, with three bands of color along it
// (top, midbody, belly), a puffy bunched tail in the top color, and an eye ring in the belly color.
import { hash, hexToRgb, rgbToHex } from './color'

export const W = 640 // drawing size
export const H = 320
export const CY = 150 // the body's center line
export const R = 80 // half the body's height at the head end
export const RT = 62 // half the body's height at the tail end (it tapers a little)
export const X0 = 155 // center of the round head end
export const X1 = 470 // center of the round tail end
export const ROWS = 18 // stitches from the top of the back to the bottom of the belly

export const DEFAULT_DESIGN = {
  top: 'yellow', mid: 'cream', belly: 'white', // yarn ids
  eye: 'googly',
  stripes: true, // top-color stripes running down the sides
  topBand: 0.45, // how far the top color comes down (0 to 1)
  bellyBand: 0.6, // how far the belly color comes up (0 to 1)
  eyeSize: 13,
}

// Lighter (f > 0) or darker (f < 0) version of a color
export const shade = (hex, f) => rgbToHex(hexToRgb(hex).map((v) => (f < 0 ? v * (1 + f) : v + (255 - v) * f)))

// Half the body's height at a point along it
export function halfHeight(x) {
  if (x < X0) return R * Math.sqrt(Math.max(0, 1 - ((X0 - x) / R) ** 2))
  if (x > X1) return RT * Math.sqrt(Math.max(0, 1 - ((x - X1) / RT) ** 2))
  return R + (RT - R) * ((x - X0) / (X1 - X0)) ** 1.5
}

// The body's outline as an SVG path
export function bodyPath() {
  const top = []
  const bottom = []
  for (let x = X0 - R; x <= X1 + RT; x += 3) {
    const h = halfHeight(x)
    top.push(`${x.toFixed(1)},${(CY - h).toFixed(1)}`)
    bottom.unshift(`${x.toFixed(1)},${(CY + h).toFixed(1)}`)
  }
  return `M${top.join(' L')} L${bottom.join(' L')} Z`
}

// Every stitch on the visible side of the body. Rows are spaced around the round, so stitches near the top and
// bottom edges look squashed, the way they do on a real stuffed piece.
export function bodyStitches({ topBand, bellyBand, stripes }) {
  const list = []
  let col = 0
  for (let x = X0 - R + 6; x <= X1 + RT - 6; x += 11, col++) {
    const h = halfHeight(x)
    if (h < 8) continue
    for (let r = 0; r < ROWS; r++) {
      const angle = -Math.PI / 2 + ((r + 0.5) * Math.PI) / ROWS
      const t = angle / (Math.PI / 2) // -1 at the top of the back, 1 at the bottom of the belly
      const wobble = 0.06 * Math.sin(col * 1.3 + r * 0.7) // hand-made rows are never perfectly straight
      let part = t < -1 + topBand + wobble ? 'top' : t > 1 - bellyBand + wobble ? 'belly' : 'mid'
      if (stripes && part === 'mid' && (col + r * 0.9) % 9 < 1.6) part = 'top'
      list.push({
        x,
        y: CY + h * Math.sin(angle),
        sx: Math.min(1, (h / R) * 1.3),
        sy: Math.max(0.18, Math.cos(angle)) * (h / R),
        part,
        col,
        strand: col * ROWS + r, // how far along the yarn this stitch is
      })
    }
  }
  return { list, cols: col }
}

// The color of one stitch in a yarn. Multicolor yarn changes color every few stitches along the strand,
// self-striping changes every few rounds, ombre fades from head to tail, speckled has the odd fleck.
export function stitchColor(yarn, strand, col, cols) {
  const c = yarn.colors.length ? yarn.colors : ['#cccccc']
  const n = c.length
  if (n === 1 || yarn.style === 'solid') return c[0]
  if (yarn.style === 'stripe') return c[Math.floor(col / 3) % n]
  if (yarn.style === 'ombre') {
    const t = (col / Math.max(1, cols - 1)) * (n - 1)
    const i = Math.min(n - 2, Math.floor(t))
    const a = hexToRgb(c[i])
    const b = hexToRgb(c[i + 1])
    return rgbToHex(a.map((v, k) => v + (b[k] - v) * (t - i)))
  }
  if (yarn.style === 'speckle') return hash(strand, 7) < 0.14 ? c[1 + Math.floor(hash(strand, 3) * (n - 1))] : c[0]
  const run = 4
  return c[Math.floor((strand + Math.floor(hash(Math.floor(strand / run), 1) * 2)) / run) % n]
}

// Where the eye goes: near the head end, a little above the middle
export const EYE = { x: X0 - 8, y: CY - 16 }

// The tail: a pinched knot and four puffy lobes, like the bunched tails on your fish
export const TAIL = {
  x: X1 + RT - 6,
  lobes: [
    { dx: 30, dy: -24, rx: 26, ry: 17, rot: -38 },
    { dx: 30, dy: 24, rx: 26, ry: 17, rot: 38 },
    { dx: 44, dy: -7, rx: 21, ry: 14, rot: -10 },
    { dx: 44, dy: 9, rx: 21, ry: 14, rot: 12 },
  ],
}
