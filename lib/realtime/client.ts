'use client'

import { SERVER_URL, WS_URL } from '@/lib/config'
import {
  LIMITS,
  PROTOCOL_VERSION,
  type BlockedUser,
  type ClientMessage,
  type DirectMessage,
  type FriendInfo,
  type FriendRequestInfo,
  type GameState,
  type Gender,
  type Me,
  type Mode,
  type ReportReason,
  type RoomEndReason,
  type RoomInfo,
  type SearchPrefs,
  type ServerMessage,
} from '@/shared/protocol'
import { normalizeCountry, normalizeInterests } from '@/shared/validate'
import { prepareImage, recentChats, sounds, type RecentChat } from './extras'
import { KEYS, storage } from './storage'
import { createStore, useStore } from './store'
import { VOICE_IDLE, VoiceEngine, type VoiceUi } from './voice'

/* ------------------------------------------------------------------ */
/* State                                                               */
/* ------------------------------------------------------------------ */

export interface ChatLine {
  id: string
  from: 'me' | 'peer' | 'system'
  text?: string
  img?: string
  at: number
  status?: 'sending' | 'sent' | 'failed'
  error?: string
}

export interface RoomState {
  info: RoomInfo
  lines: ChatLine[]
  peerTyping: boolean
  peerAway: boolean
  ended: RoomEndReason | null
  /** Text room: pending request to start a voice call. */
  callReq: 'in' | 'out' | null
  friendReq: 'none' | 'sent' | 'received' | 'friends'
  game: GameState | null
  reported: boolean
}

export interface Toast {
  id: number
  text: string
  kind: 'info' | 'success' | 'error'
}

export interface DmThread {
  msgs: (DirectMessage & { cid?: string; failed?: boolean })[]
  loaded: boolean
  more: boolean
  loading: boolean
}

export type ConnState = 'idle' | 'connecting' | 'open' | 'reconnecting' | 'replaced' | 'banned' | 'outdated' | 'error'

export interface VoxState {
  conn: ConnState
  connError: string | null
  needCaptcha: boolean
  banned: { until: number; reason: string } | null
  me: Me | null
  profileError: string | null
  online: number
  phase: 'idle' | 'searching' | 'room'
  searchSince: number
  prefs: SearchPrefs
  room: RoomState | null
  voice: VoiceUi
  friends: FriendInfo[]
  requests: FriendRequestInfo[]
  dms: Record<string, DmThread>
  activeDm: string | null
  ring: { id: string; dir: 'in' | 'out'; peer: { id: string; name: string; country: string } } | null
  blocks: BlockedUser[]
  recent: RecentChat[]
  toasts: Toast[]
  linkCode: { code: string; expires: number } | null
  autoNext: boolean
}

export const DEFAULT_PREFS: SearchPrefs = {
  mode: 'voice',
  interests: [],
  wantGender: 'any',
  countries: [],
  excludeCountries: [],
}

export const voxStore = createStore<VoxState>({
  conn: 'idle',
  connError: null,
  needCaptcha: false,
  banned: null,
  me: null,
  profileError: null,
  online: 0,
  phase: 'idle',
  searchSince: 0,
  prefs: DEFAULT_PREFS,
  room: null,
  voice: VOICE_IDLE,
  friends: [],
  requests: [],
  dms: {},
  activeDm: null,
  ring: null,
  blocks: [],
  recent: [],
  toasts: [],
  linkCode: null,
  autoNext: true,
})

export function useVox<S>(selector: (s: VoxState) => S): S {
  return useStore(voxStore, selector)
}

const END_TEXT: Record<RoomEndReason, string> = {
  self: 'You left the chat.',
  skip: 'Your partner skipped to someone new.',
  left: 'Your partner ended the chat.',
  disconnect: 'Your partner lost their connection.',
  banned: 'You were removed from the chat.',
  replaced: 'Chat moved to another tab.',
}

const REJECT_TEXT: Record<string, string> = {
  links: 'Links are not allowed with strangers. Add them as a friend first.',
  rate: 'You are sending messages too fast.',
  too_long: `Message is too long (max ${LIMITS.chatMax} characters).`,
  empty: 'Message is empty.',
  spam: 'This looks like spam and was not sent.',
  not_friends: 'You are no longer friends.',
}

let lineSeq = 0
const system = (text: string): ChatLine => ({ id: `sys${++lineSeq}`, from: 'system', text, at: Date.now() })
const randomId = () => Math.random().toString(36).slice(2, 12)

/* ------------------------------------------------------------------ */
/* Client                                                              */
/* ------------------------------------------------------------------ */

/**
 * One WebSocket to the realtime server for the whole page. Reconnects by
 * itself (exponential backoff, instantly when the network comes back or the
 * tab becomes visible) and resumes the chat in progress.
 */
export class VoxClient {
  readonly voice: VoiceEngine
  private ws: WebSocket | null = null
  private wanted = false
  private everOpen = false
  private attempts = 0
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private heartbeat: ReturnType<typeof setInterval> | null = null
  private lastRx = 0
  private typingTimer: ReturnType<typeof setTimeout> | null = null
  private lastTypingSent = 0
  private autoNextTimer: ReturnType<typeof setTimeout> | null = null
  private stopRing: (() => void) | null = null
  private outbox: { roomId: string; msg: ClientMessage }[] = []
  private pendingLink: string | null = null
  /** A name/gender change made before the server said welcome; sent right after it. */
  private pendingProfile: { name?: string; gender?: Gender } | null = null
  private captchaToken: string | null = null
  private geo: Promise<string> | null = null
  private listenersBound = false
  private initialized = false
  private presenceToasts = new Map<string, number>()

