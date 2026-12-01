import test from 'node:test'
import assert from 'node:assert/strict'
import { ProjectIndexedDbBackups, handleIndexedDbBackups } from '../src/indexeddb-backups.js'

function runtime(failChunk = false) {
  const objects = new Map()
  return { IDB_BACKUPS: {
    idFromName: name => name,
    get(name) {
      if (!objects.has(name)) {
        const entries = new Map()
        const storage = {
          get: async key => entries.get(key),
          put: async (key, value) => {
            if (failChunk && key.endsWith(':1')) throw new Error('模擬寫入失敗')
            entries.set(key, value)
          },
          list: async ({ prefix }) => new Map([...entries].filter(([key]) => key.startsWith(prefix))),
          delete: async keys => { for (const key of keys) entries.delete(key) }
        }
        objects.set(name, new ProjectIndexedDbBackups({ storage }))
      }
      return objects.get(name)
    }
  } }
}

function request(env, identity, { body, id } = {}) {
  return handleIndexedDbBackups(new Request(`http://test/api/idb-backups${id ? '?id=' + id : ''}`, {
    method: body === undefined ? 'GET' : 'POST', body,
    headers: { 'Content-Type': 'application/json' }
  }), env, identity)
}

test('整包檔案分塊寫入、完整下載、同專案共用及跨專案隔離', async () => {
  const env = runtime()
  const first = { project: 'chatCore', username: 'first' }
  const second = { project: 'chatCore', username: 'second' }
  const other = { project: 'eatGoMap', username: 'first' }
  const body = JSON.stringify({ content: '資料'.repeat(50000) })
  const response = await request(env, first, { body })
  assert.equal(response.status, 200)
  const entry = await response.json()
  assert.ok(entry.chunks > 1)
  const list = await (await request(env, second)).json()
  assert.equal(list.backups[0].uploader, 'first')
  assert.equal(await (await request(env, second, { id: entry.id })).text(), body)
  assert.deepEqual((await (await request(env, other)).json()).backups, [])
  assert.equal((await request(env, other, { id: entry.id })).status, 404)
})

test('寫入中途失敗不公開不完整備份；缺少 binding 回傳 503', async () => {
  const env = runtime(true)
  const identity = { project: 'chatCore', username: 'first' }
  assert.equal((await request(env, identity, { body: 'x'.repeat(200000) })).status, 503)
  assert.deepEqual((await (await request(env, identity)).json()).backups, [])
  assert.equal((await request({}, identity)).status, 503)
})

import chatWorker, { ChatCoreAuth } from '../src/private-chat-lab.js'

test('ChatCore 端點要求有效 Session 並由登入會員取得共用檔案', async () => {
  const env = runtime()
  const entries = new Map()
  const auth = new ChatCoreAuth({ storage: {
    get: async key => entries.get(key), put: async (key, value) => entries.set(key, value),
    delete: async key => entries.delete(key), setAlarm: async () => {}
  } })
  Object.assign(env, {
    CHATCORE_SESSION_SECRET: 'synthetic-session-secret-for-platform-idb-tests',
    CHATCORE_MEMBER_USERNAMES: 'member1,member2',
    CHATCORE_AUTH: { idFromName: name => name, get: () => auth },
    AUTH_SERVICE: { async fetch(request) {
      if (new URL(request.url).pathname === '/api/logout') return Response.json({ success: true })
      const { username } = await request.json()
      return Response.json({ success: true, token: 'a'.repeat(64), user: { id: username === 'member1' ? 1 : 2, username } })
    } }
  })
  const call = (path, token, body) => chatWorker.fetch(new Request('http://test' + path, {
    method: body === undefined ? 'GET' : 'POST', body: body === undefined ? undefined : JSON.stringify(body),
    headers: { 'X-Project': 'chatCore', 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) }
  }), env)
  assert.equal((await call('/api/idb-backups')).status, 401)
  const login = async username => (await (await call('/api/login', null, { username, password: 'synthetic' })).json()).token
  const first = await login('member1')
  const second = await login('member2')
  const body = { codec: 1, nodes: [], root: null }
  const upload = await call('/api/idb-backups', first, body)
  assert.equal(upload.status, 200)
  const { id } = await upload.json()
  assert.equal((await (await call('/api/idb-backups', second)).json()).backups[0].uploader, 'member1')
  assert.deepEqual(await (await call('/api/idb-backups?id=' + id, second)).json(), body)
})
