import { hmac, newId, safeEqual } from './util'

/**
 * Anonymous identities: the server mints a random user id and hands the
 * browser `id.signature`. Only the server can produce valid signatures, so a
 * user id leaked to a stranger cannot be used to impersonate its owner.
 */
export class Tokens {
  constructor(private readonly secret: string) {}

  newUserId(): string {
    return newId(16)
  }

  sign(userId: string): string {
    return `${userId}.${this.sig(userId)}`
  }

  verify(token: unknown): string | null {
    if (typeof token !== 'string' || token.length > 200) return null
    const dot = token.indexOf('.')
    if (dot <= 0) return null
    const userId = token.slice(0, dot)
    const sig = token.slice(dot + 1)
    if (!/^[A-Za-z0-9_-]{16,64}$/.test(userId)) return null
    return safeEqual(sig, this.sig(userId)) ? userId : null
  }

  /** Stable, non-reversible id for an IP bucket (we never store raw IPs). */
  ipHash(ipKey: string): string {
    return hmac(this.secret, `ip:${ipKey}`).toString('base64url').slice(0, 22)
  }

  /** We store a keyed hash of the Google account id, never the id or email. */
  googleKey(sub: string): string {
    return hmac(this.secret, `google:${sub}`).toString('base64url')
  }

  private sig(userId: string): string {
    return hmac(this.secret, `uid:v1:${userId}`).toString('base64url')
  }
}
