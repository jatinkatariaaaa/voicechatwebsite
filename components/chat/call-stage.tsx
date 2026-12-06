'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  Check,
  CircleAlert,
  Heart,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Phone,
  ShieldCheck,
  SkipForward,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import type { SearchPrefs } from '@/shared/protocol'
import { countryName } from '@/lib/countries'
import { getVox, useVox } from '@/lib/realtime/client'
import { cn } from '@/lib/utils'

const TIPS = [
  'Be kind. There is a real person on the other side.',
  'Never share personal info like your address or passwords.',
  'Not vibing? Hit Next any time.',
  'Liked the chat? Tap Add friend to talk again later.',
  'Report anyone who breaks the rules. It really helps.',
]

export const RULES = [
  'You are 18 or older.',
  'No nudity, unwanted sexual talk, hate, threats or harassment.',
  'No spam, scams, selling or links to strangers.',
  'Never share personal details like your address or bank info.',
  'Do not record people without their consent.',
]

/** Short labels for the filters that are on, e.g. "#music", "Women only". */
function filterChips(prefs: SearchPrefs): string[] {
  return [
    ...prefs.interests.map((i) => `#${i}`),
    prefs.wantGender === 'f' ? 'Women only' : prefs.wantGender === 'm' ? 'Men only' : '',
    prefs.countries.length ? prefs.countries.map(countryName).join(', ') : '',
    prefs.excludeCountries.length ? `Skipping ${prefs.excludeCountries.length} ${prefs.excludeCountries.length === 1 ? 'country' : 'countries'}` : '',
  ].filter(Boolean)
}

/** Soft glow and dots behind the stage. Decoration only. */
function StageBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div className="absolute left-1/2 top-[44%] size-[44rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(68_102_242/0.24),transparent)]" />
      <div className="dot-grid absolute inset-0 opacity-50 [mask-image:radial-gradient(closest-side,black,transparent)]" />
    </div>
  )
}

