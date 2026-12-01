/**
 * Public runtime configuration (inlined at build time by Next.js).
 *
 * NEXT_PUBLIC_VOICE_SERVER_URL  https URL of the realtime server (server/), e.g. https://voice.example.com
 * NEXT_PUBLIC_TURNSTILE_SITE_KEY optional Cloudflare Turnstile site key (bot protection for new visitors)
 * NEXT_PUBLIC_GOOGLE_CLIENT_ID   optional Google OAuth client id ("Save with Google")
 */
const RAW_SERVER_URL =
  process.env.NEXT_PUBLIC_VOICE_SERVER_URL ||
  (process.env.NODE_ENV === 'development' ? 'http://localhost:8787' : '')

export const SERVER_URL = RAW_SERVER_URL.replace(/\/+$/, '')

export const WS_URL = SERVER_URL ? SERVER_URL.replace(/^http/, 'ws') + '/ws' : ''

export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || ''

/** Optional Google OAuth client id: enables "Save with Google" (must match GOOGLE_CLIENT_ID on the server). */
export const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || ''

/** Absolute URL for a path served by the realtime server (e.g. images `/i/<id>`). */
export function serverAsset(path: string): string {
  return path.startsWith('/') ? SERVER_URL + path : path
}
