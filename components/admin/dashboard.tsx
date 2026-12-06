'use client'

import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import Link from 'next/link'
import {
  Ban,
  Check,
  Copy,
  Flag,
  Inbox,
  KeyRound,
  LoaderCircle,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Undo2,
} from 'lucide-react'
import { Logo } from '@/components/brand/logo'
import { REPORT_REASONS } from '@/components/chat/report-dialog'
import { timeAgo } from '@/components/chat/ui'
import { buttonClass } from '@/components/site/ui'
import { SERVER_URL } from '@/lib/config'
import { cn } from '@/lib/utils'
import { CONTACT_TOPICS } from '@/shared/contact'

/* ---------------- server API ---------------- */

interface Stats {
  online: number
  searching: number
  inVoice: number
  inText: number
  matches: number
  uptimeSec: number
  rssMb: number
  turn: boolean
  images: { files: number; bytes: number }
  db: {
    users: number
    friendships: number
    messages: number
    reports: number
    banned: number
    contacts: number
    contactsOpen: number
  }
}

interface Report {
  id: number
  reporter_id: string
  reported_id: string
  room_id: string
  reason: string
  details: string
  created_at: number
}

interface Message {
  id: number
  name: string
  email: string
  topic: string
  message: string
  voxly_id: string
  created_at: number
  handled_at: number | null
}

class AuthError extends Error {}

async function api<T>(token: string, path: string, body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(SERVER_URL + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers:
        body === undefined
          ? { Authorization: `Bearer ${token}` }
          : { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store',
    })
  } catch {
    throw new Error('Can’t reach the voice server. Check that it is running.')
  }
  if (res.status === 401) throw new AuthError('That token is not right.')
  if (!res.ok) throw new Error(`The server answered with an error (${res.status}).`)
  return (await res.json()) as T
}

const TOKEN_KEY = 'voxly.adminToken'

function readToken(): string {
  try {
    return sessionStorage.getItem(TOKEN_KEY) ?? ''
  } catch {
    return ''
  }
}

function saveToken(token: string) {
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token)
    else sessionStorage.removeItem(TOKEN_KEY)
  } catch {
    // Private mode: the token just won't survive a reload.
  }
}

/* ---------------- helpers ---------------- */

const TOPIC_LABEL = new Map<string, string>(CONTACT_TOPICS.map((t) => [t.id, t.label]))
const REASON_LABEL = new Map<string, string>(REPORT_REASONS.map((r) => [r.value, r.label]))

const BAN_OPTIONS = [
  { hours: 1, label: '1 hour' },
  { hours: 24, label: '1 day' },
  { hours: 24 * 7, label: '7 days' },
  { hours: 24 * 30, label: '30 days' },
  { hours: 24 * 365, label: '1 year' },
]

function banLength(hours: number): string {
  return BAN_OPTIONS.find((o) => o.hours === hours)?.label ?? `${hours} hours`
}

function plural(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`
}

function fullDate(ts: number): string {
  return new Date(ts).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
}

function uptime(sec: number): string {
  const d = Math.floor(sec / 86400)
  const h = Math.floor((sec % 86400) / 3600)
  const m = Math.floor((sec % 3600) / 60)
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`
}

const smallBtn =
  'inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-sm font-semibold transition-colors hover:bg-secondary disabled:opacity-50 [&_svg]:size-4'

const fieldClass =
  'h-12 w-full rounded-xl border border-input bg-background px-4 text-[0.98rem] transition-shadow placeholder:text-muted-foreground/70 focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/25'

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(t)
  }, [copied])
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(text).then(
          () => setCopied(true),
          () => undefined,
        )
      }}
      className="inline-flex h-7 items-center gap-1 rounded-full px-2 text-xs font-semibold text-brand hover:bg-secondary"
    >
      {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      {copied ? 'Copied' : 'Copy'}
    </button>
  )
}