  constructor() {
    this.voice = new VoiceEngine(
      (roomId, d) => this.send({ t: 'signal', r: roomId, d }),
      (ui) => voxStore.set({ voice: ui }),
    )
    if (typeof window !== 'undefined') {
      // Support / test hooks, e.g. `await voxDebug.stats()` in the browser console.
      ;(window as unknown as { voxDebug: unknown }).voxDebug = {
        stats: () => this.voice.debugStats(),
        state: () => voxStore.get(),
        /** Simulate a network drop of the signaling socket. */
        dropSocket: () => this.ws?.close(3001, 'debug drop'),
      }
    }
  }

  private get s() {
    return voxStore.get()
  }

  private set(patch: Partial<VoxState> | ((s: VoxState) => Partial<VoxState>)) {
    voxStore.set(patch)
  }

  /** Load what this browser remembers (call once on the client). */
  init() {
    if (this.initialized) return
    this.initialized = true
    const saved = storage.getJSON<Partial<SearchPrefs>>(KEYS.prefs, {})
    this.set({
      prefs: {
        ...DEFAULT_PREFS,
        ...saved,
        interests: normalizeInterests(saved.interests),
      },
      autoNext: storage.get(KEYS.autoNext) !== '0',
      recent: recentChats.load(),
    })
  }

  /* ---------------- connection ---------------- */

