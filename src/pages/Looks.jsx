import { useEffect, useMemo, useRef, useState } from 'react'
import { getPixels, labelPixels, paint, partColors } from '../color'
import { Button, Card, Modal, Swatch } from '../components/ui'
import EyeIcon from '../components/EyeIcon'
import { forgetLookParts, loadLookParts, pieceOf, uid, useStored } from '../store'
import { drawEyes } from '../eyes'
import { TYPES, typesOf } from '../types'

// Saved: one card per pattern you saved. Click one to see all of its color options side by side.
// `open` is the pattern being looked at (from the address, #/looks/<key>), or null for all of them.
export default function Looks({ looks, setLooks, makes = [], setMakes, savedVariants = {}, setSavedVariants, savedTypes = {}, setSavedTypes, savedPatterns = {}, setSavedPatterns, library = [], setLibrary, patterns, yarns, eyes, openLook, open }) {
  const [editing, setEditing] = useState(null) // a picture being renamed or marked as a variant
  const [unfolded, setUnfolded] = useState(() => new Set()) // main pictures showing their variants
  const yarnsById = useMemo(() => Object.fromEntries(yarns.map((yn) => [yn.id, yn])), [yarns])
  const shown = looks.filter((l) => patterns.some((p) => p.id === l.patternId))

  // each painted photo (a piece) with all its color options; a chart look on its own
  const groups = []
  for (const look of shown) {
    const piece = pieceOf(look)
    const group = piece && groups.find((g) => g.piece === piece)
    if (group) group.looks.push(look)
    else groups.push({ key: piece ?? look.id, piece, looks: [look] })
  }
  for (const g of groups) {
    g.pattern = patterns.find((p) => p.id === g.looks[0].patternId)
    g.options = g.piece ? g.looks.filter((l) => !l.base) : g.looks // the first save of a piece only marked its parts
    g.name = g.looks.find((l) => l.pieceName)?.pieceName ?? g.looks.at(-1).name
  }
  // variants: a picture marked as a variant of a main one (not of another variant) sits right after it
  const byKey = Object.fromEntries(groups.map((g) => [g.key, g]))
  const mainOf = (g) => { const m = savedVariants[g.key]; return m && m !== g.key && byKey[m] && !byKey[savedVariants[m]] ? byKey[m] : null }
  for (const g of groups) g.main = mainOf(g)
  // variants are folded under their main picture until you open them
  for (const g of groups) g.variants = groups.filter((v) => v.main === g)
  // each picture's pattern in the library: the one you picked, else the one with the same name ('' = none);
  // a variant without one goes by its main picture's
  const sameName = (g) => library.find((p) => p.name.trim().toLowerCase() === g.name.trim().toLowerCase())
  const ownPattern = (g) => (g.key in savedPatterns ? library.find((p) => p.id === savedPatterns[g.key]) ?? null : sameName(g) ?? null)
  for (const g of groups) g.pattern2 = ownPattern(g)
  for (const g of groups) if (!g.pattern2 && g.main && !(g.key in savedPatterns)) g.pattern2 = g.main.pattern2
  // what each is (fidget, bag…): its library pattern's types, so the two always match; without a pattern, its
  // own, and a variant with none goes by its main picture's
  const ownTypes = (g) => (g.pattern2 ? typesOf(g.pattern2, library) : savedTypes[g.key] ?? [])
  for (const g of groups) g.types = ownTypes(g).length ? ownTypes(g) : (g.main && ownTypes(g.main)) || []
  const [type, setType] = useState(null) // the type being shown; while on, variants show unfolded so matches aren't hidden
  const typesInUse = TYPES.filter(([t]) => groups.some((g) => g.types.includes(t)))
  const ordered = groups.filter((g) => !g.main)
    .flatMap((g) => [g, ...(type || unfolded.has(g.key) ? g.variants : [])])
    .filter((g) => !type || g.types.includes(type))
  const fold = (g) => setUnfolded((prev) => { const next = new Set(prev); if (next.has(g.key)) next.delete(g.key); else next.add(g.key); return next })

  // a new name goes on every save of the picture (a painted photo's saves all carry its name), and its variant mark
  function saveGroup(g, { name, variantOf, types, patternId }) {
    const keys = new Set(g.looks.map((l) => l.id))
    setLooks((prev) => prev.map((l) => (!keys.has(l.id) ? l : g.piece ? { ...l, pieceName: name } : { ...l, name })))
    setSavedVariants((prev) => { const next = { ...prev }; if (variantOf) next[g.key] = variantOf; else delete next[g.key]; return next })
    setSavedPatterns((prev) => ({ ...prev, [g.key]: patternId ?? '' }))
    // with a pattern, the types are the pattern's (changed here, they change in the library too)
    if (patternId) setLibrary((prev) => prev.map((p) => (p.id === patternId ? { ...p, types } : p)))
    else setSavedTypes((prev) => { const next = { ...prev }; if (types.length) next[g.key] = types; else delete next[g.key]; return next })
    setEditing(null)
  }
  const editor = editing && (
    <GroupEditor group={editing} mains={groups.filter((g) => g !== editing && !g.main)} hasVariants={groups.some((v) => v.main === editing)}
      variantOf={editing.main?.key ?? ''} library={library} patternId={ownPattern(editing)?.id ?? ''}
      types={ownPattern(editing) ? ownPattern(editing).types ?? [] : savedTypes[editing.key] ?? []} onSave={(v) => saveGroup(editing, v)} onClose={() => setEditing(null)} />
  )

  const current = open && groups.find((g) => g.key === open)
  if (current) {
    return (
      <>
        <PatternPage group={current} variants={groups.filter((v) => v.main === current)} libraryPattern={current.pattern2} makes={makes} setMakes={setMakes} yarnsById={yarnsById} eyes={eyes} openLook={openLook} setLooks={setLooks}
          onEdit={() => setEditing(current)} />
        {editor}
      </>
    )
  }

  return (
    <>
      <header className="fade-up">
        <h1 className="font-display text-4xl font-bold">Saved</h1>
        <p className="mt-1 text-muted">Your patterns. Click one to see all its color options.</p>
      </header>
      {typesInUse.length > 0 && (
        <div className="mt-5 flex flex-wrap gap-2 text-sm" role="group" aria-label="Filter by what it is">
          {[[null, '', 'All'], ...typesInUse].map(([t, icon, label]) => (
            <button key={label} type="button" onClick={() => setType(t)} aria-pressed={type === t}
              className={`rounded-full border px-3 py-1 transition ${type === t ? 'border-accent bg-accent text-white' : 'border-line bg-card hover:border-accent hover:text-accent'}`}>
              {icon && `${icon} `}{label}
            </button>
          ))}
        </div>
      )}
      {type && !ordered.length && <p className="mt-8 text-center text-muted">Nothing saved is marked that.</p>}
      {groups.length === 0 && (
        <Card className="mt-6 py-14 text-center text-muted">Nothing saved yet. In the Picture tool, paint the parts of your photo and press <b>💾 Save</b>.</Card>
      )}
      <div className="mt-8 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
        {ordered.map((g, i) => (
          <div key={g.key} className="relative transition hover:-translate-y-1" style={{ rotate: `${[-1, 0.8, -0.4][i % 3]}deg` }}>
          <a href={`#/looks/${g.key}`} className="group block h-full">
            <span className="absolute -top-3 left-1/2 z-10 h-6 w-20 -translate-x-1/2 rotate-[-3deg] bg-[#f3e6b6]/80 shadow-sm" aria-hidden />
            <Card className={`flex h-full flex-col ${g.main ? 'border-l-4 border-l-accent/40' : ''}`}>
              <GroupPicture group={g} look={g.options[0] ?? null} yarnsById={yarnsById} eyes={eyes} />
              <h2 className="mt-3 pr-8 font-hand text-3xl leading-none group-hover:text-accent">{g.name}
                {g.types.map((t) => { const [, icon, label] = TYPES.find((x) => x[0] === t) ?? []; return icon && <span key={t} className="ml-2 align-middle font-sans text-base" title={label}>{icon}</span> })}
              </h2>
              {g.main && <p className="mt-1 text-xs text-accent">{'↳'} a variant of {g.main.name}</p>}
              <p className="mt-1 text-sm text-muted">
                {g.piece ? (g.options.length ? `${g.options.length} color option${g.options.length === 1 ? '' : 's'}` : 'No color options yet') : 'Chart'}
              </p>
              <div className={`mt-2 flex flex-wrap gap-2 ${g.variants.length ? 'pr-40' : 'pr-10'}`}>
                {g.options.slice(0, 6).map((l) => (
                  <span key={l.id} className="flex -space-x-1.5" title={l.name}>
                    {used(l, yarnsById).map((id) => <Swatch key={id} yarn={yarnsById[id]} className="h-5 w-5 rounded-full! ring-2 ring-card" />)}
                  </span>
                ))}
                {g.options.length > 6 && <span className="text-xs text-muted">+{g.options.length - 6}</span>}
              </div>
            </Card>
          </a>
          {g.variants.length > 0 && !type && (
            <button type="button" onClick={() => fold(g)} aria-expanded={unfolded.has(g.key)}
              className="absolute bottom-4 right-14 flex h-8 items-center rounded-full border border-[#d9c7ab] bg-[#fffaf2] px-3 text-xs shadow-sm hover:text-accent">
              {unfolded.has(g.key) ? '\u25b4 hide variants' : `\u25b8 ${g.variants.length} variant${g.variants.length === 1 ? '' : 's'}`}
            </button>
          )}
          <button type="button" onClick={() => setEditing(g)} title="Rename, say what it is, or mark as a variant"
            className="absolute bottom-4 right-4 flex h-8 w-8 items-center justify-center rounded-full border border-[#d9c7ab] bg-[#fffaf2] text-sm shadow-sm hover:text-accent"
            aria-label={`Edit ${g.name}`}>{'✎'}</button>
          </div>
        ))}
      </div>
      {editor}
    </>
  )
}

