// Your yarn, as the site first loads it. After the first visit, the site keeps your edits in the browser.
// Yarns added to this list later get a `since` number above 1: the site adds those to your shelf once (when
// YARN_LIST_VERSION goes up), keeping your counts, and doesn't bring them back if you delete them.
//
// Colors were measured from the store's photo of each skein (hobbylobby.com). Four yarns weren't on the
// store's site, so their colors are still guesses from the name (the ones made with g(...) below).
//
// Each yarn:
//   colors   one color for solid yarn, several for multicolor yarn (hex codes, #RRGGBB)
//   style    'solid' | 'variegated' (short color changes) | 'stripe' (self-striping) | 'ombre' (slow fade)
//            | 'speckle' (one main color with flecks of the others)
//            | 'stonewash' (one color, softly mottled lighter and darker)
//   sparkle  true for the sparkle (metallic) yarns
//   link     the yarn's page at the store
//   guessed  true while the colors are estimates; editing a yarn's colors clears it (so does adding your
//            photo of the skein: its colors are taken from the photo)
const BRAND = 'I Love This Yarn'
export const YARN_LIST_VERSION = 3

const make = (guessed, brand = BRAND, since = 1) => (name, colors, style = 'solid', sparkle = false, link = null) => ({
  id: (brand === BRAND ? name : `${brand} ${name}`).toLowerCase().replace(/[^a-z0-9]+/g, '-'),
  name,
  brand,
  ...(since > 1 ? { since } : {}),
  colors: Array.isArray(colors) ? colors : [colors],
  style,
  sparkle,
  link,
  qty: null, // how many skeins; null = not filled in yet
  guessed,
})
const y = make(false) // measured from the store photo
const g = make(true) // guessed from the name
const bigTwist = make(true, 'Big Twist', 2) // Big Twist Value Ombre (michaels.com): guessed until you add your photo
const OMBRE = 'https://www.michaels.com/product/big-twist-value-ombre-yarn-10806994'
const cloudCakes = make(true, 'Caron', 3) // Caron Cloud Cakes (michaels.com): guessed until you add your photo
const CLOUD_CAKES = 'https://www.michaels.com/product/caron-cloud-cakes-perfect-phasing-yarn-10749892'

