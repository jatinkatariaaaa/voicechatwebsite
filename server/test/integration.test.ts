import assert from 'node:assert/strict'
import { after, afterEach, beforeEach, describe, it } from 'node:test'
import { TestClient, cleanupDir, makeServer, pair, sleep, type TestServer } from './helpers'
import { GOOGLE_CLIENT, fakeGoogleFetch, googleToken } from './google-helpers'

let srv: TestServer
const clients: TestClient[] = []

async function connect(hello: Parameters<typeof TestClient.connect>[1] = {}, headers: Record<string, string> = {}) {
  const c = await TestClient.connect(srv.wsUrl, hello, headers)
  clients.push(c)
  return c
}

async function reconnect(c: TestClient, headers: Record<string, string> = {}) {
  return connect({ token: c.token }, headers)
}

beforeEach(async () => {
  srv = await makeServer()
})

afterEach(async () => {
  for (const c of clients.splice(0)) c.drop()
  await srv.close()
  cleanupDir(srv.dataDir)
})

after(() => {
  // node:test keeps the process alive while handles exist; make sure we exit.
  setTimeout(() => process.exit(process.exitCode ?? 0), 200).unref()
})

describe('identity', () => {
  it('creates an identity and restores it from the token', async () => {
    const a = await connect({ name: 'Riya', gender: 'f', country: 'IN' })
    assert.ok(a.id && a.token.startsWith(a.id + '.'))
    a.close()
    await a.closedPromise()
    const again = await reconnect(a)
    assert.equal(again.id, a.id)
  })

  it('ignores a forged token and creates a new identity', async () => {
    const a = await connect()
    const forged = await connect({ token: `${a.id}.forgedsignature` })
    assert.notEqual(forged.id, a.id)
  })

  it('requires the 18+ confirmation and the right protocol version', async () => {
    const c = await TestClient.open(srv.wsUrl)
    clients.push(c)
    c.send({ t: 'hello', v: 1, ageOk: false })
    assert.equal((await c.waitFor('error')).code, 'age_required')
    c.send({ t: 'hello', v: 999, ageOk: true })
    assert.equal((await c.waitFor('error')).code, 'version')
  })

  it('rejects messages before hello', async () => {
    const c = await TestClient.open(srv.wsUrl)
    clients.push(c)
    c.send({ t: 'find', prefs: { mode: 'voice' } } as { t: string })
    assert.equal((await c.waitFor('error')).code, 'auth')
  })

  it('updates the profile and validates names', async () => {
    const a = await connect()
    a.send({ t: 'profile', name: 'Aman K', gender: 'm' })
    const me = await a.waitFor('me')
    assert.equal(me.me.name, 'Aman K')
    assert.equal(me.me.gender, 'm')
    a.send({ t: 'profile', name: 'www.spam.com' })
    assert.equal((await a.waitFor('error')).ref, 'profile')
  })

  it('a second tab with the same identity replaces the first', async () => {
    const a = await connect()
    const tab2 = await reconnect(a)
    await a.waitFor('replaced')
    await a.closedPromise()
    assert.equal(tab2.id, a.id)
  })

  it('moves an identity to another device with a link code', async () => {
    const a = await connect({ name: 'Laptop' })
    a.send({ t: 'link_create' })
    const { code } = await a.waitFor('link_code')
    const phone = await connect({ link: code.toLowerCase() })
    assert.equal(phone.id, a.id)
    await a.waitFor('replaced')
    // codes are single use
    const c = await TestClient.open(srv.wsUrl)
    clients.push(c)
    c.send({ t: 'hello', v: 1, ageOk: true, link: code })
    assert.equal((await c.waitFor('error')).code, 'link_invalid')
  })
})

