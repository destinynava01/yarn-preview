import { useEffect, useMemo, useRef } from 'react'
import { getPixels, labelPixels, paint, partColors } from '../color'
import { Button, Card, Swatch } from '../components/ui'
import { patternById } from '../patterns'

// Everything you saved, side by side, so you can compare and pick: fish first, then picture looks
export default function Looks({ looks, setLooks, patterns, yarns, openLook, savedDesigns, setSavedDesigns, eyes, openDesign }) {
  const yarnsById = useMemo(() => Object.fromEntries(yarns.map((yn) => [yn.id, yn])), [yarns])
  const shown = looks.filter((l) => patterns.some((p) => p.id === l.patternId))

  return (
    <>
      <header className="fade-up">
        <h1 className="font-display text-4xl font-bold">Saved</h1>
        <p className="mt-1 text-muted">Everything you saved, side by side. Open one to keep changing it.</p>
      </header>
      {savedDesigns.length === 0 && shown.length === 0 && (
        <Card className="mt-6 py-14 text-center text-muted">Nothing saved yet. In the Pattern book, pick your yarn and press <b>💾 Save</b>.</Card>
      )}
      {savedDesigns.length > 0 && (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {savedDesigns.map((f) => {
            const pattern = patternById(f.pattern)
            const design = { ...pattern.defaults, ...f.design }
            return (
              <Card key={f.id} className="flex flex-col">
                <div className="flex aspect-[4/3] items-center justify-center rounded-xl bg-[radial-gradient(ellipse_at_center,#ffffff,#f1ebe3)]">
                  <pattern.Art design={design} yarnsById={yarnsById} eyes={eyes} className="block max-h-full w-full" />
                </div>
                <h2 className="mt-3 font-display text-lg font-bold leading-tight">{f.name}</h2>
                <p className="text-xs text-muted">{pattern.name}</p>
                <ul className="mt-2 space-y-1 text-xs text-muted">
                  {pattern.parts.map(([part, label]) => (
                    <li key={part} className="flex items-center gap-2"><Swatch yarn={yarnsById[design[part]]} className="h-4 w-4" /><span className="w-24 truncate">{label}</span>{yarnsById[design[part]]?.name ?? '—'}</li>
                  ))}
                </ul>
                <div className="mt-auto flex gap-2 pt-3">
                  <Button className="flex-1" onClick={() => openDesign(f)}>Open</Button>
                  <Button variant="quiet" onClick={() => confirm(`Delete "${f.name}"?`) && setSavedDesigns(savedDesigns.filter((x) => x.id !== f.id))}>Delete</Button>
                </div>
              </Card>
            )
          })}
        </div>
      )}
      {shown.length > 0 && <h2 className="mt-10 font-display text-2xl font-bold">From the picture tool</h2>}
      {shown.length === 0 ? null : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((look) => {
            const pattern = patterns.find((p) => p.id === look.patternId)
            const used = [...new Set(look.mapping.filter(Boolean))].filter((id) => yarnsById[id])
            return (
              <Card key={look.id} className="flex flex-col">
                <LookPicture look={look} pattern={pattern} yarnsById={yarnsById} />
                <h2 className="mt-3 font-display text-lg font-bold leading-tight">{look.name}</h2>
                <p className="text-xs text-muted">{pattern.name}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {used.map((id) => <Swatch key={id} yarn={yarnsById[id]} className="h-6 w-6" />)}
                </div>
                <p className="mt-1 text-xs text-muted">{used.map((id) => yarnsById[id].name).join(' · ')}</p>
                <div className="mt-auto flex gap-2 pt-3">
                  <Button className="flex-1" onClick={() => openLook(look)}>Open</Button>
                  <Button variant="quiet" onClick={() => confirm(`Delete "${look.name}"?`) && setLooks(looks.filter((l) => l.id !== look.id))}>Delete</Button>
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </>
  )
}

// Draw one saved look
function LookPicture({ look, pattern, yarnsById }) {
  const ref = useRef(null)
  useEffect(() => {
    let live = true
    getPixels(pattern.dataUrl).then((image) => {
      const canvas = ref.current
      if (!live || !canvas) return
      let labels, palette
      if (look.mode === 'parts') {
        if (pattern.mask?.length !== image.width * image.height) return
        labels = pattern.mask
        palette = partColors(image, labels, look.mapping.length - 1)
      } else {
        palette = look.palette
        labels = labelPixels(image, palette)
      }
      canvas.width = image.width
      canvas.height = image.height
      canvas.getContext('2d').putImageData(paint(image, palette, labels, look.mapping, yarnsById, { shading: look.shading }), 0, 0)
    })
    return () => { live = false }
  }, [look, pattern, yarnsById])
  return (
    <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl bg-page">
      <canvas ref={ref} className="max-h-full max-w-full" />
    </div>
  )
}
