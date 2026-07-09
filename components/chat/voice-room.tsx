'use client'

import { useState } from 'react'
import { Loader2, Mic, MicOff, PhoneOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { getSessionId } from '@/lib/session'
import { useRoomChannel } from '@/hooks/use-room-channel'
import { useVoiceCall } from '@/hooks/use-voice-call'
import { RoomHeader } from '@/components/chat/room-header'
import { MessageList } from '@/components/chat/message-list'
import { MessageInput } from '@/components/chat/message-input'
import { cn } from '@/lib/utils'
import type { MatchInfo } from '@/lib/chat-types'

interface VoiceRoomProps {
  match: MatchInfo
  onSkip: () => void
  onEnd: () => void
}

export function VoiceRoom({ match, onSkip, onEnd }: VoiceRoomProps) {
  const [peerLeft, setPeerLeft] = useState(false)
  const selfId = getSessionId()

  // Two-way binding between channel and call: the channel relays signals to
  // the call hook, and the call hook sends signals through the channel.
  let relaySignal: (p: { from: string; data: unknown }) => void = () => {}

  const { messages, peerTyping, ready, sendMessage, sendTyping, sendPeerLeft, sendSignal } =
    useRoomChannel({
      roomId: match.roomId,
      onPeerLeft: () => setPeerLeft(true),
      onSignal: (p) => relaySignal(p),
    })

  const { status, muted, peerSpeaking, toggleMute, handleSignal } = useVoiceCall({
    role: match.role,
    channelReady: ready,
    sendSignal,
  })
  relaySignal = handleSignal

  const leaveRoom = () => {
    sendPeerLeft()
    fetch('/api/room/leave', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: selfId, roomId: match.roomId }),
    }).catch(() => {})
  }

  const statusLabel =
    peerLeft
      ? `${match.peer.handle} disconnected`
      : status === 'requesting-mic'
        ? 'Requesting microphone access…'
        : status === 'connecting'
          ? 'Connecting call…'
          : status === 'connected'
            ? peerSpeaking
              ? `${match.peer.handle} is speaking`
              : 'Call connected'
            : status === 'mic-denied'
              ? 'Microphone access denied. Allow the mic in your browser settings, then hit Next.'
              : 'Call failed to connect. Hit Next to try someone else.'

  return (
    <div className="flex h-full flex-col">
      <RoomHeader
        peer={match.peer}
        roomId={match.roomId}
        sharedInterests={match.sharedInterests}
        peerLeft={peerLeft}
        onSkip={() => {
          if (!peerLeft) leaveRoom()
          onSkip()
        }}
        onEnd={() => {
          if (!peerLeft) leaveRoom()
          onEnd()
        }}
      />

      {/* Call status strip */}
      <div className="flex items-center justify-between gap-3 border-b border-border bg-secondary/40 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={cn(
              'relative flex size-9 shrink-0 items-center justify-center rounded-full',
              status === 'connected' && !peerLeft
                ? 'bg-primary/20 text-primary'
                : 'bg-muted text-muted-foreground',
            )}
            aria-hidden="true"
          >
            {status === 'requesting-mic' || status === 'connecting' ? (
              <Loader2 className="size-4 animate-spin" />
            ) : status === 'connected' && !peerLeft ? (
              <>
                <Mic className="size-4" />
                {peerSpeaking && (
                  <span className="absolute inset-0 animate-ping rounded-full bg-primary/30" />
                )}
              </>
            ) : (
              <PhoneOff className="size-4" />
            )}
          </span>
          <p
            className={cn(
              'truncate text-sm',
              status === 'mic-denied' || status === 'failed' || peerLeft
                ? 'text-muted-foreground'
                : 'text-foreground',
            )}
            role="status"
            aria-live="polite"
          >
            {statusLabel}
          </p>
        </div>
        <Button
          variant={muted ? 'default' : 'secondary'}
          size="sm"
          onClick={toggleMute}
          disabled={status !== 'connected' || peerLeft}
          className="shrink-0 gap-1.5"
          aria-pressed={muted}
        >
          {muted ? (
            <MicOff className="size-4" aria-hidden="true" />
          ) : (
            <Mic className="size-4" aria-hidden="true" />
          )}
          {muted ? 'Unmute' : 'Mute'}
        </Button>
      </div>

      <MessageList
        messages={messages}
        selfId={selfId}
        peerTyping={peerTyping && !peerLeft}
        peerHandle={match.peer.handle}
      />
      <MessageInput
        roomId={match.roomId}
        onSend={sendMessage}
        onTyping={sendTyping}
        disabled={peerLeft}
      />
    </div>
  )
}