describe('matchmaking', () => {
  it('matches two users with roles, profiles and shared interests', async () => {
    const a = await connect({ name: 'Alpha', country: 'IN' })
    const b = await connect({ name: 'Bravo', country: 'US' })
    a.find({ interests: ['music', 'gaming'] })
    await a.waitFor('searching')
    b.find({ interests: ['#Gaming'] })
    const { room: ra } = await a.waitFor('matched')
    const { room: rb } = await b.waitFor('matched')
    assert.equal(ra.id, rb.id)
    assert.equal(ra.role, 'a')
    assert.equal(rb.role, 'b')
    assert.equal(ra.voice, true)
    assert.equal(ra.peer.name, 'Bravo')
    assert.equal(ra.peer.country, 'US')
    assert.equal(ra.peer.id, undefined, 'stranger ids are not revealed')
    assert.deepEqual(ra.shared, ['gaming'])
  })

  it('keeps voice and text queues apart', async () => {
    const a = await connect()
    const b = await connect()
    a.find({ mode: 'voice' })
    b.find({ mode: 'text' })
    assert.equal(await a.receives('matched', 300), false)
    const c = await connect()
    c.find({ mode: 'text' })
    const m = await c.waitFor('matched')
    assert.equal(m.room.mode, 'text')
    assert.equal(m.room.voice, false)
  })

  it('applies gender filters', async () => {
    const m = await connect({ gender: 'm' })
    const m2 = await connect({ gender: 'm' })
    const f = await connect({ gender: 'f' })
    m.find({ wantGender: 'f' })
    await m.waitFor('searching')
    m2.find()
    assert.equal(await m.receives('matched', 300), false)
    f.find()
    // f is matched with m (m wants f) or m2 (no filter); m waited longer so m gets f first
    const got = await f.waitFor('matched')
    assert.ok(got)
    assert.equal(await m.receives('matched', 500), true)
  })

  it('applies preferred and excluded countries', async () => {
    const a = await connect({ country: 'IN' })
    const pk = await connect({ country: 'PK' })
    const us = await connect({ country: 'US' })
    a.find({ countries: ['US'] })
    await a.waitFor('searching')
    pk.find()
    assert.equal(await a.receives('matched', 300), false)
    us.find({ excludeCountries: ['PK'] })
    assert.equal((await a.waitFor('matched')).room.peer.country, 'US')
  })

  it('falls back from interests to anyone after the wait', async () => {
    const a = await connect()
    const b = await connect()
    a.find({ interests: ['chess'] })
    await a.waitFor('searching')
    b.find({ interests: ['cars'] })
    assert.equal(await a.receives('matched', 250), false)
    const m = await a.waitFor('matched', undefined, 2500)
    assert.deepEqual(m.room.shared, [])
  })

  it('cancel removes you from the queue', async () => {
    const a = await connect()
    const b = await connect()
    a.find()
    await a.waitFor('searching')
    a.send({ t: 'cancel' })
    await a.waitFor('idle')
    b.find()
    assert.equal(await b.receives('matched', 400), false)
  })

  it('does not rematch the same pair right after a skip while others are around', async () => {
    const a = await connect()
    const b = await connect()
    const { ra } = await pair(a, b)
    a.find() // skip -> back in the queue
    await b.waitFor('room_end', (m) => m.r === ra.id && m.reason === 'skip')
    await a.waitFor('room_end', (m) => m.reason === 'self')
    b.find()
    assert.equal(await a.receives('matched', 250), false, 'not instantly rematched')
    const c = await connect()
    c.find()
    const mc = await c.waitFor('matched')
    assert.ok(mc)
    // The remaining one eventually rematches once the relax window passes.
  })

  it('rematches the same pair when nobody else is online (after relax window)', async () => {
    const a = await connect()
    const b = await connect()
    await pair(a, b)
    a.find()
    await b.waitFor('room_end')
    b.find()
    const m = await a.waitFor('matched', undefined, 2500)
    assert.ok(m)
  })

  it('blocked users are never matched', async () => {
    const a = await connect()
    const b = await connect()
    const { ra } = await pair(a, b)
    a.send({ t: 'block', r: ra.id })
    await a.waitFor('blocked')
    await b.waitFor('room_end', (m) => m.reason === 'left')
    a.find()
    await a.waitFor('searching')
    b.find()
    assert.equal(await a.receives('matched', 1200), false)
  })
})

