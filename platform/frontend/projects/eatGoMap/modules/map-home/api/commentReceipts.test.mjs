import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { effectScope, nextTick, ref } from 'vue'

test('新留言以地點計數，僅回報已顯示的對方未讀留言', async t => {
  const server = await createServer({
    root: fileURLToPath(new URL('../../../../../', import.meta.url)),
    configFile: false, server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true }
  })
  const scope = effectScope()
  t.after(async () => {
    scope.stop()
    delete globalThis.window
    delete globalThis.document
    delete globalThis.IntersectionObserver
    await server.close()
  })
  const base = '/projects/eatGoMap/modules/map-home/'
  const api = await server.ssrLoadModule(base + 'api/activityApi.js')
  const { useCommentReceipts } = await server.ssrLoadModule(base + 'components/useCommentReceipts.js')
  const requests = []
  const response = { data: [{ place_id: 9, unread_count: 102, latest_comment: { author: { id: 2 } } }], meta: { unread_place_count: 1 } }
  globalThis.window = { localStorage: { getItem: () => 'mock' } }
  globalThis.document = { hidden: false, querySelector: () => null, addEventListener() {}, removeEventListener() {} }
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.endsWith('/place-comments/unread')) return Response.json(response)
    assert.ok(url.endsWith('/places/9/comments/read'))
    assert.equal(options.method, 'POST')
    requests.push(JSON.parse(options.body).comment_ids)
    return new Response(null, { status: 204 })
  })
  assert.deepEqual(await api.listUnreadPlaces(), response)
  assert.equal(requests.length, 0)
  let report
  globalThis.IntersectionObserver = class {
    constructor(callback) { report = callback }
    observe() {}
    disconnect() {}
  }
  const rows = Array.from({ length: 104 }, (_, i) => ({
    id: i + 1, user: { id: i === 0 ? 1 : 2 }, read_at: i === 1 ? '已讀' : null
  }))
  const rect = () => ({ top: 0 })
  const elements = rows.map(row => ({ dataset: { commentId: String(row.id) }, getBoundingClientRect: rect }))
  const list = ref(null)
  let current = true
  scope.run(() => useCommentReceipts({
    list, comments: ref(rows), viewer: ref(1), place: ref(9), currentSession: () => current, onRead() {}
  }))
  list.value = { isConnected: true, getBoundingClientRect: rect, querySelectorAll: () => elements }
  await nextTick()
  const entries = elements.map(target => ({ target, isIntersecting: true, intersectionRatio: 1 }))
  document.hidden = true
  report(entries.slice(0, 103))
  assert.equal(requests.length, 0)
  document.hidden = false
  report(entries.slice(0, 103))
  assert.deepEqual(requests.map(batch => batch.length), [100, 1])
  assert.deepEqual(requests.flat(), rows.slice(2, 103).map(row => row.id))
  current = false
  report(entries)
  current = true
  list.value = null
  await nextTick()
  report(entries)
  assert.equal(requests.length, 2)
})
