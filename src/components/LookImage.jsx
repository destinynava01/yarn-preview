import { useEffect, useRef, useState } from 'react'
import { getPixels } from '../color'
import { drawLook } from '../drawLook'
import { loadLookParts, pieceOf } from '../store'

// A saved look (one color option from the Saved page) drawn in its yarn and eyes, filling its box.
// `patterns` are the pictures from the Picture tool; the look's piece (its painted parts) is loaded here.
export default function LookImage({ look, patterns, yarnsById, eyes, className = '' }) {
  const pattern = look && patterns.find((p) => p.id === look.patternId)
  const piece = look ? pieceOf(look) : null
  const [parts, setParts] = useState(null) // { id, mask, parts } of the piece
  const ref = useRef(null)

  useEffect(() => {
    if (!piece) return
    let live = true
    loadLookParts(piece).then((p) => live && setParts(p ?? null)).catch(() => {})
    return () => { live = false }
  }, [piece])

  const ready = Boolean(pattern) && (!piece || parts?.id === piece)
  const eye = look ? eyes.find((e) => e.id === look.eye) ?? null : null
  useEffect(() => {
    if (!ready) return
    let live = true
    getPixels(pattern.dataUrl).then((image) => {
      if (live && ref.current) drawLook(ref.current, image, { look, pattern, parts: piece ? parts : null, yarnsById, eye })
    })
    return () => { live = false }
  }, [ready, look, pattern, piece, parts, yarnsById, eye])

  return <canvas ref={ref} className={`block h-full w-full object-cover ${className}`} />
}
