import type { LogEntry, LogSession, Tracker, QueuedSend, MapPack } from '../types/dataLogger'

const DB_NAME    = 'pwv_data_logger'
const DB_VERSION = 4

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = (e) => {
      const db  = (e.target as IDBOpenDBRequest).result
      const old = e.oldVersion
      if (old < 1) {
        db.createObjectStore('sessions', { keyPath: 'id' })
        const es = db.createObjectStore('entries', { keyPath: 'id', autoIncrement: true })
        es.createIndex('sessionId', 'sessionId', { unique: false })
      }
      if (old < 2) {
        const ts = db.createObjectStore('trackers', { keyPath: 'id' })
        ts.createIndex('sessionId', 'sessionId', { unique: false })
      }
      if (old < 3) {
        db.createObjectStore('sendQueue', { keyPath: 'id', autoIncrement: true })
      }
      if (old < 4) {
        db.createObjectStore('mapPacks', { keyPath: 'wksiteId' })
      }
    }
    req.onsuccess = (e) => resolve((e.target as IDBOpenDBRequest).result)
    req.onerror   = (e) => reject((e.target as IDBOpenDBRequest).error)
  })
}

export async function enqueueSend(item: Omit<QueuedSend, 'id'>): Promise<number> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const req = db.transaction('sendQueue', 'readwrite').objectStore('sendQueue').add(item)
    req.onsuccess = () => resolve(req.result as number)
    req.onerror   = () => reject(req.error)
  })
}

export async function getSendQueue(): Promise<QueuedSend[]> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const req = db.transaction('sendQueue', 'readonly').objectStore('sendQueue').getAll()
    req.onsuccess = () => resolve((req.result as QueuedSend[]).sort((a, b) => a.queuedAt - b.queuedAt))
    req.onerror   = () => reject(req.error)
  })
}

export async function updateQueuedSend(item: QueuedSend): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const req = db.transaction('sendQueue', 'readwrite').objectStore('sendQueue').put(item)
    req.onsuccess = () => resolve()
    req.onerror   = () => reject(req.error)
  })
}

export async function deleteQueuedSend(id: number): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const req = db.transaction('sendQueue', 'readwrite').objectStore('sendQueue').delete(id)
    req.onsuccess = () => resolve()
    req.onerror   = () => reject(req.error)
  })
}

export async function getOrCreateSession(dateKey: string): Promise<LogSession> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx    = db.transaction('sessions', 'readwrite')
    const store = tx.objectStore('sessions')
    const get   = store.get(dateKey)
    get.onsuccess = () => {
      if (get.result) { resolve(get.result as LogSession); return }
      const session: LogSession = { id: dateKey, startedAt: Date.now() }
      const put = store.put(session)
      put.onsuccess = () => resolve(session)
      put.onerror   = () => reject(put.error)
    }
    get.onerror = () => reject(get.error)
  })
}

export async function addEntry(entry: Omit<LogEntry, 'id'>): Promise<number> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx  = db.transaction('entries', 'readwrite')
    const req = tx.objectStore('entries').add(entry)
    req.onsuccess = () => resolve(req.result as number)
    req.onerror   = () => reject(req.error)
  })
}

export async function updateEntry(entry: LogEntry): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const req = db.transaction('entries', 'readwrite').objectStore('entries').put(entry)
    req.onsuccess = () => resolve()
    req.onerror   = () => reject(req.error)
  })
}

export async function deleteEntry(id: number): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const req = db.transaction('entries', 'readwrite').objectStore('entries').delete(id)
    req.onsuccess = () => resolve()
    req.onerror   = () => reject(req.error)
  })
}

export async function getSessionEntries(sessionId: string): Promise<LogEntry[]> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx    = db.transaction('entries', 'readonly')
    const index = tx.objectStore('entries').index('sessionId')
    const req   = index.getAll(sessionId)
    req.onsuccess = () => resolve(req.result as LogEntry[])
    req.onerror   = () => reject(req.error)
  })
}

export async function saveTracker(tracker: Tracker): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const req = db.transaction('trackers', 'readwrite').objectStore('trackers').put(tracker)
    req.onsuccess = () => resolve()
    req.onerror   = () => reject(req.error)
  })
}

export async function getSessionTrackers(sessionId: string): Promise<Tracker[]> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const index = db.transaction('trackers', 'readonly').objectStore('trackers').index('sessionId')
    const req   = index.getAll(sessionId)
    req.onsuccess = () => resolve(req.result as Tracker[])
    req.onerror   = () => reject(req.error)
  })
}

