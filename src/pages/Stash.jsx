import { useEffect, useMemo, useRef, useState } from 'react'
import { rgbToHex, swatchBackground } from '../color'
import { shrinkPhoto, uid } from '../store'
import { STARTER_YARNS } from '../yarns'
import { Button, Card, Modal, Swatch } from '../components/ui'

const STYLES = [
  ['solid', 'Solid', 'one color'],
  ['variegated', 'Multicolor', 'changes color every few stitches'],
  ['stripe', 'Self-striping', 'wide bands of color'],
  ['ombre', 'Ombre', 'a slow fade from one color to the next'],
  ['speckle', 'Speckled', 'one main color (the first) with little flecks'],
]

// Your yarn: every skein as a swatch. Click one to fix its colors, count or name.
export default function Stash({ yarns, setYarns, yarnPhotos, setYarnPhoto }) {
  const [search, setSearch] = useState('')
  const photoInput = useRef(null)
  const [photoFor, setPhotoFor] = useState(null) // which yarn the next chosen photo belongs to
  const askPhoto = (id) => { setPhotoFor(id); photoInput.current.click() }
  async function takePhoto(file) {
    if (!file || !photoFor) return
    try { setYarnPhoto(photoFor, await shrinkPhoto(file)) } catch (e) { alert(e.message) }
  }
  const [filter, setFilter] = useState('all')
  const [editing, setEditing] = useState(null) // a copy of the yarn being edited

  const list = useMemo(() => yarns.filter((yn) => {
    if (!yn.name.toLowerCase().includes(search.toLowerCase())) return false
    if (filter === 'stock') return yn.qty !== 0
    if (filter === 'out') return yn.qty === 0
    if (filter === 'multi') return yn.colors.length > 1
    if (filter === 'sparkle') return yn.sparkle
    if (filter === 'guessed') return yn.guessed
    return true
  }), [yarns, search, filter])
  const guessedCount = yarns.filter((yn) => yn.guessed).length

  const setQty = (id, qty) => setYarns(yarns.map((yn) => (yn.id === id ? { ...yn, qty } : yn)))
  function save(edited) {
    setYarns(yarns.some((yn) => yn.id === edited.id) ? yarns.map((yn) => (yn.id === edited.id ? edited : yn)) : [...yarns, edited])
    setEditing(null)
  }
  function remove(id) {
    setYarns(yarns.filter((yn) => yn.id !== id))
    setEditing(null)
  }

  return (
    <>
      <header className="fade-up flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-bold">My yarn</h1>
          <p className="mt-1 text-muted">{yarns.length} yarns · {yarns.filter((yn) => yn.qty > 0).reduce((s, yn) => s + yn.qty, 0)} skeins counted</p>
        </div>
        <Button onClick={() => setEditing({ id: uid(), name: '', brand: 'I Love This Yarn', colors: ['#cc8899'], style: 'solid', sparkle: false, qty: 1, guessed: false })}>+ Add a yarn</Button>
      </header>

      {guessedCount > 0 && (
        <p className="mt-4 rounded-2xl bg-accent-soft px-4 py-3 text-sm">
          🎨 {guessedCount} yarns still have <b>estimated</b> colors, guessed from their names. Add your photo of the skein (the 📷 half of the card), then open the yarn and click your photo to take its real color.
        </p>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search" aria-label="Search your yarn"
          className="w-full rounded-full border border-line bg-card px-4 py-2 outline-none focus:border-accent sm:w-56" />
        {[['all', 'All'], ['stock', 'Have it'], ['out', 'Out of it'], ['multi', 'Multicolor'], ['sparkle', 'Sparkle'], ['guessed', 'Estimated colors']].map(([f, label]) => (
          <button key={f} type="button" onClick={() => setFilter(f)}
            className={`rounded-full border px-3 py-1 text-sm ${filter === f ? 'border-accent bg-accent text-white' : 'border-line bg-card text-muted hover:text-ink'}`}>{label}</button>
        ))}
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {list.map((yn) => (
          <Card key={yn.id} className={`flex flex-col p-0! overflow-hidden ${yn.qty === 0 ? 'opacity-55' : ''}`}>
            {/* half the site's color, half your photo of the skein */}
            <div className="flex h-24">
              <button type="button" onClick={() => setEditing({ ...yn })} className="w-1/2" style={{ background: swatchBackground(yn) }} aria-label={`Edit ${yn.name}`} />
              {yarnPhotos[yn.id]
                ? <button type="button" onClick={() => setEditing({ ...yn })} className="w-1/2" aria-label={`Edit ${yn.name}`}><img src={yarnPhotos[yn.id]} alt={`My ${yn.name}`} className="h-full w-full object-cover" /></button>
                : <button type="button" onClick={() => askPhoto(yn.id)} className="flex w-1/2 flex-col items-center justify-center gap-1 border-l border-dashed border-line bg-page text-xs text-muted hover:text-accent"><span className="text-lg">📷</span>Add your photo</button>}
            </div>
            <button type="button" onClick={() => setEditing({ ...yn })} className="text-left">
              <span className="block px-3 pt-2 font-medium leading-tight">{yn.name}</span>
              <span className="block px-3 text-xs text-muted">{yn.guessed ? 'estimated color · ' : ''}{STYLES.find((s) => s[0] === yn.style)?.[1]}{yn.sparkle ? ' · sparkle' : ''}</span>
            </button>
            <div className="mt-auto flex items-center justify-between px-3 py-2 text-sm">
              <button type="button" onClick={() => setQty(yn.id, Math.max(0, (yn.qty ?? 1) - 1))} className="h-7 w-7 rounded-full border border-line hover:border-accent" aria-label={`One less ${yn.name}`}>−</button>
              <span className="text-muted">{yn.qty === null ? 'how many?' : yn.qty === 0 ? 'out of it' : `${yn.qty} skein${yn.qty === 1 ? '' : 's'}`}</span>
              <button type="button" onClick={() => setQty(yn.id, (yn.qty ?? 0) + 1)} className="h-7 w-7 rounded-full border border-line hover:border-accent" aria-label={`One more ${yn.name}`}>+</button>
            </div>
          </Card>
        ))}
      </div>
      {list.length === 0 && <p className="py-10 text-center text-muted">No yarn matches that.</p>}

      <p className="mt-10 text-center text-xs text-muted">
        Want the original list back? <button type="button" className="underline hover:text-accent" onClick={() => confirm('Put back the starting yarn list? Your color edits and counts will be lost.') && setYarns(STARTER_YARNS)}>Start over</button>
      </p>

      <input ref={photoInput} type="file" accept="image/*" className="hidden" onChange={(e) => { takePhoto(e.target.files[0]); e.target.value = '' }} />
      {editing && <YarnEditor yarn={editing} isNew={!yarns.some((yn) => yn.id === editing.id)} onSave={save} onRemove={remove} onClose={() => setEditing(null)}
        photo={yarnPhotos[editing.id]} onPhoto={(dataUrl) => setYarnPhoto(editing.id, dataUrl)} />}
    </>
  )
}

function YarnEditor({ yarn, isNew, onSave, onRemove, onClose, photo, onPhoto }) {
  const [draft, setDraft] = useState(yarn)
  const [pickingFor, setPickingFor] = useState(0) // which color "Pick from a photo" sets
  const set = (changes) => setDraft((d) => ({ ...d, ...changes }))
  const setColor = (i, hex) => set({ colors: draft.colors.map((c, k) => (k === i ? hex : c)), guessed: false })

  return (
    <Modal title={isNew ? 'Add a yarn' : 'Edit yarn'} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (draft.name.trim()) onSave({ ...draft, name: draft.name.trim() }) }} className="space-y-4">
        <Swatch yarn={draft} photo={photo} className="h-24 w-full" />
        <label className="block text-sm font-medium">Name
          <input autoFocus={isNew} value={draft.name} onChange={(e) => set({ name: e.target.value })} required
            className="mt-1 w-full rounded-xl border border-line bg-page px-3 py-2 font-normal outline-none focus:border-accent" />
        </label>
        <label className="block text-sm font-medium">Brand
          <input value={draft.brand} onChange={(e) => set({ brand: e.target.value })}
            className="mt-1 w-full rounded-xl border border-line bg-page px-3 py-2 font-normal outline-none focus:border-accent" />
        </label>

        <fieldset>
          <legend className="text-sm font-medium">Kind</legend>
          <div className="mt-1 grid grid-cols-2 gap-2">
            {STYLES.map(([s, label, hint]) => (
              <button key={s} type="button" onClick={() => set({ style: s, colors: s !== 'solid' && draft.colors.length < 2 ? [...draft.colors, '#ffffff'] : draft.colors })}
                className={`rounded-xl border p-2 text-left text-sm ${draft.style === s ? 'border-accent bg-accent-soft' : 'border-line'}`}>
                <b>{label}</b><span className="block text-xs text-muted">{hint}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-sm font-medium">Colors {draft.guessed && <span className="font-normal text-accent">(estimated from the name)</span>}</legend>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {(draft.style === 'solid' ? draft.colors.slice(0, 1) : draft.colors).map((c, i) => (
              <span key={i} className={`flex items-center gap-1 rounded-xl border p-1 ${pickingFor === i ? 'border-accent' : 'border-line'}`} onClick={() => setPickingFor(i)}>
                <input type="color" value={c} onChange={(e) => setColor(i, e.target.value)} className="h-9 w-10 cursor-pointer rounded-lg border-0 bg-transparent" aria-label={`Color ${i + 1}`} />
                {draft.style !== 'solid' && draft.colors.length > 2 && (
                  <button type="button" onClick={() => set({ colors: draft.colors.filter((_, k) => k !== i) })} className="px-1 text-muted hover:text-accent" aria-label={`Remove color ${i + 1}`}>✕</button>
                )}
              </span>
            ))}
            {draft.style !== 'solid' && draft.colors.length < 6 && (
              <Button variant="outline" className="py-1!" onClick={() => set({ colors: [...draft.colors, draft.colors.at(-1)] })}>+ color</Button>
            )}
          </div>
          <PhotoPicker src={photo} onNewPhoto={onPhoto} onPick={(hex) => setColor(Math.min(pickingFor, draft.colors.length - 1), hex)}
            label={draft.style === 'solid' ? 'the color' : `color ${pickingFor + 1} (click a color above to switch)`} />
        </fieldset>

        {draft.link && <a href={draft.link} target="_blank" rel="noreferrer" className="block text-sm text-accent underline">See this yarn at the store ↗</a>}
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.sparkle} onChange={(e) => set({ sparkle: e.target.checked })} /> ✨ Sparkle</label>
        <label className="flex items-center gap-2 text-sm">How many skeins
          <input type="number" min="0" value={draft.qty ?? ''} onChange={(e) => set({ qty: e.target.value === '' ? null : Math.max(0, Number(e.target.value)) })}
            className="w-20 rounded-xl border border-line bg-page px-3 py-1 outline-none focus:border-accent" />
        </label>

        <div className="flex gap-2 pt-2">
          <Button type="submit">Save</Button>
          <Button variant="quiet" onClick={onClose}>Cancel</Button>
          {!isNew && <Button variant="quiet" className="ml-auto" onClick={() => confirm(`Remove ${yarn.name} from your yarn?`) && onRemove(yarn.id)}>Remove</Button>}
        </div>
      </form>
    </Modal>
  )
}

