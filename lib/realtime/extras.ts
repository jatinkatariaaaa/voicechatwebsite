'use client'

import { LIMITS } from '@/shared/protocol'
import { KEYS, storage } from './storage'

/* ------------------------------------------------------------------ */
/* Sounds (generated with WebAudio, no files to download)              */
/* ------------------------------------------------------------------ */

let soundCtx: AudioContext | null = null
function ctx(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!soundCtx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    try {
      soundCtx = new Ctor()
    } catch {
      return null
    }
  }
  return soundCtx
}

function beep(freq: number, startIn: number, duration: number, volume = 0.08) {
  const c = ctx()
  if (!c || c.state !== 'running') return
  const osc = c.createOscillator()
  const gain = c.createGain()
  osc.type = 'sine'
  osc.frequency.value = freq
  const t = c.currentTime + startIn
  gain.gain.setValueAtTime(0, t)
  gain.gain.linearRampToValueAtTime(volume, t + 0.02)
  gain.gain.linearRampToValueAtTime(0, t + duration)
  osc.connect(gain).connect(c.destination)
  osc.start(t)
  osc.stop(t + duration + 0.05)
}

export const sounds = {
  /** Call inside a click so later sounds are allowed to play. */
  unlock() {
    ctx()?.resume().catch(() => undefined)
  },
  matched() {
    beep(660, 0, 0.12)
    beep(880, 0.13, 0.16)
  },
  message() {
    beep(990, 0, 0.08, 0.05)
  },
  ringStart(): () => void {
    let stopped = false
    const ring = () => {
      if (stopped) return
      beep(520, 0, 0.35)
      beep(660, 0.4, 0.35)
    }
    ring()
    const timer = setInterval(ring, 1800)
    return () => {
      stopped = true
      clearInterval(timer)
    }
  },
}

/* ------------------------------------------------------------------ */
/* Image preparation: resize + re-encode before upload                 */
/* ------------------------------------------------------------------ */

const MAX_SIDE = 1280

/**
 * Resizes photos to at most 1280px and re-encodes them as JPEG so uploads are
 * small (~100-300 KB) on mobile data. GIFs are sent as-is to keep animation.
 */
export async function prepareImage(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('Please choose an image file')
  if (file.type === 'image/gif') {
    if (file.size > LIMITS.imageMaxBytes) throw new Error('GIF is too large (max 3 MB)')
    return file
  }
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new Error('This image format is not supported')
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const w = Math.max(1, Math.round(bitmap.width * scale))
  const h = Math.max(1, Math.round(bitmap.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const g = canvas.getContext('2d')
  if (!g) throw new Error('Could not process the image')
  g.fillStyle = '#fff'
  g.fillRect(0, 0, w, h)
  g.drawImage(bitmap, 0, 0, w, h)
  bitmap.close()
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82))
  if (!blob) throw new Error('Could not process the image')
  if (blob.size > LIMITS.imageMaxBytes) throw new Error('Image is too large')
  return blob
}

/* ------------------------------------------------------------------ */
/* Recent chats (kept only in this browser)                            */
/* ------------------------------------------------------------------ */

export interface RecentChat {
  roomId: string
  name: string
  country: string
  mode: 'voice' | 'text'
  kind: 'random' | 'friend'
  at: number
  durationSec: number
}

const HISTORY_MAX = 30

export const recentChats = {
  load(): RecentChat[] {
    const list = storage.getJSON<RecentChat[]>(KEYS.history, [])
    return Array.isArray(list) ? list.slice(0, HISTORY_MAX) : []
  },
  add(entry: RecentChat): RecentChat[] {
    const list = [entry, ...recentChats.load().filter((c) => c.roomId !== entry.roomId)].slice(0, HISTORY_MAX)
    storage.setJSON(KEYS.history, list)
    return list
  },
  finish(roomId: string): RecentChat[] {
    const list = recentChats.load().map((c) =>
      c.roomId === roomId && c.durationSec === 0 ? { ...c, durationSec: Math.round((Date.now() - c.at) / 1000) } : c,
    )
    storage.setJSON(KEYS.history, list)
    return list
  },
  clear(): RecentChat[] {
    storage.remove(KEYS.history)
    return []
  },
}
