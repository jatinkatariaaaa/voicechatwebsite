import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { checkName, containsLink, normalizeCountryList, normalizeInterests } from '../../shared/validate'
import { Tokens } from '../src/auth'
import { TicTacToe } from '../src/game'
import { cleanSignal } from '../src/hub'
import { normalizeIceServers } from '../src/ice'
import { sniffImage } from '../src/images'
import { Matchmaker, compatible, type Ticket } from '../src/matchmaker'
import { TokenBucket, ipKey } from '../src/util'
import { Store } from '../src/db'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { clientIp } from '../src/server'
import { resetGoogleKeyCache, verifyGoogleIdToken } from '../src/google'
import { GOOGLE_CLIENT, fakeGoogleFetch, googleToken } from './google-helpers'
import type { IncomingMessage } from 'node:http'

function ticket(id: string, over: Partial<Ticket> = {}): Ticket {
  return {
    userId: id,
    mode: 'voice',
    gender: 'x',
    country: 'IN',
    wantGender: 'any',
    countries: new Set(),
    excludeCountries: new Set(),
    interests: [],
    since: 0,
    ...over,
  }
}

describe('matchmaker', () => {
  it('pairs two compatible users instantly, earlier waiter is role a', () => {
    const mm = new Matchmaker({ interestWaitMs: 1000, canPair: () => true, now: () => 0 })
    assert.equal(mm.add(ticket('a')), null)
    const m = mm.add(ticket('b'))
    assert.ok(m)
    assert.equal(m.a.userId, 'a')
    assert.equal(m.b.userId, 'b')
    assert.equal(mm.size(), 0)
  })

  it('never mixes voice and text queues', () => {
    const mm = new Matchmaker({ interestWaitMs: 0, canPair: () => true, now: () => 0 })
    mm.add(ticket('a', { mode: 'voice' }))
    assert.equal(mm.add(ticket('b', { mode: 'text' })), null)
    assert.equal(mm.size('voice'), 1)
    assert.equal(mm.size('text'), 1)
  })

  it('enforces gender filters in both directions', () => {
    const wantsF = ticket('a', { gender: 'm', wantGender: 'f' })
    assert.equal(compatible(wantsF, ticket('b', { gender: 'm' })), false)
    assert.equal(compatible(wantsF, ticket('b', { gender: 'x' })), false)
    assert.equal(compatible(wantsF, ticket('b', { gender: 'f' })), true)
    // the other side's filter matters too
    assert.equal(compatible(wantsF, ticket('b', { gender: 'f', wantGender: 'f' })), false)
  })

  it('enforces preferred and excluded countries in both directions', () => {
    const a = ticket('a', { country: 'IN', countries: new Set(['US', 'GB']) })
    assert.equal(compatible(a, ticket('b', { country: 'PK' })), false)
    assert.equal(compatible(a, ticket('b', { country: 'US' })), true)
    assert.equal(compatible(a, ticket('b', { country: 'US', excludeCountries: new Set(['IN']) })), false)
    assert.equal(compatible(ticket('x', { excludeCountries: new Set(['BR']) }), ticket('y', { country: 'BR' })), false)
  })

  it('prefers the partner with the most shared interests', () => {
    let now = 0
    // Veto pairings while seeding so the waiting users do not match each other.
    let seeding = true
    const mm = new Matchmaker({ interestWaitMs: 5000, canPair: () => !seeding, now: () => now })
    mm.add(ticket('none', { since: 0 }))
    mm.add(ticket('one', { interests: ['music'], since: 0 }))
    mm.add(ticket('two', { interests: ['music', 'anime'], since: 0 }))
    seeding = false
    now = 1
    const m = mm.add(ticket('seeker', { interests: ['anime', 'music'], since: 1 }))
    assert.ok(m)
    assert.equal(m.a.userId, 'two')
    assert.deepEqual(m.shared.sort(), ['anime', 'music'])
  })

  it('holds out for shared interests, then falls back to anyone', () => {
    let now = 0
    const mm = new Matchmaker({ interestWaitMs: 1000, canPair: () => true, now: () => now })
    mm.add(ticket('a', { interests: ['chess'], since: 0 }))
    assert.equal(mm.add(ticket('b', { interests: ['cars'], since: 0 })), null)
    assert.equal(mm.tick().length, 0)
    now = 1000
    const matches = mm.tick()
    assert.equal(matches.length, 1)
    assert.deepEqual(matches[0].shared, [])
  })

  it('respects the canPair veto (blocks / recent peers)', () => {
    const mm = new Matchmaker({ interestWaitMs: 0, canPair: (a, b) => !(a.userId === 'a' && b.userId === 'b') && !(a.userId === 'b' && b.userId === 'a'), now: () => 0 })
    mm.add(ticket('a'))
    assert.equal(mm.add(ticket('b')), null)
    const m = mm.add(ticket('c'))
    assert.ok(m)
    assert.equal(m.a.userId, 'a')
  })

  it('tick pairs everyone pairable, oldest first', () => {
    const mm = new Matchmaker({ interestWaitMs: 0, canPair: () => true, now: () => 0 })
    // add via a vetoing matchmaker trick: canPair false at add time
    let allow = false
    const mm2 = new Matchmaker({ interestWaitMs: 0, canPair: () => allow, now: () => 0 })
    for (const id of ['1', '2', '3', '4', '5']) mm2.add(ticket(id))
    assert.equal(mm2.size(), 5)
    allow = true
    const res = mm2.tick()
    assert.equal(res.length, 2)
    assert.equal(mm2.size(), 1)
    assert.deepEqual(res.map((r) => [r.a.userId, r.b.userId]), [['1', '2'], ['3', '4']])
    void mm
  })

  it('re-adding a user replaces their old ticket', () => {
    const mm = new Matchmaker({ interestWaitMs: 0, canPair: () => true, now: () => 0 })
    mm.add(ticket('a', { mode: 'voice' }))
    mm.add(ticket('a', { mode: 'text' }))
    assert.equal(mm.size('voice'), 0)
    assert.equal(mm.size('text'), 1)
  })

  it('handles 2000 waiting users per tick quickly', () => {
    let allow = false
    const mm = new Matchmaker({ interestWaitMs: 0, canPair: () => allow, now: () => 0 })
    for (let i = 0; i < 2000; i++) mm.add(ticket(String(i), { gender: i % 2 ? 'm' : 'f', wantGender: 'f' }))
    allow = true
    const t0 = performance.now()
    mm.tick()
    const ms = performance.now() - t0
    assert.ok(ms < 1500, `tick took ${ms}ms`)
  })
})

