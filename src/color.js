// The color engine:
//   1. shrink a pattern picture to a workable size
//   2. find its main colors (k-means: group similar pixels, average each group)
//   3. label every pixel with the main color it's closest to
//   4. repaint each label with the yarn picked for it (multicolor, ombre and sparkle yarn included)

export const MAX_SIDE = 720 // patterns are shrunk to at most this many pixels across, so everything stays fast

export const hexToRgb = (h) => {
  const n = parseInt(h.slice(1, 7), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
export const rgbToHex = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')
const lum = (c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]
const dist2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2
export const colorDistance = (a, b) => Math.sqrt(dist2(hexToRgb(a), hexToRgb(b)))

// A repeatable "random" number in [0, 1) for a pixel, so sparkles and color changes don't flicker between redraws
export function hash(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

// Seeded random numbers, so the same picture always gives the same colors
function seeded(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// A picked/pasted/dropped file → a smaller PNG (as a data URL) that the site keeps
export function shrinkImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const scale = Math.min(1, MAX_SIDE / Math.max(img.width, img.height))
      const w = Math.max(1, Math.round(img.width * scale))
      const h = Math.max(1, Math.round(img.height * scale))
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#ffffff' // see-through parts become white
      ctx.fillRect(0, 0, w, h)
      ctx.drawImage(img, 0, 0, w, h)
      URL.revokeObjectURL(url)
      resolve(canvas.toDataURL('image/png'))
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That file isn\'t a picture I can open.')) }
    img.src = url
  })
}

// A data URL → its pixels (cached, since the same pattern is drawn again and again)
const pixelCache = new Map()
export function getPixels(dataUrl) {
  if (pixelCache.has(dataUrl)) return Promise.resolve(pixelCache.get(dataUrl))
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = img.width
      canvas.height = img.height
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(img, 0, 0)
      const data = ctx.getImageData(0, 0, img.width, img.height)
      pixelCache.set(dataUrl, data)
      resolve(data)
    }
    img.onerror = reject
    img.src = dataUrl
  })
}

// Find the k main colors of a picture. Returns hex codes, most-used first.
// The colors of a skein from your photo of it, most-used first. Looks at the middle 80% of the photo, splits
// it into a few more groups than needed (shadows, highlights, the label, the background), then keeps the
// biggest groups. If the yarn is clearly colorful, grays and whites (label, background) are skipped.
export async function skeinColors(dataUrl, count = 1) {
  const image = await getPixels(dataUrl)
  const { width: w, height: h, data } = image
  const x0 = Math.floor(w * 0.1), y0 = Math.floor(h * 0.1), cw = Math.max(1, Math.floor(w * 0.8)), ch = Math.max(1, Math.floor(h * 0.8))
  const crop = new Uint8ClampedArray(cw * ch * 4)
  for (let y = 0; y < ch; y++) crop.set(data.subarray(((y0 + y) * w + x0) * 4, ((y0 + y) * w + x0 + cw) * 4), y * cw * 4)
  const part = { width: cw, height: ch, data: crop }
  const palette = findColors(part, count + 4)
  const share = shares(labelPixels(part, palette), palette.length)
  // the background (a table, a wall): the most common color along the photo's edges
  const edge = []
  for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x)
  for (let y = 0; y < h; y++) edge.push(y * w, y * w + w - 1)
  const middle = (ch) => { const v = edge.map((i) => data[i * 4 + ch]).sort((a, b) => a - b); return v[v.length >> 1] }
  const background = [middle(0), middle(1), middle(2)]
  const groups = palette.map((hex, i) => {
    const c = hexToRgb(hex)
    const sat = (Math.max(...c) - Math.min(...c)) / Math.max(1, Math.max(...c))
    return { hex, share: share[i], sat, white: Math.min(...c) > 225 }
  }).filter((g, i, all) => all.length === 1 || Math.sqrt(dist2(hexToRgb(g.hex), background)) > 40) // not the background
  const colorful = groups.filter((g) => g.sat > 0.25)
  const notWhite = groups.filter((g) => !g.white)
  const sum = (list) => list.reduce((t, g) => t + g.share, 0)
  const pool = sum(colorful) > sum(notWhite) * 0.4 ? colorful : notWhite
  const ranked = (pool.length ? pool : groups).sort((a, b) => b.share - a.share)
  // extra colors must be a real part of the skein, not a sliver (like a bit of the label)
  const real = (g) => g.share >= ranked[0].share * 0.12
  const picked = ranked.filter((g, i) => i === 0 || real(g)).slice(0, count)
  // a multicolor yarn's lighter or softer strands (cream, gray) can fall outside the colorful pool: top up from them
  if (picked.length < count) {
    for (const g of notWhite.sort((a, b) => b.share - a.share)) {
      if (picked.length >= count) break
      if (!picked.includes(g) && real(g)) picked.push(g)
    }
  }
  return picked.map((g) => g.hex)
}

