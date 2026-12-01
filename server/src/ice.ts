import type { IceServer } from '../../shared/protocol'
import type { Config } from './config'
import { errInfo, type Logger } from './log'
import { hmac } from './util'

/**
 * Builds the ICE server list handed to browsers.
 *
 * Without TURN, ~10-30% of calls (symmetric NAT, carrier-grade NAT on mobile
 * data, strict office Wi-Fi) can never connect. Supported TURN sources, all
 * optional and combinable:
 *  1. Self-hosted coturn with `use-auth-secret` (TURN_URLS + TURN_SECRET):
 *     per-user time-limited credentials (TURN REST API scheme).
 *  2. Cloudflare Realtime TURN (CF_TURN_KEY_ID + CF_TURN_API_TOKEN):
 *     credentials fetched from Cloudflare and refreshed in the background.
 *  3. Any static TURN provider (TURN_URLS + TURN_USERNAME + TURN_CREDENTIAL).
 */
export class IceProvider {
  private cfServers: IceServer[] = []
  private cfExpiresAt = 0
  private timer: NodeJS.Timeout | null = null

  constructor(
    private readonly cfg: Config,
    private readonly log: Logger,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  get hasTurn(): boolean {
    return (
      (this.cfg.turnUrls.length > 0 && (!!this.cfg.turnSecret || !!this.cfg.turnUsername)) ||
      (!!this.cfg.cfTurnKeyId && !!this.cfg.cfTurnApiToken)
    )
  }

  /** How often clients should receive refreshed credentials. */
  get refreshMs(): number {
    return Math.max(60_000, Math.floor((this.cfg.turnTtlSec * 1000) / 2))
  }

  async start(): Promise<void> {
    if (this.cfg.cfTurnKeyId && this.cfg.cfTurnApiToken) {
      await this.refreshCloudflare()
      this.timer = setInterval(() => void this.refreshCloudflare(), this.refreshMs)
      this.timer.unref()
    }
    if (!this.hasTurn) {
      this.log.warn('No TURN server configured: calls between users on strict NATs / mobile data may fail')
    }
  }

  stop() {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
  }

  serversFor(userId: string): IceServer[] {
    const out: IceServer[] = []
    if (this.cfg.stunUrls.length) out.push({ urls: this.cfg.stunUrls })

    if (this.cfg.turnUrls.length && this.cfg.turnSecret) {
      const expiry = Math.floor(Date.now() / 1000) + this.cfg.turnTtlSec
      const username = `${expiry}:${userId}`
      const credential = hmac(this.cfg.turnSecret, username, 'sha1').toString('base64')
      out.push({ urls: this.cfg.turnUrls, username, credential })
    } else if (this.cfg.turnUrls.length && this.cfg.turnUsername) {
      out.push({ urls: this.cfg.turnUrls, username: this.cfg.turnUsername, credential: this.cfg.turnCredential })
    }

    if (this.cfServers.length && Date.now() < this.cfExpiresAt) out.push(...this.cfServers)
    return out
  }

  private async refreshCloudflare(): Promise<void> {
    const url = `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(
      this.cfg.cfTurnKeyId,
    )}/credentials/generate-ice-servers`
    try {
      const res = await this.fetchImpl(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.cfg.cfTurnApiToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ttl: this.cfg.turnTtlSec }),
        signal: AbortSignal.timeout(10_000),
      })
      if (!res.ok) throw new Error(`Cloudflare TURN HTTP ${res.status}`)
      const data = (await res.json()) as { iceServers?: unknown }
      const servers = normalizeIceServers(data.iceServers)
        // Browsers block port 53; a URL on it only produces a timeout.
        .map((s) => ({ ...s, urls: toArray(s.urls).filter((u) => !/:53(\?|$)/.test(u)) }))
        // We already advertise our own STUN list.
        .filter((s) => toArray(s.urls).length > 0 && (s.username || toArray(s.urls).some((u) => u.startsWith('turn'))))
      if (!servers.length) throw new Error('Cloudflare TURN returned no servers')
      this.cfServers = servers
      this.cfExpiresAt = Date.now() + this.cfg.turnTtlSec * 1000 - 60_000
      this.log.info('Cloudflare TURN credentials refreshed', { servers: servers.length })
    } catch (err) {
      this.log.error('Cloudflare TURN refresh failed', errInfo(err))
      // Retry soon if we have nothing usable.
      if (Date.now() >= this.cfExpiresAt) {
        setTimeout(() => void this.refreshCloudflare(), 60_000).unref()
      }
    }
  }
}

function toArray(v: string | string[]): string[] {
  return Array.isArray(v) ? v : [v]
}

/** Accepts both `[{...}]` and a single `{...}` (older Cloudflare responses). */
export function normalizeIceServers(raw: unknown): IceServer[] {
  const list = Array.isArray(raw) ? raw : raw && typeof raw === 'object' ? [raw] : []
  const out: IceServer[] = []
  for (const item of list) {
    if (!item || typeof item !== 'object') continue
    const s = item as Record<string, unknown>
    const urls = Array.isArray(s.urls) ? s.urls.filter((u): u is string => typeof u === 'string') : typeof s.urls === 'string' ? [s.urls] : []
    if (!urls.length) continue
    out.push({
      urls,
      ...(typeof s.username === 'string' ? { username: s.username } : {}),
      ...(typeof s.credential === 'string' ? { credential: s.credential } : {}),
    })
  }
  return out
}
