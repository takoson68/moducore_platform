import test from 'node:test'
import assert from 'node:assert/strict'
import { encodeArchive, decodeArchive, encodeReadableArchive, decodeReadableArchive } from '../src/app/container/services/indexedDbArchive.js'

test('備份 JSON 往返保留循環引用、日期、Blob、二進位與 Map/Set', async () => {
  const buffer = new Uint8Array([1, 2, 3, 4]).buffer
  const source = {
    date: new Date('2026-11-30T00:00:00Z'), blob: new Blob(['備份'], { type: 'text/plain' }),
    buffer, view: new Uint8Array(buffer, 1, 2), large: 12345678901234567890n,
    missing: undefined, nan: NaN, infinity: Infinity, negativeZero: -0,
    values: new Set(['分類']), map: new Map([['名稱', '資料']]), invalidDate: new Date(NaN)
  }
  source.self = source
  const restored = decodeArchive(JSON.parse(JSON.stringify(await encodeArchive(source))))
  assert.equal(restored.self, restored)
  assert.equal(restored.date.getTime(), source.date.getTime())
  assert.equal(await restored.blob.text(), '備份')
  assert.equal(restored.blob.type, 'text/plain')
  assert.equal(restored.view.buffer, restored.buffer)
  assert.deepEqual([...restored.view], [2, 3])
  assert.equal(restored.large, source.large)
  assert.equal(restored.missing, undefined)
  assert.ok(Number.isNaN(restored.nan))
  assert.ok(Number.isNaN(restored.invalidDate.getTime()))
  assert.equal(restored.infinity, Infinity)
  assert.ok(Object.is(restored.negativeZero, -0))
  assert.deepEqual(restored.map, source.map)
  assert.deepEqual(restored.values, source.values)
})

test('拒絕無效引用與未知二進位型別', () => {
  assert.throws(() => decodeArchive({ codec: 1, root: { ref: 2 }, nodes: [] }))
  assert.throws(() => decodeArchive({ codec: 1, root: { ref: 0 }, nodes: [{ type: 'View', name: 'Function' }] }))
})

test('可讀格式保持一般 JSON 結構並無損往返特殊型別與循環引用', async () => {
  const shared = { label: '共用' }
  const cycle = { label: '循環' }
  cycle.self = cycle
  const source = {
    format: 'moducore-indexeddb', version: 2, project: 'example',
    databases: [{ name: 'moducore:example:notes', version: 1, stores: [{
      name: 'records', keyPath: 'id', autoIncrement: false, indexes: [],
      records: [{ key: '1', value: { id: '1', text: '可直接閱讀', createdAt: new Date('2026-12-02T00:00:00Z'), shared } }]
    }]}], shared, cycle
  }
  const archive = await encodeReadableArchive(source)
  assert.equal(archive.format, 'moducore-indexeddb')
  assert.equal(archive.databases[0].stores[0].records[0].value.text, '可直接閱讀')
  assert.equal(archive.codec, undefined)
  const restored = decodeReadableArchive(JSON.parse(JSON.stringify(archive)))
  assert.equal(restored.cycle.self, restored.cycle)
  assert.equal(restored.shared, restored.databases[0].stores[0].records[0].value.shared)
  assert.equal(restored.databases[0].stores[0].records[0].value.createdAt.getTime(), new Date('2026-12-02T00:00:00Z').getTime())
})

// 以可回滾交易測試跨資料庫協調，瀏覽器 IndexedDB 行為另需端到端驗收。
function memoryIndexedDB() {
  const databases = new Map()
  let rejectValue = null
  function cloneStore(store) {
    return { ...store, indexes: new Map(store.indexes), records: new Map(structuredClone([...store.records])) }
  }
  const api = {
    rejectOnce(value) { rejectValue = value },
    databases: async () => [...databases].map(([name, db]) => ({ name, version: db.version })),
    cmp(left, right) { if (left === undefined || right === undefined) throw new Error('無效主鍵'); return String(left).localeCompare(String(right)) },
    open(name, version) {
      const request = {}
      setTimeout(() => {
        let db = databases.get(name)
        const upgrade = !db || (version && version > db.version)
        if (!db) {
          db = { version: version || 1, stores: new Map() }
          databases.set(name, db)
        }
        const handle = {
          get version() { return db.version },
          get objectStoreNames() { return [...db.stores.keys()].sort() },
          close() {},
          deleteObjectStore(name) { db.stores.delete(name) },
          createObjectStore(name, options = {}) {
            db.stores.set(name, { keyPath: options.keyPath ?? null, autoIncrement: options.autoIncrement || false, indexes: new Map(), records: new Map() })
            return handle.transaction([name]).objectStore(name)
          },
          transaction(names) {
            const before = new Map([...db.stores].map(([name, store]) => [name, cloneStore(store)]))
            let aborted = false
            const transaction = {
              abort() { aborted = true; db.stores = before; transaction.onabort?.() },
              objectStore(name) {
                assert.ok(names.includes(name))
                const store = db.stores.get(name)
                return {
                  keyPath: store.keyPath, autoIncrement: store.autoIncrement,
                  indexNames: [...store.indexes.keys()],
                  index: name => store.indexes.get(name),
                  createIndex(name, keyPath, options) { store.indexes.set(name, { name, keyPath, ...options }) },
                  clear() { store.records.clear() },
                  add(value, key) {
                    if (value?.text === rejectValue) { rejectValue = null; throw new Error('模擬儲存失敗') }
                    store.records.set(key ?? value[store.keyPath], structuredClone(value))
                  },
                  put(value, key) { store.records.set(key ?? value[store.keyPath], structuredClone(value)); return {} },
                  delete(key) { store.records.delete(key); return {} },
                  get(key) {
                    const result = {}
                    queueMicrotask(() => { result.result = structuredClone(store.records.get(key)); result.onsuccess?.() })
                    return result
                  },
                  openCursor() {
                    const result = {}
                    const rows = [...store.records]
                    let index = 0
                    const next = () => queueMicrotask(() => {
                      result.result = index < rows.length ? {
                        primaryKey: rows[index][0], value: structuredClone(rows[index][1]),
                        continue() { index += 1; next() }
                      } : null
                      result.onsuccess?.()
                    })
                    next()
                    return result
                  }
                }
              }
            }
            setTimeout(() => { if (!aborted) transaction.oncomplete?.() }, 0)
            return transaction
          }
        }
        request.result = handle
        request.transaction = { abort() { request.error = new Error('取消升級') } }
        if (upgrade) {
          db.version = version || db.version
          request.onupgradeneeded?.()
        }
        if (request.error) request.onerror?.()
        else request.onsuccess?.()
      }, 0)
      return request
    }
  }
  return api
}

