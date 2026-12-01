// A backup of everything the site keeps in this browser, as one file: your yarn (counts, colors, names), saved looks,
// eyes, what you were working on, and every picture (pattern pictures, your yarn photos, saved pieces).
// Save it on one computer and load it on another (or on the live site) to bring your shelf along.
import { loadAllLookParts, loadPatterns, loadYarnPhotos, replaceShelf } from './store'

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
const KEYS = ['yarns', 'looks', 'my-eyes', 'work', 'current-pattern']

export async function saveBackup() {
  const local = {}
  for (const key of KEYS) {
    try {
      const raw = localStorage.getItem(key)
      if (raw !== null) local[key] = JSON.parse(raw)
    } catch { /* unreadable: leave it out */ }
  }
  const [patterns, yarnPhotos, lookParts] = await Promise.all([
    loadPatterns().catch(() => []), loadYarnPhotos().catch(() => []), loadAllLookParts().catch(() => []),
  ])
  const backup = { app: APP, version: 1, saved: new Date().toISOString(), local, pictures: { patterns, yarnPhotos, lookParts } }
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

// Replace everything in this browser with a backup file's contents
export async function loadBackup(file) {
  let backup
  try {
    backup = JSON.parse(await file.text())
  } catch {
    throw new Error("That file isn't a Yarn Preview backup.")
  }
  if (backup?.app !== APP || typeof backup.local !== 'object') throw new Error("That file isn't a Yarn Preview backup.")
  for (const key of KEYS) {
    if (key in backup.local) localStorage.setItem(key, JSON.stringify(backup.local[key]))
    else localStorage.removeItem(key)
  }
  const pics = backup.pictures ?? {}
  for (const shelf of ['patterns', 'yarnPhotos', 'lookParts']) {
    await replaceShelf(shelf, (Array.isArray(pics[shelf]) ? pics[shelf] : []).map(withBytes))
  }
  return { yarns: backup.local.yarns?.length ?? 0, saved: backup.saved, patterns: pics.patterns?.length ?? 0, photos: pics.yarnPhotos?.length ?? 0 }
}
