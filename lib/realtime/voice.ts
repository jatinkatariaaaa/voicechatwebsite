'use client'

import type { IceServer, SignalData } from '@/shared/protocol'

export type VoiceStatus = 'off' | 'mic' | 'connecting' | 'connected' | 'reconnecting' | 'failed'

export interface VoiceUi {
  status: VoiceStatus
  muted: boolean
  /** 0..5 */
  micLevel: number
  /** 0..5 */
  peerLevel: number
  /** The browser blocked playback; a tap is needed to hear the partner. */
  needsAudioUnlock: boolean
  micError: string | null
  /** Connected through a TURN relay (strict NAT). */
  relay: boolean
}

export const VOICE_IDLE: VoiceUi = {
  status: 'off',
  muted: false,
  micLevel: 0,
  peerLevel: 0,
  needsAudioUnlock: false,
  micError: null,
  relay: false,
}

type SendSignal = (roomId: string, d: SignalData) => boolean

// 44-byte silent WAV used to "unlock" the audio element inside a user gesture (iOS Safari).
const SILENT_WAV = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA='

const MAX_RECOVERY_ATTEMPTS = 5

function forceRelay(): boolean {
  try {
    return window.localStorage.getItem('voxly.forceRelay') === '1'
  } catch {
    return false
  }
}

function randomEpoch(): number {
  return 1 + Math.floor(Math.random() * 2_000_000_000)
}

export function micErrorText(err: unknown): string {
  const name = err instanceof DOMException || err instanceof Error ? err.name : ''
  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return 'Microphone permission is blocked. Tap the lock icon in the address bar, allow the microphone for this site, then try again.'
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'No microphone was found. Connect a mic or headset and try again.'
    case 'NotReadableError':
    case 'TrackStartError':
    case 'AbortError':
      return 'Your microphone is busy in another app (call, recorder, another tab). Close it and try again.'
    case 'SecurityError':
    case 'TypeError':
      return 'Voice chat needs a secure (https) page and a modern browser.'
    default:
      return 'Could not start the microphone. Please check your mic and try again.'
  }
}

/**
 * Owns the microphone, the RTCPeerConnection and audio playback for the
 * current voice chat.
 *
 * Signaling rules (mirrored by the server):
 *  - role 'a' is the only side that sends offers; role 'b' answers.
 *  - every new RTCPeerConnection gets a random epoch; ICE restarts keep it.
 *    Anything for another epoch is stale and ignored.
 *  - incoming signals are processed strictly in order on a promise chain,
 *    so an ICE candidate can never race ahead of its offer/answer.
 * Recovery: 'disconnected' gets a few seconds to self-heal, then role 'a'
 * restarts ICE (or builds a fresh connection after repeated failures);
 * role 'b' asks role 'a' to do so.
 */
export class VoiceEngine {
  private stream: MediaStream | null = null
  private micPromise: Promise<MediaStream> | null = null
  private pc: RTCPeerConnection | null = null
  private epoch = 0
  private roomId: string | null = null
  private role: 'a' | 'b' = 'a'
  private chain: Promise<void> = Promise.resolve()
  private pendingCands: RTCIceCandidateInit[] = []
  private ice: RTCIceServer[] = []
  private audioEl: HTMLAudioElement | null = null
  private ctx: AudioContext | null = null
  private micMeter: { src: MediaStreamAudioSourceNode; an: AnalyserNode } | null = null
  private peerMeter: { src: MediaStreamAudioSourceNode; an: AnalyserNode; stream: MediaStream } | null = null
  private levelTimer: ReturnType<typeof setInterval> | null = null
  private watchdog: ReturnType<typeof setTimeout> | null = null
  private attempts = 0
  private peerAway = false
  private signalingOnline = true
  private ui: VoiceUi = { ...VOICE_IDLE }

  constructor(
    private readonly sendSignal: SendSignal,
    private readonly onUi: (ui: VoiceUi) => void,
  ) {}

  /* ---------------- public API ---------------- */

  get hasMic(): boolean {
    return !!this.stream?.getAudioTracks().some((t) => t.readyState === 'live')
  }

  setIce(servers: IceServer[]) {
    this.ice = servers as RTCIceServer[]
    if (this.pc) {
      try {
        this.pc.setConfiguration({ ...this.pc.getConfiguration(), iceServers: this.ice })
      } catch {
        /* older browsers: new credentials apply to the next connection */
      }
    }
  }

