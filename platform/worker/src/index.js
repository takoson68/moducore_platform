import { listAvatars, avatarImage, saveAvatar } from './eatgomap-avatars.js'
import { login, logout, session } from './auth.js'
import { listEmployees, createEmployee, updateEmployee, deleteEmployee } from './employees.js'
import { listEatGoMapFavorites, createEatGoMapFavorite, deleteEatGoMapFavorite } from './eatgomap-favorites.js'
import {
  listEatGoMapPlaceExtras, putEatGoMapPlaceMark, deleteEatGoMapPlaceMark,
  putEatGoMapPlaceRanking, deleteEatGoMapPlaceRanking, putEatGoMapPlaceVotes,
  createEatGoMapTheme, putEatGoMapPlaceTheme, deleteEatGoMapPlaceTheme
} from './eatgomap-place-extras.js'
import { errorResponse, HttpError, json } from './response.js'
import { getYiLyReading } from './yi-ly-corpus.js'
import { requireSession, projectForRequest } from './auth.js'
import { handleIndexedDbBackups, isLocalBackupRequest } from './indexeddb-backups.js'
import { authenticateEatGoMapPartner, loginEatGoMapMember, revokeWebSession } from './eatgomap-partner.js'
import { listWebLinks, createWebLink, updateWebLink, updateWebLinkIntent, deleteWebLink, refreshWebLinkPreview } from './eatgomap-web-links.js'
export { authenticateEatGoMapPartner } from './eatgomap-partner.js'
export { ProjectIndexedDbBackups } from './indexeddb-backups.js'

const routes = new Map([
  ['/api/idb-backups', { GET: projectBackups, POST: projectBackups }],
  ['/api/employees/list', { GET: listEmployees }],
  ['/api/employees/create', { POST: createEmployee }],
  ['/api/employees/update', { POST: updateEmployee }],
  ['/api/employees/delete', { POST: deleteEmployee }],
  ['/api/eatgomap/favorites', { GET: listEatGoMapFavorites, POST: createEatGoMapFavorite, DELETE: deleteEatGoMapFavorite }],
  ['/api/eatgomap/place-extras', { GET: listEatGoMapPlaceExtras }],
  ['/api/eatgomap/place-marks', { PUT: putEatGoMapPlaceMark, DELETE: deleteEatGoMapPlaceMark }],
  ['/api/eatgomap/place-ranking', { PUT: putEatGoMapPlaceRanking, DELETE: deleteEatGoMapPlaceRanking }],
  ['/api/eatgomap/place-votes', { PUT: putEatGoMapPlaceVotes }],
  ['/api/eatgomap/themes', { POST: createEatGoMapTheme }],
  ['/api/eatgomap/place-themes', { PUT: putEatGoMapPlaceTheme, DELETE: deleteEatGoMapPlaceTheme }],
  ['/api/eatgomap/avatars', { GET: listAvatars }],
  ['/api/eatgomap/avatars/image', { GET: avatarImage }],
  ['/api/eatgomap/avatars/me', { PUT: saveAvatar, DELETE: saveAvatar }],
  ['/api/eatgomap/member-login', { POST: loginEatGoMapMember }],
  ['/api/eatgomap/web-session', { DELETE: revokeWebSession }],
  ['/api/eatgomap/web-links', { GET: listWebLinks, POST: createWebLink, PUT: updateWebLink, DELETE: deleteWebLink }],
  ['/api/eatgomap/web-links/intent', { PUT: updateWebLinkIntent }],
  ['/api/eatgomap/web-links/preview', { POST: refreshWebLinkPreview }],
  ['/api/yijing/reading', { GET: getYiLyReading }],
  ['/api/health', { GET: healthResponse }],
  ['/api/login', { POST: login }],
  ['/api/logout', { POST: logout }],
  ['/api/session', { GET: session }],
  ['/api/restore-session', { GET: session }],
])

function applyCors(response, request) {
  response.headers.set('Access-Control-Allow-Origin', request.headers.get('Origin') || '*')
  response.headers.set('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Project')
  response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
  response.headers.set('Vary', 'Origin')
  return response
}

async function projectBackups(request, env) {
  const project = projectForRequest(request, env)
  const user = isLocalBackupRequest(request)
    ? { username: 'local-anonymous' }
    : project === 'eatGoMap'
      ? await authenticateEatGoMapPartner(request, env)
      : await requireSession(request, env)
  return handleIndexedDbBackups(request, env, { project, username: user.username })
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)

    if (url.pathname !== '/api' && !url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request)
    if (request.method === 'OPTIONS') {
      return applyCors(new Response(null, {
        status: 204,
        headers: { 'Access-Control-Max-Age': '600', 'Cache-Control': 'no-store' }
      }), request)
    }
    const traceId = crypto.randomUUID()
    try {
      if (url.pathname.startsWith('/api/eatgomap/') && env.PROJECT_ID !== 'eatGoMap') {
        throw new HttpError(404, 'NOT_FOUND', '找不到 API')
      }
      const methods = routes.get(url.pathname.replace(/\/+$/, ''))
      if (!methods) throw new HttpError(404, 'NOT_FOUND', '找不到 API')
      const handler = Object.hasOwn(methods, request.method) ? methods[request.method] : undefined
      if (typeof handler !== 'function') {
        const response = errorResponse(new HttpError(405, 'METHOD_NOT_ALLOWED', '不支援此方法'), traceId)
        response.headers.set('allow', Object.keys(methods).join(', '))
        response.headers.set('x-trace-id', traceId)
        return response
      }
      const routedResponse = await handler(request, env)
      const response = new Response(routedResponse.body, routedResponse)
      response.headers.set('x-trace-id', traceId)
      return applyCors(response, request)
    } catch (error) {
      if (!(error instanceof HttpError)) console.error({ traceId, code: 'INTERNAL_ERROR' })
      const response = errorResponse(error, traceId)
      response.headers.set('x-trace-id', traceId)
      return applyCors(response, request)
    }
  },
}

async function healthResponse(_request, env) {
  try {
    const result = await env.DB.prepare('SELECT 1 AS ok').first()
    const databaseReady = Number(result?.ok) === 1

    return json(
      {
        ok: databaseReady,
        service: env.SERVICE_NAME || 'moducore-staging',
        database: databaseReady ? 'ok' : 'error',
      },
      databaseReady ? 200 : 503
    )
  } catch {
    return json(
      {
        ok: false,
        service: env.SERVICE_NAME || 'moducore-staging',
        database: 'error',
        error: { code: 'D1_UNAVAILABLE' },
      },
      503
    )
  }
}
