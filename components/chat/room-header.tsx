'use client'

import { useState } from 'react'
import { Flag, SkipForward, X, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { countryFlag, countryName } from '@/lib/countries'
import { getSessionId } from '@/lib/session'
import type { PeerInfo } from '@/lib/chat-types'

interface RoomHeaderProps {
  peer: PeerInfo
  roomId: string
  sharedInterests: string[]
  peerLeft: boolean
  onSkip: () => void
  onEnd: () => void
}

const REPORT_REASONS = [
  { value: 'inappropriate', label: 'Inappropriate content' },
  { value: 'harassment', label: 'Harassment or bullying' },
  { value: 'spam', label: 'Spam or scam' },
  { value: 'underage', label: 'Underage user' },
  { value: 'other', label: 'Other' },
]

export function RoomHeader({ peer, roomId, sharedInterests, peerLeft, onSkip, onEnd }: RoomHeaderProps) {
  const [reportOpen, setReportOpen] = useState(false)
  const [reporting, setReporting] = useState(false)
  const [reported, setReported] = useState(false)

  const submitReport = async (reason: string) => {
    setReporting(true)
    try {
      await fetch('/api/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: getSessionId(),
          roomId,
          reportedSession: peer.sessionId,
          reason,
        }),
      })
      setReported(true)
    } finally {
      setReporting(false)
      setReportOpen(false)
    }
  }

  return (
    <div className="border-b border-border bg-card">
      <div className="flex items-center justify-between gap-2 px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/20 text-sm font-bold text-primary">
            {peer.handle.slice(0, 2).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate font-semibold leading-tight">
              {peer.handle}{' '}
              <span aria-hidden="true">{countryFlag(peer.country)}</span>
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {peerLeft ? 'Disconnected' : countryName(peer.country)}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {!reported && !peerLeft && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setReportOpen(!reportOpen)}
              aria-label={`Report ${peer.handle}`}
            >
              <Flag className="size-4 text-muted-foreground" aria-hidden="true" />
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={onSkip} className="gap-1.5">
            <SkipForward className="size-4" aria-hidden="true" />
            {peerLeft ? 'Next' : 'Skip'}
          </Button>
          <Button variant="ghost" size="icon" onClick={onEnd} aria-label="End chat">
            <X className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
      {sharedInterests.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 px-4 pb-3">
          <span className="text-xs text-muted-foreground">Shared interests:</span>
          {sharedInterests.map((i) => (
            <span
              key={i}
              className="rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-medium text-primary"
            >
              {i}
            </span>
          ))}
        </div>
      )}
      {reported && (
        <p className="px-4 pb-3 text-xs text-success">
          Report submitted. Thanks for keeping Voxly safe.
        </p>
      )}
      {reportOpen && (
        <div className="flex flex-col gap-1 border-t border-border px-4 py-3">
          <p className="mb-1 text-xs font-semibold text-muted-foreground">
            Why are you reporting {peer.handle}?
          </p>
          {REPORT_REASONS.map((r) => (
            <button
              key={r.value}
              type="button"
              disabled={reporting}
              onClick={() => submitReport(r.value)}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-secondary disabled:opacity-50"
            >
              {reporting && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />}
              {r.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
