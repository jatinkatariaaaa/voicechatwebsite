import WebSocket, { type RawData } from 'ws'
import {
  LIMITS,
  PROTOCOL_VERSION,
  REPORT_REASONS,
  type DirectMessage,
  type FriendInfo,
  type FriendRequestInfo,
  type Gender,
  type Me,
  type Mode,
  type PeerProfile,
  type ReportReason,
  type RingEndReason,
  type RoomEndReason,
  type RoomInfo,
  type ServerMessage,
  type SignalData,
} from '../../shared/protocol'
import {
  checkName,
  containsLink,
  normalizeCountry,
  normalizeCountryList,
  normalizeInterests,
  randomName,
} from '../../shared/validate'
import type { ContactInput } from '../../shared/contact'
import type { Tokens } from './auth'
import type { Config } from './config'
import type { Store, UserRow } from './db'
import { verifyTurnstile } from './external'
import { verifyGoogleIdToken } from './google'
import { TicTacToe } from './game'
import type { IceProvider } from './ice'
import type { ImageStore } from './images'
import { errInfo, type Logger } from './log'
import { Matchmaker, type Match, type Ticket } from './matchmaker'
import { TokenBucket, WindowCounter, clampStr, isStr, newCode, newId } from './util'

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export interface Conn {
  ws: WebSocket
  ip: string
  ipKey: string
  ipHash: string
  headerCountry: string
  session: Session | null
  lastSeen: number
  bye: boolean
  closed: boolean
  helloPending: boolean
  violations: number
  drops: number
  lastRateNotice: number
}

type Limits = ReturnType<typeof makeLimits>

interface Session {
  id: string
  conn: Conn | null
  name: string
  gender: Gender
  country: string
  ipHash: string
  createdAt: number
  linked: boolean
  state: 'idle' | 'searching' | 'room'
  ticket: Ticket | null
  roomId: string | null
  ringId: string | null
  friends: Set<string>
  blocks: Set<string>
  /** peerId -> timestamp until which we avoid re-matching */
  recent: Map<string, number>
  rl: Limits
  graceTimer: NodeJS.Timeout | null
  /** Presence currently published to friends as online. */
  online: boolean
  lastText: string
  lastTextRoom: string
  repeat: number
  /** Long messages recently sent, to catch copy-paste spam across chats. */
  sentTexts: Map<string, { rooms: Set<string>; first: number }>
}

interface Room {
  id: string
  kind: 'random' | 'friend'
  mode: Mode
  /** members[0] is role 'a' (WebRTC offerer) */
  members: [string, string]
  voice: boolean
  createdAt: number
  shared: string[]
  profiles: Record<string, PeerProfile>
  away: Set<string>
  friendReq: Set<string>
  callReq: string | null
  game: TicTacToe | null
  /** Messages for a member who is temporarily disconnected. */
  pending: Map<string, ServerMessage[]>
}

interface Ring {
  id: string
  from: string
  to: string
  timer: NodeJS.Timeout
}

type In = Record<string, unknown>
type Handler = (s: Session, m: In) => void

function makeLimits() {
  return {
    msg: new TokenBucket(80, 30),
    find: new TokenBucket(6, 1.5),
    chat: new TokenBucket(10, 1.2),
    typing: new TokenBucket(4, 1.5),
    signal: new TokenBucket(150, 50),
    social: new TokenBucket(12, 0.25),
    report: new TokenBucket(5, 0.05),
    dm: new TokenBucket(12, 1),
    game: new TokenBucket(20, 4),
    upload: new TokenBucket(6, 0.25),
    profile: new TokenBucket(6, 0.1),
  }
}

const isGender = (g: unknown): g is Gender => g === 'm' || g === 'f' || g === 'x'
const HOUR = 3600_000
const DAY = 24 * HOUR
const BAN_STEPS = [DAY, 7 * DAY, 30 * DAY]

export interface HubDeps {
  cfg: Config
  db: Store
  tokens: Tokens
  ice: IceProvider
  images: ImageStore
  log: Logger
  fetchImpl?: typeof fetch
}

/* ------------------------------------------------------------------ */
/* Hub                                                                 */
/* ------------------------------------------------------------------ */

/**
 * All realtime state lives here, in one process: connected users, the
 * matchmaking queue, chat rooms, friend calls. A single Node.js process
 * comfortably holds tens of thousands of idle WebSockets; signaling and chat
 * traffic for 1000+ concurrent users is a few hundred small messages/second.
 */
export class Hub {
  readonly conns = new Set<Conn>()
  readonly sessions = new Map<string, Session>()
  readonly rooms = new Map<string, Room>()
  private recentRooms = new Map<string, { members: [string, string]; kind: Room['kind']; endedAt: number }>()
  private rings = new Map<string, Ring>()
  private links = new Map<string, { userId: string; expires: number }>()
  private ipConns = new Map<string, number>()
  private newIdLimiter: WindowCounter
  readonly matchmaker: Matchmaker
  private timers: NodeJS.Timeout[] = []
  private lastOnline = -1
  readonly stats = { msgIn: 0, msgOut: 0, matches: 0, startedAt: Date.now() }

  private readonly cfg: Config
  private readonly db: Store
  private readonly tokens: Tokens
  private readonly ice: IceProvider
  private readonly images: ImageStore
  private readonly log: Logger
  private readonly fetchImpl: typeof fetch

  constructor(deps: HubDeps) {
    this.cfg = deps.cfg
    this.db = deps.db
    this.tokens = deps.tokens
    this.ice = deps.ice
    this.images = deps.images
    this.log = deps.log
    this.fetchImpl = deps.fetchImpl ?? fetch
    this.newIdLimiter = new WindowCounter(this.cfg.newIdentitiesPerIp, 10 * 60_000)
    this.matchmaker = new Matchmaker({
      interestWaitMs: this.cfg.interestWaitMs,
      canPair: (a, b, now) => this.canPair(a, b, now),
    })
  }

  /* ---------------- lifecycle ---------------- */

  start() {
    this.restoreLiveRooms()
    const every = (ms: number, fn: () => void) => {
      const t = setInterval(() => {
        try {
          fn()
        } catch (err) {
          this.log.error('timer failed', errInfo(err))
        }
      }, ms)
      t.unref()
      this.timers.push(t)
    }
    every(1000, () => this.matchTick())
    every(15_000, () => this.sweep())
    every(5000, () => this.broadcastOnline())
    every(this.ice.refreshMs, () => this.refreshIce())
    every(60_000, () => this.pruneMemory())
    every(HOUR, () => this.cleanupStorage())
  }

  /** Stop timers and close every socket (rooms stay persisted for restore). */
  stop() {
    for (const t of this.timers) clearInterval(t)
    this.timers = []
    for (const r of this.rings.values()) clearTimeout(r.timer)
    for (const s of this.sessions.values()) if (s.graceTimer) clearTimeout(s.graceTimer)
    for (const c of this.conns) {
      this.sendConn(c, { t: 'notice', level: 'info', msg: 'Server is restarting, reconnecting…' })
      c.ws.close(1012, 'restart')
    }
  }

  get onlineCount(): number {
    let n = 0
    for (const s of this.sessions.values()) if (s.conn) n++
    return n
  }

  publicStats() {
    let voiceRooms = 0
    let textRooms = 0
    for (const r of this.rooms.values()) {
      if (r.voice) voiceRooms++
      else textRooms++
    }
    return {
      online: this.onlineCount,
      searching: this.matchmaker.size(),
      inVoice: voiceRooms * 2,
      inText: textRooms * 2,
    }
  }

