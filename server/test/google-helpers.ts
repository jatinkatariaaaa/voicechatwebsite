import { generateKeyPairSync, sign } from 'node:crypto'

export const GOOGLE_CLIENT = 'test-client.apps.googleusercontent.com'
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
const jwk = publicKey.export({ format: 'jwk' }) as { kty: string; n: string; e: string }

/** fetch() stand-in that serves our test key as Google's JWKS. */
export const fakeGoogleFetch: typeof fetch = async (input) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  if (url.startsWith('https://www.googleapis.com/oauth2/v3/certs')) {
    return new Response(JSON.stringify({ keys: [{ ...jwk, kid: 'test-kid', alg: 'RS256', use: 'sig' }] }), {
      headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=3600' },
    })
  }
  throw new Error(`unexpected fetch ${url}`)
}

export function googleToken(sub: string, over: Record<string, unknown> = {}, kid = 'test-kid'): string {
  const now = Math.floor(Date.now() / 1000)
  const enc = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const head = enc({ alg: 'RS256', kid, typ: 'JWT' })
  const body = enc({ iss: 'https://accounts.google.com', aud: GOOGLE_CLIENT, sub, iat: now, exp: now + 3600, ...over })
  const sig = sign('RSA-SHA256', Buffer.from(`${head}.${body}`), privateKey).toString('base64url')
  return `${head}.${body}.${sig}`
}
