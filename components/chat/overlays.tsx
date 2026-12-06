'use client'

import Link from 'next/link'
import { CircleAlert, CircleCheck, Info, Loader2, Phone, PhoneOff, RefreshCw, WifiOff, X } from 'lucide-react'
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
      <div className="flex flex-col items-center gap-5 py-2 text-center">
        <div className="relative">
          <span className="absolute inset-0 rounded-full bg-primary/25 motion-safe:animate-ping" aria-hidden="true" />
          <Avatar name={ring.peer.name} className="size-20 text-2xl ring-4 ring-card" />
        </div>
        <div>
          <p className="font-heading text-2xl font-bold tracking-tight">
            {ring.peer.name} <Flag code={ring.peer.country} />
          </p>
          <p className="text-sm text-muted-foreground">{ring.dir === 'in' ? 'is calling you…' : 'Ringing…'}</p>
        </div>
        {ring.dir === 'in' ? (
          <div className="flex gap-10">
            <span className="flex flex-col items-center gap-2 text-xs font-semibold text-muted-foreground">
              <button
                type="button"
                onClick={() => void vox.answerRing(false)}
                className="flex size-16 items-center justify-center rounded-full bg-destructive text-white shadow-[0_10px_24px_-10px_var(--destructive)] transition-transform active:scale-95"
                aria-label="Decline"
              >
                <PhoneOff className="size-6" />
              </button>
              <span aria-hidden="true">Decline</span>
            </span>
            <span className="flex flex-col items-center gap-2 text-xs font-semibold text-muted-foreground">
              <button
                type="button"
                onClick={() => void vox.answerRing(true)}
                className="flex size-16 items-center justify-center rounded-full bg-success text-white shadow-[0_10px_24px_-10px_var(--success)] transition-transform active:scale-95"
                aria-label="Accept"
                data-testid="accept-call"
              >
                <Phone className="size-6" />
              </button>
              <span aria-hidden="true">Accept</span>
            </span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => vox.cancelRing()}
            className="inline-flex h-12 items-center gap-2 rounded-full bg-destructive px-6 font-semibold text-white"
          >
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
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex flex-col items-center gap-2 px-4" aria-live="polite">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cn(
            'vox-pop pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl border bg-card py-3 pl-3.5 pr-3 text-sm font-medium shadow-lift',
            t.kind === 'error' && 'border-destructive/30',
            t.kind === 'success' && 'border-success/30',
            t.kind === 'info' && 'border-border',
          )}
        >
          {t.kind === 'error' ? (
            <CircleAlert className="size-5 shrink-0 text-destructive" aria-hidden="true" />
          ) : t.kind === 'success' ? (
            <CircleCheck className="size-5 shrink-0 text-success" aria-hidden="true" />
          ) : (
            <Info className="size-5 shrink-0 text-primary" aria-hidden="true" />
          )}
          <span className="min-w-0 flex-1">{t.text}</span>
          <button
            type="button"
            onClick={() => vox.dismissToast(t.id)}
            aria-label="Dismiss"
            className="flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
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
      <div
        className="flex items-center justify-center gap-2 bg-sun/35 px-4 py-2 text-center text-sm font-medium text-[oklch(0.33_0.07_60)]"
        role="status"
      >
        <Loader2 className="size-3.5 animate-spin" /> Connection lost — reconnecting… your chat will resume.
      </div>
    )
  }
  if (conn === 'replaced') {
    return (
      <div
        className="flex flex-wrap items-center justify-center gap-3 bg-secondary px-4 py-2 text-sm font-medium text-secondary-foreground"
        role="alert"
      >
        Voxly is open in another tab or device.
        <button
          type="button"
          onClick={() => vox.takeOver()}
          className="h-8 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground"
        >
          Use here
        </button>
      </div>
    )
  }
  if (conn === 'outdated') {
    return (
      <div
        className="flex flex-wrap items-center justify-center gap-3 bg-secondary px-4 py-2 text-sm font-medium text-secondary-foreground"
        role="alert"
      >
        A new version of Voxly is available.
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex h-8 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground"
        >
          <RefreshCw className="size-3" /> Refresh
        </button>
      </div>
    )
  }
  if (conn === 'banned') {
    return (
      <div className="bg-destructive px-4 py-2.5 text-center text-sm font-medium text-white" role="alert">
        You are banned{banned ? ` until ${new Date(banned.until).toLocaleString()}` : ''}.
        {banned?.reason ? ` Reason: ${banned.reason}.` : ''}{' '}
        <Link href="/contact?topic=ban" className="font-semibold underline underline-offset-2">
          Think this is a mistake?
        </Link>
      </div>
    )
  }
  if (conn === 'error' && connError) {
    return (
      <div
        className="flex items-center justify-center gap-2 bg-destructive/10 px-4 py-2 text-sm font-medium text-destructive"
        role="alert"
      >
        <WifiOff className="size-4" /> {connError}
      </div>
    )
  }
  return null
}
