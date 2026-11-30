import { useId, useMemo } from 'react'
import { hash } from '../color'
import { CY, EYE, H, ROWS, TAIL, W, bodyPath, bodyStitches, shade, stitchColor } from '../fish'

// One crochet stitch: a little "V" made of two leaning loops
function Stitch({ x, y, sx = 1, sy = 1, color, rotate = 0 }) {
  const edge = shade(color, -0.28)
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rotate}) scale(${sx.toFixed(2)} ${sy.toFixed(2)})`}>
      <ellipse cx="-2.8" cy="0" rx="3.5" ry="6.6" transform="rotate(24 -2.8 0)" fill={color} stroke={edge} strokeWidth="0.8" />
      <ellipse cx="2.8" cy="0" rx="3.5" ry="6.6" transform="rotate(-24 2.8 0)" fill={color} stroke={edge} strokeWidth="0.8" />
    </g>
  )
}

const GRAY = { colors: ['#d9d4cc'], style: 'solid' } // for a part with no yarn picked

// The fish, drawn in your yarn. `design` says which yarn goes where and which eye to use.
export default function Fish({ design, yarnsById, eyes, svgRef, className = '' }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const top = yarnsById[design.top] ?? GRAY
  const mid = yarnsById[design.mid] ?? GRAY
  const belly = yarnsById[design.belly] ?? GRAY
  const yarnFor = { top, mid, belly }
  const { list, cols } = useMemo(() => bodyStitches(design), [design.topBand, design.bellyBand, design.stripes]) // eslint-disable-line react-hooks/exhaustive-deps
  const outline = useMemo(bodyPath, [])
  const eye = eyes.find((e) => e.id === design.eye) ?? eyes[0]
  const eyeR = design.eyeSize ?? 13
  const ringR = eyeR + 11

  // tail lobes: little stitches inside each puffy lobe
  const lobeStitches = (lobe, li) => {
    const out = []
    for (let gx = -lobe.rx; gx <= lobe.rx; gx += 7) {
      for (let gy = -lobe.ry; gy <= lobe.ry; gy += 8) {
        if ((gx / lobe.rx) ** 2 + (gy / lobe.ry) ** 2 > 1.15) continue
        const strand = li * 40 + Math.round(gx + 40) * 3 + Math.round(gy + 20)
        out.push(<Stitch key={`${gx},${gy}`} x={gx} y={gy} sx={0.72} sy={0.62} rotate={90} color={stitchColor(top, strand, cols - 1, cols)} />)
      }
    }
    return out
  }

  return (
    <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} xmlns="http://www.w3.org/2000/svg" className={className} role="img"
      aria-label={`A fish: top ${top.name ?? 'not picked'}, midbody ${mid.name ?? 'not picked'}, belly ${belly.name ?? 'not picked'}`}>
      <defs>
        <clipPath id={`body${id}`}><path d={outline} /></clipPath>
        <linearGradient id={`round${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.28" />
          <stop offset="0.3" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.7" stopColor="#000" stopOpacity="0.06" />
          <stop offset="1" stopColor="#000" stopOpacity="0.38" />
        </linearGradient>
        <linearGradient id={`ends${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#000" stopOpacity="0.22" />
          <stop offset="0.1" stopColor="#000" stopOpacity="0" />
          <stop offset="0.9" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.2" />
        </linearGradient>
        <radialGradient id={`puff${id}`} cx="0.4" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#fff" stopOpacity="0.25" />
          <stop offset="0.6" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.3" />
        </radialGradient>
        <filter id={`soft${id}`} x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="9" /></filter>
        {TAIL.lobes.map((l, i) => (
          <clipPath key={i} id={`lobe${id}${i}`}><ellipse cx="0" cy="0" rx={l.rx} ry={l.ry} /></clipPath>
        ))}
      </defs>

      {/* shadow on the table */}
      <ellipse cx={W / 2} cy={CY + 92} rx="250" ry="20" fill="#000" opacity="0.16" filter={`url(#soft${id})`} />

      {/* tail (behind the body) */}
      <g>
        {TAIL.lobes.map((l, i) => (
          <g key={i} transform={`translate(${TAIL.x + l.dx} ${CY + l.dy}) rotate(${l.rot})`}>
            <ellipse rx={l.rx} ry={l.ry} fill={shade(stitchColor(top, i * 40, cols - 1, cols), -0.3)} />
            <g clipPath={`url(#lobe${id}${i})`}>{lobeStitches(l, i)}</g>
            <ellipse rx={l.rx} ry={l.ry} fill={`url(#puff${id})`} />
          </g>
        ))}
        <circle cx={TAIL.x + 8} cy={CY} r="15" fill={shade(stitchColor(top, 3, cols - 1, cols), -0.15)} />
        <circle cx={TAIL.x + 8} cy={CY} r="15" fill={`url(#puff${id})`} />
      </g>

      {/* body: a darker layer for the gaps, the stitches, then light and shadow so it looks round */}
      <g clipPath={`url(#body${id})`}>
        <rect width={W} height={H} fill={shade(mid.colors[0], -0.4)} />
        {list.map((s) => {
          const color = stitchColor(yarnFor[s.part], s.strand, s.col, cols)
          return <Stitch key={s.strand} x={s.x} y={s.y} sx={s.sx} sy={s.sy} color={color} />
        })}
        {list.filter((s) => yarnFor[s.part].sparkle && hash(s.strand, 41) < 0.12).map((s) => (
          <circle key={`g${s.strand}`} cx={s.x + 2} cy={s.y - 2 * s.sy} r={1.3 * s.sy + 0.4} fill="#fff" opacity="0.95" />
        ))}
        <rect width={W} height={H} fill={`url(#round${id})`} />
        <rect x={EYE.x - 120} width={TAIL.x - EYE.x + 200} height={H} fill={`url(#ends${id})`} />
      </g>
      <path d={outline} fill="none" stroke={shade(mid.colors[0], -0.5)} strokeOpacity="0.35" strokeWidth="1.5" />

      {/* eye ring (belly color) and the eye */}
      <g transform={`translate(${EYE.x} ${EYE.y})`}>
        <circle r={ringR + 3} fill="#000" opacity="0.15" />
        <circle r={ringR} fill={shade(belly.colors[0], -0.3)} />
        {Array.from({ length: 14 }, (_, i) => {
          const a = (i / 14) * Math.PI * 2
          const rr = eyeR + 5.5
          return <Stitch key={i} x={Math.cos(a) * rr} y={Math.sin(a) * rr} sx={0.8} sy={0.78} rotate={(a * 180) / Math.PI + 90} color={stitchColor(belly, i * 5, 0, cols)} />
        })}
        <circle r={ringR} fill={`url(#puff${id})`} />
        <Eye eye={eye} r={eyeR} idPrefix={id} />
      </g>
    </svg>
  )
}

// An eye: a safety eye/bead in a color, a googly eye, or a photo of your own eye
export function Eye({ eye, r, idPrefix = 'e' }) {
  const gid = `bead${idPrefix}${eye?.id ?? ''}`.replace(/[^a-zA-Z0-9]/g, '')
  if (!eye || eye.kind === 'googly') {
    return (
      <g>
        <circle r={r} fill="#fbfbfb" stroke="#b9b9b9" strokeWidth="1" />
        <circle cx={-r * 0.22} cy={r * 0.12} r={r * 0.56} fill="#141414" />
        <ellipse cx={r * 0.25} cy={-r * 0.38} rx={r * 0.3} ry={r * 0.18} fill="#fff" opacity="0.85" />
      </g>
    )
  }
  if (eye.kind === 'photo' && eye.photo) {
    return (
      <g>
        <clipPath id={gid}><circle r={r} /></clipPath>
        <image href={eye.photo} x={-r} y={-r} width={r * 2} height={r * 2} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${gid})`} />
        <circle r={r} fill="none" stroke="#000" strokeOpacity="0.35" />
      </g>
    )
  }
  const c = eye.color ?? '#141414'
  return (
    <g>
      <radialGradient id={gid} cx="0.38" cy="0.32" r="0.8">
        <stop offset="0" stopColor={shade(c, 0.5)} />
        <stop offset="0.45" stopColor={c} />
        <stop offset="1" stopColor={shade(c, -0.5)} />
      </radialGradient>
      <circle r={r} fill={`url(#${gid})`} stroke={shade(c, -0.6)} strokeWidth="0.8" />
      <ellipse cx={-r * 0.3} cy={-r * 0.38} rx={r * 0.32} ry={r * 0.2} fill="#fff" opacity="0.8" />
    </g>
  )
}
