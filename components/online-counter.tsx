'use client'

import { useEffect, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { getSupabaseBrowserClient } from '@/lib/supabase/client'
import { getSessionId } from '@/lib/session'

// Module-level singleton so multiple OnlineCounter instances on the same page
// share ONE realtime channel (subscribing twice to the same topic throws).
let lobbyChannel: RealtimeChannel | null = null
let currentCount: number | null = null
let refCount = 0
const listeners = new Set<(n: number) => void>()

function acquireLobby() {
  refCount++
  if (lobbyChannel) return

  const supabase = getSupabaseBrowserClient()
  const channel = supabase.channel('lobby', {
    config: { presence: { key: getSessionId() } },
  })
  lobbyChannel = channel

  channel
    .on('presence', { event: 'sync' }, () => {
      currentCount = Object.keys(channel.presenceState()).length
      listeners.forEach((fn) => fn(currentCount as number))
    })
    .subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        await channel.track({ online_at: new Date().toISOString() })
      }
    })
}

function releaseLobby() {
  refCount--
  if (refCount <= 0 && lobbyChannel) {
    getSupabaseBrowserClient().removeChannel(lobbyChannel)
    lobbyChannel = null
    currentCount = null
    refCount = 0
  }
}

export function OnlineCounter({ className }: { className?: string }) {
  const [count, setCount] = useState<number | null>(currentCount)

  useEffect(() => {
    const listener = (n: number) => setCount(n)
    listeners.add(listener)
    acquireLobby()
    if (currentCount !== null) setCount(currentCount)

    return () => {
      listeners.delete(listener)
      releaseLobby()
    }
  }, [])

  return (
    <span className={className}>
      <span className="relative flex size-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
        <span className="relative inline-flex size-2 rounded-full bg-success" />
      </span>
      {count === null ? 'Connecting…' : `${count} ${count === 1 ? 'person' : 'people'} online`}
    </span>
  )
}
