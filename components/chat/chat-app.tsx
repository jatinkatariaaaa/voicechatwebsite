'use client'

import { useCallback, useRef, useState } from 'react'
import Link from 'next/link'
import { useSearchParams, useRouter } from 'next/navigation'
import useSWR from 'swr'
import { AudioLines } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useMatchmaking } from '@/hooks/use-matchmaking'
import { SetupScreen } from '@/components/chat/setup-screen'
import { MatchingScreen } from '@/components/chat/matching-screen'
import { TextRoom } from '@/components/chat/text-room'
import { VoiceRoom } from '@/components/chat/voice-room'
import { OnlineCounter } from '@/components/online-counter'
import type { ChatMode, MatchPreferences } from '@/lib/chat-types'

const fetcher = (url: string) => fetch(url).then((r) => r.json())

export function ChatApp() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const initialMode: ChatMode = searchParams.get('mode') === 'text' ? 'text' : 'voice'

  const { data: geo } = useSWR<{ country: string }>('/api/geo', fetcher, {
    revalidateOnFocus: false,
  })

  const { state, match, error, search, cancel, reset } = useMatchmaking()
  const [setupKey, setSetupKey] = useState(0)
  const lastPrefsRef = useRef<MatchPreferences | null>(null)

  const startSearch = useCallback(
    (prefs: Omit<MatchPreferences, 'country'>) => {
      const full: MatchPreferences = { ...prefs, country: geo?.country ?? 'XX' }
      lastPrefsRef.current = full
      search(full)
    },
    [geo?.country, search],
  )

  /** Skip: leave current room and immediately search again with same prefs */
  const handleSkip = useCallback(() => {
    if (lastPrefsRef.current) {
      search(lastPrefsRef.current)
    } else {
      reset()
    }
  }, [search, reset])

  /** End: back to the setup screen */
  const handleEnd = useCallback(() => {
    reset()
    setSetupKey((k) => k + 1)
  }, [reset])

  return (
    <div className="flex h-dvh flex-col">
      <header className="flex shrink-0 items-center justify-between border-b border-border px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-bold">
          <AudioLines className="size-5 text-primary" aria-hidden="true" />
          Voxly
        </Link>
        <OnlineCounter />
      </header>

      <main className="flex min-h-0 flex-1 flex-col">
        {state === 'idle' && (
          <SetupScreen key={setupKey} initialMode={initialMode} onStart={startSearch} />
        )}

        {state === 'searching' && lastPrefsRef.current && (
          <MatchingScreen
            mode={lastPrefsRef.current.mode}
            countryWanted={lastPrefsRef.current.countryWanted}
            interests={lastPrefsRef.current.interests}
            onCancel={cancel}
          />
        )}

        {state === 'matched' && match && match.mode === 'text' && (
          <TextRoom key={match.roomId} match={match} onSkip={handleSkip} onEnd={handleEnd} />
        )}

        {state === 'matched' && match && match.mode === 'voice' && (
          <VoiceRoom key={match.roomId} match={match} onSkip={handleSkip} onEnd={handleEnd} />
        )}

        {state === 'error' && (
          <div className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 text-center">
            <p className="text-sm text-muted-foreground text-pretty">
              {error ?? 'Something went wrong.'}
            </p>
            <div className="flex gap-2">
              <Button onClick={handleEnd} variant="secondary">
                Back
              </Button>
              <Button onClick={() => router.refresh()}>Retry</Button>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