describe('validation', () => {
  it('normalises interests', () => {
    assert.deepEqual(normalizeInterests(['#Music', ' music ', 'K-Pop!!', '', 5, 'गाना']), ['music', 'k-pop', 'गाना'])
    assert.equal(normalizeInterests(['a', 'b', 'c', 'd', 'e', 'f', 'g']).length, 5)
  })

  it('validates names without false positives on common names', () => {
    assert.equal(checkName('Ishita').ok, true)
    assert.equal(checkName('Scunthorpe Sam').ok, true)
    assert.equal(checkName('राहुल').ok, true)
    assert.equal(checkName('a').ok, false)
    assert.equal(checkName('x'.repeat(21)).ok, false)
    assert.equal(checkName('f.u.c.k boy').ok, false)
    assert.equal(checkName('Admin').ok, false)
    assert.equal(checkName('<script>').ok, false)
    assert.equal(checkName('visit abc.com').ok, false)
  })

  it('detects links', () => {
    for (const t of ['https://x.io', 'go to www.site.net', 'join t.me/abc', 'cheap.store now', 'site . com', 'mysite(dot)com']) {
      assert.equal(containsLink(t), true, t)
    }
    for (const t of ['hello there', 'I like 3.5 stars', 'version 1.2.3', 'ok.. fine', 'Mr. Smith']) {
      assert.equal(containsLink(t), false, t)
    }
  })

  it('normalises country lists', () => {
    assert.deepEqual(normalizeCountryList(['in', 'US', 'zz', 'IN', 7]), ['IN', 'US'])
  })
})

describe('tokens', () => {
  it('signs and verifies, rejects tampering', () => {
    const t = new Tokens('s'.repeat(40))
    const id = t.newUserId()
    const tok = t.sign(id)
    assert.equal(t.verify(tok), id)
    assert.equal(t.verify(tok.slice(0, -1) + (tok.endsWith('A') ? 'B' : 'A')), null)
    assert.equal(t.verify(`${t.newUserId()}.${tok.split('.')[1]}`), null)
    assert.equal(new Tokens('o'.repeat(40)).verify(tok), null)
    assert.equal(t.verify(undefined), null)
    assert.equal(t.verify('garbage'), null)
  })
})

