'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ChevronDown, Globe2, Hash, Repeat, ShieldCheck, SlidersHorizontal, UserRound, X } from 'lucide-react'
import { LIMITS, type Gender, type WantGender } from '@/shared/protocol'
import { normalizeInterest } from '@/shared/validate'
import { SUGGESTED_INTERESTS } from '@/lib/interests'
import { getVox, useVox } from '@/lib/realtime/client'
import { cn } from '@/lib/utils'
import { CountryPicker } from './country-picker'
import { Avatar } from './ui'

const section = 'flex flex-col gap-3 border-b border-border/70 px-5 py-5'
const heading = 'flex items-center gap-2 text-[0.7rem] font-bold uppercase tracking-[0.16em] text-muted-foreground'
const field =
  'h-11 w-full rounded-xl border border-input bg-background/70 px-3.5 text-[0.95rem] text-foreground outline-none transition-colors placeholder:text-muted-foreground/70 hover:border-foreground/25 focus:border-primary focus:ring-4 focus:ring-primary/25'

const PAGES = [
  ['/', 'Home'],
  ['/safety', 'Safety'],
  ['/blog', 'Blog'],
  ['/about', 'About'],
  ['/contact', 'Contact'],
  ['/terms', 'Terms'],
  ['/privacy', 'Privacy'],
] as const

export interface ProfileFields {
  name: string
  gender: Gender
  error: string | null
  onName: (name: string) => void
  onNameBlur: () => void
  onGender: (gender: Gender) => void
}

/**
 * Everything except the call itself: profile, interests, filters and
 * auto-call. A fixed column on large screens, a slide-in menu on phones.
 */
export function Sidebar({ open, onClose, profile }: { open: boolean; onClose: () => void; profile: ProfileFields }) {
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    if (window.matchMedia('(max-width: 1023px)').matches) closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  return (
    <>
      <div
        className={cn(
          'fixed inset-0 z-40 bg-black/60 backdrop-blur-[2px] transition-opacity duration-300 lg:hidden',
          open ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        id="chat-sidebar"
        aria-label="Call settings"
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-[88vw] max-w-[22rem] flex-col border-r border-border bg-surface shadow-lift transition-[transform,visibility] duration-300 ease-out',
          'lg:visible lg:static lg:z-auto lg:w-[18.5rem] lg:max-w-none lg:translate-x-0 lg:bg-surface/70 lg:shadow-none xl:w-[20rem]',
          open ? 'visible translate-x-0' : 'invisible -translate-x-full',
        )}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-border/70 px-5 lg:hidden">
          <p className="flex items-center gap-2 font-heading text-lg font-bold">
            <SlidersHorizontal className="size-4 text-brand" aria-hidden="true" />
            Call settings
          </p>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="flex size-10 items-center justify-center rounded-full border border-border bg-white/[0.04] transition-colors hover:bg-secondary"
            aria-label="Close menu"
          >
            <X className="size-[1.1rem]" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:thin]">
          <ProfileSection {...profile} />
          <InterestsSection />
          <FiltersSection />
          <AutoCallSection />

          <nav aria-label="Voxly pages" className="px-5 py-5">
            <Link
              href="/safety#guidelines"
              className="flex items-center gap-3 rounded-2xl border border-border bg-white/[0.03] px-3.5 py-3 text-sm font-semibold transition-colors hover:border-brand/40 hover:bg-white/[0.06]"
            >
              <span className="flex size-8 items-center justify-center rounded-xl bg-success/15 text-success">
                <ShieldCheck className="size-4" aria-hidden="true" />
              </span>
              Community guidelines
            </Link>
            <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2 px-1 text-sm text-muted-foreground">
              {PAGES.map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className="transition-colors hover:text-foreground">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-5 px-1 text-xs leading-relaxed text-muted-foreground/80">
              Voxly is for adults (18+). Voice is never recorded.
            </p>
          </nav>
        </div>
      </aside>
    </>
  )
}

