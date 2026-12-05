import type { Logger } from './log'
import { errInfo } from './log'

/**
 * Optional third-party checks. Both are free services and both are skipped
 * when their key is not configured. They fail OPEN on network errors so an
 * outage at the provider never blocks real users from chatting.
 */

/** Cloudflare Turnstile (free bot protection), checked when a NEW identity is created. */
export async function verifyTurnstile(
  secret: string,
  token: string | undefined,
  ip: string,
  log: Logger,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  if (!secret) return true
  if (!token || token.length > 4096) return false
  try {
    const body = new URLSearchParams({ secret, response: token })
    if (ip && ip !== 'unknown') body.set('remoteip', ip)
    const res = await fetchImpl('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body,
      signal: AbortSignal.timeout(5000),
    })
    const data = (await res.json()) as { success?: boolean }
    return data.success === true
  } catch (err) {
    log.warn('Turnstile verification unavailable, allowing', errInfo(err))
    return true
  }
}

/**
 * OpenAI moderation (the moderation endpoint is free to use with an API key).
 * Returns true when the image must be blocked.
 */
export async function imageIsUnsafe(
  apiKey: string,
  data: Buffer,
  mime: string,
  log: Logger,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  if (!apiKey) return false
  try {
    const res = await fetchImpl('https://api.openai.com/v1/moderations', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'omni-moderation-latest',
        input: [{ type: 'image_url', image_url: { url: `data:${mime};base64,${data.toString('base64')}` } }],
      }),
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) throw new Error(`moderation HTTP ${res.status}`)
    const json = (await res.json()) as {
      results?: { flagged?: boolean; categories?: Record<string, boolean> }[]
    }
    const r = json.results?.[0]
    if (!r) return false
    const c = r.categories ?? {}
    // Hard block on sexual content involving minors and on graphic/sexual
    // imagery; other categories are left to user reports.
    return Boolean(c['sexual/minors'] || c['sexual'] || c['violence/graphic'] || c['self-harm/instructions'])
  } catch (err) {
    log.warn('Image moderation unavailable, allowing', errInfo(err))
    return false
  }
}