describe('tic-tac-toe', () => {
  it('plays a full game with win detection and turn enforcement', () => {
    const g = new TicTacToe('x', 'o')
    assert.equal(g.move('x', 0), false, 'cannot move before accept')
    assert.equal(g.accept('x'), false, 'inviter cannot accept')
    assert.equal(g.accept('o'), true)
    assert.equal(g.move('o', 0), false, 'X moves first')
    assert.ok(g.move('x', 0))
    assert.equal(g.move('o', 0), false, 'occupied')
    assert.ok(g.move('o', 3))
    assert.ok(g.move('x', 1))
    assert.ok(g.move('o', 4))
    assert.ok(g.move('x', 2))
    assert.equal(g.status, 'won')
    assert.equal(g.winner, 'X')
    assert.deepEqual(g.line, [0, 1, 2])
    assert.equal(g.stateFor('o').you, 'O')
    assert.equal(g.stateFor('o').invitedBy, 'peer')
  })

  it('detects a draw', () => {
    const g = new TicTacToe('x', 'o')
    g.accept('o')
    for (const [p, c] of [['x', 0], ['o', 1], ['x', 2], ['o', 4], ['x', 3], ['o', 5], ['x', 7], ['o', 6], ['x', 8]] as const) {
      assert.ok(g.move(p, c), `${p}@${c}`)
    }
    assert.equal(g.status, 'draw')
  })
})

describe('misc', () => {
  it('token bucket refills over time', () => {
    let now = 0
    const b = new TokenBucket(2, 1, () => now)
    assert.ok(b.take())
    assert.ok(b.take())
    assert.equal(b.take(), false)
    assert.equal(b.waitMs(), 1000)
    now = 1000
    assert.ok(b.take())
  })

  it('ipKey groups IPv6 by /64 and unwraps mapped IPv4', () => {
    assert.equal(ipKey('::ffff:10.0.0.1'), '10.0.0.1')
    assert.equal(ipKey('2401:4900:1c2a:1234:abcd::1'), '2401:4900:1c2a:1234::/64')
    assert.equal(ipKey('2401:4900:1c2a:1234:ffff:ffff:ffff:1'), '2401:4900:1c2a:1234::/64')
    assert.equal(ipKey('1.2.3.4'), '1.2.3.4')
  })

  it('clientIp trusts only the configured proxy header', () => {
    const req = (headers: Record<string, string>) =>
      ({ headers, socket: { remoteAddress: '10.0.0.5' } }) as unknown as IncomingMessage
    assert.equal(clientIp(req({ 'x-forwarded-for': '6.6.6.6' }), false, 'x-forwarded-for'), '10.0.0.5')
    // spoofed first hop is ignored; our proxy appended the real address last
    assert.equal(clientIp(req({ 'x-forwarded-for': '6.6.6.6, 1.2.3.4' }), true, 'x-forwarded-for'), '1.2.3.4')
    assert.equal(clientIp(req({ 'cf-connecting-ip': '6.6.6.6', 'x-forwarded-for': '1.2.3.4' }), true, 'x-forwarded-for'), '1.2.3.4')
    assert.equal(clientIp(req({ 'cf-connecting-ip': '5.5.5.5' }), true, 'cf-connecting-ip'), '5.5.5.5')
    assert.equal(clientIp(req({}), true, 'x-forwarded-for'), '10.0.0.5')
  })

  it('cleanSignal keeps only known fields', () => {
    assert.equal(cleanSignal({ e: 1, k: 'offer' }), null, 'offer needs sdp')
    assert.deepEqual(cleanSignal({ e: 1, k: 'offer', sdp: 'v=0', evil: 1 }), { e: 1, k: 'offer', sdp: 'v=0' })
    assert.deepEqual(cleanSignal({ e: 2, k: 'cand', c: { candidate: 'candidate:1', sdpMid: '0', sdpMLineIndex: 0, x: 1 } }), {
      e: 2,
      k: 'cand',
      c: { candidate: 'candidate:1', sdpMid: '0', sdpMLineIndex: 0 },
    })
    assert.equal(cleanSignal({ e: -1, k: 'bye' }), null)
    assert.equal(cleanSignal({ e: 1, k: 'nope' }), null)
    assert.ok(cleanSignal({ e: 2_000_000_000, k: 'bye' }))
    assert.equal(cleanSignal({ e: 2 ** 31, k: 'bye' }), null)
    assert.equal(cleanSignal({ e: 1, k: 'offer', sdp: 'x'.repeat(30_000) }), null)
  })

  it('sniffs image types by magic bytes', () => {
    const pad = Buffer.alloc(16)
    assert.equal(sniffImage(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), pad])), 'image/jpeg')
    assert.equal(sniffImage(Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), pad])), 'image/png')
    assert.equal(sniffImage(Buffer.concat([Buffer.from('GIF89a'), pad])), 'image/gif')
    assert.equal(sniffImage(Buffer.concat([Buffer.from('RIFF0000WEBP'), pad])), 'image/webp')
    assert.equal(sniffImage(Buffer.concat([Buffer.from('<svg onload=alert(1)>'), pad])), null)
  })

  it('normalises Cloudflare ICE responses (array or object)', () => {
    const arr = normalizeIceServers([{ urls: ['stun:a'] }, { urls: ['turn:b'], username: 'u', credential: 'c' }])
    assert.equal(arr.length, 2)
    const obj = normalizeIceServers({ urls: 'turn:x', username: 'u', credential: 'c' })
    assert.deepEqual(obj, [{ urls: ['turn:x'], username: 'u', credential: 'c' }])
    assert.deepEqual(normalizeIceServers(null), [])
  })
})