describe('rooms', () => {
  it('relays WebRTC signals only to the peer and enforces roles', async () => {
    const a = await connect()
    const b = await connect()
    const outsider = await connect()
    const { ra } = await pair(a, b)
    a.send({ t: 'signal', r: ra.id, d: { e: 1, k: 'offer', sdp: 'v=0 offer' } })
    const sig = await b.waitFor('signal')
    assert.deepEqual(sig.d, { e: 1, k: 'offer', sdp: 'v=0 offer' })
    b.send({ t: 'signal', r: ra.id, d: { e: 1, k: 'answer', sdp: 'v=0 answer' } })
    assert.equal((await a.waitFor('signal')).d.k, 'answer')
    b.send({ t: 'signal', r: ra.id, d: { e: 1, k: 'cand', c: { candidate: 'candidate:x', sdpMid: '0', sdpMLineIndex: 0 } } })
    assert.equal((await a.waitFor('signal')).d.k, 'cand')
    // b may not send offers
    b.send({ t: 'signal', r: ra.id, d: { e: 2, k: 'offer', sdp: 'v=0' } })
    assert.equal((await b.waitFor('error')).ref, 'signal')
    // outsiders cannot inject into the room
    outsider.send({ t: 'signal', r: ra.id, d: { e: 9, k: 'cand', c: { candidate: 'evil' } } } as { t: string })
    assert.equal(await a.receives('signal', 300), false)
  })

  it('relays chat with ack, blocks links / spam and rate-limits floods', async () => {
    const a = await connect()
    const b = await connect()
    const { ra } = await pair(a, b, { mode: 'text' })
    a.send({ t: 'chat', r: ra.id, text: '  namaste 🙏  ', cid: 'c1' })
    const msg = await b.waitFor('chat')
    assert.equal(msg.text, 'namaste 🙏')
    assert.equal((await a.waitFor('chat_ack')).cid, 'c1')
    a.send({ t: 'chat', r: ra.id, text: 'join https://scam.example', cid: 'c2' })
    assert.equal((await a.waitFor('chat_rej', (m) => m.cid === 'c2')).reason, 'links')
    for (let i = 0; i < 4; i++) a.send({ t: 'chat', r: ra.id, text: 'same', cid: `s${i}` })
    assert.equal((await a.waitFor('chat_rej', (m) => m.cid === 's3')).reason, 'spam')
    for (let i = 0; i < 20; i++) a.send({ t: 'chat', r: ra.id, text: `msg ${i}`, cid: `f${i}` })
    assert.equal((await a.waitFor('chat_rej', (m) => m.reason === 'rate')).reason, 'rate')
    a.send({ t: 'chat', r: ra.id, text: 'x'.repeat(1001), cid: 'long' })
    assert.equal((await a.waitFor('chat_rej', (m) => m.cid === 'long')).reason, 'too_long')
  })

  it('typing indicators reach the peer', async () => {
    const a = await connect()
    const b = await connect()
    const { ra } = await pair(a, b, { mode: 'text' })
    a.send({ t: 'typing', r: ra.id })
    await b.waitFor('typing')
  })

  it('skip and end notify the peer with the right reason', async () => {
    const a = await connect()
    const b = await connect()
    const { ra } = await pair(a, b)
    a.send({ t: 'leave', r: ra.id, reason: 'end' })
    await a.waitFor('room_end', (m) => m.reason === 'self')
    await b.waitFor('room_end', (m) => m.reason === 'left')
    // leaving twice is harmless
    a.send({ t: 'leave', r: ra.id })
    await a.waitFor('room_end')
  })

  it('a dropped user can come back into the same chat (resume)', async () => {
    const a = await connect()
    const b = await connect()
    const { ra } = await pair(a, b, { mode: 'text' })
    a.drop()
    await b.waitFor('peer_away', (m) => m.r === ra.id)
    b.send({ t: 'chat', r: ra.id, text: 'are you there?', cid: 'q' })
    await sleep(100)
    const back = await reconnect(a)
    const welcome = back // welcome already consumed by connect(); check room via a fresh welcome
    void welcome
    const msg = await back.waitFor('chat')
    assert.equal(msg.text, 'are you there?', 'messages sent while away are delivered on resume')
    await b.waitFor('peer_back', (m) => m.r === ra.id)
  })

  it('welcome carries the live room after a reconnect', async () => {
    const a = await connect()
    const b = await connect()
    const { ra } = await pair(a, b)
    a.drop()
    await b.waitFor('peer_away')
    const c = await TestClient.open(srv.wsUrl)
    clients.push(c)
    c.send({ t: 'hello', v: 1, ageOk: true, token: a.token })
    const w = await c.waitFor('welcome')
    assert.equal(w.room?.id, ra.id)
    assert.equal(w.room?.role, 'a')
    assert.equal(w.room?.voice, true)
  })

  it('ends the chat when the dropped user does not come back', async () => {
    const a = await connect()
    const b = await connect()
    await pair(a, b)
    a.drop()
    await b.waitFor('peer_away')
    const end = await b.waitFor('room_end', undefined, 3000)
    assert.equal(end.reason, 'disconnect')
  })

  it('a page close (bye) uses the short grace period', async () => {
    const a = await connect()
    const b = await connect()
    await pair(a, b)
    a.send({ t: 'bye' })
    await sleep(30)
    a.drop()
    const t0 = Date.now()
    await b.waitFor('room_end', (m) => m.reason === 'disconnect', 3000)
    assert.ok(Date.now() - t0 < 650, 'bye grace should be shorter than the normal grace')
  })

  it('text chat can be upgraded to a voice call and back', async () => {
    const a = await connect()
    const b = await connect()
    const { ra } = await pair(a, b, { mode: 'text' })
    a.send({ t: 'call_req', r: ra.id })
    await b.waitFor('call_req')
    b.send({ t: 'call_res', r: ra.id, accept: false })
    assert.equal((await a.waitFor('call_res')).accept, false)
    a.send({ t: 'call_req', r: ra.id })
    await b.waitFor('call_req')
    b.send({ t: 'call_res', r: ra.id, accept: true })
    assert.equal((await a.waitFor('voice')).on, true)
    assert.equal((await b.waitFor('voice')).on, true)
    a.send({ t: 'signal', r: ra.id, d: { e: 1, k: 'offer', sdp: 'v=0' } })
    await b.waitFor('signal')
    b.send({ t: 'call_stop', r: ra.id })
    assert.equal((await a.waitFor('voice')).on, false)
  })

  it('plays tic-tac-toe with server-validated moves', async () => {
    const a = await connect()
    const b = await connect()
    const { ra } = await pair(a, b, { mode: 'text' })
    a.send({ t: 'game', r: ra.id, op: 'invite' })
    assert.equal((await b.waitFor('game')).state?.status, 'invited')
    await a.waitFor('game')
    b.send({ t: 'game', r: ra.id, op: 'accept' })
    await a.waitFor('game', (m) => m.state?.status === 'playing')
    await b.waitFor('game', (m) => m.state?.status === 'playing')
    const moves: [TestClient, number][] = [[a, 0], [b, 3], [a, 1], [b, 4], [a, 2]]
    for (const [who, cell] of moves) {
      who.send({ t: 'game', r: ra.id, op: 'move', cell })
      await a.waitFor('game')
      await b.waitFor('game')
    }
    b.send({ t: 'game', r: ra.id, op: 'move', cell: 8 })
    assert.equal(await a.receives('game', 200), false, 'moves after the game ended are ignored')
    a.send({ t: 'game', r: ra.id, op: 'invite' })
    const fresh = await b.waitFor('game')
    assert.equal(fresh.state?.status, 'invited')
  })
})

