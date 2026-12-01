// Your craft materials besides yarn: safety eyes (kept in their own list, 'my-eyes', which the picture tool
// uses), and everything else: beads, pearls, marbles, hair clips (for the fidget ones), and anything you add.
//
// Each material: { id, kind (what it is, for its picture), store (where you got it; the Materials page sorts
// by it), name, color, size ('12 mm'), qty (how many; null = not counted), few (only a few
// left), link (store page), notes, photoId (your photo of it, in the files shelf) }
export const KINDS = [
  { id: 'eye', label: 'Safety eyes', one: 'safety eye' },
  { id: 'bead', label: 'Beads', one: 'bead' },
  { id: 'pearl', label: 'Pearls', one: 'pearl' },
  { id: 'marble', label: 'Marbles', one: 'marble' },
  { id: 'clip', label: 'Hair clips', one: 'hair clip' },
  { id: 'strap', label: 'Charm straps', one: 'charm strap' },
  { id: 'other', label: 'Other things', one: 'something else' },
]
export const kindOf = (id) => KINDS.find((k) => k.id === id) ?? KINDS.at(-1)

// Materials the site adds to your drawer (once each, like new yarns: keeps your counts, and a material you delete
// doesn't come back). `since` is the list version it was added in; MATERIAL_LIST_VERSION is the newest.
// `colors` (several) is for mixed packs; `color` is the first of them. `was` lists values a listed material used
// to have: if yours still has one, it's corrected (a value you changed yourself is left alone). `shape: 'circle-clip'` draws a hair clip
// with a round blank on top (for gluing a pad or charm on), instead of a snap clip.
export const MATERIAL_LIST_VERSION = 3
export const STARTER_MATERIALS = [
  {
    id: 'bead-landing-mixed-pink-gray', since: 1, kind: 'pearl', name: 'Pink & gray pearls', store: 'Michaels',
    color: '#f2b8c6', colors: ['#f2b8c6', '#b9bbc0'], size: '', qty: null,
    link: 'https://www.michaels.com/product/mixed-pink-gray-craft-beads-by-bead-landing-10547381',
    notes: 'Mixed Pink & Gray Craft Beads by Bead Landing',
  },
  // Bead Landing contour clips with 18mm circle blanks, 10 to a pack
  ...[['black', 'Black', '#26272b', 10], ['gold', 'Gold', '#c9a54a', 10], ['silver', 'Silver', '#c3c6cc', 20]].map(([id, name, color, qty]) => ({
    id: `contour-clips-${id}`, since: 2, kind: 'clip', shape: 'circle-clip', name: `${name} circle clips`, store: 'Michaels',
    color, size: '62 mm, 18 mm circle', was: { size: '18 mm circle' }, qty,
    link: 'https://www.michaels.com/product/contour-clips-with-18mm-circle-blanks-10ct-by-bead-landing-10740474',
    notes: `Contour Clips with 18mm Circle Blanks by Bead Landing (10 to a pack)${qty > 10 ? ', 2 packs' : ''}`,
  })),
  // from Amazon (colors from the product photos). `was` holds the first placeholder versions, so a drawer that
  // already got those is corrected, unless you changed them yourself.
  {
    id: 'amazon-pony-beads', since: 3, kind: 'bead', name: 'Pony beads', store: 'Amazon',
    color: '#e03a52', colors: ['#e03a52', '#f2c140', '#1c889f'], size: '6 \u00d7 9 mm', qty: 10000,
    link: 'https://www.amazon.com/dp/B0GVS5D2G1', notes: 'Simetufy 10000 pony beads, a rainbow of colors in a sorting box',
    was: { color: '#ef5b7b', colors: ['#ef5b7b', '#f6c544', '#4aa8e0'], qty: null, notes: 'Colors here are placeholders: set them to the ones in your pack.' },
  },
  {
    id: 'amazon-charm-straps', since: 3, kind: 'strap', name: 'Phone charm straps', store: 'Amazon',
    color: '#f08cb4', colors: ['#f08cb4', '#f3d45a', '#7cc6ee'], size: '', qty: null,
    link: 'https://www.amazon.com/dp/B0DMLRHR16', notes: 'MKCYD phone charm straps: rainbow cords with silver clasps',
    was: { name: 'Charm straps', color: '#3b3b40', colors: undefined, notes: 'Color here is a placeholder: set it to yours.' },
  },
  {
    id: 'amazon-marbles', since: 3, kind: 'marble', name: 'Glass marbles', store: 'Amazon',
    color: '#3968aa', colors: ['#3968aa', '#3fa45a', '#e4703a'], size: '', qty: 240,
    link: 'https://www.amazon.com/dp/B094HTR8BV', notes: 'SallyFashion 240 glass marbles, mixed cat-eye colors',
    was: { name: 'Marbles', color: '#2f6fd0', colors: ['#2f6fd0', '#e0752c', '#2f9e6a'], qty: null, notes: 'Colors here are placeholders: set them to the ones in your pack.' },
  },
]

// What a make used: 'eye:<id>' for one of your eyes, 'mat:<id>' for anything else
// (an eye's own `kind` says what sort of eye it is, 'bead' or 'photo', so eyes are marked with isEye instead)
export const materialRef = (m) => (m.isEye ? `eye:${m.id}` : `mat:${m.id}`)
export const asEye = (e) => ({ ...e, isEye: true })
export function findMaterial(ref, eyes, materials) {
  const [type, id] = String(ref).split(':')
  if (type === 'eye') { const e = eyes.find((x) => x.id === id); return e ? asEye(e) : null }
  return materials.find((x) => x.id === id) ?? null
}
