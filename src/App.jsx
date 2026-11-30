import { useEffect, useState } from 'react'
import { forgetPattern, forgetYarnPhoto, loadPatterns, loadYarnPhotos, storePattern, storeYarnPhoto, useStored } from './store'
import { STARTER_YARNS } from './yarns'
import Preview from './pages/Preview'
import PatternBook from './pages/PatternBook'
import { STARTER_EYES } from './patterns'
import Stash from './pages/Stash'
import Looks from './pages/Looks'

// The whole site: the top bar, and whichever page the address (#/, #/picture, #/yarn, #/looks) asks for.
// Everything you make is kept here and handed to the pages.
const PAGES = [['', 'Pattern book'], ['yarn', 'My yarn'], ['looks', 'Saved'], ['picture', 'Picture tool']]

// Things saved by the earlier version of the site, so they carry over
const carryOver = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch { return fallback } }
const OLD_EYES = ['googly', 'black', 'pink', 'gold', 'green'] // the old starting eyes (replaced by your real ones)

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
  const [looks, setLooks] = useStored('looks', [])
  const [current, setCurrent] = useStored('current-pattern', null)
  const [work, setWork] = useStored('work', {}) // per pattern: the yarn picked for each color / part
  const [book, setBook] = useStored('book-pattern', 'fish') // which pattern is open in the pattern book
  const [designs, setDesigns] = useStored('designs', () => ({ fish: carryOver('fish-design', {}) })) // your choices per pattern
  const [savedDesigns, setSavedDesigns] = useStored('saved-designs', () => carryOver('saved-fish', []).map((f) => ({ ...f, pattern: 'fish' })))
  const [eyes, setEyes] = useStored('my-eyes', () => [...STARTER_EYES, ...carryOver('eyes', []).filter((e) => !OLD_EYES.includes(e.id))])
  const [yarnPhotos, setYarnPhotos] = useState({}) // yarn id -> your photo of it
  const [patterns, setPatterns] = useState([])
  const [loaded, setLoaded] = useState(false)
  const [storageProblem, setStorageProblem] = useState(false)

  // Yarns still on a guessed color pick up the measured one from the starting list (keeps your counts;
  // yarns you've edited are left alone)
  useEffect(() => {
    setYarns((prev) => {
      let changed = false
      const next = prev.map((yn) => {
        const measured = STARTER_YARNS.find((s) => s.id === yn.id && !s.guessed)
        if (!yn.guessed || !measured) return yn
        changed = true
        return { ...measured, qty: yn.qty }
      })
      return changed ? next : prev
    })
  }, [setYarns])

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
    setLooks((prev) => prev.filter((l) => l.patternId !== id))
    setWork((prev) => { const next = { ...prev }; delete next[id]; return next })
    forgetPattern(id).catch(() => {})
  }
  function setYarnPhoto(id, dataUrl) {
    setYarnPhotos((prev) => { const next = { ...prev }; if (dataUrl) next[id] = dataUrl; else delete next[id]; return next })
    ;(dataUrl ? storeYarnPhoto(id, dataUrl) : forgetYarnPhoto(id)).catch(() => setStorageProblem(true))
  }
  function openDesign(saved) {
    setDesigns((prev) => ({ ...prev, [saved.pattern]: saved.design }))
    setBook(saved.pattern)
    window.location.hash = '#/'
  }
  function openLook(look) {
    const pattern = patterns.find((p) => p.id === look.patternId)
    if (!pattern) return
    if (look.mode === 'parts') {
      savePattern({ id: pattern.id, mode: 'parts' })
      setWork((prev) => ({ ...prev, [pattern.id]: { ...prev[pattern.id], partMapping: look.mapping.slice(1), partShading: look.shading } }))
    } else {
      savePattern({ id: pattern.id, mode: 'color', palette: look.palette })
      setWork((prev) => ({ ...prev, [pattern.id]: { ...prev[pattern.id], mapping: look.mapping, shading: look.shading } }))
    }
    setCurrent(pattern.id)
    window.location.hash = '#/picture'
  }

  const page = PAGES.some(([p]) => p === route) ? route : ''

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 border-b border-line bg-page/90 backdrop-blur">
        <nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3">
          <a href="#/" className="mr-auto flex items-center gap-2 font-display text-2xl font-bold"><span aria-hidden>🧶</span> Yarn Preview</a>
          {PAGES.map(([path, label]) => (
            <a key={path} href={`#/${path}`} className={`text-sm font-medium transition hover:text-accent ${page === path ? 'text-accent' : 'text-muted'}`}>
              {label}{path === 'looks' && looks.length + savedDesigns.length > 0 && <span className="ml-1 rounded-full bg-accent-soft px-1.5 text-xs text-accent">{looks.length + savedDesigns.length}</span>}
            </a>
          ))}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16 pt-6">
        {storageProblem && <p className="mb-4 rounded-2xl bg-accent-soft px-4 py-3 text-sm">This browser isn&apos;t letting the site save pictures (a private window does this). Things will work, but patterns won&apos;t be here next time.</p>}
        {!loaded ? <p className="py-20 text-center text-muted">Loading…</p>
          : page === 'yarn' ? <Stash yarns={yarns} setYarns={setYarns} yarnPhotos={yarnPhotos} setYarnPhoto={setYarnPhoto} />
            : page === 'looks' ? <Looks looks={looks} setLooks={setLooks} patterns={patterns} yarns={yarns} openLook={openLook}
              savedDesigns={savedDesigns} setSavedDesigns={setSavedDesigns} eyes={eyes} openDesign={openDesign} />
              : page === 'picture' ? <Preview patterns={patterns} savePattern={savePattern} removePattern={removePattern} yarns={yarns}
                current={current} setCurrent={setCurrent} work={work} setWork={setWork} addLook={(l) => setLooks((prev) => [l, ...prev])} />
                : <PatternBook current={book} setCurrent={setBook} designs={designs} setDesigns={setDesigns} yarns={yarns} yarnPhotos={yarnPhotos}
                  eyes={eyes} setEyes={setEyes} addDesign={(f) => setSavedDesigns((prev) => [f, ...prev])} />}
      </main>

      <footer className="border-t border-line py-5 text-center text-xs text-muted">Everything stays in this browser. Nothing is uploaded anywhere.</footer>
    </div>
  )
}
