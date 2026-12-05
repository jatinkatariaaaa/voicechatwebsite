'use client'

import { Loader2, Phone, PhoneOff, RefreshCw, WifiOff, X } from 'lucide-react'
import { getVox, useVox } from '@/lib/realtime/client'
import { cn } from '@/lib/utils'
import { Avatar, Flag, Modal } from './ui'

/** Incoming / outgoing friend call. */
export function RingDialog() {
  const vox = getVox()
  const ring = useVox((s) => s.ring)
  if (!ring) return null
  return (
    <Modal label={ring.dir === 'in' ? 'Incoming call' : 'Calling'}>
      <div className="flex flex-col items-center gap-4 text-center">
        <Avatar name={ring.peer.name} className="size-16 text-xl" />
        <div>
          <p className="text-lg font-bold">
            {ring.peer.name} <Flag code={ring.peer.country} />
          </p>
          <p className="text-sm text-muted-foreground">{ring.dir === 'in' ? 'is calling you…' : 'Ringing…'}</p>
        </div>
        {ring.dir === 'in' ? (
          <div className="flex gap-4">
            <button
              type="button"
              onClick={() => void vox.answerRing(false)}
              className="flex size-14 items-center justify-center rounded-full bg-destructive text-white"
              aria-label="Decline"
            >
              <PhoneOff className="size-6" />
            </button>
            <button
              type="button"
              onClick={() => void vox.answerRing(true)}
              className="flex size-14 items-center justify-center rounded-full bg-success text-white"
              aria-label="Accept"
              data-testid="accept-call"
            >
              <Phone className="size-6" />
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => vox.cancelRing()} className="inline-flex items-center gap-2 bg-destructive px-5 py-2.5 text-white">
            <PhoneOff className="size-4" /> Cancel
          </button>
        )}
      </div>
    </Modal>
  )
}

export function Toasts() {
  const vox = getVox()
  const toasts = useVox((s) => s.toasts)
  if (!toasts.length) return null
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4" aria-live="polite">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cn(
            'pointer-events-auto flex max-w-md items-center gap-3 border px-4 py-2.5 text-sm shadow-lg',
            t.kind === 'error' && 'border-destructive/40 bg-card text-destructive',
            t.kind === 'success' && 'border-success/40 bg-card',
            t.kind === 'info' && 'border-border bg-card',
          )}
        >
          <span className="min-w-0 flex-1">{t.text}</span>
          <button type="button" onClick={() => vox.dismissToast(t.id)} aria-label="Dismiss" className="shrink-0 opacity-60 hover:opacity-100">
            <X className="size-3.5" />
          </button>
        </div>
      ))}
    </div>
  )
}

/** Connection problems shown above everything else. */
export function ConnBanner() {
  const vox = getVox()
  const conn = useVox((s) => s.conn)
  const connError = useVox((s) => s.connError)
  const banned = useVox((s) => s.banned)

  if (conn === 'reconnecting') {
    return (
      <div className="flex items-center justify-center gap-2 bg-amber-100 px-4 py-1.5 text-xs text-amber-900" role="status">
        <Loader2 className="size-3.5 animate-spin" /> Connection lost — reconnecting… your chat will resume.
      </div>
    )
  }
  if (conn === 'replaced') {
    return (
      <div className="flex flex-wrap items-center justify-center gap-3 bg-secondary px-4 py-2 text-sm" role="alert">
        Voxly is open in another tab or device.
        <button type="button" onClick={() => vox.takeOver()} className="bg-primary px-3 py-1 text-xs text-primary-foreground">
          Use here
        </button>
      </div>
    )
  }
  if (conn === 'outdated') {
    return (
      <div className="flex flex-wrap items-center justify-center gap-3 bg-secondary px-4 py-2 text-sm" role="alert">
        A new version of Voxly is available.
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex items-center gap-1 bg-primary px-3 py-1 text-xs text-primary-foreground"
        >
          <RefreshCw className="size-3" /> Refresh
        </button>
      </div>
    )
  }
  if (conn === 'banned') {
    return (
      <div className="bg-destructive px-4 py-2 text-center text-sm text-white" role="alert">
        You are banned{banned ? ` until ${new Date(banned.until).toLocaleString()}` : ''}.
        {banned?.reason ? ` Reason: ${banned.reason}.` : ''}
      </div>
    )
  }
  if (conn === 'error' && connError) {
    return (
      <div className="flex items-center justify-center gap-2 bg-destructive/10 px-4 py-2 text-sm text-destructive" role="alert">
        <WifiOff className="size-4" /> {connError}
      </div>
    )
  }
  return null
}