/** Idle: one big button that starts a call. */
export function IdleStage({
  onStart,
  starting,
  blocked,
  notice,
  onOpenMenu,
}: {
  onStart: () => void
  starting: boolean
  blocked: boolean
  notice?: string | null
  onOpenMenu: () => void
}) {
  const vox = getVox()
  const prefs = useVox((s) => s.prefs)
  const micError = useVox((s) => s.voice.micError)
  const isVoice = prefs.mode === 'voice'
  const Icon = isVoice ? Phone : MessageSquare
  const chips = filterChips(prefs)

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto">
      <StageBackdrop />
      <div className="relative m-auto flex w-full max-w-md flex-col items-center px-4 py-8 text-center sm:py-10">
        <h1 className="text-[2rem] font-extrabold leading-tight tracking-[-0.03em] sm:text-[2.6rem]">
          {isVoice ? 'Talk to someone new' : 'Chat with someone new'}
        </h1>
        <p className="mt-2 text-[0.98rem] text-muted-foreground">
          {isVoice ? 'One tap. A random person. A real voice.' : 'One tap. A random person. Just type.'}
        </p>

        <div className="relative mt-7 grid size-[15rem] place-items-center sm:mt-9 sm:size-[17.5rem]">
          <span aria-hidden="true" className="vox-ring absolute inset-[17%] rounded-full border-2 border-sun/60" />
          <span aria-hidden="true" className="vox-ring absolute inset-[17%] rounded-full border-2 border-sun/50 [animation-delay:0.85s]" />
          <span aria-hidden="true" className="vox-ring absolute inset-[17%] rounded-full border-2 border-sun/40 [animation-delay:1.7s]" />
          <span
            aria-hidden="true"
            className="vox-breathe absolute inset-[8%] rounded-full bg-[radial-gradient(closest-side,rgb(255_150_70/0.42),transparent)] blur-xl"
          />
          {/* The button itself stays still (easy to hit); only the glow and rings move. */}
          <button
            type="button"
            onClick={onStart}
            disabled={starting || blocked}
            className="btn-sun relative flex size-[66%] flex-col items-center justify-center gap-2 rounded-full ring-[10px] ring-sun/10 transition-[transform,filter] focus-visible:outline-offset-8 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {starting ? (
              <Loader2 className="size-11 animate-spin" aria-hidden="true" />
            ) : (
              <Icon className="size-11 sm:size-12" strokeWidth={2.25} aria-hidden="true" />
            )}
            <span className="font-heading text-[1.15rem] font-extrabold leading-none tracking-tight sm:text-xl">
              {starting ? 'Starting…' : isVoice ? 'Start talking' : 'Start chatting'}
            </span>
          </button>
        </div>

        <div
          role="group"
          aria-label="Chat mode"
          className="mt-5 grid grid-cols-2 gap-1 rounded-full bg-white/[0.04] p-1 ring-1 ring-border backdrop-blur"
        >
          {(['voice', 'text'] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={prefs.mode === m}
              onClick={() => vox.setPrefs({ mode: m })}
              className={cn(
                'inline-flex h-10 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors',
                prefs.mode === m
                  ? 'bg-primary text-primary-foreground shadow-[0_6px_18px_-8px_var(--primary)]'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {m === 'voice' ? <Mic className="size-4" aria-hidden="true" /> : <MessageSquare className="size-4" aria-hidden="true" />}
              {m === 'voice' ? 'Voice' : 'Text'}
            </button>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
          {chips.map((c) => (
            <span
              key={c}
              className="rounded-full border border-border bg-white/[0.03] px-2.5 py-1 text-xs font-medium text-muted-foreground"
            >
              {c}
            </span>
          ))}
          <button
            type="button"
            onClick={onOpenMenu}
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold text-brand transition-colors hover:bg-white/[0.05] lg:hidden"
          >
            <SlidersHorizontal className="size-3.5" aria-hidden="true" />
            {chips.length ? 'Edit' : 'Interests & filters'}
          </button>
        </div>

        {(notice || (micError && isVoice)) && (
          <p
            className="mt-5 flex w-full items-start gap-2.5 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-left text-sm font-medium text-destructive"
            role="alert"
          >
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {notice ?? micError}
          </p>
        )}

        <p className="mt-6 max-w-sm text-xs leading-relaxed text-muted-foreground">
          By tapping, you confirm you are 18+ and agree to our{' '}
          <Link href="/safety#guidelines" className="font-semibold text-foreground/90 underline-offset-2 hover:underline">
            community guidelines
          </Link>{' '}
          and{' '}
          <Link href="/terms" className="font-semibold text-foreground/90 underline-offset-2 hover:underline">
            terms
          </Link>
          .{isVoice && ' Your browser will ask for the microphone.'}
        </p>
      </div>
    </div>
  )
}

/** Searching: a radar while the server looks for a partner. */
export function SearchingStage() {
  const prefs = useVox((s) => s.prefs)
  const since = useVox((s) => s.searchSince)
  const online = useVox((s) => s.online)
  const conn = useVox((s) => s.conn)
  const [now, setNow] = useState(() => Date.now())
  const seconds = Math.max(0, Math.floor((now - since) / 1000))
  const chips = filterChips(prefs)

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto">
      <StageBackdrop />
      <div className="relative m-auto flex w-full max-w-md flex-col items-center px-4 py-8 text-center sm:py-10">
        <div className="relative grid size-[15rem] place-items-center sm:size-[17.5rem]" aria-hidden="true">
          <span className="absolute inset-0 rounded-full border border-brand/10 bg-primary/[0.03]" />
          <span className="absolute inset-[15%] rounded-full border border-brand/15" />
          <span className="absolute inset-[30%] rounded-full border border-brand/20" />
          <span className="vox-sweep absolute inset-0 rounded-full" />
          <span className="absolute left-[20%] top-[28%] size-2.5 animate-pulse rounded-full bg-sun shadow-[0_0_14px_var(--sun)]" />
          <span className="absolute right-[18%] top-[56%] size-2 animate-pulse rounded-full bg-success shadow-[0_0_12px_var(--success)] [animation-delay:700ms]" />
          <span className="absolute bottom-[20%] left-[38%] size-2 animate-pulse rounded-full bg-brand shadow-[0_0_12px_var(--brand)] [animation-delay:1400ms]" />
          <span className="relative flex size-[38%] flex-col items-center justify-center rounded-full bg-primary text-primary-foreground shadow-glow ring-8 ring-primary/15">
            <span className="font-heading text-3xl font-extrabold leading-none tabular-nums">{seconds}</span>
            <span className="mt-1 text-[0.62rem] font-semibold uppercase tracking-[0.18em] opacity-75">sec</span>
          </span>
        </div>

        <h1 className="mt-7 text-2xl font-extrabold tracking-tight sm:text-[1.75rem]" role="status" aria-live="polite">
          Finding you a {prefs.mode} partner…
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {conn === 'open'
            ? online > 1
              ? `${online} people online right now`
              : 'Looking around the world'
            : 'Connecting to Voxly…'}
        </p>

        {chips.length > 0 && (
          <div className="mt-4 flex flex-wrap justify-center gap-1.5">
            {chips.map((c) => (
              <span key={c} className="rounded-full border border-border bg-white/[0.03] px-2.5 py-1 text-xs font-medium text-muted-foreground">
                {c}
              </span>
            ))}
          </div>
        )}
        {seconds > 20 && (prefs.countries.length > 0 || prefs.wantGender !== 'any') && (
          <p className="mt-3 text-sm text-muted-foreground">Filters make matching slower. Remove some to meet people faster.</p>
        )}

        <p className="mt-6 min-h-12 max-w-xs rounded-2xl border border-border bg-white/[0.03] px-4 py-3 text-sm leading-relaxed text-secondary-foreground">
          {TIPS[Math.floor(seconds / 5) % TIPS.length]}
        </p>

        <button
          type="button"
          onClick={() => getVox().cancelSearch()}
          className="mt-6 inline-flex h-11 items-center gap-2 rounded-full border border-border bg-white/[0.04] px-6 text-sm font-semibold transition-colors hover:border-foreground/25 hover:bg-white/[0.08]"
        >
          <X className="size-4" aria-hidden="true" />
          Cancel
        </button>
      </div>
    </div>
  )
}

/** Right column on wide screens while not in a call: the house rules. */
export function GuidelinesAside() {
  return (
    <aside
      aria-label="Community guidelines"
      className="hidden w-[21rem] shrink-0 flex-col gap-4 overflow-y-auto border-l border-border/70 bg-surface/50 p-5 xl:flex"
    >
      <div className="rounded-3xl border border-border bg-card/70 p-5">
        <p className="flex items-center gap-2 font-heading text-base font-bold">
          <ShieldCheck className="size-[1.1rem] text-success" aria-hidden="true" />
          Community guidelines
        </p>
        <ul className="mt-4 space-y-3 text-sm">
          {RULES.map((r) => (
            <li key={r} className="flex gap-2.5 leading-relaxed">
              <span className="mt-0.5 flex size-[1.15rem] shrink-0 items-center justify-center rounded-full bg-success/15 text-success">
                <Check className="size-3" strokeWidth={3.5} aria-hidden="true" />
              </span>
              <span className="text-foreground/85">{r}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 rounded-2xl bg-destructive/10 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-destructive">
          Breaking the rules gets you reported and banned automatically.
        </p>
      </div>

      <div className="panel-glow rounded-3xl p-5">
        <p className="font-heading text-base font-bold text-white">Good to know</p>
        <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-navy-foreground/85">
          <li className="flex gap-2.5">
            <MicOff className="mt-0.5 size-4 shrink-0 text-sun" aria-hidden="true" />
            Voice is never recorded and random chats are not stored.
          </li>
          <li className="flex gap-2.5">
            <Heart className="mt-0.5 size-4 shrink-0 text-sun" aria-hidden="true" />
            Liked someone? Tap Add friend and you can call them again.
          </li>
          <li className="flex gap-2.5">
            <SkipForward className="mt-0.5 size-4 shrink-0 text-sun" aria-hidden="true" />
            Not vibing? Next takes you to someone new instantly.
          </li>
        </ul>
        <Link
          href="/safety"
          className="mt-4 inline-flex text-sm font-semibold text-white underline-offset-4 hover:underline"
        >
          Visit the safety center →
        </Link>
      </div>
    </aside>
  )
}
