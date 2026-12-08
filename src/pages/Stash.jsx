import { useEffect, useMemo, useRef, useState } from 'react'
import { rgbToHex, swatchBackground, yarnColorsFromPhoto } from '../color'
import { shrinkPhoto, uid } from '../store'
import { STARTER_YARNS, brandSkipped, leftOutOfSurprise } from '../yarns'
import { BRAND_NAMES, sleeveFor } from '../brands'
import { Button, Modal, Swatch } from '../components/ui'

const STYLES = [
  ['solid', 'Solid', 'one color'],
  ['variegated', 'Multicolor', 'changes color every few stitches'],
  ['stripe', 'Self-striping', 'wide bands of color'],
  ['ombre', 'Ombre', 'a slow fade from one color to the next'],
  ['speckle', 'Speckled', 'one main color (the first) with little flecks'],
  ['stonewash', 'Stonewash', 'one color, softly mottled lighter and darker'],
]

// Your yarn: every skein as a swatch. Click one to fix its colors, count or name.
export default function Stash({ yarns, setYarns, yarnPhotos, setYarnPhoto, skipBrands = [], setSkipBrands = () => {} }) {
  const [search, setSearch] = useState('')
  const photoInput = useRef(null)
  const [photoFor, setPhotoFor] = useState(null) // which yarn the next chosen photo belongs to
  const askPhoto = (id) => { setPhotoFor(id); photoInput.current.click() }
  async function takePhoto(file) {
    if (!file || !photoFor) return
    try { setYarnPhoto(photoFor, await shrinkPhoto(file)) } catch (e) { alert(e.message) }
  }
  const [filter, setFilter] = useState('all')
  const [brand, setBrand] = useState('') // '' = every brand
  const brands = useMemo(() => [...new Set([...BRAND_NAMES.filter((b) => yarns.some((yn) => yn.brand === b)), ...yarns.map((yn) => yn.brand).filter(Boolean)])], [yarns])
  const [editing, setEditing] = useState(null) // a copy of the yarn being edited

  const list = useMemo(() => yarns.filter((yn) => {
    if (!yn.name.toLowerCase().includes(search.toLowerCase())) return false
    if (brand && yn.brand !== brand) return false
    if (filter === 'stock') return yn.qty !== 0
    if (filter === 'out') return yn.qty === 0
    if (filter === 'multi') return yn.colors.length > 1
    if (filter === 'sparkle') return yn.sparkle
    if (filter === 'guessed') return yn.guessed
    return true
  }), [yarns, search, filter, brand])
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
          <h1 className="font-display text-4xl font-bold">My yarn shelf</h1>
          <p className="mt-1 text-muted">{yarns.length} yarns · {yarns.filter((yn) => yn.qty > 0).reduce((s, yn) => s + yn.qty, 0)} skeins counted</p>
        </div>
        <Button onClick={() => setEditing({ id: uid(), name: '', brand: brand || brands[0] || 'I Love This Yarn', colors: ['#cc8899'], style: 'solid', sparkle: false, qty: 1, guessed: false })}>+ Add a yarn</Button>
      </header>

      {guessedCount > 0 && (
        <p className="mt-4 rounded-2xl bg-accent-soft px-4 py-3 text-sm">
          🎨 {guessedCount} yarns still have <b>estimated</b> colors, guessed from their names. Add your photo of the skein (the 📷 on its tag) and its real color is taken from the photo.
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
      {brands.length > 1 && (
        <div className="mt-2 flex flex-wrap items-center gap-2" role="group" aria-label="Brand">
          {['', ...brands].map((b) => {
            const sleeve = b ? sleeveFor(b) : null
            return (
              <button key={b || 'all'} type="button" onClick={() => setBrand(b)}
                className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm ${brand === b ? 'border-accent bg-accent-soft text-ink' : 'border-line bg-card text-muted hover:text-ink'}`}>
                {sleeve && <span className="h-3.5 w-3.5 rounded-sm border border-black/15" style={{ background: sleeve.stripe ?? sleeve.paper }} aria-hidden />}
                {b || 'Every brand'} <span className="text-xs opacity-70">{b ? yarns.filter((yn) => yn.brand === b).length : yarns.length}</span>
              </button>
            )
          })}
        </div>
      )}
      {brand && (
        <label className="mt-2 flex w-fit items-center gap-2 rounded-full border border-line bg-card px-3 py-1 text-sm">
          <input type="checkbox" checked={brandSkipped(brand, skipBrands)}
            onChange={(e) => setSkipBrands((prev) => (e.target.checked ? [...prev.filter((b) => !brandSkipped(b, [brand])), brand] : prev.filter((b) => !brandSkipped(b, [brand]))))} />
          Leave {brand} out of {'\u{1F3B2}'} Surprise me <span className="text-xs text-muted">(you can still pick it yourself)</span>
        </label>
      )}

      {/* the yarn shelf: every yarn as its skeins (one per skein you have, up to three), with a tag on top */}
      <div className="shelf mt-5 grid auto-rows-[178px] grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-x-3">
        {list.map((yn, i) => (
          <div key={yn.id} className="flex flex-col items-center justify-end pb-[22px]">
            <div className="relative mb-2 w-full max-w-[124px] rounded-md border border-[#d9c7ab] bg-card px-2 pb-1 pt-2 text-center shadow-sm" style={{ rotate: `${[-2, 1.5, -0.5, 2, -1.5][i % 5]}deg` }}>
              <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full border-2 border-[#d9c7ab] bg-page" aria-hidden />
              {leftOutOfSurprise(yn, skipBrands) && (
                // a little crossed-out die: Surprise me leaves this yarn out
                <span className="absolute -left-2 -top-2 flex h-6 w-6 items-center justify-center overflow-hidden rounded-full bg-card text-xs shadow ring-1 ring-[#d9c7ab]"
                  title="Not in Surprise me (you can still pick it yourself)" role="img" aria-label="Not in Surprise me">
                  <span className="opacity-60">{'\u{1F3B2}'}</span>
                  <span className="absolute h-0.5 w-7 rotate-45 bg-accent" aria-hidden />
                </span>
              )}
              <button type="button" onClick={() => setEditing({ ...yn })} className="block w-full truncate font-hand text-xl leading-none hover:text-accent" title={yn.name}>{yn.name}</button>
              <span className="block truncate text-[10px] text-muted">{brands.length > 1 && !brand ? `${yn.brand} · ` : ''}{yn.guessed ? 'estimated · ' : ''}{STYLES.find((s) => s[0] === yn.style)?.[1]}{yn.sparkle ? ' · sparkle' : ''}</span>
              <div className="mt-0.5 flex items-center justify-between text-xs">
                <button type="button" onClick={() => setQty(yn.id, Math.max(0, (yn.qty ?? 1) - 1))} className="h-5 w-5 rounded-full border border-line leading-none hover:border-accent" aria-label={`One less ${yn.name}`}>−</button>
                <span className="text-muted">{yn.qty === null ? 'how many?' : yn.qty === 0 ? 'out' : `×${yn.qty}`}</span>
                <button type="button" onClick={() => setQty(yn.id, (yn.qty ?? 0) + 1)} className="h-5 w-5 rounded-full border border-line leading-none hover:border-accent" aria-label={`One more ${yn.name}`}>+</button>
              </div>
              {yarnPhotos[yn.id]
                ? <button type="button" onClick={() => setEditing({ ...yn })} className="absolute -right-3 -top-3 h-9 w-9 rotate-6 overflow-hidden rounded-sm border-2 border-white shadow" aria-label={`Your photo of ${yn.name}`}><img src={yarnPhotos[yn.id]} alt="" className="h-full w-full object-cover" /></button>
                : <button type="button" onClick={() => askPhoto(yn.id)} className="absolute -right-2 -top-2 rounded-full bg-card px-1 text-sm shadow hover:scale-110" title="Add your photo of it" aria-label={`Add your photo of ${yn.name}`}>📷</button>}
            </div>
            <button type="button" onClick={() => setEditing({ ...yn })} aria-label={`Edit ${yn.name}`} className="transition hover:-translate-y-1">
              <SkeinStack yarn={yn} />
            </button>
          </div>
        ))}
      </div>
      {list.length === 0 && <p className="py-10 text-center text-muted">No yarn matches that.</p>}

      <p className="mt-10 text-center text-xs text-muted">
        Want the original list back? <button type="button" className="underline hover:text-accent" onClick={() => confirm('Put back the starting yarn list? Your color edits and counts will be lost.') && setYarns(STARTER_YARNS)}>Start over</button>
      </p>

      <input ref={photoInput} type="file" accept="image/*" className="hidden" onChange={(e) => { takePhoto(e.target.files[0]); e.target.value = '' }} />
      {editing && <YarnEditor yarn={editing} isNew={!yarns.some((yn) => yn.id === editing.id)} onSave={save} onRemove={remove} onClose={() => setEditing(null)}
        photo={yarnPhotos[editing.id]} onPhoto={(dataUrl) => setYarnPhoto(editing.id, dataUrl)} skipBrands={skipBrands} />}
    </>
  )
}

// A skein like the ones from the store: a wound log of yarn with its brand's paper band round the middle
function Skein({ yarn, className = '' }) {
  const sleeve = sleeveFor(yarn.brand)
  const mark = yarn.sparkle ? sleeve.sparkleMark : sleeve.mark
  return (
    <span className={`relative block h-[42px] w-[96px] overflow-hidden rounded-full shadow-[0_3px_4px_rgba(60,35,15,0.3)] ${className}`} style={{ background: swatchBackground(yarn) }}>
      {/* the wraps of yarn, and the light on a round log */}
      <span className="absolute inset-0" style={{ background: 'repeating-linear-gradient(112deg, rgba(255,255,255,0.2) 0 1.5px, transparent 1.5px 4px, rgba(0,0,0,0.1) 4px 5px, transparent 5px 7px)' }} />
      <span className="absolute inset-0" style={{ background: 'linear-gradient(rgba(255,255,255,0.35), transparent 35%, transparent 60%, rgba(0,0,0,0.3)), radial-gradient(ellipse 22% 60% at 4% 50%, rgba(0,0,0,0.25), transparent), radial-gradient(ellipse 22% 60% at 96% 50%, rgba(0,0,0,0.25), transparent)' }} />
      {/* the brand's paper band */}
      <span className={`absolute inset-y-0 left-1/2 flex w-[34%] -translate-x-1/2 items-center justify-center border-x border-dashed border-black/15 leading-none ${sleeve.font === 'hand' ? 'font-hand text-[15px]' : 'text-[11px] font-black'}`}
        style={{ background: sleeve.paper, color: sleeve.ink, backgroundImage: `${sleeve.stripe ? `linear-gradient(${sleeve.stripe} 0 18%, transparent 18% 82%, ${sleeve.stripe} 82%), ` : ''}linear-gradient(rgba(255,255,255,0.5), transparent 40%, rgba(0,0,0,0.12))` }}
        title={yarn.brand}>{mark}</span>
    </span>
  )
}

// One skein per skein you have, stacked like logs (up to three); a dotted outline when you're out of it
function SkeinStack({ yarn }) {
  if (yarn.qty === 0) return <span className="block h-[42px] w-[96px] rounded-full border-2 border-dashed border-wood-dark/40 opacity-60" title="Out of it" />
  const n = Math.min(3, Math.max(1, yarn.qty ?? 1))
  if (n === 1) return <Skein yarn={yarn} />
  return (
    <span className="flex flex-col items-center">
      <Skein yarn={yarn} className="-mb-2 z-10 scale-95" />
      <span className="flex">{n === 3 ? <><Skein yarn={yarn} className="-mr-6 scale-95" /><Skein yarn={yarn} className="scale-95" /></> : <Skein yarn={yarn} />}</span>
    </span>
  )
}

function YarnEditor({ yarn, isNew, onSave, onRemove, onClose, photo, onPhoto, skipBrands = [] }) {
  const [draft, setDraft] = useState(yarn)
  const [pickingFor, setPickingFor] = useState(0) // which color "Pick from a photo" sets
  const set = (changes) => setDraft((d) => ({ ...d, ...changes }))
  const setColor = (i, hex) => set({ colors: draft.colors.map((c, k) => (k === i ? hex : c)), guessed: false })
  // still the list's colors (guessed, or from the store's photo), not ones you set: a new photo of it sets them
  const listColors = draft.guessed || JSON.stringify(draft.colors) === JSON.stringify(STARTER_YARNS.find((s) => s.id === draft.id)?.colors)
  // take this yarn's colors from your photo of it (as many colors as it has); shown here, kept when you save
  const [measuring, setMeasuring] = useState(false)
  async function fromPhoto(dataUrl) {
    setMeasuring(true)
    try {
      const colors = await yarnColorsFromPhoto(draft, dataUrl)
      if (colors.length) set({ colors, guessed: false })
    } catch { /* leave the colors as they are */ } finally { setMeasuring(false) }
  }

  return (
    <Modal title={isNew ? 'Add a yarn' : 'Edit yarn'} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (draft.name.trim()) onSave({ ...draft, name: draft.name.trim() }) }} className="space-y-4">
        <Swatch yarn={draft} photo={photo} className="h-24 w-full" />
        <label className="block text-sm font-medium">Name
          <input autoFocus={isNew} value={draft.name} onChange={(e) => set({ name: e.target.value })} required
            className="mt-1 w-full rounded-xl border border-line bg-page px-3 py-2 font-normal outline-none focus:border-accent" />
        </label>
        <label className="block text-sm font-medium">Brand
          <input value={draft.brand} onChange={(e) => set({ brand: e.target.value })} list="brand-names"
            className="mt-1 w-full rounded-xl border border-line bg-page px-3 py-2 font-normal outline-none focus:border-accent" />
          <datalist id="brand-names">{BRAND_NAMES.map((b) => <option key={b} value={b} />)}</datalist>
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
          {photo && (
            <button type="button" onClick={() => fromPhoto(photo)} disabled={measuring}
              className="mt-2 rounded-full border border-line px-3 py-1 text-sm hover:border-accent hover:text-accent disabled:opacity-50">
              {measuring ? 'Measuring\u2026' : '\u{1F3A8} Use my photo\u2019s colors'}
            </button>
          )}
          <PhotoPicker src={photo} onNewPhoto={(dataUrl) => { onPhoto(dataUrl); if (listColors) fromPhoto(dataUrl) }} onPick={(hex) => setColor(Math.min(pickingFor, draft.colors.length - 1), hex)}
            label={draft.style === 'solid' ? 'the color' : `color ${pickingFor + 1} (click a color above to switch)`} />
        </fieldset>

        <label className="block text-sm font-medium">Store link <span className="font-normal text-muted">(the yarn's page, so you can find it again)</span>
          <span className="mt-1 flex gap-2">
            <input type="url" value={draft.link ?? ''} onChange={(e) => set({ link: e.target.value.trim() || null })} placeholder="https://www.hobbylobby.com/…"
              className="min-w-0 flex-1 rounded-xl border border-line bg-page px-3 py-2 font-normal outline-none focus:border-accent" />
            {/^https?:\/\//.test(draft.link ?? '') && <a href={draft.link} target="_blank" rel="noreferrer" className="self-center whitespace-nowrap text-sm font-normal text-accent underline">Open ↗</a>}
          </span>
        </label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.sparkle} onChange={(e) => set({ sparkle: e.target.checked })} /> ✨ Sparkle</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(draft.noRandom) || brandSkipped(draft.brand, skipBrands)} disabled={brandSkipped(draft.brand, skipBrands)}
          onChange={(e) => set({ noRandom: e.target.checked })} /> Leave it out of {'\u{1F3B2}'} Surprise me
          {brandSkipped(draft.brand, skipBrands) && <span className="text-xs text-muted">(all {draft.brand} is left out: change that on the shelf)</span>}
        </label>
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