  connect() {
    this.init()
    this.wanted = true
    this.bindListeners()
    if (!WS_URL) {
      this.set({ conn: 'error', connError: 'The voice server address is not configured (NEXT_PUBLIC_VOICE_SERVER_URL).' })
      return
    }
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) return
    this.open()
  }

  /** Leave the page: close everything and release the microphone. */
  disconnect() {
    this.wanted = false
    this.clearTimers()
    const ws = this.ws
    this.ws = null
    if (ws) {
      try {
        if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'bye' }))
        ws.close(1000)
      } catch {
        /* ignore */
      }
    }
    this.voice.stop()
    this.voice.releaseMic()
    this.stopRing?.()
    this.stopRing = null
    this.set({ conn: 'idle', phase: 'idle', room: null, ring: null })
  }

  /** After "opened in another tab": take the session back. */
  takeOver() {
    this.set({ conn: 'connecting', connError: null })
    this.wanted = true
    this.open()
  }

  setCaptcha(token: string) {
    this.captchaToken = token
    if (this.s.needCaptcha) {
      this.set({ needCaptcha: false })
      this.reopen()
    }
  }

  private reopen() {
    const ws = this.ws
    this.ws = null
    try {
      ws?.close()
    } catch {
      /* ignore */
    }
    this.open()
  }

  private open() {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer)
    this.reconnectTimer = null
    this.set({ conn: this.everOpen ? 'reconnecting' : 'connecting' })
    this.geo ??= this.fetchCountry()
    let ws: WebSocket
    try {
      ws = new WebSocket(WS_URL)
    } catch {
      this.scheduleReconnect()
      return
    }
    this.ws = ws
    ws.onopen = () => {
      if (this.ws !== ws) return
      this.lastRx = Date.now()
      void this.sendHello(ws)
    }
    ws.onmessage = (ev) => {
      if (this.ws !== ws) return
      this.lastRx = Date.now()
      let m: ServerMessage
      try {
        m = JSON.parse(String(ev.data))
      } catch {
        return
      }
      try {
        this.handle(m)
      } catch (err) {
        console.error('[vox] failed to handle', m.t, err)
      }
    }
    ws.onclose = (ev) => {
      if (this.ws !== ws) return
      this.ws = null
      this.onClosed(ev.code)
    }
  }

  private async sendHello(ws: WebSocket) {
    // Country hint (only used when the server has no geo header of its own).
    const country = await Promise.race([this.geo!, new Promise<string>((r) => setTimeout(() => r('XX'), 800))])
    if (this.ws !== ws || ws.readyState !== WebSocket.OPEN) return
    const token = storage.get(KEYS.token)
    const hello: ClientMessage = {
      t: 'hello',
      v: PROTOCOL_VERSION,
      ageOk: storage.get(KEYS.ageOk) === '1',
      ...(token ? { token } : {}),
      ...(country !== 'XX' ? { country } : {}),
      ...(this.captchaToken ? { captcha: this.captchaToken } : {}),
      ...(this.pendingLink ? { link: this.pendingLink } : {}),
    }
    this.pendingLink = null
    ws.send(JSON.stringify(hello))
  }

  private async fetchCountry(): Promise<string> {
    const cached = storage.getJSON<{ c: string; at: number } | null>(KEYS.country, null)
    if (cached && Date.now() - cached.at < 24 * 3600_000) return cached.c
    try {
      const res = await fetch('/api/geo', { signal: AbortSignal.timeout(3000) })
      const data = (await res.json()) as { country?: string }
      const c = normalizeCountry(data.country)
      storage.setJSON(KEYS.country, { c, at: Date.now() })
      return c
    } catch {
      return 'XX'
    }
  }

  private onClosed(code: number) {
    this.stopHeartbeat()
    this.voice.setSignalingOnline(false)
    if (code === 4001) {
      this.wanted = false
      this.voice.stop()
      this.set({ conn: 'replaced', phase: 'idle', room: null })
      return
    }
    if (code === 4003) {
      this.wanted = false
      this.voice.stop()
      this.set({ conn: 'banned', phase: 'idle', room: null })
      return
    }
    if (code === 4000) {
      this.wanted = false
      this.set({ conn: 'outdated' })
      return
    }
    if (!this.wanted) {
      this.set({ conn: 'idle' })
      return
    }
    if (code === 4005) {
      this.set({ conn: 'error', connError: 'Too many new visitors from your network right now. Retrying in a minute…' })
      this.reconnectTimer = setTimeout(() => this.open(), 60_000)
      return
    }
    this.set({ conn: 'reconnecting' })
    this.scheduleReconnect()
  }

  private scheduleReconnect() {
    if (!this.wanted || this.reconnectTimer) return
    const base = Math.min(8000, 400 * 2 ** this.attempts)
    const delay = Math.round(base * (0.7 + Math.random() * 0.6))
    this.attempts = Math.min(this.attempts + 1, 6)
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null
      if (this.wanted) this.open()
    }, delay)
  }

  /** Reconnect right away (network came back / tab visible again). */
  private reconnectNow() {
    if (!this.wanted || !WS_URL) return
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      if (Date.now() - this.lastRx > 20_000) this.send({ t: 'ping' })
      return
    }
    if (this.ws && this.ws.readyState === WebSocket.CONNECTING) return
    this.attempts = 0
    this.open()
  }

  private startHeartbeat() {
    this.stopHeartbeat()
    this.heartbeat = setInterval(() => {
      const ws = this.ws
      if (!ws || ws.readyState !== WebSocket.OPEN) return
      if (Date.now() - this.lastRx > 40_000) {
        // Silent dead connection (common on mobile networks): drop it and reconnect.
        this.ws = null
        try {
          ws.close()
        } catch {
          /* ignore */
        }
        this.onClosed(1006)
        return
      }
      ws.send(JSON.stringify({ t: 'ping' }))
    }, 15_000)
  }

  private stopHeartbeat() {
    if (this.heartbeat) clearInterval(this.heartbeat)
    this.heartbeat = null
  }

  private clearTimers() {
    this.stopHeartbeat()
    for (const t of [this.reconnectTimer, this.typingTimer, this.autoNextTimer]) if (t) clearTimeout(t)
    this.reconnectTimer = this.typingTimer = this.autoNextTimer = null
  }

  private bindListeners() {
    if (this.listenersBound || typeof window === 'undefined') return
    this.listenersBound = true
    window.addEventListener('online', () => this.reconnectNow())
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') this.reconnectNow()
    })
    window.addEventListener('pagehide', () => {
      if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ t: 'bye' }))
    })
  }

  private send(msg: ClientMessage): boolean {
    const ws = this.ws
    if (!ws || ws.readyState !== WebSocket.OPEN) return false
    ws.send(JSON.stringify(msg))
    return true
  }

  /* ---------------- incoming ---------------- */

  private handle(m: ServerMessage) {
    switch (m.t) {
      case 'welcome':
        return this.onWelcome(m)
      case 'pong':
        return
      case 'online':
        return this.set({ online: m.n })
      case 'ice':
        return this.voice.setIce(m.servers)
      case 'me':
        return this.set({ me: m.me, profileError: null })
      case 'searching':
        if (this.s.phase !== 'room') this.set({ phase: 'searching', searchSince: Date.now() })
        return
      case 'idle':
        if (this.s.phase === 'searching') this.set({ phase: 'idle' })
        return
      case 'matched':
        return this.onMatched(m.room)
      case 'room_end':
        return this.onRoomEnd(m.r, m.reason)
      case 'peer_away':
        this.voice.setPeerAway(true)
        return this.patchRoom(m.r, (r) => ({
          peerAway: true,
          lines: [...r.lines, system('Partner’s connection dropped — waiting for them to come back…')],
        }))
      case 'peer_back':
        this.voice.setPeerAway(false)
        return this.patchRoom(m.r, (r) => ({ peerAway: false, lines: [...r.lines, system('Partner is back.')] }))
      case 'signal':
        if (this.s.room?.info.id === m.r && !this.s.room.ended) this.voice.handleSignal(m.r, m.d)
        return
      case 'chat':
        if (document.visibilityState === 'hidden') sounds.message()
        return this.patchRoom(m.r, (r) => ({
          peerTyping: false,
          lines: [...r.lines, { id: m.id, from: 'peer', text: m.text, img: m.img, at: m.at }],
        }))
      case 'chat_ack':
        return this.patchLine(m.cid, { id: m.id, status: 'sent' })
      case 'chat_rej':
        return this.patchLine(m.cid, { status: 'failed', error: REJECT_TEXT[m.reason] ?? 'Not sent' })
      case 'typing':
        if (this.typingTimer) clearTimeout(this.typingTimer)
        this.typingTimer = setTimeout(() => this.patchRoom(m.r, () => ({ peerTyping: false })), 3500)
        return this.patchRoom(m.r, () => ({ peerTyping: true }))
      case 'call_req':
        sounds.message()
        return this.patchRoom(m.r, (r) => ({
          callReq: 'in',
          lines: [...r.lines, system(`${r.info.peer.name} wants to start a voice call.`)],
        }))
      case 'call_res':
        return this.patchRoom(m.r, (r) => ({
          callReq: null,
          lines: [...r.lines, system(`${r.info.peer.name} declined the voice call.`)],
        }))
      case 'voice':
        return this.onVoiceToggle(m.r, m.on)
      case 'friend_req':
        return this.onFriendReq(m.req, m.r)
      case 'friend_req_sent':
        this.upsertRequest(m.req)
        return this.patchRoom(m.r ?? '', (r) => ({
          friendReq: r.friendReq === 'friends' ? 'friends' : 'sent',
          lines: [...r.lines, system('Friend request sent.')],
        }))
      case 'friend_req_gone':
        return this.set((s) => ({ requests: s.requests.filter((r) => r.id !== m.id) }))
      case 'friend_added':
        return this.onFriendAdded(m.friend, m.r)
      case 'friend_removed':
        return this.set((s) => ({
          friends: s.friends.filter((f) => f.id !== m.id),
          activeDm: s.activeDm === m.id ? null : s.activeDm,
        }))
      case 'presence':
        return this.onPresence(m.id, m.online, m.busy, m.lastSeen)
      case 'blocks':
        return this.set({ blocks: m.list })
      case 'blocked':
        return this.set((s) => {
          if (s.blocks.some((b) => b.id === m.id)) return {}
          const name =
            s.friends.find((f) => f.id === m.id)?.name ?? (s.room?.info.peer.id === m.id ? s.room.info.peer.name : 'User')
          return { blocks: [{ id: m.id, name, at: Date.now() }, ...s.blocks] }
        })
      case 'report_ok':
        this.toast('Report sent. Thanks for keeping Voxly safe.', 'success')
        return this.patchRoom(m.r, () => ({ reported: true }))
      case 'dm':
        return this.onDm(m.msg)
      case 'dm_ack':
        return this.onDmAck(m.cid, m.msg)
      case 'dm_rej':
        return this.set((s) => {
          const dms = { ...s.dms }
          for (const [k, t] of Object.entries(dms)) {
            if (t.msgs.some((x) => x.cid === m.cid)) {
              dms[k] = { ...t, msgs: t.msgs.map((x) => (x.cid === m.cid ? { ...x, failed: true } : x)) }
            }
          }
          return { dms }
        })
      case 'dm_history':
        return this.onDmHistory(m.with, m.msgs, m.more)
      case 'ring_in':
        sounds.unlock()
        this.stopRing?.()
        this.stopRing = sounds.ringStart()
        return this.set({ ring: { id: m.id, dir: 'in', peer: m.from } })
      case 'ring_out': {
        const f = this.s.friends.find((x) => x.id === m.to)
        return this.set({ ring: { id: m.id, dir: 'out', peer: { id: m.to, name: f?.name ?? 'Friend', country: f?.country ?? 'XX' } } })
      }
      case 'ring_end':
        return this.onRingEnd(m.reason)
      case 'game':
        return this.patchRoom(m.r, () => ({ game: m.state }))
      case 'link_code':
        return this.set({ linkCode: { code: m.code, expires: m.expires } })
      case 'switch':
        // This Google account already has a saved identity: become it.
        storage.set(KEYS.token, m.token)
        this.voice.stop()
        this.set({ room: null, phase: 'idle', friends: [], requests: [], dms: {}, activeDm: null, blocks: [] })
        this.toast('Signed in — your saved friends are back.', 'success')
        this.reopen()
        return
      case 'banned':
        this.voice.stop()
        return this.set({ banned: { until: m.until, reason: m.reason }, conn: 'banned', phase: 'idle', room: null })
      case 'replaced':
        return
      case 'notice':
        return this.toast(m.msg, m.level === 'warn' ? 'error' : 'info')
      case 'error':
        return this.onError(m.code, m.ref, m.msg)
    }
  }

  private onWelcome(m: Extract<ServerMessage, { t: 'welcome' }>) {
    this.attempts = 0
    this.everOpen = true
    storage.set(KEYS.token, m.token)
    this.captchaToken = null
    this.voice.setIce(m.ice)
    this.voice.setSignalingOnline(true)
    this.startHeartbeat()
    const prev = this.s.room
    this.set({
      conn: 'open',
      connError: null,
      needCaptcha: false,
      banned: null,
      me: m.me,
      online: m.online,
      friends: m.friends,
      requests: m.requests,
    })
    if (this.pendingProfile) {
      const p = this.pendingProfile
      this.pendingProfile = null
      this.send({ t: 'profile', ...p })
    }

    if (m.room) {
      const room = m.room
      if (prev && prev.info.id === room.id && !prev.ended) {
        this.set({ phase: 'room', room: { ...prev, info: room, peerAway: room.peerAway } })
      } else {
        this.set({
          phase: 'room',
          room: { ...this.newRoom(room), lines: [system('Reconnected to your chat.')] },
        })
      }
      this.voice.setPeerAway(room.peerAway)
      if (room.voice) this.voice.start(room.id, room.role, true)
      else this.voice.stop()
      this.flushOutbox(room.id)
      return
    }

    // No live chat on the server.
    this.failOutbox()
    if (prev && !prev.ended) {
      this.voice.stop()
      this.set({
        room: { ...prev, ended: 'disconnect', lines: [...prev.lines, system('This chat ended while you were offline.')] },
      })
    }
    if (this.s.phase === 'searching') this.send({ t: 'find', prefs: this.s.prefs })
  }

  private newRoom(info: RoomInfo): RoomState {
    return {
      info,
      lines: [],
      peerTyping: false,
      peerAway: info.peerAway,
      ended: null,
      callReq: null,
      friendReq: info.isFriend ? 'friends' : this.s.requests.some((r) => r.id === info.peer.id) ? 'sent' : 'none',
      game: null,
      reported: false,
    }
  }

  private onMatched(info: RoomInfo) {
    if (this.autoNextTimer) clearTimeout(this.autoNextTimer)
    this.autoNextTimer = null
    this.stopRing?.()
    this.stopRing = null
    const prev = this.s.room
    if (prev && !prev.ended && prev.info.id !== info.id) recentChats.finish(prev.info.id)
    this.set({
      phase: 'room',
      ring: null,
      room: this.newRoom(info),
      recent: recentChats.add({
        roomId: info.id,
        name: info.peer.name,
        country: info.peer.country,
        mode: info.mode,
        kind: info.kind,
        at: Date.now(),
        durationSec: 0,
      }),
    })
    if (info.voice) this.voice.start(info.id, info.role)
    else this.voice.stop()
    sounds.matched()
  }

  private onRoomEnd(roomId: string, reason: RoomEndReason) {
    const room = this.s.room
    if (!room || room.info.id !== roomId) return
    this.voice.stop()
    if (room.ended) return
    const recent = recentChats.finish(roomId)
    this.set({
      recent,
      room: {
        ...room,
        ended: reason,
        peerTyping: false,
        callReq: null,
        lines: [...room.lines, system(END_TEXT[reason])],
      },
    })
    const autoNext =
      this.s.autoNext && reason !== 'self' && reason !== 'banned' && room.info.kind === 'random' && room.info.mode === 'voice'
    if (autoNext) {
      this.autoNextTimer = setTimeout(() => {
        this.autoNextTimer = null
        const cur = this.s.room
        if (cur?.info.id === roomId && cur.ended && this.s.phase === 'room') this.next()
      }, 1800)
    }
  }

  private onVoiceToggle(roomId: string, on: boolean) {
    const room = this.s.room
    if (!room || room.info.id !== roomId) return
    this.patchRoom(roomId, (r) => ({
      callReq: null,
      info: { ...r.info, voice: on },
      lines: [...r.lines, system(on ? 'Voice call started.' : 'Voice call ended. You can keep chatting.')],
    }))
    if (on) this.voice.start(roomId, room.info.role)
    else this.voice.stop()
  }

  private onFriendReq(req: FriendRequestInfo, roomId?: string) {
    this.upsertRequest(req)
    const room = this.s.room
    if (roomId && room?.info.id === roomId) {
      this.patchRoom(roomId, (r) => ({
        friendReq: r.friendReq === 'friends' ? 'friends' : 'received',
        lines: [...r.lines, system(`${req.name} wants to be friends${req.msg ? `: “${req.msg}”` : '.'}`)],
      }))
    } else {
      this.toast(`${req.name} sent you a friend request`, 'info')
    }
  }

  private upsertRequest(req: FriendRequestInfo) {
    this.set((s) => ({ requests: [req, ...s.requests.filter((r) => !(r.id === req.id && r.dir === req.dir))] }))
  }

  private onFriendAdded(friend: FriendInfo, roomId?: string) {
    this.set((s) => ({
      friends: [friend, ...s.friends.filter((f) => f.id !== friend.id)],
      requests: s.requests.filter((r) => r.id !== friend.id),
    }))
    const room = this.s.room
    if (room && (room.info.id === roomId || room.info.peer.id === friend.id)) {
      this.patchRoom(room.info.id, (r) => ({
        friendReq: 'friends',
        info: { ...r.info, isFriend: true, peer: { ...r.info.peer, id: friend.id } },
        lines: [...r.lines, system(`You and ${friend.name} are now friends! You can message and call each other any time.`)],
      }))
    } else {
      this.toast(`You and ${friend.name} are now friends`, 'success')
    }
  }

  private onPresence(id: string, online: boolean, busy: boolean, lastSeen: number) {
    let cameOnline = false
    let name = ''
    this.set((s) => ({
      friends: s.friends.map((f) => {
        if (f.id !== id) return f
        cameOnline = online && !f.online
        name = f.name
        return { ...f, online, busy, lastSeen }
      }),
    }))
    if (cameOnline) {
      const last = this.presenceToasts.get(id) ?? 0
      if (Date.now() - last > 5 * 60_000) {
        this.presenceToasts.set(id, Date.now())
        this.toast(`${name} is online`, 'info')
      }
    }
  }

  private onDm(msg: DirectMessage) {
    const other = msg.from
    const thread = this.s.dms[other]
    if (thread?.loaded) {
      this.set((s) => ({ dms: { ...s.dms, [other]: { ...thread, msgs: [...thread.msgs, msg] } } }))
    }
    if (this.s.activeDm === other && document.visibilityState === 'visible') {
      this.send({ t: 'dm_read', with: other })
    } else {
      this.set((s) => ({ friends: s.friends.map((f) => (f.id === other ? { ...f, unread: f.unread + 1 } : f)) }))
      const name = this.s.friends.find((f) => f.id === other)?.name ?? 'A friend'
      sounds.message()
      this.toast(`${name}: ${msg.text ?? '📷 Photo'}`.slice(0, 90), 'info')
    }
  }

  private onDmAck(cid: string, msg: DirectMessage) {
    const t = this.s.dms[msg.to]
    if (!t) return
    this.set((s) => ({
      dms: { ...s.dms, [msg.to]: { ...t, msgs: t.msgs.map((x) => (x.cid === cid ? { ...msg } : x)) } },
    }))
  }

  private onDmHistory(other: string, msgs: DirectMessage[], more: boolean) {
    this.set((s) => {
      const t = s.dms[other] ?? { msgs: [], loaded: false, more: true, loading: false }
      const known = new Set(t.msgs.map((x) => x.id))
      return {
        dms: {
          ...s.dms,
          [other]: { msgs: [...msgs.filter((x) => !known.has(x.id)), ...t.msgs], loaded: true, more, loading: false },
        },
      }
    })
  }

  private onRingEnd(reason: string) {
    this.stopRing?.()
    this.stopRing = null
    const ring = this.s.ring
    this.set({ ring: null })
    if (!ring || reason === 'accepted') return
    const who = ring.peer.name
    const text: Record<string, string> = {
      declined: ring.dir === 'out' ? `${who} declined the call` : 'Call declined',
      cancelled: ring.dir === 'in' ? `Missed call from ${who}` : '',
      timeout: ring.dir === 'out' ? `${who} didn’t answer` : `Missed call from ${who}`,
      offline: `${who} is offline`,
      busy: `${who} is busy`,
      not_friends: 'You can only call friends',
    }
    if (text[reason]) this.toast(text[reason], reason === 'declined' || reason === 'cancelled' ? 'info' : 'error')
  }

  private onError(code: string, ref?: string, msg?: string) {
    switch (code) {
      case 'age_required':
        storage.remove(KEYS.ageOk)
        this.wanted = false
        this.set({ conn: 'idle' })
        return
      case 'captcha':
        this.set({ needCaptcha: true, conn: 'error', connError: 'Please complete the quick human check.' })
        return
      case 'too_many_identities':
        this.set({ conn: 'error', connError: msg ?? 'Too many new sessions from your network.' })
        return
      case 'link_invalid':
        this.toast('That link code is invalid or expired.', 'error')
        return
      case 'rate_limited':
        if (ref !== 'signal') this.toast('Slow down a little 🙂', 'error')
        return
      case 'friends_full':
        this.toast(`Friend list is full (max ${LIMITS.friendsMax}).`, 'error')
        return
      case 'not_friends':
        this.toast('You are not friends anymore.', 'error')
        return
      case 'bad_request':
        if (ref === 'profile') this.set({ profileError: msg ?? 'Invalid profile' })
        else if (msg) this.toast(msg, 'error')
        return
      case 'version':
        this.set({ conn: 'outdated' })
        return
      case 'auth':
        if (ref === 'google') this.toast(msg ?? 'Google sign-in failed', 'error')
        return
      default:
        return
    }
  }

  /* ---------------- helpers ---------------- */

  private patchRoom(roomId: string, fn: (r: RoomState) => Partial<RoomState>) {
    const room = this.s.room
    if (!room || room.info.id !== roomId) return
    this.set({ room: { ...room, ...fn(room) } })
  }

  private patchLine(cid: string, patch: Partial<ChatLine>) {
    const room = this.s.room
    if (!room || !room.lines.some((l) => l.id === cid)) return
    this.set({ room: { ...room, lines: room.lines.map((l) => (l.id === cid ? { ...l, ...patch } : l)) } })
  }

  private flushOutbox(roomId: string) {
    const items = this.outbox
    this.outbox = []
    for (const it of items) {
      if (it.roomId === roomId) this.send(it.msg)
      else if (it.msg.t === 'chat') this.patchLine(it.msg.cid, { status: 'failed', error: 'Not sent: chat ended' })
    }
  }

  private failOutbox() {
    for (const it of this.outbox) {
      if (it.msg.t === 'chat') this.patchLine(it.msg.cid, { status: 'failed', error: 'Not sent: chat ended' })
    }
    this.outbox = []
  }

  toast(text: string, kind: Toast['kind'] = 'info') {
    const id = Date.now() + Math.random()
    this.set((s) => ({ toasts: [...s.toasts.slice(-3), { id, text, kind }] }))
    setTimeout(() => this.dismissToast(id), 4500)
  }

  dismissToast(id: number) {
    this.set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }))
  }

  /* ---------------- actions: matchmaking ---------------- */

  /**
   * Start searching. Call from the Start button handler: voice mode asks for
   * the microphone and unlocks audio playback within that user gesture.
   */
  async start(prefs: SearchPrefs): Promise<boolean> {
    const clean: SearchPrefs = { ...prefs, interests: normalizeInterests(prefs.interests) }
    storage.setJSON(KEYS.prefs, clean)
    this.set({ prefs: clean })
    sounds.unlock()
    if (clean.mode === 'voice') {
      this.voice.unlockAudio()
      if (!(await this.voice.ensureMic())) return false
    } else {
      this.voice.releaseMic()
    }
    this.find(clean)
    return true
  }

  private find(prefs: SearchPrefs) {
    if (this.autoNextTimer) clearTimeout(this.autoNextTimer)
    this.autoNextTimer = null
    const room = this.s.room
    if (room && !room.ended) recentChats.finish(room.info.id)
    this.voice.stop()
    this.set({ phase: 'searching', searchSince: Date.now(), room: null })
    // Not connected yet (first tap on the call button): the welcome handler sends it.
    if (this.s.conn === 'open') this.send({ t: 'find', prefs })
  }

  /** Skip / Next: leave the current chat and find someone new with the same filters. */
  next() {
    const prefs = this.s.prefs
    if (prefs.mode === 'voice') this.voice.unlockAudio()
    if (prefs.mode === 'voice' && !this.voice.hasMic) {
      void this.start(prefs)
      return
    }
    this.find(prefs)
  }

  cancelSearch() {
    if (this.s.conn === 'open') this.send({ t: 'cancel' })
    this.set({ phase: 'idle' })
  }

  /** End the chat and go back to the start screen. */
  endChat() {
    if (this.autoNextTimer) clearTimeout(this.autoNextTimer)
    this.autoNextTimer = null
    const room = this.s.room
    if (room && !room.ended) {
      this.send({ t: 'leave', r: room.info.id, reason: 'end' })
      recentChats.finish(room.info.id)
    }
    this.voice.stop()
    this.set({ phase: 'idle', room: null, recent: recentChats.load() })
  }

  setAutoNext(v: boolean) {
    storage.set(KEYS.autoNext, v ? '1' : '0')
    this.set({ autoNext: v })
  }

  /** Change name/gender. Before the connection is ready, it is queued and sent after the welcome. */
  updateProfile(patch: { name?: string; gender?: Gender }) {
    this.set({ profileError: null })
    if (this.s.conn === 'open' && this.send({ t: 'profile', ...patch })) return
    this.pendingProfile = { ...this.pendingProfile, ...patch }
  }

  /** Save search preferences without starting (used by the next Start / Next). */
  setPrefs(patch: Partial<SearchPrefs>) {
    const clean: SearchPrefs = { ...this.s.prefs, ...patch }
    clean.interests = normalizeInterests(clean.interests)
    storage.setJSON(KEYS.prefs, clean)
    this.set({ prefs: clean })
  }

  /* ---------------- actions: in-chat ---------------- */

  sendChat(text: string) {
    const room = this.s.room
    const body = text.trim()
    if (!room || room.ended || !body) return
    const cid = randomId()
    this.set({ room: { ...room, lines: [...room.lines, { id: cid, from: 'me', text: body, at: Date.now(), status: 'sending' }] } })
    const msg: ClientMessage = { t: 'chat', r: room.info.id, text: body, cid }
    if (!this.send(msg)) this.outbox.push({ roomId: room.info.id, msg })
  }

  typing() {
    const room = this.s.room
    if (!room || room.ended) return
    const now = Date.now()
    if (now - this.lastTypingSent < 2000) return
    this.lastTypingSent = now
    this.send({ t: 'typing', r: room.info.id })
  }

  async sendImage(file: File) {
    const room = this.s.room
    if (!room || room.ended) return
    const tmp = randomId()
    this.set({ room: { ...room, lines: [...room.lines, { id: tmp, from: 'me', text: 'Sending photo…', at: Date.now(), status: 'sending' }] } })
    try {
      const blob = await prepareImage(file)
      const res = await fetch(`${SERVER_URL}/upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${storage.get(KEYS.token) ?? ''}`, 'X-Room': room.info.id, 'Content-Type': blob.type },
        body: blob,
      })
      const data = (await res.json().catch(() => ({}))) as { url?: string; id?: string; error?: string }
      if (!res.ok || !data.url) throw new Error(uploadError(res.status, data.error))
      this.patchLine(tmp, { id: data.id ?? tmp, text: undefined, img: data.url, status: 'sent' })
    } catch (err) {
      this.patchLine(tmp, { text: 'Photo not sent', status: 'failed', error: err instanceof Error ? err.message : 'Upload failed' })
    }
  }

  setMuted(muted: boolean) {
    this.voice.setMuted(muted)
  }

  /** Text chat: ask the partner to start a voice call. */
  async requestCall() {
    const room = this.s.room
    if (!room || room.ended || room.info.voice) return
    this.voice.unlockAudio()
    if (!(await this.voice.ensureMic())) return
    this.send({ t: 'call_req', r: room.info.id })
    this.patchRoom(room.info.id, (r) => ({ callReq: 'out', lines: [...r.lines, system('Asked to start a voice call…')] }))
  }

  async answerCall(accept: boolean) {
    const room = this.s.room
    if (!room || room.callReq !== 'in') return
    if (accept) {
      this.voice.unlockAudio()
      if (!(await this.voice.ensureMic())) return
    }
    this.send({ t: 'call_res', r: room.info.id, accept })
    this.patchRoom(room.info.id, () => ({ callReq: null }))
  }

  stopCall() {
    const room = this.s.room
    if (room?.info.voice && room.info.mode === 'text') this.send({ t: 'call_stop', r: room.info.id })
  }

  addFriend(msg?: string) {
    const room = this.s.room
    if (!room || room.ended) return
    this.send({ t: 'friend_req', r: room.info.id, ...(msg ? { msg } : {}) })
  }

  report(reason: ReportReason, details?: string, roomId?: string) {
    const r = roomId ?? this.s.room?.info.id
    if (!r) return
    this.send({ t: 'report', r, reason, ...(details ? { details } : {}) })
  }

  blockPeer() {
    const room = this.s.room
    if (!room) return
    this.send({ t: 'block', r: room.info.id })
    this.toast(`${room.info.peer.name} is blocked. You won’t be matched again.`, 'success')
  }

  game(op: 'invite' | 'accept' | 'decline' | 'move' | 'quit', cell?: number) {
    const room = this.s.room
    if (!room || room.ended) return
    this.send({ t: 'game', r: room.info.id, op, ...(cell !== undefined ? { cell } : {}) })
  }

  unlockAudio() {
    this.voice.unlockAudio()
  }

  /* ---------------- actions: friends ---------------- */

  acceptFriend(id: string) {
    this.send({ t: 'friend_accept', id })
  }

  declineFriend(id: string) {
    this.send({ t: 'friend_decline', id })
    this.set((s) => ({ requests: s.requests.filter((r) => r.id !== id) }))
  }

  removeFriend(id: string) {
    this.send({ t: 'friend_remove', id })
  }

  blockUser(id: string) {
    this.send({ t: 'block', id })
  }

  unblock(id: string) {
    this.send({ t: 'unblock', id })
  }

  loadBlocks() {
    this.send({ t: 'blocks' })
  }

  openDm(id: string | null) {
    this.set({ activeDm: id })
    if (!id) return
    const t = this.s.dms[id]
    if (!t?.loaded && !t?.loading) {
      this.set((s) => ({ dms: { ...s.dms, [id]: { msgs: t?.msgs ?? [], loaded: false, more: true, loading: true } } }))
      this.send({ t: 'dm_history', with: id })
    }
    this.send({ t: 'dm_read', with: id })
    this.set((s) => ({ friends: s.friends.map((f) => (f.id === id ? { ...f, unread: 0 } : f)) }))
  }

  loadOlderDm(id: string) {
    const t = this.s.dms[id]
    if (!t || t.loading || !t.more || !t.msgs.length) return
    this.set((s) => ({ dms: { ...s.dms, [id]: { ...t, loading: true } } }))
    this.send({ t: 'dm_history', with: id, before: t.msgs[0].id })
  }

  sendDm(to: string, text: string) {
    const body = text.trim()
    if (!body) return
    const cid = randomId()
    const t = this.s.dms[to] ?? { msgs: [], loaded: true, more: false, loading: false }
    const me = this.s.me?.id ?? ''
    const pending = { id: -Date.now(), cid, from: me, to, text: body, at: Date.now(), read: false }
    this.set((s) => ({ dms: { ...s.dms, [to]: { ...t, msgs: [...t.msgs, pending] } } }))
    if (!this.send({ t: 'dm', to, text: body, cid })) {
      this.set((s) => ({
        dms: { ...s.dms, [to]: { ...t, msgs: [...t.msgs, { ...pending, failed: true }] } },
      }))
    }
  }

  async sendDmImage(to: string, file: File) {
    try {
      const blob = await prepareImage(file)
      const res = await fetch(`${SERVER_URL}/upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${storage.get(KEYS.token) ?? ''}`, 'X-To': to, 'Content-Type': blob.type },
        body: blob,
      })
      const data = (await res.json().catch(() => ({}))) as { msg?: DirectMessage; error?: string }
      if (!res.ok || !data.msg) throw new Error(uploadError(res.status, data.error))
      const msg = data.msg
      this.set((s) => {
        const t = s.dms[to] ?? { msgs: [], loaded: true, more: false, loading: false }
        return { dms: { ...s.dms, [to]: { ...t, msgs: [...t.msgs, msg] } } }
      })
    } catch (err) {
      this.toast(err instanceof Error ? err.message : 'Photo not sent', 'error')
    }
  }

  async ring(friendId: string) {
    sounds.unlock()
    this.voice.unlockAudio()
    if (!(await this.voice.ensureMic())) {
      this.toast(this.s.voice.micError ?? 'Microphone needed for calls', 'error')
      return
    }
    this.send({ t: 'ring', to: friendId })
  }

  async answerRing(accept: boolean) {
    const ring = this.s.ring
    if (!ring || ring.dir !== 'in') return
    this.stopRing?.()
    this.stopRing = null
    if (accept) {
      this.voice.unlockAudio()
      if (!(await this.voice.ensureMic())) {
        this.toast(this.s.voice.micError ?? 'Microphone needed for calls', 'error')
        this.send({ t: 'ring_answer', id: ring.id, accept: false })
        return
      }
    }
    this.send({ t: 'ring_answer', id: ring.id, accept })
    if (!accept) this.set({ ring: null })
  }

  cancelRing() {
    const ring = this.s.ring
    if (!ring) return
    this.send({ t: 'ring_cancel', id: ring.id })
    this.set({ ring: null })
  }

  /* ---------------- actions: accounts ---------------- */

  googleLogin(credential: string) {
    this.send({ t: 'google', credential })
  }

  googleUnlink() {
    this.send({ t: 'google_unlink' })
  }

  /* ---------------- actions: device link ---------------- */

  createLinkCode() {
    this.send({ t: 'link_create' })
  }

  /** Use a code from another device: this browser becomes that identity. */
  useLinkCode(code: string) {
    const clean = code.trim().toUpperCase()
    if (!clean) return
    this.pendingLink = clean
    storage.remove(KEYS.token)
    this.voice.stop()
    this.set({ room: null, phase: 'idle', friends: [], requests: [], dms: {} })
    this.wanted = true
    this.reopen()
  }
}

function uploadError(status: number, code?: string): string {
  if (status === 413 || code === 'too_large') return 'Photo is too large (max 3 MB)'
  if (status === 415) return 'Only JPEG, PNG, WebP or GIF photos'
  if (status === 422) return 'This photo is not allowed'
  if (status === 429) return 'You are sending photos too fast'
  if (status === 401) return 'Reconnecting… try again in a moment'
  if (status === 403) return 'The chat has ended'
  return 'Photo upload failed'
}

let client: VoxClient | null = null

export function getVox(): VoxClient {
  client ??= new VoxClient()
  return client
}
