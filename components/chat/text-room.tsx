'use client'

import { useState } from 'react'
import { getSessionId } from '@/lib/session'
import { useRoomChannel } from '@/hooks/use-room-channel'
import { RoomHeader } from '@/components/chat/room-header'
import { MessageList } from '@/components/chat/message-list'
import { MessageInput } from '@/components/chat/message-input'
import type { MatchInfo } from '@/lib/chat-types'

interface TextRoomProps {
  match: MatchInfo
  onSkip: () => void
  onEnd: () => void
}

export function TextRoom({ match, onSkip, onEnd }: TextRoomProps) {
  const [peerLeft, setPeerLeft] = useState(false)
  const selfId = getSessionId()

  const { messages, peerTyping, sendMessage, sendTyping, sendPeerLeft } = useRoomChannel({
    roomId: match.roomId,
    onPeerLeft: () => setPeerLeft(true),
  })

  const leaveRoom = () => {
    sendPeerLeft()
    fetch('/api/room/leave', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: selfId, roomId: match.roomId }),
    }).catch(() => {})
  }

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
      {peerLeft && (
        <p className="border-b border-border bg-secondary/50 px-4 py-2 text-center text-sm text-muted-foreground">
          {match.peer.handle} disconnected. Hit Next to meet someone new.
        </p>
      )}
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
