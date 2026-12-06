# Prototype audit and test results

This page records what was wrong with the original prototype (Supabase Realtime + Next.js API
routes), why it could not reach 1,000 concurrent users for free, what replaced it, and how the new
version was tested.

## 1. Problems found in the prototype

### Blockers (voice / matchmaking did not work reliably)

| # | Problem | Effect for users |
|---|---|---|
| 1 | `lib/supabase/admin.ts` read `process.env.SUPABASE_URL`, but `.env.example` and `SETUP.md` only define `NEXT_PUBLIC_SUPABASE_URL`. | Every API route (`/api/match`, `/api/upload`, …) throws “supabaseUrl is required” → nobody can ever be matched in production. |
| 2 | WebRTC offer sent as soon as the caller’s mic was ready; the answerer’s `handleSignal` dropped every signal while its peer connection did not exist yet (e.g. while the mic permission prompt was open). Supabase broadcast has no buffering for late subscribers either. | Call stuck on “Connecting…” forever — very common on first use. |
| 3 | Only Google STUN, no TURN server. | 10–30 % of calls (mobile data behind carrier-grade NAT, symmetric NAT, office Wi-Fi) can never connect. |
| 4 | Race in matchmaking: a waiting user could be claimed by someone else while its own 10-second heartbeat claimed a third user. | Two rooms for one person; the other partner waits alone forever. |
| 5 | Supabase **Free** Realtime limits: 200 concurrent connections, 100 messages/s, 20 presence messages/s, 2 M messages/month. Every landing-page visitor also held a Realtime connection (online counter via presence), and presence fan-out grows with the square of the users. | Hard ceiling far below 1,000 users; clients get disconnected and the project can be suspended. |
| 6 | Nothing detected a partner closing the tab or losing internet (only explicit Skip/End sent “peer-left”). | The other person stays on “Call connected” in silence. |
| 7 | `await new Promise(... channel.subscribe(status === 'SUBSCRIBED'))` never resolved when the subscription failed (e.g. connection limit). | Stuck on “Finding you a partner…” with no error. |
| 8 | No reconnection / ICE restart. | A Wi-Fi ↔ 4G switch or a short drop ended the call permanently. |

### Security and privacy

| # | Problem |
|---|---|
| 9 | The session id was the only “authentication”, and it was public: the `lobby` presence channel listed every online user’s id, and the partner’s id was sent to the other side. With someone’s id you could subscribe to `user:<id>` (learn their next room ids), join `room:<id>` to read their chats or inject fake WebRTC signals, end their rooms and cancel their searches through the API. |
| 10 | A partner could send any URL as an “image” → tracking pixel that leaks your IP, or links to anything. |
| 11 | No rate limiting on any endpoint (spam matchmaking, unlimited uploads → storage bill). |
| 12 | Uploaded photos were kept forever in a public bucket (the FAQ said nothing is stored) and the file type was trusted from the browser. |
| 13 | Reports were saved but nothing ever acted on them (the FAQ promised repeat offenders get blocked). |

### Smoothness / performance

| # | Problem |
|---|---|
| 14 | The “is speaking” indicator called `setState` ~60×/second (requestAnimationFrame) → constant re-renders, battery drain on phones. |
| 15 | A new `AudioContext` per remote track, previous ones never closed → leaks; browsers cap the number of contexts. |
| 16 | `getUserMedia` on every new match → repeated permission prompts on some browsers and slower connects. |
| 17 | Remote audio started with `new Audio().play()` outside a user gesture and errors were swallowed → silent calls on iOS with no hint. |
| 18 | The “Retry” button on the error screen called `router.refresh()`, which does not reset the client state machine — it did nothing. |
| 19 | `next.config.mjs` had `typescript.ignoreBuildErrors: true`, so type errors shipped silently. |

## 2. What replaced it

- **One realtime server** (`server/`, Node.js + `ws`, ~3,500 lines of TypeScript) instead of Supabase Realtime +
  serverless routes. Single process, all matchmaking state in memory → no races (Node is
  single-threaded) and no per-message billing. SQLite (built into Node 22) stores identities,
  friendships, friend messages (14 days), blocks, reports and bans. Live chats are also snapshotted
  so a restart/deploy does not end them.
- **Signed anonymous identities**: the server issues `userId.HMAC` tokens. Strangers never see each
  other’s ids; every room action is checked against room membership on the server.
- **Signaling that cannot lose messages**: per-socket ordering + an ordered promise chain in the
  client; offers only from role `a`; random per-connection epochs so stale candidates are ignored.
