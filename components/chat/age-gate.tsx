'use client'

import { useState } from 'react'
import { ShieldCheck } from 'lucide-react'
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
    <div className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center gap-6 px-4 py-10">
      <div className="flex items-center gap-3">
        <ShieldCheck className="size-6 text-primary" aria-hidden="true" />
        <h1 className="font-heading text-2xl font-black uppercase tracking-tight">Before you start</h1>
      </div>
      <ul className="flex flex-col gap-2 border border-border bg-card p-4 text-sm leading-relaxed">
        {RULES.map((r) => (
          <li key={r} className="flex gap-2">
            <span className="text-primary" aria-hidden="true">
              •
            </span>
            {r}
          </li>
        ))}
      </ul>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Breaking the rules gets you reported and banned automatically. Voice is never recorded and random chats are not
        stored.
      </p>
      <label className="flex cursor-pointer items-start gap-3 text-sm">
        <input
          type="checkbox"
          className="mt-0.5 size-4 accent-[var(--primary)]"
          checked={checked}
          onChange={(e) => setChecked(e.target.checked)}
        />
        I confirm I am 18+ and I agree to these rules.
      </label>
      {captchaRequired && <Turnstile onToken={setCaptcha} />}
      <button
        type="button"
        disabled={!ready}
        onClick={() => onAccept(captcha ?? undefined)}
        className="h-12 bg-primary px-6 font-mono text-sm font-semibold uppercase tracking-widest text-primary-foreground transition-opacity disabled:opacity-40"
      >
        Continue
      </button>
    </div>
  )
}
