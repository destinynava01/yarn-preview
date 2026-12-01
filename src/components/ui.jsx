import { useEffect, useMemo, useState } from 'react'
import { colorDistance, swatchBackground } from '../color'

// Building blocks used on every page.

export function Button({ variant = 'solid', className = '', ...props }) {
  const look = {
    solid: 'bg-accent text-white shadow-sm outline-1 -outline-offset-4 outline-dashed outline-white/45 hover:brightness-110',
    outline: 'border border-line bg-card hover:border-accent hover:text-accent',
    quiet: 'text-muted hover:text-accent',
  }[variant]
  return <button type="button" className={`rounded-full px-4 py-2 text-sm font-medium transition disabled:opacity-40 ${look} ${className}`} {...props} />
}

export function Card({ className = '', ...props }) {
  return <div className={`stitched rounded-2xl border border-line bg-card p-4 shadow-[0_2px_10px_rgba(90,60,30,0.08)] ${className}`} {...props} />
}

// A little piece of the yarn: solid, multicolor, striped, ombre, with sparkle if it has it
// With `photo` (your own picture of the skein), it's half the site's color, half your photo.
export function Swatch({ yarn, photo, className = 'h-8 w-8' }) {
  if (!yarn) return <span className={`block rounded-lg border border-dashed border-muted/60 ${className}`} title="Left as it is" />
  if (photo) {
    return (
      <span className={`flex shrink-0 overflow-hidden rounded-lg border border-black/10 ${className}`} title={yarn.name}>
        <span className="h-full w-1/2" style={{ background: swatchBackground(yarn) }} />
        <img src={photo} alt="" className="h-full w-1/2 object-cover" />
      </span>
    )
  }
  return <span className={`block shrink-0 rounded-lg border border-black/10 ${className}`} style={{ background: swatchBackground(yarn) }} title={yarn.name} />
}

// A pop-up window. Closes with Esc or a click outside.
export function Modal({ title, onClose, children, wide = false }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-label={title} className={`max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl bg-card p-5 shadow-xl sm:rounded-3xl ${wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'}`}>
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="font-display text-2xl font-bold">{title}</h2>
          <button type="button" onClick={onClose} className="rounded-full px-3 py-1 text-xl text-muted hover:text-accent" aria-label="Close">✕</button>
        </div>
        {children}
      </div>
    </div>
  )
}

// Choose a yarn for one color of the pattern. The closest colors are listed first.
export function YarnPicker({ yarns, photos = {}, target, current, onPick, onClose, allowLeave = true }) {
  const [search, setSearch] = useState('')
  const [inStock, setInStock] = useState(false)
  const list = useMemo(() => yarns
    .filter((yn) => yn.name.toLowerCase().includes(search.toLowerCase()) && (!inStock || yn.qty !== 0))
    .map((yn) => ({ yn, d: yn.colors.length ? colorDistance(target, yn.colors[0]) : 999 }))
    .sort((a, b) => a.d - b.d)
    .map((x) => x.yn), [yarns, search, inStock, target])

  return (
    <Modal title="Pick a yarn" onClose={onClose} wide>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <span className="flex items-center gap-2 text-sm text-muted">For <span className="h-6 w-6 rounded-md border border-black/10" style={{ background: target }} /> · closest first</span>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search your yarn" aria-label="Search your yarn" autoFocus
          className="min-w-0 flex-1 rounded-full border border-line bg-page px-4 py-2 outline-none focus:border-accent" />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={inStock} onChange={(e) => setInStock(e.target.checked)} /> Hide yarn I&apos;m out of</label>
      </div>
      {allowLeave && (
        <button type="button" onClick={() => onPick(null)}
          className={`mb-3 flex w-full items-center gap-3 rounded-xl border p-2 text-left text-sm hover:border-accent ${current === null ? 'border-accent bg-accent-soft' : 'border-line'}`}>
          <span className="h-8 w-8 rounded-lg border border-black/10" style={{ background: target }} /> Leave this color as it is (for the background or chart lines)
        </button>
      )}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {list.map((yn) => (
          <button key={yn.id} type="button" onClick={() => onPick(yn.id)}
            className={`flex items-center gap-2 rounded-xl border p-2 text-left text-sm hover:border-accent ${current === yn.id ? 'border-accent bg-accent-soft' : 'border-line'} ${yn.qty === 0 ? 'opacity-50' : ''}`}>
            <Swatch yarn={yn} photo={photos[yn.id]} className={photos[yn.id] ? 'h-9 w-14' : 'h-9 w-9'} />
            <span className="leading-tight">{yn.name}{yn.qty === 0 && <span className="block text-xs text-muted">out of it</span>}</span>
          </button>
        ))}
        {list.length === 0 && <p className="col-span-full py-6 text-center text-muted">No yarn matches that.</p>}
      </div>
    </Modal>
  )
}
