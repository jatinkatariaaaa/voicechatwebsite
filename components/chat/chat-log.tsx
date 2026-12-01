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
    <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-4" role="log" aria-live="polite" aria-label="Messages">
      {hasOlder && onLoadOlder && (
        <button type="button" onClick={onLoadOlder} className="self-center font-mono text-xs text-muted-foreground underline">
          Load older messages
        </button>
      )}
      {lines.length === 0 && empty && <p className="py-6 text-center text-sm text-muted-foreground">{empty}</p>}
      {lines.map((l) => {
        if (l.from === 'system') {
          return (
            <p key={l.id} className="px-2 py-0.5 text-center text-xs text-muted-foreground">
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
                  className="max-h-64 rounded-xl border border-border object-cover"
                  loading="lazy"
                />
              </a>
            ) : (
              <div
                className={cn(
                  'whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm leading-relaxed',
                  mine ? 'rounded-br-sm bg-primary text-primary-foreground' : 'rounded-bl-sm bg-secondary text-secondary-foreground',
                  l.status === 'sending' && 'opacity-60',
                  l.status === 'failed' && 'opacity-60 line-through',
                )}
              >
                {l.text}
              </div>
            )}
            {l.status === 'failed' && (
              <span className="mt-0.5 flex items-center gap-1 text-[11px] text-destructive">
                <AlertCircle className="size-3" aria-hidden="true" />
                {l.error ?? 'Not sent'}
              </span>
            )}
          </div>
        )
      })}
      {peerTyping && (
        <div className="flex items-center gap-1 self-start rounded-2xl rounded-bl-sm bg-secondary px-4 py-3">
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
    <div className="flex shrink-0 items-center gap-2 border-t border-border bg-card p-2.5">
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
            className="flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-secondary disabled:opacity-40"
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
        className="h-10 min-w-0 flex-1 rounded-full border border-input bg-background px-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
      />
      <button
        type="button"
        disabled={disabled || !text.trim()}
        onClick={submit}
        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground disabled:opacity-40"
        aria-label="Send"
      >
        <SendHorizonal className="size-5" />
      </button>
    </div>
  )
}
