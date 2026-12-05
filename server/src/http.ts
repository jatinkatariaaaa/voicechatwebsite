import type { IncomingMessage, ServerResponse } from 'node:http'
import { LIMITS } from '../../shared/protocol'
import type { Config } from './config'
import { imageIsUnsafe } from './external'
import type { Hub } from './hub'
import { sniffImage, type ImageStore } from './images'
import { errInfo, type Logger } from './log'
import { safeEqual } from './util'

export interface HttpDeps {
  cfg: Config
  hub: Hub
  images: ImageStore
  log: Logger
  fetchImpl?: typeof fetch
}

const DM_IMAGE_TTL_DAYS = 14

export function originAllowed(cfg: Config, origin: string | undefined): boolean {
  if (cfg.allowedOrigins.includes('*')) return true
  if (!origin) return false
  return cfg.allowedOrigins.includes(origin)
}

function json(res: ServerResponse, status: number, body: unknown, extra: Record<string, string> = {}) {
  const data = JSON.stringify(body)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(data),
    'Cache-Control': 'no-store',
    ...extra,
  })
  res.end(data)
}

function readBody(req: IncomingMessage, limit: number): Promise<Buffer | null> {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers['content-length'] ?? 0)
    if (declared > limit) {
      resolve(null)
      req.resume()
      return
    }
    const chunks: Buffer[] = []
    let size = 0
    let done = false
    req.on('data', (chunk: Buffer) => {
      if (done) return
      size += chunk.length
      if (size > limit) {
        done = true
        resolve(null)
        req.resume()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (!done) {
        done = true
        resolve(Buffer.concat(chunks))
      }
    })
    req.on('error', (err) => {
      if (!done) {
        done = true
        reject(err)
      }
    })
  })
}

/**
 * Plain `node:http` routing (no framework needed for five endpoints):
 *   GET  /health          liveness probe
 *   GET  /stats           public counters for the landing page (CORS *)
 *   POST /upload          image for the current chat or a friend DM
 *   GET  /i/:id           serve an uploaded image
 *   GET  /admin/stats     \
 *   GET  /admin/reports    > require `Authorization: Bearer ADMIN_TOKEN`
 *   POST /admin/ban       /
 *   POST /admin/unban    /
 */
