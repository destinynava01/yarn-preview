import { useEffect, useMemo, useRef, useState } from 'react'
import {
  PART_COLORS, brushDab, closestYarns, colorDistance, findColors, getPixels, labelPixels, magicWand,
  paint, partColors, shares, showParts, shrinkImage,
} from '../color'
import { loadLookParts, pieceOf, storeLookParts, uid } from '../store'
import { drawEyes, findEyes } from '../eyes'
import { leftOutOfSurprise } from '../yarns'
import EyeIcon from '../components/EyeIcon'
import { Button, Card, Modal, Swatch, YarnPicker } from '../components/ui'

// The main page: add a pattern picture, then choose a yarn for each color (charts) or each part (photos)
// and see it repainted.
//
// Two ways to recolor:
//   'color'  the site finds the picture's main colors; you pick a yarn for each (best for charts)
//   'parts'  you paint the parts yourself (belly, top, ...) with a magic wand or brush; you pick a yarn
//            for each part (best for photos, where shadows and the background make colors unreliable)
export default function Preview({ patterns, savePattern, removePattern, yarns, yarnPhotos = {}, eyes, skipBrands = [], current, setCurrent, work, setWork, looks, addLook, updateLook }) {
  // Pictures you've saved live on the Saved page: they're only here while you have one open from there
  const savedIds = useMemo(() => new Set(looks.map((l) => l.patternId)), [looks])
  const working = patterns.filter((p) => !savedIds.has(p.id))
  const pattern = patterns.find((p) => p.id === current) ?? working.at(-1) ?? null
  const isSaved = Boolean(pattern && savedIds.has(pattern.id))
  const [image, setImage] = useState(null) // { url, data }: the open pattern's pixels
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [view, setView] = useState('yarn') // 'yarn', 'parts' or 'original'
  const [picking, setPicking] = useState(null) // which color/part the yarn picker is open for
  const [hover, setHover] = useState(null) // color/part being pointed at (it gets spotlighted)
  const [dragging, setDragging] = useState(false)
  const [pickingEye, setPickingEye] = useState(false)
  const [lookName, setLookName] = useState(null) // null = not saving; text = the name being typed
  const [saveTo, setSaveTo] = useState(null) // the saved piece these colors go under, when the parts haven't been repainted since
  const [fixable, setFixable] = useState(null) // the saved piece whose parts you've repainted: its parts can be fixed in place
  const [notice, setNotice] = useState('')
  // painting parts
  const [mask, setMask] = useState(null) // { id, data }: which part each pixel belongs to
  const [tool, setTool] = useState('wand')
  const [tolerance, setTolerance] = useState(30)
  const [brush, setBrush] = useState(12)
  const [activePart, setActivePart] = useState(1)
  const undoRef = useRef([])
  const strokeRef = useRef(null)
  const frameRef = useRef(0)
  const canvasRef = useRef(null)
  const fileRef = useRef(null)
  const yarnsById = useMemo(() => Object.fromEntries(yarns.map((yn) => [yn.id, yn])), [yarns])

  // Load the open pattern's pixels
  const url = pattern?.dataUrl
  useEffect(() => {
    if (!url) return
    let live = true
    getPixels(url).then((data) => live && setImage({ url, data }))
    return () => { live = false }
  }, [url])
  const ready = Boolean(image && url && image.url === url)

  // The painted parts of the open pattern (only reloaded when you switch patterns)
  const patternId = pattern?.id
  useEffect(() => {
    if (!ready) return
    const size = image.data.width * image.data.height
    setMask((m) => (m?.id === patternId && m.data.length === size ? m
      : { id: patternId, data: pattern.mask?.length === size ? new Uint8Array(pattern.mask) : new Uint8Array(size) }))
    undoRef.current = []
  }, [ready, image, patternId]) // eslint-disable-line react-hooks/exhaustive-deps

  const mode = pattern?.mode // undefined until you say whether it's a chart or a photo
  const isParts = mode === 'parts'
  const parts = useMemo(() => pattern?.parts ?? [], [pattern])
  const maskReady = Boolean(ready && mask && mask.id === patternId && mask.data.length === image.data.width * image.data.height)
  const setup = (pattern && work[pattern.id]) || {}

  // "By color": the picture's main colors and a yarn for each
  const palette = useMemo(() => pattern?.palette ?? [], [pattern])
  const colorLabels = useMemo(() => (ready && !isParts ? labelPixels(image.data, palette) : null), [ready, image, palette, isParts])
  const colorMapping = palette.map((_, i) => (yarnsById[setup.mapping?.[i]] ? setup.mapping[i] : null))

  // "By part": label 0 is "not painted"; part i is label i + 1
  const partPalette = useMemo(() => (maskReady && isParts ? partColors(image.data, mask.data, parts.length) : []), [maskReady, isParts, image, mask, parts.length])
  // the Eyes part is never given a yarn: the eyes stay as they are in the photo
  const partMapping = parts.map((p, i) => (!p.eyes && yarnsById[setup.partMapping?.[i]] ? setup.partMapping[i] : null))
  const eyesLabel = parts.findIndex((p) => p.eyes) + 1 // 0 = no Eyes part
  const eyeChoice = (eyesLabel && eyes.find((e) => e.id === setup.eyeChoice)) || null // null = the eyes in the photo

  // Whichever mode is on: colors (or part averages), each pixel's label, and the yarn for each label
  const activePalette = isParts ? partPalette : palette
  const activeLabels = isParts ? (maskReady ? mask.data : null) : colorLabels
  const activeMapping = isParts ? [null, ...partMapping] : colorMapping
  const shading = isParts ? setup.partShading ?? true : setup.shading ?? false
  const mappingKey = activeMapping.join()
  const highlight = picking ?? hover
  const share = useMemo(() => (activeLabels ? shares(activeLabels, activePalette.length) : []), [activeLabels, activePalette.length, mask]) // eslint-disable-line react-hooks/exhaustive-deps

  const update = (changes) => setWork((prev) => ({ ...prev, [pattern.id]: { ...prev[pattern.id], ...changes } }))
  // Give label `label` the yarn `id`
  function setYarn(label, id) {
    if (isParts) update({ partMapping: partMapping.map((m, i) => (i === label - 1 ? id : m)) })
    else update({ mapping: colorMapping.map((m, i) => (i === label ? id : m)) })
  }
  const setAll = (ids) => (isParts ? update({ partMapping: ids.slice(1) }) : update({ mapping: ids }))

  // Draw the preview. Kept in a ref so painting can redraw straight away without waiting for React.
  const drawRef = useRef(() => {})
  drawRef.current = () => {
    const canvas = canvasRef.current
    if (!canvas || !ready || !activeLabels) return
    if (canvas.width !== image.data.width) canvas.width = image.data.width
    if (canvas.height !== image.data.height) canvas.height = image.data.height
    let out
    if (view === 'original') out = image.data
    else if (isParts && view === 'parts') out = showParts(image.data, mask.data, highlight ?? activePart)
    else out = paint(image.data, activePalette, activeLabels, activeMapping, yarnsById, { shading, highlight })
    const ctx = canvas.getContext('2d')
    ctx.putImageData(out, 0, 0)
    if (view === 'yarn' && isParts && highlight === null) drawEyes(ctx, mask.data, image.data.width, image.data.height, eyesLabel, eyeChoice)
  }
  useEffect(() => drawRef.current(), [ready, activeLabels, activePalette, mappingKey, yarnsById, shading, highlight, view, isParts, activePart, eyeChoice])
  const redrawSoon = () => {
    if (!frameRef.current) frameRef.current = requestAnimationFrame(() => { frameRef.current = 0; drawRef.current() })
  }

  // Add a pattern from a file (picked, pasted or dropped)
  async function addFile(file) {
    if (!file || !file.type.startsWith('image/')) { setError('That isn\'t a picture. Try a screenshot, PNG or JPG.'); return }
    setError('')
    setBusy('Reading the pattern…')
    try {
      const dataUrl = await shrinkImage(file)
      const data = await getPixels(dataUrl)
      const found = findColors(data, 6)
      const name = !file.name || /^image\.\w+$/i.test(file.name) ? `Pattern ${patterns.length + 1}` : file.name.replace(/\.\w+$/, '')
      const p = { id: uid(), name, dataUrl, palette: found, parts: [], created: Date.now() }
      savePattern(p)
      setWork((prev) => ({ ...prev, [p.id]: { mapping: closestYarns(found, yarns) } }))
      setCurrent(p.id)
      setView('original')
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy('')
    }
  }

  // Put a saved picture away (it stays on the Saved page)
  function close() {
    setCurrent(working.at(-1)?.id ?? null)
  }

  // Ctrl+V a screenshot anywhere; Ctrl+Z undoes the last paint
  const latest = useRef({})
  latest.current = { addFile, undo }
  useEffect(() => {
    const onPaste = (e) => {
      const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'))
      if (file) { e.preventDefault(); latest.current.addFile(file) }
    }
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && e.target.tagName !== 'INPUT') { e.preventDefault(); latest.current.undo() }
    }
    window.addEventListener('paste', onPaste)
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('paste', onPaste); window.removeEventListener('keydown', onKey) }
  }, [])

  function chooseMode(next) {
    const p = { id: pattern.id, mode: next }
    if (next === 'parts' && !parts.length) p.parts = [{ name: 'Part 1' }]
    savePattern(p)
    setActivePart(1)
    setView(next === 'parts' ? 'parts' : 'yarn')
  }

  // Look for more or fewer colors. Yarn choices carry over to the closest new colors.
  function changeCount(k) {
    if (!ready || k < 2 || k > 16) return
    const next = findColors(image.data, k)
    const carried = next.map((hex) => {
      let best = 0
      palette.forEach((old, i) => { if (colorDistance(hex, old) < colorDistance(hex, palette[best])) best = i })
      return colorMapping[best] ?? null
    })
    savePattern({ id: pattern.id, palette: next })
    update({ mapping: carried })
  }

  // ----- painting parts -----
  const canPaint = isParts && maskReady && view !== 'original' && parts.length > 0
  function pointAt(e) {
    const c = canvasRef.current
    const r = c.getBoundingClientRect()
    const x = Math.floor(((e.clientX - r.left) / r.width) * c.width)
    const y = Math.floor(((e.clientY - r.top) / r.height) * c.height)
    return [Math.min(c.width - 1, Math.max(0, x)), Math.min(c.height - 1, Math.max(0, y))]
  }
  function keepForUndo() { undoRef.current = [...undoRef.current.slice(-14), new Uint8Array(mask.data)] }
  function commitMask() {
    savePattern({ id: pattern.id, mask: new Uint8Array(mask.data) })
    setMask({ id: mask.id, data: mask.data }) // same pixels, new object: tells React they changed
  }
  function undo() {
    const last = undoRef.current.pop()
    if (!last || !maskReady) return
    mask.data.set(last)
    commitMask()
  }
  function onPointerDown(e) {
    if (!canPaint) return
    e.preventDefault()
    keepForUndo()
    const [x, y] = pointAt(e)
    if (tool === 'wand') { magicWand(image.data, mask.data, x, y, tolerance, activePart, eyesLabel); commitMask(); return }
    e.currentTarget.setPointerCapture(e.pointerId)
    strokeRef.current = [x, y]
    brushDab(mask.data, image.data.width, image.data.height, x, y, brush, tool === 'eraser' ? 0 : activePart, eyesLabel)
    redrawSoon()
  }
  function onPointerMove(e) {
    if (!strokeRef.current) return
    const [x, y] = pointAt(e)
    const [lx, ly] = strokeRef.current
    const steps = Math.max(1, Math.ceil(Math.hypot(x - lx, y - ly) / Math.max(1, brush / 2)))
    for (let s = 1; s <= steps; s++) {
      brushDab(mask.data, image.data.width, image.data.height, lx + ((x - lx) * s) / steps, ly + ((y - ly) * s) / steps, brush, tool === 'eraser' ? 0 : activePart, eyesLabel)
    }
    strokeRef.current = [x, y]
    redrawSoon()
  }
  function onPointerUp() {
    if (!strokeRef.current) return
    strokeRef.current = null
    commitMask()
  }
  // Find the safety eyes and put them in an Eyes part, which keeps them as they are (no yarn) and which the
  // other parts can't paint over. Fix a missed one with the wand or brush on the Eyes part.
  function detectEyes() {
    if (!maskReady) return
    const eyes = findEyes(image.data)
    if (!eyes.length) {
      setNotice('No eyes found. Add a part called Eyes and click each eye with the wand instead.')
      setTimeout(() => setNotice(''), 5000)
      return
    }
    keepForUndo()
    let label = eyesLabel
    if (!label) {
      label = parts.length + 1
      savePattern({ id: pattern.id, parts: [...parts, { name: 'Eyes', eyes: true }] })
    }
    for (const e of eyes) for (const i of e.pixels) mask.data[i] = label
    commitMask()
    setActivePart(label)
    if (view === 'original') setView('parts')
    setNotice(`Found ${eyes.length} ${eyes.length === 1 ? 'eye' : 'eyes'}. They stay as they are. Missed one? Use the wand or brush on Eyes.`)
    setTimeout(() => setNotice(''), 6000)
  }
  function addPart() {
    savePattern({ id: pattern.id, parts: [...parts, { name: `Part ${parts.length + 1}` }] })
    setActivePart(parts.length + 1)
    if (view === 'original') setView('parts')
  }
  function renamePart(i, name) {
    if (!name.trim() || name === parts[i].name) return
    savePattern({ id: pattern.id, parts: parts.map((p, k) => (k === i ? { ...p, name: name.trim() } : p)) })
  }
  function removePart(i) {
    if (!maskReady || !confirm(`Remove "${parts[i].name}"? Its painted area goes back to unpainted.`)) return
    keepForUndo()
    const label = i + 1
    const d = mask.data
    for (let k = 0; k < d.length; k++) { if (d[k] === label) d[k] = 0; else if (d[k] > label) d[k]-- }
    savePattern({ id: pattern.id, parts: parts.filter((_, k) => k !== i), mask: new Uint8Array(d) })
    setMask({ id: mask.id, data: d })
    update({ partMapping: partMapping.filter((_, k) => k !== i) })
    setActivePart(Math.max(1, Math.min(activePart, parts.length - 1)))
  }
  function clearPart() {
    if (!maskReady) return
    keepForUndo()
    for (let k = 0; k < mask.data.length; k++) if (mask.data[k] === activePart) mask.data[k] = 0
    commitMask()
  }

  // a part you've locked keeps its yarn (or, for Eyes, its eye) when you shuffle
  const lockedAt = (label) => isParts && label > 0 && Boolean(parts[label - 1]?.locked)
  function matchYarn() {
    const found = closestYarns(activePalette, yarns)
    // in parts mode, keep the choice for "not painted", for parts with nothing painted yet, and for locked parts
    setAll(found.map((id, i) => (isParts && (i === 0 || !share[i] || lockedAt(i)) ? activeMapping[i] : id)))
  }
  function surprise() {
    // yarn you have, minus any you've left out of Surprise me (if that leaves nothing, all you have)
    const have = yarns.filter((yn) => yn.qty !== 0)
    const allowed = have.filter((yn) => !leftOutOfSurprise(yn, skipBrands))
    const pool = (allowed.length ? allowed : have).sort(() => Math.random() - 0.5)
    setAll(activeMapping.map((id, i) => (lockedAt(i) ? id : isParts ? (i === 0 ? null : pool[i % pool.length].id) : id === null ? null : pool[i % pool.length].id)))
    // the eyes change too, to one you have (unless the Eyes part is locked)
    if (eyesLabel && !lockedAt(eyesLabel)) {
      const have = eyes.filter((e) => e.qty !== 0)
      if (have.length) update({ eyeChoice: have[Math.floor(Math.random() * have.length)].id })
    }
  }
  function toggleLock(i) {
    const next = parts.map((p, k) => (k === i ? { ...p, locked: !p.locked } : p))
    savePattern({ id: pattern.id, parts: next })
    // a saved piece keeps its parts too, so the lock comes back when you open it from Saved
    if (pattern.pieceId) {
      loadLookParts(pattern.pieceId).then((piece) => {
        if (piece?.parts?.length === next.length) storeLookParts({ ...piece, parts: piece.parts.map((p, k) => ({ ...p, locked: next[k].locked })) })
      }).catch(() => {})
    }
  }

  function download() {
    if (!ready || !activeLabels) return
    const small = document.createElement('canvas')
    small.width = image.data.width
    small.height = image.data.height
    small.getContext('2d').putImageData(paint(image.data, activePalette, activeLabels, activeMapping, yarnsById, { shading }), 0, 0)
    if (isParts) drawEyes(small.getContext('2d'), mask.data, small.width, small.height, eyesLabel, eyeChoice)
    const scale = Math.max(1, Math.ceil(1400 / Math.max(small.width, small.height)))
    const big = document.createElement('canvas')
    big.width = small.width * scale
    big.height = small.height * scale
    const ctx = big.getContext('2d')
    ctx.imageSmoothingEnabled = !isParts && small.width < 360 ? false : true // keep small chart squares crisp
    ctx.drawImage(small, 0, 0, big.width, big.height)
    big.toBlob((blob) => {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `${pattern.name} in my yarn.png`
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    })
  }

  // Saving a painted photo: if its parts are exactly as last saved, these colors join that piece; otherwise the
  // parts are saved as a new piece (so repainting never changes what you saved before)
  async function startSave() {
    setSaveTo(null)
    setFixable(null)
    setLookName('')
    if (!isParts || !maskReady || !pattern.pieceId) return
    const piece = await loadLookParts(pattern.pieceId).catch(() => null)
    if (!piece) return
    const fits = piece.mask.length === mask.data.length && piece.parts.length === parts.length // same picture, same parts
    const same = fits && piece.mask.every((v, i) => v === mask.data[i])
    // its name as the saves carry it (renamed on Saved), else as the parts were first saved
    const mine = looks.filter((l) => pieceOf(l) === piece.id)
    const named = { ...piece, name: mine.find((l) => l.pieceName)?.pieceName ?? piece.name ?? mine[0]?.name ?? pattern.name, options: mine.filter((l) => !l.base).length }
    if (same) setSaveTo(named)
    else if (fits) setFixable(named) // repainted: offer to fix the saved parts instead of starting a new pattern
  }
  // Fix a saved piece's parts: the repainted parts replace the saved ones, so the original and every color option
  // saved for it use them (the yarn for each part stays as it was)
  function fixParts() {
    const piece = { id: fixable.id, name: fixable.name, mask: new Uint8Array(mask.data), parts }
    storeLookParts(piece).then(() => {
      setNotice(`Fixed the parts of ${fixable.name}. ${fixable.options ? `Its ${fixable.options} color option${fixable.options === 1 ? '' : 's'} use${fixable.options === 1 ? 's' : ''} them now.` : ''}`)
      setTimeout(() => setNotice(''), 4000)
    }).catch(() => alert("Couldn't save the parts."))
    setFixable(null)
    setLookName(null)
  }
  const optionsInPiece = saveTo ? looks.filter((l) => pieceOf(l) === saveTo.id && !l.base).length : 0
  // the saved color option you opened from Saved (it can be updated with the yarn now picked, while the parts are
  // the ones it was saved with; a chart look can always be)
  const opened = looks.find((l) => l.id === work[pattern?.id]?.fromLook && l.patternId === pattern?.id && !l.base) ?? null
  const canUpdate = Boolean(opened) && (isParts ? Boolean(saveTo) && pieceOf(opened) === saveTo.id : opened.mode !== 'parts')
  function updateOpened() {
    updateLook(opened.id, { mapping: activeMapping, shading, eye: eyeChoice?.id ?? null, ...(isParts ? {} : { palette }) })
    setLookName(null)
    setNotice(`Updated "${opened.name}".`)
    setTimeout(() => setNotice(''), 3000)
  }

  function saveLook(e) {
    e.preventDefault()
    const typed = lookName.trim()
    const look = { id: uid(), patternId: pattern.id, mode: isParts ? 'parts' : 'color', palette: isParts ? null : palette, mapping: activeMapping, shading, eye: eyeChoice?.id ?? null, created: Date.now() }
    if (isParts && maskReady) {
      if (saveTo) {
        Object.assign(look, { pieceId: saveTo.id, pieceName: saveTo.name, name: typed || `Option ${optionsInPiece + 1}` })
      } else {
        const piece = { id: uid(), name: typed || pattern.name, mask: new Uint8Array(mask.data), parts }
        storeLookParts(piece).catch(() => {})
        savePattern({ id: pattern.id, pieceId: piece.id })
        // the first save only marks where each part is: it holds the piece, and isn't one of its color options
        Object.assign(look, { pieceId: piece.id, pieceName: piece.name, name: 'Parts', base: true })
      }
    } else {
      look.name = typed || `${pattern.name} look`
    }
    addLook(look)
    setLookName(null)
    setNotice(look.base ? `Saved where each part of ${look.pieceName} is. Now pick yarn and press Save to add color options.`
      : look.pieceId ? `Added "${look.name}" to ${look.pieceName}'s color options.` : 'Saved! Find it under Saved.')
    setTimeout(() => setNotice(''), 3000)
  }

  // How much of the piece each yarn covers (out of everything that's getting a yarn)
  const usage = useMemo(() => {
    const total = {}
    let all = 0
    activeMapping.forEach((id, i) => { if (id) { total[id] = (total[id] ?? 0) + (share[i] ?? 0); all += share[i] ?? 0 } })
    return Object.entries(total).map(([id, v]) => [id, all ? v / all : 0]).sort((a, b) => b[1] - a[1])
  }, [mappingKey, share]) // eslint-disable-line react-hooks/exhaustive-deps

  const dropProps = {
    onDragOver: (e) => { e.preventDefault(); setDragging(true) },
    onDragLeave: () => setDragging(false),
    onDrop: (e) => { e.preventDefault(); setDragging(false); addFile(e.dataTransfer.files[0]) },
  }
  const fileInput = <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { addFile(e.target.files[0]); e.target.value = '' }} />

  // Nothing added yet: one big place to put a pattern
  if (!pattern) {
    return (
      <div {...dropProps}>
        {fileInput}
        <button type="button" onClick={() => fileRef.current.click()}
          className={`fade-up flex w-full flex-col items-center gap-3 rounded-3xl border-2 border-dashed px-6 py-20 text-center transition ${dragging ? 'border-accent bg-accent-soft' : 'border-line bg-card hover:border-accent'}`}>
          <span className="text-5xl">🧶</span>
          <span className="font-display text-3xl font-bold">Add a pattern</span>
          <span className="max-w-md text-muted">Paste a screenshot (<b>Ctrl + V</b>), drop a picture here, or click to choose one. A chart or a photo of a finished piece both work.</span>
          {busy && <span className="text-accent">{busy}</span>}
        </button>
        {error && <p className="mt-3 text-center text-accent">{error}</p>}
      </div>
    )
  }

  const views = isParts ? [['parts', 'Parts'], ['yarn', 'In my yarn'], ['original', 'Original']] : [['yarn', 'In my yarn'], ['original', 'Original']]

  return (
    <div {...dropProps} className={dragging ? 'rounded-3xl outline-2 outline-offset-8 outline-accent outline-dashed' : ''}>
      {fileInput}

      {/* Your pictures still being worked on, as a row (saved ones live on the Saved page; the one open stays) */}
      <div className="flex gap-3 overflow-x-auto pb-2">
        {patterns.filter((p) => p.id === pattern.id || !savedIds.has(p.id)).map((p) => (
          <button key={p.id} type="button" onClick={() => setCurrent(p.id)} title={p.name}
            className={`h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 bg-card ${p.id === pattern.id ? 'border-accent' : 'border-line hover:border-muted'}`}>
            <img src={p.dataUrl} alt={p.name} className="h-full w-full object-cover" />
          </button>
        ))}
        <button type="button" onClick={() => fileRef.current.click()}
          className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-xl border-2 border-dashed border-line text-xs text-muted hover:border-accent hover:text-accent">
          <span className="text-2xl">+</span>Add
        </button>
      </div>
      <p className="mt-1 text-xs text-muted">Add a pattern: paste a screenshot (Ctrl + V), drop a picture anywhere, or click +.</p>
      {busy && <p className="mt-2 text-accent">{busy}</p>}
      {error && <p className="mt-2 text-accent">{error}</p>}

      <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_380px]">
        {/* The picture */}
        <div className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <input key={pattern.id} defaultValue={pattern.name} aria-label="Pattern name"
              onBlur={(e) => e.target.value.trim() && e.target.value !== pattern.name && savePattern({ id: pattern.id, name: e.target.value.trim() })}
              className="min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-1 font-display text-3xl font-bold outline-none hover:border-line focus:border-accent" />
            {mode && (
              <div className="flex rounded-full border border-line bg-card p-1 text-sm">
                {views.map(([v, label]) => (
                  <button key={v} type="button" onClick={() => setView(v)}
                    className={`rounded-full px-3 py-1 ${view === v ? 'bg-accent text-white' : 'text-muted hover:text-ink'}`}>{label}</button>
                ))}
              </div>
            )}
          </div>
          <Card className="flex items-center justify-center p-3">
            {!ready ? <p className="py-24 text-muted">Loading…</p>
              : !mode ? <img src={pattern.dataUrl} alt={pattern.name} className="max-h-[70dvh] max-w-full rounded-lg" />
                : <canvas ref={canvasRef} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
                  className={`max-h-[70dvh] max-w-full rounded-lg ${canPaint ? 'cursor-crosshair touch-none' : ''}`}
                  style={{ imageRendering: !isParts && image.data.width < 360 ? 'pixelated' : 'auto' }} />}
          </Card>
          {mode && (
            <div className="mt-3 flex flex-wrap gap-2">
              <Button onClick={startSave}>{work[pattern.id]?.fromLook && looks.some((l) => l.id === work[pattern.id].fromLook) ? '💾 Save' : isParts && pattern.pieceId && isSaved ? '💾 Save as a new color option' : '💾 Save'}</Button>
              <Button variant="outline" onClick={download}>⬇️ Download picture</Button>
              <Button variant="outline" onClick={matchYarn}>🎯 Match to my yarn</Button>
              <Button variant="outline" onClick={surprise}>🎲 Surprise me</Button>
              {isSaved
                ? <Button variant="quiet" className="ml-auto" onClick={close} title="Your saved looks stay on the Saved page">Close</Button>
                : <Button variant="quiet" className="ml-auto" onClick={() => { if (confirm(`Remove "${pattern.name}"?`)) removePattern(pattern.id) }}>Remove pattern</Button>}
            </div>
          )}
          {lookName !== null && (
            <form onSubmit={saveLook} className="mt-3 flex flex-wrap items-center gap-2">
              {fixable && (
                <div className="mb-1 w-full rounded-xl border border-accent/40 bg-accent-soft/60 p-3 text-sm">
                  <p>You&apos;ve repainted the parts since <b>{fixable.name}</b> was saved.</p>
                  <Button className="mt-2" onClick={fixParts}>{'\u{1FA79}'} Fix the parts of {fixable.name}</Button>
                  <p className="mt-1 text-xs text-muted">The original{fixable.options ? ` and its ${fixable.options} color option${fixable.options === 1 ? '' : 's'}` : ''} use the fixed parts; their yarn stays the same.</p>
                  <p className="mt-3 text-xs font-medium">Or save it as a new pattern instead:</p>
                </div>
              )}
              {canUpdate && (
                <div className="mb-1 w-full rounded-xl border border-accent/40 bg-accent-soft/60 p-3 text-sm">
                  <Button onClick={updateOpened}>{'\u{1F4BE}'} Update {opened.name}</Button>
                  <p className="mt-1 text-xs text-muted">Puts the yarn and eyes you&apos;ve picked into {opened.name} (same name, same place on Saved).</p>
                  <p className="mt-3 text-xs font-medium">Or keep {opened.name} as it was and save these as a new color option:</p>
                </div>
              )}
              {isParts && <span className="w-full text-sm text-muted">{saveTo ? <>Add a color option to <b className="text-ink">{saveTo.name}</b>. Name it:</> : <>What is it? This saves where each part is. Then pick yarn and save again to add color options.</>}</span>}
              <input autoFocus value={lookName} onChange={(e) => setLookName(e.target.value)} aria-label={isParts && !saveTo ? 'Name this piece' : 'Name these colors'}
                placeholder={!isParts ? `${pattern.name} look` : saveTo ? `Option ${optionsInPiece + 1}` : pattern.name}
                className="min-w-0 flex-1 rounded-full border border-line bg-card px-4 py-2 outline-none focus:border-accent" />
              <Button type="submit">Save</Button>
              <Button variant="quiet" onClick={() => { setLookName(null); setFixable(null) }}>Cancel</Button>
            </form>
          )}
          {notice && <p className="mt-2 text-sm text-accent">{notice}</p>}
        </div>

        <div className="space-y-4">
          {/* First: chart or photo? */}
          {!mode && (
            <Card>
              <h2 className="font-display text-xl font-bold">What kind of picture is this?</h2>
              <div className="mt-3 grid gap-2">
                <button type="button" onClick={() => chooseMode('color')} className="rounded-xl border border-line p-3 text-left hover:border-accent">
                  <b>📊 A chart</b><span className="block text-sm text-muted">Flat colors in a grid. The site finds each color for you.</span>
                </button>
                <button type="button" onClick={() => chooseMode('parts')} className="rounded-xl border border-line p-3 text-left hover:border-accent">
                  <b>📷 A photo of a piece</b><span className="block text-sm text-muted">You fill in each part (belly, top, …) and pick a yarn for it. Stitches and shadows stay.</span>
                </button>
              </div>
            </Card>
          )}

          {mode && (
            <div className="flex rounded-full border border-line bg-card p-1 text-sm">
              {[['color', '📊 By color (charts)'], ['parts', '📷 By part (photos)']].map(([m, label]) => (
                <button key={m} type="button" onClick={() => mode !== m && chooseMode(m)}
                  className={`flex-1 rounded-full px-3 py-1.5 ${mode === m ? 'bg-ink text-page' : 'text-muted hover:text-ink'}`}>{label}</button>
              ))}
            </div>
          )}

          {/* By color: the colors found and a yarn for each */}
          {mode === 'color' && (
            <Card>
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-xl font-bold">Colors in this pattern</h2>
                <div className="flex items-center gap-1" title="If two colors got merged, add one. If one color got split, take one away.">
                  <Button variant="outline" className="px-3! py-1!" onClick={() => changeCount(palette.length - 1)} disabled={palette.length <= 2} aria-label="Fewer colors">−</Button>
                  <span className="w-6 text-center font-medium">{palette.length}</span>
                  <Button variant="outline" className="px-3! py-1!" onClick={() => changeCount(palette.length + 1)} disabled={palette.length >= 16} aria-label="More colors">+</Button>
                </div>
              </div>
              <p className="mt-1 text-xs text-muted">Point at a row to spotlight that color. Click the yarn to change it. Chart lines or a background picked up as a color? Set it to &quot;Leave as is&quot;.</p>
              <ul className="mt-3 space-y-2">
                {palette.map((hex, i) => (
                  <li key={hex + i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}
                    className={`flex items-center gap-2 rounded-xl p-1 ${highlight === i ? 'bg-accent-soft' : ''}`}>
                    <span className="h-8 w-8 shrink-0 rounded-lg border border-black/10" style={{ background: hex }} />
                    <span className="w-10 text-right text-xs text-muted">{Math.round((share[i] ?? 0) * 100)}%</span>
                    <span className="text-muted">→</span>
                    <YarnButton yarn={yarnsById[colorMapping[i]]} onClick={() => setPicking(i)} />
                  </li>
                ))}
              </ul>
              <label className="mt-4 flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1" checked={shading} onChange={(e) => update({ shading: e.target.checked })} />
                <span>Keep light and shadow <span className="block text-xs text-muted">Leave off for flat charts.</span></span>
              </label>
            </Card>
          )}

          {/* By part: the parts, the painting tools, and a yarn for each part */}
          {isParts && (
            <Card>
              <h2 className="font-display text-xl font-bold">Parts of the piece</h2>
              <ol className="mt-1 list-decimal space-y-0.5 pl-4 text-xs text-muted">
                <li>Add a part for each yarn, and name it (Belly, Top, …).</li>
                <li>Pick a part, then click the photo with the <b>magic wand</b>, or <b>brush</b> over it. Bits that share a yarn (a tail that matches the top) just go in the same part.</li>
                <li>Click the yarn next to each part to choose it.</li>
                <li>Safety eyes: press <b>Find eyes</b>, then pick one of your eyes for them (or let <b>Surprise me</b> pick). Tap the lock on a part to keep its yarn or eye when you shuffle.</li>
              </ol>
              <ul className="mt-3 space-y-2">
                {parts.map((part, i) => (
                  <li key={i} onMouseEnter={() => setHover(i + 1)} onMouseLeave={() => setHover(null)} onClick={() => setActivePart(i + 1)}
                    className={`flex cursor-pointer items-center gap-2 rounded-xl border-2 p-1 ${activePart === i + 1 ? 'border-accent bg-accent-soft' : 'border-transparent'}`}>
                    <span className="h-4 w-4 shrink-0 rounded-full" style={{ background: PART_COLORS[i % PART_COLORS.length] }} title="This part's color in the Parts view" />
                    <input key={part.name} defaultValue={part.name} onBlur={(e) => renamePart(i, e.target.value)} aria-label="Part name"
                      className="w-24 min-w-0 rounded-md border border-transparent bg-transparent px-1 text-sm font-medium outline-none hover:border-line focus:border-accent" />
                    <span className="w-9 text-right text-xs text-muted">{share[i + 1] ? `${Math.max(1, Math.round((share[i + 1] / (1 - share[0])) * 100))}%` : '—'}</span>
                    {part.eyes
                      ? <button type="button" onClick={(e) => { e.stopPropagation(); setPickingEye(true) }}
                          className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-line bg-card px-2 py-1 text-left text-sm hover:border-accent">
                          <EyeIcon eye={eyeChoice} size={28} /><span className="truncate">{eyeChoice ? eyeChoice.name : 'As in the photo'}</span>
                        </button>
                      : <YarnButton yarn={yarnsById[partMapping[i]]} empty="Pick a yarn" onClick={(e) => { e.stopPropagation(); setPicking(i + 1) }} />}
                    <button type="button" onClick={(e) => { e.stopPropagation(); toggleLock(i) }}
                      className={`px-1 ${part.locked ? 'text-accent' : 'text-muted/60 hover:text-ink'}`} aria-pressed={Boolean(part.locked)}
                      aria-label={part.locked ? `Unlock ${part.name}` : `Lock ${part.name}`}
                      title={part.locked ? 'Locked: Surprise me and Match to my yarn leave it alone. Click to unlock.' : 'Lock it, so Surprise me and Match to my yarn leave it alone'}>{part.locked ? '\u{1F512}' : '\u{1F513}'}</button>
                    <button type="button" onClick={(e) => { e.stopPropagation(); removePart(i) }} className="px-1 text-muted hover:text-accent" aria-label={`Remove ${part.name}`}>✕</button>
                  </li>
                ))}
              </ul>
              <div className="mt-2 flex gap-2">
                <Button variant="outline" className="flex-1" onClick={addPart} disabled={parts.length >= 12}>+ Add a part</Button>
                <Button variant="outline" className="flex-1" onClick={detectEyes} disabled={!maskReady || (!eyesLabel && parts.length >= 12)}>👁️ Find eyes</Button>
              </div>

              <div className="mt-4 flex rounded-full border border-line bg-page p-1 text-sm">
                {[['wand', '🪄 Wand'], ['brush', '🖌️ Brush'], ['eraser', '🧽 Eraser']].map(([t, label]) => (
                  <button key={t} type="button" onClick={() => setTool(t)}
                    className={`flex-1 rounded-full px-2 py-1 ${tool === t ? 'bg-accent text-white' : 'text-muted hover:text-ink'}`}>{label}</button>
                ))}
              </div>
              <label className="mt-3 block text-sm">
                {tool === 'wand' ? <>How far the wand spreads <span className="text-xs text-muted">(lower it if it spills onto the background)</span></> : 'Brush size'}
                {tool === 'wand'
                  ? <input type="range" min="6" max="90" value={tolerance} onChange={(e) => setTolerance(Number(e.target.value))} className="w-full accent-[var(--color-accent)]" />
                  : <input type="range" min="2" max="50" value={brush} onChange={(e) => setBrush(Number(e.target.value))} className="w-full accent-[var(--color-accent)]" />}
              </label>
              <div className="mt-2 flex gap-2">
                <Button variant="outline" className="flex-1" onClick={undo}>↩ Undo</Button>
                <Button variant="outline" className="flex-1" onClick={clearPart}>Clear this part</Button>
              </div>
              <label className="mt-4 flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1" checked={shading} onChange={(e) => update({ partShading: e.target.checked })} />
                <span>Keep light and shadow <span className="block text-xs text-muted">Keeps the stitches showing. Leave on for photos.</span></span>
              </label>
            </Card>
          )}

          {mode && usage.length > 0 && (
            <Card>
              <h2 className="font-display text-xl font-bold">Yarn you&apos;d use</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {usage.map(([id, part]) => (
                  <li key={id} className="flex items-center gap-2">
                    <Swatch yarn={yarnsById[id]} className="h-6 w-6" />
                    <span className="flex-1">{yarnsById[id].name}</span>
                    <span className="text-muted">{Math.max(1, Math.round(part * 100))}% of the piece</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>

      {picking !== null && (
        <YarnPicker yarns={yarns} photos={yarnPhotos} target={activePalette[picking] ?? '#cccccc'} current={activeMapping[picking] ?? null}
          allowLeave={!isParts}
          onClose={() => setPicking(null)}
          onPick={(id) => { setYarn(picking, id); setPicking(null) }} />
      )}
      {pickingEye && (
        <Modal title="Eyes" onClose={() => setPickingEye(false)}>
          <p className="-mt-2 mb-3 text-sm text-muted">Your safety eyes. The one you pick goes over every eye in the picture.</p>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {[null, ...eyes].map((eye) => (
              <button key={eye?.id ?? 'photo'} type="button" onClick={() => { update({ eyeChoice: eye?.id ?? null }); setPickingEye(false) }}
                title={eye?.few ? `${eye.name} (only a few)` : eye?.name ?? 'The eyes in the photo'}
                className={`flex flex-col items-center gap-1 rounded-xl border-2 p-2 text-xs ${(eyeChoice?.id ?? null) === (eye?.id ?? null) ? 'border-accent bg-accent-soft' : 'border-line hover:border-muted'}`}>
                <span className="flex h-9 items-center"><EyeIcon eye={eye} size={36} /></span>
                <span className="w-full truncate text-center leading-tight">{eye ? eye.name : 'As in the photo'}</span>
                {eye?.few && <span className="-mt-0.5 text-[10px] text-accent">only a few</span>}
              </button>
            ))}
          </div>
        </Modal>
      )}
    </div>
  )
}

function YarnButton({ yarn, onClick, empty = 'Leave as is' }) {
  return (
    <button type="button" onClick={onClick}
      className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-line bg-page p-1 pr-2 text-left text-sm hover:border-accent">
      <Swatch yarn={yarn} />
      <span className="truncate">{yarn ? yarn.name : empty}</span>
    </button>
  )
}
