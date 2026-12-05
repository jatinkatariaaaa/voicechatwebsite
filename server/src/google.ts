import { createPublicKey, verify as cryptoVerify } from 'node:crypto'

/**
 * Verifies a Google Identity Services ID token ("Sign in with Google").
 * Signature (RS256) is checked against Google's published keys, then issuer,
 * audience (your OAuth client id) and expiry. No third-party library needed.
 */

const JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs'

interface Jwk {
  kid: string
  kty: string
  n: string
  e: string
}

let cache: { keys: Jwk[]; expires: number } | null = null

export function resetGoogleKeyCache() {
  cache = null
}

async function getKeys(fetchImpl: typeof fetch): Promise<Jwk[]> {
  if (cache && cache.expires > Date.now()) return cache.keys
  const res = await fetchImpl(JWKS_URL, { signal: AbortSignal.timeout(5000) })
  if (!res.ok) throw new Error(`Google keys HTTP ${res.status}`)
  const data = (await res.json()) as { keys?: Jwk[] }
  const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get('cache-control') ?? '')?.[1] ?? 3600)
  cache = { keys: data.keys ?? [], expires: Date.now() + Math.min(Math.max(maxAge, 60), 6 * 3600) * 1000 }
  return cache.keys
}

function decodePart(part: string): Record<string, unknown> {
  return JSON.parse(Buffer.from(part, 'base64url').toString('utf8'))
}

export interface GoogleIdentity {
  sub: string
}

export async function verifyGoogleIdToken(
  token: unknown,
  clientIds: string[],
  fetchImpl: typeof fetch = fetch,
  now: number = Date.now(),
): Promise<GoogleIdentity | null> {
  if (!clientIds.length || typeof token !== 'string' || token.length > 8192) return null
  const parts = token.split('.')
  if (parts.length !== 3) return null
  let header: Record<string, unknown>
  let payload: Record<string, unknown>
  try {
    header = decodePart(parts[0])
    payload = decodePart(parts[1])
  } catch {
    return null
  }
  if (header.alg !== 'RS256' || typeof header.kid !== 'string') return null

  let jwk = (await getKeys(fetchImpl)).find((k) => k.kid === header.kid)
  if (!jwk) {
    // Google rotates keys: refresh once before giving up.
    cache = null
    jwk = (await getKeys(fetchImpl)).find((k) => k.kid === header.kid)
  }
  if (!jwk) return null

  const key = createPublicKey({ key: { kty: jwk.kty, n: jwk.n, e: jwk.e }, format: 'jwk' })
  const valid = cryptoVerify('RSA-SHA256', Buffer.from(`${parts[0]}.${parts[1]}`), key, Buffer.from(parts[2], 'base64url'))
  if (!valid) return null

  if (payload.iss !== 'accounts.google.com' && payload.iss !== 'https://accounts.google.com') return null
  const aud = Array.isArray(payload.aud) ? payload.aud : [payload.aud]
  if (!aud.some((a) => typeof a === 'string' && clientIds.includes(a))) return null
  const t = Math.floor(now / 1000)
  if (typeof payload.exp !== 'number' || payload.exp < t - 60) return null
  if (typeof payload.iat === 'number' && payload.iat > t + 300) return null
  if (typeof payload.sub !== 'string' || !payload.sub) return null
  return { sub: payload.sub }
}
