import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import WebSocket from 'ws'
import type { ClientMessage, ServerMessage, SearchPrefs } from '../../shared/protocol'
import { loadConfig, type Config } from '../src/config'
import { createLogger } from '../src/log'
import { startServer, type RunningServer } from '../src/server'

export const FAST: Partial<Config> = {
  graceMs: 700,
  byeGraceMs: 300,
  idleGraceMs: 150,
  interestWaitMs: 400,
  rematchCooldownMs: 60_000,
  rematchRelaxMs: 500,
  ringTimeoutMs: 900,
}

export interface TestServer extends RunningServer {
  dataDir: string
  cfg: Config
  wsUrl: string
}

export async function makeServer(
  overrides: Partial<Config> = {},
  opts: { dataDir?: string; fetchImpl?: typeof fetch } = {},
): Promise<TestServer> {
  const dataDir = opts.dataDir ?? mkdtempSync(path.join(tmpdir(), 'voxly-test-'))
  const cfg = loadConfig({}, { port: 0, host: '127.0.0.1', secret: 'x'.repeat(40), ...FAST, ...overrides, dataDir })
  const srv = await startServer(cfg, createLogger('error', true), { fetchImpl: opts.fetchImpl })
  return {
    ...srv,
    dataDir,
    cfg,
    wsUrl: srv.url.replace('http', 'ws') + '/ws',
    async close() {
      await srv.close()
    },
  }
}

export function cleanupDir(dir: string) {
  rmSync(dir, { recursive: true, force: true })
}

type Msg<T extends ServerMessage['t']> = Extract<ServerMessage, { t: T }>

export class TestClient {
  inbox: ServerMessage[] = []
  private waiters: { match: (m: ServerMessage) => boolean; resolve: (m: ServerMessage) => void }[] = []
  token = ''
  id = ''
  closed = false

  private constructor(readonly ws: WebSocket) {
    ws.on('message', (data) => {
      const m = JSON.parse(data.toString()) as ServerMessage
      const w = this.waiters.findIndex((x) => x.match(m))
      if (w >= 0) {
        const [waiter] = this.waiters.splice(w, 1)
        waiter.resolve(m)
      } else {
        this.inbox.push(m)
      }
    })
    ws.on('close', () => {
      this.closed = true
    })
  }

  static open(url: string, headers: Record<string, string> = {}): Promise<TestClient> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url, { headers })
      const c = new TestClient(ws)
      ws.once('open', () => resolve(c))
      ws.once('error', reject)
      ws.once('unexpected-response', (_req, res) => reject(new Error(`HTTP ${res.statusCode}`)))
    })
  }

  /** Open + hello + wait for welcome. */
  static async connect(
    url: string,
    hello: Partial<Extract<ClientMessage, { t: 'hello' }>> = {},
    headers: Record<string, string> = {},
  ): Promise<TestClient> {
    const c = await TestClient.open(url, headers)
    c.send({ t: 'hello', v: 1, ageOk: true, ...hello })
    const w = await c.waitFor('welcome')
    c.token = w.token
    c.id = w.me.id
    return c
  }

  /** Accepts malformed messages on purpose (tests probe validation). */
  send(msg: ClientMessage | { t: string; [k: string]: unknown }) {
    this.ws.send(JSON.stringify(msg))
  }

  waitFor<T extends ServerMessage['t']>(
    t: T,
    pred: (m: Msg<T>) => boolean = () => true,
    timeoutMs = 2500,
  ): Promise<Msg<T>> {
    const match = (m: ServerMessage) => m.t === t && pred(m as Msg<T>)
    const idx = this.inbox.findIndex(match)
    if (idx >= 0) return Promise.resolve(this.inbox.splice(idx, 1)[0] as Msg<T>)
    return new Promise((resolve, reject) => {
      const waiter = { match, resolve: (m: ServerMessage) => (clearTimeout(timer), resolve(m as Msg<T>)) }
      const timer = setTimeout(() => {
        this.waiters.splice(this.waiters.indexOf(waiter), 1)
        reject(new Error(`timeout waiting for "${t}"; inbox: ${this.inbox.map((m) => m.t).join(',')}`))
      }, timeoutMs)
      this.waiters.push(waiter)
    })
  }

  /** Resolves true if a message of type `t` arrives within `ms`. */
  async receives<T extends ServerMessage['t']>(t: T, ms = 300, pred: (m: Msg<T>) => boolean = () => true) {
    try {
      await this.waitFor(t, pred, ms)
      return true
    } catch {
      return false
    }
  }

  find(prefs: Partial<SearchPrefs> = {}) {
    this.send({
      t: 'find',
      prefs: { mode: 'voice', interests: [], wantGender: 'any', countries: [], excludeCountries: [], ...prefs },
    })
  }

  close() {
    this.ws.close()
  }

  /** Simulate a network drop (no close handshake). */
  drop() {
    this.ws.terminate()
  }

  closedPromise(): Promise<void> {
    if (this.closed) return Promise.resolve()
    return new Promise((r) => this.ws.once('close', () => r()))
  }
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Match two connected clients in the given mode and return both room infos. */
export async function pair(a: TestClient, b: TestClient, prefs: Partial<SearchPrefs> = {}) {
  a.find(prefs)
  await a.waitFor('searching')
  b.find(prefs)
  const ma = await a.waitFor('matched')
  const mb = await b.waitFor('matched')
  return { ra: ma.room, rb: mb.room }
}