describe('friends', () => {
  async function befriend(a: TestClient, b: TestClient) {
    const { ra } = await pair(a, b, { mode: 'text' })
    a.send({ t: 'friend_req', r: ra.id, msg: 'nice talking!' })
    const req = await b.waitFor('friend_req')
    assert.equal(req.req.msg, 'nice talking!')
    assert.equal(req.req.id, a.id)
    await a.waitFor('friend_req_sent')
    b.send({ t: 'friend_req', r: ra.id })
    const fa = await a.waitFor('friend_added')
    const fb = await b.waitFor('friend_added')
    assert.equal(fa.friend.id, b.id)
    assert.equal(fb.friend.id, a.id)
    return ra
  }

  it('mutual add-friend during a chat makes friends; DMs work online and offline', async () => {
    const a = await connect({ name: 'Asha' })
    const b = await connect({ name: 'Bilal' })
    await befriend(a, b)
    a.send({ t: 'dm', to: b.id, text: 'hi friend', cid: 'd1' })
    const ack = await a.waitFor('dm_ack')
    assert.equal(ack.cid, 'd1')
    assert.equal((await b.waitFor('dm')).msg.text, 'hi friend')

    // offline delivery: b leaves, a writes, b comes back
    b.close()
    await b.closedPromise()
    await a.waitFor('presence', (m) => m.id === b.id && !m.online, 2000)
    a.send({ t: 'dm', to: b.id, text: 'missed you', cid: 'd2' })
    await a.waitFor('dm_ack')
    const b2 = await TestClient.open(srv.wsUrl)
    clients.push(b2)
    b2.send({ t: 'hello', v: 1, ageOk: true, token: b.token })
    const w = await b2.waitFor('welcome')
    const friend = w.friends.find((f) => f.id === a.id)
    assert.ok(friend)
    assert.equal(friend.online, true)
    assert.equal(friend.unread, 2)
    await a.waitFor('presence', (m) => m.id === b.id && m.online)
    b2.send({ t: 'dm_history', with: a.id })
    const hist = await b2.waitFor('dm_history')
    assert.deepEqual(hist.msgs.map((m) => m.text), ['hi friend', 'missed you'])
    b2.send({ t: 'dm_read', with: a.id })
    await sleep(50)
    const b3 = await reconnect(b)
    void b3
  })

  it('a pending request can be accepted after the chat ended', async () => {
    const a = await connect()
    const b = await connect()
    const { ra } = await pair(a, b, { mode: 'text' })
    a.send({ t: 'friend_req', r: ra.id })
    await b.waitFor('friend_req')
    b.send({ t: 'leave', r: ra.id })
    await a.waitFor('room_end')
    b.send({ t: 'friend_accept', id: a.id })
    assert.equal((await a.waitFor('friend_added')).friend.id, b.id)
    assert.equal((await b.waitFor('friend_added')).friend.id, a.id)
  })

  it('requests show up in welcome and can be declined / cancelled', async () => {
    const a = await connect()
    const b = await connect()
    const { ra } = await pair(a, b, { mode: 'text' })
    a.send({ t: 'friend_req', r: ra.id })
    await b.waitFor('friend_req')
    const b2 = await reconnect(b)
    // reconnect consumed the welcome; open a raw one to inspect it
    void b2
    const raw = await TestClient.open(srv.wsUrl)
    clients.push(raw)
    raw.send({ t: 'hello', v: 1, ageOk: true, token: b.token })
    const w = await raw.waitFor('welcome')
    assert.equal(w.requests.find((r) => r.id === a.id)?.dir, 'in')
    raw.send({ t: 'friend_decline', id: a.id })
    await raw.waitFor('friend_req_gone')
  })

  it('friend calls ring, can be declined, accepted and time out', async () => {
    const a = await connect()
    const b = await connect()
    const ra = await befriend(a, b)
    a.send({ t: 'leave', r: ra.id })
    await b.waitFor('room_end')

    a.send({ t: 'ring', to: b.id })
    const out = await a.waitFor('ring_out')
    const inc = await b.waitFor('ring_in')
    assert.equal(inc.id, out.id)
    assert.equal(inc.from.id, a.id)
    b.send({ t: 'ring_answer', id: inc.id, accept: false })
    assert.equal((await a.waitFor('ring_end')).reason, 'declined')

    a.send({ t: 'ring', to: b.id })
    const inc2 = await b.waitFor('ring_in')
    b.send({ t: 'ring_answer', id: inc2.id, accept: true })
    await a.waitFor('ring_end', (m) => m.reason === 'accepted')
    await b.waitFor('ring_end', (m) => m.reason === 'accepted')
    const ma = await a.waitFor('matched')
    const mb = await b.waitFor('matched')
    assert.equal(ma.room.kind, 'friend')
    assert.equal(ma.room.role, 'a')
    assert.equal(mb.room.role, 'b')
    assert.equal(ma.room.peer.id, b.id, 'friends see each other ids')
    assert.equal(ma.room.isFriend, true)
    a.send({ t: 'leave', r: ma.room.id })
    await b.waitFor('room_end')

    a.send({ t: 'ring', to: b.id })
    await b.waitFor('ring_in')
    assert.equal((await a.waitFor('ring_end', undefined, 2500)).reason, 'timeout')
  })

  it('cannot ring or DM non-friends', async () => {
    const a = await connect()
    const b = await connect()
    a.send({ t: 'ring', to: b.id })
    assert.equal((await a.waitFor('ring_end')).reason, 'not_friends')
    a.send({ t: 'dm', to: b.id, text: 'hey', cid: 'x' })
    assert.equal((await a.waitFor('dm_rej')).reason, 'not_friends')
  })

  it('removing or blocking a friend ends the friendship on both sides', async () => {
    const a = await connect()
    const b = await connect()
    const c = await connect()
    await befriend(a, b)
    a.send({ t: 'friend_remove', id: b.id })
    assert.equal((await b.waitFor('friend_removed')).id, a.id)
    assert.equal((await a.waitFor('friend_removed')).id, b.id)
    a.send({ t: 'dm', to: b.id, text: 'still friends?', cid: 'z' })
    assert.equal((await a.waitFor('dm_rej')).reason, 'not_friends')

    const ra = await befriend(a, c)
    a.send({ t: 'leave', r: ra.id })
    await c.waitFor('room_end')
    a.send({ t: 'block', id: c.id })
    await a.waitFor('blocked', (m) => m.id === c.id)
    assert.equal((await c.waitFor('friend_removed')).id, a.id)
    a.send({ t: 'blocks' })
    const list = await a.waitFor('blocks')
    assert.deepEqual(list.list.map((x) => x.id), [c.id])
    a.send({ t: 'unblock', id: c.id })
    assert.deepEqual((await a.waitFor('blocks')).list, [])
  })
})