describe('google sign-in', () => {
  it('accepts a valid Google ID token and rejects forged / foreign / expired ones', async () => {
    resetGoogleKeyCache()
    const ok = await verifyGoogleIdToken(googleToken('12345'), [GOOGLE_CLIENT], fakeGoogleFetch)
    assert.deepEqual(ok, { sub: '12345' })
    const good = googleToken('12345')
    const [h, , sig] = good.split('.')
    const evilBody = Buffer.from(JSON.stringify({ iss: 'https://accounts.google.com', aud: GOOGLE_CLIENT, sub: 'attacker', exp: 9e9 })).toString('base64url')
    assert.equal(await verifyGoogleIdToken(`${h}.${evilBody}.${sig}`, [GOOGLE_CLIENT], fakeGoogleFetch), null, 'tampered payload')
    assert.equal(await verifyGoogleIdToken(googleToken('1', { aud: 'someone-else' }), [GOOGLE_CLIENT], fakeGoogleFetch), null, 'audience')
    assert.equal(await verifyGoogleIdToken(googleToken('1', { iss: 'evil.com' }), [GOOGLE_CLIENT], fakeGoogleFetch), null, 'issuer')
    assert.equal(await verifyGoogleIdToken(googleToken('1', { exp: 1000 }), [GOOGLE_CLIENT], fakeGoogleFetch), null, 'expired')
    assert.equal(await verifyGoogleIdToken(googleToken('1', {}, 'unknown-kid'), [GOOGLE_CLIENT], fakeGoogleFetch), null, 'kid')
    assert.equal(await verifyGoogleIdToken('not.a.jwt', [GOOGLE_CLIENT], fakeGoogleFetch), null)
    assert.equal(await verifyGoogleIdToken(googleToken('1'), [], fakeGoogleFetch), null, 'disabled')
  })
})

describe('storage cleanup', () => {
  it('drops old casual visitors but keeps people with friends, Google logins or bans', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'voxly-db-'))
    const db = new Store(dir)
    const now = Date.now()
    const DAY = 86_400_000
    const old = now - 40 * DAY
    const mk = (id: string, seen: number) => {
      db.createUser({ id, name: id, gender: 'x', country: 'IN', ipHash: '', now: seen })
    }
    mk('casual', old)
    mk('recent', now - 2 * DAY)
    mk('friendA', old)
    mk('friendB', old)
    mk('googler', old)
    mk('banned', old)
    db.addFriendship('friendA', 'friendB', old)
    db.setGoogle('googler', 'k1')
    db.ban('banned', now + DAY, 'x')
    db.cleanup(now, { messageMs: 14 * DAY, requestMs: 90 * DAY, friendMs: 90 * DAY, reportMs: 30 * DAY, userMs: 365 * DAY, casualUserMs: 30 * DAY, contactMs: 90 * DAY })
    const left = ['casual', 'recent', 'friendA', 'friendB', 'googler', 'banned'].filter((id) => db.getUser(id))
    assert.deepEqual(left, ['recent', 'friendA', 'friendB', 'googler', 'banned'])
    db.close()
    rmSync(dir, { recursive: true, force: true })
  })
})
