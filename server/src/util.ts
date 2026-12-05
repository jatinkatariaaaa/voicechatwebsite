import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { isIP } from 'node:net'

/** URL-safe random id (default 128 bits). */
export function newId(bytes = 16): string {
  return randomBytes(bytes).toString('base64url')
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // no 0/O/1/I

export function newCode(length = 8): string {
  const buf = randomBytes(length)
  let out = ''
  for (let i = 0; i < length; i++) out += CODE_ALPHABET[buf[i] % CODE_ALPHABET.length]
  return out
}

export function hmac(secret: string, data: string, alg = 'sha256'): Buffer {
  return createHmac(alg, secret).update(data).digest()
}

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a)
  const bb = Buffer.from(b)
  return ab.length === bb.length && timingSafeEqual(ab, bb)
}

/**
 * Normalises an address into the unit we rate-limit / ban on:
 * IPv4 as-is, IPv4-mapped IPv6 -> IPv4, IPv6 -> its /64 prefix
 * (one home / phone usually owns a whole /64).
 */
export function ipKey(raw: string): string {
  let ip = raw.trim()
  if (ip.startsWith('::ffff:') && isIP(ip.slice(7)) === 4) ip = ip.slice(7)
  if (isIP(ip) === 6) {
    const parts = expandIPv6(ip)
    return parts.slice(0, 4).join(':') + '::/64'
  }
  return ip || 'unknown'
}

function expandIPv6(ip: string): string[] {
  const [head, tail = ''] = ip.split('::')
  const h = head ? head.split(':') : []
  const t = tail ? tail.split(':') : []
  const missing = ip.includes('::') ? 8 - h.length - t.length : 0
  return [...h, ...Array(Math.max(0, missing)).fill('0'), ...t].map((p) => p.toLowerCase().replace(/^0+(?=.)/, ''))
}

/** Classic token bucket. `take()` returns false when the caller is over budget. */
export class TokenBucket {
  private tokens: number
  private last: number

  constructor(
    private readonly capacity: number,
    private readonly refillPerSec: number,
    private readonly now: () => number = Date.now,
  ) {
    this.tokens = capacity
    this.last = now()
  }

  take(cost = 1): boolean {
    this.refill()
    if (this.tokens < cost) return false
    this.tokens -= cost
    return true
  }

  /** Milliseconds until `cost` tokens are available. */
  waitMs(cost = 1): number {
    this.refill()
    if (this.tokens >= cost) return 0
    return Math.ceil(((cost - this.tokens) / this.refillPerSec) * 1000)
  }

  private refill() {
    const t = this.now()
    const elapsed = (t - this.last) / 1000
    if (elapsed > 0) {
      this.tokens = Math.min(this.capacity, this.tokens + elapsed * this.refillPerSec)
      this.last = t
    }
  }
}

/** Fixed-window counter keyed by string (per-IP limits). Self-pruning. */
export class WindowCounter {
  private map = new Map<string, { count: number; resetAt: number }>()

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  hit(key: string): boolean {
    const t = this.now()
    let entry = this.map.get(key)
    if (!entry || entry.resetAt <= t) {
      entry = { count: 0, resetAt: t + this.windowMs }
      this.map.set(key, entry)
    }
    entry.count++
    return entry.count <= this.limit
  }

  prune() {
    const t = this.now()
    for (const [k, v] of this.map) if (v.resetAt <= t) this.map.delete(k)
  }
}

export function clampStr(v: unknown, max: number): string {
  return typeof v === 'string' ? v.slice(0, max) : ''
}

export function isStr(v: unknown, max = 256): v is string {
  return typeof v === 'string' && v.length > 0 && v.length <= max
}
