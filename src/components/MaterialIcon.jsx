import { useId } from 'react'
import EyeIcon from './EyeIcon'
import { useFileUrl } from '../store'

// A little picture of a material: your photo of it if you added one, otherwise a drawing of its kind in its color
export default function MaterialIcon({ item, size = 40 }) {
  const photo = useFileUrl(item?.photoId)
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  if (!item) return null
  if (photo) return <img src={photo} alt="" style={{ width: size, height: size }} className="shrink-0 rounded-full object-cover shadow-sm" />
  if (item.isEye) return <EyeIcon eye={item} size={size} />
  if (item.colors?.length > 1 && item.kind !== 'clip' && item.kind !== 'other') {
    const spots = [[0, 0], [0.42, 0.08], [0.2, 0.42]] // a little pile of up to three
    const s = size * 0.62
    return (
      <span className="relative inline-block shrink-0" style={{ width: size, height: size }} aria-hidden>
        {item.colors.slice(0, 3).map((col, i) => (
          <span key={i} className="absolute" style={{ left: spots[i][0] * size, top: spots[i][1] * size }}>
            <MaterialIcon item={{ ...item, colors: null, color: col }} size={s} />
          </span>
        ))}
      </span>
    )
  }
  const c = item.color || '#c9a27a'
  const svg = (children) => <svg viewBox="-20 -20 40 40" width={size} height={size} className="shrink-0" aria-hidden>{children}</svg>
  const ball = (id, stops) => (
    <radialGradient id={id} cx="0.35" cy="0.3" r="0.8">{stops.map(([o, col, a = 1]) => <stop key={o} offset={o} stopColor={col} stopOpacity={a} />)}</radialGradient>
  )
  switch (item.kind) {
    case 'bead':
      return svg(<>
        <defs>{ball(`${uid}b`, [[0, '#fff', 0.7], [0.35, c], [1, c]])}</defs>
        <circle r="15" fill={`url(#${uid}b)`} stroke="rgba(0,0,0,.25)" />
        <circle r="4.5" fill="#3b2a20" opacity="0.75" />
        <ellipse cx="-6" cy="-7" rx="4" ry="2.4" fill="#fff" opacity="0.6" />
      </>)
    case 'pearl':
      return svg(<>
        <defs>{ball(`${uid}p`, [[0, '#fff'], [0.45, c], [1, '#8d8478']])}</defs>
        <circle r="15" fill={`url(#${uid}p)`} />
        <ellipse cx="-5" cy="-6" rx="5" ry="3" fill="#fff" opacity="0.8" />
        <circle r="15" fill="none" stroke="#fff" strokeOpacity="0.4" strokeWidth="1.5" />
      </>)
    case 'marble':
      return svg(<>
        <defs>{ball(`${uid}m`, [[0, '#fff', 0.9], [0.4, '#e9f3f5', 0.55], [1, '#9fb6bd', 0.7]])}</defs>
        <circle r="15" fill={`url(#${uid}m)`} stroke="rgba(0,0,0,.2)" />
        <path d="M-11,4 C-4,-10 4,10 11,-4" stroke={c} strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.9" />
        <path d="M-9,-3 C-2,6 3,-8 9,3" stroke={c} strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.6" />
        <ellipse cx="-6" cy="-8" rx="4.5" ry="2.5" fill="#fff" opacity="0.85" />
      </>)
    case 'clip':
      if (item.shape === 'circle-clip') {
        // a slim contour clip seen from above, with its round blank in the middle
        return svg(<>
          <defs>{ball(`${uid}c`, [[0, '#fff', 0.8], [0.4, c], [1, c]])}</defs>
          <path d="M-18,0 C-18,-3 -12,-3.5 -4,-3 L4,-3 C12,-3.5 18,-2 18,0 C18,2 12,3.5 4,3 L-4,3 C-12,3.5 -18,3 -18,0 Z" fill={c} stroke="rgba(0,0,0,.35)" strokeWidth="0.8" />
          <circle r="9.5" fill={`url(#${uid}c)`} stroke="rgba(0,0,0,.35)" strokeWidth="0.8" />
          <circle r="7.2" fill="none" stroke="rgba(0,0,0,.18)" strokeWidth="1" />
          <ellipse cx="-3.5" cy="-4" rx="3" ry="1.8" fill="#fff" opacity="0.55" />
        </>)
      }
      // a snap hair clip: a long rounded teardrop of metal with a slot down the middle
      return svg(<>
        <path d="M-17,0 C-17,-7 -9,-8 0,-6 L16,-1.5 C18,-1 18,1 16,1.5 L0,6 C-9,8 -17,7 -17,0 Z" fill={c} stroke="rgba(0,0,0,.35)" strokeWidth="1" />
        <path d="M-11,0 C-11,-3 -6,-3 0,-2.5 L9,0 L0,2.5 C-6,3 -11,3 -11,0 Z" fill="#fffaf2" opacity="0.85" />
        <path d="M-15,-3 C-10,-6 -2,-5 6,-3" stroke="#fff" strokeOpacity="0.55" strokeWidth="1.2" fill="none" />
      </>)
    case 'strap':
      // a phone charm strap: a cord loop, its knot, and a little clasp ring
      return svg(<>
        <path d="M-6,-17 C-16,-17 -16,1 -3,4 M6,-17 C16,-17 16,1 3,4" stroke={c} strokeWidth="2.6" fill="none" strokeLinecap="round" />
        <path d="M-6,-17 C-2,-19 2,-19 6,-17" stroke={c} strokeWidth="2.6" fill="none" strokeLinecap="round" />
        <rect x="-3.5" y="2" width="7" height="6" rx="2" fill={c} stroke="rgba(0,0,0,.3)" strokeWidth="0.6" />
        <circle cy="13" r="4.5" fill="none" stroke="#b9bcc2" strokeWidth="2" />
        <path d="M-1,13 L3,13" stroke="#8f939a" strokeWidth="1.2" />
      </>)
    default:
      return svg(<>
        <rect x="-14" y="-12" width="28" height="26" rx="4" fill="#efe2cb" stroke="#c9b08a" />
        <rect x="-14" y="-12" width="28" height="7" rx="3" fill={c} opacity="0.85" />
        <text y="9" textAnchor="middle" fontSize="13" fontFamily="var(--font-hand)" fill="#6b4a2b">{(item.name || '?')[0].toUpperCase()}</text>
      </>)
  }
}
