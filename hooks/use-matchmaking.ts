'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { getSupabaseBrowserClient } from '@/lib/supabase/client'
import { getSessionId, getHandle } from '@/lib/session'
import type { MatchInfo, MatchPreferences } from '@/lib/chat-types'

type MatchState = 'idle' | 'searching' | 'matched' | 'error'

/**
 * Handles the full matchmaking lifecycle:
 * 1. Subscribes to a private `user:{sessionId}` channel for "matched" broadcasts.
 * 2. POSTs to /api/match — either instantly matched (we claimed someone) or
 *    put into the waiting pool.
 * 3. While waiting, re-POSTs every 10s as a heartbeat (refreshes created_at so
 *    the stale-cleanup doesn't purge us, and retries claiming).
 */
export function useMatchmaking() {
  const [state, setState] = useState<MatchState>('idle')
  const [match, setMatch] = useState<MatchInfo | null>(null)
  const [error, setError] = useState<string | null>(null)

  const channelRef = useRef<RealtimeChannel | null>(null)
  const heartbeatRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const searchingRef = useRef(false)

  const cleanup = useCallback(() => {
    searchingRef.current = false
    if (heartbeatRef.current) {
      clearInterval(heartbeatRef.current)
      heartbeatRef.current = null
    }
    if (channelRef.current) {
      getSupabaseBrowserClient().removeChannel(channelRef.current)
      channelRef.current = null
    }
  }, [])

  const search = useCallback(
    async (prefs: MatchPreferences) => {
      cleanup()
      setError(null)
      setMatch(null)
      setState('searching')
      searchingRef.current = true

      const sessionId = getSessionId()
      const handle = getHandle()
      const supabase = getSupabaseBrowserClient()

      // Listen for a match notification BEFORE joining the pool (avoid races)
      const channel = supabase.channel(`user:${sessionId}`)
      channelRef.current = channel

      channel.on('broadcast', { event: 'matched' }, ({ payload }) => {
        if (!searchingRef.current) return
        searchingRef.current = false
        if (heartbeatRef.current) {
          clearInterval(heartbeatRef.current)
          heartbeatRef.current = null
        }
        setMatch({
          roomId: payload.roomId,
          mode: payload.mode,
          role: payload.role,
          peer: payload.peer,
          sharedInterests: payload.sharedInterests ?? [],
        })
        setState('matched')
      })

      await new Promise<void>((resolve) => {
        channel.subscribe((status) => {
          if (status === 'SUBSCRIBED') resolve()
        })
      })

      const attempt = async () => {
        if (!searchingRef.current) return
        try {
          const res = await fetch('/api/match', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              sessionId,
              handle,
              mode: prefs.mode,
              country: prefs.country,
              countryWanted: prefs.countryWanted,
              interests: prefs.interests,
            }),
          })
          if (!res.ok) throw new Error('match request failed')
          const data = await res.json()
          if (data.status === 'matched' && searchingRef.current) {
            searchingRef.current = false
            if (heartbeatRef.current) {
              clearInterval(heartbeatRef.current)
              heartbeatRef.current = null
            }
            setMatch({
              roomId: data.roomId,
              mode: prefs.mode,
              role: data.role,
              peer: data.peer,
              sharedInterests: data.sharedInterests ?? [],
            })
            setState('matched')
          }
          // status === 'waiting' → stay subscribed, heartbeat will retry
        } catch {
          if (searchingRef.current) {
            searchingRef.current = false
            cleanup()
            setError('Could not reach the matchmaking server. Please try again.')
            setState('error')
          }
        }
      }

      await attempt()
      heartbeatRef.current = setInterval(attempt, 10000)
    },
    [cleanup],
  )

  const cancel = useCallback(async () => {
    cleanup()
    setState('idle')
    setMatch(null)
    fetch('/api/match/cancel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: getSessionId() }),
    }).catch(() => {})
  }, [cleanup])

  const reset = useCallback(() => {
    cleanup()
    setState('idle')
    setMatch(null)
    setError(null)
  }, [cleanup])

  useEffect(() => cleanup, [cleanup])

  return { state, match, error, search, cancel, reset }
}
