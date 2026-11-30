// Where things are kept, all in this browser (nothing goes to a server):
//   localStorage  small things: your yarn, saved looks, which pattern is open
//   IndexedDB     the pattern pictures (too big for localStorage)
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

// Pattern pictures: { id, name, dataUrl, palette: [hex], created }
function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('yarn-preview', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('patterns', { keyPath: 'id' })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function run(mode, action) {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('patterns', mode)
    const req = action(tx.objectStore('patterns'))
    tx.oncomplete = () => resolve(req.result)
    tx.onerror = () => reject(tx.error)
  })
}

export const loadPatterns = () => run('readonly', (s) => s.getAll())
export const storePattern = (p) => run('readwrite', (s) => s.put(p))
export const forgetPattern = (id) => run('readwrite', (s) => s.delete(id))
