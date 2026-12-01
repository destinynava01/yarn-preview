import { useEffect, useRef } from 'react'
import { drawBead, loadEyePhoto } from '../eyes'

// A little picture of one of your eyes (or a dashed circle for "as in the photo")
export default function EyeIcon({ eye, size = 32 }) {
  const ref = useRef(null)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const k = window.devicePixelRatio || 1
    c.width = size * k
    c.height = size * k
    const ctx = c.getContext('2d')
    ctx.clearRect(0, 0, c.width, c.height)
    const draw = () => { ctx.clearRect(0, 0, c.width, c.height); if (eye) drawBead(ctx, eye, c.width / 2, c.height / 2, c.width * 0.4) }
    draw()
    if (eye?.kind === 'photo' && eye.photo) loadEyePhoto(eye.photo).then(draw) // a photo may still be loading
  }, [eye, size])
  if (!eye) return <span className="block shrink-0 rounded-full border-2 border-dashed border-muted/60" style={{ width: size * 0.8, height: size * 0.8 }} />
  return <canvas ref={ref} style={{ width: size, height: size }} className="shrink-0" />
}
