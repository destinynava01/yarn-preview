// Finding safety eyes in a photo of a finished piece.
//
// A safety eye is a small, round, smooth plastic dome sitting in textured yarn. So we look for blobs that are
// either very dark or very smooth (no stitch texture), are about round, are a sensible size, are a clearly
// different color from the yarn just around them, and have yarn texture around them. Each eye found is
// returned as a filled circle, so its shiny highlight comes along too.
//
// image: { width, height, data } (RGBA, like ImageData). Returns [{ x, y, r, pixels }], pixels being indices.
export function findEyes(image) {
  const { width: w, height: h, data } = image
  const n = w * h
  const lum = new Float32Array(n)
  for (let i = 0; i < n; i++) lum[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]

  // local texture: the spread of brightness in a small window (integral images keep it fast)
  const r = Math.max(2, Math.round(Math.min(w, h) / 160))
  const S = new Float64Array((w + 1) * (h + 1))
  const S2 = new Float64Array((w + 1) * (h + 1))
  for (let y = 0; y < h; y++) {
    let row = 0, row2 = 0
    for (let x = 0; x < w; x++) {
      const v = lum[y * w + x]
      row += v; row2 += v * v
      S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + row
      S2[(y + 1) * (w + 1) + x + 1] = S2[y * (w + 1) + x + 1] + row2
    }
  }
  const texture = new Float32Array(n)
  const smoothLum = new Float32Array(n)
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1)
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1)
      const a = (x1 - x0) * (y1 - y0)
      const s = S[y1 * (w + 1) + x1] - S[y0 * (w + 1) + x1] - S[y1 * (w + 1) + x0] + S[y0 * (w + 1) + x0]
      const s2 = S2[y1 * (w + 1) + x1] - S2[y0 * (w + 1) + x1] - S2[y1 * (w + 1) + x0] + S2[y0 * (w + 1) + x0]
      const m = s / a
      smoothLum[y * w + x] = m
      texture[y * w + x] = Math.sqrt(Math.max(0, s2 / a - m * m))
    }
  }
  const sorted = Float32Array.from(texture).sort()
  const typicalTexture = sorted[Math.floor(n * 0.5)]
  const sortedLum = Float32Array.from(smoothLum).sort()
  const darkLimit = Math.min(70, sortedLum[Math.floor(n * 0.5)] * 0.42)
  const smoothLimit = Math.max(2.5, typicalTexture * 0.35)

  const candidate = new Uint8Array(n)
  for (let i = 0; i < n; i++) if (smoothLum[i] < darkLimit || texture[i] < smoothLimit) candidate[i] = 1

  const side = Math.min(w, h)
  const minD = side * 0.02, maxD = side * 0.2
  const seen = new Uint8Array(n)
  const eyes = []
  for (let start = 0; start < n; start++) {
    if (!candidate[start] || seen[start]) continue
    // one blob
    const stack = [start]
    seen[start] = 1
    let count = 0, sx = 0, sy = 0, minX = w, maxX = 0, minY = h, maxY = 0
    let tooBig = false
    while (stack.length) {
      const i = stack.pop()
      const x = i % w, y = (i - x) / w
      count++; sx += x; sy += y
      if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y
      if (maxX - minX > maxD * 1.5 || maxY - minY > maxD * 1.5) tooBig = true
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (j >= 0 && j < n && candidate[j] && !seen[j]) { seen[j] = 1; stack.push(j) }
      }
    }
    if (tooBig) continue
    const bw = maxX - minX + 1, bh = maxY - minY + 1
    const d = Math.max(bw, bh)
    if (d < minD || d > maxD) continue
    if (bw / bh < 0.6 || bw / bh > 1.65) continue
    if (minX === 0 || minY === 0 || maxX === w - 1 || maxY === h - 1) continue // cut off by the edge: not an eye
    const cx = sx / count, cy = sy / count
    const rad = d / 2
    if (count / (Math.PI * rad * rad) < 0.5) continue // not round enough

    // compare inside with a ring of yarn just around it
    let inC = [0, 0, 0], inN = 0, outC = [0, 0, 0], outN = 0, outTex = 0
    const R = rad * 1.7
    for (let y = Math.max(0, Math.floor(cy - R)); y <= Math.min(h - 1, cy + R); y++) {
      for (let x = Math.max(0, Math.floor(cx - R)); x <= Math.min(w - 1, cx + R); x++) {
        const dd = Math.hypot(x - cx, y - cy)
        const i = y * w + x
        if (dd <= rad * 0.7) { inC[0] += data[i * 4]; inC[1] += data[i * 4 + 1]; inC[2] += data[i * 4 + 2]; inN++ }
        else if (dd >= rad * 1.25 && dd <= R) { outC[0] += data[i * 4]; outC[1] += data[i * 4 + 1]; outC[2] += data[i * 4 + 2]; outN++; outTex += texture[i] }
      }
    }
    if (!inN || !outN) continue
    inC = inC.map((v) => v / inN)
    outC = outC.map((v) => v / outN)
    const contrast = Math.hypot(inC[0] - outC[0], inC[1] - outC[1], inC[2] - outC[2])
    if (contrast < 45) continue // same color as around it: just a smooth bit of yarn
    if (outTex / outN < typicalTexture * 0.6) continue // not sitting in yarn (a smooth background)

    const pixels = []
    const fill = rad * 1.08
    for (let y = Math.max(0, Math.floor(cy - fill)); y <= Math.min(h - 1, cy + fill); y++) {
      for (let x = Math.max(0, Math.floor(cx - fill)); x <= Math.min(w - 1, cx + fill); x++) {
        if (Math.hypot(x - cx, y - cy) <= fill) pixels.push(y * w + x)
      }
    }
    eyes.push({ x: cx, y: cy, r: fill, pixels, score: contrast })
  }
  // drop smaller blobs that sit inside a bigger eye (the highlight, the iris ring)
  eyes.sort((a, b) => b.r - a.r)
  const kept = eyes.filter((e, k) => !eyes.slice(0, k).some((o) => Math.hypot(o.x - e.x, o.y - e.y) < o.r))
  // a piece's eyes are all about the same size; much smaller spots are dark gaps between stitches
  return kept.filter((e) => e.r >= kept[0].r * 0.6)
}

