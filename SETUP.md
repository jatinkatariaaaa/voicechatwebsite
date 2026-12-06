# Voxly — setup & deployment

## Short version (Hinglish)

1. **Realtime server** ko ek free VM par chalao (Oracle Cloud *Always Free*, Mumbai/Hyderabad region).
   Ek hi command: `docker compose up -d --build` — isme server + HTTPS (Caddy) + TURN (coturn) teeno aa jaate hain.
2. Apne domain ka ek sub-domain (jaise `voice.yoursite.com`) us VM ke public IP par point karo (DNS only, orange cloud OFF).
3. **Website** Vercel par hi rahegi. Vercel me sirf ek env var daalo:
   `NEXT_PUBLIC_VOICE_SERVER_URL=https://voice.yoursite.com` aur redeploy karo.
4. Do phone (mobile data par) se test karo. Bas.
5. **Owner dashboard**: `https://<aapki-website>/admin` kholo aur `ADMIN_TOKEN` daalo (one-shot script use kiya ho to VM par `sudo cat /root/voxly-info.txt` me "Admin token" wali line). Wahan contact form ke messages, reports aur ban/unban sab milega.

Supabase ki ab zaroorat nahi hai (purana Supabase-based backend hata diya gaya hai).

---

## 1. What runs where

| Part | Where | Cost |
|---|---|---|
| Website (Next.js) | Vercel | Free on Hobby (personal, non-commercial). For ads/paid features use Vercel Pro, or serve it from the same VM (`--profile web`, see §7). |
| Realtime server (`server/`) | Any Linux VM with Docker | Free on Oracle Cloud Always Free |
| HTTPS certificates | Caddy (in the compose file) | Free (Let’s Encrypt) |
| TURN relay | coturn (in the compose file) and/or Cloudflare Realtime TURN | Free (Oracle bandwidth allowance / Cloudflare 1,000 GB per month) |

### Capacity (measured)

Load test on one CPU core with simulated users who skip every 3–9 seconds (far more churn than real
users): **2,500 concurrent users, 0 errors, 0 dropped connections, match latency p99 = 22 ms,
28 % of one core, 122 MB RAM**. 1,000 real users need roughly a tenth of a core for the realtime
server. Voice itself goes peer-to-peer, so the server never carries audio — except the TURN relay.

TURN bandwidth (only for calls that cannot connect directly, usually 10–20 %, more on mobile data):
a relayed call costs about 100 kbit/s ≈ 45 MB per hour through the relay. Example: 500 calls at
once, 20 % relayed → ~10 Mbit/s → ~4.5 GB per peak hour. That fits comfortably inside Oracle’s free
outbound allowance and roughly inside Cloudflare TURN’s free 1,000 GB/month for a busy site.

---

## 2. Run locally

```bash
pnpm install && pnpm --dir server install
pnpm --dir server dev     # realtime server on http://localhost:8787
pnpm dev                  # website on http://localhost:3000 (uses localhost:8787 automatically)
```

Microphones only work on `localhost` or `https`. Test with two browsers (or one private window).

---

## 3. Create the free VM (Oracle Cloud)

1. Sign up at <https://www.oracle.com/cloud/free/>. Pick the **home region closest to your users**
   (India: *Mumbai* or *Hyderabad*). The home region cannot be changed later. A card is needed for
   verification only.
2. **Compute → Instances → Create instance**
   - Image: **Ubuntu 24.04** (or 22.04)
   - Shape: **Ampere `VM.Standard.A1.Flex`** — 1–2 OCPU and 6–12 GB RAM are plenty
     (Always Free eligible). If you get “Out of capacity”, try again later or another availability
     domain. The AMD `VM.Standard.E2.1.Micro` also works for a few hundred users.
   - Add your SSH public key, create, and note the **public IP** and the **private IP**.
3. **Open the ports** — Networking → Virtual cloud networks → your VCN → Security lists → Default →
   *Add ingress rules* (source `0.0.0.0/0`):

   | Protocol | Port(s) | Why |
   |---|---|---|
   | TCP | 80, 443 | HTTPS + WebSockets (Caddy) |
   | TCP + UDP | 3478 | TURN |
   | UDP | 49160-49999 | TURN relay ports |

