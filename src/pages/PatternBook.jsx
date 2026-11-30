import { useMemo, useRef, useState } from 'react'
import { Button, Card, Modal, Swatch, YarnPicker } from '../components/ui'
import { PATTERNS, patternById } from '../patterns'
import { Bead } from '../patterns/paint'
import { shrinkPhoto, uid } from '../store'

// The pattern book: pick a pattern, choose a yarn for each part and an eye, and see an estimate of how it
// would come out. `designs` keeps your current choices for every pattern.
export default function PatternBook({ current, setCurrent, designs, setDesigns, yarns, yarnPhotos, eyes, setEyes, addDesign }) {
  const pattern = patternById(current)
  const { Art } = pattern
  const yarnsById = useMemo(() => Object.fromEntries(yarns.map((yn) => [yn.id, yn])), [yarns])
  const [picking, setPicking] = useState(null) // which part the yarn picker is open for
  const [editingEye, setEditingEye] = useState(null)
  const [name, setName] = useState(null) // null = not saving
  const [notice, setNotice] = useState('')
  const svgRef = useRef(null)
  const d = { ...pattern.defaults, ...designs[pattern.id] }
  const set = (changes) => setDesigns((prev) => ({ ...prev, [pattern.id]: { ...pattern.defaults, ...prev[pattern.id], ...changes } }))

  function surprise() {
    const pool = yarns.filter((yn) => yn.qty !== 0).sort(() => Math.random() - 0.5)
    const picks = Object.fromEntries(pattern.parts.map(([part], i) => [part, pool[i % pool.length].id]))
    set({ ...picks, eye: eyes[Math.floor(Math.random() * eyes.length)].id })
  }

  function download() {
    const svg = new XMLSerializer().serializeToString(svgRef.current)
    const [, , w, h] = pattern.viewBox.split(' ').map(Number)
    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas')
      c.width = w * 3
      c.height = h * 3
      const ctx = c.getContext('2d')
      ctx.fillStyle = '#faf6f1'
      ctx.fillRect(0, 0, c.width, c.height)
      ctx.drawImage(img, 0, 0, c.width, c.height)
      c.toBlob((blob) => {
        const a = document.createElement('a')
        a.href = URL.createObjectURL(blob)
        a.download = `${pattern.name} - ${pattern.parts.map(([part]) => yarnsById[d[part]]?.name ?? '').join(', ')}.png`
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 1000)
      })
    }
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  }

  function save(e) {
    e.preventDefault()
    addDesign({ id: uid(), pattern: pattern.id, name: name.trim() || `${yarnsById[d[pattern.parts[0][0]]]?.name ?? 'My'} ${pattern.name.toLowerCase()}`, design: d, created: Date.now() })
    setName(null)
    setNotice('Saved! Find it under Saved.')
    setTimeout(() => setNotice(''), 3000)
  }

  return (
    <>
      <header className="fade-up">
        <h1 className="font-display text-4xl font-bold">Pattern book</h1>
        <p className="mt-1 text-muted">Pick a pattern, then try it in your yarn and eyes. It&apos;s an estimate of how it would come out.</p>
      </header>

      {/* the patterns */}
      <div className="mt-4 flex gap-3 overflow-x-auto pb-2">
        {PATTERNS.map((p) => (
          <button key={p.id} type="button" onClick={() => setCurrent(p.id)}
            className={`flex w-36 shrink-0 flex-col items-center rounded-2xl border-2 bg-card p-2 ${p.id === pattern.id ? 'border-accent' : 'border-line hover:border-muted'}`}>
            <p.Art design={{ ...p.defaults, ...designs[p.id] }} yarnsById={yarnsById} eyes={eyes} className="h-20 w-full" />
            <span className="mt-1 text-sm font-medium">{p.name}</span>
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0">
          <Card className="flex justify-center bg-[radial-gradient(ellipse_at_center,#ffffff,#f1ebe3)] p-2!">
            <Art design={d} yarnsById={yarnsById} eyes={eyes} svgRef={svgRef} className="block h-auto max-h-[64dvh] w-full" />
          </Card>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={() => setName('')}>💾 Save this {pattern.name.toLowerCase()}</Button>
            <Button variant="outline" onClick={download}>⬇️ Download picture</Button>
            <Button variant="outline" onClick={surprise}>🎲 Surprise me</Button>
            <Button variant="quiet" onClick={() => set(pattern.defaults)}>Start over</Button>
          </div>
          {name !== null && (
            <form onSubmit={save} className="mt-3 flex gap-2">
              <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={`Name this ${pattern.name.toLowerCase()}`} aria-label="Name it"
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
              {pattern.parts.map(([part, label, note]) => {
                const yarn = yarnsById[d[part]]
                return (
                  <li key={part}>
                    <button type="button" onClick={() => setPicking(part)}
                      className="flex w-full items-center gap-3 rounded-xl border border-line bg-page p-2 text-left hover:border-accent">
                      <Swatch yarn={yarn} photo={yarnPhotos[d[part]]} className="h-11 w-16" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs text-muted">{label}{note && ` · ${note}`}</span>
                        <span className="block truncate font-medium">{yarn?.name ?? 'Pick a yarn'}</span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
            {(pattern.toggles ?? []).map(([key, label]) => (
              <label key={key} className="mt-4 flex items-center gap-2 text-sm">
                <input type="checkbox" checked={Boolean(d[key])} onChange={(e) => set({ [key]: e.target.checked })} /> {label}
              </label>
            ))}
            {(pattern.sliders ?? []).map(([key, label, min, max, step]) => (
              <Slider key={key} label={label} value={d[key]} min={min} max={max} step={step} onChange={(v) => set({ [key]: v })} />
            ))}
          </Card>

          <Card>
            <h2 className="font-display text-xl font-bold">{pattern.eyes === 1 ? 'Eye' : 'Eyes'}</h2>
            <div className="mt-3 grid grid-cols-4 gap-2">
              {eyes.map((eye) => (
                <div key={eye.id} className="relative">
                  <button type="button" onClick={() => set({ eye: eye.id })} title={eye.few ? `${eye.name} (only a few)` : eye.name}
                    className={`flex w-full flex-col items-center gap-1 rounded-xl border-2 p-2 text-xs ${d.eye === eye.id ? 'border-accent bg-accent-soft' : 'border-line hover:border-muted'}`}>
                    <svg viewBox="-16 -16 32 32" className="h-8 w-8"><Bead eye={eye} r={13} uid={`pick${eye.id}`} /></svg>
                    <span className="w-full truncate text-center leading-tight">{eye.name}</span>
                    {eye.few && <span className="-mt-0.5 text-[10px] text-accent">only a few</span>}
                  </button>
                  <button type="button" onClick={() => setEditingEye(eye)} className="absolute right-1 top-1 rounded-full bg-card px-1 text-[10px] text-muted hover:text-accent" aria-label={`Edit ${eye.name}`}>✎</button>
                </div>
              ))}
              <button type="button" onClick={() => setEditingEye({ id: uid(), name: '', kind: 'bead', color: '#6b3f2a', finish: 'glossy', isNew: true })}
                className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-line p-2 text-xs text-muted hover:border-accent hover:text-accent">
                <span className="text-xl">+</span>Add an eye
              </button>
            </div>
            <Slider label="Eye size" value={d.eyeSize} min={5} max={24} step={1} onChange={(v) => set({ eyeSize: v })} />
          </Card>
        </div>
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
    </>
  )
}

function Slider({ label, value, min, max, step, onChange }) {
  return (
    <label className="mt-3 block text-sm">{label}
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-[var(--color-accent)]" />
    </label>
  )
}

// Add or change an eye: a safety eye in a color and finish, or a photo of your own eye
function EyeEditor({ eye, canRemove, onSave, onRemove, onClose }) {
  const [draft, setDraft] = useState(eye.kind === 'googly' ? { ...eye, kind: 'bead' } : eye)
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
        <div className="flex justify-center"><svg viewBox="-30 -30 60 60" className="h-24 w-24"><Bead eye={draft} r={26} uid="editor" /></svg></div>
        <label className="block text-sm font-medium">Name
          <input autoFocus value={draft.name} onChange={(e) => set({ name: e.target.value })} placeholder="Teal 12mm"
            className="mt-1 w-full rounded-xl border border-line bg-page px-3 py-2 font-normal outline-none focus:border-accent" />
        </label>
        <div className="grid grid-cols-2 gap-2 text-sm">
          {[['bead', 'Safety eye'], ['photo', 'My photo of it']].map(([k, label]) => (
            <button key={k} type="button" onClick={() => (k === 'photo' && !draft.photo ? fileRef.current.click() : set({ kind: k }))}
              className={`rounded-xl border p-2 ${draft.kind === k ? 'border-accent bg-accent-soft' : 'border-line'}`}>{label}</button>
          ))}
        </div>
        {draft.kind === 'bead' && (
          <>
            <label className="flex items-center gap-3 text-sm">Color
              <input type="color" value={draft.color ?? '#151515'} onChange={(e) => set({ color: e.target.value })} className="h-10 w-14 cursor-pointer rounded-lg border-0 bg-transparent" />
            </label>
            <div className="grid grid-cols-3 gap-2 text-sm">
              {[['glossy', 'Shiny'], ['clear', 'See-through'], ['metallic', 'Metallic']].map(([f, label]) => (
                <button key={f} type="button" onClick={() => set({ finish: f })}
                  className={`rounded-xl border p-2 ${(draft.finish ?? 'glossy') === f ? 'border-accent bg-accent-soft' : 'border-line'}`}>{label}</button>
              ))}
            </div>
          </>
        )}
        {draft.kind === 'photo' && (
          <div className="text-sm">
            <Button variant="outline" onClick={() => fileRef.current.click()}>📷 {draft.photo ? 'Use a different photo' : 'Choose a photo'}</Button>
            <p className="mt-1 text-xs text-muted">A close-up of the eye works best. The middle of the photo is used, cut into a circle.</p>
          </div>
        )}
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(draft.few)} onChange={(e) => set({ few: e.target.checked })} /> I only have a few of these</label>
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
