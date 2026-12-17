import { useEffect, useRef, useState } from 'react'
import { forgetLookParts, forgetPattern, forgetYarnPhoto, loadLookParts, loadPatterns, pieceOf, loadYarnPhotos, storePattern, storeYarnPhoto, useStored } from './store'
import { STARTER_YARNS, YARN_LIST_VERSION } from './yarns'
import { EYES_LINK, STARTER_EYES } from './eyes'
import { MATERIAL_LIST_VERSION, STARTER_MATERIALS } from './materials'
import { MAKE_LIST_VERSION, STARTER_MAKES } from './makes'
import { yarnColorsFromPhoto } from './color'
import Preview from './pages/Preview'
import Stash from './pages/Stash'
import Looks from './pages/Looks'
import Materials from './pages/Materials'
import Makes from './pages/Makes'
import { loadBackup, saveBackup } from './backup'

// The whole site: the top bar, and whichever page the address (#/ for your yarn, #/materials, #/picture, #/looks,
// #/makes) asks for.
// Everything you make is kept here and handed to the pages.
const PAGES = [['', 'My yarn'], ['materials', 'Materials'], ['picture', 'Picture tool'], ['looks', 'Saved'], ['makes', 'My makes']]

function useRoute() {
  const read = () => window.location.hash.replace(/^#\/?/, '')
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const onHash = () => { setRoute(read()); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  return route
}

export default function App() {
  const route = useRoute()
  const [yarns, setYarns] = useStored('yarns', STARTER_YARNS)
  const [yarnListVersion, setYarnListVersion] = useStored('yarn-list-version', 1) // which yarns from the list you've been given
  const [skipBrands, setSkipBrands] = useStored('surprise-skip-brands', ['Caron']) // brands Surprise me leaves out
  const [looks, setLooks] = useStored('looks', [])
  const [current, setCurrent] = useStored('current-pattern', null)
  const [savedPatterns, setSavedPatterns] = useStored('saved-patterns', {}) // Saved: a picture's key -> its pattern in the library ('' = none)
  const [savedTypes, setSavedTypes] = useStored('saved-types', {}) // Saved: a picture's key -> what it is ['fidget', …]
  const [savedVariants, setSavedVariants] = useStored('saved-variants', {}) // Saved: a picture's key -> the one it's a variant of
  const [work, setWork] = useStored('work', {}) // per pattern: the yarn picked for each color / part
  const [eyes, setEyes] = useStored('my-eyes', STARTER_EYES) // your safety eyes
  const [materials, setMaterials] = useStored('materials', []) // beads, pearls, marbles, hair clips, …
  const [materialListVersion, setMaterialListVersion] = useStored('material-list-version', 0) // which listed materials you've been given
  const [makes, setMakes] = useStored('makes', []) // things you've made
  const [makeListVersion, setMakeListVersion] = useStored('make-list-version', 0) // which listed makes you've been given
  const [library, setLibrary] = useStored('pattern-library', []) // your PDF and video patterns
  const [yarnPhotos, setYarnPhotos] = useState({}) // yarn id -> your photo of it
  const [patterns, setPatterns] = useState([])
  const [loaded, setLoaded] = useState(false)
  const [storageProblem, setStorageProblem] = useState(false)

  // Yarns still on a guessed color pick up the measured one from the starting list, and yarns you haven't
  // changed pick up fixes to it (like a new style). Keeps your counts; yarns you've edited are left alone.
  // Yarns added to the list since your last visit go on your shelf (unless you already have one by that name).
  useEffect(() => {
    setYarns((prev) => {
      let changed = false
      const have = (s) => prev.some((yn) => yn.id === s.id || (yn.name.trim().toLowerCase() === s.name.toLowerCase() && (yn.brand ?? 'I Love This Yarn') === s.brand))
      const added = STARTER_YARNS.filter((s) => (s.since ?? 1) > yarnListVersion && !have(s))
      if (added.length) changed = true
      const next = [...prev, ...added].map((yn) => {
        const measured = STARTER_YARNS.find((s) => s.id === yn.id && !s.guessed)
        if (!measured) return yn
        const same = !yn.guessed && JSON.stringify(yn.colors) === JSON.stringify(measured.colors)
        if (!(yn.guessed || same) || (same && yn.style === measured.style && (measured.link == null || yn.link === measured.link))) return yn
        changed = true
        return { ...measured, qty: yn.qty, link: measured.link ?? yn.link } // a link you added stays
      })
      return changed ? next : prev
    })
    setYarnListVersion(YARN_LIST_VERSION)
  }, [setYarns]) // eslint-disable-line react-hooks/exhaustive-deps

  // Your eyes from the starting list all come from one Amazon set: the ones without a link get it
  useEffect(() => {
    setEyes((prev) => {
      const missing = (e) => !e.link && STARTER_EYES.some((s) => s.id === e.id)
      return prev.some(missing) ? prev.map((e) => (missing(e) ? { ...e, store: e.store || 'Amazon', link: EYES_LINK } : e)) : prev
    })
  }, [setEyes])

  // Materials added to the starting list since your last visit go in your drawer (unless you already have one
  // by that name from that store)
  useEffect(() => {
    setMaterials((prev) => {
      const have = (s) => prev.some((m) => m.id === s.id || (m.name.trim().toLowerCase() === s.name.toLowerCase() && (m.store ?? '').trim().toLowerCase() === s.store.toLowerCase()))
      const added = STARTER_MATERIALS.filter((s) => s.since > materialListVersion && !have(s)).map(({ since, was, ...m }) => m) // eslint-disable-line no-unused-vars
      // corrections: a listed material still holding a value it used to have gets the right one
      let fixed = false
      const next = [...prev, ...added].map((m) => {
        const s = STARTER_MATERIALS.find((x) => x.id === m.id && x.was)
        if (!s) return m
        const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)
        const changes = Object.fromEntries(Object.entries(s.was).filter(([k, old]) => same(m[k], old) && !same(m[k], s[k])).map(([k]) => [k, s[k]]))
        if (!Object.keys(changes).length) return m
        fixed = true
        return { ...m, ...changes }
      })
      return added.length || fixed ? next : prev
    })
    setMaterialListVersion(MATERIAL_LIST_VERSION)
  }, [setMaterials]) // eslint-disable-line react-hooks/exhaustive-deps

  // Makes added to the list since your last visit go in My makes (unless you already have one by that name)
  useEffect(() => {
    setMakes((prev) => {
      const have = (s) => prev.some((m) => m.id === s.id || m.name.trim().toLowerCase() === s.name.toLowerCase())
      const added = STARTER_MAKES.filter((s) => s.since > makeListVersion && !have(s)).map(({ since, ...m }) => m) // eslint-disable-line no-unused-vars
      // one you already had by that name, without a price, gets the listed price (its count stays yours)
      let priced = false
      const next = prev.map((m) => {
        const s = m.price == null && STARTER_MAKES.find((x) => x.since > makeListVersion && x.name.toLowerCase() === m.name.trim().toLowerCase())
        if (!s) return m
        priced = true
        return { ...m, price: s.price }
      })
      return added.length || priced ? [...next, ...added] : prev
    })
    setMakeListVersion(MAKE_LIST_VERSION)
  }, [setMakes]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadYarnPhotos()
      .then((list) => setYarnPhotos(Object.fromEntries(list.map((p) => [p.id, p.dataUrl]))))
      .catch(() => setStorageProblem(true))
    loadPatterns()
      .then((ps) => setPatterns(ps.sort((a, b) => a.created - b.created)))
      .catch(() => setStorageProblem(true))
      .finally(() => setLoaded(true))
  }, [])

  // Add a pattern, or change some of its fields. Changes are merged into the newest version, so two quick
  // changes in a row (renaming a part, then painting) can't undo each other.
  function savePattern(p) {
    setPatterns((prev) => {
      const old = prev.find((x) => x.id === p.id)
      const merged = old ? { ...old, ...p } : p
      storePattern(merged).catch(() => setStorageProblem(true))
      return old ? prev.map((x) => (x.id === p.id ? merged : x)) : [...prev, merged]
    })
  }
  function removePattern(id) {
    setPatterns((prev) => prev.filter((p) => p.id !== id))
    setLooks((prev) => {
      new Set(prev.filter((l) => l.patternId === id).map(pieceOf).filter(Boolean)).forEach((piece) => forgetLookParts(piece).catch(() => {}))
      return prev.filter((l) => l.patternId !== id)
    })
    setWork((prev) => { const next = { ...prev }; delete next[id]; return next })
    forgetPattern(id).catch(() => {})
  }
  function setYarnPhoto(id, dataUrl) {
    setYarnPhotos((prev) => { const next = { ...prev }; if (dataUrl) next[id] = dataUrl; else delete next[id]; return next })
    ;(dataUrl ? storeYarnPhoto(id, dataUrl) : forgetYarnPhoto(id)).catch(() => setStorageProblem(true))
    // your photo sets the yarn's colors, unless you've set them yourself
    const yarn = yarns.find((yn) => yn.id === id)
    if (dataUrl && yarn && untouched(yarn)) colorFromPhoto(yarn, dataUrl)
  }
  // A yarn whose colors are still the list's (guessed from the name, or from the store's photo), not ones you set
  const untouched = (yn) => yn.guessed || JSON.stringify(yn.colors) === JSON.stringify(STARTER_YARNS.find((s) => s.id === yn.id)?.colors)
  function colorFromPhoto(yarn, dataUrl) {
    yarnColorsFromPhoto(yarn, dataUrl).then((colors) => {
      if (colors.length) setYarns((prev) => prev.map((yn) => (yn.id === yarn.id && untouched(yn) ? { ...yn, colors, guessed: false, fromPhoto: true } : yn)))
    }).catch(() => {})
  }
  // Yarns that have your photo but still show the list's colors (photos added before photos set colors) take
  // their colors from your photo
  useEffect(() => {
    for (const yn of yarns) if (yarnPhotos[yn.id] && !yn.fromPhoto && untouched(yn)) colorFromPhoto(yn, yarnPhotos[yn.id])
  }, [yarnPhotos]) // eslint-disable-line react-hooks/exhaustive-deps
  async function openLook(look) {
    const pattern = patterns.find((p) => p.id === look.patternId)
    if (!pattern) return
    if (look.mode === 'parts') {
      // put the photo's parts back the way they were when this look was saved
      const piece = pieceOf(look)
      const saved = piece ? await loadLookParts(piece).catch(() => null) : null
      savePattern(saved ? { id: pattern.id, mode: 'parts', mask: saved.mask, parts: saved.parts, pieceId: saved.id } : { id: pattern.id, mode: 'parts' })
      setWork((prev) => ({ ...prev, [pattern.id]: { ...prev[pattern.id], partMapping: look.mapping.slice(1), partShading: look.shading, eyeChoice: look.eye ?? null, fromLook: look.base ? null : look.id } }))
    } else {
      savePattern({ id: pattern.id, mode: 'color', palette: look.palette })
      setWork((prev) => ({ ...prev, [pattern.id]: { ...prev[pattern.id], mapping: look.mapping, shading: look.shading, fromLook: look.id } }))
    }
    setCurrent(pattern.id)
    window.location.hash = '#/picture'
  }

  const [section, sub] = route.split('/') // #/looks/<piece> opens one saved pattern
  const page = PAGES.some(([p]) => p === section) ? section : '' // old links (#/yarn) land on your yarn

  // Leaving the picture tool puts a saved picture away (it lives on the Saved page), so it doesn't come back there
  useEffect(() => {
    if (page !== 'picture' && current && looks.some((l) => l.patternId === current)) setCurrent(null)
  }, [page]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 border-b-2 border-dashed border-accent/25 bg-card/90 backdrop-blur">
        <nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3">
          <a href="#/" className="mr-auto flex items-center gap-2 font-display text-2xl font-bold"><span aria-hidden className="text-3xl">🧶</span> Yarn Preview <span className="hidden font-hand text-xl font-medium text-accent sm:inline">see it before you stitch it</span></a>
          {PAGES.map(([path, label]) => (
            <a key={path} href={`#/${path}`} className={`font-hand text-2xl transition hover:text-accent ${page === path ? 'stitch-under text-accent' : 'text-muted'}`}>
              {label}{path === 'looks' && looks.length > 0 && <span className="ml-1 rounded-full bg-accent-soft px-1.5 align-middle font-body text-xs text-accent">{new Set(looks.map((l) => pieceOf(l) ?? l.id)).size}</span>}
            </a>
          ))}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16 pt-6">
        {storageProblem && <p className="mb-4 rounded-2xl bg-accent-soft px-4 py-3 text-sm">This browser isn&apos;t letting the site save pictures (a private window does this). Things will work, but patterns won&apos;t be here next time.</p>}
        {!loaded ? <p className="py-20 text-center text-muted">Loading…</p>
          : page === 'materials' ? <Materials eyes={eyes} setEyes={setEyes} materials={materials} setMaterials={setMaterials} />
          : page === 'makes' ? <Makes makes={makes} setMakes={setMakes} library={library} setLibrary={setLibrary} yarns={yarns} eyes={eyes} materials={materials} looks={looks} patterns={patterns} />
          : page === 'looks' ? <Looks looks={looks} setLooks={setLooks} makes={makes} setMakes={setMakes} savedVariants={savedVariants} setSavedVariants={setSavedVariants} savedTypes={savedTypes} setSavedTypes={setSavedTypes} savedPatterns={savedPatterns} setSavedPatterns={setSavedPatterns} library={library} setLibrary={setLibrary} patterns={patterns} yarns={yarns} eyes={eyes} openLook={openLook} open={sub ?? null} />
            : page === 'picture' ? <Preview patterns={patterns} savePattern={savePattern} removePattern={removePattern} yarns={yarns} yarnPhotos={yarnPhotos} eyes={eyes} skipBrands={skipBrands}
              current={current} setCurrent={setCurrent} work={work} setWork={setWork} looks={looks} addLook={(l) => setLooks((prev) => [l, ...prev])}
              updateLook={(id, changes) => setLooks((prev) => prev.map((l) => (l.id === id ? { ...l, ...changes } : l)))} />
              : <Stash yarns={yarns} setYarns={setYarns} yarnPhotos={yarnPhotos} setYarnPhoto={setYarnPhoto} skipBrands={skipBrands} setSkipBrands={setSkipBrands} />}
      </main>

      <footer className="border-t-2 border-dashed border-accent/20 py-5 text-center text-muted">
        <p className="font-hand text-lg">Everything stays in this browser. Nothing is uploaded anywhere. 🧵</p>
        <Backup />
      </footer>
    </div>
  )
}