// A yarn's colors from your photo of its skein: as many colors as the yarn has. An ombre fades light to dark;
// the others keep the most-used color first.
export async function yarnColorsFromPhoto(yarn, dataUrl) {
  const found = await skeinColors(dataUrl, Math.max(1, yarn.colors?.length ?? 1))
  return yarn.style === 'ombre' ? [...found].sort((a, b) => lum(hexToRgb(b)) - lum(hexToRgb(a))) : found
}

export function findColors(image, k) {
  const { data } = image
  const total = data.length / 4
  const rand = seeded(total * 31 + k)
  // look at up to 25,000 pixels spread over the picture: plenty to find the colors
  const step = Math.max(1, Math.floor(total / 25000))
  const samples = []
  for (let i = 0; i < total; i += step) samples.push([data[i * 4], data[i * 4 + 1], data[i * 4 + 2]])

  // k-means++ start: each new center is likely to be far from the ones already picked
  const centers = [samples[Math.floor(rand() * samples.length)].slice()]
  const near = samples.map((s) => dist2(s, centers[0]))
  while (centers.length < k) {
    const sum = near.reduce((a, b) => a + b, 0)
    if (sum === 0) break // the picture has fewer colors than asked for
    let r = rand() * sum
    let pick = 0
    while (r > near[pick] && pick < samples.length - 1) r -= near[pick++]
    centers.push(samples[pick].slice())
    samples.forEach((s, i) => { near[i] = Math.min(near[i], dist2(s, centers[centers.length - 1])) })
  }

  // Then repeat: give each sample to its nearest center, move each center to the average of its samples
  const counts = new Array(centers.length).fill(0)
  for (let round = 0; round < 14; round++) {
    const sums = centers.map(() => [0, 0, 0])
    counts.fill(0)
    for (const s of samples) {
      const c = nearest(s, centers)
      sums[c][0] += s[0]; sums[c][1] += s[1]; sums[c][2] += s[2]
      counts[c]++
    }
    centers.forEach((c, i) => { if (counts[i]) for (let j = 0; j < 3; j++) c[j] = sums[i][j] / counts[i] })
  }
  return centers
    .map((c, i) => ({ hex: rgbToHex(c), n: counts[i] }))
    .filter((c) => c.n > 0)
    .sort((a, b) => b.n - a.n)
    .map((c) => c.hex)
}

function nearest(c, centers) {
  let best = 0
  let bestD = Infinity
  for (let i = 0; i < centers.length; i++) {
    const d = dist2(c, centers[i])
    if (d < bestD) { bestD = d; best = i }
  }
  return best
}

// Label every pixel with the index of its closest palette color (cached per picture + palette)
const labelCache = new WeakMap()
export function labelPixels(image, palette) {
  const key = `${image.width}x${image.height}:${palette.join()}`
  const cached = labelCache.get(image)
  if (cached?.key === key) return cached.labels
  const rgb = palette.map(hexToRgb)
  const { data } = image
  const labels = new Uint8Array(data.length / 4)
  for (let i = 0; i < labels.length; i++) labels[i] = nearest([data[i * 4], data[i * 4 + 1], data[i * 4 + 2]], rgb)
  labelCache.set(image, { key, labels })
  return labels
}

// How much of the picture each palette color covers, as fractions that add up to 1
export function shares(labels, size) {
  const n = new Array(size).fill(0)
  for (const l of labels) n[l]++
  return n.map((v) => v / labels.length)
}

