// Things you've made, as the site adds them to My makes: each once (like new yarns: your counts and edits stay,
// and one you delete doesn't come back). From the price list you kept on your phone.
// `since` is the list version it was added in; MAKE_LIST_VERSION is the newest.
export const MAKE_LIST_VERSION = 1

const make = (name, price, qty) => ({
  id: `make-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, since: 1, name, price, qty,
  photoIds: [], lookId: null, patternId: null, yarnIds: [], materials: [], notes: '', created: 0,
})

export const STARTER_MAKES = [
  make('Cinnamon rolls', 8, 3),
  make('Fruit drawstring', 10, 3),
  make('Jellyfish', 12, 3),
  make('Axolotl', 18, 3),
  make('Toast', 9, 2),
  make('Turtles', 15, 3),
  make('Whales', 15, 3),
  make('T-Rex', 25, 2),
  make('PB & J', 10, 3),
  make('Fish fidget', 5, 2),
]

// "$8", "$7.50"
export const money = (n) => (n == null || n === '' ? '' : `$${Number(n) % 1 ? Number(n).toFixed(2) : Number(n)}`)
