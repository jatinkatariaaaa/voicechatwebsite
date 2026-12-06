'use client'

import { useEffect, useId, useState, type FormEvent } from 'react'
import { ChevronDown, CircleCheck, LoaderCircle, Send } from 'lucide-react'
import { SERVER_URL } from '@/lib/config'
import { KEYS, storage } from '@/lib/realtime/storage'
import { cn } from '@/lib/utils'
import { CONTACT_LIMITS, CONTACT_TOPICS, checkContact, type ContactField, type ContactTopic } from '@/shared/contact'
import { buttonClass } from './ui'

type Status = 'idle' | 'sending' | 'sent'

const ID_TOPICS: ContactTopic[] = ['ban', 'bug', 'safety']

function savedVoxlyId(): string {
  const token = storage.get(KEYS.token) ?? ''
  const id = token.split('.')[0] ?? ''
  return /^[A-Za-z0-9_-]{16,64}$/.test(id) ? id : ''
}

const fieldClass =
  'w-full rounded-xl border border-input bg-background px-4 text-[0.98rem] text-foreground shadow-[inset_0_1px_2px_rgb(14_23_48/0.04)] transition-colors placeholder:text-muted-foreground/70 hover:border-foreground/25 focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/25 aria-invalid:border-destructive aria-invalid:ring-destructive/15'

