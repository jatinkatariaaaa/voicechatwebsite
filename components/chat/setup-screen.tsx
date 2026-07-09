'use client'

import { useState } from 'react'
import { Mic, MessageSquare, Globe } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { COUNTRIES } from '@/lib/countries'
import { SUGGESTED_INTERESTS } from '@/lib/interests'
import { cn } from '@/lib/utils'
import type { ChatMode, MatchPreferences } from '@/lib/chat-types'

interface SetupScreenProps {
  initialMode: ChatMode
  onStart: (prefs: Omit<MatchPreferences, 'country'>) => void
}

const MAX_INTERESTS = 5

export function SetupScreen({ initialMode, onStart }: SetupScreenProps) {
  const [mode, setMode] = useState<ChatMode>(initialMode)
  const [countryWanted, setCountryWanted] = useState('ANY')
  const [interests, setInterests] = useState<string[]>([])

  const toggleInterest = (interest: string) => {
    setInterests((prev) =>
      prev.includes(interest)
        ? prev.filter((i) => i !== interest)
        : prev.length < MAX_INTERESTS
          ? [...prev, interest]
          : prev,
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center gap-8 px-4 py-8">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-balance">Meet someone new</h1>
        <p className="mt-1 text-sm text-muted-foreground text-pretty">
          Pick how you want to chat. You stay anonymous the whole time.
        </p>
      </div>

      {/* Mode selection */}
      <fieldset>
        <legend className="sr-only">Chat mode</legend>
        <div className="grid grid-cols-2 gap-3">
          {(
            [
              { value: 'voice', label: 'Voice chat', desc: 'Talk it out', icon: Mic },
              { value: 'text', label: 'Text chat', desc: 'Type away', icon: MessageSquare },
            ] as const
          ).map((m) => (
            <button
              key={m.value}
              type="button"
              onClick={() => setMode(m.value)}
              aria-pressed={mode === m.value}
              className={cn(
                'flex flex-col items-center gap-2 rounded-xl border p-5 transition-colors',
                mode === m.value
                  ? 'border-primary bg-primary/10 text-foreground'
                  : 'border-border bg-card text-muted-foreground hover:border-muted-foreground/40',
              )}
            >
              <m.icon
                className={cn('size-6', mode === m.value ? 'text-primary' : '')}
                aria-hidden="true"
              />
              <span className="font-semibold">{m.label}</span>
              <span className="text-xs">{m.desc}</span>
            </button>
          ))}
        </div>
      </fieldset>

      {/* Country filter */}
      <div className="flex flex-col gap-2">
        <label htmlFor="country-filter" className="flex items-center gap-1.5 text-sm font-medium">
          <Globe className="size-4 text-muted-foreground" aria-hidden="true" />
          Match with people from
        </label>
        <select
          id="country-filter"
          value={countryWanted}
          onChange={(e) => setCountryWanted(e.target.value)}
          className="h-10 rounded-lg border border-border bg-card px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <option value="ANY">Anywhere in the world</option>
          {COUNTRIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.flag} {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* Interests */}
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium">
          Interests{' '}
          <span className="font-normal text-muted-foreground">
            (optional, up to {MAX_INTERESTS})
          </span>
        </p>
        <div className="flex flex-wrap gap-2">
          {SUGGESTED_INTERESTS.map((interest) => {
            const selected = interests.includes(interest)
            return (
              <button
                key={interest}
                type="button"
                onClick={() => toggleInterest(interest)}
                aria-pressed={selected}
                className={cn(
                  'rounded-full border px-3.5 py-1.5 text-sm transition-colors',
                  selected
                    ? 'border-primary bg-primary/15 font-medium text-primary'
                    : 'border-border bg-card text-muted-foreground hover:border-muted-foreground/40',
                )}
              >
                {interest}
              </button>
            )
          })}
        </div>
        <p className="text-xs text-muted-foreground">
          We&apos;ll try to match you with someone who shares one of your interests.
        </p>
      </div>

      <Button size="lg" className="w-full" onClick={() => onStart({ mode, countryWanted, interests })}>
        {mode === 'voice' ? 'Start talking' : 'Start chatting'}
      </Button>
    </div>
  )
}
