import { useEffect, useMemo, useState } from 'react'
import { Button, Card, Modal, Swatch } from '../components/ui'
import MaterialIcon from '../components/MaterialIcon'
import { asEye, findMaterial, materialRef } from '../materials'
import { forgetFile, keepFile, loadFile, uid, useFileUrl, useStored } from '../store'
import { money } from '../makes'
import LookImage from '../components/LookImage'
import { lookToDataUrl } from '../drawLook'
import { SHOWCASE_DEFAULTS, buildShowcase } from '../showcase'

// My makes: an inventory of the things you've made (photos, how many you have, the yarn and materials in them),
// and your pattern library (PDFs, and video or web patterns), so each make can point at the pattern it's from.
//
// A make:    { id, name, price (dollars), qty (how many you have on hand), lookId (a saved color option from the
//              Saved page: the make's picture), photoIds: [photos of the ones you made], patternId, yarnIds: [],
//              materials: [{ ref ('eye:<id>' or 'mat:<id>'), qty }], notes, created,
//              photoInfo: { [photoId]: one you made (below) } }
// One you made (a photo on the line): { name, variant ('Flower jellyfish'), savingFor, notes, yarnIds (the make's
//              yarn unless changed), sold, soldOn ('YYYY-MM-DD'), keep (a sold one's photo stays as an example),
//              photoGone (sold and the photo let go: the sale stays on the line as a tag) }
// A pattern: { id, name, designer, kind: 'pdf' | 'link', fileId (the PDF), url (a video or web page), notes, created,
//              variantOf (the pattern this one is a variant of: Flower jellyfish of Jellyfish),
//              types: ['fidget' | 'plushie' | 'scrunchie' | 'clothing' | 'bag'] }
export default function Makes({ makes, setMakes, library, setLibrary, yarns, eyes, materials, looks = [], patterns = [] }) {
  const [editingMake, setEditingMake] = useState(null) // { make, isNew }
  const [editingPattern, setEditingPattern] = useState(null) // { pattern, isNew }
  const [viewing, setViewing] = useState(null) // a pattern being read or watched
  const [search, setSearch] = useState('')
  const [openId, setOpenId] = useState(null) // the make unravelled to show the ones you made
  const [big, setBig] = useState(null) // a photo shown large
  const [showcasing, setShowcasing] = useState(false) // the showcase window
  const [details, setDetails] = useState(null) // { makeId, photoId }: one you made, with its name, sale and notes
  // the saved color options a make can use as its picture (not a piece's first save, which only marks its parts)
  const options = looks.filter((l) => !l.base && patterns.some((p) => p.id === l.patternId))
  const yarnsById = useMemo(() => Object.fromEntries(yarns.map((yn) => [yn.id, yn])), [yarns])
  const has = (text) => !search || text.toLowerCase().includes(search.toLowerCase())
  const infoText = (m) => Object.values(m.photoInfo ?? {}).map((x) => `${x.name ?? ''} ${x.variant ?? ''} ${x.savingFor ?? ''} ${x.notes ?? ''}`).join(' ')
  // makes by what their pattern is (a fidget, a plushie…)
  const [makeType, setMakeType] = useState(null)
  const makeTypes = (m) => { const p = library.find((x) => x.id === m.patternId); return p ? typesOf(p, library) : [] }
  const typesInMakes = TYPES.filter(([t]) => makes.some((m) => makeTypes(m).includes(t)))
  // and by the ones you made: any sold, any being saved for someone
  const [status, setStatus] = useState(null) // 'sold' | 'saving'
  const STATUSES = { sold: (x) => x.sold, saving: (x) => x.savingFor && !x.sold }
  const hasStatus = (m, s) => Object.values(m.photoInfo ?? {}).some(STATUSES[s])
  const statuses = [['sold', '\u{1F3F7}️ Sold'], ['saving', '\u{1F49D} Saving for someone']].filter(([s]) => makes.some((m) => hasStatus(m, s)))
  // and by variant: the ones you made of it (a photo's variant), or a make whose pattern is that variant
  const [variant, setVariant] = useState('')
  const same = (a, b) => (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase()
  const variantPattern = (m) => { const p = library.find((x) => x.id === m.patternId); return p?.variantOf ? p.name : null }
  const allVariants = [...new Map(makes.flatMap((m) => [variantPattern(m), ...Object.values(m.photoInfo ?? {}).map((x) => x.variant)])
    .filter((v) => v?.trim()).map((v) => [v.trim().toLowerCase(), v.trim()])).values()].sort((a, b) => a.localeCompare(b))
  const hasVariant = (m) => same(variantPattern(m), variant) || Object.values(m.photoInfo ?? {}).some((x) => same(x.variant, variant))
  const shownMakes = makes.filter((m) => (!makeType || makeTypes(m).includes(makeType)) && (!status || hasStatus(m, status)) && (!variant || hasVariant(m)) && has(`${m.name} ${m.notes ?? ''} ${library.find((p) => p.id === m.patternId)?.name ?? ''} ${infoText(m)}`))
  // the pattern library by family: each pattern followed by its variants, filtered by family and by kind
  const [family, setFamily] = useState(null) // a base pattern's id: it and its variants
  const [kind, setKind] = useState(null) // 'pdf' | 'video' | 'link'
  const [type, setType] = useState(null) // 'fidget' | 'plushie' | …
  const families = useMemo(() => familiesOf(library), [library])
  const baseName = Object.fromEntries(families.flatMap((f) => f.variants.map((v) => [v.id, f.base.name])))
  // variants fold under their main pattern until opened (or while a filter or search is on, so matches show)
  const [unfolded, setUnfolded] = useState(() => new Set())
  const filtering = Boolean(family || kind || type || search)
  const fold = (id) => setUnfolded((prev) => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next })
  const shownPatterns = families
    .filter((f) => !family || f.base.id === family)
    .flatMap((f) => [f.base, ...(filtering || unfolded.has(f.base.id) ? f.variants : [])])
    .filter((p) => (!kind || kindOf(p) === kind) && (!type || typesOf(p, library).includes(type)) && has(`${p.name} ${p.designer ?? ''} ${p.notes ?? ''} ${baseName[p.id] ?? ''}`))
  const types = TYPES.filter(([t]) => library.some((p) => typesOf(p, library).includes(t)))
  const kinds = [['pdf', '\u{1F4C4} PDF'], ['video', '▶ Video'], ['link', '\u{1F517} Link']].filter(([k]) => library.some((p) => kindOf(p) === k))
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
  // One you made: its details saved. Marking it sold takes one off what's on hand (and unmarking puts it back);
  // sold without keeping the photo lets the photo go, and the sale stays on the line as a tag.
  function savePhotoInfo(make, photoId, info) {
    const before = make.photoInfo?.[photoId]
    const letGo = info.sold && !info.keep && !before?.photoGone
    const change = (info.sold ? 1 : 0) - (before?.sold ? 1 : 0)
    setMakes((prev) => prev.map((m) => (m.id !== make.id ? m : {
      ...m,
      qty: change ? Math.max(0, (m.qty ?? 0) - change) : m.qty,
      photoIds: letGo ? (m.photoIds ?? []).filter((x) => x !== photoId) : m.photoIds,
      photoInfo: { ...(m.photoInfo ?? {}), [photoId]: { ...info, photoGone: !!(letGo || before?.photoGone) } },
    })))
    if (letGo) forgetFile(photoId).catch(() => {})
    setDetails(null)
  }
  // Take one you made off the line: its photo and its details
  function removeOne(make, photoId) {
    const gone = make.photoInfo?.[photoId]?.photoGone
    if (!confirm(gone ? 'Take this sale off the line?' : 'Take this photo off the line?')) return
    setMakes((prev) => prev.map((m) => {
      if (m.id !== make.id) return m
      const { [photoId]: _, ...rest } = m.photoInfo ?? {} // eslint-disable-line no-unused-vars
      return { ...m, photoIds: (m.photoIds ?? []).filter((x) => x !== photoId), photoInfo: rest }
    }))
    if (!gone) forgetFile(photoId).catch(() => {})
    setDetails(null)
  }
  const setQty = (make, qty) => setMakes((prev) => prev.map((m) => (m.id === make.id ? { ...m, qty: Math.max(0, qty) } : m)))
  function savePattern(p) {
    setLibrary((prev) => (prev.some((x) => x.id === p.id) ? prev.map((x) => (x.id === p.id ? p : x)) : [p, ...prev]))
    setEditingPattern(null)
  }
  function removePattern(p) {
    const used = makes.filter((m) => m.patternId === p.id).length
    if (!confirm(`Remove the ${p.name} pattern?${used ? ` ${used} of your makes point to it; they'll stay, just without a pattern.` : ''}`)) return
    setLibrary((prev) => prev.filter((x) => x.id !== p.id).map((x) => (x.variantOf === p.id ? { ...x, variantOf: null } : x))) // its variants stand alone
    if (family === p.id) setFamily(null)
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
          <Button variant="outline" onClick={() => setShowcasing(true)} disabled={!makes.length}>{'\u2728'} Showcase</Button>
          <Button onClick={() => setEditingMake({ make: { id: uid(), name: '', qty: 1, photoIds: [], lookId: null, patternId: null, yarnIds: [], materials: [], notes: '', created: Date.now() }, isNew: true })}>+ Add something I made</Button>
        </div>
      </header>

      {(typesInMakes.length > 0 || statuses.length > 0 || allVariants.length > 0) && (
        <div className="mt-5 flex flex-wrap items-center gap-2 text-sm" role="group" aria-label="Filter makes">
          <Chip on={!makeType && !status && !variant} onClick={() => { setMakeType(null); setStatus(null); setVariant('') }}>All</Chip>
          {typesInMakes.map(([t, icon, label]) => (
            <Chip key={t} on={makeType === t} onClick={() => setMakeType(makeType === t ? null : t)}>{icon} {label}</Chip>
          ))}
          {typesInMakes.length > 0 && statuses.length > 0 && <span className="mx-1 h-5 w-px bg-line" aria-hidden />}
          {statuses.map(([s, label]) => (
            <Chip key={s} on={status === s} onClick={() => setStatus(status === s ? null : s)}>{label}</Chip>
          ))}
          {allVariants.length > 0 && (
            <select value={variant} onChange={(e) => setVariant(e.target.value)} aria-label="Filter makes by variant"
              className={`rounded-full border px-3 py-1 ${variant ? 'border-accent bg-accent text-white' : 'border-line bg-card text-ink hover:border-accent'}`}>
              <option value="">Any variant</option>
              {allVariants.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          )}
        </div>
      )}
      {makes.length > 0 && !shownMakes.length && <p className="mt-6 text-center text-muted">No makes match.</p>}

      {/* things made, as pinned-up pictures; click one to unravel the photos of the ones you made */}
      <div className="mt-8 grid grid-flow-row-dense gap-7 sm:grid-cols-2 lg:grid-cols-4">
        {shownMakes.flatMap((m, i) => {
          const card = (
            <MakeCard key={m.id} make={m} tilt={[-1.2, 0.8, -0.4, 1.1][i % 4]} pattern={library.find((p) => p.id === m.patternId)} yarnsById={yarnsById}
              eyes={eyes} materials={materials} look={options.find((l) => l.id === m.lookId)} patterns={patterns} open={openId === m.id}
              onOpen={() => setOpenId(openId === m.id ? null : m.id)} onEdit={() => setEditingMake({ make: m, isNew: false })} onQty={(q) => setQty(m, q)} onPattern={setViewing} />
          )
          return openId === m.id
            ? [card, <Unravelled key={`${m.id}-open`} make={m} yarnsById={yarnsById}
                variant={variant && !same(variantPattern(m), variant) ? variant : ''} onClose={() => setOpenId(null)} onAdd={(files) => addPhotos(m, files)}
                onOpen={(photoId) => setDetails({ makeId: m.id, photoId })} />]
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
        {library.length > 1 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 text-sm" role="group" aria-label="Filter patterns">
            <Chip on={!family && !kind && !type} onClick={() => { setFamily(null); setKind(null); setType(null) }}>All</Chip>
            {types.map(([t, icon, label]) => (
              <Chip key={t} on={type === t} onClick={() => setType(type === t ? null : t)}>{icon} {label}</Chip>
            ))}
            {types.length > 0 && families.some((f) => f.variants.length) && <span className="mx-1 h-5 w-px bg-line" aria-hidden />}
            {families.filter((f) => f.variants.length).map((f) => (
              <Chip key={f.base.id} on={family === f.base.id} onClick={() => setFamily(family === f.base.id ? null : f.base.id)}
                title={`${f.base.name} and its variants`}>
                {f.base.name} <span className="opacity-70">+{f.variants.length}</span>
              </Chip>
            ))}
            {kinds.length > 1 && <span className="mx-1 h-5 w-px bg-line" aria-hidden />}
            {kinds.length > 1 && kinds.map(([k, label]) => (
              <Chip key={k} on={kind === k} onClick={() => setKind(kind === k ? null : k)}>{label}</Chip>
            ))}
          </div>
        )}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shownPatterns.map((p) => {
            const used = makes.filter((m) => m.patternId === p.id).length
            const video = p.kind === 'link' && youTubeId(p.url)
            const of = baseName[p.id] // this one is a variant of that pattern
            const count = families.find((f) => f.base.id === p.id)?.variants.length ?? 0
            return (
              <div key={p.id} className="relative">
              <button type="button" onClick={() => setViewing(p)}
                className={`stitched relative flex h-full w-full items-center gap-3 rounded-2xl border border-line bg-card p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-accent ${of ? 'border-l-4 border-l-accent/40' : ''}`}>
                <span className={`flex h-12 w-10 shrink-0 items-center justify-center rounded-md text-xl shadow-sm ${p.kind === 'pdf' ? 'bg-[#fdf3e7] ring-1 ring-[#e2c9a6]' : 'bg-[#2b2230] text-white'}`}>{p.kind === 'pdf' ? '📄' : video ? '▶' : '🔗'}</span>
                <span className="min-w-0">
                  <span className="block truncate font-hand text-2xl leading-none">{p.name}
                    {typesOf(p, library).map((t) => { const [, icon, label] = TYPES.find((x) => x[0] === t) ?? []; return icon && <span key={t} className="ml-1.5 align-middle font-sans text-sm" title={label}>{icon}</span> })}
                  </span>
                  {of && <span className="block truncate text-xs text-accent">{'↳'} a variant of {of}</span>}
                  <span className={`block truncate text-xs text-muted ${count && !filtering ? 'pr-24' : ''}`}>{[p.designer, p.kind === 'pdf' ? 'PDF' : video ? 'Video' : 'Link', used && `used for ${used} make${used === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}</span>
                </span>
              </button>
              {count > 0 && !filtering && (
                <button type="button" onClick={() => fold(p.id)} aria-expanded={unfolded.has(p.id)}
                  className="absolute bottom-3 right-3 rounded-full border border-line bg-page px-2.5 py-0.5 text-xs text-muted hover:border-accent hover:text-accent">
                  {unfolded.has(p.id) ? '\u25b4 hide variants' : `\u25b8 ${count} variant${count === 1 ? '' : 's'}`}
                </button>
              )}
              </div>
            )
          })}
          {!library.length && <p className="col-span-full py-6 text-center text-muted">No patterns yet. Add a PDF, or paste the link to a video pattern.</p>}
          {library.length > 0 && !shownPatterns.length && <p className="col-span-full py-6 text-center text-muted">No patterns match.</p>}
        </div>
      </section>

      {showcasing && <ShowcaseMaker makes={makes} setMakes={setMakes} makeTypes={makeTypes} yarnsById={yarnsById} looks={looks} patterns={patterns} eyes={eyes}
        onClose={() => setShowcasing(false)} />}
      {details && (() => {
        const m = makes.find((x) => x.id === details.makeId)
        if (!m) return null
        return <OneIMade key={details.photoId} make={m} photoId={details.photoId} library={library} yarns={yarns} yarnsById={yarnsById}
          onSave={(info) => savePhotoInfo(m, details.photoId, info)} onRemove={() => removeOne(m, details.photoId)}
          onBig={() => setBig({ id: details.photoId, name: m.photoInfo?.[details.photoId]?.name || m.name })} onClose={() => setDetails(null)} />
      })()}
      {big && (
        <Modal title={big.name} onClose={() => setBig(null)} wide>
          <BigPhoto id={big.id} />
        </Modal>
      )}
      {editingMake && <MakeEditor make={editingMake.make} isNew={editingMake.isNew} library={library} yarns={yarns} yarnsById={yarnsById} eyes={eyes} materials={materials}
        options={options} patterns={patterns}
        onSave={saveMake} onRemove={removeMake} onClose={() => setEditingMake(null)} />}
      {editingPattern && <PatternEditor pattern={editingPattern.pattern} isNew={editingPattern.isNew} library={library} onSave={savePattern} onRemove={removePattern} onClose={() => setEditingPattern(null)} />}
      {viewing && <PatternViewer pattern={viewing} library={library} onOpen={setViewing} usedBy={makes.filter((m) => m.patternId === viewing.id)} onClose={() => setViewing(null)}
        onEdit={() => { setEditingPattern({ pattern: viewing, isNew: false }); setViewing(null) }} />}
    </>
  )
}

// The 11-letter video id in a YouTube link (watch, youtu.be, shorts, embed or live), or null
function youTubeId(url) {
  const m = String(url ?? '').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/)
  return m ? m[1] : null
}

// What a pattern makes (a pattern can be more than one: a fidget plushie)
const TYPES = [['fidget', '\u{1F300}', 'Fidget'], ['plushie', '\u{1F9F8}', 'Plushie'], ['scrunchie', '\u{1F380}', 'Scrunchie'], ['clothing', '\u{1F455}', 'Clothing'], ['bag', '\u{1F45C}', 'Bag']]
// A pattern's types; a variant with none of its own takes its main pattern's
const typesOf = (p, library) => (p.types?.length ? p.types : library.find((x) => x.id === p.variantOf && x.id !== p.id)?.types ?? [])

// A pattern's kind as the filters show it: a PDF, a (YouTube) video, or another link
const kindOf = (p) => (p.kind === 'pdf' ? 'pdf' : youTubeId(p.url) ? 'video' : 'link')

// The library as families: [{ base, variants }], each base in library order. A pattern whose variantOf points at
// a pattern that's gone (or at a variant) stands as its own base.
function familiesOf(library) {
  const ids = new Set(library.map((p) => p.id))
  const isBase = (p) => !p.variantOf || !ids.has(p.variantOf) || p.variantOf === p.id
  const bases = library.filter(isBase)
  const baseIds = new Set(bases.map((b) => b.id))
  const orphans = library.filter((p) => !isBase(p) && !baseIds.has(p.variantOf)) // a variant of a variant
  return [...bases, ...orphans].map((b) => ({
    base: b,
    variants: baseIds.has(b.id) ? library.filter((v) => !isBase(v) && v.variantOf === b.id).sort((a, c) => a.name.localeCompare(c.name)) : [],
  }))
}

function Chip({ on, children, ...props }) {
  return (
    <button type="button" aria-pressed={on} {...props}
      className={`rounded-full border px-3 py-1 transition ${on ? 'border-accent bg-accent text-white' : 'border-line bg-card text-ink hover:border-accent hover:text-accent'}`}>
      {children}
    </button>
  )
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
            : photo ? (
              // the whole photo (a long fish stays whole), over a soft blur of itself to fill the square
              <>
                <img src={photo} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-md" />
                <img src={photo} alt={make.name} className="relative h-full w-full object-contain" />
              </>
            )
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
function Unravelled({ make, yarnsById, variant = '', onClose, onAdd, onOpen }) {
  const yarnColor = yarnsById[make.yarnIds?.[0]]?.colors?.[0] ?? 'var(--color-accent)'
  const info = make.photoInfo ?? {}
  // with a variant picked, only the ones of that variant
  const isVariant = (x) => !variant || (x?.variant ?? '').trim().toLowerCase() === variant.trim().toLowerCase()
  const ids = (make.photoIds ?? []).filter((id) => isVariant(info[id]))
  const hidden = (make.photoIds ?? []).length - ids.length
  const sales = Object.entries(info).filter(([, x]) => x.photoGone && isVariant(x)) // sold, photo let go
  const sold = Object.values(info).filter((x) => x.sold && isVariant(x)).length
  const saving = ids.filter((id) => info[id]?.savingFor && !info[id]?.sold).length
  const [busy, setBusy] = useState(false)
  const add = async (files) => { setBusy(true); try { await onAdd(files) } catch (e) { alert(e.message) } finally { setBusy(false) } }
  return (
    <div className="unfold col-span-full -mt-3 rounded-2xl border-2 border-dashed border-accent/30 bg-card/70 px-4 pb-5 pt-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <h3 className="font-hand text-2xl">The {make.name.toLowerCase()} I made
          {(sold > 0 || saving > 0) && <span className="ml-3 font-sans text-sm text-muted">{[sold && `${sold} sold`, saving && `${saving} saved for someone`].filter(Boolean).join(' · ')}</span>}
          {variant && <span className="ml-3 font-sans text-sm text-accent">only {variant}{hidden ? ` (${hidden} other${hidden === 1 ? '' : 's'} hidden)` : ''}</span>}
        </h3>
        <button type="button" onClick={onClose} className="rounded-full px-3 py-1 text-sm text-muted hover:text-accent">{'\u25b4'} Roll it back up</button>
      </div>
      <div className="relative mt-1 overflow-x-auto pb-2">
        <svg className="pointer-events-none absolute left-0 top-3 h-8 w-full" viewBox="0 0 1000 40" preserveAspectRatio="none" aria-hidden>
          <path className="unravel-line" d="M0,6 C170,34 330,34 500,18 S830,2 1000,22" fill="none" stroke={yarnColor} strokeWidth="3.5" strokeLinecap="round" />
          <path className="unravel-line" d="M0,6 C170,34 330,34 500,18 S830,2 1000,22" fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="1" strokeDasharray="3 5" />
        </svg>
        <div className="relative flex min-h-48 items-start gap-5 px-2 pt-5">
          {ids.map((id, i) => (
            <HangingPhoto key={id} id={id} index={i} name={make.name} info={info[id]} onOpen={() => onOpen(id)} />
          ))}
          {sales.map(([id, x], i) => (
            <button key={id} type="button" onClick={() => onOpen(id)} title="A sale (the photo was let go)"
              className="drop-in relative mt-3 flex w-28 shrink-0 flex-col items-start rounded-sm border border-[#d9c7ab] bg-[#fffaf2] px-2.5 pb-2 pt-3 text-left shadow-sm transition hover:-translate-y-1"
              style={{ animationDelay: `${0.25 + (ids.length + i) * 0.12}s`, rotate: `${[3, -3, 2][i % 3]}deg` }}>
              <span className="absolute -top-1.5 left-3 h-3 w-3 rounded-full border border-[#a07440] bg-page" aria-hidden />
              <span className="text-[10px] font-bold uppercase tracking-widest text-accent">Sold</span>
              <span className="w-full truncate font-hand text-lg leading-tight">{x.name || x.variant || make.name}</span>
              {x.name && x.variant && <span className="w-full truncate text-[11px] text-muted">{x.variant}</span>}
              {x.soldOn && <span className="text-[11px] text-muted">{shortDate(x.soldOn)}</span>}
            </button>
          ))}
          <label className="drop-in flex h-40 w-32 shrink-0 cursor-pointer flex-col items-center justify-center rounded-sm border-2 border-dashed border-line bg-white/70 text-center text-xs text-muted hover:border-accent hover:text-accent"
            style={{ animationDelay: `${0.25 + (ids.length + sales.length) * 0.12}s` }}>
            <span className="text-2xl">{'\u{1F4F7}'}</span>{busy ? 'Adding\u2026' : ids.length ? 'Add more' : 'Add photos of the ones you made'}
            <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => { add([...e.target.files]); e.target.value = '' }} />
          </label>
        </div>
      </div>
    </div>
  )
}

// A photo on the line: its name (or variant) written under it like a snapshot, stamped if sold (a sold one kept
// is an example), and a little tag for who it's saved for
function HangingPhoto({ id, index, name, info = {}, onOpen }) {
  const url = useFileUrl(id)
  const caption = info.name || info.variant
  return (
    <button type="button" onClick={onOpen} className="drop-in relative flex shrink-0 flex-col rounded-sm bg-white p-1.5 pb-1 text-left shadow-[0_4px_12px_rgba(80,50,20,0.2)] transition hover:-translate-y-1"
      style={{ animationDelay: `${0.25 + index * 0.12}s`, rotate: `${[-4, 3, -2, 5, -3][index % 5]}deg` }}
      aria-label={`${caption ? `${caption}: ` : `This ${name}: `}${info.sold ? 'sold. ' : ''}See its details`}>
      <span className="absolute -top-2.5 left-1/2 z-10 h-5 w-2.5 -translate-x-1/2 rounded-[2px] bg-[#c99a5f] shadow-sm ring-1 ring-[#a07440]" aria-hidden />
      {/* the photo in its own shape (a long fish stays long), the same height as the others */}
      <span className="relative block h-36 overflow-hidden bg-page">
        {url ? <img src={url} alt="" className={`h-full w-auto min-w-24 max-w-72 object-cover ${info.sold ? 'saturate-[0.8]' : ''}`} />
          : <span className="block h-full w-32" />}
        {info.sold && (
          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-12 rounded-md border-2 border-accent bg-white/80 px-2 py-0.5 text-center text-xs font-bold uppercase leading-tight tracking-widest text-accent">
            Sold{info.soldOn && <span className="block text-[9px] font-medium normal-case tracking-normal">{shortDate(info.soldOn)}</span>}
          </span>
        )}
        {info.sold && <span className="absolute bottom-1 left-1 rounded-full bg-white/90 px-1.5 text-[10px] text-ink shadow-sm">example</span>}
        {info.savingFor && !info.sold && (
          <span className="absolute right-1 top-1 max-w-28 truncate rounded-sm bg-[#fffaf2] px-1.5 py-0.5 text-[11px] text-ink shadow-sm ring-1 ring-[#d9c7ab]" title={`Saving for ${info.savingFor}`}>
            for {info.savingFor}
          </span>
        )}
      </span>
      <span className="block h-6 w-0 min-w-full truncate px-0.5 pt-0.5 font-hand text-lg leading-6 text-ink">{caption ?? ''}</span>
    </button>
  )
}

// One you made, close up: name it, say which variant it is, who it's saved for, and when it sold
function OneIMade({ make, photoId, library = [], yarns, yarnsById, onSave, onRemove, onBig, onClose }) {
  const before = make.photoInfo?.[photoId]
  const [draft, setDraft] = useState(() => ({
    name: '', variant: '', savingFor: '', notes: '', sold: false, soldOn: '', keep: true,
    yarnIds: make.yarnIds ?? [], ...before,
  }))
  const set = (changes) => setDraft((d) => ({ ...d, ...changes }))
  const gone = !!before?.photoGone
  const url = useFileUrl(gone ? null : photoId)
  // the variants already written for this make, to pick from
  // and the patterns in the same family as the make's pattern (Jellyfish, Flower jellyfish)
  const own = library.find((p) => p.id === make.patternId)
  const head = own?.variantOf ?? own?.id
  const kin = head ? library.filter((p) => p.id === head || p.variantOf === head).map((p) => p.name) : []
  const variants = [...new Set([...kin, ...Object.values(make.photoInfo ?? {}).map((x) => x.variant?.trim()).filter(Boolean)])]
  const lower = make.name.toLowerCase()

  function save(e) {
    e.preventDefault()
    if (draft.sold && !draft.keep && !gone && !confirm("Let this photo go? The sale stays on the line as a tag, without the picture.")) return
    const tidy = (s) => (s ?? '').trim()
    onSave({ ...draft, name: tidy(draft.name), variant: tidy(draft.variant), savingFor: tidy(draft.savingFor), notes: tidy(draft.notes), soldOn: draft.sold ? draft.soldOn : '' })
  }

  return (
    <Modal title={before?.name || `This ${lower}`} onClose={onClose} wide>
      <form onSubmit={save} className="grid gap-5 sm:grid-cols-[13rem_1fr]">
        <div>
          {gone
            ? <div className="flex aspect-[4/5] flex-col items-center justify-center rounded-sm border-2 border-dashed border-line text-center text-sm text-muted"><span className="text-3xl">{'\u{1F3F7}️'}</span>Sold, photo let go</div>
            : (
              <button type="button" onClick={onBig} className="block w-full rotate-[-2deg] rounded-sm bg-white p-1.5 pb-3 shadow-[0_4px_12px_rgba(80,50,20,0.2)]" aria-label="See it bigger">
                <span className="flex min-h-40 items-center justify-center bg-page">{url && <img src={url} alt="" className="max-h-[55dvh] w-full object-contain" />}</span>
              </button>
            )}
          {!gone && <p className="mt-2 text-center text-xs text-muted">Click the photo to see it bigger</p>}
        </div>

        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-medium">Name this one <span className="font-normal text-muted">(optional)</span>
              <input autoFocus={!before} value={draft.name} onChange={(e) => set({ name: e.target.value })} placeholder="Bubbles" className={field} />
            </label>
            <label className="block text-sm font-medium">Variant <span className="font-normal text-muted">(optional)</span>
              <input value={draft.variant} onChange={(e) => set({ variant: e.target.value })} list={`variants-${make.id}`} placeholder={`Flower ${lower}`} className={field} />
              <datalist id={`variants-${make.id}`}>{variants.map((v) => <option key={v} value={v} />)}</datalist>
            </label>
          </div>
          {!draft.sold && (
            <label className="block text-sm font-medium">Saving it for <span className="font-normal text-muted">(optional)</span>
              <input value={draft.savingFor} onChange={(e) => set({ savingFor: e.target.value })} placeholder="Mia's birthday, the craft fair…" className={field} />
            </label>
          )}

          <fieldset className={`rounded-xl border p-3 ${draft.sold ? 'border-accent/50 bg-accent-soft/50' : 'border-line'}`}>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={draft.sold} disabled={gone} onChange={(e) => set({ sold: e.target.checked, soldOn: e.target.checked ? (draft.soldOn || today()) : draft.soldOn })} />
              Sold
              {!before?.sold && <span className="font-normal text-muted">(takes one off how many you have on hand)</span>}
            </label>
            {draft.sold && (
              <div className="mt-3 space-y-3">
                <label className="block text-sm font-medium">Date sold
                  <input type="date" value={draft.soldOn} onChange={(e) => set({ soldOn: e.target.value })} className={`${field} sm:w-48`} />
                </label>
                {!gone && (
                  <label className="flex items-start gap-2 text-sm">
                    <input type="checkbox" className="mt-1" checked={draft.keep} onChange={(e) => set({ keep: e.target.checked })} />
                    <span><span className="font-medium">Keep the photo as an example</span>
                      <span className="block text-xs text-muted">{draft.keep ? 'It stays on the line, stamped sold, with the yarn it was made in.' : 'The photo is let go when you save; the sale stays on the line as a tag.'}</span></span>
                  </label>
                )}
              </div>
            )}
          </fieldset>

          <fieldset>
            <legend className="text-sm font-medium">Yarn in this one</legend>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              {draft.yarnIds.filter((id) => yarnsById[id]).map((id) => (
                <span key={id} className="flex items-center gap-1.5 rounded-full border border-line bg-page py-0.5 pl-1 pr-2 text-sm">
                  <Swatch yarn={yarnsById[id]} className="h-5 w-5 rounded-full!" />{yarnsById[id].name}
                  <button type="button" onClick={() => set({ yarnIds: draft.yarnIds.filter((x) => x !== id) })} className="text-muted hover:text-accent" aria-label={`Take off ${yarnsById[id].name}`}>{'✕'}</button>
                </span>
              ))}
              <select value="" onChange={(e) => e.target.value && set({ yarnIds: [...draft.yarnIds, e.target.value] })} className="rounded-full border border-line bg-card px-3 py-1 text-sm" aria-label="Add a yarn">
                <option value="">+ add a yarn</option>
                {[...yarns].sort((a, b) => a.name.localeCompare(b.name)).filter((yn) => !draft.yarnIds.includes(yn.id)).map((yn) => <option key={yn.id} value={yn.id}>{yn.name}{yn.brand ? ` (${yn.brand})` : ''}</option>)}
              </select>
            </div>
          </fieldset>

          <label className="block text-sm font-medium">Notes
            <textarea value={draft.notes} onChange={(e) => set({ notes: e.target.value })} rows={2} placeholder="Who bought it, what I changed, where it sold…" className={field} />
          </label>
          <div className="flex gap-2 pt-1">
            <Button type="submit">Save</Button>
            <Button variant="quiet" onClick={onClose}>Cancel</Button>
            <Button variant="quiet" className="ml-auto" onClick={onRemove}>{gone ? 'Take this sale off' : 'Take this photo off'}</Button>
          </div>
        </div>
      </form>
    </Modal>
  )
}

// "Dec 3" (with the year if it isn't this one), from a date input's "2026-12-03"
function shortDate(iso) {
  if (!iso) return ''
  const d = new Date(`${iso}T12:00`)
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(d.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) })
}
// Today as a date input wants it
function today() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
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
    // their details go with them (sales whose photo was already let go stay)
    const photoInfo = Object.fromEntries(Object.entries(draft.photoInfo ?? {}).filter(([id, x]) => x.photoGone || draft.photoIds.includes(id)))
    onSave({ ...draft, name: draft.name.trim(), photoInfo })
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

function PatternEditor({ pattern, isNew, library = [], onSave, onRemove, onClose }) {
  const [draft, setDraft] = useState(pattern)
  const [busy, setBusy] = useState(false)
  const [fileName, setFileName] = useState('')
  const set = (changes) => setDraft((d) => ({ ...d, ...changes }))
  // a pattern can be a variant of a main pattern (not of another variant); one with variants of its own stays a main one
  const myVariants = library.filter((p) => p.variantOf === pattern.id && p.id !== pattern.id)
  const mains = library.filter((p) => p.id !== pattern.id && (!p.variantOf || !library.some((x) => x.id === p.variantOf)))
    .sort((a, b) => a.name.localeCompare(b.name))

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
        <fieldset>
          <legend className="text-sm font-medium">What it is <span className="font-normal text-muted">(pick any)</span></legend>
          <div className="mt-1 flex flex-wrap gap-2 text-sm">
            {TYPES.map(([t, icon, label]) => {
              const on = (draft.types ?? []).includes(t)
              return <Chip key={t} on={on} onClick={() => set({ types: on ? draft.types.filter((x) => x !== t) : [...(draft.types ?? []), t] })}>{icon} {label}</Chip>
            })}
          </div>
          {draft.variantOf && !draft.types?.length && <span className="mt-1 block text-xs text-muted">Left empty, a variant goes by its main pattern&apos;s.</span>}
        </fieldset>
        <label className="block text-sm font-medium">A variant of <span className="font-normal text-muted">(optional)</span>
          {myVariants.length ? (
            <span className="mt-1 block text-xs font-normal text-muted">
              This is the main pattern for {myVariants.map((v) => v.name).join(', ')}, so it can&apos;t be a variant itself.
            </span>
          ) : (
            <select value={draft.variantOf ?? ''} onChange={(e) => set({ variantOf: e.target.value || null })} className={field}>
              <option value="">Its own pattern</option>
              {mains.map((p) => <option key={p.id} value={p.id}>{p.name}{p.designer ? ` (${p.designer})` : ''}</option>)}
            </select>
          )}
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

function PatternViewer({ pattern, library = [], usedBy, onClose, onEdit, onOpen }) {
  const pdf = usePdfUrl(pattern.kind === 'pdf' ? pattern.fileId : null)
  const video = pattern.kind === 'link' ? youTubeId(pattern.url) : null
  const main = library.find((p) => p.id === pattern.variantOf && p.id !== pattern.id)
  const variants = library.filter((p) => p.variantOf === pattern.id && p.id !== pattern.id)
  const go = (p) => <button key={p.id} type="button" onClick={() => onOpen(p)} className="text-accent underline-offset-2 hover:underline">{p.name}</button>
  return (
    <Modal title={pattern.name} onClose={onClose} wide>
      <div className="-mt-2 mb-3 flex flex-wrap items-center gap-2 text-sm text-muted">
        {main && <span>{'↳'} a variant of {go(main)}</span>}
        {variants.length > 0 && <span>variants: {variants.map((v, i) => <span key={v.id}>{i ? ', ' : ''}{go(v)}</span>)}</span>}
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

// The showcase: pick which makes go in and what it shows, then preview it or download it as one file to share.
// It's a copy of your makes (pictures inside it); nobody who opens it can see or change anything else here.
function ShowcaseMaker({ makes, setMakes, makeTypes, yarnsById, looks, patterns, eyes, onClose }) {
  const [stored, setStored] = useStored('showcase', SHOWCASE_DEFAULTS)
  const s = { ...SHOWCASE_DEFAULTS, ...stored }
  const set = (changes) => setStored((prev) => ({ ...SHOWCASE_DEFAULTS, ...prev, ...changes }))
  const [busy, setBusy] = useState('')
  const inShow = makes.filter((m) => m.showcase !== false)
  const toggle = (m) => setMakes((prev) => prev.map((x) => (x.id === m.id ? { ...x, showcase: x.showcase === false } : x)))
  const setAll = (on) => setMakes((prev) => prev.map((x) => ({ ...x, showcase: on })))

  // each make that's in, with its pictures read out of storage
  async function gather() {
    const yarnOf = (ids) => (ids ?? []).map((id) => yarnsById[id]).filter(Boolean)
    const items = []
    for (const m of inShow) {
      const info = m.photoInfo ?? {}
      const photos = []
      for (const id of m.photoIds ?? []) {
        const x = info[id] ?? {}
        if (x.sold && !s.sold) continue
        const f = await loadFile(id).catch(() => null)
        if (!f?.dataUrl) continue
        photos.push({ src: f.dataUrl, name: x.name ?? '', variant: x.variant ?? '', status: x.sold ? 'sold' : x.savingFor ? 'spoken' : null, yarn: yarnOf(x.yarnIds ?? m.yarnIds) })
      }
      const look = m.lookId && looks.find((l) => l.id === m.lookId)
      const drawn = look ? await lookToDataUrl(look, patterns, yarnsById, eyes).catch(() => null) : null
      items.push({
        name: m.name, price: m.price, qty: m.qty ?? 0, types: makeTypes(m), yarn: yarnOf(m.yarnIds), photos,
        picture: drawn ?? photos.find((p) => p.status !== 'sold')?.src ?? photos[0]?.src ?? null,
      })
    }
    return items
  }
  async function make(preview) {
    // a preview tab is opened right away (browsers block ones opened after waiting), then filled in
    const tab = preview ? window.open('', '_blank') : null
    setBusy(preview ? 'preview' : 'download')
    try {
      const html = buildShowcase(await gather(), s)
      const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }))
      if (tab) tab.location.href = url
      else {
        const a = document.createElement('a')
        a.href = url
        a.download = `${(s.title || 'my makes').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'showcase'}.html`
        a.click()
      }
      setTimeout(() => URL.revokeObjectURL(url), 60000)
    } catch (e) {
      tab?.close()
      alert(`Couldn't make the showcase: ${e.message}`)
    } finally { setBusy('') }
  }

  return (
    <Modal title="Make a showcase" onClose={onClose} wide>
      <p className="-mt-2 mb-4 text-sm text-muted">
        A page of your makes to share: one file you can send, or drop on Netlify Drop for a link. It&apos;s a copy, so nobody can change anything here.
        Your notes, who you&apos;re saving things for (it just says &ldquo;spoken for&rdquo;), dates, yarn stash, materials and patterns never go in.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium">Title
          <input value={s.title} onChange={(e) => set({ title: e.target.value })} className={field} />
        </label>
        <label className="block text-sm font-medium">How to reach me <span className="font-normal text-muted">(optional)</span>
          <input value={s.contact} onChange={(e) => set({ contact: e.target.value })} placeholder="Message me on Instagram @…" className={field} />
        </label>
      </div>
      <label className="mt-4 block text-sm font-medium">A few words at the top <span className="font-normal text-muted">(optional)</span>
        <textarea value={s.intro} onChange={(e) => set({ intro: e.target.value })} rows={2} placeholder="Little crochet things, all handmade." className={field} />
      </label>

      <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" checked={s.prices} onChange={(e) => set({ prices: e.target.checked })} /> Prices</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={s.yarn} onChange={(e) => set({ yarn: e.target.checked })} /> The yarn each is made with</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={s.sold} onChange={(e) => set({ sold: e.target.checked })} /> Sold ones, as examples</label>
        <label className="flex items-center gap-2">How many I have:
          <select value={s.stock} onChange={(e) => set({ stock: e.target.value })} className="rounded-full border border-line bg-card px-2 py-0.5">
            <option value="available">Available / sold out</option>
            <option value="count">The number available</option>
            <option value="none">Don&apos;t say</option>
          </select>
        </label>
      </div>

      <fieldset className="mt-5">
        <legend className="flex w-full items-center justify-between text-sm font-medium">
          <span>What goes in <span className="font-normal text-muted">({inShow.length} of {makes.length})</span></span>
          <span className="flex gap-3 text-xs font-normal">
            <button type="button" onClick={() => setAll(true)} className="text-muted hover:text-accent">All</button>
            <button type="button" onClick={() => setAll(false)} className="text-muted hover:text-accent">None</button>
          </span>
        </legend>
        <div className="mt-2 grid max-h-56 gap-1 overflow-y-auto rounded-xl border border-line bg-page p-2 sm:grid-cols-2">
          {makes.map((m) => (
            <label key={m.id} className="flex items-center gap-2 rounded-lg px-2 py-1 text-sm hover:bg-card">
              <input type="checkbox" checked={m.showcase !== false} onChange={() => toggle(m)} />
              <span className="truncate">{m.name}</span>
              {!m.lookId && !m.photoIds?.length && <span className="ml-auto shrink-0 text-xs text-muted">no picture</span>}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="mt-5 flex flex-wrap gap-2">
        <Button onClick={() => make(false)} disabled={!!busy || !inShow.length}>{busy === 'download' ? 'Making it…' : '⬇ Download the showcase'}</Button>
        <Button variant="outline" onClick={() => make(true)} disabled={!!busy || !inShow.length}>{busy === 'preview' ? 'Making it…' : '\u{1F440} Preview'}</Button>
        <Button variant="quiet" className="ml-auto" onClick={onClose}>Close</Button>
      </div>
    </Modal>
  )
}