// The yarn's color at one spot. Multicolor yarn changes color along the strand (short runs across each row);
// self-striping yarn makes bands; ombre fades from top to bottom.
function yarnColorAt(yarn, cols, x, y, w, h) {
  const n = cols.length
  if (n === 1 || yarn.style === 'solid') return cols[0]
  if (yarn.style === 'stripe') return cols[Math.floor(y / Math.max(3, Math.round(h / (n * 4)))) % n]
  if (yarn.style === 'speckle') {
    // mostly the first color, with little flecks of the others
    const fleck = Math.max(2, Math.round(w / 180))
    const fx = Math.floor(x / fleck)
    const fy = Math.floor(y / fleck)
    return hash(fx * 3 + 11, fy * 5 + 7) < 0.13 ? cols[1 + Math.floor(hash(fx, fy + 99) * (n - 1))] : cols[0]
  }
  if (yarn.style === 'stonewash') {
    // one color, softly mottled lighter and darker in small blotches that run along the strand
    const cw = Math.max(3, Math.round(w / 45))
    const ch = Math.max(2, Math.round(cw / 2.5))
    const gx = x / cw, gy = y / ch
    const x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy)
    const top = hash(x0, y0) * (1 - sx) + hash(x0 + 1, y0) * sx
    const bot = hash(x0, y0 + 1) * (1 - sx) + hash(x0 + 1, y0 + 1) * sx
    const t = Math.min(0.999, Math.max(0, ((top * (1 - sy) + bot * sy) - 0.5) * 1.6 + 0.5))
    const byLight = [...cols].sort((p, q) => lum(p) - lum(q)) // darkest to lightest
    const k = t * (n - 1)
    const i = Math.min(n - 2, Math.floor(k))
    const f = k - i
    return [0, 1, 2].map((j) => byLight[i][j] * (1 - f) + byLight[i + 1][j] * f)
  }
  if (yarn.style === 'ombre') {
    const t = (y / Math.max(1, h - 1)) * (n - 1)
    const i = Math.min(n - 2, Math.floor(t))
    const f = t - i
    return [0, 1, 2].map((j) => cols[i][j] * (1 - f) + cols[i + 1][j] * f)
  }
  const run = Math.max(4, Math.round(w / 55)) // length of one color run
  const offset = Math.floor(hash(7, y) * run * n) // each row starts somewhere different
  return cols[Math.floor((x + offset) / run) % n]
}

// Paint the picture with yarn.
//   mapping[i]  the yarn id for palette color i, or null to leave that color as it is
//   shading     keep the picture's light and shadow (good for photos of finished pieces)
//   highlight   a palette index to spotlight (everything else fades), or null
export function paint(image, palette, labels, mapping, yarnsById, { shading = false, highlight = null } = {}) {
  const { width: w, height: h, data } = image
  const out = new ImageData(w, h)
  const o = out.data
  const paletteRgb = palette.map(hexToRgb)
  const paletteLum = paletteRgb.map((c) => Math.max(lum(c), 12))
  const yarns = mapping.map((id) => (id ? yarnsById[id] : null))
  const cols = yarns.map((yn) => (yn ? (yn.colors.length ? yn.colors : ['#cccccc']).map(hexToRgb) : null))
  const range = shading ? lightRanges(data, labels, paletteRgb) : null
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i++) {
      const p = i * 4
      const l = labels[i]
      const yarn = yarns[l]
      let r, g, b
      if (!yarn) {
        r = data[p]; g = data[p + 1]; b = data[p + 2]
      } else {
        const c = yarnColorAt(yarn, cols[l], x, y, w, h)
        r = c[0]; g = c[1]; b = c[2]
        if (shading) {
          let L = lum([data[p], data[p + 1], data[p + 2]])
          // a stray bit of another color in this part (a pink speck in a purple top) takes the light of the part's
          // own stitches, so it doesn't show up as a pale or dark blotch
          if (range[l] && strayFrom(data, p, paletteRgb[l])) L = Math.max(range[l][0], Math.min(range[l][1], L))
          const f = Math.max(0.45, Math.min(1.5, L / paletteLum[l]))
          r *= f; g *= f; b *= f
        }
        if (yarn.sparkle && hash(x, y) < 0.03) { r += (255 - r) * 0.8; g += (255 - g) * 0.8; b += (255 - b) * 0.8 }
      }
      if (highlight !== null && l !== highlight) { r = r * 0.25 + 230 * 0.75; g = g * 0.25 + 226 * 0.75; b = b * 0.25 + 222 * 0.75 }
      o[p] = r; o[p + 1] = g; o[p + 2] = b; o[p + 3] = 255
    }
  }
  return out
}

// A pixel far in color from its part's average (another yarn's bit that was painted into this part)
const STRAY = 120 * 120
function strayFrom(data, p, avg) {
  const dr = data[p] - avg[0], dg = data[p + 1] - avg[1], db = data[p + 2] - avg[2]
  return dr * dr + dg * dg + db * db > STRAY
}