  adminStats() {
    const mem = process.memoryUsage()
    return {
      ...this.publicStats(),
      connections: this.conns.size,
      sessions: this.sessions.size,
      rooms: this.rooms.size,
      queue: { voice: this.matchmaker.size('voice'), text: this.matchmaker.size('text') },
      rings: this.rings.size,
      matches: this.stats.matches,
      msgIn: this.stats.msgIn,
      msgOut: this.stats.msgOut,
      uptimeSec: Math.round((Date.now() - this.stats.startedAt) / 1000),
      rssMb: Math.round(mem.rss / 1048576),
      heapMb: Math.round(mem.heapUsed / 1048576),
      images: this.images.usage,
      db: this.db.counts(),
      turn: this.ice.hasTurn,
    }
  }

  /* ---------------- connections ---------------- */

  canAccept(ipKeyStr: string): 'ok' | 'full' | 'ip' {
    if (this.conns.size >= this.cfg.maxConnections) return 'full'
    if ((this.ipConns.get(ipKeyStr) ?? 0) >= this.cfg.maxConnectionsPerIp) return 'ip'
    return 'ok'
  }

  onConnection(ws: WebSocket, info: { ip: string; ipKey: string; country: string }) {
    const conn: Conn = {
      ws,
      ip: info.ip,
      ipKey: info.ipKey,
      ipHash: this.tokens.ipHash(info.ipKey),
      headerCountry: info.country,
      session: null,
      lastSeen: Date.now(),
      bye: false,
      closed: false,
      helloPending: false,
      violations: 0,
      drops: 0,
      lastRateNotice: 0,
    }
    this.conns.add(conn)
    this.ipConns.set(conn.ipKey, (this.ipConns.get(conn.ipKey) ?? 0) + 1)

    // Must identify quickly, otherwise drop (protects against idle sockets).
    const helloTimer = setTimeout(() => {
      if (!conn.session && !conn.closed) conn.ws.close(4004, 'hello timeout')
    }, 15_000)
    helloTimer.unref()

    ws.on('message', (data: RawData, isBinary: boolean) => this.onMessage(conn, data, isBinary))
    ws.on('pong', () => {
      conn.lastSeen = Date.now()
    })
    ws.on('close', () => {
      clearTimeout(helloTimer)
      this.onClose(conn)
    })
    ws.on('error', (err) => this.log.debug('socket error', errInfo(err)))
  }

  private onMessage(conn: Conn, data: RawData, isBinary: boolean) {
    conn.lastSeen = Date.now()
    this.stats.msgIn++
    if (isBinary) return this.violation(conn, 'binary')
    let m: In
    try {
      m = JSON.parse(data.toString())
    } catch {
      return this.violation(conn, 'json')
    }
    if (!m || typeof m !== 'object' || typeof m.t !== 'string') return this.violation(conn, 'shape')

    if (m.t === 'ping') return void this.sendConn(conn, { t: 'pong', at: Date.now() })
    if (m.t === 'hello') {
      this.onHello(conn, m).catch((err) => {
        this.log.error('hello failed', errInfo(err))
        this.sendConn(conn, { t: 'error', code: 'internal', ref: 'hello' })
      })
      return
    }
    const s = conn.session
    if (!s) return void this.sendConn(conn, { t: 'error', code: 'auth', msg: 'Send hello first' })
    if (!s.rl.msg.take()) return this.flood(conn)
    if (m.t === 'bye') {
      conn.bye = true
      return
    }
    const handler = this.handlers[m.t]
    if (!handler) return void this.sendConn(conn, { t: 'error', code: 'bad_request', ref: m.t })
    try {
      handler(s, m)
    } catch (err) {
      this.log.error('handler failed', { type: m.t, ...errInfo(err) })
      this.send(s, { t: 'error', code: 'internal', ref: m.t })
    }
  }

  private violation(conn: Conn, kind: string) {
    conn.violations++
    this.log.debug('protocol violation', { kind })
    if (conn.violations > 20) conn.ws.close(4002, 'protocol')
  }

  private flood(conn: Conn) {
    conn.drops++
    const now = Date.now()
    if (now - conn.lastRateNotice > 2000) {
      conn.lastRateNotice = now
      this.sendConn(conn, { t: 'error', code: 'rate_limited', msg: 'Slow down' })
    }
    if (conn.drops > 300) conn.ws.close(4008, 'flood')
  }

  private onClose(conn: Conn) {
    if (conn.closed) return
    conn.closed = true
    this.conns.delete(conn)
    const n = (this.ipConns.get(conn.ipKey) ?? 1) - 1
    if (n <= 0) this.ipConns.delete(conn.ipKey)
    else this.ipConns.set(conn.ipKey, n)

    const s = conn.session
    conn.session = null
    if (!s || s.conn !== conn) return
    s.conn = null

    if (s.state === 'searching') {
      this.matchmaker.remove(s.id)
      s.state = 'idle'
      s.ticket = null
    }
    if (s.ringId) this.endRing(s.ringId, 'cancelled')

    const room = s.roomId ? this.rooms.get(s.roomId) : undefined
    let grace = this.cfg.idleGraceMs
    if (room) {
      room.away.add(s.id)
      this.toPeer(room, s.id, { t: 'peer_away', r: room.id }, false)
      grace = conn.bye ? this.cfg.byeGraceMs : this.cfg.graceMs
    }
    if (s.graceTimer) clearTimeout(s.graceTimer)
    s.graceTimer = setTimeout(() => this.expire(s), grace)
    s.graceTimer.unref()
  }

  /** Grace period over: the user is really gone. */
  private expire(s: Session) {
    s.graceTimer = null
    if (s.conn) return
    s.online = false
    const room = s.roomId ? this.rooms.get(s.roomId) : undefined
    if (room) this.endRoom(room, s.id, 'disconnect')
    if (this.sessions.get(s.id) === s) this.sessions.delete(s.id)
    try {
      this.db.touch(s.id, Date.now())
    } catch (err) {
      this.log.error('touch failed', errInfo(err))
    }
    this.publishPresence(s)
  }

  /* ---------------- hello / identity ---------------- */

  private async onHello(conn: Conn, m: In) {
    if (conn.session || conn.helloPending) {
      return void this.sendConn(conn, { t: 'error', code: 'bad_request', ref: 'hello' })
    }
    if (m.v !== PROTOCOL_VERSION) {
      this.sendConn(conn, { t: 'error', code: 'version', msg: 'Please refresh the page' })
      conn.ws.close(4000, 'version')
      return
    }
    if (m.ageOk !== true) {
      return void this.sendConn(conn, { t: 'error', code: 'age_required' })
    }
    conn.helloPending = true
    try {
      const now = Date.now()
      let userId: string | null = null
      if (isStr(m.link, 32)) {
        const code = m.link.trim().toUpperCase()
        const entry = this.links.get(code)
        if (!entry || entry.expires < now) {
          return void this.sendConn(conn, { t: 'error', code: 'link_invalid' })
        }
        this.links.delete(code)
        userId = entry.userId
      } else if (m.token !== undefined) {
        // An invalid token (e.g. secret rotated) just means a fresh identity.
        userId = this.tokens.verify(m.token)
      }

      let row = userId ? this.db.getUser(userId) : undefined
      let isNew = false
      if (!row) {
        if (!userId) {
          const ipBan = this.db.ipBannedUntil(conn.ipHash)
          if (ipBan > now) {
            this.sendConn(conn, { t: 'banned', until: ipBan, reason: 'Too many reports from your network' })
            conn.ws.close(4003, 'banned')
            return
          }
          if (!this.newIdLimiter.hit(conn.ipHash)) {
            this.sendConn(conn, { t: 'error', code: 'too_many_identities', msg: 'Too many new sessions from your network, try again later' })
            conn.ws.close(4005, 'identities')
            return
          }
          const human = await verifyTurnstile(
            this.cfg.turnstileSecret,
            typeof m.captcha === 'string' ? m.captcha : undefined,
            conn.ip,
            this.log,
            this.fetchImpl,
          )
          if (conn.closed) return
          if (!human) return void this.sendConn(conn, { t: 'error', code: 'captcha' })
          userId = this.tokens.newUserId()
        }
        const nameCheck = checkName(m.name)
        this.db.createUser({
          id: userId,
          name: nameCheck.ok ? nameCheck.name : randomName(),
          gender: isGender(m.gender) ? m.gender : 'x',
          country: this.countryFor(conn, m.country, 'XX'),
          ipHash: conn.ipHash,
          now,
        })
        row = this.db.getUser(userId)!
        isNew = true
      }

      if (row.banned_until > now) {
        this.sendConn(conn, { t: 'banned', until: row.banned_until, reason: row.ban_reason || 'Banned' })
        conn.ws.close(4003, 'banned')
        return
      }
      if (conn.closed) return
      this.attach(conn, row, this.countryFor(conn, m.country, row.country), isNew, now)
    } finally {
      conn.helloPending = false
    }
  }

