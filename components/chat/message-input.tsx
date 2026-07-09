'use client'

import { useRef, useState } from 'react'
import { ImageIcon, SendHorizonal, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { getSessionId } from '@/lib/session'

interface MessageInputProps {
  roomId: string
  onSend: (kind: 'text' | 'image', content: string) => void
  onTyping: () => void
  disabled?: boolean
}

export function MessageInput({ roomId, onSend, onTyping, disabled }: MessageInputProps) {
  const [text, setText] = useState('')
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const submit = () => {
    const trimmed = text.trim()
    if (!trimmed || disabled) return
    onSend('text', trimmed.slice(0, 2000))
    setText('')
  }

  const handleFile = async (file: File) => {
    setUploadError(null)
    setUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('sessionId', getSessionId())
      formData.append('roomId', roomId)
      const res = await fetch('/api/upload', { method: 'POST', body: formData })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Upload failed')
      onSend('image', data.url)
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <div className="border-t border-border bg-card p-3">
      {uploadError && (
        <p className="mb-2 text-xs text-destructive" role="alert">
          {uploadError}
        </p>
      )}
      <div className="flex items-center gap-2">
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) handleFile(file)
          }}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          disabled={disabled || uploading}
          onClick={() => fileRef.current?.click()}
          aria-label="Share an image"
        >
          {uploading ? (
            <Loader2 className="size-5 animate-spin" aria-hidden="true" />
          ) : (
            <ImageIcon className="size-5" aria-hidden="true" />
          )}
        </Button>
        <input
          type="text"
          value={text}
          disabled={disabled}
          placeholder={disabled ? 'Chat ended' : 'Type a message…'}
          className="h-10 flex-1 rounded-full border border-input bg-background px-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          onChange={(e) => {
            setText(e.target.value)
            onTyping()
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) {
              e.preventDefault()
              submit()
            }
          }}
          aria-label="Message"
        />
        <Button
          type="button"
          size="icon"
          disabled={disabled || !text.trim()}
          onClick={submit}
          aria-label="Send message"
        >
          <SendHorizonal className="size-5" aria-hidden="true" />
        </Button>
      </div>
    </div>
  )
}
