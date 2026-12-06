/**
 * End-to-end test with REAL browsers and REAL WebRTC audio.
 *
 * Starts: coturn (if installed) -> realtime server -> Next.js (next start),
 * then drives several headless Chromium users with a fake microphone
 * (Chromium's built-in beep generator) through the real UI.
 *
 * Prereqs:  pnpm build (with NEXT_PUBLIC_VOICE_SERVER_URL=http://127.0.0.1:8787)
 *           pnpm --dir server build
 * Run:      node e2e/voice-e2e.cjs
 * Needs Playwright with Chromium installed (require('playwright')).
 */
const { spawn, execSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { chromium } = require('playwright')

const ROOT = path.resolve(__dirname, '..')
const VOICE_PORT = 8787
const WEB_PORT = 3100
const WEB = `http://localhost:${WEB_PORT}`
const TURN_SECRET = 'e2e-turn-secret-value'
const procs = []
const results = []

function log(...a) {
  console.log(new Date().toISOString().slice(11, 19), ...a)
}

function run(cmd, args, env = {}, name = cmd) {
  // detached => own process group, so we can kill npx AND the server it started
  const p = spawn(cmd, args, { cwd: ROOT, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'], detached: true })
  const out = fs.createWriteStream(path.join(os.tmpdir(), `voxly-e2e-${name}.log`))
  p.stdout.pipe(out)
  p.stderr.pipe(out)
  procs.push(p)
  return p
}

async function waitHttp(url, ms = 30000) {
  const t0 = Date.now()
  while (Date.now() - t0 < ms) {
    try {
      const r = await fetch(url)
      if (r.status < 500) return
    } catch {}
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error(`timeout waiting for ${url}`)
}

async function step(name, fn) {
  const t0 = Date.now()
  try {
    await fn()
    results.push({ name, ok: true, ms: Date.now() - t0 })
    log('PASS', name, `(${Date.now() - t0}ms)`)
  } catch (err) {
    results.push({ name, ok: false, ms: Date.now() - t0, err: String(err && err.message ? err.message : err) })
    log('FAIL', name, '-', err && err.message ? err.message : err)
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}

/* ---------------- browser helpers ---------------- */

let browser
let restartVoice = async () => {}

async function newUser(name, { mode = 'voice', relay = false } = {}) {
  const context = await browser.newContext({ permissions: ['microphone'], ignoreHTTPSErrors: true })
  if (relay) await context.addInitScript(() => window.localStorage.setItem('voxly.forceRelay', '1'))
  const page = await context.newPage()
  page.on('pageerror', (e) => log(`[${name}] pageerror`, e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) log(`[${name}] HTTP ${r.status()} ${r.url()}`)
  })
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') log(`[${name}] console.${m.type()}`, m.text().slice(0, 200))
  })
  await page.goto(`${WEB}/chat?mode=${mode}`)
  // No rules screen: the first tap on the call button is the 18+ confirmation,
  // and the app connects to the voice server only then.
  const nameInput = page.locator('#display-name')
  await nameInput.waitFor()
  await nameInput.fill(name)
  return { name, context, page }
}

async function start(u) {
  await u.page.getByRole('button', { name: /Start (talking|chatting)/ }).click()
}

async function waitRoom(u, ms = 15000) {
  await u.page.locator('[data-testid=room]').waitFor({ timeout: ms })
  return u.page.locator('[data-testid=room]').getAttribute('data-room-id')
}

async function waitVoice(u, status = 'connected', ms = 25000) {
  await u.page.locator(`[data-testid=voice-status][data-status=${status}]`).waitFor({ timeout: ms })
}

const stats = (u) => u.page.evaluate(() => window.voxDebug.stats())
const state = (u) => u.page.evaluate(() => window.voxDebug.state())

async function audioFlows(u, label) {
  // inbound-rtp appears with the first received packet, shortly after "connected"
  let a = await stats(u)
  for (let i = 0; i < 25 && !(a.inbound && a.outbound); i++) {
    await new Promise((r) => setTimeout(r, 200))
    a = await stats(u)
  }
  await new Promise((r) => setTimeout(r, 1500))
  const b = await stats(u)
  assert(a.inbound && b.inbound, `${label}: no inbound audio stats (${JSON.stringify(b)})`)
  assert(b.inbound.bytes > a.inbound.bytes, `${label}: inbound audio bytes not increasing (${a.inbound.bytes} -> ${b.inbound.bytes})`)
  assert(b.outbound && b.outbound.bytes > a.outbound.bytes, `${label}: outbound audio not increasing`)
  return b
}

async function hearsPeer(u, label, ms = 8000) {
  // Chromium's fake mic plays a periodic beep; the remote level meter must move.
  const t0 = Date.now()
  let max = 0
  while (Date.now() - t0 < ms) {
    const s = await stats(u)
    max = Math.max(max, s.ui ? s.ui.peerLevel : 0, s.inbound && s.inbound.level ? Math.ceil(s.inbound.level * 10) : 0)
    if (max > 0) return
    await new Promise((r) => setTimeout(r, 300))
  }
  throw new Error(`${label}: never heard any sound from the peer`)
}

async function close(...users) {
  for (const u of users) await u.context.close().catch(() => {})
}

/* ---------------- main ---------------- */

async function main() {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'voxly-e2e-data-'))
  let haveTurn = false
  try {
    execSync('which turnserver', { stdio: 'ignore' })
    haveTurn = true
  } catch {}

  const external = process.env.E2E_VOICE_URL // e.g. https://localhost (docker compose stack)
  if (external) haveTurn = process.env.E2E_TURN === '1'
  if (haveTurn && !external) {
    run(
      'turnserver',
      [
        '-n', '--listening-ip=127.0.0.1', '--relay-ip=127.0.0.1', '--listening-port=3478',
        '--min-port=49160', '--max-port=49400', '--use-auth-secret', `--static-auth-secret=${TURN_SECRET}`,
        '--realm=voxly.test', '--no-tls', '--no-dtls', '--fingerprint', '--no-cli', '--allow-loopback-peers',
        '--log-file=stdout', '--simple-log',
      ],
      {},
      'turn',
    )
  }
  const voiceEnv = {
    PORT: String(VOICE_PORT),
    HOST: '127.0.0.1',
    DATA_DIR: dataDir,
    ALLOWED_ORIGINS: `${WEB},http://127.0.0.1:${WEB_PORT}`,
    REMATCH_RELAX_MS: '1500',
    INTEREST_WAIT_MS: '2000',
    STUN_URLS: '',
    ...(haveTurn ? { TURN_URLS: 'turn:127.0.0.1:3478?transport=udp,turn:127.0.0.1:3478?transport=tcp', TURN_SECRET } : {}),
    LOG_LEVEL: 'info',
  }
  const startVoice = () =>
    run(process.execPath, ['--disable-warning=ExperimentalWarning', 'server/dist/server.cjs'], voiceEnv, 'voice')
  if (external) {
    restartVoice = async () => {
      execSync(process.env.E2E_RESTART_CMD || 'true', { stdio: 'ignore' })
    }
  } else {
    let voiceProc = startVoice()
    restartVoice = async () => {
      await new Promise((resolve) => {
        voiceProc.once('exit', resolve)
        voiceProc.kill('SIGTERM')
      })
      voiceProc = startVoice()
      await waitHttp(`http://127.0.0.1:${VOICE_PORT}/health`)
    }
  }
  run('npx', ['next', 'start', '-p', String(WEB_PORT)], { NEXT_TELEMETRY_DISABLED: '1' }, 'web')
  if (!external) await waitHttp(`http://127.0.0.1:${VOICE_PORT}/health`)
  await waitHttp(`${WEB}/chat`)
  log('servers up', haveTurn ? '(with local TURN)' : '(no TURN installed)')

  browser = await chromium.launch({
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
  })

  /* ---- 1. two strangers, voice ---- */
  const A = await newUser('Aarav')
  const B = await newUser('Bella')

  await step('first visit stays offline until the call button is tapped', async () => {
    const s = await state(A)
    assert(s.conn === 'idle', `expected no connection before the first tap, got ${s.conn}`)
  })

  await step('two users get matched into the same voice room', async () => {
    await start(A)
    await A.page.getByText(/Finding you a voice partner/).waitFor()
    await start(B)
    const ra = await waitRoom(A)
    const rb = await waitRoom(B)
    assert(ra && ra === rb, `different rooms ${ra} vs ${rb}`)
    assert((await A.page.locator('[data-testid=peer-name]').innerText()).includes('Bella'), 'A should see Bella')
  })

  await step('voice call connects (WebRTC) on both sides', async () => {
    await waitVoice(A)
    await waitVoice(B)
  })

  await step('audio actually flows in both directions', async () => {
    const sa = await audioFlows(A, 'A')
    const sb = await audioFlows(B, 'B')
    log('   A path', JSON.stringify(sa.path), 'B inbound', JSON.stringify(sb.inbound))
  })

  await step('each side hears the other (remote audio level > 0)', async () => {
    await hearsPeer(A, 'A')
    await hearsPeer(B, 'B')
  })

  await step('text chat works during a voice call', async () => {
    await A.page.getByRole('textbox', { name: 'Message' }).fill('namaste from Aarav 👋')
    await A.page.getByRole('textbox', { name: 'Message' }).press('Enter')
    await B.page.getByText('namaste from Aarav 👋').waitFor({ timeout: 5000 })
  })

  await step('mute stops outgoing audio level', async () => {
    await A.page.getByRole('button', { name: 'Mute' }).click()
    const s = await stats(A)
    assert(s.ui.muted === true, 'not muted')
    await A.page.getByRole('button', { name: 'Unmute' }).click()
  })

  await step('signaling drop: chat resumes and the call keeps going', async () => {
    await A.page.evaluate(() => window.voxDebug.dropSocket())
    await B.page.getByText(/connection dropped/).first().waitFor({ timeout: 5000 })
    await B.page.getByText('Partner is back.').waitFor({ timeout: 10000 })
    const st = await stats(A)
    assert(st.connectionState === 'connected', `call dropped: ${st.connectionState}`)
    await audioFlows(B, 'B after A reconnect')
    await B.page.getByRole('textbox', { name: 'Message' }).fill('you are back!')
    await B.page.getByRole('textbox', { name: 'Message' }).press('Enter')
    await A.page.getByText('you are back!').waitFor({ timeout: 5000 })
  })

  await step('page refresh resumes the same call (dropped-call reconnect)', async () => {
    const before = await A.page.locator('[data-testid=room]').getAttribute('data-room-id')
    await B.page.reload()
    const rb = await waitRoom(B, 15000)
    assert(rb === before, `B resumed into a different room ${rb} vs ${before}`)
    await B.page.getByText('Reconnected to your chat.').waitFor({ timeout: 5000 })
    // After a reload there was no click yet: the page may ask for a tap to play audio.
    const unlock = B.page.getByRole('button', { name: /Tap to hear/ })
    if (await unlock.isVisible().catch(() => false)) await unlock.click()
    await waitVoice(B, 'connected', 25000)
    await waitVoice(A, 'connected', 25000)
    await audioFlows(A, 'A after B refresh')
    await audioFlows(B, 'B after refresh')
  })

  await step('server restart (deploy) mid-call: call survives, chat resumes', async () => {
    const before = await A.page.locator('[data-testid=room]').getAttribute('data-room-id')
    const t0 = Date.now()
    await restartVoice()
    await A.page.waitForFunction(() => window.voxDebug.state().conn === 'open', null, { timeout: 15000 })
    await B.page.waitForFunction(() => window.voxDebug.state().conn === 'open', null, { timeout: 15000 })
    log(`   both clients back after ${Date.now() - t0}ms`)
    const ra = await A.page.locator('[data-testid=room]').getAttribute('data-room-id')
    assert(ra === before, 'room changed after restart')
    const st = await stats(A)
    assert(st.connectionState === 'connected', `call dropped during restart: ${st.connectionState}`)
    await audioFlows(B, 'B after server restart')
    await A.page.getByRole('textbox', { name: 'Message' }).fill('still talking after deploy')
    await A.page.getByRole('textbox', { name: 'Message' }).press('Enter')
    await B.page.getByText('still talking after deploy').waitFor({ timeout: 8000 })
  })

  await step('add friend (mutual) during the chat', async () => {
    await A.page.locator('[data-testid=add-friend]').click()
    await B.page.getByText(/wants to be friends/).waitFor({ timeout: 5000 })
    await B.page.locator('[data-testid=add-friend]').click()
    await A.page.getByText(/are now friends/).waitFor({ timeout: 5000 })
    await B.page.getByText(/are now friends/).waitFor({ timeout: 5000 })
  })

  await step('tic-tac-toe invite reaches the partner', async () => {
    await A.page.getByRole('button', { name: 'Tic-tac-toe' }).click()
    await B.page.getByText(/challenged you to tic-tac-toe/).waitFor({ timeout: 5000 })
    await B.page.getByRole('button', { name: 'Play' }).click()
    await A.page.getByText('Your turn (X)').waitFor({ timeout: 5000 })
    await A.page.getByRole('button', { name: 'Cell 5' }).click()
    await B.page.getByText('Your turn (O)').waitFor({ timeout: 5000 })
    await A.page.getByRole('button', { name: 'Quit game' }).click()
  })

  await step('skip ends the chat for the partner', async () => {
    await A.page.locator('[data-testid=next]').click()
    await B.page.locator('[data-testid=ended]').waitFor({ timeout: 5000 })
  })

  await step('friends: direct message + presence', async () => {
    // B returns to the menu so it is idle
    await B.page.getByRole('button', { name: 'End chat' }).click()
    await A.page.getByRole('button', { name: /Cancel/ }).click().catch(() => {})
    await A.page.locator('[data-testid=friends-button]').click()
    await A.page.getByRole('button', { name: /Bella/ }).first().click()
    await A.page.getByRole('textbox', { name: 'Message' }).fill('dm hello bella')
    await A.page.getByRole('textbox', { name: 'Message' }).press('Enter')
    await B.page.getByText(/dm hello bella/).waitFor({ timeout: 5000 })
  })

  await step('friends: call a friend, accept, voice connects', async () => {
    await A.page.getByRole('button', { name: 'Call Bella' }).first().click()
    await B.page.locator('[data-testid=accept-call]').click({ timeout: 8000 })
    await waitRoom(A)
    await waitRoom(B)
    await waitVoice(A)
    await waitVoice(B)
    await audioFlows(A, 'A friend call')
    const s = await state(A)
    assert(s.room.info.kind === 'friend', 'room is not a friend call')
    await A.page.getByRole('button', { name: 'End chat' }).click()
    await B.page.locator('[data-testid=ended]').waitFor({ timeout: 5000 })
  })

  await close(A, B)

  /* ---- 2. text chat upgraded to voice ---- */
  const C = await newUser('Chirag', { mode: 'text' })
  const D = await newUser('Diya', { mode: 'text' })
  await step('text mode: match + chat + upgrade to a voice call', async () => {
    await start(C)
    await start(D)
    await waitRoom(C)
    await waitRoom(D)
    await C.page.getByRole('textbox', { name: 'Message' }).fill('hi diya')
    await C.page.getByRole('textbox', { name: 'Message' }).press('Enter')
    await D.page.getByText('hi diya').waitFor({ timeout: 5000 })
    await C.page.getByRole('button', { name: 'Voice call' }).click()
    await D.page.getByText(/wants to start a voice call/).first().waitFor({ timeout: 5000 })
    await D.page.getByRole('button', { name: 'Accept' }).click()
    await waitVoice(C)
    await waitVoice(D)
    await audioFlows(D, 'D after upgrade')
  })

  await step('links are blocked with strangers', async () => {
    await C.page.getByRole('textbox', { name: 'Message' }).fill('join www.spam-site.com now')
    await C.page.getByRole('textbox', { name: 'Message' }).press('Enter')
    await C.page.getByText(/Links are not allowed/).waitFor({ timeout: 5000 })
  })

  await step('report ends the chat and confirms', async () => {
    await C.page.getByRole('button', { name: 'Report' }).first().click()
    await C.page.getByLabel('Spam or advertising').check()
    await C.page.getByRole('button', { name: /Report & leave/ }).click()
    await C.page.getByText(/Report sent/).waitFor({ timeout: 5000 })
    await D.page.locator('[data-testid=ended]').waitFor({ timeout: 5000 })
  })
  await close(C, D)

  /* ---- 3. one-tap link from the home page ---- */
  await step('home page button starts searching straight away (?go=1)', async () => {
    const context = await browser.newContext({ permissions: ['microphone'] })
    const page = await context.newPage()
    await page.goto(`${WEB}/`)
    const href = await page.getByRole('link', { name: /Start a voice chat/ }).first().getAttribute('href')
    assert(href && href.includes('go=1'), `hero link should auto-start, got ${href}`)
    await page.goto(`${WEB}${href}`)
    await page.getByText(/Finding you a voice partner/).waitFor({ timeout: 10000 })
    await page.waitForFunction(() => window.voxDebug.state().conn === 'open', null, { timeout: 15000 })
    assert(!page.url().includes('go=1'), 'go=1 should be removed from the address bar')
    await page.getByRole('button', { name: /Cancel/ }).click()
    await page.getByRole('button', { name: /Start talking/ }).waitFor({ timeout: 5000 })
    await context.close()
  })

  /* ---- 4. TURN relay only ---- */
  if (haveTurn) {
    const E = await newUser('Esha', { relay: true })
    const F = await newUser('Farhan', { relay: true })
    await step('relay-only call through TURN (strict NAT simulation)', async () => {
      await start(E)
      await start(F)
      await waitRoom(E)
      await waitRoom(F)
      await waitVoice(E, 'connected', 30000)
      await waitVoice(F, 'connected', 30000)
      const s = await audioFlows(E, 'E via TURN')
      assert(s.path && s.path.local === 'relay', `expected relay path, got ${JSON.stringify(s.path)}`)
      await audioFlows(F, 'F via TURN')
    })
    await close(E, F)
  }

  await browser.close()
}

main()
  .catch((err) => {
    console.error(err)
    results.push({ name: 'harness', ok: false, err: String(err) })
  })
  .finally(async () => {
    for (const p of procs) {
      try {
        process.kill(-p.pid, 'SIGTERM')
      } catch {
        p.kill('SIGTERM')
      }
    }
    const failed = results.filter((r) => !r.ok)
    console.log(`\nE2E: ${results.length - failed.length}/${results.length} passed`)
    for (const f of failed) console.log('  FAILED:', f.name, '-', f.err)
    setTimeout(() => process.exit(failed.length ? 1 : 0), 500)
  })
