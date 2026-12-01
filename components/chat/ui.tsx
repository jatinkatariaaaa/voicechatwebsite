'use client'

import { useEffect, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { countryFlag, countryName } from '@/lib/countries'
import { cn } from '@/lib/utils'

export function Avatar({
  name,
  online,
  className,
}: {
  name: string
  online?: boolean
  className?: string
}) {
  const initials = name
    .split(/\s+/)
    .map((w) => [...w][0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase()
  return (
    <span
      className={cn(
        'relative flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-bold text-primary',
        className,
      )}
      aria-hidden="true"
    >
      {initials || '?'}
      {online !== undefined && (
        <span
          className={cn(
            'absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-card',
            online ? 'bg-success' : 'bg-muted-foreground/40',
          )}
        />
      )}
    </span>
  )
}

export function Flag({ code }: { code: string }) {
  return (
    <span title={countryName(code)} aria-label={countryName(code)}>
      {countryFlag(code)}
    </span>
  )
}

export function Drawer({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-40 flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="absolute inset-0 bg-foreground/30" aria-label="Close" onClick={onClose} />
      <div className="relative flex h-full w-full max-w-md flex-col border-l border-border bg-background shadow-xl">
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
          <h2 className="font-mono text-xs font-semibold uppercase tracking-widest">{title}</h2>
          <button type="button" onClick={onClose} className="rounded p-1.5 hover:bg-secondary" aria-label="Close">
            <X className="size-4" />
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      </div>
    </div>
  )
}

export function Modal({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4" role="dialog" aria-modal="true" aria-label={label}>
      <div className="w-full max-w-sm border border-border bg-card p-6 shadow-xl">{children}</div>
    </div>
  )
}

export function Tag({ children, active, onClick }: { children: ReactNode; active?: boolean; onClick?: () => void }) {
  const cls = cn(
    'inline-flex items-center gap-1 border px-2.5 py-1 font-mono text-xs transition-colors',
    active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-muted-foreground',
    onClick && !active && 'hover:border-foreground/40 hover:text-foreground',
  )
  return onClick ? (
    <button type="button" className={cls} onClick={onClick} aria-pressed={active}>
      {children}
    </button>
  ) : (
    <span className={cls}>{children}</span>
  )
}

export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec))
  const m = Math.floor(s / 60)
  const h = Math.floor(m / 60)
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m % 60)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`
}

export function timeAgo(ts: number): string {
  const sec = Math.round((Date.now() - ts) / 1000)
  if (sec < 60) return 'just now'
  const min = Math.round(sec / 60)
  if (min < 60) return `${min}m ago`
  const h = Math.round(min / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.round(h / 24)}d ago`
}

export function genderLabel(g: string): string {
  return g === 'm' ? 'Male' : g === 'f' ? 'Female' : ''
}
