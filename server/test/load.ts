/**
 * Load test: N simulated users doing what real users do, much faster than
 * real users do it (calls last seconds instead of minutes):
 *   connect -> find a voice partner -> WebRTC offer/answer + ICE candidates
 *   -> a few chat messages -> skip -> find again ...
 *
 * Usage (from server/):
 *   pnpm build && pnpm load -- --clients 1500 --duration 60
 * Options: --clients N --duration SEC --workers N --url ws://host:port/ws
 *          --callMin MS --callMax MS
 * Without --url the script starts dist/server.cjs itself and also reports
 * the server's CPU and memory.
 */
import { spawn, type ChildProcess } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import WebSocket from 'ws'
import type { ServerMessage } from '../../shared/protocol'

interface WorkerStats {
  connected: number
  matches: number
  latencies: number[]
  signalsIn: number
  chatsIn: number
  errors: Record<string, number>
  unexpectedCloses: number
  connectFailures: number
}

function arg(name: string, def: number): number
function arg(name: string, def: string): string
function arg(name: string, def: number | string) {
  const i = process.argv.indexOf(`--${name}`)
  if (i < 0) return def
  const v = process.argv[i + 1]
  return typeof def === 'number' ? Number(v) : v
}

const FAKE_SDP = 'v=0\r\n' + 'a=candidate:fake '.repeat(150) // ~2.5 KB like a real Opus SDP

/* ================================================================== */
/* Worker: drives a slice of the simulated users                       */
/* ================================================================== */
async function runWorker() {
  const { url, count, durationMs, callMin, callMax, workerIndex } = workerData as {
    url: string
    count: number
    durationMs: number
    callMin: number
    callMax: number
    workerIndex: number
  }
  const stats: WorkerStats = {
    connected: 0,
    matches: 0,
    latencies: [],
    signalsIn: 0,
    chatsIn: 0,
    errors: {},
    unexpectedCloses: 0,
    connectFailures: 0,
  }
  let stopping = false
  const sockets: WebSocket[] = []
  const rand = (a: number, b: number) => a + Math.random() * (b - a)

  function startUser(i: number) {
    const ws = new WebSocket(url, { headers: { 'X-Forwarded-For': `10.${workerIndex}.${(i >> 8) & 255}.${i & 255}` } })
    sockets.push(ws)
    let searchStart = 0
    let room: { id: string; role: 'a' | 'b' } | null = null
    let leaveTimer: NodeJS.Timeout | null = null
    let chatTimer: NodeJS.Timeout | null = null
    const send = (m: unknown) => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify(m))
    const find = () => {
      if (stopping) return
      room = null
      searchStart = Date.now()
      send({
        t: 'find',
        prefs: {
          mode: 'voice',
          interests: Math.random() < 0.3 ? ['music'] : [],
          wantGender: 'any',
          countries: [],
          excludeCountries: [],
        },
      })
    }
    const clear = () => {
      if (leaveTimer) clearTimeout(leaveTimer)
      if (chatTimer) clearInterval(chatTimer)
      leaveTimer = chatTimer = null
    }
    const sendCands = (r: string) => {
      for (let k = 0; k < 6; k++) {
        send({ t: 'signal', r, d: { e: 1, k: 'cand', c: { candidate: `candidate:${k} 1 udp 2122260223 10.0.0.${k} 5000${k} typ host`, sdpMid: '0', sdpMLineIndex: 0 } } })
      }
    }

    ws.on('open', () => {
      stats.connected++
      send({ t: 'hello', v: 1, ageOk: true, name: `Load${workerIndex}x${i}`, gender: Math.random() < 0.5 ? 'm' : 'f' })
    })
    ws.on('message', (data) => {
      const m = JSON.parse(data.toString()) as ServerMessage
      switch (m.t) {
        case 'welcome':
          setTimeout(find, rand(0, 1500))
          break
        case 'matched': {
          stats.matches++
          stats.latencies.push(Date.now() - searchStart)
          room = { id: m.room.id, role: m.room.role }
          const r = m.room.id
          if (m.room.role === 'a') {
            send({ t: 'signal', r, d: { e: 1, k: 'offer', sdp: FAKE_SDP } })
            sendCands(r)
          }
          let n = 0
          chatTimer = setInterval(() => send({ t: 'chat', r, text: `message ${++n} from user ${i} 👋`, cid: String(Math.random()) }), 1600)
          leaveTimer = setTimeout(() => {
            clear()
            find() // skip == find again
          }, rand(callMin, callMax))
          break
        }
        case 'signal':
          stats.signalsIn++
          if (m.d.k === 'offer' && room) {
            send({ t: 'signal', r: m.r, d: { e: 1, k: 'answer', sdp: FAKE_SDP } })
            sendCands(m.r)
          }
          break
        case 'chat':
          stats.chatsIn++
          break
        case 'room_end':
          if (m.reason !== 'self') {
            clear()
            setTimeout(find, rand(50, 600))
          }
          break
        case 'error':
          stats.errors[m.code] = (stats.errors[m.code] ?? 0) + 1
          break
      }
    })
    ws.on('close', () => {
      clear()
      if (!stopping) stats.unexpectedCloses++
    })
    ws.on('error', () => {
      if (ws.readyState !== WebSocket.OPEN) stats.connectFailures++
    })
  }

  // Ramp up: ~25 connections every 50 ms per worker.
  for (let i = 0; i < count; i++) {
    startUser(i)
    if (i % 25 === 24) await new Promise((r) => setTimeout(r, 50))
  }

  const report = setInterval(() => {
    parentPort!.postMessage({ type: 'stats', stats })
    stats.latencies = []
  }, 2000)

  await new Promise((r) => setTimeout(r, durationMs))
  stopping = true
  clearInterval(report)
  parentPort!.postMessage({ type: 'stats', stats })
  for (const ws of sockets) ws.close()
  setTimeout(() => process.exit(0), 300)
}

