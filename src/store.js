// Where things are kept, all in this browser (nothing goes to a server):
//   localStorage  small things: your yarn, eyes, fish designs, saved looks
//   IndexedDB     pictures (too big for localStorage): pattern pictures and your yarn photos
import { useEffect, useState } from 'react'

export const uid = () => Math.random().toString(36).slice(2, 10)

// Like useState, but remembered between visits
export function useStored(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      const saved = localStorage.getItem(key)
      if (saved !== null) return JSON.parse(saved)
    } catch { /* storage blocked or unreadable: fall back to the starting value */ }
    return typeof initial === 'function' ? initial() : initial
  })
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* storage full or blocked */ }
  }, [key, value])
  return [value, setValue]
}

// IndexedDB: four shelves
//   patterns     { id, name, dataUrl, palette, mode, parts, mask, created }
//   yarnPhotos   { id: the yarn's id, dataUrl }
//   lookParts    { id, name, mask, parts }: a "piece", a painted photo's parts as they were when you saved it.
//                Every set of colors you save for it (a look with this pieceId) shares them, and painting the photo
//                again later doesn't change them.
//   files        { id, name, type, dataUrl }: pattern PDFs, and photos of things you made and your materials
function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('yarn-preview', 4)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains('patterns')) db.createObjectStore('patterns', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('yarnPhotos')) db.createObjectStore('yarnPhotos', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('lookParts')) db.createObjectStore('lookParts', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('files')) db.createObjectStore('files', { keyPath: 'id' })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function run(shelf, mode, action) {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(shelf, mode)
    const req = action(tx.objectStore(shelf))
    tx.oncomplete = () => resolve(req.result)
    tx.onerror = () => reject(tx.error)
  })
}

export const loadPatterns = () => run('patterns', 'readonly', (s) => s.getAll())
export const storePattern = (p) => run('patterns', 'readwrite', (s) => s.put(p))
export const forgetPattern = (id) => run('patterns', 'readwrite', (s) => s.delete(id))

export const loadYarnPhotos = () => run('yarnPhotos', 'readonly', (s) => s.getAll())
export const storeYarnPhoto = (id, dataUrl) => run('yarnPhotos', 'readwrite', (s) => s.put({ id, dataUrl }))
export const forgetYarnPhoto = (id) => run('yarnPhotos', 'readwrite', (s) => s.delete(id))

// The piece a saved look belongs to (looks saved just before pieces existed kept their parts under their own id)
export const pieceOf = (look) => look.pieceId ?? (look.ownParts ? look.id : null)

// Files: pattern PDFs and photos of things you made and your materials, as { id, name, type, dataUrl }
export const loadFile = (id) => run('files', 'readonly', (s) => s.get(id))
export const loadAllFiles = () => run('files', 'readonly', (s) => s.getAll())
export const storeFile = (f) => run('files', 'readwrite', (s) => s.put(f))
export const forgetFile = (id) => run('files', 'readwrite', (s) => s.delete(id))
// A file picked by you → a stored file (PDFs as they are; photos shrunk) → its id
export async function keepFile(file, { photo = false } = {}) {
  const dataUrl = photo ? await shrinkPhoto(file, 900) : await new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result)
    r.onerror = () => reject(new Error("Couldn't read that file."))
    r.readAsDataURL(file)
  })
  const f = { id: uid(), name: file.name, type: photo ? 'image/jpeg' : file.type, dataUrl }
  await storeFile(f)
  return f.id
}

export const loadLookParts = (id) => run('lookParts', 'readonly', (s) => s.get(id))
export const storeLookParts = (p) => run('lookParts', 'readwrite', (s) => s.put(p))
export const forgetLookParts = (id) => run('lookParts', 'readwrite', (s) => s.delete(id))
export const loadAllLookParts = () => run('lookParts', 'readonly', (s) => s.getAll())

// Swap a whole shelf for a backup's (loading a backup)
// Add the items a shelf doesn't have yet (by id); items already there are left exactly as they are.
// Returns how many were added.
export async function addToShelf(shelf, items) {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(shelf, 'readwrite')
    const store = tx.objectStore(shelf)
    let added = 0
    const req = store.getAllKeys()
    req.onsuccess = () => {
      const have = new Set(req.result)
      for (const item of items) if (item && item.id && !have.has(item.id)) { store.put(item); have.add(item.id); added++ }
    }
    tx.oncomplete = () => resolve(added)
    tx.onerror = () => reject(tx.error)
  })
}

export async function replaceShelf(shelf, items) {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(shelf, 'readwrite')
    const store = tx.objectStore(shelf)
    store.clear()
    for (const item of items) if (item && item.id) store.put(item)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

// A picture file → a small JPEG or PNG data URL. `square` crops the middle square (for eye photos).
export function shrinkPhoto(file, max = 360, { square = false, type = 'image/jpeg' } = {}) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      let sx = 0, sy = 0, sw = img.width, sh = img.height
      if (square) { const s = Math.min(sw, sh); sx = (sw - s) / 2; sy = (sh - s) / 2; sw = sh = s }
      const scale = Math.min(1, max / Math.max(sw, sh))
      const c = document.createElement('canvas')
      c.width = Math.round(sw * scale)
      c.height = Math.round(sh * scale)
      c.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      resolve(c.toDataURL(type, 0.85))
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That file isn\'t a picture I can open.')) }
    img.src = url
  })
}

// The picture or PDF stored under a file id, as a data URL (null while loading, or with no id)
export function useFileUrl(id) {
  const [got, setGot] = useState({ id: null, url: null })
  useEffect(() => {
    if (!id) return
    let live = true
    loadFile(id).then((f) => live && setGot({ id, url: f?.dataUrl ?? null })).catch(() => {})
    return () => { live = false }
  }, [id])
  return id && got.id === id ? got.url : null
}
