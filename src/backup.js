// A backup of everything the site keeps in this browser, as one file: your yarn (counts, colors, names), saved looks,
// eyes, what you were working on, and every picture (pattern pictures, your yarn photos, saved pieces).
// Save it on one computer and load it on another (or on the live site) to bring your shelf along.
import { addToShelf, loadAllFiles, loadAllLookParts, loadPatterns, loadYarnPhotos } from './store'

const APP = 'yarn-preview'

// Painted parts (a pattern's and a saved piece's mask) are raw bytes (Uint8Array), which plain JSON can't hold:
// they're written as { $bytes: base64 } and turned back into bytes on loading
function toBase64(bytes) {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}
const fromBase64 = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
const writeBytes = (_key, value) => (value instanceof Uint8Array ? { $bytes: toBase64(value) } : value)
// Bytes from a backup: the new { $bytes } form, or the first backups' { "0": 3, "1": 0, ... } form
function readBytes(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value
  if (typeof value.$bytes === 'string') return fromBase64(value.$bytes)
  const keys = Object.keys(value)
  if (keys.length && keys.every((k) => /^\d+$/.test(k))) {
    const out = new Uint8Array(keys.length)
    for (const k of keys) out[Number(k)] = value[k]
    return out
  }
  return value
}
const withBytes = (item) => (item && typeof item === 'object' && 'mask' in item ? { ...item, mask: readBytes(item.mask) } : item)
const KEYS = ['yarns', 'looks', 'my-eyes', 'work', 'current-pattern', 'materials', 'makes', 'pattern-library', 'surprise-skip-brands', 'saved-variants', 'saved-types', 'saved-patterns']

export async function saveBackup() {
  const local = {}
  for (const key of KEYS) {
    try {
      const raw = localStorage.getItem(key)
      if (raw !== null) local[key] = JSON.parse(raw)
    } catch { /* unreadable: leave it out */ }
  }
  const [patterns, yarnPhotos, lookParts, files] = await Promise.all([
    loadPatterns().catch(() => []), loadYarnPhotos().catch(() => []), loadAllLookParts().catch(() => []), loadAllFiles().catch(() => []),
  ])
  const backup = { app: APP, version: 1, saved: new Date().toISOString(), local, pictures: { patterns, yarnPhotos, lookParts, files } }
  const blob = new Blob([JSON.stringify(backup, writeBytes)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `yarn-preview-backup-${new Date().toISOString().slice(0, 10)}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return { yarns: local.yarns?.length ?? 0, looks: local.looks?.length ?? 0, photos: yarnPhotos.length, patterns: patterns.length }
}

// Bring a backup file's contents into this browser, keeping everything already here. Only what's missing is
// added: patterns, saved color options, yarns, photos, eyes. A yarn you already have keeps your version, except
// that it picks up the backup's count if you haven't counted it here, and its real colors if here they're
// still only guessed. Loading the same file twice changes nothing.
export async function loadBackup(file) {
  let backup
  try {
    backup = JSON.parse(await file.text())
  } catch {
    throw new Error("That file isn't a Yarn Preview backup.")
  }
  if (backup?.app !== APP || typeof backup.local !== 'object') throw new Error("That file isn't a Yarn Preview backup.")
  const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch { return fallback } }
  const write = (key, value) => localStorage.setItem(key, JSON.stringify(value))
  const theirs = backup.local
  const added = { yarns: 0, looks: 0, patterns: 0, photos: 0, makes: 0, library: 0 }

  // yarn: add new ones; fill in counts and real colors on ones you have
  if (Array.isArray(theirs.yarns)) {
    const mine = read('yarns', null)
    if (!mine) write('yarns', theirs.yarns)
    else {
      const same = (a, b) => a.id === b.id || (a.name?.trim().toLowerCase() === b.name?.trim().toLowerCase() && (a.brand ?? '') === (b.brand ?? ''))
      const merged = mine.map((yn) => {
        const other = theirs.yarns.find((t) => same(yn, t))
        if (!other) return yn
        let next = yn
        if (yn.qty == null && other.qty != null) next = { ...next, qty: other.qty }
        if (yn.guessed && !other.guessed) next = { ...next, colors: other.colors, style: other.style, guessed: false }
        return next
      })
      for (const t of theirs.yarns) if (!mine.some((yn) => same(yn, t))) { merged.push(t); added.yarns++ }
      write('yarns', merged)
    }
  }
  // saved looks and eyes: add the ones that aren't here
  for (const [key, count] of [['looks', 'looks'], ['my-eyes', null], ['materials', null], ['makes', 'makes'], ['pattern-library', 'library']]) {
    if (!Array.isArray(theirs[key])) continue
    const mine = read(key, [])
    const extra = theirs[key].filter((t) => !mine.some((m) => m.id === t.id))
    if (count) added[count] += extra.length
    write(key, [...mine, ...extra])
  }
  // brands left out of Surprise me: both lists together
  if (Array.isArray(theirs['surprise-skip-brands'])) {
    const mine = read('surprise-skip-brands', [])
    write('surprise-skip-brands', [...mine, ...theirs['surprise-skip-brands'].filter((b) => !mine.some((m) => m.toLowerCase() === String(b).toLowerCase()))])
  }
  // yarn picked per picture: only for pictures that don't have choices here yet
  // Saved pictures marked as variants: only for pictures that aren't marked here
  if (theirs['saved-variants'] && typeof theirs['saved-variants'] === 'object') write('saved-variants', { ...theirs['saved-variants'], ...read('saved-variants', {}) })
  if (theirs['saved-patterns'] && typeof theirs['saved-patterns'] === 'object') write('saved-patterns', { ...theirs['saved-patterns'], ...read('saved-patterns', {}) })
  if (theirs['saved-types'] && typeof theirs['saved-types'] === 'object') write('saved-types', { ...theirs['saved-types'], ...read('saved-types', {}) })
  if (theirs.work && typeof theirs.work === 'object') write('work', { ...theirs.work, ...read('work', {}) })

  const pics = backup.pictures ?? {}
  const list = (shelf) => (Array.isArray(pics[shelf]) ? pics[shelf] : []).map(withBytes)
  added.patterns = await addToShelf('patterns', list('patterns'))
  added.photos = await addToShelf('yarnPhotos', list('yarnPhotos'))
  await addToShelf('lookParts', list('lookParts'))
  await addToShelf('files', list('files')) // PDFs and photos of your makes and materials
  return { ...added, saved: backup.saved }
}