  private countryFor(conn: Conn, hint: unknown, fallback: string): string {
    if (conn.headerCountry !== 'XX') return conn.headerCountry
    const c = normalizeCountry(hint)
    return c !== 'XX' ? c : fallback
  }

  private newSession(row: UserRow): Session {
    return {
      id: row.id,
      conn: null,
      name: row.name,
      gender: row.gender,
      country: row.country,
      ipHash: row.ip_hash,
      createdAt: row.created_at,
      linked: !!row.google_key,
      state: 'idle',
      ticket: null,
      roomId: null,
      ringId: null,
      friends: new Set(this.db.friendIds(row.id)),
      blocks: new Set(this.db.blockIds(row.id)),
      recent: new Map(),
      rl: makeLimits(),
      graceTimer: null,
      online: false,
      lastText: '',
      lastTextRoom: '',
      repeat: 0,
      sentTexts: new Map(),
    }
  }

  private attach(conn: Conn, row: UserRow, country: string, isNew: boolean, now: number) {
    let s = this.sessions.get(row.id)
    if (s) {
      if (s.graceTimer) {
        clearTimeout(s.graceTimer)
        s.graceTimer = null
      }
      if (s.conn && s.conn !== conn) {
        // Same identity opened elsewhere (new tab, or a reconnect that beat
        // the dead socket's timeout): the newest connection wins.
        const old = s.conn
        old.session = null
        this.sendConn(old, { t: 'replaced' })
        old.ws.close(4001, 'replaced')
      }
    } else {
      s = this.newSession(row)
      this.sessions.set(row.id, s)
    }
    s.conn = conn
    conn.session = s
    s.name = row.name
    s.gender = row.gender
    s.linked = !!row.google_key
    s.country = country
    s.ipHash = conn.ipHash
    this.db.markSeen(row.id, now, conn.ipHash, country)

    if (s.state === 'searching') {
      this.matchmaker.remove(s.id)
      s.state = 'idle'
      s.ticket = null
    }
    let room = s.roomId ? this.rooms.get(s.roomId) : undefined
    if (s.roomId && !room) {
      s.roomId = null
      s.state = 'idle'
    }
    if (room) room.profiles[s.id] = { ...room.profiles[s.id], country }

    this.send(s, {
      t: 'welcome',
      token: this.tokens.sign(row.id),
      me: this.meOf(s),
      isNew,
      ice: this.ice.serversFor(s.id),
      online: this.onlineCount,
      friends: this.friendInfos(s),
      requests: this.requestInfos(s.id),
      room: room ? this.roomInfo(room, s.id) : null,
      serverTime: now,
    })

    if (room) {
      const wasAway = room.away.delete(s.id)
      const queued = room.pending.get(s.id)
      room.pending.delete(s.id)
      if (queued) for (const msg of queued) this.send(s, msg)
      if (wasAway) this.toPeer(room, s.id, { t: 'peer_back', r: room.id }, false)
      if (room.game) this.send(s, { t: 'game', r: room.id, state: room.game.stateFor(s.id) })
    }
    if (!s.online) {
      s.online = true
      this.publishPresence(s)
    }
  }

  private meOf(s: Session): Me {
    return { id: s.id, name: s.name, gender: s.gender, country: s.country, createdAt: s.createdAt, linked: s.linked }
  }

  /* ---------------- message handlers ---------------- */

  private handlers: Record<string, Handler> = {
    profile: (s, m) => this.onProfile(s, m),
    find: (s, m) => this.onFind(s, m),
    cancel: (s) => this.onCancel(s),
    leave: (s, m) => this.onLeave(s, m),
    signal: (s, m) => this.onSignal(s, m),
    chat: (s, m) => this.onChat(s, m),
    typing: (s, m) => this.onTyping(s, m),
    call_req: (s, m) => this.onCallReq(s, m),
    call_res: (s, m) => this.onCallRes(s, m),
    call_stop: (s, m) => this.onCallStop(s, m),
    friend_req: (s, m) => this.onFriendReq(s, m),
    friend_accept: (s, m) => this.onFriendAccept(s, m),
    friend_decline: (s, m) => this.onFriendDecline(s, m),
    friend_remove: (s, m) => this.onFriendRemove(s, m),
    block: (s, m) => this.onBlock(s, m),
    unblock: (s, m) => this.onUnblock(s, m),
    blocks: (s) => this.send(s, { t: 'blocks', list: this.db.blockList(s.id) }),
    report: (s, m) => this.onReport(s, m),
    dm: (s, m) => this.onDm(s, m),
    dm_history: (s, m) => this.onDmHistory(s, m),
    dm_read: (s, m) => this.onDmRead(s, m),
    ring: (s, m) => this.onRing(s, m),
    ring_answer: (s, m) => this.onRingAnswer(s, m),
    ring_cancel: (s, m) => this.onRingCancel(s, m),
    game: (s, m) => this.onGame(s, m),
    link_create: (s) => this.onLinkCreate(s),
    google: (s, m) => {
      this.onGoogle(s, m).catch((err) => {
        this.log.error('google sign-in failed', errInfo(err))
        this.send(s, { t: 'error', code: 'auth', ref: 'google', msg: 'Google sign-in is unavailable, try again later' })
      })
    },
    google_unlink: (s) => {
      this.db.setGoogle(s.id, null)
      s.linked = false
      this.send(s, { t: 'me', me: this.meOf(s) })
    },
  }

  private bad(s: Session, ref: string, msg?: string) {
    this.send(s, { t: 'error', code: 'bad_request', ref, ...(msg ? { msg } : {}) })
  }

  private limited(s: Session, ref: string, bucket?: TokenBucket) {
    this.send(s, { t: 'error', code: 'rate_limited', ref, ...(bucket ? { retryIn: bucket.waitMs() } : {}) })
  }

  private onProfile(s: Session, m: In) {
    if (!s.rl.profile.take()) return this.limited(s, 'profile', s.rl.profile)
    let { name, gender } = s
    if (m.name !== undefined) {
      const c = checkName(m.name)
      if (!c.ok) {
        const why =
          c.error === 'length'
            ? `Name must be ${LIMITS.nameMin}-${LIMITS.nameMax} characters`
            : c.error === 'chars'
              ? 'Use letters, numbers, spaces, dot, dash or underscore'
              : 'That name is not allowed'
        return this.bad(s, 'profile', why)
      }
      name = c.name
    }
    if (m.gender !== undefined) {
      if (!isGender(m.gender)) return this.bad(s, 'profile')
      gender = m.gender
    }
    s.name = name
    s.gender = gender
    this.db.setProfile(s.id, name, gender)
    this.send(s, { t: 'me', me: this.meOf(s) })
  }

