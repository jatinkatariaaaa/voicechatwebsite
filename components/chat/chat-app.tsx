'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Menu, Settings, ShieldCheck, Users } from 'lucide-react'
import { Logo } from '@/components/brand/logo'
import { useOnlineCount } from '@/components/online-counter'
import { LIMITS, type Gender } from '@/shared/protocol'
import { checkName } from '@/shared/validate'
import { TURNSTILE_SITE_KEY } from '@/lib/config'
import { getVox, useVox } from '@/lib/realtime/client'
import { KEYS, storage } from '@/lib/realtime/storage'
import { cn } from '@/lib/utils'
import { GuidelinesAside, IdleStage, SearchingStage } from './call-stage'
import { FriendsPanel } from './friends-panel'
import { ConnBanner, RingDialog, Toasts } from './overlays'
import { RoomView } from './room-view'
import { SettingsPanel } from './settings-panel'
import { Sidebar } from './sidebar'
import { Turnstile } from './turnstile'
import { Modal } from './ui'

function nameProblem(name: string): string | null {
  const c = checkName(name)
  if (c.ok) return null
  return c.error === 'length'
    ? `Use ${LIMITS.nameMin}-${LIMITS.nameMax} characters`
    : c.error === 'chars'
      ? 'Letters, numbers, spaces, . _ - only'
      : 'Please choose another name'
}

/**
 * The /chat app: a top bar, a sidebar with every option, and a stage in the
 * middle whose only job is the big call button (then the call itself).
 *
 * There is no separate "rules" screen any more: the first tap on the call
 * button is the visitor's 18+ confirmation (the text under the button says
 * so), and only then do we connect to the voice server.
 */
