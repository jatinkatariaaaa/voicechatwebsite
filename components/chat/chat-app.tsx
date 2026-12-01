'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { AudioLines, Settings, Users } from 'lucide-react'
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
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border px-4">
        <Link href="/" className="flex items-center gap-2 font-heading font-black uppercase tracking-tight text-primary">
          <AudioLines className="size-5" aria-hidden="true" />
          Voxly
        </Link>
        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-muted-foreground sm:flex">
            <span className={cn('size-2 rounded-full', conn === 'open' ? 'bg-success' : 'bg-amber-500')} aria-hidden="true" />
            {conn === 'open' ? `${online} online` : conn === 'reconnecting' ? 'Reconnecting' : 'Connecting'}
          </span>
          {ageOk && (
            <>
              <button
                type="button"
                onClick={() => setPanel('friends')}
                className="relative flex h-9 items-center gap-1.5 border border-border px-3 text-sm hover:bg-secondary"
                data-testid="friends-button"
              >
                <Users className="size-4" aria-hidden="true" />
                <span className="hidden sm:inline">Friends</span>
                {badge > 0 && (
                  <span className="absolute -right-2 -top-2 min-w-5 rounded-full bg-primary px-1.5 text-center text-[11px] font-bold text-primary-foreground">
                    {badge}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setPanel('settings')}
                className="flex size-9 items-center justify-center border border-border hover:bg-secondary"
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
