'use client'

import { useEffect, useRef, useState } from 'react'
import { AlertCircle, ImageIcon, Loader2, SendHorizonal } from 'lucide-react'
import { LIMITS } from '@/shared/protocol'
import { serverAsset } from '@/lib/config'
import { cn } from '@/lib/utils'

export interface LogLine {
  id: string | number
  from: 'me' | 'peer' | 'system'
  text?: string
  img?: string
  status?: 'sending' | 'sent' | 'failed'
  error?: string
}

export function ChatLog({
  lines,
  peerName,
  peerTyping,
  empty,
  onLoadOlder,
  hasOlder,
}: {
  lines: LogLine[]
  peerName: string
  peerTyping?: boolean
  empty?: string
  onLoadOlder?: () => void
  hasOlder?: boolean
}) {
  const bottomRef = useRef<HTMLDivElement>(null)
  const last = lines[lines.length - 1]?.id
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [last, peerTyping])

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-3 py-4 sm:px-4" role="log" aria-live="polite" aria-label="Messages">
      {hasOlder && onLoadOlder && (
        <button
          type="button"
          onClick={onLoadOlder}
          className="self-center rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
        >
          Load older messages
        </button>
      )}
      {lines.length === 0 && empty && <p className="py-6 text-center text-sm text-muted-foreground">{empty}</p>}
      {lines.map((l) => {
        if (l.from === 'system') {
          return (
            <p
              key={l.id}
              className="max-w-[90%] self-center rounded-2xl bg-secondary/70 px-3 py-1 text-center text-xs font-medium text-muted-foreground"
            >
              {l.text}
            </p>
          )
        }
        const mine = l.from === 'me'
        return (
          <div key={l.id} className={cn('flex max-w-[80%] flex-col', mine ? 'items-end self-end' : 'items-start self-start')}>
            {l.img ? (
              <a href={serverAsset(l.img)} target="_blank" rel="noopener noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={serverAsset(l.img)}
                  alt={mine ? 'Photo you sent' : `Photo from ${peerName}`}
                  className="max-h-64 rounded-2xl border border-border object-cover shadow-soft"
                  loading="lazy"
                />
              </a>
            ) : (
              <div
                className={cn(
                  'whitespace-pre-wrap break-words rounded-[1.25rem] px-4 py-2.5 text-[0.95rem] leading-relaxed',
                  mine
                    ? 'rounded-br-md bg-primary text-primary-foreground'
                    : 'rounded-bl-md bg-card text-foreground ring-1 ring-border',
                  l.status === 'sending' && 'opacity-60',
                  l.status === 'failed' && 'opacity-60 line-through',
                )}
              >
                {l.text}
              </div>
            )}
            {l.status === 'failed' && (
              <span className="mt-1 flex items-center gap-1 text-xs font-medium text-destructive">
                <AlertCircle className="size-3" aria-hidden="true" />
                {l.error ?? 'Not sent'}
              </span>
            )}
          </div>
        )
      })}
      {peerTyping && (
        <div className="flex items-center gap-1 self-start rounded-[1.25rem] rounded-bl-md bg-card px-4 py-3.5 ring-1 ring-border">
          <span className="sr-only">{peerName} is typing</span>
          {[0, 120, 240].map((d) => (
            <span
              key={d}
              className="size-1.5 animate-bounce rounded-full bg-muted-foreground"
              style={{ animationDelay: `${d}ms` }}
              aria-hidden="true"
            />
          ))}
        </div>
      )}
      <div ref={bottomRef} />
    </div>
  )
}

export function Composer({
  onSend,
  onImage,
  onTyping,
  disabled,
  placeholder = 'Type a message…',
  maxLength = LIMITS.chatMax,
}: {
  onSend: (text: string) => void
  onImage?: (file: File) => Promise<void> | void
  onTyping?: () => void
  disabled?: boolean
  placeholder?: string
  maxLength?: number
}) {
  const [text, setText] = useState('')
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const submit = () => {
    const t = text.trim()
    if (!t || disabled) return
    onSend(t)
    setText('')
  }

  return (
    <div className="flex shrink-0 items-center gap-2 border-t border-border/80 bg-background/90 px-3 py-3 backdrop-blur sm:px-4">
      {onImage && (
        <>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              setUploading(true)
              try {
                await onImage(f)
              } finally {
                setUploading(false)
              }
            }}
          />
          <button
            type="button"
            disabled={disabled || uploading}
            onClick={() => fileRef.current?.click()}
            className="flex size-11 shrink-0 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:text-primary disabled:opacity-40"
            aria-label="Send a photo"
          >
            {uploading ? <Loader2 className="size-5 animate-spin" /> : <ImageIcon className="size-5" />}
          </button>
        </>
      )}
      <input
        type="text"
        value={text}
        disabled={disabled}
        maxLength={maxLength}
        placeholder={disabled ? 'Chat ended' : placeholder}
        onChange={(e) => {
          setText(e.target.value)
          onTyping?.()
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault()
            submit()
          }
        }}
        aria-label="Message"
        className="h-11 min-w-0 flex-1 rounded-full border border-input bg-card px-4 text-[0.95rem] shadow-[0_1px_2px_oklch(0.2_0.03_265/0.05)] outline-none transition-shadow placeholder:text-muted-foreground/80 focus-visible:border-primary/50 focus-visible:ring-4 focus-visible:ring-primary/15 disabled:opacity-50"
      />
      <button
        type="button"
        disabled={disabled || !text.trim()}
        onClick={submit}
        className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_6px_16px_-8px_var(--primary)] transition-opacity disabled:opacity-40 disabled:shadow-none"
        aria-label="Send"
      >
        <SendHorizonal className="size-5" />
      </button>
    </div>
  )
}
