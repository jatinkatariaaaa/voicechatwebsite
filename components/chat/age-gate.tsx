'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Check, ShieldCheck } from 'lucide-react'
import { TURNSTILE_SITE_KEY } from '@/lib/config'
import { Turnstile } from './turnstile'

const RULES = [
  'You are 18 years or older.',
  'No nudity, sexual talk with people who don’t want it, hate, threats or harassment.',
  'No spam, scams, selling or sharing links to strangers.',
  'Never share personal details (address, passwords, bank info).',
  'Do not record people without their consent.',
]

export function AgeGate({ onAccept, needCaptcha }: { onAccept: (captcha?: string) => void; needCaptcha: boolean }) {
  const [checked, setChecked] = useState(false)
  const [captcha, setCaptcha] = useState<string | null>(null)
  const captchaRequired = !!TURNSTILE_SITE_KEY && needCaptcha
  const ready = checked && (!captchaRequired || !!captcha)

  return (
    <div className="flex flex-1 flex-col overflow-y-auto">
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-10">
        <div className="rounded-[2rem] border border-border bg-card p-6 shadow-lift sm:p-8">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-soft">
            <ShieldCheck className="size-6" aria-hidden="true" />
          </span>
          <h1 className="mt-5 text-[1.75rem] font-extrabold leading-tight tracking-tight">Before you start</h1>
          <p className="mt-1.5 text-muted-foreground">Quick ground rules, so every chat stays fun.</p>
          <ul className="mt-6 space-y-3">
            {RULES.map((r) => (
              <li key={r} className="flex gap-3 leading-relaxed">
                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
                  <Check className="size-3" strokeWidth={3.5} aria-hidden="true" />
                </span>
                <span className="text-foreground/85">{r}</span>
              </li>
            ))}
          </ul>
          <p className="mt-6 rounded-2xl bg-muted px-4 py-3 text-sm leading-relaxed text-muted-foreground">
            Breaking the rules gets you reported and banned automatically. Voice is never recorded and random chats are
            not stored.
          </p>
          <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-2xl border border-border p-4 text-[0.95rem] font-medium transition-colors has-[:checked]:border-primary/40 has-[:checked]:bg-secondary/60">
            <input
              type="checkbox"
              className="mt-0.5 size-[1.1rem] shrink-0 accent-[var(--primary)]"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
            />
            I confirm I am 18+ and I agree to these rules.
          </label>
          {captchaRequired && (
            <div className="mt-4">
              <Turnstile onToken={setCaptcha} />
            </div>
          )}
          <button
            type="button"
            disabled={!ready}
            onClick={() => onAccept(captcha ?? undefined)}
            className="mt-6 flex h-13 w-full items-center justify-center rounded-full bg-primary px-6 text-base font-semibold text-primary-foreground shadow-[0_6px_16px_-6px_var(--primary)] transition-[opacity,background-color] hover:bg-[oklch(0.5_0.215_264)] disabled:opacity-40 disabled:shadow-none"
          >
            Continue
          </button>
          <p className="mt-4 text-center text-xs text-muted-foreground">
            Read the full{' '}
            <Link href="/safety#guidelines" className="font-semibold text-foreground underline-offset-2 hover:underline">
              community guidelines
            </Link>{' '}
            and{' '}
            <Link href="/terms" className="font-semibold text-foreground underline-offset-2 hover:underline">
              terms
            </Link>
            .
          </p>
        </div>
      </div>
    </div>
  )
}