  private onFind(s: Session, m: In) {
    if (!s.rl.find.take()) return this.limited(s, 'find', s.rl.find)
    const p = (m.prefs ?? {}) as In
    const mode: Mode | null = p.mode === 'voice' ? 'voice' : p.mode === 'text' ? 'text' : null
    if (!mode) return this.bad(s, 'find')

    if (s.ringId) this.endRing(s.ringId, 'cancelled')
    if (s.state === 'room' && s.roomId) {
      const room = this.rooms.get(s.roomId)
      if (room) this.endRoom(room, s.id, 'skip')
    }
    if (s.state === 'searching') this.matchmaker.remove(s.id)

    const ticket: Ticket = {
      userId: s.id,
      mode,
      gender: s.gender,
      country: s.country,
      wantGender: p.wantGender === 'm' || p.wantGender === 'f' ? p.wantGender : 'any',
      countries: new Set(normalizeCountryList(p.countries)),
      excludeCountries: new Set(normalizeCountryList(p.excludeCountries)),
      interests: normalizeInterests(p.interests),
      since: Date.now(),
    }
    s.state = 'searching'
    s.ticket = ticket
    s.roomId = null
    this.send(s, { t: 'searching', since: ticket.since, mode })
    const match = this.matchmaker.add(ticket)
    if (match) this.startRandomRoom(match)
  }

  private onCancel(s: Session) {
    if (s.state === 'searching') {
      this.matchmaker.remove(s.id)
      s.state = 'idle'
      s.ticket = null
    }
    if (s.state !== 'room') this.send(s, { t: 'idle' })
  }

  private onLeave(s: Session, m: In) {
    const r = clampStr(m.r, 64)
    const room = this.memberRoom(s, r)
    if (!room) return void this.send(s, { t: 'room_end', r, reason: 'self' })
    this.endRoom(room, s.id, m.reason === 'end' ? 'left' : 'skip')
  }

  private onSignal(s: Session, m: In) {
    const room = this.memberRoom(s, m.r)
    if (!room || !room.voice) return // stale signals after a room ended are normal
    if (!s.rl.signal.take()) return this.limited(s, 'signal')
    const d = cleanSignal(m.d)
    if (!d) return this.bad(s, 'signal')
    const role = room.members[0] === s.id ? 'a' : 'b'
    if ((d.k === 'offer' && role !== 'a') || (d.k === 'answer' && role !== 'b')) return this.bad(s, 'signal', 'role')
    this.toPeer(room, s.id, { t: 'signal', r: room.id, d }, false)
  }

  private onChat(s: Session, m: In) {
    const cid = clampStr(m.cid, 64)
    const room = this.memberRoom(s, m.r)
    if (!room) return void this.send(s, { t: 'error', code: 'not_in_room', ref: 'chat' })
    const text = typeof m.text === 'string' ? m.text.replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim() : ''
    if (!text) return void this.send(s, { t: 'chat_rej', cid, reason: 'empty' })
    if ([...text].length > LIMITS.chatMax) return void this.send(s, { t: 'chat_rej', cid, reason: 'too_long' })
    if (!s.rl.chat.take()) return void this.send(s, { t: 'chat_rej', cid, reason: 'rate' })
    if (room.kind === 'random' && !this.areFriends(room) && containsLink(text)) {
      return void this.send(s, { t: 'chat_rej', cid, reason: 'links' })
    }
    if (this.isSpam(s, room.id, text)) return void this.send(s, { t: 'chat_rej', cid, reason: 'spam' })
    const id = newId(8)
    const at = Date.now()
    this.toPeer(room, s.id, { t: 'chat', r: room.id, id, text, at }, true)
    this.send(s, { t: 'chat_ack', cid, id, at })
  }

  /**
   * Spam heuristics that leave normal people alone ("hi" to every new
   * stranger is fine):
   *  - the same message 3+ times in a row inside one chat;
   *  - the same long message (>= 25 chars) pasted into 4+ different chats
   *    within 10 minutes (typical promo / scam bot behaviour).
   */
  private isSpam(s: Session, roomId: string, text: string): boolean {
    if (text === s.lastText && roomId === s.lastTextRoom) {
      if (++s.repeat >= 3) return true
    } else {
      s.lastText = text
      s.lastTextRoom = roomId
      s.repeat = 0
    }
    if (text.length < 25) return false
    const now = Date.now()
    const key = text.toLowerCase()
    let entry = s.sentTexts.get(key)
    if (!entry || now - entry.first > 10 * 60_000) {
      entry = { rooms: new Set(), first: now }
      s.sentTexts.set(key, entry)
      if (s.sentTexts.size > 30) s.sentTexts.delete(s.sentTexts.keys().next().value!)
    }
    entry.rooms.add(roomId)
    return entry.rooms.size >= 4
  }

  private onTyping(s: Session, m: In) {
    const room = this.memberRoom(s, m.r)
    if (!room || !s.rl.typing.take()) return
    this.toPeer(room, s.id, { t: 'typing', r: room.id }, false)
  }

  private onCallReq(s: Session, m: In) {
    const room = this.memberRoom(s, m.r)
    if (!room) return void this.send(s, { t: 'error', code: 'not_in_room', ref: 'call_req' })
    if (room.voice || room.mode !== 'text') return this.bad(s, 'call_req')
    if (!s.rl.social.take()) return this.limited(s, 'call_req', s.rl.social)
    const peer = this.peerOf(room, s.id)
    if (room.callReq === peer) return this.setVoice(room, true) // both asked: just start
    room.callReq = s.id
    this.toPeer(room, s.id, { t: 'call_req', r: room.id }, true)
  }

  private onCallRes(s: Session, m: In) {
    const room = this.memberRoom(s, m.r)
    if (!room) return
    const peer = this.peerOf(room, s.id)
    if (room.callReq !== peer) return
    room.callReq = null
    if (m.accept === true) this.setVoice(room, true)
    else this.toPeer(room, s.id, { t: 'call_res', r: room.id, accept: false }, true)
  }

  private onCallStop(s: Session, m: In) {
    const room = this.memberRoom(s, m.r)
    if (!room) return
    if (room.mode !== 'text') return this.bad(s, 'call_stop', 'Leave the room to end a voice chat')
    room.callReq = null
    if (room.voice) this.setVoice(room, false)
  }

  private setVoice(room: Room, on: boolean) {
    room.voice = on
    room.callReq = null
    this.persistRoom(room)
    for (const id of room.members) this.toMember(room, id, { t: 'voice', r: room.id, on }, true)
  }

  /* ---------------- friends ---------------- */

  private onFriendReq(s: Session, m: In) {
    const room = this.memberRoom(s, m.r)
    if (!room) return void this.send(s, { t: 'error', code: 'not_in_room', ref: 'friend_req' })
    if (!s.rl.social.take()) return this.limited(s, 'friend_req', s.rl.social)
    const peer = this.peerOf(room, s.id)
    if (s.friends.has(peer) || s.blocks.has(peer)) return
    const now = Date.now()
    const raw = clampStr(m.msg, LIMITS.friendMsgMax).trim()
    const msg = containsLink(raw) ? '' : raw

    if (room.friendReq.has(peer) || this.db.hasRequest(peer, s.id)) {
      return this.makeFriends(s.id, peer, room)
    }
    if (this.db.friendCount(s.id) >= LIMITS.friendsMax) {
      return void this.send(s, { t: 'error', code: 'friends_full', ref: 'friend_req' })
    }
    room.friendReq.add(s.id)
    const peerProf = room.profiles[peer]
    this.send(s, {
      t: 'friend_req_sent',
      req: { id: peer, name: peerProf.name, country: peerProf.country, msg, at: now, dir: 'out' },
      r: room.id,
    })
    const peerSess = this.sessions.get(peer)
    if (peerSess?.blocks.has(s.id)) return // silently swallowed
    this.db.upsertRequest(s.id, peer, msg, now)
    this.toPeer(
      room,
      s.id,
      { t: 'friend_req', req: { id: s.id, name: s.name, country: s.country, msg, at: now, dir: 'in' }, r: room.id },
      true,
    )
  }