// Rename a saved picture, or mark it as a variant of another (5 color star bag of Star bag)
function GroupEditor({ group, mains, hasVariants, variantOf, library = [], patternId: startPattern = '', types: startTypes = [], onSave, onClose }) {
  const [name, setName] = useState(group.name)
  const [main, setMain] = useState(variantOf)
  const [patternId, setPatternId] = useState(startPattern)
  const [types, setTypes] = useState(startTypes)
  // picking a pattern shows its types (that's what the picture will go by)
  function pickPattern(id) {
    setPatternId(id)
    if (id) setTypes(library.find((p) => p.id === id)?.types ?? [])
  }
  const field = 'mt-1 w-full rounded-xl border border-line bg-page px-3 py-2 font-normal outline-none focus:border-accent'
  function save(e) {
    e.preventDefault()
    if (!name.trim()) return
    onSave({ name: name.trim(), variantOf: main || null, types, patternId: patternId || null })
  }
  return (
    <Modal title={`Edit ${group.name}`} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <label className="block text-sm font-medium">Name
          <input autoFocus required value={name} onChange={(e) => setName(e.target.value)} className={field} />
        </label>
        <label className="block text-sm font-medium">Its pattern in my library <span className="font-normal text-muted">(optional)</span>
          <select value={patternId} onChange={(e) => pickPattern(e.target.value)} className={field}>
            <option value="">None</option>
            {[...library].sort((a, b) => a.name.localeCompare(b.name)).map((p) => <option key={p.id} value={p.id}>{p.name}{p.designer ? ` (${p.designer})` : ''}</option>)}
          </select>
          {!library.length && <span className="mt-1 block text-xs font-normal text-muted">Add patterns in the Pattern library on My makes.</span>}
        </label>
        <fieldset>
          <legend className="text-sm font-medium">What it is <span className="font-normal text-muted">(pick any)</span></legend>
          {patternId && <span className="block text-xs text-muted">Shared with the {library.find((p) => p.id === patternId)?.name} pattern: changing it here changes it there too.</span>}
          <div className="mt-1 flex flex-wrap gap-2 text-sm">
            {TYPES.map(([t, icon, label]) => {
              const on = types.includes(t)
              return (
                <button key={t} type="button" aria-pressed={on} onClick={() => setTypes(on ? types.filter((x) => x !== t) : [...types, t])}
                  className={`rounded-full border px-3 py-1 transition ${on ? 'border-accent bg-accent text-white' : 'border-line bg-card hover:border-accent hover:text-accent'}`}>
                  {icon} {label}
                </button>
              )
            })}
          </div>
          {main && !types.length && <span className="mt-1 block text-xs text-muted">Left empty, a variant goes by its main picture&apos;s.</span>}
        </fieldset>
        <label className="block text-sm font-medium">A variant of <span className="font-normal text-muted">(optional)</span>
          {hasVariants
            ? <span className="mt-1 block text-xs font-normal text-muted">Other pictures are variants of this one, so it can&apos;t be a variant itself.</span>
            : (
              <select value={main} onChange={(e) => setMain(e.target.value)} className={field}>
                <option value="">Its own pattern</option>
                {[...mains].sort((a, b) => a.name.localeCompare(b.name)).map((g) => <option key={g.key} value={g.key}>{g.name}</option>)}
              </select>
            )}
        </label>
        <div className="flex gap-2 pt-2">
          <Button type="submit">Save</Button>
          <Button variant="quiet" onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Modal>
  )
}

