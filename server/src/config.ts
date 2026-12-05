import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import path from 'node:path'

export interface Config {
  port: number
  host: string
  dataDir: string
  /** Secret used to sign identity tokens and hash IPs. */
  secret: string
  /** Browser origins allowed to connect. `*` allows any (dev only). */
  allowedOrigins: string[]
  /** Read the client IP from a proxy header (set when behind Caddy / nginx / Cloudflare). */
  trustProxy: boolean
  /**
   * Which header carries the real client IP when trustProxy is on:
   * `x-forwarded-for` (Caddy/nginx, last hop is used) or `cf-connecting-ip`
   * (only when ALL traffic comes through Cloudflare).
   */
  clientIpHeader: string
  /** Trusted request header carrying the visitor country, e.g. `cf-ipcountry`. */
  countryHeader: string
  adminToken: string
  maxConnections: number
  /**
   * Per-network limits. Keep these generous: on Indian mobile networks
   * thousands of real users can share one public IPv4 (carrier NAT / NAT64).
   */
  maxConnectionsPerIp: number
  /** New anonymous identities allowed per IP per 10 minutes. */
  newIdentitiesPerIp: number
  /** After an auto-ban, block NEW identities from the same network this long (0 = off). */
  ipBanMinutes: number

  stunUrls: string[]
  turnUrls: string[]
  turnSecret: string
  turnUsername: string
  turnCredential: string
  turnTtlSec: number
  cfTurnKeyId: string
  cfTurnApiToken: string

  /** How long a dropped user can come back into their chat. */
  graceMs: number
  /** Grace when the page told us it is closing (refresh or close). */
  byeGraceMs: number
  /** Grace for idle users before friends see them go offline. */
  idleGraceMs: number
  /** Users with interests wait this long for a shared-interest match before anyone is allowed. */
  interestWaitMs: number
  /** Do not re-match the same two people within this window... */
  rematchCooldownMs: number
  /** ...unless both have already been waiting this long (tiny pools). */
  rematchRelaxMs: number
  ringTimeoutMs: number

  autobanReports: number
  autobanUnderageReports: number
  autobanWindowMs: number

  messageRetentionDays: number
  friendInactiveDays: number
  imageTtlMs: number
  imageDiskMaxBytes: number

  /** OAuth client id(s) for optional "Sign in with Google". */
  googleClientIds: string[]
  openaiApiKey: string
  turnstileSecret: string
  logLevel: 'debug' | 'info' | 'warn' | 'error'
}

type Env = Record<string, string | undefined>

function str(env: Env, key: string, def = ''): string {
  const v = env[key]
  return v === undefined || v.trim() === '' ? def : v.trim()
}

function int(env: Env, key: string, def: number): number {
  const v = env[key]
  if (v === undefined || v.trim() === '') return def
  const n = Number(v)
  if (!Number.isFinite(n)) throw new Error(`Config ${key} must be a number, got "${v}"`)
  return Math.floor(n)
}

function bool(env: Env, key: string, def: boolean): boolean {
  const v = env[key]
  if (v === undefined || v.trim() === '') return def
  return ['1', 'true', 'yes', 'on'].includes(v.trim().toLowerCase())
}