// Bring your shelf to another browser: save everything to a file here, load it there
function Backup() {
  const input = useRef(null)
  const [note, setNote] = useState('')
  async function save() {
    try {
      const n = await saveBackup()
      setNote(`Saved: ${n.yarns} yarns, ${n.looks} looks, ${n.photos} yarn photos, ${n.patterns} pictures.`)
    } catch (e) {
      setNote(e.message || 'Could not save the backup.')
    }
  }
  async function load(file) {
    if (!file) return
    if (!window.confirm("Load this backup? Anything in it that isn't here yet (patterns, color options, yarn, photos) is added. Everything already here stays as it is.")) return
    try {
      const n = await loadBackup(file)
      const parts = [[n.patterns, 'picture'], [n.looks, 'saved look'], [n.yarns, 'yarn'], [n.photos, 'yarn photo'], [n.makes, 'make'], [n.library, 'pattern']]
        .filter(([k]) => k).map(([k, what]) => `${k} ${what}${k === 1 ? '' : 's'}`)
      window.alert(parts.length ? `Added ${parts.join(', ')}. Everything that was already here is still here.` : 'Nothing new in that backup: you already have everything in it.')
      window.location.reload()
    } catch (e) {
      setNote(e.message || 'Could not load that backup.')
    }
  }
  return (
    <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-sm">
      <button type="button" onClick={save} className="rounded-full border border-line bg-card px-3 py-1 hover:border-accent hover:text-accent">💾 Save a backup</button>
      <button type="button" onClick={() => input.current.click()} className="rounded-full border border-line bg-card px-3 py-1 hover:border-accent hover:text-accent">📂 Load a backup</button>
      <input ref={input} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { load(e.target.files[0]); e.target.value = '' }} />
      {note && <span className="w-full text-xs">{note}</span>}
    </div>
  )
}