const used = (l, yarnsById) => [...new Set(l.mapping.filter(Boolean))].filter((id) => yarnsById[id])

// One saved pattern: the photo as it is, then every color option side by side
function PatternPage({ group, variants = [], makes = [], setMakes, libraryPattern = null, yarnsById, eyes, openLook, setLooks, onEdit }) {
  const { options, piece, pattern, name, main } = group
  function removeOption(look) {
    if (!confirm(`Delete "${look.name}"?`)) return
    setLooks((prev) => prev.filter((l) => l.id !== look.id))
    if (group.looks.length === 1) {
      if (piece) forgetLookParts(piece).catch(() => {}) // the last thing saved for it
      window.location.hash = '#/looks'
    }
  }
  function removeAll() {
    if (!confirm(`Delete ${name} and all its color options?`)) return
    const ids = new Set(group.looks.map((l) => l.id))
    setLooks((prev) => prev.filter((l) => !ids.has(l.id)))
    if (piece) forgetLookParts(piece).catch(() => {})
    window.location.hash = '#/looks'
  }
  // "I made this": a color option goes into My makes under its own name, with its picture and yarn; made again,
  // that make's count goes up. A new one takes the price, pattern and materials of a make from the same piece.
  const [justMade, setJustMade] = useState(null) // the option just added, for a moment
  const makeOf = (l) => makes.find((m) => m.lookId === l.id) ?? makes.find((m) => !m.lookId && m.name.trim().toLowerCase() === l.name.trim().toLowerCase())
  function madeIt(l) {
    const have = makeOf(l)
    if (have) setMakes((prev) => prev.map((m) => (m.id === have.id ? { ...m, qty: (m.qty ?? 0) + 1, lookId: m.lookId ?? l.id } : m)))
    else {
      const kin = makes.find((m) => options.some((o) => o.id === m.lookId))
      setMakes((prev) => [{
        id: uid(), name: l.name, price: kin?.price ?? null, qty: 1, photoIds: [], lookId: l.id, patternId: kin?.patternId ?? libraryPattern?.id ?? null,
        yarnIds: used(l, yarnsById), materials: kin?.materials ?? [], notes: '', created: Date.now(),
      }, ...prev])
    }
    setJustMade(l.id)
    setTimeout(() => setJustMade((id) => (id === l.id ? null : id)), 2500)
  }
  const start = group.looks[0] // the newest: opening it brings back the parts and the last colors
  // a painted photo's color options fold away under their heading (remembered across patterns and visits)
  const [optionsOpen, setOptionsOpen] = useStored('saved-options-open', false)
  const folds = Boolean(piece) && options.length > 0
  const showOptions = !folds || optionsOpen

  return (
    <>
      <a href="#/looks" className="font-hand text-xl text-muted hover:text-accent">← all saved</a>
      <header className="fade-up mt-1 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-bold">{name}</h1>
          <p className="mt-1 text-muted">{piece ? `${options.length} color option${options.length === 1 ? '' : 's'}` : 'Chart'} · from {pattern.name}</p>
          {main && <p className="mt-1 text-sm text-muted">{'↳'} a variant of <a href={`#/looks/${main.key}`} className="text-accent hover:underline">{main.name}</a></p>}
          {variants.length > 0 && (
            <p className="mt-1 text-sm text-muted">variants: {variants.map((v, i) => <span key={v.key}>{i ? ', ' : ''}<a href={`#/looks/${v.key}`} className="text-accent hover:underline">{v.name}</a></span>)}</p>
          )}
        </div>
        <div className="flex gap-2">
          <Button onClick={() => openLook(start)}>{piece ? '✨ Try new colors' : 'Open'}</Button>
          <Button variant="outline" onClick={onEdit}>{'✎'} Edit</Button>
          <Button variant="quiet" onClick={removeAll}>Delete</Button>
        </div>
      </header>

      {/* the original, as big as before, on its own: it's your photo, not one of the color options */}
      {piece && (
        <Card className="mt-6 flex flex-col sm:w-1/2 lg:w-1/3">
          <GroupPicture group={group} look={null} yarnsById={yarnsById} eyes={eyes} />
          <h2 className="mt-3 font-hand text-2xl leading-none">The original</h2>
          <p className="mt-1 text-xs text-muted">Your photo, as it is.</p>
        </Card>
      )}

      {/* each color option as a small pinned-up snapshot, like My makes */}
      {folds && (
        <h2 className="mt-8">
          <button type="button" onClick={() => setOptionsOpen((o) => !o)} aria-expanded={optionsOpen}
            className="flex items-center gap-2 font-display text-2xl font-bold hover:text-accent">
            <span className="inline-block w-5 text-base text-muted transition" style={{ rotate: optionsOpen ? '90deg' : '0deg' }} aria-hidden>{'\u25b8'}</span>
            Color options <span className="font-body text-base font-normal text-muted">({options.length})</span>
          </button>
        </h2>
      )}
      {showOptions && <div className="unfold mt-6 grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5">
        {options.map((l, i) => {
          const eye = eyes.find((e) => e.id === l.eye)
          return (
            <Snapshot key={l.id} index={i}>
              <button type="button" onClick={() => openLook(l)} className="block w-full" aria-label={`Open ${l.name}`} title="Open in the Picture tool">
                <GroupPicture group={group} look={l} yarnsById={yarnsById} eyes={eyes} />
              </button>
              <h2 className="mt-2 truncate font-hand text-xl leading-none" title={l.name}>{l.name}</h2>
              {/* the yarn, rolled up to a row of swatches; open it for their names */}
              <details className="group/yarn mt-1.5 text-xs">
                <summary className="flex cursor-pointer list-none items-center gap-1 [&::-webkit-details-marker]:hidden"
                  title="Show the yarn names">
                  <span className="flex -space-x-1">
                    {used(l, yarnsById).map((id) => <Swatch key={id} yarn={yarnsById[id]} className="h-4 w-4 rounded-full! ring-2 ring-white" />)}
                  </span>
                  {eye && <EyeIcon eye={eye} size={15} />}
                  <span className="ml-0.5 text-muted group-open/yarn:hidden">{'\u25be'}</span>
                  <span className="ml-0.5 hidden text-muted group-open/yarn:inline">{'\u25b4'}</span>
                </summary>
                <ul className="mt-1.5 space-y-1">
                  {used(l, yarnsById).map((id) => (
                    <li key={id} className="flex items-center gap-1.5"><Swatch yarn={yarnsById[id]} className="h-4 w-4" /><span className="truncate">{yarnsById[id].name}</span></li>
                  ))}
                  {eye && <li className="flex items-center gap-1.5"><EyeIcon eye={eye} size={16} />{eye.name} eyes</li>}
                </ul>
              </details>
              {(() => {
                const made = makeOf(l)
                return (
                  <div className="mt-2 text-xs">
                    <button type="button" onClick={() => madeIt(l)} title={made ? `Add one more to ${made.name} in My makes` : 'Add it to My makes'}
                      className="w-full rounded-full bg-accent-soft px-2 py-1 text-accent hover:brightness-95">
                      {justMade === l.id ? '\u2713 Added to My makes' : made ? '\u{1F9F6} I made another' : '\u{1F9F6} I made this'}
                    </button>
                    {made && <a href="#/makes" className="mt-1 block text-center text-muted hover:text-accent">In My makes{made.qty ? ` \u00b7 ${made.qty} on hand` : ''}</a>}
                  </div>
                )
              })()}
              <div className="mt-auto flex items-center gap-1 pt-2 text-xs">
                <button type="button" onClick={() => openLook(l)} className="flex-1 rounded-full border border-line px-2 py-1 hover:border-accent hover:text-accent">Open</button>
                <button type="button" onClick={() => removeOption(l)} className="rounded-full px-2 py-1 text-muted hover:text-accent">Delete</button>
              </div>
            </Snapshot>
          )
        })}
        {piece && options.length === 0 && (
          <Snapshot index={0}>
            <div className="flex flex-1 flex-col items-center justify-center py-6 text-center text-sm text-muted">
              <span className="text-3xl">{'\u{1F3A8}'}</span>
              <p className="mt-1">No color options yet.</p>
              <button type="button" onClick={() => openLook(start)} className="mt-2 rounded-full bg-accent px-3 py-1 text-xs text-white hover:brightness-110">{'\u2728'} Try new colors</button>
            </div>
          </Snapshot>
        )}
      </div>}
    </>
  )
}

