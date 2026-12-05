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
  'Report anyone who breaks the rules — it really helps.',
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
      <div className="relative flex size-32 items-center justify-center" aria-hidden="true">
        <span className="absolute inset-0 animate-ping rounded-full bg-primary/20 [animation-duration:2s]" />
        <span className="absolute inset-4 animate-ping rounded-full bg-primary/25 [animation-delay:0.4s] [animation-duration:2s]" />
        <span className="flex size-16 items-center justify-center rounded-full bg-primary text-2xl font-bold text-primary-foreground">
          {seconds}
        </span>
      </div>
      <div>
        <h1 className="text-xl font-bold" role="status" aria-live="polite">
          Finding you a {prefs.mode} partner…
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">{filters.join(' · ')}</p>
        {seconds > 20 && (prefs.countries.length > 0 || prefs.wantGender !== 'any') && (
          <p className="mt-2 text-xs text-muted-foreground">Filters make matching slower. Remove some to meet people faster.</p>
        )}
        {online > 0 && <p className="mt-1 font-mono text-xs text-muted-foreground">{online} online now</p>}
      </div>
      <p className="min-h-10 text-sm text-muted-foreground">{TIPS[Math.floor(seconds / 5) % TIPS.length]}</p>
      <button
        type="button"
        onClick={() => getVox().cancelSearch()}
        className="inline-flex h-10 items-center gap-1.5 border border-border bg-card px-4 text-sm hover:bg-secondary"
      >
        <X className="size-4" aria-hidden="true" />
        Cancel
      </button>
    </div>
  )
}
