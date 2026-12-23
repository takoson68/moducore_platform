import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true } })
after(() => server.close())
const base = '/projects/eatGoMap/modules/map-home/api/'
const partner = await server.ssrLoadModule(base + 'partnerApi.js')
const web = await server.ssrLoadModule(base + 'placeExtrasApi.js')

test('合作方驗證仍在等待時，瀏覽器既有身分可直接讀寫網路收集', { timeout: 3000 }, async t => {
  const original = globalThis.window
  globalThis.window = { localStorage: { getItem: () => 'sample' } }
  t.after(() => { globalThis.window = original })
  const pending = Promise.withResolvers()
  const methods = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.endsWith('/me')) {
      await pending.promise
      return Response.json({ data: { id: 1, avatar_code: 'tako' } })
    }
    assert.ok(url.startsWith('/api/eatgomap/web-links'))
    assert.equal(options.headers.authorization, 'Bearer sample')
    methods.push(options.method ?? 'GET')
    return Response.json({ items: [] })
  })
  const restoring = partner.getPartnerMe()
  try {
    await web.listWebLinks()
    await web.createWebLink({ url: 'https://example.com' })
    await web.updateWebLink(1, { tags: ['共用'] })
    await web.updateWebLinkIntent(1, 2)
    await web.refreshWebLinkPreview(1)
    await web.deleteWebLink(1)
    assert.deepEqual(methods, ['GET', 'POST', 'PUT', 'PUT', 'POST', 'DELETE'])
  } finally {
    pending.resolve()
    assert.equal((await restoring).id, 1)
  }
})

test('選擇會員只登入一次，不再發出網路收集補驗請求', async t => {
  const original = globalThis.window
  const local = new Map()
  globalThis.window = { localStorage: { setItem: (k,v) => local.set(k,v), getItem: k => local.get(k) } }
  t.after(() => { globalThis.window = original })
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push(url)
    assert.equal(options.method, 'POST')
    return Response.json({ data: { user: { id: 1, avatar_code: 'tako' }, token: 'mock' } })
  })
  assert.equal((await partner.loginPartnerUser('tako', 'test')).id, 1)
  assert.equal(partner.getPartnerToken(), 'mock')
  assert.deepEqual(calls, ['/api/eatgomap/member-login'])
})