function Shell({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/" aria-label="Voxly home">
              <Logo />
            </Link>
            <span className="rounded-full bg-sun/15 px-2.5 py-1 text-[0.68rem] font-semibold uppercase tracking-wider text-sun ring-1 ring-sun/25">
              Owner
            </span>
          </div>
          {actions}
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">{children}</main>
    </div>
  )
}

/* ---------------- page ---------------- */

export function AdminDashboard() {
  // null until we've looked in sessionStorage (client only), '' when signed out.
  const [token, setToken] = useState<string | null>(null)
  useEffect(() => setToken(readToken()), [])

  const signIn = useCallback((t: string) => {
    saveToken(t)
    setToken(t)
  }, [])
  const signOut = useCallback(() => {
    saveToken('')
    setToken('')
  }, [])

  if (token === null) {
    return (
      <Shell>
        <LoaderCircle className="mx-auto mt-32 size-6 animate-spin text-brand" aria-label="Loading" />
      </Shell>
    )
  }
  return token ? <Dashboard token={token} onSignOut={signOut} /> : <Login onToken={signIn} />
}

function Login({ onToken }: { onToken: (token: string) => void }) {
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const t = value.trim()
    if (!t || busy) return
    setBusy(true)
    setError('')
    try {
      await api(t, '/admin/stats')
      onToken(t)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
      setBusy(false)
    }
  }

  return (
    <Shell>
      <div className="mx-auto mt-12 max-w-md rounded-[2rem] border border-border bg-card p-7 shadow-soft sm:mt-20 sm:p-9">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-secondary text-brand" aria-hidden="true">
          <KeyRound className="size-6" />
        </span>
        <h1 className="mt-5 font-heading text-3xl font-bold tracking-tight">Owner dashboard</h1>
        <p className="mt-2 leading-relaxed text-muted-foreground">
          Contact messages, reports and bans, for the person who runs this Voxly server.
        </p>
        {!SERVER_URL ? (
          <p className="mt-6 rounded-2xl bg-destructive/10 p-4 text-sm leading-relaxed text-destructive">
            The voice server address (NEXT_PUBLIC_VOICE_SERVER_URL) is not set for this website, so the dashboard has
            nothing to connect to.
          </p>
        ) : (
          <form onSubmit={submit} className="mt-7">
            <label htmlFor="admin-token" className="text-sm font-semibold">
              Admin token
            </label>
            <input
              id="admin-token"
              type="password"
              autoComplete="current-password"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className={cn(fieldClass, 'mt-2')}
              aria-invalid={error ? true : undefined}
              aria-describedby="admin-token-help"
            />
            <p id="admin-token-help" className="mt-2 text-[0.82rem] leading-relaxed text-muted-foreground">
              On your server run <code className="rounded bg-secondary px-1 py-0.5">sudo cat /root/voxly-info.txt</code> and
              copy the value after “Admin token”.
            </p>
            {error && (
              <p role="alert" className="mt-4 text-sm font-medium text-destructive">
                {error}
              </p>
            )}
            <button type="submit" disabled={busy || !value.trim()} className={buttonClass('primary', 'lg', 'mt-6 w-full')}>
              {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
              Open dashboard
            </button>
          </form>
        )}
      </div>
    </Shell>
  )
}

type Tab = 'messages' | 'reports' | 'bans'
type MessageFilter = 'open' | 'handled' | 'all'

