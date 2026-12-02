import { decodeArchive, decodeReadableArchive, encodeReadableArchive } from './indexedDbArchive.js'

function decodeBackup(archive) {
  return archive?.codec === 1 ? decodeArchive(archive) : decodeReadableArchive(archive)
}

function requestResult(request) {
  return new Promise((resolve, reject) => {
    let settled = false
    request.onsuccess = () => {
      if (settled) { request.result?.close?.(); return }
      settled = true
      resolve(request.result)
    }
    request.onerror = () => { settled = true; reject(request.error || new Error('IndexedDB 操作失敗。')) }
    request.onblocked = () => { settled = true; reject(new Error('請關閉此網址的其他分頁，再重試還原。')) }
  })
}

function transactionDone(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = resolve
    transaction.onabort = () => reject(transaction.error || new Error('IndexedDB 交易取消。'))
    transaction.onerror = () => reject(transaction.error || new Error('IndexedDB 交易失敗。'))
  })
}

export function createProjectIndexedDbBackup() {
  const queues = new Map()
  return ({ project, aliases = [] }) => {
    if (!/^[a-zA-Z0-9_-]+$/.test(project)) throw new Error('缺少有效的專案識別。')
    const journalName = `moducore-backup-journal:${project}`
    const owned = name => name.startsWith(`moducore:${project}:`) || aliases.includes(name)
    const lockName = `moducore-idb:${project}`

    async function names() {
      if (typeof indexedDB.databases !== 'function') throw new Error('此瀏覽器不支援列出 IndexedDB 資料庫。')
      return (await indexedDB.databases()).map(item => item.name).filter(name => typeof name === 'string' && owned(name)).sort()
    }

    async function readDatabase(name) {
      const request = indexedDB.open(name)
      request.onupgradeneeded = () => request.transaction.abort()
      const db = await requestResult(request)
      db.onversionchange = () => db.close()
      try {
        const stores = [...db.objectStoreNames]
        const snapshot = { name, version: db.version, stores: [] }
        if (!stores.length) return snapshot
        const transaction = db.transaction(stores, 'readonly')
        const done = transactionDone(transaction)
        for (const name of stores) {
          const store = transaction.objectStore(name)
          const entry = {
            name, keyPath: store.keyPath, autoIncrement: store.autoIncrement,
            indexes: [...store.indexNames].map(name => {
              const index = store.index(name)
              return { name, keyPath: index.keyPath, unique: index.unique, multiEntry: index.multiEntry }
            }), records: []
          }
          snapshot.stores.push(entry)
          const cursor = store.openCursor()
          cursor.onsuccess = () => {
            if (!cursor.result) return
            entry.records.push({ key: cursor.result.primaryKey, value: cursor.result.value })
            cursor.result.continue()
          }
        }
        await done
        return snapshot
      } finally { db.close() }
    }

    async function journal(action) {
      const request = indexedDB.open(journalName, 1)
      request.onupgradeneeded = () => request.result.createObjectStore('recovery')
      const db = await requestResult(request)
      try {
        const transaction = db.transaction('recovery', 'readwrite')
        const done = transactionDone(transaction)
        const result = action(transaction.objectStore('recovery'))
        await done
        return result?.result
      } finally { db.close() }
    }

    async function replaceDatabase(snapshot) {
      const current = (await indexedDB.databases()).find(item => item.name === snapshot.name)
      if (current) {
        const existing = await readDatabase(snapshot.name)
        const schema = db => JSON.stringify(db.stores.map(({ records, ...store }) => store))
        if (schema(existing) === schema(snapshot)) {
          const db = await requestResult(indexedDB.open(snapshot.name))
          try {
            if (!snapshot.stores.length) return
            const transaction = db.transaction(snapshot.stores.map(store => store.name), 'readwrite')
            const done = transactionDone(transaction)
            try {
              for (const source of snapshot.stores) {
                const store = transaction.objectStore(source.name)
                store.clear()
                for (const record of source.records) {
                  if (source.keyPath === null) store.add(record.value, record.key)
                  else store.add(record.value)
                }
              }
            } catch (error) { transaction.abort(); await done.catch(() => {}); throw error }
            await done
            return
          } finally { db.close() }
        }
      }
      const version = current ? Math.max(current.version + 1, snapshot.version) : snapshot.version
      let cancelled = false
      const request = indexedDB.open(snapshot.name, version)
      request.onupgradeneeded = () => {
        if (cancelled) { request.transaction.abort(); return }
        try {
          const db = request.result
          for (const name of [...db.objectStoreNames]) db.deleteObjectStore(name)
          for (const source of snapshot.stores) {
            const store = db.createObjectStore(source.name, { keyPath: source.keyPath, autoIncrement: source.autoIncrement })
            for (const index of source.indexes) store.createIndex(index.name, index.keyPath, { unique: index.unique, multiEntry: index.multiEntry })
            for (const record of source.records) {
              if (source.keyPath === null) store.add(record.value, record.key)
              else store.add(record.value)
            }
          }
        } catch { request.transaction.abort() }
      }
      await new Promise((resolve, reject) => {
        request.onsuccess = () => { request.result.close(); resolve() }
        request.onerror = () => reject(request.error || new Error('還原資料庫失敗。'))
        request.onblocked = () => {
          cancelled = true
          reject(new Error('請關閉此網址的其他分頁，再重試還原。'))
        }
      })
    }

    async function recover() {
      if (!(await indexedDB.databases()).some(item => item.name === journalName)) return
      const pending = await journal(store => store.get('pending'))
      if (!pending) return
      for (const snapshot of pending.before) await replaceDatabase(snapshot)
      for (const name of pending.created) await replaceDatabase({ name, version: 1, stores: [] })
      await journal(store => store.delete('pending'))
    }

    function validate(snapshot) {
      const validKeyPath = keyPath => typeof keyPath === 'string' ||
        (Array.isArray(keyPath) && keyPath.length > 0 && keyPath.every(key => typeof key === 'string'))
      if (snapshot?.format !== 'moducore-indexeddb' || ![1, 2].includes(snapshot.version) || snapshot.project !== project || !Array.isArray(snapshot.databases)) throw new Error('備份版本或專案不符。')
      const seen = new Set()
      for (const db of snapshot.databases) {
        if (typeof db.name !== 'string' || !owned(db.name) || seen.has(db.name) || !Number.isSafeInteger(db.version) || db.version < 1 || !Array.isArray(db.stores)) throw new Error('備份資料庫結構無效。')
        seen.add(db.name)
        const storeNames = new Set()
        for (const store of db.stores) {
          if (typeof store.name !== 'string' || storeNames.has(store.name) || !Array.isArray(store.indexes) || !Array.isArray(store.records) || typeof store.autoIncrement !== 'boolean') throw new Error('備份 Object Store 結構無效。')
          if (store.keyPath !== null && !validKeyPath(store.keyPath)) throw new Error('備份主鍵設定無效。')
          if (store.autoIncrement && (Array.isArray(store.keyPath) || store.keyPath === '')) throw new Error('備份自動編號設定無效。')
          const indexNames = new Set()
          for (const index of store.indexes) {
            if (typeof index.name !== 'string' || indexNames.has(index.name) || !validKeyPath(index.keyPath) ||
                typeof index.unique !== 'boolean' || typeof index.multiEntry !== 'boolean' ||
                (index.multiEntry && Array.isArray(index.keyPath))) throw new Error('備份索引設定無效。')
            indexNames.add(index.name)
          }
          storeNames.add(store.name)
          for (const record of store.records) indexedDB.cmp(record.key, record.key)
        }
      }
      return snapshot
    }

    async function exclusive(action) {
      if (navigator.locks) return navigator.locks.request(lockName, { mode: 'exclusive' }, action)
      const previous = queues.get(project) || Promise.resolve()
      const current = previous.catch(() => {}).then(action)
      queues.set(project, current)
      try { return await current } finally { if (queues.get(project) === current) queues.delete(project) }
    }

    return {
      capture: () => exclusive(async () => {
        await recover()
        const databases = []
        for (const name of await names()) databases.push(await readDatabase(name))
        return encodeReadableArchive({ format: 'moducore-indexeddb', version: 2, project, exportedAt: new Date().toISOString(), databases })
      }),
      restore: archive => exclusive(async () => {
        const snapshot = validate(decodeBackup(archive))
        await recover()
        const before = []
        const existing = await names()
        for (const name of existing) before.push(await readDatabase(name))
        const created = snapshot.databases.map(db => db.name).filter(name => !existing.includes(name))
        await journal(store => store.put({ before, created }, 'pending'))
        try {
          for (const db of snapshot.databases) await replaceDatabase(db)
          const restored = new Set(snapshot.databases.map(db => db.name))
          for (const name of existing) if (!restored.has(name)) await replaceDatabase({ name, version: 1, stores: [] })
          await journal(store => store.delete('pending'))
        } catch (error) {
          try { await recover() } catch { throw new Error('還原中斷，恢復資料已保留。請關閉其他分頁後重新開啟備份功能重試。') }
          throw new Error(`還原失敗，已恢復原資料：${error.message}`)
        }
      }),
      validate: archive => validate(decodeBackup(archive)),
      recover: () => exclusive(recover)
    }
  }
}