  private onFriendAccept(s: Session, m: In) {
    const id = clampStr(m.id, 64)
    if (!id || !this.db.hasRequest(id, s.id)) return this.bad(s, 'friend_accept', 'Request not found')
    if (s.blocks.has(id)) return this.bad(s, 'friend_accept')
    const room = s.roomId ? this.rooms.get(s.roomId) : undefined
    this.makeFriends(s.id, id, room && room.members.includes(id) ? room : undefined)
  }

  private onFriendDecline(s: Session, m: In) {
    const id = clampStr(m.id, 64)
    if (!id) return this.bad(s, 'friend_decline')
    const incoming = this.db.deleteRequest(id, s.id)
    const outgoing = this.db.deleteRequest(s.id, id)
    this.send(s, { t: 'friend_req_gone', id })
    if (outgoing) {
      // Cancelling my own request: make it disappear for the receiver too.
      const other = this.sessions.get(id)
      if (other) this.send(other, { t: 'friend_req_gone', id: s.id })
    }
    void incoming
  }

  private onFriendRemove(s: Session, m: In) {
    const id = clampStr(m.id, 64)
    if (!s.friends.has(id)) return void this.send(s, { t: 'friend_removed', id })
    this.unfriend(s.id, id)
  }

  private makeFriends(a: string, b: string, room?: Room) {
    const now = Date.now()
    const sa = this.sessions.get(a)
    if (this.db.friendCount(a) >= LIMITS.friendsMax || this.db.friendCount(b) >= LIMITS.friendsMax) {
      if (sa) this.send(sa, { t: 'error', code: 'friends_full', ref: 'friend_req' })
      return
    }
    this.db.addFriendship(a, b, now)
    const sb = this.sessions.get(b)
    sa?.friends.add(b)
    sb?.friends.add(a)
    if (sa) this.send(sa, { t: 'friend_added', friend: this.friendInfo(b), ...(room ? { r: room.id } : {}) })
    if (sb) this.send(sb, { t: 'friend_added', friend: this.friendInfo(a), ...(room ? { r: room.id } : {}) })
  }

  private unfriend(a: string, b: string) {
    this.db.removeFriendship(a, b)
    for (const [me, other] of [
      [a, b],
      [b, a],
    ]) {
      const s = this.sessions.get(me)
      if (!s) continue
      s.friends.delete(other)
      this.send(s, { t: 'friend_removed', id: other })
    }
  }

  private friendInfo(friendId: string, unread = 0): FriendInfo {
    const row = this.db.getUser(friendId)
    const fs = this.sessions.get(friendId)
    return {
      id: friendId,
      name: fs?.name ?? row?.name ?? 'Unknown',
      country: fs?.country ?? row?.country ?? 'XX',
      online: !!fs?.online,
      busy: !!fs && fs.state === 'room',
      lastSeen: row?.last_seen ?? 0,
      unread,
      since: Date.now(),
    }
  }

  private friendInfos(s: Session): FriendInfo[] {
    const unread = this.db.unreadCounts(s.id)
    return this.db.friendsOf(s.id).map((r) => {
      const fs = this.sessions.get(r.id)
      return {
        id: r.id,
        name: fs?.name ?? r.name,
        country: fs?.country ?? r.country,
        online: !!fs?.online,
        busy: !!fs && fs.state === 'room',
        lastSeen: r.last_seen,
        unread: unread.get(r.id) ?? 0,
        since: r.since,
      }
    })
  }

  private requestInfos(id: string): FriendRequestInfo[] {
    return [
      ...this.db.incomingRequests(id).map((r) => ({ ...r, dir: 'in' as const })),
      ...this.db.outgoingRequests(id).map((r) => ({ ...r, dir: 'out' as const })),
    ]
  }

  private publishPresence(s: Session) {
    const msg: ServerMessage = {
      t: 'presence',
      id: s.id,
      online: s.online,
      busy: s.online && s.state === 'room',
      lastSeen: Date.now(),
    }
    for (const fid of s.friends) {
      const f = this.sessions.get(fid)
      if (f?.conn) this.send(f, msg)
    }
  }

  /* ---------------- blocks & reports ---------------- */

  private onBlock(s: Session, m: In) {
    let target = ''
    let room: Room | undefined
    if (m.r !== undefined) {
      room = this.memberRoom(s, m.r)
      const members = room?.members ?? this.recentRoomMembers(s, m.r)
      if (members) target = members[0] === s.id ? members[1] : members[0]
    } else if (isStr(m.id, 64) && this.db.getUser(m.id)) {
      target = m.id
    }
    if (!target || target === s.id) return this.bad(s, 'block')
    this.blockUser(s, target)
    if (room) this.endRoom(room, s.id, 'left')
  }

  private blockUser(s: Session, target: string) {
    const wasFriend = s.friends.has(target)
    this.db.block(s.id, target, Date.now())
    s.blocks.add(target)
    if (wasFriend) {
      s.friends.delete(target)
      this.send(s, { t: 'friend_removed', id: target })
      const other = this.sessions.get(target)
      if (other) {
        other.friends.delete(s.id)
        this.send(other, { t: 'friend_removed', id: s.id })
      }
    }
    this.send(s, { t: 'friend_req_gone', id: target })
    this.send(s, { t: 'blocked', id: target })
    if (s.ringId) {
      const ring = this.rings.get(s.ringId)
      if (ring && (ring.from === target || ring.to === target)) this.endRing(ring.id, 'declined')
    }
  }

  private onUnblock(s: Session, m: In) {
    const id = clampStr(m.id, 64)
    if (!id) return this.bad(s, 'unblock')
    this.db.unblock(s.id, id)
    s.blocks.delete(id)
    this.send(s, { t: 'blocks', list: this.db.blockList(s.id) })
  }

  private onReport(s: Session, m: In) {
    if (!s.rl.report.take()) return this.limited(s, 'report', s.rl.report)
    const roomId = clampStr(m.r, 64)
    const room = this.memberRoom(s, roomId)
    const members = room?.members ?? this.recentRoomMembers(s, roomId)
    if (!members) return void this.send(s, { t: 'error', code: 'not_in_room', ref: 'report' })
    const reported = members[0] === s.id ? members[1] : members[0]
    const reason: ReportReason = REPORT_REASONS.includes(m.reason as ReportReason) ? (m.reason as ReportReason) : 'other'
    if (!this.db.hasReported(s.id, roomId)) {
      this.db.addReport({
        reporter: s.id,
        reported,
        roomId,
        reason,
        details: clampStr(m.details, LIMITS.reportDetailsMax),
        now: Date.now(),
        reporterIp: s.ipHash,
      })
      this.log.info('report', { reason })
      this.checkAutoBan(reported, reason)
    }
    // Reporting someone also means you never get matched with them again.
    if (!s.blocks.has(reported)) this.blockUser(s, reported)
    const active = this.rooms.get(roomId)
    if (active && active.members.includes(s.id)) this.endRoom(active, s.id, 'left')
    this.send(s, { t: 'report_ok', r: roomId })
  }