export function createHttpHandler({ cfg, hub, images, log, fetchImpl = fetch }: HttpDeps) {
  let statsCache: { at: number; body: unknown } | null = null

  return async function handle(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url ?? '/', 'http://localhost')
    const origin = req.headers.origin
    const cors: Record<string, string> = {}
    if (origin && originAllowed(cfg, origin)) {
      cors['Access-Control-Allow-Origin'] = origin
      cors['Vary'] = 'Origin'
    }

    try {
      if (req.method === 'OPTIONS') {
        res.writeHead(204, {
          ...cors,
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-Room, X-To',
          'Access-Control-Max-Age': '600',
        })
        return res.end()
      }

      if (url.pathname === '/health' && req.method === 'GET') {
        return json(res, 200, { ok: true, online: hub.onlineCount })
      }

      if (url.pathname === '/stats' && req.method === 'GET') {
        const now = Date.now()
        if (!statsCache || now - statsCache.at > 3000) statsCache = { at: now, body: hub.publicStats() }
        return json(res, 200, statsCache.body, {
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'public, max-age=5',
        })
      }

      if (url.pathname === '/upload' && req.method === 'POST') {
        return await upload(req, res, cors)
      }

      const img = /^\/i\/([A-Za-z0-9_-]{16,32})$/.exec(url.pathname)
      if (img && req.method === 'GET') {
        const found = images.get(img[1])
        if (!found) return json(res, 404, { error: 'not_found' }, cors)
        res.writeHead(200, {
          'Content-Type': found.img.mime,
          'Content-Length': found.data.length,
          'Cache-Control': 'private, max-age=3600',
          'X-Content-Type-Options': 'nosniff',
          'Content-Security-Policy': "default-src 'none'",
          'Cross-Origin-Resource-Policy': 'cross-origin',
          ...cors,
        })
        return res.end(found.data)
      }

      if (url.pathname.startsWith('/admin/')) return await admin(req, res, url)

      return json(res, 404, { error: 'not_found' }, cors)
    } catch (err) {
      log.error('http handler failed', { path: url.pathname, ...errInfo(err) })
      if (!res.headersSent) json(res, 500, { error: 'internal' }, cors)
      else res.destroy()
    }
  }

  async function upload(req: IncomingMessage, res: ServerResponse, cors: Record<string, string>) {
    if (!originAllowed(cfg, req.headers.origin)) return json(res, 403, { error: 'origin' }, cors)
    const auth = req.headers.authorization ?? ''
    const s = auth.startsWith('Bearer ') ? hub.sessionForToken(auth.slice(7).trim()) : null
    if (!s) return json(res, 401, { error: 'auth' }, cors)
    if (!hub.takeUploadToken(s)) return json(res, 429, { error: 'rate_limited' }, cors)

    const roomId = String(req.headers['x-room'] ?? '')
    const to = String(req.headers['x-to'] ?? '')
    const room = roomId ? hub.roomForUpload(s, roomId) : undefined
    if (roomId && !room) return json(res, 403, { error: 'not_in_room' }, cors)
    if (!roomId && !(to && hub.isFriendOf(s, to))) return json(res, 403, { error: 'not_friends' }, cors)

    const body = await readBody(req, LIMITS.imageMaxBytes)
    if (!body) return json(res, 413, { error: 'too_large' }, cors)
    const mime = sniffImage(body)
    if (!mime) return json(res, 415, { error: 'unsupported_type' }, cors)
    if (await imageIsUnsafe(cfg.openaiApiKey, body, mime, log, fetchImpl)) {
      log.info('image blocked by moderation')
      return json(res, 422, { error: 'blocked' }, cors)
    }

    const ttl = room ? cfg.imageTtlMs : DM_IMAGE_TTL_DAYS * 24 * 3600_000
    const stored = images.save(body, mime, s.id, ttl)
    const path = `/i/${stored.id}`
    if (room) {
      // The room may have ended while we were uploading / moderating.
      const still = hub.roomForUpload(s, roomId)
      if (!still) {
        images.delete(stored.id)
        return json(res, 403, { error: 'not_in_room' }, cors)
      }
      const sent = hub.deliverRoomImage(s, still, path)
      return json(res, 200, { url: path, id: sent.id, at: sent.at }, cors)
    }
    const msg = hub.deliverDmImage(s, to, path)
    return json(res, 200, { url: path, msg }, cors)
  }

  async function admin(req: IncomingMessage, res: ServerResponse, url: URL) {
    const auth = req.headers.authorization ?? ''
    const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : ''
    if (!cfg.adminToken || !token || !safeEqual(token, cfg.adminToken)) {
      return json(res, 401, { error: 'auth' })
    }
    if (url.pathname === '/admin/stats' && req.method === 'GET') return json(res, 200, hub.adminStats())
    if (url.pathname === '/admin/reports' && req.method === 'GET') {
      const limit = Math.min(500, Math.max(1, Number(url.searchParams.get('limit') ?? 100) || 100))
      return json(res, 200, { reports: hub.recentReports(limit) })
    }
    if (req.method === 'POST' && (url.pathname === '/admin/ban' || url.pathname === '/admin/unban')) {
      const raw = await readBody(req, 4096)
      let body: { userId?: unknown; hours?: unknown; reason?: unknown } = {}
      try {
        body = JSON.parse(raw?.toString() || '{}')
      } catch {
        return json(res, 400, { error: 'bad_json' })
      }
      if (typeof body.userId !== 'string' || !body.userId) return json(res, 400, { error: 'userId required' })
      if (url.pathname === '/admin/unban') {
        hub.unban(body.userId)
        return json(res, 200, { ok: true })
      }
      const hours = typeof body.hours === 'number' && body.hours > 0 ? body.hours : 24
      const reason = typeof body.reason === 'string' && body.reason ? body.reason.slice(0, 200) : 'Banned by a moderator'
      hub.ban(body.userId, hours * 3600_000, reason)
      return json(res, 200, { ok: true })
    }
    return json(res, 404, { error: 'not_found' })
  }
}
