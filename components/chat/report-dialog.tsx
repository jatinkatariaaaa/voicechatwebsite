'use client'

import { useState } from 'react'
import type { ReportReason } from '@/shared/protocol'
import { Modal } from './ui'

const REASONS: { value: ReportReason; label: string }[] = [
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
      <h2 className="text-lg font-bold">Report {name}</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        They won’t know who reported them. You will not be matched with them again.
      </p>
      <div className="mt-4 flex flex-col gap-1">
        {REASONS.map((r) => (
          <label key={r.value} className="flex cursor-pointer items-center gap-2 px-1 py-1.5 text-sm hover:bg-secondary">
            <input type="radio" name="reason" checked={reason === r.value} onChange={() => setReason(r.value)} />
            {r.label}
          </label>
        ))}
      </div>
      <textarea
        value={details}
        onChange={(e) => setDetails(e.target.value.slice(0, 500))}
        placeholder="Anything else? (optional)"
        rows={2}
        className="mt-3 w-full border border-border bg-background p-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="border border-border px-4 py-2 text-sm">
          Cancel
        </button>
        <button
          type="button"
          disabled={!reason}
          onClick={() => reason && onSubmit(reason, details.trim())}
          className="bg-destructive px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
        >
          Report &amp; leave
        </button>
      </div>
    </Modal>
  )
}
