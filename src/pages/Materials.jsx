import { useState } from 'react'
import { Button, Modal } from '../components/ui'
import MaterialIcon from '../components/MaterialIcon'
import { KINDS, asEye, kindOf } from '../materials'
import { forgetFile, keepFile, uid } from '../store'
import { eyePhoto } from '../eyes'

// Materials: your craft drawer. Safety eyes get a box of their own (the Picture tool uses them); everything else
// (beads, pearls, marbles, hair clips, ...) is sorted into boxes by where you got it: Michaels, Amazon, and so on.
// Each compartment is one material, with how many you have.
const STORES = ['Michaels', 'Amazon', 'Hobby Lobby', 'Walmart', 'Joann', 'Etsy', 'Temu'] // suggestions for "where from"
const storeKey = (m) => (m.store ?? '').trim().toLowerCase()

export default function Materials({ eyes, setEyes, materials, setMaterials }) {
  const [editing, setEditing] = useState(null) // { item, isNew }
  const [search, setSearch] = useState('')
  const match = (m) => !search || `${m.name} ${m.size ?? ''} ${m.notes ?? ''} ${m.store ?? ''} ${kindOf(m.kind).label}`.toLowerCase().includes(search.toLowerCase())

  // the boxes: safety eyes, then one per store (biggest first), then the ones with no store yet
  const stores = []
  for (const m of materials) {
    const key = storeKey(m)
    const box = stores.find((b) => b.key === key)
    if (box) box.items.push(m)
    else stores.push({ key, name: (m.store ?? '').trim(), items: [m] })
  }
  stores.sort((a, b) => (!a.key) - (!b.key) || b.items.length - a.items.length)
  const blankEye = () => asEye({ id: uid(), name: '', kind: 'bead', color: '#4b2513', finish: 'glossy', size: '', qty: null })
  const blank = (store = '') => ({ id: uid(), kind: 'bead', name: '', store, color: '#c9a27a', size: '', qty: null, link: null, notes: '' })
  const boxes = [
    { key: 'eyes', label: 'Safety eyes', items: eyes.map(asEye), add: blankEye, addLabel: '+ Add safety eye' },
    ...stores.map((b) => ({ key: `store:${b.key}`, label: b.key ? `From ${b.name}` : 'Not sure where from', items: b.items, add: () => blank(b.name), addLabel: '+ Add' })),
  ]
  const allStores = [...new Set([...STORES, ...stores.map((b) => b.name).filter(Boolean)])]

  function save(item, close = true) {
    const { isEye, ...clean } = item
    if (isEye) setEyes((prev) => (prev.some((e) => e.id === clean.id) ? prev.map((e) => (e.id === clean.id ? clean : e)) : [...prev, clean]))
    else setMaterials((prev) => (prev.some((m) => m.id === clean.id) ? prev.map((m) => (m.id === clean.id ? clean : m)) : [...prev, clean]))
    if (close) setEditing(null)
  }
  function remove(item) {
    if (!confirm(`Remove ${item.name}?`)) return
    if (item.isEye) setEyes((prev) => prev.filter((e) => e.id !== item.id))
    else {
      setMaterials((prev) => prev.filter((m) => m.id !== item.id))
      if (item.photoId) forgetFile(item.photoId).catch(() => {})
    }
    setEditing(null)
  }
  const setQty = (item, qty) => save({ ...item, qty: Math.max(0, qty) }, false)

  return (
    <>
      <header className="fade-up flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-bold">Materials</h1>
          <p className="mt-1 text-muted">Your craft drawer: safety eyes, and everything else by where you got it.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search" aria-label="Search your materials"
            className="w-full rounded-full border border-line bg-card px-4 py-2 outline-none focus:border-accent sm:w-56" />
          <Button onClick={() => setEditing({ item: blank(), isNew: true })}>+ Add a material</Button>
        </div>
      </header>

      <div className="mt-6 space-y-8">
        {boxes.map((box) => {
          const items = box.items.filter(match)
          if (search && !items.length) return null
          return (
            <section key={box.key} className="rounded-2xl bg-[#8a5a33] p-2.5 shadow-[0_6px_18px_rgba(80,50,20,0.18)]">
              <div className="flex items-center justify-between px-2 pb-2">
                <h2 className="rotate-[-1deg] rounded-sm bg-[#f3e6b6] px-3 py-0.5 font-hand text-2xl text-[#5a3a1e] shadow-sm">{box.label}</h2>
                <button type="button" onClick={() => setEditing({ item: box.add(), isNew: true })}
                  className="rounded-full bg-card/90 px-3 py-1 text-sm hover:bg-card hover:text-accent">{box.addLabel}</button>
              </div>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-1.5 rounded-xl bg-[#6d4424] p-1.5">
                {items.map((m) => <Compartment key={m.id} m={m} onEdit={() => setEditing({ item: m, isNew: false })} onQty={(q) => setQty(m, q)} />)}
              </div>
            </section>
          )
        })}
        {!materials.length && !search && (
          <button type="button" onClick={() => setEditing({ item: blank(), isNew: true })}
            className="block w-full rounded-2xl border-2 border-dashed border-[#c9b08a] py-10 text-center font-hand text-2xl text-muted hover:border-accent hover:text-accent">
            Add your beads, pearls, marbles, hair clips... They get sorted by where you got them.
          </button>
        )}
      </div>

      <datalist id="material-stores">{allStores.map((st) => <option key={st} value={st} />)}</datalist>
      {editing && <MaterialEditor item={editing.item} isNew={editing.isNew} onSave={save} onRemove={remove} onClose={() => setEditing(null)} />}
    </>
  )
}

// One compartment: the material, its size, and how many you have
function Compartment({ m, onEdit, onQty }) {
  return (
    <div className={`flex flex-col items-center rounded-lg bg-[#efe2cf] px-2 pb-2 pt-3 text-center shadow-[inset_0_3px_8px_rgba(80,50,20,0.35)] ${m.qty === 0 ? 'opacity-55' : ''}`}>
      <button type="button" onClick={onEdit} className="flex w-full flex-col items-center transition hover:-translate-y-0.5" aria-label={`Edit ${m.name}`}>
        <MaterialIcon item={m} size={44} />
        <span className="mt-1 w-full truncate font-hand text-xl leading-none">{m.name}</span>
      </button>
      <span className="text-[11px] text-muted">{[m.size, m.few && 'only a few'].filter(Boolean).join(' \u00b7 ') || '\u00a0'}</span>
      <div className="mt-1 flex w-full items-center justify-between text-xs">
        <button type="button" onClick={() => onQty((m.qty ?? 1) - 1)} className="h-5 w-5 rounded-full border border-[#c9b08a] leading-none hover:border-accent" aria-label={`One less ${m.name}`}>{'\u2212'}</button>
        <span className="text-muted">{m.qty == null ? 'how many?' : m.qty === 0 ? 'out' : `\u00d7${m.qty}`}</span>
        <button type="button" onClick={() => onQty((m.qty ?? 0) + 1)} className="h-5 w-5 rounded-full border border-[#c9b08a] leading-none hover:border-accent" aria-label={`One more ${m.name}`}>+</button>
      </div>
    </div>
  )
}

const FINISHES = [['glossy', 'Glossy'], ['clear', 'Clear (see-through)'], ['metallic', 'Metallic']]
const field = 'mt-1 w-full rounded-xl border border-line bg-page px-3 py-2 font-normal outline-none focus:border-accent'

function MaterialEditor({ item, isNew, onSave, onRemove, onClose }) {
  const [draft, setDraft] = useState(item)
  const [busy, setBusy] = useState(false)
  const set = (changes) => setDraft((d) => ({ ...d, ...changes }))
  const isEye = draft.isEye
  const k = isEye ? KINDS[0] : KINDS.find((x) => x.id === draft.kind) ?? KINDS.at(-1)

  async function takePhoto(file) {
    if (!file) return
    setBusy(true)
    try {
      if (isEye) set({ kind: 'photo', photo: await eyePhoto(file), zoom: 1 }) // cut tight around the eye, then shown as a circle
      else {
        const old = draft.photoId
        set({ photoId: await keepFile(file, { photo: true }) })
        if (old && old !== item.photoId) forgetFile(old).catch(() => {})
      }
    } catch (e) { alert(e.message) } finally { setBusy(false) }
  }
  const hasPhoto = isEye ? draft.kind === 'photo' : Boolean(draft.photoId)

  return (
    <Modal title={isNew ? (isEye ? 'Add a safety eye' : 'Add a material') : `Edit ${draft.name || k.one}`} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (draft.name.trim()) onSave({ ...draft, name: draft.name.trim() }) }} className="space-y-4">
        <div className="flex items-center gap-4">
          <span className="flex h-20 w-20 items-center justify-center rounded-2xl bg-[#efe2cf] shadow-[inset_0_3px_8px_rgba(80,50,20,0.3)]"><MaterialIcon item={draft} size={60} /></span>
          <div className="flex flex-col gap-1 text-sm">
            <label className="cursor-pointer text-accent underline">{hasPhoto ? 'Change photo' : '📷 Add a photo of it'}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => { takePhoto(e.target.files[0]); e.target.value = '' }} />
            </label>
            {hasPhoto && <button type="button" className="text-left text-muted hover:text-accent" onClick={() => set(isEye ? { kind: 'bead', photo: undefined } : { photoId: null })}>Use the drawing instead</button>}
            {busy && <span className="text-muted">Adding…</span>}
          </div>
        </div>
        <label className="block text-sm font-medium">Name
          <input autoFocus={isNew} required value={draft.name} onChange={(e) => set({ name: e.target.value })} placeholder={isEye ? 'Black' : 'Gold star beads'} className={field} />
        </label>
        {!isEye && (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-medium">Where from
              <input value={draft.store ?? ''} onChange={(e) => set({ store: e.target.value })} list="material-stores" placeholder="Michaels" className={field} />
            </label>
            <label className="block text-sm font-medium">What it is <span className="font-normal text-muted">(for its picture)</span>
              <select value={draft.kind} onChange={(e) => set({ kind: e.target.value })} className={field}>
                {KINDS.slice(1).map((x) => <option key={x.id} value={x.id}>{x.one[0].toUpperCase() + x.one.slice(1)}</option>)}
              </select>
            </label>
          </div>
        )}
        <div className="flex flex-wrap gap-4">
          {isEye ? (
            <label className="text-sm font-medium">Color
              <input type="color" value={draft.color || '#c9a27a'} onChange={(e) => set({ color: e.target.value })} className="mt-1 block h-10 w-14 cursor-pointer rounded-lg border border-line bg-page" />
            </label>
          ) : (
            <fieldset className="text-sm font-medium">
              <legend>{(draft.colors?.length ?? 1) > 1 ? 'Colors (a mixed pack)' : 'Color'}</legend>
              <div className="mt-1 flex items-center gap-1">
                {(draft.colors?.length ? draft.colors : [draft.color || '#c9a27a']).map((col, i, all) => (
                  <span key={i} className="relative">
                    <input type="color" value={col} aria-label={`Color ${i + 1}`}
                      onChange={(e) => { const next = all.map((x, k) => (k === i ? e.target.value : x)); set({ colors: next.length > 1 ? next : null, color: next[0] }) }}
                      className="block h-10 w-12 cursor-pointer rounded-lg border border-line bg-page" />
                    {all.length > 1 && (
                      <button type="button" onClick={() => { const next = all.filter((_, k) => k !== i); set({ colors: next.length > 1 ? next : null, color: next[0] }) }}
                        className="absolute -right-1 -top-1 rounded-full bg-card px-1 text-[10px] leading-4 text-muted shadow hover:text-accent" aria-label={`Remove color ${i + 1}`}>{'\u2715'}</button>
                    )}
                  </span>
                ))}
                {(draft.colors?.length ?? 1) < 3 && (
                  <button type="button" onClick={() => { const all = draft.colors?.length ? draft.colors : [draft.color || '#c9a27a']; set({ colors: [...all, '#ffffff'], color: all[0] }) }}
                    className="rounded-full border border-line px-2 py-1 text-xs font-normal text-muted hover:border-accent hover:text-accent">+ color</button>
                )}
              </div>
            </fieldset>
          )}
          {isEye && (
            <label className="text-sm font-medium">Finish
              <select value={draft.finish ?? 'glossy'} onChange={(e) => set({ finish: e.target.value })} className={field}>
                {FINISHES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
          )}
          <label className="text-sm font-medium">Size
            <input value={draft.size ?? ''} onChange={(e) => set({ size: e.target.value })} placeholder="12 mm" className={`${field} w-28`} />
          </label>
          <label className="text-sm font-medium">How many
            <input type="number" min="0" value={draft.qty ?? ''} onChange={(e) => set({ qty: e.target.value === '' ? null : Math.max(0, Number(e.target.value)) })} className={`${field} w-24`} />
          </label>
        </div>
        {isEye && draft.kind === 'photo' && (
          <label className="block text-sm font-medium">Zoom <span className="font-normal text-muted">(zoom in if a ring of background shows around the eye)</span>
            <input type="range" min="1" max="1.8" step="0.02" value={draft.zoom ?? 1} onChange={(e) => set({ zoom: Number(e.target.value) })} className="mt-1 w-full accent-[var(--color-accent)]" />
          </label>
        )}
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(draft.few)} onChange={(e) => set({ few: e.target.checked })} /> Only a few left</label>
        <label className="block text-sm font-medium">Store link
          <input type="url" value={draft.link ?? ''} onChange={(e) => set({ link: e.target.value.trim() || null })} placeholder="https://…" className={field} />
        </label>
        <label className="block text-sm font-medium">Notes
          <textarea value={draft.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} rows={2} placeholder="Where it's from, what it's for…" className={field} />
        </label>
        <div className="flex gap-2 pt-2">
          <Button type="submit" disabled={busy}>Save</Button>
          <Button variant="quiet" onClick={onClose}>Cancel</Button>
          {!isNew && <Button variant="quiet" className="ml-auto" onClick={() => onRemove(item)}>Remove</Button>}
        </div>
      </form>
    </Modal>
  )
}
