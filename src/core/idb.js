const DB_NAME = 'znu-cache'
const STORE = 'kv'

let dbPromise = null

// Opens the IndexedDB database once, or resolves null when it is unavailable.
function openDb() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1)
      request.onupgradeneeded = () => request.result.createObjectStore(STORE)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    }).catch(error => {
      console.warn('[idb] Could not open the database:', error?.name || error)
      return null
    })
  }
  return dbPromise
}

// Runs one IndexedDB transaction and resolves its result, or null on any failure (logged, e.g. a full disk).
async function run(mode, action) {
  const db = await openDb()
  if (!db) return null
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode)
      const request = action(tx.objectStore(STORE))
      tx.oncomplete = () => resolve(request.result)
      tx.onerror = tx.onabort = () => reject(tx.error)
    })
  } catch (error) {
    console.warn('[idb] Operation failed:', error?.name || error)
    return null
  }
}

// Reads a value by key.
/** @type {(key: IDBValidKey) => Promise<any>} */
export const idbGet = key => run('readonly', store => store.get(key))
// Stores a value under a key.
export const idbSet = (key, value) => run('readwrite', store => store.put(value, key))
// Deletes a key.
export const idbDelete = key => run('readwrite', store => store.delete(key))
// Lists every stored key.
/** @type {() => Promise<IDBValidKey[]>} */
export const idbKeys = async () => (await run('readonly', store => store.getAllKeys())) ?? []
