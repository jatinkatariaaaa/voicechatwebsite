'use client'

import { useState } from 'react'
import { Flag } from 'lucide-react'
import type { ReportReason } from '@/shared/protocol'
import { Modal } from './ui'

export const REPORT_REASONS: { value: ReportReason; label: string }[] = [
  { value: 'harassment', label: 'Harassment or bullying' },
  { value: 'sexual', label: 'Sexual or explicit content' },
  { value: 'hate', label: 'Hate speech or threats' },
  { value: 'underage', label: 'Seems under 18' },
  { value: 'spam', label: 'Spam or advertising' },
  { value: 'scam', label: 'Scam or asking for money' },
  { value: 'other', label: 'Something else' },
]

export function ReportDialog({
  name,
  onSubmit,
  onClose,
}: {
  name: string
  onSubmit: (reason: ReportReason, details: string) => void
  onClose: () => void
}) {
  const [reason, setReason] = useState<ReportReason | null>(null)
  const [details, setDetails] = useState('')
  return (
    <Modal label={`Report ${name}`}>
      <span className="hidden size-11 items-center justify-center rounded-full bg-destructive/10 text-destructive sm:flex" aria-hidden="true">
        <Flag className="size-5" />
      </span>
      <h2 className="font-heading text-xl font-bold tracking-tight sm:mt-4">Report {name}</h2>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
        They won’t know who reported them. You will not be matched with them again.
      </p>
      <div className="mt-4 flex flex-col gap-1.5 sm:mt-5">
        {REPORT_REASONS.map((r) => (
          <label
            key={r.value}
            className="flex cursor-pointer items-center gap-3 rounded-xl border border-border px-3.5 py-2 text-sm sm:py-2.5 font-medium transition-colors hover:border-foreground/20 has-[:checked]:border-primary has-[:checked]:bg-secondary"
          >
            <input
              type="radio"
              name="reason"
              checked={reason === r.value}
              onChange={() => setReason(r.value)}
              className="size-4 accent-primary"
            />
            {r.label}
          </label>
        ))}
      </div>
      <textarea
        value={details}
        onChange={(e) => setDetails(e.target.value.slice(0, 500))}
        placeholder="Anything else? (optional)"
        rows={2}
        className="mt-3 w-full resize-none rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm outline-none transition-shadow focus-visible:border-primary/50 focus-visible:ring-4 focus-visible:ring-primary/25"
      />
      <div className="mt-4 flex justify-end gap-2 sm:mt-5">
        <button
          type="button"
          onClick={onClose}
          className="h-11 rounded-full border border-border px-5 text-sm font-semibold transition-colors hover:bg-secondary"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={!reason}
          onClick={() => reason && onSubmit(reason, details.trim())}
          className="h-11 rounded-full bg-destructive px-5 text-sm font-semibold text-white transition-opacity disabled:opacity-40"
        >
          Report &amp; leave
        </button>
      </div>
    </Modal>
  )
}
