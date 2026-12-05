'use client'

import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { countryName } from '@/lib/countries'
import { getVox, useVox } from '@/lib/realtime/client'

const TIPS = [
  'Be kind. There is a real person on the other side.',
  'Never share personal info like your address or passwords.',
  'Not vibing? Hit Next anytime.',
  'Liked the chat? Tap Add friend to talk again later.',
  'Report anyone who breaks the rules. It really helps.',
]

export function MatchingScreen() {
  const prefs = useVox((s) => s.prefs)
  const since = useVox((s) => s.searchSince)
  const online = useVox((s) => s.online)
  const [now, setNow] = useState(() => Date.now())
  const seconds = Math.max(0, Math.floor((now - since) / 1000))

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  const filters = [
    prefs.countries.length ? `in ${prefs.countries.map(countryName).join(', ')}` : 'worldwide',
    prefs.wantGender === 'f' ? 'females only' : prefs.wantGender === 'm' ? 'males only' : '',
    prefs.interests.length ? prefs.interests.map((i) => `#${i}`).join(' ') : '',
  ].filter(Boolean)

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-8 px-4 py-8 text-center">
      <div className="relative flex size-44 items-center justify-center" aria-hidden="true">
        <span className="absolute inset-0 rounded-full border border-primary/10" />
        <span className="absolute inset-5 rounded-full border border-primary/15" />
        <span className="absolute inset-10 animate-ping rounded-full bg-primary/15 [animation-duration:2.2s] motion-reduce:hidden" />
        <span className="relative flex size-20 flex-col items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_10px_30px_-10px_var(--primary)]">
          <span className="font-heading text-2xl font-extrabold leading-none tabular-nums">{seconds}</span>
          <span className="mt-0.5 text-[0.65rem] font-semibold uppercase tracking-wider text-primary-foreground/75">sec</span>
        </span>
      </div>
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight" role="status" aria-live="polite">
          Finding you a {prefs.mode} partner…
        </h1>
        <div className="mt-3 flex flex-wrap justify-center gap-1.5">
          {filters.map((f) => (
            <span key={f} className="rounded-full border border-border bg-card px-3 py-1 text-sm font-medium text-muted-foreground">
              {f}
            </span>
          ))}
        </div>
        {seconds > 20 && (prefs.countries.length > 0 || prefs.wantGender !== 'any') && (
          <p className="mt-3 text-sm text-muted-foreground">Filters make matching slower. Remove some to meet people faster.</p>
        )}
        {online > 0 && <p className="mt-2 text-sm font-medium text-muted-foreground">{online} online now</p>}
      </div>
      <p className="min-h-12 max-w-xs rounded-2xl bg-secondary/70 px-4 py-3 text-sm leading-relaxed text-secondary-foreground">
        {TIPS[Math.floor(seconds / 5) % TIPS.length]}
      </p>
      <button
        type="button"
        onClick={() => getVox().cancelSearch()}
        className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-card px-5 text-sm font-semibold shadow-soft transition-colors hover:border-foreground/20"
      >
        <X className="size-4" aria-hidden="true" />
        Cancel
      </button>
    </div>
  )
}
