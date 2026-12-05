'use client'

import { useEffect, useState } from 'react'
import { SERVER_URL } from '@/lib/config'

// One shared poller for every counter on the page. The landing page uses a
// cheap cached HTTP endpoint instead of holding a WebSocket per visitor.
let current: number | null = null
let timer: ReturnType<typeof setInterval> | null = null
const listeners = new Set<(n: number | null) => void>()

async function poll() {
  if (!SERVER_URL) return
  try {
    const res = await fetch(`${SERVER_URL}/stats`, { cache: 'no-store' })
    if (!res.ok) return
    const data = (await res.json()) as { online?: number }
    if (typeof data.online === 'number') {
      current = data.online
      listeners.forEach((fn) => fn(current))
    }
  } catch {
    /* server unreachable: keep the last value */
  }
}

function subscribe(fn: (n: number | null) => void) {
  listeners.add(fn)
  if (!timer) {
    void poll()
    timer = setInterval(() => {
      if (document.visibilityState === 'visible') void poll()
    }, 30_000)
  }
  return () => {
    listeners.delete(fn)
    if (!listeners.size && timer) {
      clearInterval(timer)
      timer = null
    }
  }
}

export function OnlineCounter({ className }: { className?: string }) {
  const [count, setCount] = useState<number | null>(current)
  useEffect(() => subscribe(setCount), [])
  return (
    <span className={className}>
      <span className="relative flex size-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
        <span className="relative inline-flex size-2 rounded-full bg-success" />
      </span>
      {count === null ? 'Live now' : `${count} ${count === 1 ? 'person' : 'people'} online`}
    </span>
  )
}
