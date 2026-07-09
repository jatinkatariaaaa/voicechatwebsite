'use client'

import { useState } from 'react'
import { Mic, MessageSquare, ArrowRight } from 'lucide-react'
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
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-10 px-4 py-10">
      <div>
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
          {'[ Setup ]'}
        </p>
        <h1 className="mt-3 font-sans text-4xl font-black uppercase leading-none tracking-tight text-balance sm:text-5xl">
          Meet someone <span className="text-primary">new.</span>
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground text-pretty">
          Pick how you want to chat. You stay anonymous the whole time.
        </p>
      </div>

      {/* Mode selection */}
      <fieldset>
        <legend className="mb-3 font-mono text-xs uppercase tracking-widest text-muted-foreground">
          01 — Chat mode
        </legend>
        <div className="grid grid-cols-2 border border-border">
          {(
            [
              { value: 'voice', label: 'Voice chat', desc: 'Talk it out', icon: Mic },
              { value: 'text', label: 'Text chat', desc: 'Type away', icon: MessageSquare },
            ] as const
          ).map((m, i) => (
            <button
              key={m.value}
              type="button"
              onClick={() => setMode(m.value)}
              aria-pressed={mode === m.value}
              className={cn(
                'flex flex-col items-start gap-3 p-5 text-left transition-colors sm:p-6',
                i === 0 && 'border-r border-border',
                mode === m.value
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-card text-muted-foreground hover:bg-secondary',
              )}
            >
              <m.icon className="size-5" aria-hidden="true" />
              <span>
                <span className="block font-sans text-base font-bold uppercase tracking-tight">
                  {m.label}
                </span>
                <span
                  className={cn(
                    'mt-0.5 block font-mono text-xs',
                    mode === m.value ? 'text-primary-foreground/70' : '',
                  )}
                >
                  {m.desc}
                </span>
              </span>
            </button>
          ))}
        </div>
      </fieldset>

      {/* Country filter */}
      <div className="flex flex-col gap-3">
        <label
          htmlFor="country-filter"
          className="font-mono text-xs uppercase tracking-widest text-muted-foreground"
        >
          02 — Match with people from
        </label>
        <select
          id="country-filter"
          value={countryWanted}
          onChange={(e) => setCountryWanted(e.target.value)}
          className="h-12 border border-border bg-card px-3 font-mono text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
      <div className="flex flex-col gap-3">
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
          03 — Interests{' '}
          <span className="normal-case tracking-normal">(optional, up to {MAX_INTERESTS})</span>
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
                  'border px-3.5 py-1.5 font-mono text-sm transition-colors',
                  selected
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-muted-foreground hover:border-foreground/40 hover:text-foreground',
                )}
              >
                {interest}
              </button>
            )
          })}
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">
          We&apos;ll try to match you with someone who shares one of your interests.
        </p>
      </div>

      <button
        type="button"
        onClick={() => onStart({ mode, countryWanted, interests })}
        className="group flex h-14 w-full items-center justify-between bg-primary px-6 font-sans text-base font-bold uppercase tracking-tight text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        {mode === 'voice' ? 'Start talking' : 'Start chatting'}
        <ArrowRight
          className="size-5 transition-transform group-hover:translate-x-1"
          aria-hidden="true"
        />
      </button>
    </div>
  )
}
