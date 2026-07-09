'use client'

import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { countryName } from '@/lib/countries'

interface MatchingScreenProps {
  mode: 'voice' | 'text'
  countryWanted: string
  interests: string[]
  onCancel: () => void
}

const TIPS = [
  'Be kind. There is a real person on the other side.',
  'Never share personal info like your address or passwords.',
  'Hit Skip anytime if the vibe is off.',
  'Report anyone who breaks the rules to keep the community safe.',
]

export function MatchingScreen({ mode, countryWanted, interests, onCancel }: MatchingScreenProps) {
  const [tipIndex, setTipIndex] = useState(0)
  const [seconds, setSeconds] = useState(0)

  useEffect(() => {
    const tipTimer = setInterval(() => setTipIndex((i) => (i + 1) % TIPS.length), 4000)
    const secTimer = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => {
      clearInterval(tipTimer)
      clearInterval(secTimer)
    }
  }, [])

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-8 px-4 py-8 text-center">
      {/* Pulsing radar animation */}
      <div className="relative flex size-32 items-center justify-center" aria-hidden="true">
        <span className="absolute inset-0 animate-ping rounded-full bg-primary/20 [animation-duration:2s]" />
        <span className="absolute inset-4 animate-ping rounded-full bg-primary/25 [animation-duration:2s] [animation-delay:0.4s]" />
        <span className="flex size-16 items-center justify-center rounded-full bg-primary text-2xl font-bold text-primary-foreground">
          {seconds}
        </span>
      </div>

      <div>
        <h1 className="text-xl font-bold text-balance" role="status" aria-live="polite">
          Finding you a {mode === 'voice' ? 'voice' : 'text'} partner…
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {countryWanted === 'ANY'
            ? 'Searching worldwide'
            : `Looking in ${countryName(countryWanted)}`}
          {interests.length > 0 && ` · ${interests.join(', ')}`}
        </p>
      </div>

      <p className="min-h-10 text-sm text-muted-foreground text-pretty">{TIPS[tipIndex]}</p>

      <Button variant="secondary" onClick={onCancel} className="gap-1.5">
        <X className="size-4" aria-hidden="true" />
        Cancel
      </Button>
    </div>
  )
}
