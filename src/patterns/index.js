// The pattern book. To add a pattern: draw it in its own file (copy Fish.jsx), then add it to this list.
//   parts     [id, label, note]: the pieces you pick a yarn for
//   defaults  the yarn (by id) and eye it starts with, plus any sliders/toggles
//   sliders   [setting, label, min, max, step]
//   toggles   [setting, label]
import FishArt, { FISH } from './Fish'
import DinoArt, { DINO } from './Dino'
import AxolotlArt, { AXOLOTL } from './Axolotl'

export const PATTERNS = [
  { ...FISH, Art: FishArt },
  { ...DINO, Art: DinoArt },
  { ...AXOLOTL, Art: AxolotlArt },
]
export const patternById = (id) => PATTERNS.find((p) => p.id === id) ?? PATTERNS[0]

// Your safety eyes (from your photo). finish: 'glossy', 'clear' (see-through) or 'metallic'.
// few: true for the ones you only have a few of.
export const STARTER_EYES = [
  { id: 'white', name: 'White', kind: 'bead', color: '#f1f0ec', finish: 'glossy' },
  { id: 'light-pink', name: 'Light pink', kind: 'bead', color: '#f8b4cf', finish: 'glossy' },
  { id: 'pink', name: 'Pink', kind: 'bead', color: '#ee8bd0', finish: 'glossy' },
  { id: 'red', name: 'Red', kind: 'bead', color: '#b5121e', finish: 'clear' },
  { id: 'brown', name: 'Brown', kind: 'bead', color: '#4b2513', finish: 'glossy' },
  { id: 'orange', name: 'Orange', kind: 'bead', color: '#f07c14', finish: 'clear' },
  { id: 'yellow', name: 'Yellow', kind: 'bead', color: '#f2c335', finish: 'clear' },
  { id: 'gold', name: 'Gold', kind: 'bead', color: '#b8963f', finish: 'metallic' },
  { id: 'green', name: 'Green', kind: 'bead', color: '#1aa22c', finish: 'clear' },
  { id: 'light-blue', name: 'Light blue', kind: 'bead', color: '#84c6ec', finish: 'clear' },
  { id: 'purple', name: 'Purple', kind: 'bead', color: '#7a35d6', finish: 'glossy' },
  { id: 'sage', name: 'Sage green', kind: 'bead', color: '#5e9a58', finish: 'glossy', few: true },
  { id: 'blue', name: 'Blue', kind: 'bead', color: '#1646b2', finish: 'glossy', few: true },
]
