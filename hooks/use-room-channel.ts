'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { getSupabaseBrowserClient } from '@/lib/supabase/client'
import { getSessionId } from '@/lib/session'
import type { ChatMessage } from '@/lib/chat-types'

interface UseRoomChannelOptions {
  roomId: string
  /** Called when the peer skips/leaves the room */
  onPeerLeft: () => void
  /** WebRTC signaling handler (voice mode) */
  onSignal?: (payload: { from: string; data: unknown }) => void
}

/**
 * Manages the shared `room:{roomId}` Realtime channel used for:
 * - ephemeral text/image messages (never persisted)
 * - typing indicators
 * - peer-left notifications
 * - WebRTC signaling (offer/answer/ICE) in voice mode
 */
export function useRoomChannel({ roomId, onPeerLeft, onSignal }: UseRoomChannelOptions) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [peerTyping, setPeerTyping] = useState(false)
  const [ready, setReady] = useState(false)

  const channelRef = useRef<RealtimeChannel | null>(null)
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastTypingSentRef = useRef(0)

  const onPeerLeftRef = useRef(onPeerLeft)
  onPeerLeftRef.current = onPeerLeft
  const onSignalRef = useRef(onSignal)
  onSignalRef.current = onSignal

  useEffect(() => {
    const supabase = getSupabaseBrowserClient()
    const sessionId = getSessionId()
    const channel = supabase.channel(`room:${roomId}`)
    channelRef.current = channel

    channel
      .on('broadcast', { event: 'message' }, ({ payload }) => {
        if (payload.from === sessionId) return
        setPeerTyping(false)
        setMessages((prev) => [
          ...prev,
          {
            id: payload.id,
            from: payload.from,
            kind: payload.kind,
            content: payload.content,
            at: payload.at,
          },
        ])
      })
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        if (payload.from === sessionId) return
        setPeerTyping(true)
        if (typingTimerRef.current) clearTimeout(typingTimerRef.current)
        typingTimerRef.current = setTimeout(() => setPeerTyping(false), 3000)
      })
      .on('broadcast', { event: 'peer-left' }, ({ payload }) => {
        if (payload.from === sessionId) return
        onPeerLeftRef.current()
      })
      .on('broadcast', { event: 'signal' }, ({ payload }) => {
        if (payload.from === sessionId) return
        onSignalRef.current?.(payload)
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') setReady(true)
      })

    return () => {
      setReady(false)
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current)
      supabase.removeChannel(channel)
      channelRef.current = null
    }
  }, [roomId])

  const sendMessage = useCallback((kind: 'text' | 'image', content: string) => {
    const channel = channelRef.current
    if (!channel) return
    const msg: ChatMessage = {
      id: crypto.randomUUID(),
      from: getSessionId(),
      kind,
      content,
      at: Date.now(),
    }
    setMessages((prev) => [...prev, msg])
    channel.send({ type: 'broadcast', event: 'message', payload: msg })
  }, [])

  const sendTyping = useCallback(() => {
    const channel = channelRef.current
    if (!channel) return
    const now = Date.now()
    if (now - lastTypingSentRef.current < 1500) return
    lastTypingSentRef.current = now
    channel.send({
      type: 'broadcast',
      event: 'typing',
      payload: { from: getSessionId() },
    })
  }, [])

  const sendPeerLeft = useCallback(() => {
    channelRef.current?.send({
      type: 'broadcast',
      event: 'peer-left',
      payload: { from: getSessionId() },
    })
  }, [])

  const sendSignal = useCallback((data: unknown) => {
    channelRef.current?.send({
      type: 'broadcast',
      event: 'signal',
      payload: { from: getSessionId(), data },
    })
  }, [])

  return { messages, peerTyping, ready, sendMessage, sendTyping, sendPeerLeft, sendSignal }
}