// Your safety eyes (from your photo of them), all from one Amazon set. finish: 'glossy', 'clear' (see-through) or
// 'metallic'. few: true for the ones you only have a few of.
export const EYES_LINK = 'https://www.amazon.com/dp/B0CZL3X4NK'
export const STARTER_EYES = [
  { id: 'white', name: 'White', kind: 'bead', color: '#f1f0ec', finish: 'glossy', store: 'Amazon', link: EYES_LINK },
  { id: 'light-pink', name: 'Light pink', kind: 'bead', color: '#f8b4cf', finish: 'glossy', store: 'Amazon', link: EYES_LINK },
  { id: 'pink', name: 'Pink', kind: 'bead', color: '#ee8bd0', finish: 'glossy', store: 'Amazon', link: EYES_LINK },
  { id: 'red', name: 'Red', kind: 'bead', color: '#b5121e', finish: 'clear', store: 'Amazon', link: EYES_LINK },
  { id: 'brown', name: 'Brown', kind: 'bead', color: '#4b2513', finish: 'glossy', store: 'Amazon', link: EYES_LINK },
  { id: 'orange', name: 'Orange', kind: 'bead', color: '#f07c14', finish: 'clear', store: 'Amazon', link: EYES_LINK },
  { id: 'yellow', name: 'Yellow', kind: 'bead', color: '#f2c335', finish: 'clear', store: 'Amazon', link: EYES_LINK },
  { id: 'gold', name: 'Gold', kind: 'bead', color: '#b8963f', finish: 'metallic', store: 'Amazon', link: EYES_LINK },
  { id: 'green', name: 'Green', kind: 'bead', color: '#1aa22c', finish: 'clear', store: 'Amazon', link: EYES_LINK },
  { id: 'light-blue', name: 'Light blue', kind: 'bead', color: '#84c6ec', finish: 'clear', store: 'Amazon', link: EYES_LINK },
  { id: 'purple', name: 'Purple', kind: 'bead', color: '#7a35d6', finish: 'glossy', store: 'Amazon', link: EYES_LINK },
  { id: 'sage', name: 'Sage green', kind: 'bead', color: '#5e9a58', finish: 'glossy', few: true, store: 'Amazon', link: EYES_LINK },
  { id: 'blue', name: 'Blue', kind: 'bead', color: '#1646b2', finish: 'glossy', few: true, store: 'Amazon', link: EYES_LINK },
]

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
// lighter (f > 0) or darker (f < 0)
const shade = (hex, f) => `rgb(${rgb(hex).map((v) => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)).join(',')})`

