'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Settings, Users } from 'lucide-react'
import { Logo } from '@/components/brand/logo'
import { getVox, useVox } from '@/lib/realtime/client'
import { KEYS, storage } from '@/lib/realtime/storage'
import { cn } from '@/lib/utils'
import { AgeGate } from './age-gate'
import { FriendsPanel } from './friends-panel'
import { MatchingScreen } from './matching-screen'
import { ConnBanner, RingDialog, Toasts } from './overlays'
import { RoomView } from './room-view'
import { SettingsPanel } from './settings-panel'
import { SetupScreen } from './setup-screen'

export function ChatApp() {
  const vox = getVox()
  const params = useSearchParams()
  const modeParam = params.get('mode')
  const initialMode = modeParam === 'text' ? 'text' : modeParam === 'voice' ? 'voice' : undefined

  const [ageOk, setAgeOk] = useState<boolean | null>(null)
  const [panel, setPanel] = useState<'friends' | 'settings' | null>(null)
  const conn = useVox((s) => s.conn)
  const needCaptcha = useVox((s) => s.needCaptcha)
  const phase = useVox((s) => s.phase)
  const hasRoom = useVox((s) => s.room !== null)
  const roomId = useVox((s) => s.room?.info.id ?? null)
  const online = useVox((s) => s.online)
  const badge = useVox((s) => s.requests.filter((r) => r.dir === 'in').length + s.friends.reduce((n, f) => n + f.unread, 0))

  // Read the 18+ confirmation after mount (localStorage is client-only).
  useEffect(() => {
    vox.init()
    setAgeOk(storage.get(KEYS.ageOk) === '1')
  }, [vox])

  useEffect(() => {
    if (!ageOk) return
    vox.connect()
    return () => vox.disconnect()
  }, [ageOk, vox])

  // A new chat or call started (e.g. a friend call accepted from the Friends
  // panel): close side panels so the call screen is visible.
  useEffect(() => {
    if (roomId) setPanel(null)
  }, [roomId])

  // The server reset the 18+ flag (e.g. storage cleared on another tab).
  useEffect(() => {
    if (conn === 'idle' && ageOk && storage.get(KEYS.ageOk) !== '1') setAgeOk(false)
  }, [conn, ageOk])

  const accept = useCallback(
    (captcha?: string) => {
      storage.set(KEYS.ageOk, '1')
      if (captcha) vox.setCaptcha(captcha)
      setAgeOk(true)
    },
    [vox],
  )

  const showGate = ageOk === false || (needCaptcha && ageOk)

  return (
    <div className="flex h-dvh flex-col">
      <header className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-border/80 bg-background/85 px-4 backdrop-blur-md sm:px-6">
        <Link href="/" className="rounded-lg text-foreground" aria-label="Voxly home">
          <Logo markClassName="size-8" />
        </Link>
        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-sm font-medium text-muted-foreground shadow-soft sm:flex">
            <span
              className={cn('size-2 rounded-full', conn === 'open' ? 'bg-success' : 'animate-pulse bg-sun')}
              aria-hidden="true"
            />
            {conn === 'open' ? `${online} online` : conn === 'reconnecting' ? 'Reconnecting…' : 'Connecting…'}
          </span>
          {ageOk && (
            <>
              <button
                type="button"
                onClick={() => setPanel('friends')}
                className="relative flex h-10 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-semibold shadow-soft transition-colors hover:border-foreground/20"
                data-testid="friends-button"
              >
                <Users className="size-4" aria-hidden="true" />
                <span className="hidden sm:inline">Friends</span>
                {badge > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 min-w-5 rounded-full bg-primary px-1.5 text-center text-[11px] font-bold leading-5 text-primary-foreground ring-2 ring-background">
                    {badge}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setPanel('settings')}
                className="flex size-10 items-center justify-center rounded-full border border-border bg-card shadow-soft transition-colors hover:border-foreground/20"
                aria-label="Settings"
              >
                <Settings className="size-4" />
              </button>
            </>
          )}
        </div>
      </header>

      <ConnBanner />

      <main className="flex min-h-0 flex-1 flex-col">
        {ageOk === null ? null : showGate ? (
          <AgeGate onAccept={accept} needCaptcha={needCaptcha} />
        ) : phase === 'room' && hasRoom ? (
          <RoomView />
        ) : phase === 'searching' ? (
          <MatchingScreen />
        ) : (
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
            <SetupScreen initialMode={initialMode} />
          </div>
        )}
      </main>

      <FriendsPanel
        open={panel === 'friends'}
        onClose={() => {
          setPanel(null)
          vox.openDm(null)
        }}
      />
      <SettingsPanel open={panel === 'settings'} onClose={() => setPanel(null)} />
      <RingDialog />
      <Toasts />
    </div>
  )
}