// For each part, how light its own stitches usually are: [10th, 90th percentile] of the brightness of the pixels
// that aren't stray, or null when it has none
function lightRanges(data, labels, paletteRgb) {
  const hist = paletteRgb.map(() => new Uint32Array(256))
  const counts = paletteRgb.map(() => 0)
  for (let i = 0; i < labels.length; i++) {
    const l = labels[i]
    const p = i * 4
    if (!hist[l] || strayFrom(data, p, paletteRgb[l])) continue
    hist[l][Math.min(255, Math.round(lum([data[p], data[p + 1], data[p + 2]])))]++
    counts[l]++
  }
  return hist.map((hst, l) => {
    if (!counts[l]) return null
    const at = (q) => { let seen = 0; for (let v = 0; v < 256; v++) { seen += hst[v]; if (seen >= counts[l] * q) return v } return 255 }
    return [at(0.1), at(0.9)]
  })
}

// For each palette color, the closest yarn in the stash (by its main color). Skips yarns marked out of stock.
export function closestYarns(palette, yarns) {
  const usable = yarns.filter((yn) => yn.qty !== 0 && yn.colors.length)
  return palette.map((hex) => {
    let best = null
    let bestD = Infinity
    for (const yn of usable) {
      // a multicolor yarn is only a "close" match if it's nearly one color; give it a small penalty
      const d = colorDistance(hex, yn.colors[0]) + (yn.colors.length > 1 ? 25 : 0)
      if (d < bestD) { bestD = d; best = yn.id }
    }
    return best
  })
}

// CSS background that looks like the yarn: solid, short color runs, stripes or a fade, plus glints for sparkle
export function swatchBackground(yarn) {
  const c = yarn.colors.length ? yarn.colors : ['#cccccc']
  let base
  if (c.length === 1 || yarn.style === 'solid') base = `linear-gradient(${c[0]}, ${c[0]})`
  else if (yarn.style === 'ombre') base = `linear-gradient(180deg, ${c.join(', ')})`
  else if (yarn.style === 'stonewash') {
    const blots = c.slice(1).map((x, i) => `radial-gradient(ellipse ${9 + i * 4}px ${4 + i * 2}px at ${25 + i * 41}% ${35 + i * 30}%, ${x}, transparent) 0 0 / ${16 + i * 7}px ${12 + i * 5}px`)
    base = `${blots.join(', ')}, linear-gradient(${c[0]}, ${c[0]})`
  }
  else if (yarn.style === 'speckle') {
    const dots = c.slice(1).map((x, i) => `radial-gradient(circle at ${20 + i * 23}% ${30 + ((i * 37) % 50)}%, ${x} 0 1.6px, transparent 2.2px) 0 0 / ${11 + i * 3}px ${11 + i * 3}px`)
    base = `${dots.join(', ')}, linear-gradient(${c[0]}, ${c[0]})`
  }
  else {
    const size = yarn.style === 'stripe' ? 10 : 6
    const angle = yarn.style === 'stripe' ? 0 : 115
    base = `repeating-linear-gradient(${angle}deg, ${c.map((x, i) => `${x} ${i * size}px ${(i + 1) * size}px`).join(', ')})`
  }
  const sparkle = 'radial-gradient(circle at 30% 40%, rgba(255,255,255,.95) 0 1px, transparent 1.6px) 0 0 / 9px 9px, radial-gradient(circle at 70% 70%, rgba(255,255,255,.85) 0 .8px, transparent 1.4px) 0 0 / 13px 13px'
  return yarn.sparkle ? `${sparkle}, ${base}` : base
}

// ---------- "By part" mode, for photos of finished pieces ----------
// A mask is one number per pixel: 0 = not part of the piece (left as it is), 1 = the first part, 2 = the second, ...

// Colors used to show which part is which while painting
export const PART_COLORS = ['#e6194b', '#2f9e44', '#3b5bdb', '#f08c00', '#9c36b5', '#0c8599', '#d6336c', '#74b816']

// A softened copy of the picture, so the magic wand sees "white belly" rather than every stitch and shadow
const blurCache = new WeakMap()
function softened(image) {
  if (blurCache.has(image)) return blurCache.get(image)
  const { width: w, height: h, data } = image
  const r = 2
  const pass = (src, horizontal) => {
    const out = new Float32Array(w * h * 3)
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let s0 = 0, s1 = 0, s2 = 0, n = 0
        for (let k = -r; k <= r; k++) {
          const xx = horizontal ? x + k : x
          const yy = horizontal ? y : y + k
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue
          const q = (yy * w + xx) * (src === data ? 4 : 3)
          s0 += src[q]; s1 += src[q + 1]; s2 += src[q + 2]; n++
        }
        const o = (y * w + x) * 3
        out[o] = s0 / n; out[o + 1] = s1 / n; out[o + 2] = s2 / n
      }
    }
    return out
  }
  const result = pass(pass(data, true), false)
  blurCache.set(image, result)
  return result
}