describe('moderation', () => {
  it('a report blocks the user for the reporter and ends the chat', async () => {
    const a = await connect()
    const b = await connect()
    const { ra } = await pair(a, b)
    a.send({ t: 'report', r: ra.id, reason: 'harassment', details: 'rude' })
    await a.waitFor('report_ok')
    await a.waitFor('blocked')
    await b.waitFor('room_end', (m) => m.reason === 'left')
  })

  it('reports still work right after the stranger skipped', async () => {
    const a = await connect()
    const b = await connect()
    const { ra } = await pair(a, b)
    b.find() // skips away
    await a.waitFor('room_end', (m) => m.reason === 'skip')
    a.send({ t: 'report', r: ra.id, reason: 'sexual' })
    await a.waitFor('report_ok')
  })

  it('auto-bans after reports from several different people', async () => {
    const xff = (ip: string) => ({ 'X-Forwarded-For': ip })
    await srv.close()
    cleanupDir(srv.dataDir)
    srv = await makeServer({ trustProxy: true, autobanReports: 3 })
    const bad = await connect({}, xff('9.9.9.9'))
    for (const ip of ['1.1.1.1', '2.2.2.2', '3.3.3.3']) {
      const victim = await connect({}, xff(ip))
      const { ra } = await pair(victim, bad)
      victim.send({ t: 'report', r: ra.id, reason: 'harassment' })
      await victim.waitFor('report_ok')
      if (ip !== '3.3.3.3') await bad.waitFor('room_end')
    }
    const banned = await bad.waitFor('banned')
    assert.ok(banned.until > Date.now())
    await bad.closedPromise()
    // the identity stays banned
    const again = await TestClient.open(srv.wsUrl, xff('9.9.9.9'))
    clients.push(again)
    again.send({ t: 'hello', v: 1, ageOk: true, token: bad.token })
    await again.waitFor('banned')
    // and the network cannot mint a fresh identity right away
    const fresh = await TestClient.open(srv.wsUrl, xff('9.9.9.9'))
    clients.push(fresh)
    fresh.send({ t: 'hello', v: 1, ageOk: true })
    await fresh.waitFor('banned')
  })

  it('several reports from one person (one network) do not ban anyone', async () => {
    const a = await connect()
    const victim = await connect()
    for (let i = 0; i < 3; i++) {
      const reporter = await connect()
      const { ra } = await pair(reporter, victim)
      reporter.send({ t: 'report', r: ra.id, reason: 'spam' })
      await reporter.waitFor('report_ok')
      await victim.waitFor('room_end')
    }
    assert.equal(await victim.receives('banned', 300), false)
    void a
  })

  it('limits connections and new identities per network', async () => {
    await srv.close()
    cleanupDir(srv.dataDir)
    srv = await makeServer({ maxConnectionsPerIp: 2, newIdentitiesPerIp: 2 })
    await connect()
    await connect()
    await assert.rejects(TestClient.open(srv.wsUrl), /429/)
  })

  it('rejects origins that are not allowed', async () => {
    await srv.close()
    cleanupDir(srv.dataDir)
    srv = await makeServer({ allowedOrigins: ['https://voxly.example'] })
    await assert.rejects(TestClient.open(srv.wsUrl, { Origin: 'https://evil.example' }), /403/)
    const ok = await TestClient.connect(srv.wsUrl, {}, { Origin: 'https://voxly.example' })
    clients.push(ok)
  })

  it('cuts off clients that flood the server', async () => {
    const a = await connect()
    for (let i = 0; i < 150; i++) a.send({ t: 'typing', r: 'x' })
    assert.equal((await a.waitFor('error', (m) => m.code === 'rate_limited')).code, 'rate_limited')
  })
})

