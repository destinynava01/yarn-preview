import { useMemo, useRef, useState } from 'react'
import Fish, { Eye } from '../components/Fish'
import { Button, Card, Modal, Swatch, YarnPicker } from '../components/ui'
import { DEFAULT_DESIGN } from '../fish'
import { shrinkPhoto, uid } from '../store'

// The eyes you start with (from the photos of your fish). Add your own on the page.
export const STARTER_EYES = [
  { id: 'googly', name: 'Googly', kind: 'googly' },
  { id: 'black', name: 'Black', kind: 'bead', color: '#151515' },
  { id: 'pink', name: 'Pink', kind: 'bead', color: '#f3a6c4' },
  { id: 'gold', name: 'Gold', kind: 'bead', color: '#c98a2c' },
  { id: 'green', name: 'Green', kind: 'bead', color: '#1e8a3c' },
]

const PARTS = [
  ['top', 'Top', 'and the tail'],
  ['mid', 'Midbody', ''],
  ['belly', 'Belly', 'and the eye ring'],
]

// Design a fish: pick a yarn for each part and an eye, and see an estimate of how it'll come out
export default function FishPage({ design, setDesign, yarns, yarnPhotos, eyes, setEyes, addFish }) {
  const yarnsById = useMemo(() => Object.fromEntries(yarns.map((yn) => [yn.id, yn])), [yarns])
  const [picking, setPicking] = useState(null) // 'top' | 'mid' | 'belly'
  const [editingEye, setEditingEye] = useState(null)
  const [name, setName] = useState(null) // null = not saving
  const [notice, setNotice] = useState('')
  const svgRef = useRef(null)
  const d = { ...DEFAULT_DESIGN, ...design }
  const set = (changes) => setDesign({ ...d, ...changes })

  function surprise() {
    const pool = yarns.filter((yn) => yn.qty !== 0).sort(() => Math.random() - 0.5)
    set({ top: pool[0].id, mid: pool[1].id, belly: pool[2].id, eye: eyes[Math.floor(Math.random() * eyes.length)].id })
  }

  function download() {
    const svg = new XMLSerializer().serializeToString(svgRef.current)
    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas')
      c.width = 1920
      c.height = 960
      const ctx = c.getContext('2d')
      ctx.fillStyle = '#faf6f1'
      ctx.fillRect(0, 0, c.width, c.height)
      ctx.drawImage(img, 0, 0, c.width, c.height)
      c.toBlob((blob) => {
        const a = document.createElement('a')
        a.href = URL.createObjectURL(blob)
        a.download = `fish - ${[d.top, d.mid, d.belly].map((id) => yarnsById[id]?.name ?? '').join(', ')}.png`
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 1000)
      })
    }
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  }

  function save(e) {
    e.preventDefault()
    addFish({ id: uid(), name: name.trim() || `${yarnsById[d.mid]?.name ?? 'My'} fish`, design: d, created: Date.now() })
    setName(null)
    setNotice('Saved! Find it under Saved.')
    setTimeout(() => setNotice(''), 3000)
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="min-w-0">
        <h1 className="fade-up font-display text-4xl font-bold">Design a fish</h1>
        <p className="mt-1 text-muted">An estimate of how a fish would come out in your yarn.</p>
        <Card className="mt-4 bg-[radial-gradient(ellipse_at_center,#ffffff,#f1ebe3)] p-2!">
          <Fish design={d} yarnsById={yarnsById} eyes={eyes} svgRef={svgRef} className="block h-auto w-full" />
        </Card>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={() => setName('')}>💾 Save this fish</Button>
          <Button variant="outline" onClick={download}>⬇️ Download picture</Button>
          <Button variant="outline" onClick={surprise}>🎲 Surprise me</Button>
        </div>
        {name !== null && (
          <form onSubmit={save} className="mt-3 flex gap-2">
            <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Name this fish" aria-label="Name this fish"
              className="min-w-0 flex-1 rounded-full border border-line bg-card px-4 py-2 outline-none focus:border-accent" />
            <Button type="submit">Save</Button>
            <Button variant="quiet" onClick={() => setName(null)}>Cancel</Button>
          </form>
        )}
        {notice && <p className="mt-2 text-sm text-accent">{notice}</p>}
      </div>

      <div className="space-y-4">
        <Card>
          <h2 className="font-display text-xl font-bold">Yarn</h2>
          <ul className="mt-3 space-y-2">
            {PARTS.map(([part, label, extra]) => {
              const yarn = yarnsById[d[part]]
              return (
                <li key={part}>
                  <button type="button" onClick={() => setPicking(part)}
                    className="flex w-full items-center gap-3 rounded-xl border border-line bg-page p-2 text-left hover:border-accent">
                    <Swatch yarn={yarn} photo={yarnPhotos[d[part]]} className="h-11 w-16" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs text-muted">{label}{extra && ` ${extra}`}</span>
                      <span className="block truncate font-medium">{yarn?.name ?? 'Pick a yarn'}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
          <label className="mt-4 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={d.stripes} onChange={(e) => set({ stripes: e.target.checked })} /> Top-color stripes down the sides
          </label>
          <Slider label="How far the top comes down" value={d.topBand} min={0.15} max={0.9} step={0.05} onChange={(v) => set({ topBand: v })} />
          <Slider label="How far the belly comes up" value={d.bellyBand} min={0.15} max={0.9} step={0.05} onChange={(v) => set({ bellyBand: v })} />
        </Card>

        <Card>
          <h2 className="font-display text-xl font-bold">Eye</h2>
          <div className="mt-3 grid grid-cols-4 gap-2">
            {eyes.map((eye) => (
              <div key={eye.id} className="relative">
                <button type="button" onClick={() => set({ eye: eye.id })} title={eye.name}
                  className={`flex w-full flex-col items-center gap-1 rounded-xl border-2 p-2 text-xs ${d.eye === eye.id ? 'border-accent bg-accent-soft' : 'border-line hover:border-muted'}`}>
                  <svg viewBox="-16 -16 32 32" className="h-9 w-9"><Eye eye={eye} r={14} idPrefix={`pick${eye.id}`} /></svg>
                  <span className="w-full truncate text-center">{eye.name}</span>
                </button>
                <button type="button" onClick={() => setEditingEye(eye)} className="absolute right-1 top-1 rounded-full bg-card px-1 text-[10px] text-muted hover:text-accent" aria-label={`Edit ${eye.name}`}>✎</button>
              </div>
            ))}
            <button type="button" onClick={() => setEditingEye({ id: uid(), name: '', kind: 'bead', color: '#6b3f2a', isNew: true })}
              className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-line p-2 text-xs text-muted hover:border-accent hover:text-accent">
              <span className="text-xl">+</span>Add an eye
            </button>
          </div>
          <Slider label="Eye size" value={d.eyeSize} min={7} max={22} step={1} onChange={(v) => set({ eyeSize: v })} />
        </Card>
        <p className="px-1 text-xs text-muted">This is an estimate drawn from the shape of your fish, not a photo. Real yarn may look a little different, especially multicolor yarn.</p>
      </div>

      {picking && (
        <YarnPicker yarns={yarns} photos={yarnPhotos} target={yarnsById[d[picking]]?.colors[0] ?? '#cccccc'} current={d[picking]} allowLeave={false}
          onClose={() => setPicking(null)} onPick={(id) => { set({ [picking]: id }); setPicking(null) }} />
      )}
      {editingEye && (
        <EyeEditor eye={editingEye} canRemove={!editingEye.isNew && eyes.length > 1} onClose={() => setEditingEye(null)}
          onSave={(eye) => {
            const { isNew, ...clean } = eye
            setEyes(isNew ? [...eyes, clean] : eyes.map((e) => (e.id === clean.id ? clean : e)))
            set({ eye: clean.id })
            setEditingEye(null)
          }}
          onRemove={(id) => {
            const rest = eyes.filter((e) => e.id !== id)
            setEyes(rest)
            if (d.eye === id) set({ eye: rest[0].id })
            setEditingEye(null)
          }} />
      )}
    </div>
  )
}

function Slider({ label, value, min, max, step, onChange }) {
  return (
    <label className="mt-3 block text-sm">{label}
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-[var(--color-accent)]" />
    </label>
  )
}

// Add or change an eye: a colored safety eye or bead, a googly eye, or a photo of your own eye
function EyeEditor({ eye, canRemove, onSave, onRemove, onClose }) {
  const [draft, setDraft] = useState(eye)
  const [error, setError] = useState('')
  const fileRef = useRef(null)
  const set = (changes) => setDraft((e) => ({ ...e, ...changes }))

  async function takeEyePhoto(file) {
    if (!file) return
    try {
      set({ kind: 'photo', photo: await shrinkPhoto(file, 200, { square: true, type: 'image/png' }) })
      setError('')
    } catch (e) { setError(e.message) }
  }

  return (
    <Modal title={eye.isNew ? 'Add an eye' : 'Edit eye'} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); onSave({ ...draft, name: draft.name.trim() || 'My eye' }) }} className="space-y-4">
        <div className="flex justify-center"><svg viewBox="-30 -30 60 60" className="h-24 w-24"><Eye eye={draft} r={26} idPrefix="editor" /></svg></div>
        <label className="block text-sm font-medium">Name
          <input autoFocus value={draft.name} onChange={(e) => set({ name: e.target.value })} placeholder="Brown 12mm"
            className="mt-1 w-full rounded-xl border border-line bg-page px-3 py-2 font-normal outline-none focus:border-accent" />
        </label>
        <div className="grid grid-cols-3 gap-2 text-sm">
          {[['bead', 'Safety eye / bead'], ['googly', 'Googly'], ['photo', 'My photo']].map(([k, label]) => (
            <button key={k} type="button" onClick={() => (k === 'photo' && !draft.photo ? fileRef.current.click() : set({ kind: k }))}
              className={`rounded-xl border p-2 ${draft.kind === k ? 'border-accent bg-accent-soft' : 'border-line'}`}>{label}</button>
          ))}
        </div>
        {draft.kind === 'bead' && (
          <label className="flex items-center gap-3 text-sm">Color
            <input type="color" value={draft.color ?? '#151515'} onChange={(e) => set({ color: e.target.value })} className="h-10 w-14 cursor-pointer rounded-lg border-0 bg-transparent" />
          </label>
        )}
        {draft.kind === 'photo' && (
          <div className="text-sm">
            <Button variant="outline" onClick={() => fileRef.current.click()}>📷 {draft.photo ? 'Use a different photo' : 'Choose a photo'}</Button>
            <p className="mt-1 text-xs text-muted">A close-up of the eye works best. The middle of the photo is used, cut into a circle.</p>
          </div>
        )}
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { takeEyePhoto(e.target.files[0]); e.target.value = '' }} />
        {error && <p className="text-sm text-accent">{error}</p>}
        <div className="flex gap-2 pt-2">
          <Button type="submit">Save</Button>
          <Button variant="quiet" onClick={onClose}>Cancel</Button>
          {canRemove && <Button variant="quiet" className="ml-auto" onClick={() => confirm(`Remove the ${draft.name} eye?`) && onRemove(eye.id)}>Remove</Button>}
        </div>
      </form>
    </Modal>
  )
}