// Magic wand: from the clicked pixel, spread to touching pixels of a similar color and give them to `part`.
// `tolerance` is how different a color can be and still count (bigger = spreads further).
// `locked` (optional): a part that other parts can't paint over (the eyes)
export function magicWand(image, mask, x, y, tolerance, part, locked = 0) {
  const { width: w, height: h } = image
  const soft = softened(image)
  const start = y * w + x
  const seed = [soft[start * 3], soft[start * 3 + 1], soft[start * 3 + 2]]
  const limit = tolerance * tolerance
  const seen = new Uint8Array(w * h)
  const stack = [start]
  const filled = []
  seen[start] = 1
  while (stack.length) {
    const i = stack.pop()
    if (!locked || mask[i] !== locked || part === locked) mask[i] = part
    filled.push(i)
    const px = i % w
    const neighbors = [px > 0 ? i - 1 : -1, px < w - 1 ? i + 1 : -1, i - w, i + w]
    for (const n of neighbors) {
      if (n < 0 || n >= w * h || seen[n]) continue
      seen[n] = 1
      const d = (soft[n * 3] - seed[0]) ** 2 + (soft[n * 3 + 1] - seed[1]) ** 2 + (soft[n * 3 + 2] - seed[2]) ** 2
      if (d <= limit) stack.push(n)
    }
  }
  // Edges in a photo are a blend of two colors, so the wand stops just short of them and leaves a thin
  // outline. Grow the filled area 2 pixels into anything not painted yet to catch it.
  let edge = filled
  for (let pass = 0; pass < 2; pass++) {
    const next = []
    for (const i of edge) {
      const px = i % w
      for (const n of [px > 0 ? i - 1 : -1, px < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (n >= 0 && n < w * h && mask[n] === 0) { mask[n] = part; next.push(n) }
      }
    }
    edge = next
  }
}

// Brush: a round dab of `part` (0 erases)
export function brushDab(mask, w, h, cx, cy, radius, part, locked = 0) {
  const r2 = radius * radius
  for (let y = Math.max(0, Math.floor(cy - radius)); y <= Math.min(h - 1, cy + radius); y++) {
    for (let x = Math.max(0, Math.floor(cx - radius)); x <= Math.min(w - 1, cx + radius); x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r2 && (!locked || part === 0 || part === locked || mask[y * w + x] !== locked)) mask[y * w + x] = part
    }
  }
}

// The average color of each part in the photo (index 0 is "not painted"). Used for shading and for
// listing the closest yarns first.
export function partColors(image, mask, count) {
  const sums = Array.from({ length: count + 1 }, () => [0, 0, 0, 0])
  const { data } = image
  for (let i = 0; i < mask.length; i++) {
    const s = sums[mask[i]]
    if (!s) continue
    s[0] += data[i * 4]; s[1] += data[i * 4 + 1]; s[2] += data[i * 4 + 2]; s[3]++
  }
  return sums.map((s) => (s[3] ? rgbToHex([s[0] / s[3], s[1] / s[3], s[2] / s[3]]) : '#cccccc'))
}

// Show the parts as colored see-through layers over the photo, so you can see what's painted
export function showParts(image, mask, active) {
  const { data } = image
  const out = new ImageData(image.width, image.height)
  const o = out.data
  const tints = PART_COLORS.map(hexToRgb)
  for (let i = 0; i < mask.length; i++) {
    const p = i * 4
    const m = mask[i]
    if (m === 0) {
      o[p] = data[p] * 0.6 + 40; o[p + 1] = data[p + 1] * 0.6 + 40; o[p + 2] = data[p + 2] * 0.6 + 40
    } else {
      const t = tints[(m - 1) % tints.length]
      const a = m === active ? 0.6 : 0.4
      o[p] = data[p] * (1 - a) + t[0] * a; o[p + 1] = data[p + 1] * (1 - a) + t[1] * a; o[p + 2] = data[p + 2] * (1 - a) + t[2] * a
    }
    o[p + 3] = 255
  }
  return out
}