4. Oracle’s Ubuntu images also have a **local firewall** that blocks everything except SSH. On the VM:

   ```bash
   sudo iptables -I INPUT -p tcp -m multiport --dports 80,443,3478 -j ACCEPT
   sudo iptables -I INPUT -p udp --dport 3478 -j ACCEPT
   sudo iptables -I INPUT -p udp --dport 49160:49999 -j ACCEPT
   sudo netfilter-persistent save
   ```

5. Install Docker:

   ```bash
   curl -fsSL https://get.docker.com | sudo sh
   sudo usermod -aG docker $USER && newgrp docker
   ```

> Oracle may reclaim Always Free instances that look idle for 7 days (very low CPU, network and
> memory use). A busy chat server is not idle, but while you are still testing keep an eye on the
> e-mails from Oracle. Upgrading the account to *Pay As You Go* removes idle reclamation while
> Always Free resources stay free — only do this if you understand that non-free resources would
> then be billed.

Any other VPS works the same way (Hetzner, DigitalOcean, AWS Lightsail…); there `RELAY_IP` is
usually the same as the public IP.

## 4. DNS

Create an **A record**: `voice.yoursite.com → <VM public IP>`.
If your DNS is on Cloudflare, set it to **DNS only (grey cloud)** — TURN (UDP) cannot go through
Cloudflare’s proxy, and Caddy needs to receive the HTTPS certificate challenge directly.

## 5. Start the backend

```bash
git clone https://github.com/jatinkatariaaaa/voicechatwebsite.git
cd voicechatwebsite/deploy
cp .env.example .env
nano .env
```

Fill in:

| Variable | Value |
|---|---|
| `VOICE_DOMAIN` | `voice.yoursite.com` |
| `ALLOWED_ORIGINS` | your website origins, e.g. `https://www.yoursite.com,https://yoursite.com,https://your-project.vercel.app` |
| `PUBLIC_IP` | the VM’s public IP |
| `RELAY_IP` | Oracle/AWS/GCP: the VM’s **private** IP (`hostname -I \| awk '{print $1}'`). Other VPS: the public IP |
| `TURN_SECRET` | `openssl rand -hex 32` |
| `ADMIN_TOKEN` | `openssl rand -hex 32` |

```bash
docker compose up -d --build
docker compose ps          # voice should become "healthy"
curl https://voice.yoursite.com/health
```

The first start takes a minute (image build + HTTPS certificate). Data (SQLite database, the
identity signing secret, photos) lives in the Docker volume `voxly_voice-data`.

## 6. Point the website at the backend

Vercel → your project → Settings → Environment Variables:

```
NEXT_PUBLIC_VOICE_SERVER_URL = https://voice.yoursite.com
```

Redeploy (env vars starting with `NEXT_PUBLIC_` are baked in at build time). Then test with two
phones on **mobile data** (the hardest network case): match, talk, skip, add friend, message, call.

The old `NEXT_PUBLIC_SUPABASE_*` / `SUPABASE_SERVICE_ROLE_KEY` variables are no longer used and can
be removed.

## 7. Optional extras

**Cloudflare TURN (recommended second relay, also covers port 443 for strict office networks).**
Cloudflare dashboard → *Realtime* (formerly *Calls*) → TURN → create a TURN key. Put its *Token ID* and *API token* into
`deploy/.env` as `CF_TURN_KEY_ID` / `CF_TURN_API_TOKEN`, then `docker compose up -d`. The server
fetches short-lived credentials and refreshes them automatically. 1,000 GB/month free, then
$0.05/GB.

**Bot protection (Cloudflare Turnstile, free).** Create a Turnstile widget for your website domain.
Website env: `NEXT_PUBLIC_TURNSTILE_SITE_KEY`; `deploy/.env`: `TURNSTILE_SECRET`. Only brand-new
visitors see the check.

