import { DatabaseSync, type StatementSync } from 'node:sqlite'
import path from 'node:path'
import type { BlockedUser, DirectMessage, Gender } from '../../shared/protocol'

export interface UserRow {
  id: string
  name: string
  gender: Gender
  country: string
  created_at: number
  last_seen: number
  ip_hash: string
  banned_until: number
  ban_reason: string
  ban_count: number
  google_key: string | null
}

export interface FriendRow {
  id: string
  name: string
  country: string
  last_seen: number
  since: number
}

export interface RequestRow {
  id: string
  name: string
  country: string
  msg: string
  at: number
}

export interface ContactRow {
  id: number
  name: string
  email: string
  topic: string
  message: string
  voxly_id: string
  created_at: number
  handled_at: number | null
}

export interface ReportRow {
  id: number
  reporter_id: string
  reported_id: string
  room_id: string
  reason: string
  details: string
  created_at: number
}

const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  gender TEXT NOT NULL DEFAULT 'x',
  country TEXT NOT NULL DEFAULT 'XX',
  created_at INTEGER NOT NULL,
  last_seen INTEGER NOT NULL,
  ip_hash TEXT NOT NULL DEFAULT '',
  banned_until INTEGER NOT NULL DEFAULT 0,
  ban_reason TEXT NOT NULL DEFAULT '',
  ban_count INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS users_last_seen ON users(last_seen);

-- one row per direction: (a = user, b = friend)
CREATE TABLE IF NOT EXISTS friends (
  a TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  b TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  last_active INTEGER NOT NULL,
  PRIMARY KEY (a, b)
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS friend_requests (
  from_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  msg TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  PRIMARY KEY (from_id, to_id)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS friend_requests_to ON friend_requests(to_id);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  from_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT,
  img TEXT,
  created_at INTEGER NOT NULL,
  read_at INTEGER
);
CREATE INDEX IF NOT EXISTS messages_pair ON messages(from_id, to_id, id);
CREATE INDEX IF NOT EXISTS messages_unread ON messages(to_id, read_at);
CREATE INDEX IF NOT EXISTS messages_created ON messages(created_at);

CREATE TABLE IF NOT EXISTS blocks (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, blocked_id)
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reporter_id TEXT NOT NULL,
  reported_id TEXT NOT NULL,
  room_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  reporter_ip TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS reports_reported ON reports(reported_id, created_at);

CREATE TABLE IF NOT EXISTS ip_bans (
  ip_hash TEXT PRIMARY KEY,
  until INTEGER NOT NULL
) WITHOUT ROWID;

-- Messages sent through the website's contact form (deleted after 90 days).
CREATE TABLE IF NOT EXISTS contact_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL,
  topic TEXT NOT NULL,
  message TEXT NOT NULL,
  voxly_id TEXT NOT NULL DEFAULT '',
  ip_hash TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  handled_at INTEGER
);
CREATE INDEX IF NOT EXISTS contact_created ON contact_messages(created_at);