  /** Ask for the microphone (first call should happen inside a click/tap). */
  async ensureMic(): Promise<boolean> {
    if (this.hasMic) return true
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      this.update({ micError: micErrorText(new TypeError('no mediaDevices')) })
      return false
    }
    if (!this.micPromise) {
      this.micPromise = navigator.mediaDevices
        .getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
        })
        .catch((err: unknown) => {
          // Some devices reject the detailed constraints; plain audio still works.
          if (err instanceof DOMException && err.name === 'OverconstrainedError') {
            return navigator.mediaDevices.getUserMedia({ audio: true })
          }
          throw err
        })
    }
    try {
      const stream = await this.micPromise
      this.stream = stream
      for (const t of stream.getAudioTracks()) {
        t.enabled = !this.ui.muted
        t.onended = () => void this.onMicLost()
      }
      this.update({ micError: null })
      this.setupMicMeter()
      return true
    } catch (err) {
      this.update({ micError: micErrorText(err) })
      return false
    } finally {
      this.micPromise = null
    }
  }

  releaseMic() {
    this.stream?.getTracks().forEach((t) => {
      t.onended = null
      t.stop()
    })
    this.stream = null
    this.micMeter?.src.disconnect()
    this.micMeter = null
    this.update({ micLevel: 0 })
  }

  /** Must be called synchronously inside a user gesture (click / tap). */
  unlockAudio() {
    const el = this.ensureAudioEl()
    if (el) {
      if (el.srcObject) {
        el.play()
          .then(() => this.update({ needsAudioUnlock: false }))
          .catch(() => undefined)
      } else {
        el.src = SILENT_WAV
        el.play()
          .then(() => {
            if (!el.srcObject) el.pause()
          })
          .catch(() => undefined)
      }
    }
    this.getCtx()
      ?.resume()
      .catch(() => undefined)
  }

  /**
   * Start (or resume) the call for a room. `resume` = we reconnected into a
   * room that already existed (page refresh / network drop).
   */
  start(roomId: string, role: 'a' | 'b', resume = false) {
    if (this.roomId === roomId && this.role === role && this.pc) {
      if (!this.isHealthy()) this.recover('resume')
      return
    }
    this.stop()
    this.roomId = roomId
    this.role = role
    this.attempts = 0
    this.peerAway = false
    this.update({ status: this.hasMic ? 'connecting' : 'mic', peerLevel: 0, relay: false, muted: false })
    this.applyMute()
    this.enqueue(async () => {
      const ok = await this.ensureMic()
      if (this.roomId !== roomId) return
      if (!ok) {
        this.update({ status: 'failed' })
        return
      }
      this.update({ status: this.ui.status === 'mic' ? 'connecting' : this.ui.status })
      if (role === 'a') await this.newConnection(roomId)
      else if (resume) this.send(roomId, { e: this.epoch, k: 'restart', full: true })
    })
    this.armWatchdog(role === 'a' ? 15_000 : 10_000)
  }

  /** Leave the call (the microphone stays open for the next chat). */
  stop() {
    this.roomId = null
    this.clearWatchdog()
    this.closePc()
    this.pendingCands = []
    this.chain = Promise.resolve()
    this.peerMeter?.src.disconnect()
    this.peerMeter = null
    if (this.audioEl) {
      this.audioEl.srcObject = null
    }
    this.update({ status: 'off', peerLevel: 0, needsAudioUnlock: false, relay: false })
  }

  handleSignal(roomId: string, d: SignalData) {
    if (roomId !== this.roomId) return
    this.enqueue(() => this.process(roomId, d))
  }

  setMuted(muted: boolean) {
    this.ui.muted = muted
    this.applyMute()
    this.update({ muted })
  }

  /** The partner's connection to our server dropped / came back. */
  setPeerAway(away: boolean) {
    this.peerAway = away
    if (!away && this.roomId) {
      this.attempts = 0
      // Give the returning side a moment to renegotiate on its own.
      if (!this.isHealthy()) this.armWatchdog(3000)
    }
  }

  /** Our own connection to the server dropped / came back. */
  setSignalingOnline(online: boolean) {
    this.signalingOnline = online
  }

  /** Diagnostics for support / tests: `await voxDebug.stats()` in the console. */
  async debugStats() {
    const pc = this.pc
    if (!pc) return { connectionState: 'none', ui: this.ui }
    const out: Record<string, unknown> = {
      connectionState: pc.connectionState,
      iceState: pc.iceConnectionState,
      epoch: this.epoch,
      role: this.role,
      ui: this.ui,
    }
    try {
      const stats = await pc.getStats()
      stats.forEach((s) => {
        if (s.type === 'inbound-rtp' && s.kind === 'audio') {
          out.inbound = { bytes: s.bytesReceived, packets: s.packetsReceived, lost: s.packetsLost, jitter: s.jitter, level: s.audioLevel }
        } else if (s.type === 'outbound-rtp' && s.kind === 'audio') {
          out.outbound = { bytes: s.bytesSent, packets: s.packetsSent }
        } else if (s.type === 'candidate-pair' && s.nominated && s.state === 'succeeded') {
          out.path = {
            local: stats.get(s.localCandidateId)?.candidateType,
            remote: stats.get(s.remoteCandidateId)?.candidateType,
            rttMs: typeof s.currentRoundTripTime === 'number' ? Math.round(s.currentRoundTripTime * 1000) : null,
          }
        }
      })
    } catch {
      /* ignore */
    }
    return out
  }

  destroy() {
    this.stop()
    this.releaseMic()
    if (this.levelTimer) clearInterval(this.levelTimer)
    this.levelTimer = null
    this.audioEl?.remove()
    this.audioEl = null
    this.ctx?.close().catch(() => undefined)
    this.ctx = null
  }

  /* ---------------- signaling ---------------- */

  private enqueue(task: () => Promise<void>) {
    this.chain = this.chain.then(task).catch((err) => {
      console.warn('[voice] signaling step failed', err)
      this.recover('error')
    })
  }

  private send(roomId: string, d: SignalData) {
    if (this.roomId !== roomId) return
    this.sendSignal(roomId, d)
  }

  private async process(roomId: string, d: SignalData) {
    if (this.roomId !== roomId) return
    if (d.k === 'offer' && this.role === 'b' && d.sdp) {
      if (!this.hasMic && !(await this.ensureMic())) {
        this.update({ status: 'failed' })
        return
      }
      if (this.roomId !== roomId) return
      let pc = this.pc
      if (!pc || d.e !== this.epoch || pc.signalingState === 'closed') pc = this.createPc(roomId, d.e)
      await pc.setRemoteDescription({ type: 'offer', sdp: d.sdp })
      await this.flushCandidates(pc)
      const answer = await pc.createAnswer()
      if (this.pc !== pc) return
      await pc.setLocalDescription(answer)
      this.send(roomId, { e: d.e, k: 'answer', sdp: pc.localDescription?.sdp ?? answer.sdp ?? '' })
    } else if (d.k === 'answer' && this.role === 'a' && d.sdp) {
      const pc = this.pc
      if (!pc || d.e !== this.epoch || pc.signalingState !== 'have-local-offer') return
      await pc.setRemoteDescription({ type: 'answer', sdp: d.sdp })
      await this.flushCandidates(pc)
    } else if (d.k === 'cand' && d.c) {
      const pc = this.pc
      if (!pc || d.e !== this.epoch) return
      if (pc.remoteDescription) await pc.addIceCandidate(d.c).catch(() => undefined)
      else this.pendingCands.push(d.c)
    } else if (d.k === 'restart' && this.role === 'a') {
      if (!this.hasMic && !(await this.ensureMic())) return
      if (d.full || !this.pc) await this.newConnection(roomId)
      else await this.iceRestart(roomId)
    }
  }

  private async flushCandidates(pc: RTCPeerConnection) {
    const cands = this.pendingCands
    this.pendingCands = []
    for (const c of cands) await pc.addIceCandidate(c).catch(() => undefined)
  }

  /** Role 'a': brand-new RTCPeerConnection + offer. */
  private async newConnection(roomId: string) {
    const pc = this.createPc(roomId, randomEpoch())
    const offer = await pc.createOffer()
    if (this.pc !== pc) return
    await pc.setLocalDescription(offer)
    this.send(roomId, { e: this.epoch, k: 'offer', sdp: pc.localDescription?.sdp ?? offer.sdp ?? '' })
  }

  /** Role 'a': keep the connection, gather fresh network paths. */
  private async iceRestart(roomId: string) {
    const pc = this.pc
    if (!pc || pc.signalingState !== 'stable') return this.newConnection(roomId)
    const offer = await pc.createOffer({ iceRestart: true })
    if (this.pc !== pc) return
    await pc.setLocalDescription(offer)
    this.send(roomId, { e: this.epoch, k: 'offer', sdp: pc.localDescription?.sdp ?? offer.sdp ?? '' })
  }

  private createPc(roomId: string, epoch: number): RTCPeerConnection {
    this.closePc()
    const pc = new RTCPeerConnection({
      iceServers: this.ice,
      bundlePolicy: 'max-bundle',
      rtcpMuxPolicy: 'require',
      // Debug knob: localStorage['voxly.forceRelay'] = '1' sends audio only via TURN.
      ...(forceRelay() ? { iceTransportPolicy: 'relay' as const } : {}),
    })
    this.pc = pc
    this.epoch = epoch
    this.pendingCands = []
    const track = this.stream?.getAudioTracks()[0]
    if (track && this.stream) pc.addTrack(track, this.stream)
    else pc.addTransceiver('audio', { direction: 'recvonly' })

    pc.onicecandidate = (e) => {
      if (this.pc !== pc || !e.candidate) return
      const c = e.candidate.toJSON()
      this.send(roomId, {
        e: epoch,
        k: 'cand',
        c: {
          candidate: c.candidate ?? '',
          sdpMid: c.sdpMid ?? null,
          sdpMLineIndex: c.sdpMLineIndex ?? null,
          ...(c.usernameFragment ? { usernameFragment: c.usernameFragment } : {}),
        },
      })
    }
    pc.ontrack = (e) => {
      if (this.pc !== pc) return
      this.attachRemote(e.streams[0] ?? new MediaStream([e.track]))
    }
    const onState = () => this.onPcState(pc)
    pc.onconnectionstatechange = onState
    pc.oniceconnectionstatechange = onState
    return pc
  }

  private closePc() {
    const pc = this.pc
    if (!pc) return
    this.pc = null
    pc.onicecandidate = null
    pc.ontrack = null
    pc.onconnectionstatechange = null
    pc.oniceconnectionstatechange = null
    try {
      pc.close()
    } catch {
      /* already closed */
    }
  }

  /* ---------------- health & recovery ---------------- */

  private isHealthy(): boolean {
    const pc = this.pc
    if (!pc) return false
    return (
      pc.connectionState === 'connected' ||
      pc.iceConnectionState === 'connected' ||
      pc.iceConnectionState === 'completed'
    )
  }

  private onPcState(pc: RTCPeerConnection) {
    if (pc !== this.pc) return
    const cs = pc.connectionState
    const ics = pc.iceConnectionState
    if (this.isHealthy()) {
      this.attempts = 0
      this.clearWatchdog()
      this.update({ status: 'connected' })
      void this.detectRelay(pc)
    } else if (cs === 'failed' || ics === 'failed') {
      this.update({ status: 'reconnecting' })
      this.recover('failed')
    } else if (cs === 'disconnected' || ics === 'disconnected') {
      // Usually a short network hiccup (Wi-Fi <-> 4G): let it self-heal first.
      this.update({ status: 'reconnecting' })
      this.armWatchdog(3500)
    }
  }

  private recover(why: string) {
    const roomId = this.roomId
    if (!roomId) return
    this.clearWatchdog()
    if (this.isHealthy()) return
    if (this.peerAway || !this.signalingOnline) {
      // Nobody to negotiate with right now; try again once they are back.
      this.update({ status: 'reconnecting' })
      this.armWatchdog(4000)
      return
    }
    if (this.attempts >= MAX_RECOVERY_ATTEMPTS) {
      this.update({ status: 'failed' })
      return
    }
    this.attempts++
    const full = this.attempts >= 3 || !this.pc || why === 'error'
    if (this.ui.status !== 'connecting') this.update({ status: 'reconnecting' })
    if (this.role === 'a') this.enqueue(() => (full ? this.newConnection(roomId) : this.iceRestart(roomId)))
    else this.send(roomId, { e: this.epoch, k: 'restart', ...(full ? { full: true } : {}) })
    this.armWatchdog(full ? 12_000 : 8000)
  }

  private armWatchdog(ms: number) {
    this.clearWatchdog()
    this.watchdog = setTimeout(() => {
      this.watchdog = null
      if (!this.isHealthy()) this.recover('timeout')
    }, ms)
  }

  private clearWatchdog() {
    if (this.watchdog) clearTimeout(this.watchdog)
    this.watchdog = null
  }

  private async detectRelay(pc: RTCPeerConnection) {
    try {
      const stats = await pc.getStats()
      let relay = false
      stats.forEach((s) => {
        if (s.type === 'candidate-pair' && (s.selected || s.nominated) && s.state === 'succeeded') {
          const local = stats.get(s.localCandidateId)
          if (local?.candidateType === 'relay') relay = true
        }
      })
      if (pc === this.pc) this.update({ relay })
    } catch {
      /* stats unsupported */
    }
  }

  /* ---------------- microphone ---------------- */

  private micTrack(): MediaStreamTrack | null {
    return this.stream?.getAudioTracks()[0] ?? null
  }

  private applyMute() {
    this.stream?.getAudioTracks().forEach((t) => {
      t.enabled = !this.ui.muted
    })
  }

  /** Headset unplugged / mic revoked: grab the new default mic and swap it in. */
  private async onMicLost() {
    this.stream = null
    const ok = await this.ensureMic()
    const track = this.micTrack()
    if (!ok || !track || !this.pc) return
    const sender = this.pc.getSenders().find((s) => !s.track || s.track.kind === 'audio')
    await sender?.replaceTrack(track).catch(() => undefined)
  }

  /* ---------------- audio output & meters ---------------- */

  private ensureAudioEl(): HTMLAudioElement | null {
    if (typeof document === 'undefined') return null
    if (!this.audioEl) {
      const el = document.createElement('audio')
      el.autoplay = true
      el.setAttribute('playsinline', '')
      el.style.display = 'none'
      document.body.appendChild(el)
      this.audioEl = el
    }
    return this.audioEl
  }

  private attachRemote(stream: MediaStream) {
    const el = this.ensureAudioEl()
    if (!el) return
    if (el.srcObject !== stream) {
      el.removeAttribute('src')
      el.srcObject = stream
    }
    el.muted = false
    el.play()
      .then(() => this.update({ needsAudioUnlock: false }))
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'NotAllowedError') this.update({ needsAudioUnlock: true })
      })
    this.setupPeerMeter(stream)
  }

  private getCtx(): AudioContext | null {
    if (this.ctx) return this.ctx
    if (typeof window === 'undefined') return null
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    try {
      this.ctx = new Ctor()
    } catch {
      return null
    }
    return this.ctx
  }

  private makeMeter(stream: MediaStream) {
    const ctx = this.getCtx()
    if (!ctx) return null
    try {
      const src = ctx.createMediaStreamSource(stream)
      const an = ctx.createAnalyser()
      an.fftSize = 512
      src.connect(an)
      this.startLevels()
      return { src, an }
    } catch {
      return null
    }
  }

  private setupMicMeter() {
    if (!this.stream) return
    this.micMeter?.src.disconnect()
    this.micMeter = this.makeMeter(this.stream)
  }

  private setupPeerMeter(stream: MediaStream) {
    if (this.peerMeter?.stream === stream) return
    this.peerMeter?.src.disconnect()
    const m = this.makeMeter(stream)
    this.peerMeter = m ? { ...m, stream } : null
  }

  private startLevels() {
    if (this.levelTimer) return
    const buf = new Uint8Array(512)
    const level = (an: AnalyserNode | undefined) => {
      if (!an) return 0
      an.getByteTimeDomainData(buf)
      let sum = 0
      for (let i = 0; i < buf.length; i++) {
        const x = (buf[i] - 128) / 128
        sum += x * x
      }
      return Math.min(5, Math.floor(Math.sqrt(sum / buf.length) * 45))
    }
    this.levelTimer = setInterval(() => {
      const mic = this.ui.muted ? 0 : level(this.micMeter?.an)
      const peer = level(this.peerMeter?.an)
      if (mic !== this.ui.micLevel || peer !== this.ui.peerLevel) this.update({ micLevel: mic, peerLevel: peer })
    }, 150)
  }

  private update(patch: Partial<VoiceUi>) {
    let changed = false
    for (const k of Object.keys(patch) as (keyof VoiceUi)[]) {
      if (this.ui[k] !== patch[k]) {
        changed = true
        break
      }
    }
    if (!changed) return
    this.ui = { ...this.ui, ...patch }
    this.onUi(this.ui)
  }
}