function Dashboard({ token, onSignOut }: { token: string; onSignOut: () => void }) {
  const [stats, setStats] = useState<Stats | null>(null)
  const [reports, setReports] = useState<Report[]>([])
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [updatedAt, setUpdatedAt] = useState<number | null>(null)
  const [notice, setNotice] = useState('')
  const [tab, setTab] = useState<Tab>('messages')
  const [filter, setFilter] = useState<MessageFilter>('open')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [s, r, m] = await Promise.all([
        api<Stats>(token, '/admin/stats'),
        api<{ reports: Report[] }>(token, '/admin/reports?limit=200'),
        api<{ messages: Message[] }>(token, '/admin/contact?limit=500'),
      ])
      setStats(s)
      setReports(r.reports)
      setMessages(m.messages)
      setError('')
      setUpdatedAt(Date.now())
    } catch (err) {
      if (err instanceof AuthError) return onSignOut()
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }, [token, onSignOut])

  useEffect(() => {
    void load()
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void load()
    }, 30_000)
    return () => clearInterval(timer)
  }, [load])

  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => setNotice(''), 4000)
    return () => clearTimeout(t)
  }, [notice])

  async function act(run: () => Promise<unknown>, done: string) {
    try {
      await run()
      setNotice(done)
      await load()
    } catch (err) {
      if (err instanceof AuthError) return onSignOut()
      setNotice(err instanceof Error ? err.message : 'Something went wrong.')
    }
  }

  const setHandled = (m: Message, handled: boolean) =>
    act(() => api(token, '/admin/contact/handled', { id: m.id, handled }), handled ? 'Marked as handled.' : 'Moved back to open.')

  const deleteMessage = (m: Message) => {
    if (!window.confirm('Delete this message for good?')) return
    void act(() => api(token, '/admin/contact/delete', { id: m.id }), 'Message deleted.')
  }

  const ban = (userId: string, hours: number, reason?: string) => {
    if (!window.confirm(`Ban this person for ${banLength(hours)}?`)) return Promise.resolve()
    return act(() => api(token, '/admin/ban', { userId, hours, reason }), `Banned for ${banLength(hours)}.`)
  }

  const unban = (userId: string) => act(() => api(token, '/admin/unban', { userId }), 'Ban lifted.')

  const open = messages.filter((m) => m.handled_at === null)
  const shown = filter === 'open' ? open : filter === 'handled' ? messages.filter((m) => m.handled_at !== null) : messages

  const reportCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const r of reports) counts.set(r.reported_id, (counts.get(r.reported_id) ?? 0) + 1)
    return counts
  }, [reports])

  return (
    <Shell
      actions={
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => void load()} className={smallBtn} disabled={loading}>
            <RefreshCw className={cn(loading && 'animate-spin')} aria-hidden="true" />
            <span className="hidden sm:inline">Refresh</span>
            <span className="sr-only sm:hidden">Refresh</span>
          </button>
          <button type="button" onClick={onSignOut} className={smallBtn}>
            <LogOut aria-hidden="true" />
            <span className="hidden sm:inline">Sign out</span>
            <span className="sr-only sm:hidden">Sign out</span>
          </button>
        </div>
      }
    >
      <div className="flex flex-wrap items-end justify-between gap-3 pt-10">
        <div>
          <h1 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">Owner dashboard</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {updatedAt ? `Updated ${new Date(updatedAt).toLocaleTimeString('en-IN', { timeStyle: 'short' })} · refreshes every 30 seconds` : 'Loading…'}
          </p>
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-6 rounded-2xl bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive">
          {error}
        </p>
      )}

      {stats && <StatsGrid stats={stats} />}

      <div className="mt-10 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex gap-1 rounded-full bg-secondary/80 p-1 text-sm" role="tablist" aria-label="Sections">
          {(
            [
              ['messages', `Messages${open.length ? ` (${open.length})` : ''}`],
              ['reports', `Reports${reports.length ? ` (${reports.length})` : ''}`],
              ['bans', 'Ban or unban'],
            ] as [Tab, string][]
          ).map(([t, label]) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={cn(
                'h-9 rounded-full px-4 font-semibold transition-colors',
                tab === t ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {label}
            </button>
          ))}
        </div>
        {tab === 'messages' && (
          <div className="flex gap-1.5 text-sm" aria-label="Show messages">
            {(['open', 'handled', 'all'] as MessageFilter[]).map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
                className={cn(
                  'h-8 rounded-full border px-3.5 font-medium capitalize transition-colors',
                  filter === f ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-muted-foreground hover:text-foreground',
                )}
              >
                {f}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-5">
        {tab === 'messages' &&
          (shown.length ? (
            <div className="grid gap-4 lg:grid-cols-2">
              {shown.map((m) => (
                <MessageCard
                  key={m.id}
                  m={m}
                  onHandled={(h) => void setHandled(m, h)}
                  onDelete={() => deleteMessage(m)}
                  onUnban={() => void unban(m.voxly_id)}
                />
              ))}
            </div>
          ) : (
            <Empty icon={Inbox}>
              {loading
                ? 'Loading messages…'
                : filter === 'open'
                  ? 'No open messages. Everything sent through the contact form shows up here.'
                  : 'Nothing here yet.'}
            </Empty>
          ))}

        {tab === 'reports' &&
          (reports.length ? (
            <ul className="grid gap-4 lg:grid-cols-2">
              {reports.map((r) => (
                <ReportCard
                  key={r.id}
                  r={r}
                  count={reportCounts.get(r.reported_id) ?? 1}
                  onBan={(hours) => void ban(r.reported_id, hours)}
                  onUnban={() => void unban(r.reported_id)}
                />
              ))}
            </ul>
          ) : (
            <Empty icon={ShieldCheck}>
              {loading ? 'Loading reports…' : 'No reports in the last 30 days. Reports are deleted after 30 days.'}
            </Empty>
          ))}

        {tab === 'bans' && <BanForm onBan={ban} onUnban={unban} />}
      </div>

      {notice && (
        <div className="vox-pop fixed inset-x-0 bottom-6 z-40 mx-auto w-fit max-w-[calc(100%-2rem)] rounded-full bg-popover px-5 py-3 text-sm font-semibold text-foreground shadow-lift ring-1 ring-border" role="status">
          {notice}
        </div>
      )}
    </Shell>
  )
}

function StatsGrid({ stats }: { stats: Stats }) {
  const cards: { label: string; value: number; hint: string; tone?: 'blue' | 'sun' }[] = [
    { label: 'Online now', value: stats.online, hint: `${stats.searching} looking for a match`, tone: 'blue' },
    { label: 'In voice chats', value: stats.inVoice, hint: `${stats.inText} in text chats` },
    { label: 'Matches', value: stats.matches, hint: 'since the server last started' },
    { label: 'Open messages', value: stats.db.contactsOpen, hint: `${plural(stats.db.contacts, 'message')} kept`, tone: stats.db.contactsOpen ? 'sun' : undefined },
    { label: 'Reports', value: stats.db.reports, hint: `${stats.db.banned} banned right now` },
    { label: 'People', value: stats.db.users, hint: plural(stats.db.friendships, 'friendship') },
  ]
  return (
    <>
      <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-6">
        {cards.map((c) => (
          <div
            key={c.label}
            className={cn(
              'rounded-3xl border p-4 sm:p-5',
              c.tone === 'blue'
                ? 'border-transparent bg-primary text-primary-foreground shadow-[0_14px_30px_-16px_var(--primary)]'
                : c.tone === 'sun'
                  ? 'border-transparent bg-sun text-navy'
                  : 'border-border bg-card',
            )}
          >
            <p className={cn('text-sm font-semibold', c.tone ? 'opacity-85' : 'text-muted-foreground')}>{c.label}</p>
            <p className="mt-2 font-heading text-4xl font-bold tabular-nums tracking-tight">{c.value.toLocaleString('en-IN')}</p>
            <p className={cn('mt-1 text-xs', c.tone ? 'opacity-80' : 'text-muted-foreground')}>{c.hint}</p>
          </div>
        ))}
      </div>
      <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[0.82rem] text-muted-foreground">
        <span>Server up {uptime(stats.uptimeSec)}</span>
        <span>{stats.rssMb} MB memory</span>
        <span>{plural(stats.images.files, 'photo')} stored</span>
        <span>Relay (TURN) {stats.turn ? 'on' : 'off'}</span>
      </p>
    </>
  )
}

function MessageCard({
  m,
  onHandled,
  onDelete,
  onUnban,
}: {
  m: Message
  onHandled: (handled: boolean) => void
  onDelete: () => void
  onUnban: () => void
}) {
  const handled = m.handled_at !== null
  const mailto = `mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent('Re: your message to Voxly')}`
  return (
    <article className={cn('flex flex-col rounded-3xl border bg-card p-5 sm:p-6', handled ? 'border-border' : 'border-primary/25 shadow-soft')}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-secondary-foreground">
          {TOPIC_LABEL.get(m.topic) ?? m.topic}
        </span>
        {handled ? (
          <span className="rounded-full bg-success/12 px-2.5 py-0.5 text-xs font-semibold text-success">Handled</span>
        ) : (
          <span className="rounded-full bg-sun/15 px-2.5 py-0.5 text-xs font-semibold text-sun">New</span>
        )}
        <time className="ml-auto text-xs text-muted-foreground" dateTime={new Date(m.created_at).toISOString()} title={fullDate(m.created_at)}>
          {timeAgo(m.created_at)}
        </time>
      </div>
      <p className="mt-4 font-semibold">
        {m.name || <span className="text-muted-foreground">No name given</span>}
        <a href={mailto} className="ml-2 break-all font-normal text-brand hover:underline">
          {m.email}
        </a>
      </p>
      <p className="mt-2 whitespace-pre-wrap break-words leading-relaxed text-foreground/90">{m.message}</p>
      {m.voxly_id && (
        <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-background px-3 py-2 text-xs">
          <span className="font-semibold">Voxly ID</span>
          <code className="break-all text-muted-foreground">{m.voxly_id}</code>
          <CopyButton text={m.voxly_id} />
        </div>
      )}
      <div className="mt-5 flex flex-wrap gap-2 pt-1">
        <a href={mailto} className={cn(smallBtn, 'border-primary bg-primary text-primary-foreground hover:bg-primary/90')}>
          <Mail aria-hidden="true" /> Reply
        </a>
        <button type="button" onClick={() => onHandled(!handled)} className={smallBtn}>
          {handled ? <Undo2 aria-hidden="true" /> : <Check aria-hidden="true" />}
          {handled ? 'Reopen' : 'Mark handled'}
        </button>
        {m.voxly_id && m.topic === 'ban' && (
          <button type="button" onClick={onUnban} className={smallBtn}>
            <ShieldCheck aria-hidden="true" /> Lift ban
          </button>
        )}
        <button type="button" onClick={onDelete} className={cn(smallBtn, 'text-destructive')}>
          <Trash2 aria-hidden="true" /> Delete
        </button>
      </div>
    </article>
  )
}

function ReportCard({
  r,
  count,
  onBan,
  onUnban,
}: {
  r: Report
  count: number
  onBan: (hours: number) => void
  onUnban: () => void
}) {
  return (
    <li className="flex flex-col rounded-3xl border border-border bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-destructive/10 px-2.5 py-0.5 text-xs font-semibold text-destructive">
          <Flag className="size-3" aria-hidden="true" />
          {REASON_LABEL.get(r.reason) ?? r.reason}
        </span>
        {count > 1 && (
          <span className="rounded-full bg-destructive/15 px-2.5 py-0.5 text-xs font-semibold text-destructive">{count} reports</span>
        )}
        <time className="ml-auto text-xs text-muted-foreground" dateTime={new Date(r.created_at).toISOString()} title={fullDate(r.created_at)}>
          {timeAgo(r.created_at)}
        </time>
      </div>
      <dl className="mt-4 grid grid-cols-[5.5rem_1fr] gap-x-3 gap-y-2 text-sm">
        <dt className="text-muted-foreground">Reported</dt>
        <dd className="flex min-w-0 flex-wrap items-center gap-1">
          <code className="break-all text-xs">{r.reported_id}</code>
          <CopyButton text={r.reported_id} />
        </dd>
        <dt className="text-muted-foreground">By</dt>
        <dd className="min-w-0">
          <code className="break-all text-xs text-muted-foreground">{r.reporter_id}</code>
        </dd>
        {r.details && (
          <>
            <dt className="text-muted-foreground">Details</dt>
            <dd className="whitespace-pre-wrap break-words">{r.details}</dd>
          </>
        )}
      </dl>
      <div className="mt-5 flex flex-wrap gap-2">
        {BAN_OPTIONS.filter((o) => [24, 24 * 7, 24 * 30].includes(o.hours)).map((o) => (
          <button key={o.hours} type="button" onClick={() => onBan(o.hours)} className={cn(smallBtn, 'text-destructive')}>
            <Ban aria-hidden="true" /> Ban {o.label}
          </button>
        ))}
        <button type="button" onClick={onUnban} className={smallBtn}>
          <ShieldCheck aria-hidden="true" /> Lift ban
        </button>
      </div>
    </li>
  )
}

function BanForm({
  onBan,
  onUnban,
}: {
  onBan: (userId: string, hours: number, reason?: string) => Promise<void>
  onUnban: (userId: string) => Promise<void>
}) {
  const [userId, setUserId] = useState('')
  const [hours, setHours] = useState(24)
  const [reason, setReason] = useState('')
  const id = userId.trim()
  const valid = /^[A-Za-z0-9_-]{16,64}$/.test(id)

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (valid) void onBan(id, hours, reason.trim() || undefined)
      }}
      className="max-w-xl rounded-3xl border border-border bg-card p-6 sm:p-8"
    >
      <h2 className="font-heading text-2xl font-bold tracking-tight">Ban or unban someone</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        Paste the Voxly ID from a report or a message. A ban also blocks new accounts from the same network for 30
        minutes.
      </p>
      <label htmlFor="ban-id" className="mt-6 block text-sm font-semibold">
        Voxly ID
      </label>
      <input
        id="ban-id"
        value={userId}
        onChange={(e) => setUserId(e.target.value)}
        className={cn(fieldClass, 'mt-2 font-mono text-sm')}
        spellCheck={false}
        autoComplete="off"
      />
      <div className="mt-5 grid gap-5 sm:grid-cols-[10rem_1fr]">
        <div>
          <label htmlFor="ban-hours" className="block text-sm font-semibold">
            How long
          </label>
          <select id="ban-hours" value={hours} onChange={(e) => setHours(Number(e.target.value))} className={cn(fieldClass, 'mt-2')}>
            {BAN_OPTIONS.map((o) => (
              <option key={o.hours} value={o.hours}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="ban-reason" className="block text-sm font-semibold">
            Reason <span className="font-normal text-muted-foreground">(they will see it)</span>
          </label>
          <input
            id="ban-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={200}
            placeholder="Banned by a moderator"
            className={cn(fieldClass, 'mt-2')}
          />
        </div>
      </div>
      <div className="mt-7 flex flex-wrap gap-2">
        <button type="submit" disabled={!valid} className={buttonClass('primary', 'md', 'bg-destructive hover:bg-destructive/90')}>
          <Ban className="size-4" aria-hidden="true" /> Ban
        </button>
        <button type="button" disabled={!valid} onClick={() => void onUnban(id)} className={buttonClass('secondary', 'md')}>
          <ShieldCheck className="size-4" aria-hidden="true" /> Lift ban
        </button>
      </div>
    </form>
  )
}

function Empty({ icon: Icon, children }: { icon: typeof Inbox; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-3xl border border-dashed border-border bg-card/60 px-6 py-16 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-secondary text-brand" aria-hidden="true">
        <Icon className="size-6" />
      </span>
      <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted-foreground">{children}</p>
    </div>
  )
}
