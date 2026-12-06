'use client'

import { useState } from 'react'
import { ArrowRight, Loader2, MessageSquare, Mic, X } from 'lucide-react'
import { LIMITS, type Gender, type SearchPrefs, type WantGender } from '@/shared/protocol'
import { checkName, normalizeInterest } from '@/shared/validate'
import { SUGGESTED_INTERESTS } from '@/lib/interests'
import { getVox, useVox } from '@/lib/realtime/client'
import { cn } from '@/lib/utils'
import { CountryPicker } from './country-picker'

const legend = 'text-sm font-semibold text-foreground'
const field =
  'h-12 w-full rounded-xl border border-input bg-background px-4 text-[0.98rem] outline-none transition-colors hover:border-foreground/25 focus:border-primary focus:ring-4 focus:ring-primary/15'
const card = 'rounded-3xl border border-border bg-card p-5 shadow-soft sm:p-6'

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
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4 py-8 sm:py-10">
      <div className="mb-1">
        <h1 className="text-4xl font-extrabold leading-[1.02] tracking-[-0.035em] sm:text-5xl">
          Meet someone <span className="text-primary">new.</span>
        </h1>
        <p className="mt-2 text-muted-foreground">Anonymous, free, no sign-up. Skip any time.</p>
      </div>

      {/* Mode */}
      <fieldset className="grid grid-cols-2 gap-3">
        <legend className="sr-only">Chat mode</legend>
        {(
          [
            { value: 'voice', label: 'Voice chat', desc: 'Talk it out', icon: Mic },
            { value: 'text', label: 'Text chat', desc: 'Type away', icon: MessageSquare },
          ] as const
        ).map((m) => (
          <button
            key={m.value}
            type="button"
            onClick={() => patch({ mode: m.value })}
            aria-pressed={prefs.mode === m.value}
            className={cn(
              'flex items-center gap-3 rounded-3xl border p-4 text-left transition-all sm:p-5',
              prefs.mode === m.value
                ? 'border-primary bg-primary text-primary-foreground shadow-[0_10px_24px_-12px_var(--primary)]'
                : 'border-border bg-card shadow-soft hover:border-foreground/20',
            )}
          >
            <span
              className={cn(
                'flex size-11 shrink-0 items-center justify-center rounded-2xl',
                prefs.mode === m.value ? 'bg-white/15' : 'bg-secondary text-primary',
              )}
            >
              <m.icon className="size-5" aria-hidden="true" />
            </span>
            <span>
              <span className="block font-heading text-lg font-bold leading-tight">{m.label}</span>
              <span className="block text-sm opacity-75">{m.desc}</span>
            </span>
          </button>
        ))}
      </fieldset>

      {/* Profile */}
      <div className={cn(card, 'grid gap-4 sm:grid-cols-2')}>
        <div className="flex flex-col gap-2">
          <label htmlFor="display-name" className={legend}>
            Your name
          </label>
          <input
            id="display-name"
            value={name}
            maxLength={LIMITS.nameMax}
            onChange={(e) => setName(e.target.value)}
            className={field}
            placeholder="Nickname"
          />
          {(!nameCheck.ok && name.length > 0) || profileError ? (
            <p className="text-sm font-medium text-destructive" role="alert">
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
            className={field}
          >
            <option value="x">Prefer not to say</option>
            <option value="m">Male</option>
            <option value="f">Female</option>
          </select>
        </div>
      </div>

      {/* Interests */}
      <div className={cn(card, 'flex flex-col gap-3')}>
        <span className={legend}>
          Interests <span className="font-normal text-muted-foreground">(optional, up to {LIMITS.interestsMax})</span>
        </span>
        <div className="flex min-h-12 flex-wrap items-center gap-1.5 rounded-xl border border-input bg-background p-2 transition-colors focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/15">
          {prefs.interests.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => patch({ interests: prefs.interests.filter((t) => t !== tag) })}
              className="inline-flex items-center gap-1 rounded-full bg-primary py-1 pl-3 pr-2 text-sm font-semibold text-primary-foreground"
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
              className="h-8 min-w-40 flex-1 bg-transparent px-2 text-[0.98rem] outline-none"
            />
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {SUGGESTED_INTERESTS.filter((s) => !prefs.interests.includes(s)).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => addInterest(s)}
              className="rounded-full border border-border bg-background px-3 py-1 text-sm font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
            >
              +{s}
            </button>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          We first look for someone with a shared interest, then match you with anyone after a few seconds.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={() => setShowFilters((v) => !v)}
          className="inline-flex items-center gap-2 self-start rounded-full px-1 text-sm font-semibold text-primary underline-offset-4 hover:underline"
          aria-expanded={showFilters}
        >
          {showFilters ? '− Hide filters' : '+ Gender & country filters'}
        </button>
        {showFilters && (
          <div className={cn(card, 'flex flex-col gap-5')}>
            <div className="flex flex-col gap-2">
              <span className={legend}>Talk to</span>
              <div className="grid grid-cols-3 gap-1 rounded-full bg-muted p-1">
                {(
                  [
                    ['any', 'Everyone'],
                    ['f', 'Females'],
                    ['m', 'Males'],
                  ] as [WantGender, string][]
                ).map(([v, label]) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => patch({ wantGender: v })}
                    aria-pressed={prefs.wantGender === v}
                    className={cn(
                      'h-10 rounded-full text-sm font-semibold transition-colors',
                      prefs.wantGender === v ? 'bg-card text-foreground shadow-soft' : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {prefs.wantGender !== 'any' && (
                <p className="text-sm text-muted-foreground">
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
        <p className="rounded-2xl border border-destructive/30 bg-destructive/[0.07] p-4 text-sm font-medium text-destructive" role="alert">
          {micError}
        </p>
      )}

      <button
        type="button"
        onClick={() => void start()}
        disabled={!nameCheck.ok || starting || !connOpen}
        className="group mt-1 flex h-14 w-full items-center justify-between rounded-full bg-primary pl-7 pr-5 text-lg font-semibold text-primary-foreground shadow-[0_10px_24px_-10px_var(--primary)] transition-colors hover:bg-[oklch(0.5_0.215_264)] disabled:opacity-50 disabled:shadow-none"
      >
        {starting ? 'Starting…' : !connOpen ? 'Connecting…' : prefs.mode === 'voice' ? 'Start talking' : 'Start chatting'}
        {starting || !connOpen ? (
          <Loader2 className="size-5 animate-spin" aria-hidden="true" />
        ) : (
          <ArrowRight className="size-5 transition-transform group-hover:translate-x-1" aria-hidden="true" />
        )}
      </button>
      {prefs.mode === 'voice' && (
        <p className="-mt-2 text-center text-sm text-muted-foreground">Your browser will ask for microphone access.</p>
      )}
    </div>
  )
}
