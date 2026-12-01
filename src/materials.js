// Your craft materials besides yarn: safety eyes (kept in their own list, 'my-eyes', which the picture tool
// uses), and everything else: beads, pearls, marbles, hair clips (for the fidget ones), and anything you add.
//
// Each material: { id, kind, name, color, size ('12 mm'), qty (how many; null = not counted), few (only a few
// left), link (store page), notes, photoId (your photo of it, in the files shelf) }
export const KINDS = [
  { id: 'eye', label: 'Safety eyes', one: 'safety eye' },
  { id: 'bead', label: 'Beads', one: 'bead' },
  { id: 'pearl', label: 'Pearls', one: 'pearl' },
  { id: 'marble', label: 'Marbles', one: 'marble' },
  { id: 'clip', label: 'Hair clips', one: 'hair clip' },
  { id: 'other', label: 'Other things', one: 'thing' },
]
export const kindOf = (id) => KINDS.find((k) => k.id === id) ?? KINDS.at(-1)

// What a make used: 'eye:<id>' for one of your eyes, 'mat:<id>' for anything else
// (an eye's own `kind` says what sort of eye it is, 'bead' or 'photo', so eyes are marked with isEye instead)
export const materialRef = (m) => (m.isEye ? `eye:${m.id}` : `mat:${m.id}`)
export const asEye = (e) => ({ ...e, isEye: true })
export function findMaterial(ref, eyes, materials) {
  const [type, id] = String(ref).split(':')
  if (type === 'eye') { const e = eyes.find((x) => x.id === id); return e ? asEye(e) : null }
  return materials.find((x) => x.id === id) ?? null
}