function ProfileSection({ name, gender, error, onName, onNameBlur, onGender }: ProfileFields) {
  const me = useVox((s) => s.me)
  return (
    <section className={section} aria-labelledby="sb-you">
      <h2 id="sb-you" className={heading}>
        <UserRound className="size-3.5" aria-hidden="true" />
        You
      </h2>
      <div>
        <label htmlFor="display-name" className="mb-1.5 block text-sm font-medium text-foreground/90">
          Your name
        </label>
        <div className="flex items-center gap-2.5">
          <Avatar name={name.trim() || me?.name || '?'} className="size-11 text-base" />
          <input
            id="display-name"
            value={name}
            maxLength={LIMITS.nameMax}
            onChange={(e) => onName(e.target.value)}
            onBlur={onNameBlur}
            placeholder={me?.name ?? 'Random name'}
            autoComplete="nickname"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'display-name-error' : undefined}
            className={cn(field, 'min-w-0 flex-1', error && 'border-destructive focus:border-destructive focus:ring-destructive/25')}
          />
        </div>
      </div>
      {error && (
        <p id="display-name-error" className="text-sm font-medium text-destructive" role="alert">
          {error}
        </p>
      )}
      <div>
        <label htmlFor="my-gender" className="mb-1.5 block text-sm font-medium text-foreground/90">
          I am
        </label>
        <select id="my-gender" value={gender} onChange={(e) => onGender(e.target.value as Gender)} className={field}>
          <option value="x">Prefer not to say</option>
          <option value="m">Male</option>
          <option value="f">Female</option>
        </select>
      </div>
    </section>
  )
}

function InterestsSection() {
  const vox = getVox()
  const interests = useVox((s) => s.prefs.interests)
  const [draft, setDraft] = useState('')
  const full = interests.length >= LIMITS.interestsMax

  const add = (raw: string) => {
    const tag = normalizeInterest(raw)
    setDraft('')
    if (!tag || interests.includes(tag) || full) return
    vox.setPrefs({ interests: [...interests, tag] })
  }

  return (
    <section className={section} aria-labelledby="sb-interests">
      <h2 id="sb-interests" className={heading}>
        <Hash className="size-3.5" aria-hidden="true" />
        Interests
        <span className="ml-auto font-semibold normal-case tracking-normal text-muted-foreground/80">
          {interests.length}/{LIMITS.interestsMax}
        </span>
      </h2>
      <div className="flex min-h-11 flex-wrap items-center gap-1.5 rounded-xl border border-input bg-background/70 p-1.5 transition-colors focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/25">
        {interests.map((tag) => (
          <button
            key={tag}
            type="button"
            onClick={() => vox.setPrefs({ interests: interests.filter((t) => t !== tag) })}
            className="inline-flex items-center gap-1 rounded-full bg-primary py-1 pl-2.5 pr-1.5 text-[0.82rem] font-semibold text-primary-foreground"
            aria-label={`Remove ${tag}`}
          >
            #{tag} <X className="size-3" aria-hidden="true" />
          </button>
        ))}
        {!full && (
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ',') && !e.nativeEvent.isComposing) {
                e.preventDefault()
                add(draft)
              }
            }}
            onBlur={() => draft && add(draft)}
            placeholder={interests.length ? 'Add more…' : 'Type and press Enter'}
            aria-label="Add interest"
            className="h-8 min-w-28 flex-1 bg-transparent px-2 text-[0.92rem] outline-none placeholder:text-muted-foreground/70"
          />
        )}
      </div>
      {!full && (
        <div className="flex flex-wrap gap-1.5">
          {SUGGESTED_INTERESTS.filter((s) => !interests.includes(s))
            .slice(0, 10)
            .map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => add(s)}
                className="rounded-full border border-border bg-white/[0.03] px-2.5 py-1 text-[0.8rem] font-medium text-muted-foreground transition-colors hover:border-brand/40 hover:text-brand"
              >
                +{s}
              </button>
            ))}
        </div>
      )}
      <p className="text-xs leading-relaxed text-muted-foreground">
        People who share an interest are matched first. After a few seconds, anyone.
      </p>
    </section>
  )
}