- **TURN**: coturn with per-user time-limited credentials and/or Cloudflare TURN.
- **Reconnect everywhere**: heartbeats on both sides, exponential backoff, instant retry when the
  network/tab comes back, 20 s grace period to come back into the same chat (8 s after a page close),
  ICE restart → full renegotiation → “failed” only after 5 attempts.
- **Mobile audio**: the microphone is opened once (inside the Start tap) and reused; one hidden audio
  element unlocked inside the gesture; a “Tap to hear” button if the browser still blocks playback;
  one shared AudioContext; meters sampled at 150 ms and only re-render on change.
- **Moderation**: report reasons incl. under-18, report ⇒ block, auto-ban when several *different*
  people (distinct identities **and** networks) report within an hour (1 → 7 → 30 days), new-identity
  limit per network during a ban, link filter + copy-paste spam detection with strangers, token-bucket
  rate limits per user, connection limits per network, optional Turnstile and photo moderation.
- **Photos**: resized in the browser, size-limited, type detected from the file bytes, served with
  `nosniff`/CSP, deleted after 2 hours (chat) or 14 days (friend messages); only same-server image
  URLs are rendered.

## 3. Test results

### Server unit + integration tests — `pnpm --dir server test`

72 tests, all passing. Integration tests start a real server and drive it with real WebSocket clients:
identity/token forgery, 18+ gate, protocol version, multi-tab takeover, device link codes,
voice/text queues, gender filters, preferred/excluded countries, interest fallback, cancel, rematch
cooldown, blocking, signal relay + role enforcement + outsider injection, chat ack/links/spam/rate
limits, typing, skip/end reasons, resume after drop, expiry after grace, short grace after page close,
text→voice upgrade, tic-tac-toe, mutual friends, offline DMs + unread counts + history, pending
requests, friend calls (decline/accept/timeout), unfriend/block/unblock, reports after the partner
left, auto-ban across networks (and *no* ban from one person with many accounts), per-IP limits,
origin allow-list, flood cut-off, uploads (type/size/auth/room checks), admin API, chats surviving a
server restart, storage cleanup, Google sign-in (forged/expired/foreign tokens rejected, identity restored on a
second device with friends).

### Load test — `pnpm --dir server load -- --clients 2500 --duration 60`

Simulated users connect, match (voice), exchange an SDP offer/answer (~2.5 KB each) plus 12 ICE
candidates, chat every 1.6 s and skip after 3–9 s, for 60 s. Server on one CPU core:

| Users | Matches | Signals relayed | Errors / drops | Match latency p50 / p95 / p99 / max | Server CPU | Server RAM |
|---|---|---|---|---|---|---|
| 1,500 | 13,610 | 95,270 | 0 / 0 | 1 / 17 / 32 / 279 ms | 18.5 % of 1 core | 111 MB |
| 2,500 | 30,238 | 211,617 | 0 / 0 | 1 / 11 / 22 / 76 ms | 27.7 % of 1 core | 122 MB |

(The only non-zero counter was `not_in_room` for chat messages sent a few milliseconds after the
partner had already skipped — expected and harmless.)

### Browser end-to-end — `node e2e/voice-e2e.cjs`

Headless Chromium users with a fake microphone, real WebRTC, through the real UI. 20/20 passed
against local processes. The 18 older scenarios (all except 1 and 19) also passed against the
**production Docker stack** (`deploy/`: Caddy HTTPS + server container + coturn):

1. first visit stays offline (no server connection) until the call button is tapped
2. two users matched into the same voice room
3. WebRTC connects on both sides
4. audio bytes flow in both directions
5. each side hears the other (remote level > 0)
6. text chat during a voice call
7. mute
8. signaling socket drop → partner sees “dropped”, then “back”; the call never stopped
9. page refresh → back in the same call, audio flowing again
10. server restart (deploy) mid-call → both clients back in < 0.7 s, call and chat continue
11. mutual add-friend during the chat
12. tic-tac-toe
13. skip ends the chat for the partner
14. friend direct message
15. call a friend → accept → voice connects
16. text chat → upgrade to a voice call
17. links blocked with strangers
18. report ends the chat
19. the home page button (`/chat?go=1`) starts searching straight away
20. **relay-only call through TURN** (strict-NAT simulation) → connected via `relay`, audio flowing

## 4. Known limits / next steps

- One realtime process holds everything; it comfortably serves several thousand concurrent users.
  Far beyond that, run one server per region or move matchmaking state to Redis.
- Gender is self-declared (AirTALK estimates it from the voice with paid AI); real-time voice
  moderation is not included (no free option).
- Premium features (priority matching, ads/ad-free) are not built yet.
- Mobile Safari autoplay rules are handled with the in-gesture unlock + “Tap to hear”, but should be
  checked on a real iPhone before launch, together with a two-phone test on mobile data.