// Draw one safety eye, centered at (x, y) with radius r, onto a canvas
const photos = new Map() // your eye photos, loaded once
// An eye photo, loaded (into the same cache drawBead uses)
export function loadEyePhoto(src) {
  let img = photos.get(src)
  if (!img) { img = new Image(); img.src = src; photos.set(src, img) }
  return img.complete && img.naturalWidth ? Promise.resolve(img) : new Promise((resolve) => img.addEventListener('load', () => resolve(img), { once: true }))
}
export function drawBead(ctx, eye, x, y, r) {
  ctx.save()
  // a soft shadow where the eye sits in the yarn
  ctx.beginPath(); ctx.arc(x, y + r * 0.08, r * 1.06, 0, Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fill()
  if (eye.kind === 'photo' && eye.photo) {
    let img = photos.get(eye.photo)
    if (!img) { img = new Image(); img.src = eye.photo; photos.set(eye.photo, img) }
    if (img.complete && img.naturalWidth) {
      const s = r * 2 * (eye.zoom ?? 1) // zoom in to leave out a rim of background
      ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip()
      ctx.drawImage(img, x - s / 2, y - s / 2, s, s); ctx.restore()
      ctx.beginPath(); ctx.ellipse(x - r * 0.3, y - r * 0.4, r * 0.3, r * 0.18, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill()
      ctx.restore()
      return
    }
  }
  const c = eye.color ?? '#4b2513'
  const finish = eye.finish ?? 'glossy'
  let fill
  if (finish === 'metallic') {
    fill = ctx.createLinearGradient(x - r, y - r, x + r, y + r)
    fill.addColorStop(0, shade(c, 0.55)); fill.addColorStop(0.35, c); fill.addColorStop(0.55, shade(c, 0.35)); fill.addColorStop(1, shade(c, -0.45))
  } else {
    const clear = finish === 'clear'
    const gx = x - r + (clear ? 0.5 : 0.38) * 2 * r, gy = y - r + (clear ? 0.58 : 0.32) * 2 * r
    fill = ctx.createRadialGradient(gx, gy, 0, gx, gy, r * 1.5)
    fill.addColorStop(0, shade(c, clear ? 0.45 : 0.35)); fill.addColorStop(0.5, c); fill.addColorStop(1, shade(c, clear ? -0.2 : -0.4))
  }
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill()
  ctx.lineWidth = Math.max(0.6, r * 0.05); ctx.strokeStyle = shade(c, -0.55); ctx.globalAlpha = 0.6; ctx.stroke(); ctx.globalAlpha = 1
  ctx.beginPath(); ctx.ellipse(x - r * 0.3, y - r * 0.38, r * 0.34, r * 0.2, 0, 0, Math.PI * 2)
  ctx.fillStyle = `rgba(255,255,255,${finish === 'metallic' ? 0.55 : 0.85})`; ctx.fill()
  if (finish === 'clear') { ctx.beginPath(); ctx.arc(x + r * 0.25, y + r * 0.3, r * 0.28, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fill() }
  ctx.restore()
}

// A photo of one of your eyes, cut tight around the eye. A screenshot or photo usually has background around the
// eye (often white); cutting the middle square out as it is would leave that as a ring. So: find the background
// color from the picture's edges, find everything that isn't it (the eye), and crop a square just inside the
// eye's edge. Returns a small JPEG data URL.
export async function eyePhoto(file, out = 240) {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image()
      i.onload = () => resolve(i)
      i.onerror = () => reject(new Error("That file isn't a picture I can open."))
      i.src = url
    })
    const k = Math.min(1, 600 / Math.max(img.width, img.height))
    const w = Math.max(1, Math.round(img.width * k)), h = Math.max(1, Math.round(img.height * k))
    const c = document.createElement('canvas')
    c.width = w; c.height = h
    const ctx = c.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(img, 0, 0, w, h)
    const d = ctx.getImageData(0, 0, w, h).data
    // the background: the most common color along the edges
    const edge = []
    for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x)
    for (let y = 0; y < h; y++) edge.push(y * w, y * w + w - 1)
    const pick = (ch) => { const v = edge.map((i) => d[i * 4 + ch]).sort((a, b) => a - b); return v[v.length >> 1] }
    const bg = [pick(0), pick(1), pick(2)]
    // the eye: rows and columns with a fair share of pixels that aren't background
    const rows = new Uint32Array(h), cols = new Uint32Array(w)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      if (Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) > 60) { rows[y]++; cols[x]++ }
    }
    const span = (counts, len, other) => {
      const min = Math.max(2, other * 0.04)
      let a = 0, b = len - 1
      while (a < len && counts[a] < min) a++
      while (b > a && counts[b] < min) b--
      return [a, b]
    }
    const [x0, x1] = span(cols, w, h), [y0, y1] = span(rows, h, w)
    let cx = w / 2, cy = h / 2, side = Math.min(w, h)
    if (x1 > x0 + 8 && y1 > y0 + 8) {
      cx = (x0 + x1 + 1) / 2; cy = (y0 + y1 + 1) / 2
      side = Math.min(x1 - x0 + 1, y1 - y0 + 1) * 0.94 // just inside the eye's edge
    }
    const o = document.createElement('canvas')
    o.width = o.height = out
    o.getContext('2d').drawImage(c, cx - side / 2, cy - side / 2, side, side, 0, 0, out, out)
    return o.toDataURL('image/jpeg', 0.9)
  } finally {
    URL.revokeObjectURL(url)
  }
}

// Where the eyes are, from the painted Eyes part: one circle per separate patch
export function eyeSpots(mask, w, h, label) {
  const seen = new Uint8Array(w * h)
  const spots = []
  for (let s = 0; s < mask.length; s++) {
    if (mask[s] !== label || seen[s]) continue
    const stack = [s]
    seen[s] = 1
    let n = 0, sx = 0, sy = 0
    while (stack.length) {
      const i = stack.pop()
      const x = i % w
      n++; sx += x; sy += (i - x) / w
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (j >= 0 && j < mask.length && mask[j] === label && !seen[j]) { seen[j] = 1; stack.push(j) }
      }
    }
    if (n >= 12) spots.push({ x: sx / n, y: sy / n, r: Math.sqrt(n / Math.PI) })
  }
  return spots
}

// Put the chosen eye over every eye in the picture
export function drawEyes(ctx, mask, w, h, label, eye) {
  if (!eye || !label) return
  for (const s of eyeSpots(mask, w, h, label)) drawBead(ctx, eye, s.x, s.y, s.r * 1.1) // a little bigger, to cover the old eye
}