function list(env: Env, key: string, def: string[] = []): string[] {
  const v = env[key]
  if (v === undefined || v.trim() === '') return def
  return v
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

/** Reads TOKEN_SECRET or creates/persists one inside the data dir. */
function loadSecret(env: Env, dataDir: string): string {
  const fromEnv = str(env, 'TOKEN_SECRET')
  if (fromEnv) {
    if (fromEnv.length < 32) throw new Error('TOKEN_SECRET must be at least 32 characters')
    return fromEnv
  }
  const file = path.join(dataDir, 'secret.key')
  if (existsSync(file)) return readFileSync(file, 'utf8').trim()
  const secret = randomBytes(32).toString('hex')
  writeFileSync(file, secret + '\n', { mode: 0o600 })
  return secret
}

export function loadConfig(env: Env = process.env, overrides: Partial<Config> = {}): Config {
  const dataDir = path.resolve(overrides.dataDir ?? str(env, 'DATA_DIR', './data'))
  mkdirSync(dataDir, { recursive: true })

  const level = str(env, 'LOG_LEVEL', 'info')
  const cfg: Config = {
    port: int(env, 'PORT', 8787),
    host: str(env, 'HOST', '0.0.0.0'),
    dataDir,
    secret: overrides.secret ?? loadSecret(env, dataDir),
    allowedOrigins: list(env, 'ALLOWED_ORIGINS', ['*']),
    trustProxy: bool(env, 'TRUST_PROXY', false),
    clientIpHeader: str(env, 'CLIENT_IP_HEADER', 'x-forwarded-for').toLowerCase(),
    countryHeader: str(env, 'COUNTRY_HEADER').toLowerCase(),
    adminToken: str(env, 'ADMIN_TOKEN'),
    maxConnections: int(env, 'MAX_CONNECTIONS', 5000),
    maxConnectionsPerIp: int(env, 'MAX_CONNECTIONS_PER_IP', 500),
    newIdentitiesPerIp: int(env, 'NEW_IDENTITIES_PER_IP', 300),
    ipBanMinutes: int(env, 'IP_BAN_MINUTES', 30),

    stunUrls: list(env, 'STUN_URLS', [
      'stun:stun.l.google.com:19302',
      'stun:stun.cloudflare.com:3478',
    ]),
    turnUrls: list(env, 'TURN_URLS'),
    turnSecret: str(env, 'TURN_SECRET'),
    turnUsername: str(env, 'TURN_USERNAME'),
    turnCredential: str(env, 'TURN_CREDENTIAL'),
    turnTtlSec: int(env, 'TURN_TTL_SEC', 24 * 3600),
    cfTurnKeyId: str(env, 'CF_TURN_KEY_ID'),
    cfTurnApiToken: str(env, 'CF_TURN_API_TOKEN'),

    graceMs: int(env, 'RECONNECT_GRACE_MS', 20_000),
    byeGraceMs: int(env, 'BYE_GRACE_MS', 8_000),
    idleGraceMs: int(env, 'IDLE_GRACE_MS', 6_000),
    interestWaitMs: int(env, 'INTEREST_WAIT_MS', 8_000),
    rematchCooldownMs: int(env, 'REMATCH_COOLDOWN_MS', 5 * 60_000),
    rematchRelaxMs: int(env, 'REMATCH_RELAX_MS', 10_000),
    ringTimeoutMs: int(env, 'RING_TIMEOUT_MS', 30_000),

    autobanReports: int(env, 'AUTOBAN_REPORTS', 3),
    autobanUnderageReports: int(env, 'AUTOBAN_UNDERAGE_REPORTS', 2),
    autobanWindowMs: int(env, 'AUTOBAN_WINDOW_MIN', 60) * 60_000,

    messageRetentionDays: int(env, 'MESSAGE_RETENTION_DAYS', 14),
    friendInactiveDays: int(env, 'FRIEND_INACTIVE_DAYS', 90),
    imageTtlMs: int(env, 'IMAGE_TTL_MIN', 120) * 60_000,
    imageDiskMaxBytes: int(env, 'IMAGE_DISK_MAX_MB', 2048) * 1024 * 1024,

    googleClientIds: list(env, 'GOOGLE_CLIENT_ID'),
    openaiApiKey: str(env, 'OPENAI_API_KEY'),
    turnstileSecret: str(env, 'TURNSTILE_SECRET'),
    logLevel: (['debug', 'info', 'warn', 'error'].includes(level) ? level : 'info') as Config['logLevel'],
  }
  return { ...cfg, ...overrides, dataDir }
}
