# Voxly — Setup & Deployment Guide

Voxly is a random voice & text chat platform (an Omegle-style alternative) built with:

- **Next.js 16** (App Router) + React 19 + Tailwind CSS v4
- **Supabase** — Postgres database, Realtime channels (matchmaking, chat, WebRTC signaling), and Storage (image sharing)
- **WebRTC** — peer-to-peer voice calls (Google STUN servers, no API key needed)

No user accounts or signups — everything runs on anonymous browser sessions.

---

## 1. Prerequisites

| Tool | Version | Notes |
|---|---|---|
| Node.js | 20+ | https://nodejs.org |
| pnpm | 9+ | `npm install -g pnpm` (npm/yarn also work) |
| Supabase account | Free tier is fine | https://supabase.com |
| Vercel account | Free tier is fine | https://vercel.com (for deployment) |

---

## 2. Supabase Setup

### 2.1 Create a project

1. Go to https://supabase.com/dashboard and click **New project**.
2. Pick any name (e.g. `voxly`), set a database password, choose a region close to your users, and create it.

### 2.2 Run the SQL scripts

Open your project → **SQL Editor** → **New query**, then run these two files **in order**:

1. **`scripts/001_init.sql`** — creates the tables (`waiting_pool`, `rooms`, `reports`), enables Row Level Security, and creates the `chat-images` storage bucket.
2. **`scripts/002_claim_match_function.sql`** — creates the `claim_match()` Postgres function that powers atomic matchmaking (interest-preferred, country-filtered, with stale-entry cleanup).

Paste the contents of each file into the editor and click **Run**. Both should finish with "Success. No rows returned".

### 2.3 Get your API keys

Go to **Project Settings → API** and copy these three values:

| Value in dashboard | Environment variable |
|---|---|
| Project URL | `NEXT_PUBLIC_SUPABASE_URL` |
| `anon` `public` key | `NEXT_PUBLIC_SUPABASE_ANON_KEY` |
| `service_role` key | `SUPABASE_SERVICE_ROLE_KEY` |

> **Warning:** The `service_role` key bypasses Row Level Security. Never expose it in client code, never commit it to git, and never prefix it with `NEXT_PUBLIC_`.

---

## 3. Local Development

```bash
# 1. Clone the repo
git clone https://github.com/jatinkatariaaaa/voicechatwebsite.git
cd voicechatwebsite

# 2. Install dependencies
pnpm install

# 3. Create your env file
cp .env.example .env.local   # or create .env.local manually
```

Put this in `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

Then start the dev server:

```bash
pnpm dev
```

Open http://localhost:3000 — the landing page should load with a live "online now" counter.

### Testing matchmaking locally

Matchmaking needs **two users**, so open two different browsers (or one normal + one incognito window), go to `/chat` in both, and click **Start chatting** in each. They will get matched together.

> Voice calls require microphone permission. Browsers only allow mic access on `localhost` or HTTPS.

---

## 4. Manual Deployment to Vercel

### Option A: Via the Vercel Dashboard (easiest)

1. Go to https://vercel.com/new
2. Click **Import Git Repository** and select `jatinkatariaaaa/voicechatwebsite`.
3. Framework preset should auto-detect as **Next.js** — leave build settings as default.
4. Under **Environment Variables**, add all three:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
5. Click **Deploy**. Done — your site is live on a `*.vercel.app` URL.

### Option B: Via the Vercel CLI

```bash
npm install -g vercel
vercel login

# From the project root:
vercel

# Add env vars (repeat for each):
vercel env add NEXT_PUBLIC_SUPABASE_URL
vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY
vercel env add SUPABASE_SERVICE_ROLE_KEY

# Production deploy:
vercel --prod
```

### Custom domain

In the Vercel dashboard → your project → **Settings → Domains**, add your domain and follow the DNS instructions.

---

## 5. Project Structure

```
app/
  page.tsx                  # Landing page
  chat/page.tsx             # Chat app (setup → matching → room)
  api/
    match/route.ts          # Join matchmaking pool / claim a match
    match/cancel/route.ts   # Leave the pool
    room/leave/route.ts     # End a room (skip / leave)
    upload/route.ts         # Image upload to Supabase Storage
    report/route.ts         # Report a user
    geo/route.ts            # Detect user country (Vercel IP header)
components/
  landing/                  # Landing page sections
  chat/                     # Chat app screens & rooms
hooks/
  use-matchmaking.ts        # Queue + Realtime match notification
  use-room-channel.ts       # Messages, typing, signaling over Realtime
  use-voice-call.ts         # WebRTC peer connection management
lib/
  supabase/client.ts        # Browser client (anon key)
  supabase/admin.ts         # Server-only client (service role key)
scripts/
  001_init.sql              # Tables, RLS, storage bucket
  002_claim_match_function.sql  # Atomic matchmaking function
```

---

## 6. How the Backend Works

1. **Queueing** — user hits `POST /api/match`; the server calls `claim_match()` in Postgres. If a compatible partner is waiting, both are matched atomically and a room is created; otherwise the user is added to `waiting_pool`.
2. **Match notification** — the waiting user listens on a Supabase Realtime channel (`user:{sessionId}`) and gets a `matched` broadcast when someone claims them.
3. **Chat & signaling** — both peers join a `room:{roomId}` Realtime channel. Text messages, typing indicators, image URLs, and WebRTC offer/answer/ICE candidates all flow as broadcasts on this channel. Messages are never stored in the database.
4. **Voice** — WebRTC connects the two browsers directly (peer-to-peer audio). Only the signaling goes through Supabase.
5. **Security** — all tables have RLS enabled with no policies, so the public anon key can read/write nothing. Every database write goes through Next.js API routes using the service role key on the server.

---

## 7. Troubleshooting

| Problem | Fix |
|---|---|
| "Missing Supabase environment variables" error | Check `.env.local` (local) or Vercel env vars (deployed). Redeploy after adding vars. |
| Matchmaking never finds anyone | You need two users searching at the same time with compatible mode/country filters. Test with two browsers. |
| Voice call stuck on "Connecting…" | Both users must allow microphone access. Users behind strict corporate/mobile NATs may need a TURN server (see below). |
| Images fail to upload | Confirm the `chat-images` bucket exists (created by `001_init.sql`) and is set to public. |
| `claim_match does not exist` error | Run `scripts/002_claim_match_function.sql` in the Supabase SQL Editor. |

### Optional: TURN server for stricter networks

WebRTC uses free Google STUN servers by default, which works for most users. If some users cannot connect voice calls (symmetric NAT), add a TURN server (e.g. https://www.metered.ca/tools/openrelay/ has a free tier) to the `ICE_SERVERS` list in `hooks/use-voice-call.ts`.

---

## 8. Going to Production Checklist

- [ ] All 3 env vars set in Vercel
- [ ] Both SQL scripts run on the production Supabase project
- [ ] `service_role` key is NOT in any client-side code or committed file
- [ ] Test a real match between two devices (e.g. phone + laptop)
- [ ] Test voice call between two different networks
- [ ] (Optional) Add a TURN server for maximum call reliability
- [ ] (Optional) Add a custom domain in Vercel