// A small pinned-up snapshot card, tilted a little, like the cards on My makes
function Snapshot({ index, children }) {
  return (
    <div className="relative transition hover:-translate-y-1" style={{ rotate: `${[-1.2, 0.8, -0.4, 1.1][index % 4]}deg` }}>
      <span className="absolute -top-2 left-1/2 z-10 h-4 w-4 -translate-x-1/2 rounded-full bg-accent shadow ring-2 ring-white/70" aria-hidden />
      <div className="flex h-full flex-col rounded-sm bg-white p-2 pb-2.5 shadow-[0_4px_14px_rgba(80,50,20,0.18)]">{children}</div>
    </div>
  )
}

// The picture for a pattern: `look` in its yarn, or the photo as it is when `look` is null
function GroupPicture({ group, look, yarnsById, eyes }) {
  const [parts, setParts] = useState(null) // the piece's painted parts
  useEffect(() => {
    if (!group.piece) return
    let live = true
    loadLookParts(group.piece).then((p) => live && setParts(p ?? null)).catch(() => {})
    return () => { live = false }
  }, [group.piece])
  const first = group.looks[0]
  const shown = useMemo(() => look ?? { ...first, mapping: first.mapping.map(() => null) }, [look, first])
  const eye = look ? eyes.find((e) => e.id === look.eye) ?? null : null
  const labelsOf = group.piece ? parts?.parts : group.pattern.parts
  return (
    <LookPicture look={shown} pattern={group.pattern} mask={group.piece ? parts?.mask : null} waiting={Boolean(group.piece) && !parts}
      yarnsById={yarnsById} eye={eye} eyesLabel={(labelsOf?.findIndex((p) => p.eyes) ?? -1) + 1} />
  )
}