export const STARTER_YARNS = [
  y('Aqua sparkle', '#96c7c5', 'solid', true, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/762-aqua-sparkle---metallic-i-love-this-yarn/p/80844458'),
  y('Be still', ['#bbcdca', '#9db5b2', '#d9e8e5'], 'variegated', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/print-i-love-this-yarn/p/80880693'),
  y('Berry', ['#7c053b', '#62022c', '#9c1150'], 'stonewash', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/05-berry---stonewash-print-i-love-this-yarn/p/80784810'),
  y('Black', '#181819', 'solid', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/30-black---i-love-this-yarn/p/35684'),
  y('Blush sparkle', '#f6c1aa', 'solid', true, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/758-blush-sparkle---metallic-i-love-this-yarn/p/80844455'),
  y('Brighton road', ['#be8469', '#a75f4c', '#d9ab87', '#787480'], 'variegated', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/print-i-love-this-yarn/p/80896134'),
  y('Brown', '#4f2e21', 'solid', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/brown-i-love-this-yarn/p/35883'),
  y('Cinnamon', '#673c24', 'solid', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/72-cinnamon---i-love-this-yarn/p/81087755'),
  y('Cream', '#f1d9b4', 'solid', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/796-cream---i-love-this-yarn/p/36651'),
  y('Crushed raspberry', ['#ede1db', '#fcc3d1', '#eca8b8', '#da839a', '#b94b6d'], 'speckle', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/print-i-love-this-yarn/p/80880695'),
  y('Dappled wheat', ['#4e604f', '#687968', '#a4aaa5', '#8d9679'], 'variegated', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/474-dappled-wheat---print-i-love-this-yarn/p/80896122'),
  y('Dark neon', ['#279f7c', '#db574d', '#888e93', '#705864'], 'variegated', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/print-i-love-this-yarn/p/96090'),
  y('Day Dreamery', ['#e3cdec', '#c992cc', '#867fb9', '#2fb3c3', '#89c7e2'], 'variegated', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/print-i-love-this-yarn/p/80896130'),
  y('Desert glaze', '#f98c3e', 'solid', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/desert-glaze-i-love-this-yarn/p/96092'),
  y('Float along', ['#8f9eaf', '#aabbca', '#56657e', '#738196', '#ccdae5'], 'variegated', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/print-i-love-this-yarn/p/80880689'),
  y('Forest', '#1f4433', 'solid', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/forest-green-i-love-this-yarn/p/35885'),
  y('Fruit salad', ['#dedfd9', '#dcd1a0', '#6d87a5', '#9ec0d3', '#3c5e80'], 'speckle', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/print-i-love-this-yarn/p/80844437'),
  y('Glacier', '#a0bcbb', 'solid', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/364-glacier---i-love-this-yarn/p/43431'),
  g('Graphite', '#4a4d52'),
  y('Green camo', ['#b4ada3', '#9d9488', '#827a6f', '#cbc4b8'], 'stripe', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/print-i-love-this-yarn/p/35893'),
  g('Green/Turquoise/ Red', ['#2e8b57', '#30c0c0', '#d22b2b'], 'variegated'),
  y('Herb Garden', ['#779e9f', '#677d84', '#90bebc', '#46968d', '#c4e1e0'], 'variegated', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/print-i-love-this-yarn/p/46604'),
  y('Hot rose', '#cb1064', 'solid', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/hot-rose-i-love-this-yarn/p/35886'),
  y('Ivory', '#e3d9c3', 'solid', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/20-ivory---i-love-this-yarn/p/35683'),
  y('Ivory sparkle', '#dcd2c0', 'solid', true, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/732-ivory---metallic-i-love-this-yarn/p/36450'),
  y('Jelly bean', '#118f57', 'solid', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/181-jelly-bean---i-love-this-yarn/p/37140'),
  y('Kaleidoscope', ['#288f9b', '#9a6a4e', '#cf965c', '#59bbc4'], 'variegated', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/print-i-love-this-yarn/p/43464'),
  y('Lavender sparkle', '#bbaac6', 'solid', true, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/764-lavender-sparkle---metallic-i-love-this-yarn/p/80896104'),
  y('Lemon ice', '#f1e6c7', 'solid', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/359-lemon-ice---i-love-this-yarn/p/41834'),
  y('Light gray', '#dddbd9', 'solid', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/light-gray-i-love-this-yarn/p/35887'),
  y('Light peach', '#f4ac87', 'solid', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/230-light-peach---i-love-this-yarn/p/35946'),
  y('Menthe', '#d0e7cf', 'solid', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/353-menthe---i-love-this-yarn/p/96097'),
  g('Mid green', '#4caf50'),
  y('Mint tea', ['#3d7066', '#55867b', '#72a091', '#94bdad', '#c2ddd3'], 'variegated', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/print-i-love-this-yarn/p/80905713'),
  y('Mixed berry', '#5c1b4a', 'solid', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/294-mixed-berry---i-love-this-yarn/p/37139'),
  y('Ocean', '#97d0c1', 'solid', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/112-ocean---i-love-this-yarn/p/139109'),
  y('Old glory', ['#444c8c', '#baa6bd', '#9a2643', '#dacede', '#8e749a'], 'ombre', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/644-old-glory---ombre-print-i-love-this-yarn/p/36022'),
  y('Orchid', '#d6c3e6', 'solid', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/290-orchid---i-love-this-yarn/p/35942'),
  y('Paint party', ['#9d8a9b', '#756187', '#3589b1', '#a7accf', '#dfddec'], 'variegated', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/print-i-love-this-yarn/p/67931'),
  y('Pink', '#f28cae', 'solid', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/pink-i-love-this-yarn/p/35879'),
  y('Pinkytoes', '#e798ae', 'solid', true, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/750-pinky-toes---metallic-i-love-this-yarn/p/37038'),
  y('Pink neon', '#e1054b', 'solid', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/950-pink-neon---i-love-this-yarn/p/96083'),
  y('Poolside siesta', ['#07283d', '#196a7c', '#3c9da7'], 'variegated', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/print-i-love-this-yarn/p/80844448'),
  y('Purple', '#321b36', 'solid', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/293-purple---i-love-this-yarn/p/36656'),
  y('Red', '#890512', 'solid', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/40-red---i-love-this-yarn/p/35685'),
  y('Royal', '#13316f', 'solid', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/80-royal---i-love-this-yarn/p/35689'),
  y('Sea muse', ['#23546d', '#56839a', '#8aa3b3'], 'variegated', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/print-i-love-this-yarn/p/80844440'),
  y('Seaspray ombre', ['#517b9e', '#1d9eb0', '#679eba', '#a2bfd2', '#d0e1ed'], 'ombre', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/600-seaspray---ombre-print-i-love-this-yarn/p/35901'),
  y('Spa', '#9aa8a4', 'solid', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/12-spa---i-love-this-yarn/p/81040492'),
  y('Soft blue', '#8fc1dc', 'solid', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/70-soft-blue---i-love-this-yarn/p/35688'),
  y('Soft pink', '#f6d4d3', 'solid', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/soft-pink-i-love-this-yarn/p/36020'),
  y('Strawberry jam', ['#1f0a0c', '#460d17', '#751b2e'], 'variegated', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/print-i-love-this-yarn/p/80844442'),
  y('Surfs up', ['#c5c8c8', '#bbb2a9', '#969da0', '#9db5c3', '#dcdede'], 'variegated', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/print-i-love-this-yarn/p/80997479'),
  g('Sugarplum stripe', ['#7b3f8c', '#e6a3c8'], 'stripe'),
  y('Teal sparkle', '#0d3857', 'solid', true, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/766-teal-sparkle---metallic-i-love-this-yarn/p/80953374'),
  y('Toasted almond', '#da9b75', 'solid', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/150-toasted-almond---i-love-this-yarn/p/35906'),
  y('Tropical pink', '#ef3d59', 'solid', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/354-tropical-pink---i-love-this-yarn/p/43418'),
  y('Turquoise', '#3abac1', 'solid', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/turquoise-i-love-this-yarn/p/35880'),
  y('White', '#e5e3e7', 'solid', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/10-white---i-love-this-yarn/p/35682'),
  y('White sparkle', '#d8dee7', 'solid', true, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/white-sparkle-i-love-this-cotton-sparkle-yarn/p/37190'),
  y('Yellow', '#fdce21', 'solid', false, 'https://www.hobbylobby.com/yarn-needle-art/yarn-tools/yarn/330-yellow---i-love-this-yarn/p/35911'),

  // Big Twist Value Ombre: each fades from light to dark
  bigTwist('Aqua ombre', ['#d6f1ef', '#8fd6d2', '#3fa9a8'], 'ombre', false, OMBRE),
  bigTwist('Blue ombre', ['#d4e4f5', '#7fa8d9', '#2f5c9e'], 'ombre', false, OMBRE),
  bigTwist('Grey ombre', ['#e6e6e4', '#a9a9a7', '#5f6062'], 'ombre', false, OMBRE),
  bigTwist('Pink ombre', ['#fbe0ea', '#f3a3c0', '#d9547f'], 'ombre', false, OMBRE),
  bigTwist('Purple ombre', ['#e3d3ee', '#b38bd1', '#6d3f99'], 'ombre', false, OMBRE),
  bigTwist('Sunrise ombre', ['#f7e27a', '#f6a54a', '#e85d4a'], 'ombre', false, OMBRE),

  // Caron Cloud Cakes, "perfect phasing": each slowly shades from light to dark through one color
  cloudCakes('Coral', ['#fdd6c8', '#f7907a', '#e05a4b'], 'ombre', false, CLOUD_CAKES),
  cloudCakes('Fir', ['#d2e4d2', '#6f9e78', '#2f5a3c'], 'ombre', false, CLOUD_CAKES),
  cloudCakes('Golden', ['#fbecb3', '#f2c64b', '#c48a1c'], 'ombre', false, CLOUD_CAKES),
  cloudCakes('Lagoon', ['#cfeef0', '#5cc2c9', '#1d7f93'], 'ombre', false, CLOUD_CAKES),
  cloudCakes('Orchid', ['#ecd3ec', '#c98bc9', '#8e4a96'], 'ombre', false, CLOUD_CAKES),
  cloudCakes('Rhubarb', ['#f4c6c9', '#d9606e', '#9b2236'], 'ombre', false, CLOUD_CAKES),
]

// Yarn that Surprise me leaves out: a whole brand you've left out (like Caron, too weak for most things), or a
// yarn you've left out yourself (noRandom). You can still pick it by hand.
const sameBrand = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase()
export const brandSkipped = (brand, skipBrands = []) => skipBrands.some((b) => sameBrand(b, brand))
export const leftOutOfSurprise = (yarn, skipBrands = []) => Boolean(yarn.noRandom) || brandSkipped(yarn.brand, skipBrands)
