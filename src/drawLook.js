// Drawing a saved look (a color option from Saved) in its yarn and eyes: on the page, and as a picture file
import { getPixels, labelPixels, paint, partColors } from './color'
import { drawEyes } from './eyes'
import { loadLookParts, pieceOf } from './store'

// Paint a look onto a canvas: the picture's pixels in the look's yarn, with its eyes. `parts` is the look's piece
// (null for looks saved before pieces, which use the picture's own parts). False if the parts don't fit the picture.
export function drawLook(canvas, image, { look, pattern, parts, yarnsById, eye }) {
  let labels, palette, eyesLabel = 0
  if (look.mode === 'parts') {
    labels = parts ? parts.mask : pattern.mask
    if (labels?.length !== image.width * image.height) return false
    palette = partColors(image, labels, look.mapping.length - 1)
    eyesLabel = ((parts ? parts.parts : pattern.parts)?.findIndex((p) => p.eyes) ?? -1) + 1
  } else {
    palette = look.palette
    labels = labelPixels(image, palette)
  }
  canvas.width = image.width
  canvas.height = image.height
  const ctx = canvas.getContext('2d')
  ctx.putImageData(paint(image, palette, labels, look.mapping, yarnsById, { shading: look.shading }), 0, 0)
  if (look.mode === 'parts') drawEyes(ctx, labels, image.width, image.height, eyesLabel, eye)
  return true
}

// A look as a picture file (a JPEG data URL), for the showcase; null if it can't be drawn
export async function lookToDataUrl(look, patterns, yarnsById, eyes) {
  const pattern = look && patterns.find((p) => p.id === look.patternId)
  if (!pattern) return null
  const piece = pieceOf(look)
  const parts = piece ? await loadLookParts(piece).catch(() => null) : null
  if (piece && !parts) return null
  const image = await getPixels(pattern.dataUrl)
  const canvas = document.createElement('canvas')
  const eye = eyes.find((e) => e.id === look.eye) ?? null
  if (!drawLook(canvas, image, { look, pattern, parts, yarnsById, eye })) return null
  return canvas.toDataURL('image/jpeg', 0.85)
}
