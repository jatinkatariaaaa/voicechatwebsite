# Voxly — random voice & text chat

Talk to strangers by voice or text, make friends, call them again. Anonymous, free, no signup.

- **Website**: Next.js 16 + React 19 + Tailwind 4 — deploy on Vercel (or the same VM, see below).
  Pages: home, about, safety, blog, contact, privacy, terms; the chat app at `/chat`; an owner
  dashboard at `/admin` (contact messages, reports, bans).
- **Realtime server** (`server/`): one small Node.js process — matchmaking, WebRTC signaling,
  chat relay, friends, direct messages, friend calls, moderation. SQLite (built into Node) for the
  little data that must persist.
- **Voice**: peer-to-peer WebRTC (Opus). A TURN relay (self-hosted coturn and/or Cloudflare) is
  used only when two people cannot connect directly.

```
 Browser A ──wss──┐                      ┌──wss── Browser B
                  ▼                      ▼
            ┌──────────────────────────────────┐
            │ realtime server (Node.js, 1 proc) │  matchmaking, signaling, chat,
            │ SQLite: users, friends, DMs, bans │  friends, presence, reports
            └──────────────────────────────────┘
 Browser A ◄════════ voice (WebRTC, peer-to-peer) ════════► Browser B
            ╲                                          ╱
             ╲════ coturn / Cloudflare TURN (only ════╱
                   when a direct path is blocked)
```

## Features

| Feature | Notes |
|---|---|
| **One-tap start**: one big call button on `/chat`; profile, interests, filters and auto-call sit in a sidebar | the first tap also confirms 18+ and the guidelines; the home page buttons (`/chat?go=1`) start searching straight away |
| Random **voice** chat and random **text** chat | separate queues, instant matching |
| Text chat **during** a voice call; **voice call from** a text chat | partner accepts/declines |
| **Interests** (`#music`, `#cricket`, Hindi tags too) | shared interests preferred, then anyone after ~8 s; “You both like #…” |
| **Gender filter** (everyone / females / males) | self-declared gender |
| **Preferred** and **excluded countries** | up to 30 each, both sides’ filters respected |
| Skip / Next, End, **Mute**, call **timer**, speaking meters | auto-next after a partner leaves (voice) |
| **Photo sharing** in chats and DMs | resized in the browser, type-checked on the server, optional AI moderation |
| **Add friend** (mutual) with an optional message | requests can also be accepted later |
| **Friend list** with online / in-a-chat **presence** + “X is online” notices | |
| **Direct messages** between friends | kept 14 days, offline delivery, unread badges |
| **Call a friend** | ring, accept / decline, 30 s timeout |
| **Tic-tac-toe** inside any chat | server-validated moves |
| **Reconnect**: network drop, page refresh, server deploy | you land back in the same call |
| **Recent chats** list | stored only in the browser |
| **Block**, **Report** (incl. under-18), **auto-ban** after reports from several people | ban escalates 1 day → 7 days → 30 days |
| 18+ confirmation (the first tap on the call button), link/spam filter, flood limits, per-network limits | |
| Move your identity to another device with a one-time code | |
| Optional **Save with Google**, optional **Cloudflare Turnstile** bot check | off until configured |
| Live “N online” counter | polls a cached endpoint; shows “Live now” until 10+ people are online |
| **Contact form** with topics (bug, safety, ban appeal…) | spam-checked and rate-limited on the server, kept 90 days |
| **Owner dashboard** (`/admin`) | live stats, contact messages (reply / mark handled / delete), reports, ban & unban; needs `ADMIN_TOKEN` |
| **Blog** | posts live in `lib/blog.ts`, with their own share images and structured data |

## Run it locally

Requirements: Node.js 22.13+ and pnpm 9+.

```bash
pnpm install
pnpm --dir server install
```

Terminal 1 — realtime server (http://localhost:8787):

```bash
pnpm --dir server dev
```

Terminal 2 — website (http://localhost:3000):

```bash
pnpm dev
```

Open http://localhost:3000/chat in two different browsers (or one normal + one private window) and
start a chat in both. In development the website talks to `http://localhost:8787` automatically.

## Tests

```bash
pnpm --dir server test            # 73 unit + integration tests (real WebSocket clients)
pnpm --dir server build
pnpm --dir server load -- --clients 2500 --duration 60   # load test
pnpm typecheck && pnpm build
node e2e/voice-e2e.cjs            # real browsers + real WebRTC audio (needs Playwright)
```

Latest results are in [`docs/AUDIT.md`](docs/AUDIT.md) (2,500 concurrent users on one CPU core:
0 errors, 22 ms p99 matching; 20/20 browser end-to-end scenarios).

## Deploy

See **[SETUP.md](SETUP.md)** — free setup for 1,000+ concurrent users on an Oracle Cloud Always Free
VM (realtime server + HTTPS + TURN with one `docker compose up`), website on Vercel.

## Project layout

```
app/(site)/               website pages (home, about, safety, blog, contact, privacy, terms)
app/chat, app/admin       the chat app and the owner dashboard
components/, lib/         website components; lib/blog.ts holds the blog posts
  lib/realtime/client.ts  WebSocket client: reconnects, resumes chats, all actions
  lib/realtime/voice.ts   WebRTC engine: mic, TURN, ICE restarts, audio unlock, meters
shared/                   protocol types + validation shared by website and server
server/                   realtime server (Node.js), tests, load test, Dockerfile
deploy/                   docker-compose (server + Caddy HTTPS + coturn), configs
e2e/                      browser end-to-end test
docs/AUDIT.md             what was broken in the prototype and how it was fixed
```