import { createProjectIndexedDbBackup } from '../src/app/container/services/projectIndexedDbBackup.js'
import { createProjectIndexedDbDataExport } from '../src/app/container/services/projectIndexedDbDataExport.js'
import { mapEatGoMapPlaceForExport } from '../projects/eatGoMap/projectDataExport.js'

test('精簡資料匯出固定欄位、移除平台包裝並排除舊紀錄', async () => {
  const output = await createProjectIndexedDbDataExport({
    project: 'eatGoMap',
    exports: [{ module: 'map-home', category: 'places', as: 'places', requiredFields: ['id', 'google_place_id', 'category'], map: mapEatGoMapPlaceForExport, outputRoot: true }],
    read: async () => [
      { id: '10', data: { id: 10, google_place_id: 'google-10', category: 'food', custom_name: null, google_details: { name: '店家', address: '地址', phone: '02-1234', coordinates: { lat: 25.1, lng: 121.5 } } } },
      { id: 'legacy', data: { id: 'legacy', kind: 'poi', name: '舊資料' } }
    ]
  })
  assert.deepEqual(output, [{
    id: 10, google_place_id: 'google-10', category: 'food', custom_name: '店家',
    custom_address: '地址', custom_phone: '02-1234', custom_note: null, custom_rating: null,
    latitude: 25.1, longitude: 121.5, created_by: null, check_ins_count: 0,
    created_at: null, updated_at: null, is_archived: false,
    map_details: { name: '店家', address: '地址', phone: '02-1234', coordinates: { lat: 25.1, lng: 121.5 }, fetched_at: null, refresh_failures: 0, refresh_error: '' }
  }])
})

test('整包還原覆蓋兩個資料庫並移除多餘 Store；寫入失敗回復原快照', async () => {
  const original = globalThis.indexedDB
  const memory = memoryIndexedDB()
  globalThis.indexedDB = memory
  try {
    const backup = createProjectIndexedDbBackup()({ project: 'example' })
    const snapshot = text => ({
      format: 'moducore-indexeddb', version: 1, project: 'example',
      databases: ['first', 'second'].map(name => ({
        name: `moducore:example:${name}`, version: 1,
        stores: [{ name: 'records', keyPath: 'id', autoIncrement: false, indexes: [], records: [{ key: '1', value: { id: '1', text } }] }]
      }))
    })
    await backup.restore(await encodeArchive(snapshot('原始')))
    const before = decodeReadableArchive(await backup.capture())
    memory.rejectOnce('失敗')
    const invalid = snapshot('新資料')
    invalid.databases[1].stores[0].records[0].value.text = '失敗'
    await assert.rejects(backup.restore(await encodeArchive(invalid)), /已恢復原資料/)
    assert.deepEqual(decodeReadableArchive(await backup.capture()).databases, before.databases)
    await backup.restore(await encodeArchive(snapshot('還原')))
    assert.equal(decodeReadableArchive(await backup.capture()).databases[0].stores[0].records[0].value.text, '還原')
    const empty = snapshot('空白')
    empty.databases[0].stores = []
    await backup.restore(await encodeArchive(empty))
    assert.equal(decodeReadableArchive(await backup.capture()).databases[0].stores.length, 0)
    const wrongProject = { ...snapshot('錯誤'), project: 'other' }
    await assert.rejects(backup.restore(await encodeArchive(wrongProject)), /專案不符/)
  } finally { globalThis.indexedDB = original }
})