  private checkAutoBan(userId: string, reason: ReportReason) {
    const now = Date.now()
    const since = now - this.cfg.autobanWindowMs
    const total = this.db.distinctReporters(userId, since)
    const underage = reason === 'underage' ? this.db.distinctReporters(userId, since, 'underage') : 0
    if (total < this.cfg.autobanReports && underage < this.cfg.autobanUnderageReports) return
    const row = this.db.getUser(userId)
    if (!row || row.banned_until > now) return
    const ms = BAN_STEPS[Math.min(row.ban_count, BAN_STEPS.length - 1)]
    this.ban(userId, ms, underage >= this.cfg.autobanUnderageReports ? 'Reported as under 18' : 'Reported by multiple users')
  }

  /** Ban a user now: kicks them out of everything and closes their socket. */
  ban(userId: string, ms: number, reason: string) {
    const now = Date.now()
    const until = now + ms
    this.db.ban(userId, until, reason)
    const row = this.db.getUser(userId)
    // Briefly stop the same network from minting fresh identities to dodge
    // the ban. Kept short: a mobile carrier IP can be shared by many people.
    if (row?.ip_hash && this.cfg.ipBanMinutes > 0) {
      this.db.banIp(row.ip_hash, now + Math.min(ms, this.cfg.ipBanMinutes * 60_000))
    }
    const s = this.sessions.get(userId)
    if (s) {
      if (s.state === 'searching') this.matchmaker.remove(s.id)
      if (s.ringId) this.endRing(s.ringId, 'cancelled')
      const room = s.roomId ? this.rooms.get(s.roomId) : undefined
      if (room) this.endRoom(room, s.id, 'left', 'banned')
      if (s.graceTimer) clearTimeout(s.graceTimer)
      s.graceTimer = null
      const conn = s.conn
      s.conn = null
      s.online = false
      this.sessions.delete(userId)
      this.publishPresence(s)
      if (conn) {
        conn.session = null
        this.sendConn(conn, { t: 'banned', until, reason })
        conn.ws.close(4003, 'banned')
      }
    }
    this.log.info('user banned', { reason, hours: Math.round(ms / HOUR) })
  }

  unban(userId: string) {
    const row = this.db.getUser(userId)
    this.db.unban(userId)
    if (row?.ip_hash) this.db.unbanIp(row.ip_hash)
  }

  /* ---------------- contact form ---------------- */

  /** Stores a validated contact-form message. Only a keyed hash of the network is kept. */
  submitContact(input: ContactInput, ipKeyStr: string): number {
    const id = this.db.addContact({ ...input, ipHash: this.tokens.ipHash(ipKeyStr), now: Date.now() })
    this.log.info('contact message received', { id, topic: input.topic })
    return id
  }

  contactMessages(limit: number) {
    return this.db.contactList(limit)
  }

  setContactHandled(id: number, handled: boolean): boolean {
    return this.db.contactHandled(id, handled ? Date.now() : null)
  }

  deleteContact(id: number): boolean {
    return this.db.deleteContact(id)
  }

  recentReports(limit: number) {
    return this.db.recentReports(limit)
  }

  /* ---------------- direct messages ---------------- */

  private onDm(s: Session, m: In) {
    const cid = clampStr(m.cid, 64)
    const to = clampStr(m.to, 64)
    if (!to || !s.friends.has(to)) return void this.send(s, { t: 'dm_rej', cid, reason: 'not_friends' })
    const text = typeof m.text === 'string' ? m.text.replace(/\r\n?/g, '\n').trim() : ''
    if (!text) return void this.send(s, { t: 'dm_rej', cid, reason: 'empty' })
    if ([...text].length > LIMITS.dmMax) return void this.send(s, { t: 'dm_rej', cid, reason: 'too_long' })
    if (!s.rl.dm.take()) return void this.send(s, { t: 'dm_rej', cid, reason: 'rate' })
    const msg = this.storeDm(s.id, to, text, null)
    this.send(s, { t: 'dm_ack', cid, msg })
  }

  private storeDm(from: string, to: string, text: string | null, img: string | null): DirectMessage {
    const now = Date.now()
    const id = this.db.insertMessage(from, to, text, img, now)
    this.db.friendActive(from, to, now)
    const msg: DirectMessage = {
      id,
      from,
      to,
      ...(text !== null ? { text } : {}),
      ...(img !== null ? { img } : {}),
      at: now,
      read: false,
    }
    const other = this.sessions.get(to)
    if (other) this.send(other, { t: 'dm', msg })
    return msg
  }

  private onDmHistory(s: Session, m: In) {
    const other = clampStr(m.with, 64)
    if (!s.friends.has(other)) return void this.send(s, { t: 'error', code: 'not_friends', ref: 'dm_history' })
    const before = typeof m.before === 'number' && m.before > 0 ? m.before : Number.MAX_SAFE_INTEGER
    const msgs = this.db.history(s.id, other, before, 50)
    this.send(s, { t: 'dm_history', with: other, msgs, more: msgs.length === 50 })
  }

  private onDmRead(s: Session, m: In) {
    const other = clampStr(m.with, 64)
    if (!s.friends.has(other)) return
    this.db.markRead(s.id, other, Date.now())
  }

  /* ---------------- friend calls ---------------- */

  private onRing(s: Session, m: In) {
    if (!s.rl.social.take()) return this.limited(s, 'ring', s.rl.social)
    const to = clampStr(m.to, 64)
    if (!s.friends.has(to)) return void this.send(s, { t: 'ring_end', id: '', reason: 'not_friends' })
    if (s.ringId) this.endRing(s.ringId, 'cancelled')
    const callee = this.sessions.get(to)
    if (!callee?.conn || callee.blocks.has(s.id)) return void this.send(s, { t: 'ring_end', id: '', reason: 'offline' })
    if (callee.ringId) return void this.send(s, { t: 'ring_end', id: '', reason: 'busy' })
    const id = newId(9)
    const timer = setTimeout(() => this.endRing(id, 'timeout'), this.cfg.ringTimeoutMs)
    timer.unref()
    this.rings.set(id, { id, from: s.id, to, timer })
    s.ringId = id
    callee.ringId = id
    this.send(callee, { t: 'ring_in', id, from: { id: s.id, name: s.name, country: s.country } })
    this.send(s, { t: 'ring_out', id, to })
  }

  private onRingAnswer(s: Session, m: In) {
    const id = clampStr(m.id, 32)
    const ring = this.rings.get(id)
    if (!ring || ring.to !== s.id) return void this.send(s, { t: 'ring_end', id, reason: 'cancelled' })
    if (m.accept !== true) return this.endRing(id, 'declined')
    const caller = this.sessions.get(ring.from)
    if (!caller?.conn) return this.endRing(id, 'offline')
    this.endRing(id, 'accepted')
    for (const u of [caller, s]) {
      if (u.state === 'searching') {
        this.matchmaker.remove(u.id)
        u.state = 'idle'
        u.ticket = null
      }
      const room = u.roomId ? this.rooms.get(u.roomId) : undefined
      if (room) this.endRoom(room, u.id, 'left')
    }
    this.db.friendActive(caller.id, s.id, Date.now())
    this.createRoom('friend', 'voice', caller, s, [])
  }

  private onRingCancel(s: Session, m: In) {
    const ring = this.rings.get(clampStr(m.id, 32))
    if (ring && ring.from === s.id) this.endRing(ring.id, 'cancelled')
  }

  private endRing(id: string, reason: RingEndReason) {
    const ring = this.rings.get(id)
    if (!ring) return
    clearTimeout(ring.timer)
    this.rings.delete(id)
    for (const uid of [ring.from, ring.to]) {
      const u = this.sessions.get(uid)
      if (!u) continue
      if (u.ringId === id) u.ringId = null
      this.send(u, { t: 'ring_end', id, reason })
    }
  }