describe('http', () => {
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, 7)])

  it('serves health and public stats', async () => {
    await connect()
    const health = (await (await fetch(srv.url + '/health')).json()) as { ok: boolean }
    assert.equal(health.ok, true)
    const res = await fetch(srv.url + '/stats')
    assert.equal(res.headers.get('access-control-allow-origin'), '*')
    const stats = (await res.json()) as { online: number }
    assert.equal(stats.online, 1)
  })

  it('uploads an image into a chat and serves it', async () => {
    const a = await connect()
    const b = await connect()
    const { ra } = await pair(a, b, { mode: 'text' })
    const res = await fetch(srv.url + '/upload', {
      method: 'POST',
      headers: { Authorization: `Bearer ${a.token}`, 'X-Room': ra.id, 'Content-Type': 'image/jpeg' },
      body: jpeg,
    })
    assert.equal(res.status, 200)
    const body = (await res.json()) as { url: string }
    const msg = await b.waitFor('chat')
    assert.equal(msg.img, body.url)
    const img = await fetch(srv.url + body.url)
    assert.equal(img.status, 200)
    assert.equal(img.headers.get('content-type'), 'image/jpeg')
    assert.equal(img.headers.get('x-content-type-options'), 'nosniff')
    assert.deepEqual(Buffer.from(await img.arrayBuffer()), jpeg)
  })

  it('rejects uploads that are not images, too big, unauthenticated or outside your chat', async () => {
    const a = await connect()
    const b = await connect()
    const { ra } = await pair(a, b, { mode: 'text' })
    const post = (headers: Record<string, string>, body: Buffer) =>
      fetch(srv.url + '/upload', { method: 'POST', headers, body })
    assert.equal((await post({ Authorization: `Bearer ${a.token}`, 'X-Room': ra.id }, Buffer.from('<svg>hello</svg>'.padEnd(50)))).status, 415)
    assert.equal((await post({ Authorization: `Bearer ${a.token}`, 'X-Room': ra.id }, Buffer.alloc(4 * 1024 * 1024))).status, 413)
    assert.equal((await post({ Authorization: 'Bearer nope', 'X-Room': ra.id }, jpeg)).status, 401)
    assert.equal((await post({ Authorization: `Bearer ${a.token}`, 'X-Room': 'someone-elses-room' }, jpeg)).status, 403)
    assert.equal((await post({ Authorization: `Bearer ${a.token}`, 'X-To': b.id }, jpeg)).status, 403, 'not friends')
  })

  it('admin API requires the token and can ban / unban', async () => {
    await srv.close()
    cleanupDir(srv.dataDir)
    srv = await makeServer({ adminToken: 'admin-secret-token' })
    const a = await connect()
    assert.equal((await fetch(srv.url + '/admin/stats')).status, 401)
    const auth = { Authorization: 'Bearer admin-secret-token' }
    const stats = (await (await fetch(srv.url + '/admin/stats', { headers: auth })).json()) as { online: number }
    assert.equal(stats.online, 1)
    const ban = await fetch(srv.url + '/admin/ban', {
      method: 'POST',
      headers: { ...auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: a.id, hours: 1, reason: 'test' }),
    })
    assert.equal(ban.status, 200)
    await a.waitFor('banned')
    await fetch(srv.url + '/admin/unban', { method: 'POST', headers: auth, body: JSON.stringify({ userId: a.id }) })
    const back = await reconnect(a)
    assert.equal(back.id, a.id)
    const reports = (await (await fetch(srv.url + '/admin/reports', { headers: auth })).json()) as { reports: unknown[] }
    assert.ok(Array.isArray(reports.reports))
  })

  it('contact form: validates, stores, rate-limits, and the owner can read and manage messages', async () => {
    await srv.close()
    cleanupDir(srv.dataDir)
    const site = 'https://voxly.example'
    srv = await makeServer({ adminToken: 'admin-secret-token', allowedOrigins: [site] })
    const send = (body: unknown, origin = site) =>
      fetch(srv.url + '/contact', {
        method: 'POST',
        headers: { Origin: origin, 'Content-Type': 'application/json' },
        body: typeof body === 'string' ? body : JSON.stringify(body),
      })
    const good = {
      name: '  Asha  ',
      email: 'asha@example.com',
      topic: 'feedback',
      message: 'Love the voice quality!\r\nCould you add a dark mode?',
      voxlyId: 'abcdefghijklmnop1234',
    }

    // Other websites cannot post; broken or invalid input is rejected with the field name.
    assert.equal((await send(good, 'https://evil.example')).status, 403)
    assert.equal((await send('{nope')).status, 400)
    const bad = await send({ ...good, email: 'not-an-email' })
    assert.equal(bad.status, 400)
    assert.equal(((await bad.json()) as { field: string }).field, 'email')
    assert.equal((await send({ ...good, topic: 'free-money' })).status, 400)
    assert.equal((await send({ ...good, message: 'hi' })).status, 400)
    assert.equal((await send({ ...good, message: 'x'.repeat(4001) })).status, 400)

    // Accepted, with CORS for the website; the honeypot "succeeds" but stores nothing.
    const ok = await send(good)
    assert.equal(ok.status, 200)
    assert.equal(ok.headers.get('access-control-allow-origin'), site)
    assert.equal((await send({ ...good, website: 'http://spam.example' })).status, 200)

    const auth = { Authorization: 'Bearer admin-secret-token', Origin: site }
    assert.equal((await fetch(srv.url + '/admin/contact')).status, 401)
    const denied = await fetch(srv.url + '/admin/contact', { headers: { Origin: site } })
    assert.equal(denied.status, 401)
    assert.equal(denied.headers.get('access-control-allow-origin'), site, 'the dashboard can read auth errors')
    const list = async () => {
      const res = await fetch(srv.url + '/admin/contact', { headers: auth })
      assert.equal(res.headers.get('access-control-allow-origin'), site)
      return ((await res.json()) as { messages: { id: number; name: string; message: string; voxly_id: string; handled_at: number | null }[] }).messages
    }
    const [msg, ...rest] = await list()
    assert.equal(rest.length, 0, 'honeypot submissions are not stored')
    assert.equal(msg.name, 'Asha')
    assert.equal(msg.message, 'Love the voice quality!\nCould you add a dark mode?')
    assert.equal(msg.voxly_id, 'abcdefghijklmnop1234')
    assert.equal(msg.handled_at, null)
    const stats = (await (await fetch(srv.url + '/admin/stats', { headers: auth })).json()) as { db: { contactsOpen: number } }
    assert.equal(stats.db.contactsOpen, 1)

    const post = (path: string, body: unknown) =>
      fetch(srv.url + path, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    assert.equal((await post('/admin/contact/handled', { id: msg.id })).status, 200)
    assert.ok((await list())[0].handled_at)
    assert.equal((await post('/admin/contact/handled', { id: msg.id, handled: false })).status, 200)
    assert.equal((await list())[0].handled_at, null)
    assert.equal((await post('/admin/contact/delete', { id: msg.id })).status, 200)
    assert.equal((await post('/admin/contact/delete', { id: msg.id })).status, 404)
    assert.equal((await post('/admin/contact/delete', { id: 'x' })).status, 400)
    assert.equal((await list()).length, 0)

    // One network gets a handful of messages per hour.
    let limited = 0
    for (let i = 0; i < 8; i++) if ((await send(good)).status === 429) limited++
    assert.equal(limited, 3, '1 earlier + 5 more allowed, then rate limited')
  })
})