**Save with Google.** Google Cloud Console → APIs & Services → Credentials → *OAuth client ID* →
type *Web application* → add your website origins to *Authorized JavaScript origins*. Set the client
id as `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (website) and `GOOGLE_CLIENT_ID` (`deploy/.env`). Users can then
save their friends and restore them on any device. Only a keyed hash of the Google account id is
stored — no email or name.

**Photo moderation.** Set `OPENAI_API_KEY` in `deploy/.env`: shared photos are checked with OpenAI’s
free moderation endpoint before delivery (sexual / graphic content is blocked).

**Website on the same VM** (instead of Vercel, e.g. once you run ads): set `WEB_DOMAIN` in
`deploy/.env`, uncomment the web block in `deploy/Caddyfile`, add the DNS record, then
`docker compose --profile web up -d --build`. Put Cloudflare’s free proxy (orange cloud) in front of
the **website** domain only, if you want a CDN.

## 8. Day-to-day operations

```bash
cd voicechatwebsite/deploy
docker compose logs -f voice                    # live logs
git pull && docker compose up -d --build        # update (calls in progress survive the restart)
```

**Owner dashboard** — open `https://<your-site>/admin` and paste the `ADMIN_TOKEN`. It shows live stats,
messages from the contact form (reply, mark handled, delete), recent reports, and ban / unban. The token is
kept only for the browser tab (sessionStorage). The website's origin must be in `ALLOWED_ORIGINS`.

The same things from the command line, with the admin API (`ADMIN_TOKEN` from `.env`):

```bash
curl -H "Authorization: Bearer $ADMIN_TOKEN" https://voice.yoursite.com/admin/stats
curl -H "Authorization: Bearer $ADMIN_TOKEN" "https://voice.yoursite.com/admin/reports?limit=50"
curl -X POST -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
     -d '{"userId":"<id from a report>","hours":72,"reason":"Harassment"}' https://voice.yoursite.com/admin/ban
curl -X POST -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
     -d '{"userId":"<id>"}' https://voice.yoursite.com/admin/unban
curl -H "Authorization: Bearer $ADMIN_TOKEN" "https://voice.yoursite.com/admin/contact?limit=50"
curl -X POST -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
     -d '{"id":12,"handled":true}' https://voice.yoursite.com/admin/contact/handled
curl -X POST -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
     -d '{"id":12}' https://voice.yoursite.com/admin/contact/delete
```

**Backups** — the identity secret and the database are what matter (losing `secret.key` logs everyone
out of their identity and friends):

```bash
docker compose exec voice node -e "new (require('node:sqlite').DatabaseSync)('/data/voxly.db').exec(\"VACUUM INTO '/data/backup.db'\")"
docker compose cp voice:/data/backup.db ./voxly-backup-$(date +%F).db
docker compose cp voice:/data/secret.key ./secret.key.backup
```

## 9. Troubleshooting

| Symptom | Fix |
|---|---|
| Website shows “voice server address is not configured” | Set `NEXT_PUBLIC_VOICE_SERVER_URL` on Vercel and redeploy. |
| Stuck on “Connecting…” in the header | `curl https://voice.yoursite.com/health`; check ports 80/443 (security list **and** iptables), and that your website origin is in `ALLOWED_ORIGINS`. |
| Matched, but voice stays on “Connecting voice…” for some users | TURN problem: open TCP/UDP 3478 and UDP 49160-49999, check `PUBLIC_IP`/`RELAY_IP`, `docker compose logs coturn`. Adding Cloudflare TURN as well fixes strict networks. |
| “Tap to hear …” button appears | The browser blocked autoplay (iOS after a refresh). One tap fixes it. |
| Microphone error message | The user denied mic permission; the message tells them how to allow it. Site must be on https. |
| Lots of “Too many new sessions from your network” | Raise `NEW_IDENTITIES_PER_IP` (many people behind one mobile carrier IP). |

Browser console helper: `await voxDebug.stats()` shows the call state, audio bytes in/out and
whether the call goes direct (`host`/`srflx`) or via TURN (`relay`).

## 10. All server settings

See [`server/.env.example`](server/.env.example) — every option is documented there (rate limits,
auto-ban thresholds, retention, grace periods). The compose file passes the common ones from
`deploy/.env`.