  /* ---------------- games ---------------- */

  private onGame(s: Session, m: In) {
    const room = this.memberRoom(s, m.r)
    if (!room) return
    if (!s.rl.game.take()) return this.limited(s, 'game', s.rl.game)
    const peer = this.peerOf(room, s.id)
    let ok = false
    switch (m.op) {
      case 'invite':
        if (!room.game?.active) {
          room.game = new TicTacToe(s.id, peer)
          ok = true
        }
        break
      case 'accept':
        ok = !!room.game?.accept(s.id)
        break
      case 'decline':
        ok = !!room.game?.decline(s.id)
        break
      case 'move':
        ok = !!room.game?.move(s.id, typeof m.cell === 'number' ? m.cell : -1)
        break
      case 'quit':
        ok = !!room.game?.quit(s.id)
        break
      default:
        return this.bad(s, 'game')
    }
    if (!ok || !room.game) return
    for (const id of room.members) {
      this.toMember(room, id, { t: 'game', r: room.id, state: room.game.stateFor(id) }, true)
    }
  }

  /* ---------------- device link ---------------- */

  private onLinkCreate(s: Session) {
    if (!s.rl.social.take()) return this.limited(s, 'link_create', s.rl.social)
    for (const [code, v] of this.links) if (v.userId === s.id) this.links.delete(code)
    const code = newCode(8)
    const expires = Date.now() + 10 * 60_000
    this.links.set(code, { userId: s.id, expires })
    this.send(s, { t: 'link_code', code, expires })
  }

  /* ---------------- Google sign-in ---------------- */

  /**
   * First sign-in links this anonymous identity to the Google account.
   * Signing in on another device with the same Google account switches that
   * device to the saved identity (friends, requests and messages come along).
   */
  private async onGoogle(s: Session, m: In) {
    if (!this.cfg.googleClientIds.length) return this.bad(s, 'google', 'Google sign-in is not enabled')
    if (!s.rl.social.take()) return this.limited(s, 'google', s.rl.social)
    const ident = await verifyGoogleIdToken(m.credential, this.cfg.googleClientIds, this.fetchImpl)
    if (!ident) return void this.send(s, { t: 'error', code: 'auth', ref: 'google', msg: 'Google sign-in failed, please try again' })
    const key = this.tokens.googleKey(ident.sub)
    const owner = this.db.userByGoogle(key)
    if (owner && owner !== s.id) {
      this.send(s, { t: 'switch', token: this.tokens.sign(owner) })
      return
    }
    if (!owner) this.db.setGoogle(s.id, key)
    s.linked = true
    this.send(s, { t: 'me', me: this.meOf(s) })
  }

  /* ---------------- rooms ---------------- */

  private canPair(a: Ticket, b: Ticket, now: number): boolean {
    const sa = this.sessions.get(a.userId)
    const sb = this.sessions.get(b.userId)
    if (!sa?.conn || !sb?.conn) return false
    if (sa.blocks.has(b.userId) || sb.blocks.has(a.userId)) return false
    const metRecently = (sa.recent.get(b.userId) ?? 0) > now || (sb.recent.get(a.userId) ?? 0) > now
    if (metRecently && (now - a.since < this.cfg.rematchRelaxMs || now - b.since < this.cfg.rematchRelaxMs)) {
      return false
    }
    return true
  }

  private matchTick() {
    for (const match of this.matchmaker.tick()) this.startRandomRoom(match)
  }

  private startRandomRoom(match: Match) {
    const sa = this.sessions.get(match.a.userId)
    const sb = this.sessions.get(match.b.userId)
    const valid = (s: Session | undefined, t: Ticket): s is Session =>
      !!s && !!s.conn && s.state === 'searching' && s.ticket === t
    const okA = valid(sa, match.a)
    const okB = valid(sb, match.b)
    if (!okA || !okB) {
      // One side vanished between queueing and pairing: requeue the other.
      for (const [ok, t] of [
        [okA, match.a],
        [okB, match.b],
      ] as const) {
        if (!ok) continue
        const again = this.matchmaker.add(t)
        if (again) this.startRandomRoom(again)
      }
      return
    }
    const until = Date.now() + this.cfg.rematchCooldownMs
    sa.recent.set(sb.id, until)
    sb.recent.set(sa.id, until)
    this.stats.matches++
    this.createRoom('random', match.a.mode, sa, sb, match.shared)
  }

  private createRoom(kind: Room['kind'], mode: Mode, sa: Session, sb: Session, shared: string[]): Room {
    const room: Room = {
      id: newId(12),
      kind,
      mode,
      members: [sa.id, sb.id],
      voice: mode === 'voice',
      createdAt: Date.now(),
      shared,
      profiles: {
        [sa.id]: { name: sa.name, country: sa.country, gender: sa.gender },
        [sb.id]: { name: sb.name, country: sb.country, gender: sb.gender },
      },
      away: new Set(),
      friendReq: new Set(),
      callReq: null,
      game: null,
      pending: new Map(),
    }
    this.rooms.set(room.id, room)
    this.persistRoom(room)
    for (const s of [sa, sb]) {
      if (s.ringId) this.endRing(s.ringId, 'busy')
      s.state = 'room'
      s.roomId = room.id
      s.ticket = null
    }
    for (const s of [sa, sb]) this.send(s, { t: 'matched', room: this.roomInfo(room, s.id) })
    this.publishPresence(sa)
    this.publishPresence(sb)
    return room
  }

  private endRoom(room: Room, by: string, peerReason: RoomEndReason, selfReason: RoomEndReason = 'self') {
    if (!this.rooms.delete(room.id)) return
    this.recentRooms.set(room.id, { members: room.members, kind: room.kind, endedAt: Date.now() })
    try {
      this.db.deleteLiveRoom(room.id)
    } catch (err) {
      this.log.error('live room delete failed', errInfo(err))
    }
    for (const id of room.members) {
      const s = this.sessions.get(id)
      if (!s || s.roomId !== room.id) continue
      s.roomId = null
      s.state = 'idle'
      this.send(s, { t: 'room_end', r: room.id, reason: id === by ? selfReason : peerReason })
      if (s.online) this.publishPresence(s)
    }
  }

  private roomInfo(room: Room, userId: string): RoomInfo {
    const peerId = this.peerOf(room, userId)
    const me = this.sessions.get(userId)
    const isFriend = !!me?.friends.has(peerId)
    const prof = room.profiles[peerId]
    return {
      id: room.id,
      kind: room.kind,
      mode: room.mode,
      role: room.members[0] === userId ? 'a' : 'b',
      voice: room.voice,
      peer: { ...prof, ...(isFriend ? { id: peerId } : {}) },
      shared: room.shared,
      isFriend,
      startedAt: room.createdAt,
      peerAway: room.away.has(peerId),
    }
  }

  private areFriends(room: Room): boolean {
    return !!this.sessions.get(room.members[0])?.friends.has(room.members[1])
  }

  private peerOf(room: Room, userId: string): string {
    return room.members[0] === userId ? room.members[1] : room.members[0]
  }

  private memberRoom(s: Session, r: unknown): Room | undefined {
    if (typeof r !== 'string' || !s.roomId || s.roomId !== r) return undefined
    return this.rooms.get(r)
  }

  private recentRoomMembers(s: Session, r: unknown): [string, string] | null {
    if (typeof r !== 'string') return null
    const rr = this.recentRooms.get(r)
    return rr && rr.members.includes(s.id) ? rr.members : null
  }

  private toPeer(room: Room, from: string, msg: ServerMessage, queueIfAway: boolean) {
    this.toMember(room, this.peerOf(room, from), msg, queueIfAway)
  }