export function ChatApp() {
  const vox = getVox()
  const params = useSearchParams()
  const modeParam = params.get('mode')
  const autoStart = params.get('go') === '1'

  const [ready, setReady] = useState(false)
  const [ageOk, setAgeOk] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [panel, setPanel] = useState<'friends' | 'settings' | null>(null)
  const [starting, setStarting] = useState(false)

  const conn = useVox((s) => s.conn)
  const needCaptcha = useVox((s) => s.needCaptcha)
  const phase = useVox((s) => s.phase)
  const prefs = useVox((s) => s.prefs)
  const me = useVox((s) => s.me)
  const profileError = useVox((s) => s.profileError)
  const hasRoom = useVox((s) => s.room !== null)
  const roomId = useVox((s) => s.room?.info.id ?? null)
  const online = useVox((s) => s.online)
  const badge = useVox((s) => s.requests.filter((r) => r.dir === 'in').length + s.friends.reduce((n, f) => n + f.unread, 0))
  const siteOnline = useOnlineCount()

  /* ---------- profile draft (name + gender in the sidebar) ---------- */
  const [name, setName] = useState('')
  const [gender, setGender] = useState<Gender>('x')
  const [dirty, setDirty] = useState(false)
  const sentProfile = useRef('')

  // Show the server's name/gender, unless the visitor is in the middle of changing them.
  const meKey = me ? `${me.id}|${me.name}|${me.gender}` : ''
  const [seenMe, setSeenMe] = useState('')
  if (me && meKey !== seenMe) {
    setSeenMe(meKey)
    const wanted = checkName(name)
    if (!dirty) {
      setName(me.name)
      setGender(me.gender)
    } else if (wanted.ok && wanted.name === me.name && gender === me.gender) {
      setDirty(false) // the server confirmed the change
    }
  }

  const nameError = profileError ?? (dirty && name.trim() ? nameProblem(name) : null)

  /** Send a pending name/gender change. Returns false when the name is invalid. */
  const applyProfile = useCallback((): boolean => {
    if (!dirty) return true
    const trimmed = name.trim()
    let patch: { name?: string; gender?: Gender }
    if (!trimmed) {
      patch = { gender }
    } else {
      const c = checkName(name)
      if (!c.ok) return false
      patch = { name: c.name, gender }
    }
    if (me && (patch.name ?? me.name) === me.name && patch.gender === me.gender) return true
    const key = `${patch.name ?? ''}|${patch.gender}`
    if (key === sentProfile.current) return true
    sentProfile.current = key
    vox.updateProfile(patch)
    return true
  }, [dirty, name, gender, me, vox])

  const profile = {
    name,
    gender,
    error: nameError,
    onName: (v: string) => {
      setName(v)
      setDirty(true)
    },
    onNameBlur: () => {
      if (!name.trim() && me) {
        setName(me.name)
        if (gender === me.gender) setDirty(false)
        return
      }
      if (conn === 'open') applyProfile()
    },
    onGender: (g: Gender) => {
      setGender(g)
      setDirty(true)
      if (conn === 'open' && me) {
        const c = checkName(name)
        sentProfile.current = `${c.ok ? c.name : ''}|${g}`
        vox.updateProfile(c.ok ? { name: c.name, gender: g } : { gender: g })
      }
    },
  }

  /* ---------- connection ---------- */

  useEffect(() => {
    vox.init()
    if (modeParam === 'voice' || modeParam === 'text') vox.setPrefs({ mode: modeParam })
    setAgeOk(storage.get(KEYS.ageOk) === '1')
    setReady(true)
  }, [vox, modeParam])

  // Returning visitors (18+ already confirmed) connect straight away; new
  // visitors connect on their first tap of the call button.
  useEffect(() => {
    if (!ageOk) return
    vox.connect()
    return () => vox.disconnect()
  }, [ageOk, vox])

  // The server cleared the 18+ flag (e.g. storage wiped in another tab).
  useEffect(() => {
    if (conn === 'idle' && ageOk && storage.get(KEYS.ageOk) !== '1') {
      setAgeOk(false)
      if (phase === 'searching') vox.cancelSearch()
    }
  }, [conn, ageOk, phase, vox])

  // A chat or call started (e.g. a friend call accepted from the Friends
  // panel): close the side panels so the call screen is visible.
  useEffect(() => {
    if (roomId) {
      setPanel(null)
      setMenuOpen(false)
    }
  }, [roomId])

  const startCall = useCallback(async () => {
    if (starting) return
    if (!applyProfile()) {
      setMenuOpen(true)
      return
    }
    // Tapping the call button is the 18+ confirmation (stated right under it).
    storage.set(KEYS.ageOk, '1')
    setAgeOk(true)
    vox.connect()
    setMenuOpen(false)
    setStarting(true)
    try {
      await vox.start(prefs)
    } finally {
      setStarting(false)
    }
  }, [starting, applyProfile, vox, prefs])

  // "?go=1" (from the home page buttons): start the call right away, once.
  const autoStarted = useRef(false)
  useEffect(() => {
    if (!ready || !autoStart || autoStarted.current) return
    autoStarted.current = true
    const url = new URL(window.location.href)
    url.searchParams.delete('go')
    window.history.replaceState(window.history.state, '', url)
    if (phase === 'idle') void startCall()
  }, [ready, autoStart, phase, startCall])

  const linkDevice = useCallback(
    (code: string) => {
      storage.set(KEYS.ageOk, '1')
      setAgeOk(true)
      vox.useLinkCode(code)
    },
    [vox],
  )

  const onCaptcha = useCallback(
    (token: string | null) => {
      if (token) vox.setCaptcha(token)
    },
    [vox],
  )
  const closeMenu = useCallback(() => setMenuOpen(false), [])

  const blocked = conn === 'banned' || conn === 'replaced' || conn === 'outdated'
  const liveCount = conn === 'open' ? online : siteOnline

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <header className="glass relative z-30 flex h-16 shrink-0 items-center gap-2 border-b border-border/70 px-3 sm:gap-3 sm:px-5">
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          className="flex size-10 items-center justify-center rounded-full border border-border bg-white/[0.04] transition-colors hover:bg-white/[0.08] lg:hidden"
          aria-label="Open menu"
          aria-controls="chat-sidebar"
          aria-expanded={menuOpen}
        >
          <Menu className="size-[1.1rem]" />
        </button>
        <Link href="/" className="rounded-lg text-foreground" aria-label="Voxly home">
          <Logo markClassName="size-8" />
        </Link>
        <span className="ml-1 hidden items-center gap-2 rounded-full border border-border bg-white/[0.04] px-3 py-1.5 text-sm font-medium text-muted-foreground sm:flex">
          <span className="relative flex size-2">
            <span
              className={cn(
                'absolute inline-flex size-full rounded-full opacity-75 motion-safe:animate-ping',
                ageOk && conn !== 'open' ? 'bg-sun' : 'bg-success',
              )}
            />
            <span className={cn('relative size-2 rounded-full', ageOk && conn !== 'open' ? 'bg-sun' : 'bg-success')} />
          </span>
          {ageOk && (conn === 'connecting' || conn === 'reconnecting')
            ? conn === 'reconnecting'
              ? 'Reconnecting…'
              : 'Connecting…'
            : liveCount !== null && liveCount > 0
              ? `${liveCount.toLocaleString('en-IN')} online`
              : 'Live now'}
        </span>

        <div className="ml-auto flex items-center gap-2">
          <Link
            href="/safety"
            className="hidden h-10 items-center gap-2 rounded-full px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground md:flex"
          >
            <ShieldCheck className="size-4" aria-hidden="true" />
            Safety
          </Link>
          <button
            type="button"
            onClick={() => setPanel('friends')}
            className="relative flex h-10 items-center gap-2 rounded-full border border-border bg-white/[0.04] px-3 text-sm font-semibold transition-colors hover:bg-white/[0.08] sm:px-4"
            aria-label={badge > 0 ? `Friends (${badge} new)` : 'Friends'}
            data-testid="friends-button"
          >
            <Users className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline" aria-hidden="true">
              Friends
            </span>
            {badge > 0 && (
              <span
                className="absolute -right-1.5 -top-1.5 min-w-5 rounded-full bg-sun px-1.5 text-center text-[11px] font-bold leading-5 text-navy ring-2 ring-background"
                aria-hidden="true"
              >
                {badge}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setPanel('settings')}
            className="flex size-10 items-center justify-center rounded-full border border-border bg-white/[0.04] transition-colors hover:bg-white/[0.08]"
            aria-label="Settings"
          >
            <Settings className="size-4" />
          </button>
        </div>
      </header>

      {!needCaptcha && <ConnBanner />}

      <div className="flex min-h-0 flex-1">
        <Sidebar open={menuOpen} onClose={closeMenu} profile={profile} />
        <main id="main" className="flex min-w-0 flex-1 flex-col">
          {!ready ? null : phase === 'room' && hasRoom ? (
            <RoomView />
          ) : (
            <div className="flex min-h-0 flex-1">
              {phase === 'searching' ? (
                <SearchingStage />
              ) : (
                <IdleStage
                  onStart={() => void startCall()}
                  starting={starting}
                  blocked={blocked}
                  notice={nameError ? `Fix your name in the menu: ${nameError}` : null}
                  onOpenMenu={() => setMenuOpen(true)}
                />
              )}
              <GuidelinesAside />
            </div>
          )}
        </main>
      </div>

      <FriendsPanel
        open={panel === 'friends'}
        onClose={() => {
          setPanel(null)
          vox.openDm(null)
        }}
      />
      <SettingsPanel open={panel === 'settings'} onClose={() => setPanel(null)} onUseCode={linkDevice} />
      <RingDialog />
      <Toasts />

      {needCaptcha && (
        <Modal label="Quick human check">
          <h2 className="font-heading text-xl font-bold tracking-tight">Quick human check</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            Please confirm you are a person. It keeps bots out of Voxly and only happens once.
          </p>
          <div className="mt-5">
            {TURNSTILE_SITE_KEY ? (
              <Turnstile onToken={onCaptcha} />
            ) : (
              <p className="text-sm text-destructive">The human check is not set up on this site. Please try again later.</p>
            )}
          </div>
        </Modal>
      )}
    </div>
  )
}