export function ContactForm() {
  const uid = useId()
  const [values, setValues] = useState({ name: '', email: '', topic: '' as ContactTopic | '', message: '' })
  const [honeypot, setHoneypot] = useState('')
  const [voxlyId, setVoxlyId] = useState('')
  const [attachId, setAttachId] = useState(false)
  const [errors, setErrors] = useState<Partial<Record<ContactField, string>>>({})
  const [formError, setFormError] = useState('')
  const [status, setStatus] = useState<Status>('idle')

  useEffect(() => {
    setVoxlyId(savedVoxlyId())
    // /contact?topic=ban pre-selects a topic (used by the ban screen and other pages).
    const topic = new URLSearchParams(window.location.search).get('topic')
    if (topic && CONTACT_TOPICS.some((t) => t.id === topic)) {
      setValues((v) => ({ ...v, topic: topic as ContactTopic }))
      setAttachId(ID_TOPICS.includes(topic as ContactTopic))
    }
  }, [])

  const set = (key: keyof typeof values, value: string) => {
    setValues((v) => ({ ...v, [key]: value }))
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }))
    if (key === 'topic') setAttachId(ID_TOPICS.includes(value as ContactTopic))
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setFormError('')
    const payload = { ...values, voxlyId: attachId ? voxlyId : '' }
    const checked = checkContact(payload)
    if (!checked.ok) {
      setErrors({ [checked.field]: checked.error })
      document.getElementById(`${uid}-${checked.field}`)?.focus()
      return
    }
    if (!SERVER_URL) {
      setFormError('The contact form is not connected yet. Please try again later.')
      return
    }
    setStatus('sending')
    try {
      const res = await fetch(`${SERVER_URL}/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...checked.value, website: honeypot }),
      })
      if (res.ok) {
        setStatus('sent')
        return
      }
      const body = (await res.json().catch(() => ({}))) as { field?: ContactField; message?: string }
      setStatus('idle')
      if (res.status === 400 && body.field && body.message) {
        setErrors({ [body.field]: body.message })
      } else if (res.status === 429) {
        setFormError('You’ve sent a few messages already. Please wait an hour and try again.')
      } else if (res.status === 404) {
        setFormError('Our inbox is being set up right now. Please try again a little later.')
      } else {
        setFormError('Something went wrong on our side. Please try again in a few minutes.')
      }
    } catch {
      setStatus('idle')
      setFormError('We couldn’t reach Voxly. Check your internet connection and try again.')
    }
  }

  if (status === 'sent') {
    return (
      <div className="flex flex-col items-center px-2 py-10 text-center" role="status">
        <span className="flex size-16 items-center justify-center rounded-full bg-success/12 text-success">
          <CircleCheck className="size-8" aria-hidden="true" />
        </span>
        <h2 className="mt-5 text-2xl font-bold">Message sent</h2>
        <p className="mt-2 max-w-sm leading-relaxed text-muted-foreground">
          Thanks{values.name.trim() ? `, ${values.name.trim().split(' ')[0]}` : ''}! We’ll reply to{' '}
          <span className="font-semibold text-foreground">{values.email.trim()}</span>.
        </p>
        <button
          type="button"
          className={buttonClass('secondary', 'md', 'mt-7')}
          onClick={() => {
            setValues((v) => ({ ...v, message: '' }))
            setStatus('idle')
          }}
        >
          Send another message
        </button>
      </div>
    )
  }

  const err = (f: ContactField) =>
    errors[f] ? (
      <p id={`${uid}-${f}-error`} className="mt-1.5 text-sm font-medium text-destructive">
        {errors[f]}
      </p>
    ) : null
  const aria = (f: ContactField) => ({
    id: `${uid}-${f}`,
    'aria-invalid': errors[f] ? true : undefined,
    'aria-describedby': errors[f] ? `${uid}-${f}-error` : undefined,
  })

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor={`${uid}-name`} className="mb-1.5 block text-sm font-semibold">
            Your name <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <input
            {...aria('name')}
            type="text"
            autoComplete="name"
            maxLength={CONTACT_LIMITS.nameMax}
            value={values.name}
            onChange={(e) => set('name', e.target.value)}
            className={cn(fieldClass, 'h-12')}
          />
          {err('name')}
        </div>
        <div>
          <label htmlFor={`${uid}-email`} className="mb-1.5 block text-sm font-semibold">
            Email
          </label>
          <input
            {...aria('email')}
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            maxLength={CONTACT_LIMITS.emailMax}
            value={values.email}
            onChange={(e) => set('email', e.target.value)}
            className={cn(fieldClass, 'h-12')}
            placeholder="so we can reply"
          />
          {err('email')}
        </div>
      </div>

      <div>
        <label htmlFor={`${uid}-topic`} className="mb-1.5 block text-sm font-semibold">
          What is it about?
        </label>
        <div className="relative">
          <select
            {...aria('topic')}
            required
            value={values.topic}
            onChange={(e) => set('topic', e.target.value)}
            className={cn(fieldClass, 'h-12 appearance-none pr-11', !values.topic && 'text-muted-foreground')}
          >
            <option value="" disabled>
              Pick a topic
            </option>
            {CONTACT_TOPICS.map((t) => (
              <option key={t.id} value={t.id} className="text-foreground">
                {t.label}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
        </div>
        {err('topic')}
      </div>

      <div>
        <div className="mb-1.5 flex items-baseline justify-between gap-4">
          <label htmlFor={`${uid}-message`} className="block text-sm font-semibold">
            Message
          </label>
          <span
            className={cn(
              'text-xs tabular-nums',
              values.message.length > CONTACT_LIMITS.messageMax ? 'text-destructive' : 'text-muted-foreground',
            )}
          >
            {values.message.length.toLocaleString('en-US')} / {CONTACT_LIMITS.messageMax.toLocaleString('en-US')}
          </span>
        </div>
        <textarea
          {...aria('message')}
          required
          rows={6}
          value={values.message}
          onChange={(e) => set('message', e.target.value)}
          className={cn(fieldClass, 'min-h-36 resize-y py-3 leading-relaxed')}
          placeholder={
            values.topic === 'bug'
              ? 'What were you trying to do, what happened, and which phone or browser are you using?'
              : values.topic === 'ban'
                ? 'Tell us what happened before the ban. We read every appeal.'
                : 'Write as much or as little as you like.'
          }
        />
        {err('message')}
      </div>

      {voxlyId && (
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-muted/50 p-3.5 text-sm">
          <input
            type="checkbox"
            checked={attachId}
            onChange={(e) => setAttachId(e.target.checked)}
            className="mt-0.5 size-4 accent-[var(--primary)]"
          />
          <span>
            <span className="font-semibold">Attach my anonymous Voxly ID</span>
            <span className="block text-muted-foreground">
              Helps us find your account for ban appeals, bugs and safety reports. It doesn’t reveal who you are.
            </span>
          </span>
        </label>
      )}

      {/* Honeypot: hidden from people, tempting for bots. */}
      <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden="true">
        <label>
          Website
          <input type="text" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
        </label>
      </div>

      <div aria-live="polite">
        {formError && (
          <p className="rounded-xl border border-destructive/25 bg-destructive/[0.06] px-4 py-3 text-sm font-medium text-destructive">
            {formError}
          </p>
        )}
      </div>

      <div className="flex flex-col-reverse gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">We only use your email to reply to this message.</p>
        <button type="submit" disabled={status === 'sending'} className={buttonClass('primary', 'lg', 'disabled:opacity-70')}>
          {status === 'sending' ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />}
          {status === 'sending' ? 'Sending…' : 'Send message'}
        </button>
      </div>
    </form>
  )
}