describe('restart', () => {
  it('chats in progress survive a server restart', async () => {
    const a = await connect()
    const b = await connect()
    const { ra } = await pair(a, b)
    const dataDir = srv.dataDir
    const port = srv.port
    for (const c of clients) c.drop()
    clients.length = 0
    await srv.close()
    srv = await makeServer({ port }, { dataDir })
    const a2 = await TestClient.open(srv.wsUrl)
    clients.push(a2)
    a2.send({ t: 'hello', v: 1, ageOk: true, token: a.token })
    const wa = await a2.waitFor('welcome')
    assert.equal(wa.room?.id, ra.id)
    assert.equal(wa.room?.peerAway, true)
    const b2 = await TestClient.open(srv.wsUrl)
    clients.push(b2)
    b2.send({ t: 'hello', v: 1, ageOk: true, token: b.token })
    const wb = await b2.waitFor('welcome')
    assert.equal(wb.room?.id, ra.id)
    await a2.waitFor('peer_back')
    a2.send({ t: 'chat', r: ra.id, text: 'still here', cid: '1' })
    assert.equal((await b2.waitFor('chat')).text, 'still here')
  })
})

describe('spam heuristics', () => {
  it('lets people greet every new stranger but stops copy-paste promo spam', async () => {
    const spammer = await connect()
    const promo = 'follow my insta for free followers now pls'
    let rejected = false
    for (let i = 0; i < 5; i++) {
      const other = await connect()
      const { ra } = await pair(spammer, other, { mode: 'text' })
      spammer.send({ t: 'chat', r: ra.id, text: 'hi', cid: `hi${i}` })
      await spammer.waitFor('chat_ack', (m) => m.cid === `hi${i}`)
      spammer.send({ t: 'chat', r: ra.id, text: promo, cid: `p${i}` })
      const res = await Promise.race([
        spammer.waitFor('chat_ack', (m) => m.cid === `p${i}`).then(() => 'ok'),
        spammer.waitFor('chat_rej', (m) => m.cid === `p${i}`).then((m) => m.reason),
      ])
      if (res === 'spam') rejected = true
      spammer.send({ t: 'leave', r: ra.id })
      await other.waitFor('room_end')
      await spammer.waitFor('room_end')
    }
    assert.equal(rejected, true)
  })
})

