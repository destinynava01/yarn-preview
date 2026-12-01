import { useEffect, useMemo, useState } from 'react'
import { Button, Card, Modal, Swatch } from '../components/ui'
import MaterialIcon from '../components/MaterialIcon'
import { asEye, findMaterial, materialRef } from '../materials'
import { forgetFile, keepFile, uid, useFileUrl } from '../store'
import { money } from '../makes'
import LookImage from '../components/LookImage'

// My makes: an inventory of the things you've made (photos, how many you have, the yarn and materials in them),
// and your pattern library (PDFs, and video or web patterns), so each make can point at the pattern it's from.
//
// A make:    { id, name, price (dollars), qty (how many you have on hand), lookId (a saved color option from the
//              Saved page: the make's picture), photoIds: [photos of the ones you made], patternId, yarnIds: [],
//              materials: [{ ref ('eye:<id>' or 'mat:<id>'), qty }], notes, created }
// A pattern: { id, name, designer, kind: 'pdf' | 'link', fileId (the PDF), url (a video or web page), notes, created }
export default function Makes({ makes, setMakes, library, setLibrary, yarns, eyes, materials, looks = [], patterns = [] }) {
  const [editingMake, setEditingMake] = useState(null) // { make, isNew }
  const [editingPattern, setEditingPattern] = useState(null) // { pattern, isNew }
  const [viewing, setViewing] = useState(null) // a pattern being read or watched
  const [search, setSearch] = useState('')
  const [openId, setOpenId] = useState(null) // the make unravelled to show the ones you made
  const [big, setBig] = useState(null) // a photo shown large
  // the saved color options a make can use as its picture (not a piece's first save, which only marks its parts)
  const options = looks.filter((l) => !l.base && patterns.some((p) => p.id === l.patternId))
  const yarnsById = useMemo(() => Object.fromEntries(yarns.map((yn) => [yn.id, yn])), [yarns])
  const has = (text) => !search || text.toLowerCase().includes(search.toLowerCase())
  const shownMakes = makes.filter((m) => has(`${m.name} ${m.notes ?? ''} ${library.find((p) => p.id === m.patternId)?.name ?? ''}`))
  const shownPatterns = library.filter((p) => has(`${p.name} ${p.designer ?? ''} ${p.notes ?? ''}`))
  const onHand = makes.reduce((t, m) => t + (m.qty ?? 0), 0)
  const worth = makes.reduce((t, m) => t + (m.qty ?? 0) * (Number(m.price) || 0), 0) // what everything on hand sells for

  function saveMake(make) {
    const { made, ...clean } = make // eslint-disable-line no-unused-vars
    setMakes((prev) => (prev.some((m) => m.id === clean.id) ? prev.map((m) => (m.id === clean.id ? clean : m)) : [clean, ...prev]))
    setEditingMake(null)
  }
  async function addPhotos(make, files) {
    const ids = []
    for (const f of files) ids.push(await keepFile(f, { photo: true }))
    setMakes((prev) => prev.map((m) => (m.id === make.id ? { ...m, photoIds: [...(m.photoIds ?? []), ...ids] } : m)))
  }
  function removeMake(make) {
    if (!confirm(`Remove ${make.name}?`)) return
    setMakes((prev) => prev.filter((m) => m.id !== make.id))
    for (const id of make.photoIds ?? []) forgetFile(id).catch(() => {})
    setEditingMake(null)
  }
  const setQty = (make, qty) => setMakes((prev) => prev.map((m) => (m.id === make.id ? { ...m, qty: Math.max(0, qty) } : m)))
  function savePattern(p) {
    setLibrary((prev) => (prev.some((x) => x.id === p.id) ? prev.map((x) => (x.id === p.id ? p : x)) : [p, ...prev]))
    setEditingPattern(null)
  }
  function removePattern(p) {
    const used = makes.filter((m) => m.patternId === p.id).length
    if (!confirm(`Remove the ${p.name} pattern?${used ? ` ${used} of your makes point to it; they'll stay, just without a pattern.` : ''}`)) return
    setLibrary((prev) => prev.filter((x) => x.id !== p.id))
    setMakes((prev) => prev.map((m) => (m.patternId === p.id ? { ...m, patternId: null } : m)))
    if (p.fileId) forgetFile(p.fileId).catch(() => {})
    setViewing(null)
    setEditingPattern(null)
  }

  return (
    <>
      <header className="fade-up flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-bold">My makes</h1>
          <p className="mt-1 text-muted">{makes.length} things made · {onHand} on hand{worth ? ` (${money(worth)} if they all sell)` : ''} · {library.length} patterns</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search" aria-label="Search your makes and patterns"
            className="w-full rounded-full border border-line bg-card px-4 py-2 outline-none focus:border-accent sm:w-56" />
          <Button onClick={() => setEditingMake({ make: { id: uid(), name: '', qty: 1, photoIds: [], lookId: null, patternId: null, yarnIds: [], materials: [], notes: '', created: Date.now() }, isNew: true })}>+ Add something I made</Button>
        </div>
      </header>

      {/* things made, as pinned-up pictures; click one to unravel the photos of the ones you made */}
      <div className="mt-8 grid grid-flow-row-dense gap-7 sm:grid-cols-2 lg:grid-cols-4">
        {shownMakes.flatMap((m, i) => {
          const card = (
            <MakeCard key={m.id} make={m} tilt={[-1.2, 0.8, -0.4, 1.1][i % 4]} pattern={library.find((p) => p.id === m.patternId)} yarnsById={yarnsById}
              eyes={eyes} materials={materials} look={options.find((l) => l.id === m.lookId)} patterns={patterns} open={openId === m.id}
              onOpen={() => setOpenId(openId === m.id ? null : m.id)} onEdit={() => setEditingMake({ make: m, isNew: false })} onQty={(q) => setQty(m, q)} onPattern={setViewing} />
          )
          return openId === m.id
            ? [card, <Unravelled key={`${m.id}-open`} make={m} yarnsById={yarnsById} onClose={() => setOpenId(null)} onAdd={(files) => addPhotos(m, files)} onBig={setBig} />]
            : [card]
        })}
        {!makes.length && (
          <Card className="col-span-full py-12 text-center text-muted">
            <span className="text-4xl">🧸</span>
            <p className="mt-2">Nothing here yet. Add the things you&apos;ve made: a photo, how many you have, and the yarn and pattern you used.</p>
          </Card>
        )}
      </div>

      {/* the pattern library */}
      <section className="mt-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-3xl font-bold">Pattern library</h2>
            <p className="text-sm text-muted">Your PDF patterns, and video or web patterns by their link.</p>
          </div>
          <Button variant="outline" onClick={() => setEditingPattern({ pattern: { id: uid(), name: '', designer: '', kind: 'pdf', fileId: null, url: '', notes: '', created: Date.now() }, isNew: true })}>+ Add a pattern</Button>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shownPatterns.map((p) => {
            const used = makes.filter((m) => m.patternId === p.id).length
            const video = p.kind === 'link' && youTubeId(p.url)
            return (
              <button key={p.id} type="button" onClick={() => setViewing(p)} className="stitched flex items-center gap-3 rounded-2xl border border-line bg-card p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-accent">
                <span className={`flex h-12 w-10 shrink-0 items-center justify-center rounded-md text-xl shadow-sm ${p.kind === 'pdf' ? 'bg-[#fdf3e7] ring-1 ring-[#e2c9a6]' : 'bg-[#2b2230] text-white'}`}>{p.kind === 'pdf' ? '📄' : video ? '▶' : '🔗'}</span>
                <span className="min-w-0">
                  <span className="block truncate font-hand text-2xl leading-none">{p.name}</span>
                  <span className="block truncate text-xs text-muted">{[p.designer, p.kind === 'pdf' ? 'PDF' : video ? 'Video' : 'Link', used && `used for ${used} make${used === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}</span>
                </span>
              </button>
            )
          })}
          {!library.length && <p className="col-span-full py-6 text-center text-muted">No patterns yet. Add a PDF, or paste the link to a video pattern.</p>}
        </div>
      </section>

      {big && (
        <Modal title={big.name} onClose={() => setBig(null)} wide>
          <BigPhoto id={big.id} />
        </Modal>
      )}
      {editingMake && <MakeEditor make={editingMake.make} isNew={editingMake.isNew} library={library} yarns={yarns} yarnsById={yarnsById} eyes={eyes} materials={materials}
        options={options} patterns={patterns}
        onSave={saveMake} onRemove={removeMake} onClose={() => setEditingMake(null)} />}
      {editingPattern && <PatternEditor pattern={editingPattern.pattern} isNew={editingPattern.isNew} onSave={savePattern} onRemove={removePattern} onClose={() => setEditingPattern(null)} />}
      {viewing && <PatternViewer pattern={viewing} usedBy={makes.filter((m) => m.patternId === viewing.id)} onClose={() => setViewing(null)}
        onEdit={() => { setEditingPattern({ pattern: viewing, isNew: false }); setViewing(null) }} />}
    </>
  )
}

// The 11-letter video id in a YouTube link (watch, youtu.be, shorts, embed or live), or null
function youTubeId(url) {
  const m = String(url ?? '').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/)
  return m ? m[1] : null
}

function MakeCard({ make, tilt, pattern, yarnsById, eyes, materials, look, patterns, open, onOpen, onEdit, onQty, onPattern }) {
  const photo = useFileUrl(look ? null : make.photoIds?.[0]) // without a pattern picture, the first photo of one you made
  const used = (make.materials ?? []).map((u) => ({ ...u, item: findMaterial(u.ref, eyes, materials) })).filter((u) => u.item)
  const count = make.photoIds?.length ?? 0
  return (
    <div className="relative transition hover:-translate-y-1" style={{ rotate: `${open ? 0 : tilt}deg` }}>
      <span className="absolute -top-2 left-1/2 z-10 h-4 w-4 -translate-x-1/2 rounded-full bg-accent shadow ring-2 ring-white/70" aria-hidden />
      <div className={`flex h-full flex-col rounded-sm bg-white p-2.5 pb-3 shadow-[0_4px_14px_rgba(80,50,20,0.18)] ${make.qty === 0 ? 'opacity-70' : ''} ${open ? 'ring-2 ring-accent' : ''}`}>
        <button type="button" onClick={onOpen} className="group relative block aspect-square w-full overflow-hidden bg-page" aria-expanded={open}
          aria-label={open ? `Roll up ${make.name}` : `Unravel ${make.name}: the ones I made`}>
          {look ? <LookImage look={look} patterns={patterns} yarnsById={yarnsById} eyes={eyes} />
            : photo ? <img src={photo} alt={make.name} className="h-full w-full object-cover" />
              : <span className="flex h-full items-center justify-center text-5xl">🧶</span>}
          <span className="absolute bottom-1.5 left-1.5 rounded-full bg-white/90 px-2 py-0.5 text-xs text-ink shadow-sm transition group-hover:bg-white">
            {open ? '\u25b4 roll up' : count ? `\u{1F9F6} ${count} made` : '\u{1F9F6} the ones I made'}
          </span>
        </button>
        <button type="button" onClick={onEdit} className="absolute left-1 top-5 flex h-7 w-7 -rotate-6 items-center justify-center rounded-full border border-[#d9c7ab] bg-[#fffaf2] text-sm shadow-sm hover:text-accent" aria-label={`Edit ${make.name}`} title="Edit">{'\u270E'}</button>
        {make.price != null && make.price !== '' && (
          <span className="absolute right-1 top-5 rotate-6 rounded-sm border border-[#d9c7ab] bg-[#fffaf2] px-2 py-0.5 font-hand text-xl leading-none text-accent shadow-sm">{money(make.price)}</span>
        )}
        <span className="mt-2 block truncate font-hand text-2xl leading-none">{make.name}</span>
        <div className="mt-1 flex items-center gap-2 text-xs">
          <button type="button" onClick={() => onQty((make.qty ?? 1) - 1)} className="h-5 w-5 rounded-full border border-line leading-none hover:border-accent" aria-label={`One less ${make.name}`}>{'\u2212'}</button>
          <span className="text-muted">{make.qty ? `${make.qty} on hand` : 'none on hand'}</span>
          <button type="button" onClick={() => onQty((make.qty ?? 0) + 1)} className="h-5 w-5 rounded-full border border-line leading-none hover:border-accent" aria-label={`One more ${make.name}`}>+</button>
        </div>
        {pattern && (
          <button type="button" onClick={() => onPattern(pattern)} className="mt-2 flex items-center gap-1 self-start rounded-full bg-accent-soft px-2 py-0.5 text-xs text-accent hover:brightness-95">
            {pattern.kind === 'pdf' ? '\u{1F4C4}' : youTubeId(pattern.url) ? '\u25b6' : '\u{1F517}'} <span className="max-w-36 truncate">{pattern.name}</span>
          </button>
        )}
        {(make.yarnIds?.length > 0 || used.length > 0) && (
          <div className="mt-2 flex flex-wrap items-center gap-1">
            {(make.yarnIds ?? []).filter((id) => yarnsById[id]).map((id) => <Swatch key={id} yarn={yarnsById[id]} className="h-5 w-5 rounded-full!" />)}
            {used.map((u) => <span key={u.ref} title={`${u.item.name}${u.qty ? ` \u00d7${u.qty}` : ''}`}><MaterialIcon item={u.item} size={20} /></span>)}
          </div>
        )}
      </div>
    </div>
  )
}

// A make, unravelled: a strand of its yarn draws out across the page, and the photos of the ones you made drop
// onto it, pinned like snapshots on a line
function Unravelled({ make, yarnsById, onClose, onAdd, onBig }) {
  const yarnColor = yarnsById[make.yarnIds?.[0]]?.colors?.[0] ?? 'var(--color-accent)'
  const ids = make.photoIds ?? []
  const [busy, setBusy] = useState(false)
  const add = async (files) => { setBusy(true); try { await onAdd(files) } catch (e) { alert(e.message) } finally { setBusy(false) } }
  return (
    <div className="unfold col-span-full -mt-3 rounded-2xl border-2 border-dashed border-accent/30 bg-card/70 px-4 pb-5 pt-3">
      <div className="flex items-center justify-between">
        <h3 className="font-hand text-2xl">The {make.name.toLowerCase()} I made</h3>
        <button type="button" onClick={onClose} className="rounded-full px-3 py-1 text-sm text-muted hover:text-accent">{'\u25b4'} Roll it back up</button>
      </div>
      <div className="relative mt-1 overflow-x-auto pb-2">
        <svg className="pointer-events-none absolute left-0 top-3 h-8 w-full" viewBox="0 0 1000 40" preserveAspectRatio="none" aria-hidden>
          <path className="unravel-line" d="M0,6 C170,34 330,34 500,18 S830,2 1000,22" fill="none" stroke={yarnColor} strokeWidth="3.5" strokeLinecap="round" />
          <path className="unravel-line" d="M0,6 C170,34 330,34 500,18 S830,2 1000,22" fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="1" strokeDasharray="3 5" />
        </svg>
        <div className="relative flex min-h-48 items-start gap-5 px-2 pt-5">
          {ids.map((id, i) => (
            <HangingPhoto key={id} id={id} index={i} name={make.name} onBig={() => onBig({ id, name: make.name })} />
          ))}
          <label className="drop-in flex h-40 w-32 shrink-0 cursor-pointer flex-col items-center justify-center rounded-sm border-2 border-dashed border-line bg-white/70 text-center text-xs text-muted hover:border-accent hover:text-accent"
            style={{ animationDelay: `${0.25 + ids.length * 0.12}s` }}>
            <span className="text-2xl">{'\u{1F4F7}'}</span>{busy ? 'Adding\u2026' : ids.length ? 'Add more' : 'Add photos of the ones you made'}
            <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => { add([...e.target.files]); e.target.value = '' }} />
          </label>
        </div>
      </div>
    </div>
  )
}

function HangingPhoto({ id, index, name, onBig }) {
  const url = useFileUrl(id)
  return (
    <button type="button" onClick={onBig} className="drop-in relative shrink-0 rounded-sm bg-white p-1.5 pb-4 shadow-[0_4px_12px_rgba(80,50,20,0.2)] transition hover:-translate-y-1"
      style={{ animationDelay: `${0.25 + index * 0.12}s`, rotate: `${[-4, 3, -2, 5, -3][index % 5]}deg` }} aria-label={`See this ${name} bigger`}>
      <span className="absolute -top-2.5 left-1/2 h-5 w-2.5 -translate-x-1/2 rounded-[2px] bg-[#c99a5f] shadow-sm ring-1 ring-[#a07440]" aria-hidden />
      <span className="block h-36 w-32 overflow-hidden bg-page">{url && <img src={url} alt="" className="h-full w-full object-cover" />}</span>
    </button>
  )
}

function BigPhoto({ id }) {
  const url = useFileUrl(id)
  return url ? <img src={url} alt="" className="mx-auto max-h-[75dvh] rounded-xl" /> : <p className="py-16 text-center text-muted">Loading{'\u2026'}</p>
}

const field = 'mt-1 w-full rounded-xl border border-line bg-page px-3 py-2 font-normal outline-none focus:border-accent'

function PhotoThumb({ id, onRemove }) {
  const url = useFileUrl(id)
  return (
    <span className="relative h-20 w-20 overflow-hidden rounded-lg bg-page">
      {url && <img src={url} alt="" className="h-full w-full object-cover" />}
      <button type="button" onClick={onRemove} className="absolute right-1 top-1 rounded-full bg-white/90 px-1.5 text-xs hover:text-accent" aria-label="Remove this photo">✕</button>
    </span>
  )
}

function MakeEditor({ make, isNew, library, yarns, yarnsById, eyes, materials, options = [], patterns = [], onSave, onRemove, onClose }) {
  const [draft, setDraft] = useState(make)
  const [busy, setBusy] = useState(false)
  const [added, setAdded] = useState([]) // photos added while editing (removed again if you cancel)
  const set = (changes) => setDraft((d) => ({ ...d, ...changes }))
  const allMaterials = [...eyes.map(asEye), ...materials]

  async function addPhotos(files) {
    setBusy(true)
    try {
      const ids = []
      for (const f of files) ids.push(await keepFile(f, { photo: true }))
      setAdded((a) => [...a, ...ids])
      setDraft((d) => ({ ...d, photoIds: [...(d.photoIds ?? []), ...ids] }))
    } catch (e) { alert(e.message) } finally { setBusy(false) }
  }
  function cancel() {
    for (const id of added) forgetFile(id).catch(() => {})
    onClose()
  }
  function save(e) {
    e.preventDefault()
    if (!draft.name.trim()) return
    for (const id of make.photoIds ?? []) if (!draft.photoIds.includes(id)) forgetFile(id).catch(() => {}) // photos you took off
    onSave({ ...draft, name: draft.name.trim() })
  }
  const usedRefs = new Set((draft.materials ?? []).map((u) => u.ref))

  return (
    <Modal title={isNew ? 'Something I made' : `Edit ${make.name}`} onClose={cancel} wide>
      <form onSubmit={save} className="space-y-4">
        <fieldset>
          <legend className="text-sm font-medium">Picture <span className="font-normal text-muted">(one of your color options from Saved)</span></legend>
          {options.length ? (
            <div className="mt-1 flex gap-2 overflow-x-auto pb-1">
              <button type="button" onClick={() => set({ lookId: null })}
                className={`flex h-24 w-20 shrink-0 flex-col items-center justify-center rounded-lg border-2 text-xs text-muted ${!draft.lookId ? 'border-accent bg-accent-soft' : 'border-line'}`}>None</button>
              {options.map((l) => (
                <button key={l.id} type="button" onClick={() => set({ lookId: l.id })} title={`${l.pieceName ?? ''} \u00b7 ${l.name}`}
                  className={`w-20 shrink-0 overflow-hidden rounded-lg border-2 text-left ${draft.lookId === l.id ? 'border-accent' : 'border-line hover:border-muted'}`}>
                  <span className="block h-16 w-full bg-page"><LookImage look={l} patterns={patterns} yarnsById={yarnsById} eyes={eyes} /></span>
                  <span className="block truncate px-1 text-[10px] leading-4">{l.pieceName ? `${l.pieceName}: ` : ''}{l.name}</span>
                </button>
              ))}
            </div>
          ) : <p className="mt-1 text-xs text-muted">Save a color option on the Saved page (from the Picture tool) to use it as this make&apos;s picture.</p>}
        </fieldset>
        <span className="block text-sm font-medium">Photos of the ones I made</span>
        <div className="-mt-3 flex flex-wrap gap-2">
          {(draft.photoIds ?? []).map((id) => <PhotoThumb key={id} id={id} onRemove={() => set({ photoIds: draft.photoIds.filter((x) => x !== id) })} />)}
          <label className="flex h-20 w-20 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-line text-xs text-muted hover:border-accent hover:text-accent">
            <span className="text-xl">📷</span>{busy ? 'Adding…' : 'Add photos'}
            <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => { addPhotos([...e.target.files]); e.target.value = '' }} />
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-[1fr_auto_auto]">
          <label className="block text-sm font-medium">Name
            <input autoFocus={isNew} required value={draft.name} onChange={(e) => set({ name: e.target.value })} placeholder="Berry fish clip" className={field} />
          </label>
          <label className="block text-sm font-medium">Price
            <span className="relative mt-1 block">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">$</span>
              <input type="number" min="0" step="0.5" value={draft.price ?? ''} onChange={(e) => set({ price: e.target.value === '' ? null : Math.max(0, Number(e.target.value)) })}
                className={`${field} mt-0! w-24 pl-6`} />
            </span>
          </label>
          <label className="block text-sm font-medium">How many on hand
            <input type="number" min="0" value={draft.qty ?? ''} onChange={(e) => set({ qty: e.target.value === '' ? null : Math.max(0, Number(e.target.value)) })} className={`${field} w-28`} />
          </label>
        </div>
        <label className="block text-sm font-medium">Pattern
          <select value={draft.patternId ?? ''} onChange={(e) => set({ patternId: e.target.value || null })} className={field}>
            <option value="">No pattern (or my own)</option>
            {library.map((p) => <option key={p.id} value={p.id}>{p.name}{p.designer ? ` (${p.designer})` : ''}</option>)}
          </select>
          {!library.length && <span className="mt-1 block text-xs font-normal text-muted">Add patterns in the Pattern library below, then pick one here.</span>}
        </label>

        <fieldset>
          <legend className="text-sm font-medium">Yarn used</legend>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            {(draft.yarnIds ?? []).filter((id) => yarnsById[id]).map((id) => (
              <span key={id} className="flex items-center gap-1.5 rounded-full border border-line bg-page py-0.5 pl-1 pr-2 text-sm">
                <Swatch yarn={yarnsById[id]} className="h-5 w-5 rounded-full!" />{yarnsById[id].name}
                <button type="button" onClick={() => set({ yarnIds: draft.yarnIds.filter((x) => x !== id) })} className="text-muted hover:text-accent" aria-label={`Take off ${yarnsById[id].name}`}>✕</button>
              </span>
            ))}
            <select value="" onChange={(e) => e.target.value && set({ yarnIds: [...(draft.yarnIds ?? []), e.target.value] })} className="rounded-full border border-line bg-card px-3 py-1 text-sm" aria-label="Add a yarn">
              <option value="">+ add a yarn</option>
              {[...yarns].sort((a, b) => a.name.localeCompare(b.name)).filter((yn) => !draft.yarnIds?.includes(yn.id)).map((yn) => <option key={yn.id} value={yn.id}>{yn.name}{yn.brand ? ` (${yn.brand})` : ''}</option>)}
            </select>
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-sm font-medium">Materials used</legend>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            {(draft.materials ?? []).map((u) => {
              const item = findMaterial(u.ref, eyes, materials)
              if (!item) return null
              return (
                <span key={u.ref} className="flex items-center gap-1.5 rounded-full border border-line bg-page py-0.5 pl-1 pr-2 text-sm">
                  <MaterialIcon item={item} size={22} />{item.name}
                  <input type="number" min="0" value={u.qty ?? ''} placeholder="how many" aria-label={`How many ${item.name}`}
                    onChange={(e) => set({ materials: draft.materials.map((x) => (x.ref === u.ref ? { ...x, qty: e.target.value === '' ? null : Number(e.target.value) } : x)) })}
                    className="w-16 rounded-md border border-line bg-card px-1 text-xs" />
                  <button type="button" onClick={() => set({ materials: draft.materials.filter((x) => x.ref !== u.ref) })} className="text-muted hover:text-accent" aria-label={`Take off ${item.name}`}>✕</button>
                </span>
              )
            })}
            <select value="" onChange={(e) => e.target.value && set({ materials: [...(draft.materials ?? []), { ref: e.target.value, qty: null }] })} className="rounded-full border border-line bg-card px-3 py-1 text-sm" aria-label="Add a material">
              <option value="">+ add a material</option>
              {allMaterials.filter((m) => !usedRefs.has(materialRef(m))).map((m) => <option key={materialRef(m)} value={materialRef(m)}>{m.name}{m.isEye ? ' (safety eye)' : ''}{m.size ? `, ${m.size}` : ''}</option>)}
            </select>
          </div>
          {!allMaterials.length && <span className="mt-1 block text-xs text-muted">Add your beads, clips and so on on the Materials page.</span>}
        </fieldset>

        <label className="block text-sm font-medium">Notes
          <textarea value={draft.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} rows={2} placeholder="Changes I made, who it's for, where I sold it…" className={field} />
        </label>
        <div className="flex gap-2 pt-2">
          <Button type="submit" disabled={busy}>Save</Button>
          <Button variant="quiet" onClick={cancel}>Cancel</Button>
          {!isNew && <Button variant="quiet" className="ml-auto" onClick={() => onRemove(make)}>Remove</Button>}
        </div>
      </form>
    </Modal>
  )
}

function PatternEditor({ pattern, isNew, onSave, onRemove, onClose }) {
  const [draft, setDraft] = useState(pattern)
  const [busy, setBusy] = useState(false)
  const [fileName, setFileName] = useState('')
  const set = (changes) => setDraft((d) => ({ ...d, ...changes }))

  async function takePdf(file) {
    if (!file) return
    setBusy(true)
    try {
      const id = await keepFile(file)
      if (draft.fileId && draft.fileId !== pattern.fileId) forgetFile(draft.fileId).catch(() => {})
      set({ fileId: id, name: draft.name || file.name.replace(/\.pdf$/i, '') })
      setFileName(file.name)
    } catch (e) { alert(e.message) } finally { setBusy(false) }
  }
  function cancel() {
    if (draft.fileId && draft.fileId !== pattern.fileId) forgetFile(draft.fileId).catch(() => {})
    onClose()
  }
  function save(e) {
    e.preventDefault()
    if (!draft.name.trim()) return
    if (draft.kind === 'pdf' && !draft.fileId) { alert('Choose the PDF first.'); return }
    if (draft.kind === 'link' && !/^https?:\/\//.test(draft.url ?? '')) { alert('Paste the link to the video or page (starting with https://).'); return }
    if (pattern.fileId && (draft.kind !== 'pdf' || draft.fileId !== pattern.fileId)) forgetFile(pattern.fileId).catch(() => {}) // the old PDF
    onSave({ ...draft, name: draft.name.trim(), fileId: draft.kind === 'pdf' ? draft.fileId : null })
  }

  return (
    <Modal title={isNew ? 'Add a pattern' : `Edit ${pattern.name}`} onClose={cancel}>
      <form onSubmit={save} className="space-y-4">
        <div className="flex rounded-full border border-line bg-page p-1 text-sm">
          {[['pdf', '📄 A PDF'], ['link', '▶ A video or web page']].map(([k, label]) => (
            <button key={k} type="button" onClick={() => set({ kind: k })} className={`flex-1 rounded-full px-3 py-1 ${draft.kind === k ? 'bg-accent text-white' : 'text-muted hover:text-ink'}`}>{label}</button>
          ))}
        </div>
        {draft.kind === 'pdf' ? (
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-line p-4 hover:border-accent">
            <span className="text-3xl">📄</span>
            <span className="text-sm">{busy ? 'Adding…' : fileName ? <>Got <b>{fileName}</b>. Click to choose a different one.</> : draft.fileId ? 'PDF added. Click to replace it.' : 'Choose the pattern PDF'}</span>
            <input type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => { takePdf(e.target.files[0]); e.target.value = '' }} />
          </label>
        ) : (
          <label className="block text-sm font-medium">Link
            <input type="url" value={draft.url ?? ''} onChange={(e) => set({ url: e.target.value.trim() })} placeholder="https://www.youtube.com/watch?v=…" className={field} />
            <span className="mt-1 block text-xs font-normal text-muted">YouTube videos play right here; other links (TikTok, Instagram, blogs) open in a new tab.</span>
          </label>
        )}
        <label className="block text-sm font-medium">Name
          <input required value={draft.name} onChange={(e) => set({ name: e.target.value })} placeholder="Fish hair clip" className={field} />
        </label>
        <label className="block text-sm font-medium">Designer <span className="font-normal text-muted">(optional)</span>
          <input value={draft.designer ?? ''} onChange={(e) => set({ designer: e.target.value })} className={field} />
        </label>
        <label className="block text-sm font-medium">Notes
          <textarea value={draft.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} rows={2} placeholder="Hook size, changes I make…" className={field} />
        </label>
        <div className="flex gap-2 pt-2">
          <Button type="submit" disabled={busy}>Save</Button>
          <Button variant="quiet" onClick={cancel}>Cancel</Button>
          {!isNew && <Button variant="quiet" className="ml-auto" onClick={() => onRemove(pattern)}>Remove</Button>}
        </div>
      </form>
    </Modal>
  )
}

// A stored PDF as a link the browser can show (a data URL that big won't open in a frame, a blob URL will)
function usePdfUrl(fileId) {
  const dataUrl = useFileUrl(fileId)
  const [url, setUrl] = useState(null)
  useEffect(() => {
    if (!dataUrl) return
    let made = null
    let live = true
    fetch(dataUrl).then((r) => r.blob()).then((b) => {
      made = URL.createObjectURL(new Blob([b], { type: 'application/pdf' }))
      if (live) setUrl(made)
    })
    return () => { live = false; if (made) URL.revokeObjectURL(made) }
  }, [dataUrl])
  return dataUrl ? url : null
}

function PatternViewer({ pattern, usedBy, onClose, onEdit }) {
  const pdf = usePdfUrl(pattern.kind === 'pdf' ? pattern.fileId : null)
  const video = pattern.kind === 'link' ? youTubeId(pattern.url) : null
  return (
    <Modal title={pattern.name} onClose={onClose} wide>
      <div className="-mt-2 mb-3 flex flex-wrap items-center gap-2 text-sm text-muted">
        {pattern.designer && <span>by {pattern.designer}</span>}
        {usedBy.length > 0 && <span>· used for {usedBy.map((m) => m.name).join(', ')}</span>}
      </div>
      {pattern.kind === 'pdf' && (pdf
        ? <iframe src={pdf} title={pattern.name} className="h-[70dvh] w-full rounded-xl border border-line bg-white" />
        : <p className="py-16 text-center text-muted">Opening the PDF…</p>)}
      {video && (
        <div className="aspect-video w-full overflow-hidden rounded-xl bg-black">
          <iframe src={`https://www.youtube-nocookie.com/embed/${video}`} title={pattern.name} className="h-full w-full" allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
        </div>
      )}
      {pattern.kind === 'link' && !video && (
        <a href={pattern.url} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line py-12 text-lg text-accent hover:border-accent">🔗 Open the pattern ↗</a>
      )}
      {pattern.notes && <p className="mt-3 whitespace-pre-wrap text-sm">{pattern.notes}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        {pdf && <a href={pdf} target="_blank" rel="noreferrer" className="rounded-full border border-line bg-card px-4 py-2 text-sm hover:border-accent hover:text-accent">Open in a new tab ↗</a>}
        {pdf && <a href={pdf} download={`${pattern.name}.pdf`} className="rounded-full border border-line bg-card px-4 py-2 text-sm hover:border-accent hover:text-accent">⬇ Download</a>}
        {pattern.kind === 'link' && video && <a href={pattern.url} target="_blank" rel="noreferrer" className="rounded-full border border-line bg-card px-4 py-2 text-sm hover:border-accent hover:text-accent">Watch on YouTube ↗</a>}
        <Button variant="quiet" className="ml-auto" onClick={onEdit}>Edit</Button>
      </div>
    </Modal>
  )
}
