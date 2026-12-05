import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { WebSocketServer } from 'ws'
import { normalizeCountry } from '../../shared/validate'
import { Tokens } from './auth'
import type { Config } from './config'
import { Store } from './db'
import { createHttpHandler, originAllowed } from './http'
import { Hub } from './hub'
import { IceProvider } from './ice'
import { ImageStore } from './images'
import type { Logger } from './log'
import { ipKey } from './util'

export interface RunningServer {
  url: string
  port: number
  hub: Hub
  store: Store
  close(): Promise<void>
}

/**
 * Client IP for rate limits and bans. Only one configured header is trusted,
 * so a visitor cannot spoof their IP by sending other proxy headers.
 */
export function clientIp(req: http.IncomingMessage, trustProxy: boolean, header: string): string {
  if (trustProxy) {
    const raw = req.headers[header]
    const value = Array.isArray(raw) ? raw[raw.length - 1] : raw
    if (typeof value === 'string' && value.trim()) {
      // X-Forwarded-For: the right-most entry was added by our own proxy.
      const parts = value.split(',').map((p) => p.trim()).filter(Boolean)
      const ip = header === 'x-forwarded-for' ? parts[parts.length - 1] : parts[0]
      if (ip) return ip
    }
  }
  return req.socket.remoteAddress ?? 'unknown'
}

export async function startServer(
  cfg: Config,
  log: Logger,
  opts: { fetchImpl?: typeof fetch; dbFile?: string } = {},
): Promise<RunningServer> {
  const store = new Store(cfg.dataDir, opts.dbFile)
  const tokens = new Tokens(cfg.secret)
  const images = new ImageStore(cfg.dataDir, cfg.imageDiskMaxBytes, log)
  const ice = new IceProvider(cfg, log, opts.fetchImpl)
  await ice.start()
  const hub = new Hub({ cfg, db: store, tokens, ice, images, log, fetchImpl: opts.fetchImpl })
  hub.start()

  const handler = createHttpHandler({ cfg, hub, images, log, fetchImpl: opts.fetchImpl })
  const server = http.createServer((req, res) => void handler(req, res))
  server.keepAliveTimeout = 65_000
  server.headersTimeout = 70_000

  // perMessageDeflate off: our frames are tiny and compression costs CPU per socket.
  const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024, perMessageDeflate: false })

  server.on('upgrade', (req, socket, head) => {
    const reject = (code: number, text: string) => {
      socket.write(`HTTP/1.1 ${code} ${text}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`)
      socket.destroy()
    }
    const path = (req.url ?? '').split('?')[0]
    if (path !== '/ws') return reject(404, 'Not Found')
    if (!originAllowed(cfg, req.headers.origin)) return reject(403, 'Forbidden')
    const ip = clientIp(req, cfg.trustProxy, cfg.clientIpHeader)
    const key = ipKey(ip)
    const verdict = hub.canAccept(key)
    if (verdict === 'full') return reject(503, 'Service Unavailable')
    if (verdict === 'ip') return reject(429, 'Too Many Requests')
    let country = 'XX'
    if (cfg.countryHeader) {
      const h = req.headers[cfg.countryHeader]
      country = normalizeCountry(Array.isArray(h) ? h[0] : h)
    }
    wss.handleUpgrade(req, socket, head, (ws) => hub.onConnection(ws, { ip, ipKey: key, country }))
  })

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(cfg.port, cfg.host, () => resolve())
  })
  const port = (server.address() as AddressInfo).port
  const host = cfg.host === '0.0.0.0' || cfg.host === '::' ? '127.0.0.1' : cfg.host
  log.info('realtime server listening', { port, turn: ice.hasTurn, origins: cfg.allowedOrigins })

  let closed = false
  return {
    url: `http://${host}:${port}`,
    port,
    hub,
    store,
    async close() {
      if (closed) return
      closed = true
      hub.stop()
      ice.stop()
      for (const ws of wss.clients) ws.terminate()
      wss.close()
      await new Promise<void>((resolve) => server.close(() => resolve()))
      server.closeAllConnections?.()
      store.close()
    },
  }
}
