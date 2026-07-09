'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

export type CallStatus = 'requesting-mic' | 'connecting' | 'connected' | 'failed' | 'mic-denied'

interface UseVoiceCallOptions {
  /** 'a' creates the offer, 'b' answers */
  role: 'a' | 'b'
  /** Channel is subscribed and ready to relay signals */
  channelReady: boolean
  sendSignal: (data: unknown) => void
}

interface SignalData {
  type: 'offer' | 'answer' | 'ice'
  sdp?: RTCSessionDescriptionInit
  candidate?: RTCIceCandidateInit
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
}

/**
 * Peer-to-peer WebRTC voice call. Signaling (offer/answer/ICE) is relayed
 * through the Supabase Realtime room channel via sendSignal/handleSignal.
 */
export function useVoiceCall({ role, channelReady, sendSignal }: UseVoiceCallOptions) {
  const [status, setStatus] = useState<CallStatus>('requesting-mic')
  const [muted, setMuted] = useState(false)
  const [peerSpeaking, setPeerSpeaking] = useState(false)

  const pcRef = useRef<RTCPeerConnection | null>(null)
  const localStreamRef = useRef<MediaStream | null>(null)
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null)
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([])
  const startedRef = useRef(false)
  const analyserCleanupRef = useRef<(() => void) | null>(null)

  const sendSignalRef = useRef(sendSignal)
  sendSignalRef.current = sendSignal

  /** Monitor remote stream volume to show a "speaking" indicator */
  const watchRemoteAudio = useCallback((stream: MediaStream) => {
    try {
      const ctx = new AudioContext()
      const source = ctx.createMediaStreamSource(stream)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 256
      source.connect(analyser)
      const data = new Uint8Array(analyser.frequencyBinCount)
      let raf = 0
      const tick = () => {
        analyser.getByteFrequencyData(data)
        let sum = 0
        for (let i = 0; i < data.length; i++) sum += data[i]
        setPeerSpeaking(sum / data.length > 12)
        raf = requestAnimationFrame(tick)
      }
      tick()
      analyserCleanupRef.current = () => {
        cancelAnimationFrame(raf)
        ctx.close().catch(() => {})
      }
    } catch {
      // AudioContext unsupported: skip speaking indicator
    }
  }, [])

  const handleSignal = useCallback(async ({ data }: { from: string; data: unknown }) => {
    const pc = pcRef.current
    if (!pc) return
    const signal = data as SignalData

    try {
      if (signal.type === 'offer' && signal.sdp) {
        await pc.setRemoteDescription(signal.sdp)
        for (const c of pendingIceRef.current) await pc.addIceCandidate(c)
        pendingIceRef.current = []
        const answer = await pc.createAnswer()
        await pc.setLocalDescription(answer)
        sendSignalRef.current({ type: 'answer', sdp: answer })
      } else if (signal.type === 'answer' && signal.sdp) {
        await pc.setRemoteDescription(signal.sdp)
        for (const c of pendingIceRef.current) await pc.addIceCandidate(c)
        pendingIceRef.current = []
      } else if (signal.type === 'ice' && signal.candidate) {
        if (pc.remoteDescription) {
          await pc.addIceCandidate(signal.candidate)
        } else {
          pendingIceRef.current.push(signal.candidate)
        }
      }
    } catch (err) {
      console.log('[v0] WebRTC signal handling error:', err)
    }
  }, [])

  // Start the call once the signaling channel is ready
  useEffect(() => {
    if (!channelReady || startedRef.current) return
    startedRef.current = true
    let cancelled = false

    async function start() {
      let stream: MediaStream
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        })
      } catch {
        if (!cancelled) setStatus('mic-denied')
        return
      }
      if (cancelled) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }

      localStreamRef.current = stream
      setStatus('connecting')

      const pc = new RTCPeerConnection(RTC_CONFIG)
      pcRef.current = pc

      stream.getTracks().forEach((track) => pc.addTrack(track, stream))

      pc.onicecandidate = (e) => {
        if (e.candidate) {
          sendSignalRef.current({ type: 'ice', candidate: e.candidate.toJSON() })
        }
      }

      pc.ontrack = (e) => {
        const [remoteStream] = e.streams
        if (!remoteAudioRef.current) {
          remoteAudioRef.current = new Audio()
          remoteAudioRef.current.autoplay = true
        }
        remoteAudioRef.current.srcObject = remoteStream
        remoteAudioRef.current.play().catch(() => {})
        watchRemoteAudio(remoteStream)
      }

      pc.onconnectionstatechange = () => {
        if (cancelled) return
        if (pc.connectionState === 'connected') setStatus('connected')
        else if (pc.connectionState === 'failed') setStatus('failed')
      }

      if (role === 'a') {
        const offer = await pc.createOffer()
        await pc.setLocalDescription(offer)
        sendSignalRef.current({ type: 'offer', sdp: offer })
      }
    }

    start()

    return () => {
      cancelled = true
    }
  }, [channelReady, role, watchRemoteAudio])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      analyserCleanupRef.current?.()
      localStreamRef.current?.getTracks().forEach((t) => t.stop())
      pcRef.current?.close()
      pcRef.current = null
      if (remoteAudioRef.current) {
        remoteAudioRef.current.srcObject = null
        remoteAudioRef.current = null
      }
    }
  }, [])

  const toggleMute = useCallback(() => {
    const stream = localStreamRef.current
    if (!stream) return
    const next = !muted
    stream.getAudioTracks().forEach((t) => {
      t.enabled = !next
    })
    setMuted(next)
  }, [muted])

  return { status, muted, peerSpeaking, toggleMute, handleSignal }
}