function FiltersSection() {
  const vox = getVox()
  const prefs = useVox((s) => s.prefs)
  const countryCount = prefs.countries.length + prefs.excludeCountries.length
  const [showCountries, setShowCountries] = useState(countryCount > 0)

  return (
    <section className={section} aria-labelledby="sb-filters">
      <h2 id="sb-filters" className={heading}>
        <Globe2 className="size-3.5" aria-hidden="true" />
        Who you meet
      </h2>
      <div>
        <p className="mb-2 text-sm font-medium text-foreground/90" id="sb-talk-to">
          Talk to
        </p>
        <div
          role="group"
          aria-labelledby="sb-talk-to"
          className="grid grid-cols-3 gap-1 rounded-xl bg-background/70 p-1 ring-1 ring-border"
        >
          {(
            [
              ['any', 'Everyone'],
              ['f', 'Women'],
              ['m', 'Men'],
            ] as [WantGender, string][]
          ).map(([v, label]) => (
            <button
              key={v}
              type="button"
              onClick={() => vox.setPrefs({ wantGender: v })}
              aria-pressed={prefs.wantGender === v}
              className={cn(
                'h-9 rounded-lg text-sm font-semibold transition-colors',
                prefs.wantGender === v
                  ? 'bg-secondary text-foreground shadow-soft ring-1 ring-brand/25'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {label}
            </button>
          ))}
        </div>
        {prefs.wantGender !== 'any' && (
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            Only people who chose a gender can match this, so it may take longer.
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={() => setShowCountries((v) => !v)}
        aria-expanded={showCountries}
        className="flex h-10 items-center justify-between rounded-xl px-1 text-sm font-medium text-foreground/90 transition-colors hover:text-foreground"
      >
        <span className="flex items-center gap-2">
          Countries
          {countryCount > 0 && (
            <span className="rounded-full bg-primary/20 px-2 py-0.5 text-xs font-semibold text-brand">{countryCount}</span>
          )}
        </span>
        <ChevronDown className={cn('size-4 transition-transform', showCountries && 'rotate-180')} aria-hidden="true" />
      </button>
      {showCountries && (
        <div className="flex flex-col gap-4">
          <CountryPicker
            id="pref-countries"
            label="Only these countries"
            placeholder="Anywhere in the world"
            value={prefs.countries}
            exclude={prefs.excludeCountries}
            onChange={(countries) => vox.setPrefs({ countries })}
          />
          <CountryPicker
            id="excl-countries"
            label="Never these countries"
            placeholder="Choose countries to skip"
            value={prefs.excludeCountries}
            exclude={prefs.countries}
            onChange={(excludeCountries) => vox.setPrefs({ excludeCountries })}
          />
        </div>
      )}
    </section>
  )
}

function AutoCallSection() {
  const vox = getVox()
  const autoNext = useVox((s) => s.autoNext)
  return (
    <section className={section} aria-label="Auto call">
      <label className="flex cursor-pointer items-start justify-between gap-4">
        <span>
          <span className="flex items-center gap-2 text-sm font-semibold">
            <Repeat className="size-4 text-brand" aria-hidden="true" />
            Auto-call next person
          </span>
          <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
            When a voice partner leaves, Voxly finds you someone new straight away.
          </span>
        </span>
        <input
          type="checkbox"
          role="switch"
          checked={autoNext}
          onChange={(e) => vox.setAutoNext(e.target.checked)}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className="relative mt-0.5 h-6 w-11 shrink-0 rounded-full bg-white/15 transition-colors after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:bg-primary peer-checked:after:translate-x-5 peer-focus-visible:ring-4 peer-focus-visible:ring-primary/30"
        />
      </label>
    </section>
  )
}
