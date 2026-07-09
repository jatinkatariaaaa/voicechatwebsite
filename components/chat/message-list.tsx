'use client'

import { useEffect, useRef } from 'react'
import type { ChatMessage } from '@/lib/chat-types'

interface MessageListProps {
  messages: ChatMessage[]
  selfId: string
  peerTyping: boolean
  peerHandle: string
}

export function MessageList({ messages, selfId, peerTyping, peerHandle }: MessageListProps) {
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, peerTyping])

  return (
    <div className="flex flex-1 flex-col gap-2 overflow-y-auto p-4" role="log" aria-label="Chat messages">
      {messages.length === 0 && (
        <p className="py-8 text-center text-sm text-muted-foreground">
          Say hi to {peerHandle}! Messages are not stored anywhere.
        </p>
      )}
      {messages.map((msg) => {
        if (msg.kind === 'system') {
          return (
            <p key={msg.id} className="py-1 text-center text-xs text-muted-foreground">
              {msg.content}
            </p>
          )
        }
        const isSelf = msg.from === selfId
        return (
          <div
            key={msg.id}
            className={`max-w-[80%] ${isSelf ? 'self-end' : 'self-start'}`}
          >
            {msg.kind === 'image' ? (
              <a href={msg.content} target="_blank" rel="noopener noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={msg.content || '/placeholder.svg'}
                  alt={isSelf ? 'Image you shared' : `Image shared by ${peerHandle}`}
                  className="max-h-64 rounded-2xl border border-border object-cover"
                />
              </a>
            ) : (
              <div
                className={`rounded-2xl px-4 py-2 text-sm leading-relaxed ${
                  isSelf
                    ? 'rounded-br-sm bg-primary text-primary-foreground'
                    : 'rounded-bl-sm bg-secondary text-secondary-foreground'
                }`}
              >
                {msg.content}
              </div>
            )}
          </div>
        )
      })}
      {peerTyping && (
        <div className="flex items-center gap-1 self-start rounded-2xl rounded-bl-sm bg-secondary px-4 py-3">
          <span className="sr-only">{peerHandle} is typing</span>
          <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground" aria-hidden="true" />
          <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:120ms]" aria-hidden="true" />
          <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:240ms]" aria-hidden="true" />
        </div>
      )}
      <div ref={bottomRef} />
    </div>
  )
}