-- Snapshot of chats in progress so a server restart / deploy does not drop
-- them: members simply reconnect into the same room.
CREATE TABLE IF NOT EXISTS live_rooms (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  created_at INTEGER NOT NULL
) WITHOUT ROWID;
`

/**
 * Persistent storage (SQLite via Node's built-in `node:sqlite`).
 * Only durable, low-volume data lives here: identities, friendships, friend
 * messages, blocks, reports and bans. Matchmaking, rooms, signaling and random
 * chat messages are in memory only and never written to disk.
 */
export class Store {
  readonly db: DatabaseSync
  private s: Record<string, StatementSync> = {}

  constructor(dataDir: string, file = 'voxly.db') {
    this.db = new DatabaseSync(file === ':memory:' ? ':memory:' : path.join(dataDir, file))
    this.db.exec(SCHEMA)
    this.migrate()
    this.prepare()
  }

  /** Additive schema changes for databases created by older versions. */
  private migrate() {
    const cols = (this.db.prepare('PRAGMA table_info(users)').all() as { name: string }[]).map((c) => c.name)
    if (!cols.includes('google_key')) this.db.exec('ALTER TABLE users ADD COLUMN google_key TEXT')
    this.db.exec('CREATE UNIQUE INDEX IF NOT EXISTS users_google ON users(google_key) WHERE google_key IS NOT NULL')
  }

  private prepare() {
    const p = (k: string, sql: string) => (this.s[k] = this.db.prepare(sql))
    p('userGet', 'SELECT * FROM users WHERE id = ?')
    p(
      'userInsert',
      'INSERT INTO users (id, name, gender, country, created_at, last_seen, ip_hash) VALUES (?, ?, ?, ?, ?, ?, ?)',
    )
    p('userSeen', 'UPDATE users SET last_seen = ?, ip_hash = ?, country = ? WHERE id = ?')
    p('userTouch', 'UPDATE users SET last_seen = ? WHERE id = ?')
    p('userProfile', 'UPDATE users SET name = ?, gender = ? WHERE id = ?')
    p('userBan', 'UPDATE users SET banned_until = ?, ban_reason = ?, ban_count = ban_count + 1 WHERE id = ?')
    p('userUnban', "UPDATE users SET banned_until = 0, ban_reason = '' WHERE id = ?")
    p('userByGoogle', 'SELECT id FROM users WHERE google_key = ?')
    p('userSetGoogle', 'UPDATE users SET google_key = ? WHERE id = ?')

    p(
      'friendsOf',
      `SELECT f.b AS id, u.name, u.country, u.last_seen, f.created_at AS since
         FROM friends f JOIN users u ON u.id = f.b WHERE f.a = ? ORDER BY f.last_active DESC`,
    )
    p('friendIds', 'SELECT b FROM friends WHERE a = ?')
    p('friendCount', 'SELECT COUNT(*) AS n FROM friends WHERE a = ?')
    p('friendAdd', 'INSERT OR IGNORE INTO friends (a, b, created_at, last_active) VALUES (?, ?, ?, ?)')
    p('friendDel', 'DELETE FROM friends WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)')
    p('friendActive', 'UPDATE friends SET last_active = ? WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)')
    p('isFriend', 'SELECT 1 FROM friends WHERE a = ? AND b = ?')

    p(
      'reqUpsert',
      `INSERT INTO friend_requests (from_id, to_id, msg, created_at) VALUES (?, ?, ?, ?)
         ON CONFLICT(from_id, to_id) DO UPDATE SET msg = excluded.msg, created_at = excluded.created_at`,
    )
    p('reqGet', 'SELECT 1 FROM friend_requests WHERE from_id = ? AND to_id = ?')
    p('reqDel', 'DELETE FROM friend_requests WHERE from_id = ? AND to_id = ?')
    p(
      'reqIn',
      `SELECT r.from_id AS id, u.name, u.country, r.msg, r.created_at AS at
         FROM friend_requests r JOIN users u ON u.id = r.from_id WHERE r.to_id = ? ORDER BY r.created_at DESC LIMIT 100`,
    )
    p(
      'reqOut',
      `SELECT r.to_id AS id, u.name, u.country, r.msg, r.created_at AS at
         FROM friend_requests r JOIN users u ON u.id = r.to_id WHERE r.from_id = ? ORDER BY r.created_at DESC LIMIT 100`,
    )

    p(
      'msgInsert',
      'INSERT INTO messages (from_id, to_id, body, img, created_at) VALUES (?, ?, ?, ?, ?) RETURNING id',
    )
    p(
      'msgHistory',
      `SELECT id, from_id, to_id, body, img, created_at, read_at FROM messages
         WHERE ((from_id = ? AND to_id = ?) OR (from_id = ? AND to_id = ?)) AND id < ?
         ORDER BY id DESC LIMIT ?`,
    )
    p('msgRead', 'UPDATE messages SET read_at = ? WHERE to_id = ? AND from_id = ? AND read_at IS NULL')
    p(
      'msgUnread',
      'SELECT from_id, COUNT(*) AS n FROM messages WHERE to_id = ? AND read_at IS NULL GROUP BY from_id',
    )
    p('msgDelPair', 'DELETE FROM messages WHERE (from_id = ? AND to_id = ?) OR (from_id = ? AND to_id = ?)')

    p('blockAdd', 'INSERT OR IGNORE INTO blocks (user_id, blocked_id, created_at) VALUES (?, ?, ?)')
    p('blockDel', 'DELETE FROM blocks WHERE user_id = ? AND blocked_id = ?')
    p('blockIds', 'SELECT blocked_id FROM blocks WHERE user_id = ?')
    p(
      'blockList',
      `SELECT b.blocked_id AS id, u.name, b.created_at AS at
         FROM blocks b JOIN users u ON u.id = b.blocked_id WHERE b.user_id = ? ORDER BY b.created_at DESC LIMIT 500`,
    )

    p(
      'reportAdd',
      `INSERT INTO reports (reporter_id, reported_id, room_id, reason, details, created_at, reporter_ip)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    p(
      'reportDistinct',
      `SELECT COUNT(DISTINCT reporter_id) AS ids, COUNT(DISTINCT reporter_ip) AS ips FROM reports
         WHERE reported_id = ? AND created_at > ?`,
    )
    p(
      'reportDistinctReason',
      `SELECT COUNT(DISTINCT reporter_id) AS ids, COUNT(DISTINCT reporter_ip) AS ips FROM reports
         WHERE reported_id = ? AND created_at > ? AND reason = ?`,
    )
    p('reportRecent', 'SELECT * FROM reports ORDER BY id DESC LIMIT ?')
    p('reportExists', 'SELECT 1 FROM reports WHERE reporter_id = ? AND room_id = ?')

    p('ipBanGet', 'SELECT until FROM ip_bans WHERE ip_hash = ?')
    p(
      'ipBanSet',
      `INSERT INTO ip_bans (ip_hash, until) VALUES (?, ?)
         ON CONFLICT(ip_hash) DO UPDATE SET until = MAX(until, excluded.until)`,
    )
    p('ipBanDel', 'DELETE FROM ip_bans WHERE ip_hash = ?')

    p(
      'contactAdd',
      `INSERT INTO contact_messages (name, email, topic, message, voxly_id, ip_hash, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id`,
    )
    p(
      'contactList',
      `SELECT id, name, email, topic, message, voxly_id, created_at, handled_at
         FROM contact_messages ORDER BY id DESC LIMIT ?`,
    )
    p('contactHandled', 'UPDATE contact_messages SET handled_at = ? WHERE id = ?')
    p('contactDel', 'DELETE FROM contact_messages WHERE id = ?')

    p(
      'liveSave',
      `INSERT INTO live_rooms (id, data, created_at) VALUES (?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET data = excluded.data`,
    )
    p('liveDel', 'DELETE FROM live_rooms WHERE id = ?')
    p('liveAll', 'SELECT id, data, created_at FROM live_rooms')
  }

  /* ---------------- users ---------------- */

  getUser(id: string): UserRow | undefined {
    return this.s.userGet.get(id) as UserRow | undefined
  }

  createUser(u: { id: string; name: string; gender: Gender; country: string; ipHash: string; now: number }) {
    this.s.userInsert.run(u.id, u.name, u.gender, u.country, u.now, u.now, u.ipHash)
  }

  markSeen(id: string, now: number, ipHash: string, country: string) {
    this.s.userSeen.run(now, ipHash, country, id)
  }

  touch(id: string, now: number) {
    this.s.userTouch.run(now, id)
  }

  setProfile(id: string, name: string, gender: Gender) {
    this.s.userProfile.run(name, gender, id)
  }

  ban(id: string, until: number, reason: string) {
    this.s.userBan.run(until, reason, id)
  }

  unban(id: string) {
    this.s.userUnban.run(id)
  }

  userByGoogle(key: string): string | undefined {
    return (this.s.userByGoogle.get(key) as { id: string } | undefined)?.id
  }

  setGoogle(id: string, key: string | null) {
    this.s.userSetGoogle.run(key, id)
  }

  /* ---------------- friends ---------------- */

  friendsOf(id: string): FriendRow[] {
    return this.s.friendsOf.all(id) as unknown as FriendRow[]
  }

  friendIds(id: string): string[] {
    return (this.s.friendIds.all(id) as { b: string }[]).map((r) => r.b)
  }

  friendCount(id: string): number {
    return (this.s.friendCount.get(id) as { n: number }).n
  }

  isFriend(a: string, b: string): boolean {
    return this.s.isFriend.get(a, b) !== undefined
  }

  addFriendship(a: string, b: string, now: number) {
    this.tx(() => {
      this.s.friendAdd.run(a, b, now, now)
      this.s.friendAdd.run(b, a, now, now)
      this.s.reqDel.run(a, b)
      this.s.reqDel.run(b, a)
    })
  }

  removeFriendship(a: string, b: string) {
    this.tx(() => {
      this.s.friendDel.run(a, b, b, a)
      this.s.msgDelPair.run(a, b, b, a)
    })
  }

  friendActive(a: string, b: string, now: number) {
    this.s.friendActive.run(now, a, b, b, a)
  }

  /* ---------------- friend requests ---------------- */

  hasRequest(from: string, to: string): boolean {
    return this.s.reqGet.get(from, to) !== undefined
  }

  upsertRequest(from: string, to: string, msg: string, now: number) {
    this.s.reqUpsert.run(from, to, msg, now)
  }

  deleteRequest(from: string, to: string): boolean {
    return Number(this.s.reqDel.run(from, to).changes) > 0
  }

  incomingRequests(id: string): RequestRow[] {
    return this.s.reqIn.all(id) as unknown as RequestRow[]
  }

  outgoingRequests(id: string): RequestRow[] {
    return this.s.reqOut.all(id) as unknown as RequestRow[]
  }

  /* ---------------- direct messages ---------------- */

  insertMessage(from: string, to: string, body: string | null, img: string | null, now: number): number {
    const row = this.s.msgInsert.get(from, to, body, img, now) as { id: number }
    return Number(row.id)
  }

  history(a: string, b: string, before: number, limit: number): DirectMessage[] {
    const rows = this.s.msgHistory.all(a, b, b, a, before, limit) as {
      id: number
      from_id: string
      to_id: string
      body: string | null
      img: string | null
      created_at: number
      read_at: number | null
    }[]
    return rows.reverse().map((r) => ({
      id: Number(r.id),
      from: r.from_id,
      to: r.to_id,
      ...(r.body !== null ? { text: r.body } : {}),
      ...(r.img !== null ? { img: r.img } : {}),
      at: r.created_at,
      read: r.read_at !== null,
    }))
  }

  markRead(me: string, from: string, now: number): number {
    return Number(this.s.msgRead.run(now, me, from).changes)
  }

  unreadCounts(id: string): Map<string, number> {
    const rows = this.s.msgUnread.all(id) as { from_id: string; n: number }[]
    return new Map(rows.map((r) => [r.from_id, Number(r.n)]))
  }

  /* ---------------- blocks ---------------- */

  block(user: string, target: string, now: number) {
    this.tx(() => {
      this.s.blockAdd.run(user, target, now)
      this.s.friendDel.run(user, target, target, user)
      this.s.reqDel.run(user, target)
      this.s.reqDel.run(target, user)
    })
  }

  unblock(user: string, target: string) {
    this.s.blockDel.run(user, target)
  }

  blockIds(user: string): string[] {
    return (this.s.blockIds.all(user) as { blocked_id: string }[]).map((r) => r.blocked_id)
  }

  blockList(user: string): BlockedUser[] {
    return this.s.blockList.all(user) as unknown as BlockedUser[]
  }

  /* ---------------- reports & bans ---------------- */

  addReport(r: {
    reporter: string
    reported: string
    roomId: string
    reason: string
    details: string
    now: number
    reporterIp: string
  }) {
    this.s.reportAdd.run(r.reporter, r.reported, r.roomId, r.reason, r.details, r.now, r.reporterIp)
  }

  hasReported(reporter: string, roomId: string): boolean {
    return this.s.reportExists.get(reporter, roomId) !== undefined
  }

  /** Distinct reporters (counted by both identity and IP bucket) since `since`. */
  distinctReporters(reported: string, since: number, reason?: string): number {
    const row = (
      reason
        ? this.s.reportDistinctReason.get(reported, since, reason)
        : this.s.reportDistinct.get(reported, since)
    ) as { ids: number; ips: number }
    return Math.min(Number(row.ids), Number(row.ips))
  }

  recentReports(limit: number): ReportRow[] {
    return this.s.reportRecent.all(limit) as unknown as ReportRow[]
  }

  ipBannedUntil(ipHash: string): number {
    const row = this.s.ipBanGet.get(ipHash) as { until: number } | undefined
    return row ? Number(row.until) : 0
  }

  banIp(ipHash: string, until: number) {
    this.s.ipBanSet.run(ipHash, until)
  }

  unbanIp(ipHash: string) {
    this.s.ipBanDel.run(ipHash)
  }

  /* ---------------- contact form ---------------- */

  addContact(c: {
    name: string
    email: string
    topic: string
    message: string
    voxlyId: string
    ipHash: string
    now: number
  }): number {
    const row = this.s.contactAdd.get(c.name, c.email, c.topic, c.message, c.voxlyId, c.ipHash, c.now) as {
      id: number
    }
    return Number(row.id)
  }

  contactList(limit: number): ContactRow[] {
    return (this.s.contactList.all(limit) as unknown as ContactRow[]).map((r) => ({
      ...r,
      id: Number(r.id),
      created_at: Number(r.created_at),
      handled_at: r.handled_at === null ? null : Number(r.handled_at),
    }))
  }

  /** Marks a contact message handled (`at` = time) or open again (`at` = null). */
  contactHandled(id: number, at: number | null): boolean {
    return Number(this.s.contactHandled.run(at, id).changes) > 0
  }

  deleteContact(id: number): boolean {
    return Number(this.s.contactDel.run(id).changes) > 0
  }

  /* ---------------- live rooms ---------------- */

  saveLiveRoom(id: string, data: unknown, createdAt: number) {
    this.s.liveSave.run(id, JSON.stringify(data), createdAt)
  }

  deleteLiveRoom(id: string) {
    this.s.liveDel.run(id)
  }

  /** Returns and clears all persisted live rooms. */
  takeLiveRooms(): { id: string; data: unknown; createdAt: number }[] {
    const rows = this.s.liveAll.all() as { id: string; data: string; created_at: number }[]
    this.db.exec('DELETE FROM live_rooms')
    const out: { id: string; data: unknown; createdAt: number }[] = []
    for (const r of rows) {
      try {
        out.push({ id: r.id, data: JSON.parse(r.data), createdAt: Number(r.created_at) })
      } catch {
        /* skip corrupt row */
      }
    }
    return out
  }

  /* ---------------- maintenance ---------------- */

  cleanup(
    now: number,
    opts: {
      messageMs: number
      requestMs: number
      friendMs: number
      reportMs: number
      userMs: number
      casualUserMs: number
      contactMs: number
    },
  ) {
    const run = (sql: string, ...args: number[]) => Number(this.db.prepare(sql).run(...args).changes)
    return {
      messages: run('DELETE FROM messages WHERE created_at < ?', now - opts.messageMs),
      requests: run('DELETE FROM friend_requests WHERE created_at < ?', now - opts.requestMs),
      friends: run('DELETE FROM friends WHERE last_active < ?', now - opts.friendMs),
      reports: run('DELETE FROM reports WHERE created_at < ?', now - opts.reportMs),
      users:
        run('DELETE FROM users WHERE last_seen < ? AND banned_until < ?', now - opts.userMs, now) +
        // Visitors without friends or a saved Google login: nothing to keep after
        // a month. (If they come back, their token simply gets a fresh row.)
        run(
          `DELETE FROM users WHERE last_seen < ? AND banned_until < ? AND google_key IS NULL
             AND NOT EXISTS (SELECT 1 FROM friends f WHERE f.a = users.id)
             AND NOT EXISTS (SELECT 1 FROM friend_requests r WHERE r.to_id = users.id OR r.from_id = users.id)`,
          now - opts.casualUserMs,
          now,
        ),
      ipBans: run('DELETE FROM ip_bans WHERE until < ?', now),
      contacts: run('DELETE FROM contact_messages WHERE created_at < ?', now - opts.contactMs),
    }
  }

  counts() {
    const one = (sql: string) => Number((this.db.prepare(sql).get() as { n: number }).n)
    return {
      users: one('SELECT COUNT(*) AS n FROM users'),
      friendships: one('SELECT COUNT(*) / 2 AS n FROM friends'),
      messages: one('SELECT COUNT(*) AS n FROM messages'),
      reports: one('SELECT COUNT(*) AS n FROM reports'),
      banned: one(`SELECT COUNT(*) AS n FROM users WHERE banned_until > ${Date.now()}`),
      contacts: one('SELECT COUNT(*) AS n FROM contact_messages'),
      contactsOpen: one('SELECT COUNT(*) AS n FROM contact_messages WHERE handled_at IS NULL'),
    }
  }

  tx(fn: () => void) {
    this.db.exec('BEGIN')
    try {
      fn()
      this.db.exec('COMMIT')
    } catch (err) {
      this.db.exec('ROLLBACK')
      throw err
    }
  }

  close() {
    this.db.close()
  }
}
