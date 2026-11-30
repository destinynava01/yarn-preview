import { useId } from 'react'
import { Bead, CommonDefs, NO_YARN, Piece, Shadow } from './paint'

// The T-rex, from the side (facing right): a round body, a big head on a neck, a little arm with a bobble hand,
// a pointed tail, a flat round base, and (if you like) darker stripes down the back and tail.
export const DINO = {
  id: 'dino',
  name: 'T-rex',
  eyes: 1,
  parts: [['body', 'Head and body', ''], ['tail', 'Tail', ''], ['arms', 'Arms', ''], ['base', 'Base', 'the flat bottom'], ['stripes', 'Stripes', 'down the back and tail']],
  defaults: { body: 'red', tail: 'red', arms: 'red', base: 'red', stripes: 'berry', eye: 'brown', eyeSize: 8, showStripes: true },
  toggles: [['showStripes', 'Darker stripes on the back and tail']],
  viewBox: '0 0 420 460',
}

// head, neck and body
const BODY = [
  <ellipse key="b" cx="208" cy="318" rx="104" ry="96" />,
  <ellipse key="n" cx="198" cy="222" rx="62" ry="80" />,
  <ellipse key="h" cx="236" cy="140" rx="96" ry="72" transform="rotate(-12 236 140)" />,
  <ellipse key="s" cx="298" cy="152" rx="50" ry="44" transform="rotate(-8 298 152)" />,
]
const TAIL = 'M150,330 C112,346 70,370 26,400 C70,404 122,398 168,384 Z'
// darker bands: across the tail, and wrapping round the back (clipped to the body's outline)
const STRIPES = [
  [62, 384, 9, 30, -28], [98, 369, 10, 30, -26], [134, 354, 10, 28, -22], // tail
  [118, 262, 44, 9, -14], [112, 296, 46, 9, -2], [116, 330, 44, 9, 10], // back
]

export default function DinoArt({ design, yarnsById, eyes, svgRef, className }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const d = { ...DINO.defaults, ...design }
  const y = (part) => yarnsById[d[part]] ?? NO_YARN
  const eye = eyes.find((e) => e.id === d.eye) ?? eyes[0]

  return (
    <svg ref={svgRef} viewBox={DINO.viewBox} xmlns="http://www.w3.org/2000/svg" className={className} role="img" aria-label={`T-rex in ${y('body').name}`}>
      <CommonDefs uid={uid} />
      <defs>
        <clipPath id={`${uid}shape`}><path d={TAIL} />{BODY}</clipPath>
      </defs>
      <Shadow uid={uid} cx={200} cy={425} rx={170} ry={14} />

      <Piece stitch={0.62} uid={uid} name="tail" yarn={y('tail')} light={{ x: 110, y: 350, r: 110 }}><path d={TAIL} /></Piece>
      <Piece stitch={0.62} uid={uid} name="base" yarn={y('base')} light={{ x: 200, y: 395, r: 110 }}><ellipse cx="212" cy="404" rx="100" ry="20" /></Piece>

      {/* head, neck and body are one piece */}
      <Piece stitch={0.62} uid={uid} name="body" yarn={y('body')} light={{ x: 225, y: 120, r: 330 }}>{BODY}</Piece>

      {d.showStripes && (
        <g clipPath={`url(#${uid}shape)`}>
          <Piece stitch={0.62} uid={uid} name="stripes" yarn={y('stripes')} lift={false}>
            {STRIPES.map(([x, sy, rx, ry, rot]) => <ellipse key={`${x}${sy}`} cx={x} cy={sy} rx={rx} ry={ry} transform={`rotate(${rot} ${x} ${sy})`} />)}
          </Piece>
        </g>
      )}

      {/* the little arm and its bobble hand */}
      <Piece stitch={0.62} uid={uid} name="arm" yarn={y('arms')} light={{ x: 290, y: 238, r: 40 }}>
        <ellipse cx="296" cy="256" rx="20" ry="26" transform="rotate(20 296 256)" />
        <circle cx="318" cy="238" r="14" />
      </Piece>

      <Bead eye={eye} r={d.eyeSize} x={276} y={124} uid={uid} />
      <path d="M316,178 q14,4 28,-3" fill="none" stroke="#000" strokeOpacity="0.2" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}