// Draw one saved look. `mask` is the piece's painted parts (looks saved before pieces existed use the photo's).
function LookPicture({ look, pattern, mask, waiting, yarnsById, eye, eyesLabel }) {
  const ref = useRef(null)
  useEffect(() => {
    if (waiting) return
    let live = true
    getPixels(pattern.dataUrl).then((image) => {
      const canvas = ref.current
      if (!live || !canvas) return
      let labels, palette
      if (look.mode === 'parts') {
        labels = mask ?? pattern.mask
        if (labels?.length !== image.width * image.height) return
        palette = partColors(image, labels, look.mapping.length - 1)
      } else {
        palette = look.palette
        labels = labelPixels(image, palette)
      }
      canvas.width = image.width
      canvas.height = image.height
      const ctx = canvas.getContext('2d')
      ctx.putImageData(paint(image, palette, labels, look.mapping, yarnsById, { shading: look.shading }), 0, 0)
      if (look.mode === 'parts') drawEyes(ctx, labels, image.width, image.height, eyesLabel, eye)
    })
    return () => { live = false }
  }, [look, pattern, mask, waiting, yarnsById, eye, eyesLabel])
  return (
    <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl bg-page">
      <canvas ref={ref} className="max-h-full max-w-full" />
    </div>
  )
}
