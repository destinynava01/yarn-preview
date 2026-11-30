import { useEffect, useMemo, useRef, useState } from 'react'
import {
  PART_COLORS, brushDab, closestYarns, colorDistance, findColors, getPixels, labelPixels, magicWand,
  paint, partColors, shares, showParts, shrinkImage,
} from '../color'
import { uid } from '../store'
import { Button, Card, Swatch, YarnPicker } from '../components/ui'

// The main page: add a pattern picture, then choose a yarn for each color (charts) or each part (photos)
// and see it repainted.
//
// Two ways to recolor:
//   'color'  the site finds the picture's main colors; you pick a yarn for each (best for charts)
//   'parts'  you paint the parts yourself (belly, top, ...) with a magic wand or brush; you pick a yarn
//            for each part (best for photos, where shadows and the background make colors unreliable)
export default function Preview({ patterns, savePattern, removePattern, yarns, current, setCurrent, work, setWork, addLook }) {
  const pattern = patterns.find((p) => p.id === current) ?? patterns.at(-1) ?? null
  const [image, setImage] = useState(null) // { url, data }: the open pattern's pixels
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [view, setView] = useState('yarn') // 'yarn', 'parts' or 'original'
  const [picking, setPicking] = useState(null) // which color/part the yarn picker is open for
  const [hover, setHover] = useState(null) // color/part being pointed at (it gets spotlighted)
  const [dragging, setDragging] = useState(false)
  const [lookName, setLookName] = useState(null) // null = not saving; text = the name being typed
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
  const partMapping = parts.map((_, i) => (yarnsById[setup.partMapping?.[i]] ? setup.partMapping[i] : null))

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
    canvas.getContext('2d').putImageData(out, 0, 0)
  }
  useEffect(() => drawRef.current(), [ready, activeLabels, activePalette, mappingKey, yarnsById, shading, highlight, view, isParts, activePart])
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
    if (tool === 'wand') { magicWand(image.data, mask.data, x, y, tolerance, activePart); commitMask(); return }
    e.currentTarget.setPointerCapture(e.pointerId)
    strokeRef.current = [x, y]
    brushDab(mask.data, image.data.width, image.data.height, x, y, brush, tool === 'eraser' ? 0 : activePart)
    redrawSoon()
  }
  function onPointerMove(e) {
    if (!strokeRef.current) return
    const [x, y] = pointAt(e)
    const [lx, ly] = strokeRef.current
    const steps = Math.max(1, Math.ceil(Math.hypot(x - lx, y - ly) / Math.max(1, brush / 2)))
    for (let s = 1; s <= steps; s++) {
      brushDab(mask.data, image.data.width, image.data.height, lx + ((x - lx) * s) / steps, ly + ((y - ly) * s) / steps, brush, tool === 'eraser' ? 0 : activePart)
    }
    strokeRef.current = [x, y]
    redrawSoon()
  }
  function onPointerUp() {
    if (!strokeRef.current) return
    strokeRef.current = null
    commitMask()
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

  function matchYarn() {
    const found = closestYarns(activePalette, yarns)
    // in parts mode, keep the choice for "not painted" and for parts with nothing painted yet
    setAll(found.map((id, i) => (isParts && (i === 0 || !share[i]) ? activeMapping[i] : id)))
  }
  function surprise() {
    const pool = yarns.filter((yn) => yn.qty !== 0).sort(() => Math.random() - 0.5)
    setAll(activeMapping.map((id, i) => (isParts ? (i === 0 ? null : pool[i % pool.length].id) : id === null ? null : pool[i % pool.length].id)))
  }

  function download() {
    if (!ready || !activeLabels) return
    const small = document.createElement('canvas')
    small.width = image.data.width
    small.height = image.data.height
    small.getContext('2d').putImageData(paint(image.data, activePalette, activeLabels, activeMapping, yarnsById, { shading }), 0, 0)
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

  function saveLook(e) {
    e.preventDefault()
    addLook({ id: uid(), name: lookName.trim() || `${pattern.name} look`, patternId: pattern.id, mode: isParts ? 'parts' : 'color', palette: isParts ? null : palette, mapping: activeMapping, shading, created: Date.now() })
    setLookName(null)
    setNotice('Saved! Find it under Saved looks.')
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

      {/* Your patterns, as a row of pictures */}
      <div className="flex gap-3 overflow-x-auto pb-2">
        {patterns.map((p) => (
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
              <Button onClick={() => setLookName('')}>💾 Save this look</Button>
              <Button variant="outline" onClick={download}>⬇️ Download picture</Button>
              <Button variant="outline" onClick={matchYarn}>🎯 Match to my yarn</Button>
              <Button variant="outline" onClick={surprise}>🎲 Surprise me</Button>
              <Button variant="quiet" className="ml-auto" onClick={() => { if (confirm(`Remove "${pattern.name}"? Saved looks of it go too.`)) removePattern(pattern.id) }}>Remove pattern</Button>
            </div>
          )}
          {lookName !== null && (
            <form onSubmit={saveLook} className="mt-3 flex gap-2">
              <input autoFocus value={lookName} onChange={(e) => setLookName(e.target.value)} placeholder={`${pattern.name} look`} aria-label="Name this look"
                className="min-w-0 flex-1 rounded-full border border-line bg-card px-4 py-2 outline-none focus:border-accent" />
              <Button type="submit">Save</Button>
              <Button variant="quiet" onClick={() => setLookName(null)}>Cancel</Button>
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
              </ol>
              <ul className="mt-3 space-y-2">
                {parts.map((part, i) => (
                  <li key={i} onMouseEnter={() => setHover(i + 1)} onMouseLeave={() => setHover(null)} onClick={() => setActivePart(i + 1)}
                    className={`flex cursor-pointer items-center gap-2 rounded-xl border-2 p-1 ${activePart === i + 1 ? 'border-accent bg-accent-soft' : 'border-transparent'}`}>
                    <span className="h-4 w-4 shrink-0 rounded-full" style={{ background: PART_COLORS[i % PART_COLORS.length] }} title="This part's color in the Parts view" />
                    <input key={part.name} defaultValue={part.name} onBlur={(e) => renamePart(i, e.target.value)} aria-label="Part name"
                      className="w-24 min-w-0 rounded-md border border-transparent bg-transparent px-1 text-sm font-medium outline-none hover:border-line focus:border-accent" />
                    <span className="w-9 text-right text-xs text-muted">{share[i + 1] ? `${Math.max(1, Math.round((share[i + 1] / (1 - share[0])) * 100))}%` : '—'}</span>
                    <YarnButton yarn={yarnsById[partMapping[i]]} empty="Pick a yarn" onClick={(e) => { e.stopPropagation(); setPicking(i + 1) }} />
                    <button type="button" onClick={(e) => { e.stopPropagation(); removePart(i) }} className="px-1 text-muted hover:text-accent" aria-label={`Remove ${part.name}`}>✕</button>
                  </li>
                ))}
              </ul>
              <Button variant="outline" className="mt-2 w-full" onClick={addPart} disabled={parts.length >= 12}>+ Add a part</Button>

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
        <YarnPicker yarns={yarns} target={activePalette[picking] ?? '#cccccc'} current={activeMapping[picking] ?? null}
          allowLeave={!isParts}
          onClose={() => setPicking(null)}
          onPick={(id) => { setYarn(picking, id); setPicking(null) }} />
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