/* ================================================================== */
/* Main: start server (optional), spawn workers, aggregate             */
/* ================================================================== */
function cpuTicks(pid: number): number {
  const stat = readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ')[1].split(' ')
  return Number(stat[11]) + Number(stat[12]) // utime + stime (in clock ticks)
}

function rssMb(pid: number): number {
  const status = readFileSync(`/proc/${pid}/status`, 'utf8')
  const kb = Number(/VmRSS:\s+(\d+)/.exec(status)?.[1] ?? 0)
  return Math.round(kb / 1024)
}

function pct(sorted: number[], p: number) {
  if (!sorted.length) return 0
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))]
}

async function runMain() {
  const clients = arg('clients', 1500)
  const durationSec = arg('duration', 60)
  const workers = arg('workers', 4)
  const callMin = arg('callMin', 3000)
  const callMax = arg('callMax', 9000)
  let url = arg('url', '')
  let server: ChildProcess | null = null
  let dataDir = ''

  if (!url) {
    dataDir = mkdtempSync(path.join(tmpdir(), 'voxly-load-'))
    const port = 18000 + Math.floor(Math.random() * 1000)
    server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(__dirname, '../dist/server.cjs')], {
      env: {
        ...process.env,
        PORT: String(port),
        HOST: '127.0.0.1',
        DATA_DIR: dataDir,
        LOG_LEVEL: 'warn',
        TRUST_PROXY: '1',
        MAX_CONNECTIONS: '20000',
        MAX_CONNECTIONS_PER_IP: '100000',
        NEW_IDENTITIES_PER_IP: '100000',
        ADMIN_TOKEN: 'load-test-admin',
      },
      stdio: ['ignore', 'inherit', 'inherit'],
    })
    url = `ws://127.0.0.1:${port}/ws`
    for (let i = 0; i < 50; i++) {
      try {
        const r = await fetch(`http://127.0.0.1:${port}/health`)
        if (r.ok) break
      } catch {
        /* not up yet */
      }
      await new Promise((r) => setTimeout(r, 100))
    }
  }

  console.log(`Load test: ${clients} users, ${workers} workers, ${durationSec}s, calls ${callMin}-${callMax}ms -> ${url}`)
  const perWorker = Math.ceil(clients / workers)
  const totals = new Map<number, WorkerStats>()
  const allLatencies: number[] = []
  const t0 = Date.now()
  const cpu0 = server?.pid ? cpuTicks(server.pid) : 0
  let peakRss = 0
  let peakConnected = 0

  const done = Array.from({ length: workers }, (_, w) => {
    const worker = new Worker(__filename, {
      workerData: { url, count: Math.min(perWorker, clients - w * perWorker), durationMs: durationSec * 1000, callMin, callMax, workerIndex: w },
      execArgv: ['--import', 'tsx'],
    })
    worker.on('message', (msg: { type: string; stats: WorkerStats }) => {
      totals.set(w, msg.stats)
      allLatencies.push(...msg.stats.latencies)
    })
    return new Promise<void>((resolve) => worker.on('exit', () => resolve()))
  })

  const sampler = setInterval(() => {
    let connected = 0
    let matches = 0
    for (const s of totals.values()) {
      connected += s.connected
      matches += s.matches
    }
    peakConnected = Math.max(peakConnected, connected)
    const rss = server?.pid ? rssMb(server.pid) : 0
    peakRss = Math.max(peakRss, rss)
    const elapsed = ((Date.now() - t0) / 1000).toFixed(0)
    console.log(`  t=${elapsed}s connected=${connected} matches=${matches}${server ? ` serverRSS=${rss}MB` : ''}`)
  }, 5000)

  await Promise.all(done)
  clearInterval(sampler)
  const elapsedSec = (Date.now() - t0) / 1000
  const ticksPerSec = 100 // Linux default USER_HZ
  const cpuPct = server?.pid ? ((cpuTicks(server.pid) - cpu0) / ticksPerSec / elapsedSec) * 100 : 0

  const agg = { connected: 0, matches: 0, signalsIn: 0, chatsIn: 0, unexpectedCloses: 0, connectFailures: 0, errors: {} as Record<string, number> }
  for (const s of totals.values()) {
    agg.connected += s.connected
    agg.matches += s.matches
    agg.signalsIn += s.signalsIn
    agg.chatsIn += s.chatsIn
    agg.unexpectedCloses += s.unexpectedCloses
    agg.connectFailures += s.connectFailures
    for (const [k, v] of Object.entries(s.errors)) agg.errors[k] = (agg.errors[k] ?? 0) + v
  }
  const lat = allLatencies.sort((a, b) => a - b)
  const result = {
    users: clients,
    peakConnected,
    durationSec: Math.round(elapsedSec),
    matches: agg.matches,
    matchesPerSec: +(agg.matches / elapsedSec).toFixed(1),
    signalsRelayed: agg.signalsIn,
    chatsDelivered: agg.chatsIn,
    matchLatencyMs: { p50: pct(lat, 50), p95: pct(lat, 95), p99: pct(lat, 99), max: lat[lat.length - 1] ?? 0 },
    errors: agg.errors,
    unexpectedCloses: agg.unexpectedCloses,
    connectFailures: agg.connectFailures,
    ...(server ? { serverCpuPercentOfOneCore: +cpuPct.toFixed(1), serverPeakRssMb: peakRss } : {}),
  }
  console.log('\nRESULT ' + JSON.stringify(result, null, 2))
  if (server) {
    server.kill('SIGTERM')
    await new Promise((r) => setTimeout(r, 500))
    rmSync(dataDir, { recursive: true, force: true })
  }
  process.exit(0)
}

if (isMainThread) void runMain()
else void runWorker()