// Your photo of the skein: shown next to the site's color on the card, and here you can click it to take a
// color from it (averaged over a small spot, so one shadowy stitch doesn't throw it off)
function PhotoPicker({ src, onNewPhoto, onPick, label }) {
  const canvasRef = useRef(null)
  const fileRef = useRef(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!src) return
    const img = new Image()
    img.onload = () => {
      const c = canvasRef.current
      if (!c) return
      c.width = img.width
      c.height = img.height
      c.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0)
    }
    img.src = src
  }, [src])

  async function load(file) {
    if (!file) return
    try { onNewPhoto(await shrinkPhoto(file)); setError('') } catch (e) { setError(e.message) }
  }
  function pick(e) {
    const c = canvasRef.current
    const r = c.getBoundingClientRect()
    const x = Math.round(((e.clientX - r.left) / r.width) * c.width)
    const y = Math.round(((e.clientY - r.top) / r.height) * c.height)
    const s = 3
    const d = c.getContext('2d').getImageData(Math.max(0, x - s), Math.max(0, y - s), s * 2 + 1, s * 2 + 1).data
    const sum = [0, 0, 0]
    for (let i = 0; i < d.length; i += 4) { sum[0] += d[i]; sum[1] += d[i + 1]; sum[2] += d[i + 2] }
    const n = d.length / 4
    onPick(rgbToHex(sum.map((v) => v / n)))
  }

  return (
    <div className="mt-3">
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { load(e.target.files[0]); e.target.value = '' }} />
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" className="py-1!" onClick={() => fileRef.current.click()}>📷 {src ? 'Replace my photo' : 'Add my photo of this yarn'}</Button>
        {src && <Button variant="quiet" className="py-1!" onClick={() => confirm('Remove your photo of this yarn?') && onNewPhoto(null)}>Remove photo</Button>}
      </div>
      {error && <p className="mt-1 text-xs text-accent">{error}</p>}
      <canvas ref={canvasRef} onClick={pick} className={`mt-2 max-h-72 max-w-full cursor-crosshair rounded-xl ${src ? '' : 'hidden'}`} />
      {src && <p className="mt-1 text-xs text-muted">Click the yarn in your photo to set {label}. Your photo is saved right away.</p>}
    </div>
  )
}