export async function resetSession(sessionId: string): Promise<LogSession> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx    = db.transaction('sessions', 'readwrite')
    const store = tx.objectStore('sessions')
    const get   = store.get(sessionId)
    get.onsuccess = () => {
      const fresh: LogSession = { id: sessionId, startedAt: Date.now() }
      const put = store.put(fresh)
      put.onsuccess = () => resolve(fresh)
      put.onerror   = () => reject(put.error)
    }
    get.onerror = () => reject(get.error)
  })
}

export async function clearSessionEntries(sessionId: string): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx    = db.transaction('entries', 'readwrite')
    const store = tx.objectStore('entries')
    const req   = store.index('sessionId').getAllKeys(sessionId)
    req.onsuccess = () => {
      const keys = req.result as IDBValidKey[]
      if (keys.length === 0) { resolve(); return }
      let remaining = keys.length
      keys.forEach(key => {
        const del = store.delete(key)
        del.onsuccess = () => { if (--remaining === 0) resolve() }
        del.onerror   = () => reject(del.error)
      })
    }
    req.onerror = () => reject(req.error)
  })
}

export async function clearSessionTrackers(sessionId: string): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx    = db.transaction('trackers', 'readwrite')
    const store = tx.objectStore('trackers')
    const req   = store.index('sessionId').getAllKeys(sessionId)
    req.onsuccess = () => {
      const keys = req.result as IDBValidKey[]
      if (keys.length === 0) { resolve(); return }
      let remaining = keys.length
      keys.forEach(key => {
        const del = store.delete(key)
        del.onsuccess = () => { if (--remaining === 0) resolve() }
        del.onerror   = () => reject(del.error)
      })
    }
    req.onerror = () => reject(req.error)
  })
}

/** Permanently delete a session and all of its entries and trackers. */
export async function deleteSession(sessionId: string): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['sessions', 'entries', 'trackers'], 'readwrite')
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.objectStore('sessions').delete(sessionId)
    for (const storeName of ['entries', 'trackers'] as const) {
      const store = tx.objectStore(storeName)
      const req = store.index('sessionId').getAllKeys(sessionId)
      req.onsuccess = () => {
        (req.result as IDBValidKey[]).forEach(key => store.delete(key))
      }
      req.onerror = () => reject(req.error)
    }
  })
}

export async function updateSessionWksite(sessionId: string, wksiteId: number | null): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx    = db.transaction('sessions', 'readwrite')
    const store = tx.objectStore('sessions')
    const get   = store.get(sessionId)
    get.onsuccess = () => {
      const session = get.result as LogSession | undefined
      if (!session) { resolve(); return }
      const updated: LogSession = { ...session }
      if (wksiteId === null) delete updated.wksiteId
      else updated.wksiteId = wksiteId
      const put = store.put(updated)
      put.onsuccess = () => resolve()
      put.onerror   = () => reject(put.error)
    }
    get.onerror = () => reject(get.error)
  })
}

export async function getAllSessions(): Promise<LogSession[]> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const req = db.transaction('sessions', 'readonly').objectStore('sessions').getAll()
    req.onsuccess = () => resolve(req.result as LogSession[])
    req.onerror   = () => reject(req.error)
  })
}

// ── Offline map packs ──────────────────────────────────────────────

export async function saveMapPack(pack: MapPack): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const req = db.transaction('mapPacks', 'readwrite').objectStore('mapPacks').put(pack)
    req.onsuccess = () => resolve()
    req.onerror   = () => reject(req.error)
  })
}

export async function getMapPack(wksiteId: number): Promise<MapPack | undefined> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const req = db.transaction('mapPacks', 'readonly').objectStore('mapPacks').get(wksiteId)
    req.onsuccess = () => resolve(req.result as MapPack | undefined)
    req.onerror   = () => reject(req.error)
  })
}

export async function getAllMapPacks(): Promise<MapPack[]> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const req = db.transaction('mapPacks', 'readonly').objectStore('mapPacks').getAll()
    req.onsuccess = () => resolve((req.result as MapPack[]).sort((a, b) => a.trailName.localeCompare(b.trailName)))
    req.onerror   = () => reject(req.error)
  })
}

export async function deleteMapPack(wksiteId: number): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const req = db.transaction('mapPacks', 'readwrite').objectStore('mapPacks').delete(wksiteId)
    req.onsuccess = () => resolve()
    req.onerror   = () => reject(req.error)
  })
}

export async function markSessionEmailed(sessionId: string): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx    = db.transaction('sessions', 'readwrite')
    const store = tx.objectStore('sessions')
    const get   = store.get(sessionId)
    get.onsuccess = () => {
      const session = get.result as LogSession | undefined
      if (!session) { resolve(); return }
      const put = store.put({ ...session, emailedAt: Date.now() })
      put.onsuccess = () => resolve()
      put.onerror   = () => reject(put.error)
    }
    get.onerror = () => reject(get.error)
  })
}