  private toMember(room: Room, userId: string, msg: ServerMessage, queueIfAway: boolean) {
    const s = this.sessions.get(userId)
    if (s?.conn && !room.away.has(userId)) {
      this.send(s, msg)
      return
    }
    if (!queueIfAway) return
    const q = room.pending.get(userId) ?? []
    if (q.length < 50) q.push(msg)
    room.pending.set(userId, q)
  }

  private persistRoom(room: Room) {
    try {
      this.db.saveLiveRoom(
        room.id,
        {
          kind: room.kind,
          mode: room.mode,
          members: room.members,
          voice: room.voice,
          shared: room.shared,
          profiles: room.profiles,
        },
        room.createdAt,
      )
    } catch (err) {
      this.log.error('live room save failed', errInfo(err))
    }
  }

  /**
   * After a restart, chats that were in progress are put back with both
   * members marked "away". Members reconnect automatically (same token) and
   * resume; rooms whose members do not come back expire normally.
   */
  private restoreLiveRooms() {
    const rows = this.db.takeLiveRooms()
    const cutoff = Date.now() - 6 * HOUR
    let restored = 0
    for (const row of rows) {
      const d = row.data as Partial<{
        kind: Room['kind']
        mode: Mode
        members: [string, string]
        voice: boolean
        shared: string[]
        profiles: Record<string, PeerProfile>
      }>
      if (row.createdAt < cutoff || !d.members || d.members.length !== 2 || !d.profiles || !d.mode || !d.kind) continue
      if (d.members.some((id) => this.sessions.has(id))) continue
      const rowsA = d.members.map((id) => this.db.getUser(id))
      if (rowsA.some((u) => !u || u.banned_until > Date.now())) continue
      const room: Room = {
        id: row.id,
        kind: d.kind,
        mode: d.mode,
        members: d.members,
        voice: !!d.voice,
        createdAt: row.createdAt,
        shared: d.shared ?? [],
        profiles: d.profiles,
        away: new Set(d.members),
        friendReq: new Set(),
        callReq: null,
        game: null,
        pending: new Map(),
      }
      this.rooms.set(room.id, room)
      this.persistRoom(room)
      for (const u of rowsA as UserRow[]) {
        const s = this.newSession(u)
        s.state = 'room'
        s.roomId = room.id
        s.graceTimer = setTimeout(() => this.expire(s), this.cfg.graceMs + 10_000)
        s.graceTimer.unref()
        this.sessions.set(s.id, s)
      }
      restored++
    }
    if (restored) this.log.info('restored live rooms', { restored })
  }

  /* ---------------- HTTP helpers (uploads) ---------------- */

  sessionForToken(token: string): Session | null {
    const id = this.tokens.verify(token)
    if (!id) return null
    const s = this.sessions.get(id)
    return s?.conn ? s : null
  }

  takeUploadToken(s: Session): boolean {
    return s.rl.upload.take()
  }

  roomForUpload(s: Session, roomId: string): Room | undefined {
    return this.memberRoom(s, roomId)
  }

  isFriendOf(s: Session, other: string): boolean {
    return s.friends.has(other)
  }

  deliverRoomImage(s: Session, room: Room, path: string): { id: string; at: number } {
    const id = newId(8)
    const at = Date.now()
    this.toPeer(room, s.id, { t: 'chat', r: room.id, id, img: path, at }, true)
    return { id, at }
  }

  deliverDmImage(s: Session, to: string, path: string): DirectMessage {
    return this.storeDm(s.id, to, null, path)
  }

  /* ---------------- periodic jobs ---------------- */

  private sweep() {
    const now = Date.now()
    for (const c of this.conns) {
      if (now - c.lastSeen > 45_000) {
        c.ws.terminate()
      } else if (c.ws.readyState === WebSocket.OPEN) {
        c.ws.ping()
      }
    }
  }

  private broadcastOnline() {
    const n = this.onlineCount
    if (n === this.lastOnline) return
    this.lastOnline = n
    const data = JSON.stringify({ t: 'online', n } satisfies ServerMessage)
    for (const s of this.sessions.values()) if (s.conn) this.sendRaw(s.conn, data)
  }

  private refreshIce() {
    for (const s of this.sessions.values()) {
      if (s.conn) this.send(s, { t: 'ice', servers: this.ice.serversFor(s.id) })
    }
  }

  private pruneMemory() {
    const now = Date.now()
    for (const s of this.sessions.values()) {
      for (const [peer, until] of s.recent) if (until <= now) s.recent.delete(peer)
    }
    for (const [id, r] of this.recentRooms) if (now - r.endedAt > 15 * 60_000) this.recentRooms.delete(id)
    for (const [code, v] of this.links) if (v.expires <= now) this.links.delete(code)
    this.newIdLimiter.prune()
  }

  private cleanupStorage() {
    const deleted = this.db.cleanup(Date.now(), {
      messageMs: this.cfg.messageRetentionDays * DAY,
      requestMs: this.cfg.friendInactiveDays * DAY,
      friendMs: this.cfg.friendInactiveDays * DAY,
      reportMs: 30 * DAY,
      userMs: 365 * DAY,
      casualUserMs: 30 * DAY,
      contactMs: 90 * DAY,
    })
    const images = this.images.cleanup()
    this.log.info('storage cleanup', { ...deleted, images })
  }

  /* ---------------- sending ---------------- */

  private send(s: Session, msg: ServerMessage): boolean {
    return s.conn ? this.sendConn(s.conn, msg) : false
  }

  private sendConn(conn: Conn, msg: ServerMessage): boolean {
    return this.sendRaw(conn, JSON.stringify(msg))
  }

  private sendRaw(conn: Conn, data: string): boolean {
    const ws = conn.ws
    if (conn.closed || ws.readyState !== WebSocket.OPEN) return false
    if (ws.bufferedAmount > 4 * 1024 * 1024) {
      // A client that stopped reading: cut it loose instead of buffering forever.
      ws.terminate()
      return false
    }
    ws.send(data)
    this.stats.msgOut++
    return true
  }
}

/** Validates and re-builds a signaling payload so only known fields are relayed. */
export function cleanSignal(raw: unknown): SignalData | null {
  if (!raw || typeof raw !== 'object') return null
  const d = raw as Record<string, unknown>
  const e = d.e
  // Epochs are random 31-bit ids chosen by the offerer (see lib/realtime/voice.ts).
  if (typeof e !== 'number' || !Number.isInteger(e) || e < 0 || e > 2_147_483_647) return null
  const k = d.k
  if (k !== 'offer' && k !== 'answer' && k !== 'cand' && k !== 'restart' && k !== 'bye') return null
  const out: SignalData = { e, k }
  if (k === 'offer' || k === 'answer') {
    if (typeof d.sdp !== 'string' || d.sdp.length === 0 || d.sdp.length > LIMITS.signalMaxBytes) return null
    out.sdp = d.sdp
  }
  if (k === 'cand') {
    const c = d.c as Record<string, unknown> | undefined
    if (!c || typeof c.candidate !== 'string' || c.candidate.length > 2048) return null
    out.c = {
      candidate: c.candidate,
      sdpMid: typeof c.sdpMid === 'string' ? c.sdpMid.slice(0, 64) : null,
      sdpMLineIndex: typeof c.sdpMLineIndex === 'number' && Number.isInteger(c.sdpMLineIndex) ? c.sdpMLineIndex : null,
      ...(typeof c.usernameFragment === 'string' && c.usernameFragment.length <= 256
        ? { usernameFragment: c.usernameFragment }
        : {}),
    }
  }
  if (k === 'restart' && d.full === true) out.full = true
  return out
}
