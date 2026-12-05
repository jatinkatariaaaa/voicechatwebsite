'use client'

import { useState } from 'react'
import { ArrowRight, Loader2, MessageSquare, Mic, X } from 'lucide-react'
import { LIMITS, type Gender, type SearchPrefs, type WantGender } from '@/shared/protocol'
import { checkName, normalizeInterest } from '@/shared/validate'
import { SUGGESTED_INTERESTS } from '@/lib/interests'
import { getVox, useVox } from '@/lib/realtime/client'
import { cn } from '@/lib/utils'
import { CountryPicker } from './country-picker'

const legend = 'font-mono text-xs uppercase tracking-widest text-muted-foreground'

export function SetupScreen({ initialMode }: { initialMode?: 'voice' | 'text' }) {
  const vox = getVox()
  const saved = useVox((s) => s.prefs)
  const me = useVox((s) => s.me)
  const micError = useVox((s) => s.voice.micError)
  const profileError = useVox((s) => s.profileError)
  const connOpen = useVox((s) => s.conn === 'open')

  const [prefs, setPrefs] = useState<SearchPrefs>(() => ({ ...saved, mode: initialMode ?? saved.mode }))
  const [name, setName] = useState(me?.name ?? '')
  const [gender, setGender] = useState<Gender>(me?.gender ?? 'x')
  const [interestDraft, setInterestDraft] = useState('')
  const [starting, setStarting] = useState(false)
  const [showFilters, setShowFilters] = useState(
    saved.countries.length > 0 || saved.excludeCountries.length > 0 || saved.wantGender !== 'any',
  )

  // `me` arrives after the first render (welcome); adopt it once.
  const [syncedMe, setSyncedMe] = useState(me?.id ?? '')
  if (me && me.id !== syncedMe) {
    setSyncedMe(me.id)
    setName(me.name)
    setGender(me.gender)
  }

  const patch = (p: Partial<SearchPrefs>) => setPrefs((cur) => ({ ...cur, ...p }))
  const nameCheck = checkName(name)

  const addInterest = (raw: string) => {
    const tag = normalizeInterest(raw)
    if (!tag || prefs.interests.includes(tag) || prefs.interests.length >= LIMITS.interestsMax) return
    patch({ interests: [...prefs.interests, tag] })
    setInterestDraft('')
  }

  const start = async () => {
    if (!nameCheck.ok || starting) return
    if (me && (nameCheck.name !== me.name || gender !== me.gender)) {
      vox.updateProfile({ name: nameCheck.name, gender })
    }
    setStarting(true)
    try {
      await vox.start(prefs)
    } finally {
      setStarting(false)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-4 py-8">
      <div>
        <h1 className="font-heading text-4xl font-black uppercase leading-none tracking-tight sm:text-5xl">
          Meet someone <span className="text-primary">new.</span>
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">Anonymous, free, no signup. Skip anytime.</p>
      </div>

      {/* Mode */}
      <fieldset className="grid grid-cols-2 border border-border">
        <legend className={cn(legend, 'mb-2')}>Chat mode</legend>
        {(
          [
            { value: 'voice', label: 'Voice chat', desc: 'Talk it out', icon: Mic },
            { value: 'text', label: 'Text chat', desc: 'Type away', icon: MessageSquare },
          ] as const
        ).map((m, i) => (
          <button
            key={m.value}
            type="button"
            onClick={() => patch({ mode: m.value })}
            aria-pressed={prefs.mode === m.value}
            className={cn(
              'flex items-center gap-3 p-4 text-left transition-colors',
              i === 0 && 'border-r border-border',
              prefs.mode === m.value ? 'bg-primary text-primary-foreground' : 'bg-card hover:bg-secondary',
            )}
          >
            <m.icon className="size-5" aria-hidden="true" />
            <span>
              <span className="block font-bold uppercase tracking-tight">{m.label}</span>
              <span className="block font-mono text-xs opacity-70">{m.desc}</span>
            </span>
          </button>
        ))}
      </fieldset>

      {/* Profile */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <label htmlFor="display-name" className={legend}>
            Your name
          </label>
          <input
            id="display-name"
            value={name}
            maxLength={LIMITS.nameMax}
            onChange={(e) => setName(e.target.value)}
            className="h-11 border border-border bg-card px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            placeholder="Nickname"
          />
          {(!nameCheck.ok && name.length > 0) || profileError ? (
            <p className="text-xs text-destructive" role="alert">
              {profileError ??
                (nameCheck.error === 'length'
                  ? `Use ${LIMITS.nameMin}-${LIMITS.nameMax} characters`
                  : nameCheck.error === 'chars'
                    ? 'Letters, numbers, spaces, . _ - only'
                    : 'Please choose another name')}
            </p>
          ) : null}
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="my-gender" className={legend}>
            I am
          </label>
          <select
            id="my-gender"
            value={gender}
            onChange={(e) => setGender(e.target.value as Gender)}
            className="h-11 border border-border bg-card px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="x">Prefer not to say</option>
            <option value="m">Male</option>
            <option value="f">Female</option>
          </select>
        </div>
      </div>

      {/* Interests */}
      <div className="flex flex-col gap-2">
        <span className={legend}>
          Interests <span className="normal-case tracking-normal">(optional, up to {LIMITS.interestsMax})</span>
        </span>
        <div className="flex flex-wrap items-center gap-1.5 border border-border bg-card p-2">
          {prefs.interests.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => patch({ interests: prefs.interests.filter((t) => t !== tag) })}
              className="inline-flex items-center gap-1 bg-primary px-2 py-1 font-mono text-xs text-primary-foreground"
              aria-label={`Remove ${tag}`}
            >
              #{tag} <X className="size-3" aria-hidden="true" />
            </button>
          ))}
          {prefs.interests.length < LIMITS.interestsMax && (
            <input
              value={interestDraft}
              onChange={(e) => setInterestDraft(e.target.value)}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ',') && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  addInterest(interestDraft)
                }
              }}
              onBlur={() => interestDraft && addInterest(interestDraft)}
              placeholder={prefs.interests.length ? 'Add more…' : 'Type an interest and press Enter'}
              aria-label="Add interest"
              className="h-8 min-w-40 flex-1 bg-transparent px-1 text-sm outline-none"
            />
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {SUGGESTED_INTERESTS.filter((s) => !prefs.interests.includes(s)).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => addInterest(s)}
              className="border border-border px-2 py-0.5 font-mono text-xs text-muted-foreground hover:border-foreground/40 hover:text-foreground"
            >
              +{s}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          We first look for someone with a shared interest, then match you with anyone after a few seconds.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-4">
        <button
          type="button"
          onClick={() => setShowFilters((v) => !v)}
          className={cn(legend, 'self-start underline-offset-4 hover:underline')}
          aria-expanded={showFilters}
        >
          {showFilters ? '− Hide filters' : '+ Gender & country filters'}
        </button>
        {showFilters && (
          <div className="flex flex-col gap-5 border border-border bg-card p-4">
            <div className="flex flex-col gap-2">
              <span className={legend}>Talk to</span>
              <div className="grid grid-cols-3 border border-border">
                {(
                  [
                    ['any', 'Everyone'],
                    ['f', 'Females'],
                    ['m', 'Males'],
                  ] as [WantGender, string][]
                ).map(([v, label], i) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => patch({ wantGender: v })}
                    aria-pressed={prefs.wantGender === v}
                    className={cn(
                      'h-10 text-sm',
                      i > 0 && 'border-l border-border',
                      prefs.wantGender === v ? 'bg-primary text-primary-foreground' : 'bg-background hover:bg-secondary',
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {prefs.wantGender !== 'any' && (
                <p className="text-xs text-muted-foreground">
                  Only people who chose a gender can match this filter, so it may take longer.
                </p>
              )}
            </div>
            <CountryPicker
              id="pref-countries"
              label="Only these countries"
              placeholder="Anywhere in the world"
              value={prefs.countries}
              exclude={prefs.excludeCountries}
              onChange={(countries) => patch({ countries })}
            />
            <CountryPicker
              id="excl-countries"
              label="Never these countries"
              placeholder="Choose countries to skip"
              value={prefs.excludeCountries}
              exclude={prefs.countries}
              onChange={(excludeCountries) => patch({ excludeCountries })}
            />
          </div>
        )}
      </div>

      {micError && prefs.mode === 'voice' && (
        <p className="border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive" role="alert">
          {micError}
        </p>
      )}

      <button
        type="button"
        onClick={() => void start()}
        disabled={!nameCheck.ok || starting || !connOpen}
        className="group flex h-14 w-full items-center justify-between bg-primary px-6 text-base font-bold uppercase tracking-tight text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
      >
        {starting ? 'Starting…' : !connOpen ? 'Connecting…' : prefs.mode === 'voice' ? 'Start talking' : 'Start chatting'}
        {starting || !connOpen ? (
          <Loader2 className="size-5 animate-spin" aria-hidden="true" />
        ) : (
          <ArrowRight className="size-5 transition-transform group-hover:translate-x-1" aria-hidden="true" />
        )}
      </button>
      {prefs.mode === 'voice' && (
        <p className="-mt-5 text-center text-xs text-muted-foreground">Your browser will ask for microphone access.</p>
      )}
    </div>
  )
}