describe('google sign-in', () => {
  it('saves the identity to Google and restores it (with friends) on another device', async () => {
    await srv.close()
    cleanupDir(srv.dataDir)
    srv = await makeServer({ googleClientIds: [GOOGLE_CLIENT] }, { fetchImpl: fakeGoogleFetch })
    const laptop = await connect({ name: 'Laptop' })
    const friend = await connect({ name: 'Buddy' })
    const { ra } = await pair(laptop, friend, { mode: 'text' })
    laptop.send({ t: 'friend_req', r: ra.id })
    await friend.waitFor('friend_req')
    friend.send({ t: 'friend_req', r: ra.id })
    await laptop.waitFor('friend_added')

    laptop.send({ t: 'google', credential: googleToken('g-user-1') })
    const me = await laptop.waitFor('me')
    assert.equal(me.me.linked, true)

    // brand-new browser: anonymous identity first, then Google sign-in
    const phone = await connect({ name: 'Phone' })
    assert.notEqual(phone.id, laptop.id)
    phone.send({ t: 'google', credential: googleToken('g-user-1') })
    const sw = await phone.waitFor('switch')
    const restored = await TestClient.open(srv.wsUrl)
    clients.push(restored)
    restored.send({ t: 'hello', v: 1, ageOk: true, token: sw.token })
    const w = await restored.waitFor('welcome')
    assert.equal(w.me.id, laptop.id, 'same identity as the laptop')
    assert.equal(w.me.linked, true)
    assert.deepEqual(w.friends.map((f) => f.id), [friend.id], 'friends came along')

    // a forged credential is refused
    restored.send({ t: 'google', credential: googleToken('x', { aud: 'other-app' }) })
    assert.equal((await restored.waitFor('error')).ref, 'google')
  })

  it('is refused when not configured', async () => {
    const a = await connect()
    a.send({ t: 'google', credential: 'whatever' })
    assert.equal((await a.waitFor('error')).ref, 'google')
  })
})
