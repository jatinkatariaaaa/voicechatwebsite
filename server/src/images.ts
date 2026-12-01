import { mkdirSync, readdirSync, statSync, unlinkSync, writeFileSync, readFileSync } from 'node:fs'
import path from 'node:path'
import type { Logger } from './log'
import { newId } from './util'

export interface StoredImage {
  id: string
  file: string
  mime: string
  size: number
  expiresAt: number
  owner: string
}

const EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
}
const MIME_BY_EXT = Object.fromEntries(Object.entries(EXT).map(([m, e]) => [e, m]))

/** Detect the real image type from magic bytes (never trust Content-Type). */
export function sniffImage(buf: Buffer): string | null {
  if (buf.length < 12) return null
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg'
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png'
  const head6 = buf.subarray(0, 6).toString('latin1')
  if (head6 === 'GIF87a' || head6 === 'GIF89a') return 'image/gif'
  if (buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') {
    return 'image/webp'
  }
  return null
}

/**
 * Short-lived image storage on local disk. Files are named
 * `<expiresAtMs>_<id>.<ext>` so expiry survives restarts.
 * Images are never public-listed; ids are 128-bit random.
 */
export class ImageStore {
  private index = new Map<string, StoredImage>()
  private totalBytes = 0
  readonly dir: string

  constructor(
    dataDir: string,
    private readonly maxBytes: number,
    private readonly log: Logger,
  ) {
    this.dir = path.join(dataDir, 'images')
    mkdirSync(this.dir, { recursive: true })
    this.load()
  }

  private load() {
    for (const name of readdirSync(this.dir)) {
      const m = /^(\d+)_([A-Za-z0-9_-]+)\.(jpg|png|webp|gif)$/.exec(name)
      const file = path.join(this.dir, name)
      if (!m) continue
      const expiresAt = Number(m[1])
      if (expiresAt <= Date.now()) {
        safeUnlink(file)
        continue
      }
      const size = statSync(file).size
      this.index.set(m[2], { id: m[2], file, mime: MIME_BY_EXT[m[3]], size, expiresAt, owner: '' })
      this.totalBytes += size
    }
  }

  save(buf: Buffer, mime: string, owner: string, ttlMs: number): StoredImage {
    const ext = EXT[mime]
    if (!ext) throw new Error('unsupported image type')
    this.makeRoom(buf.length)
    const id = newId(16)
    const expiresAt = Date.now() + ttlMs
    const file = path.join(this.dir, `${expiresAt}_${id}.${ext}`)
    writeFileSync(file, buf)
    const img: StoredImage = { id, file, mime, size: buf.length, expiresAt, owner }
    this.index.set(id, img)
    this.totalBytes += buf.length
    return img
  }

  get(id: string): { img: StoredImage; data: Buffer } | null {
    const img = this.index.get(id)
    if (!img) return null
    if (img.expiresAt <= Date.now()) {
      this.delete(id)
      return null
    }
    try {
      return { img, data: readFileSync(img.file) }
    } catch {
      this.delete(id)
      return null
    }
  }

  delete(id: string) {
    const img = this.index.get(id)
    if (!img) return
    this.index.delete(id)
    this.totalBytes -= img.size
    safeUnlink(img.file)
  }

  cleanup(): number {
    const now = Date.now()
    let n = 0
    for (const img of this.index.values()) {
      if (img.expiresAt <= now) {
        this.delete(img.id)
        n++
      }
    }
    return n
  }

  get usage() {
    return { files: this.index.size, bytes: this.totalBytes }
  }

  /** Evict the soonest-expiring images when over the disk budget. */
  private makeRoom(incoming: number) {
    if (this.totalBytes + incoming <= this.maxBytes) return
    const byExpiry = [...this.index.values()].sort((a, b) => a.expiresAt - b.expiresAt)
    for (const img of byExpiry) {
      if (this.totalBytes + incoming <= this.maxBytes) break
      this.delete(img.id)
    }
    this.log.warn('Image store over budget, evicted old images', { bytes: this.totalBytes })
  }
}

function safeUnlink(file: string) {
  try {
    unlinkSync(file)
  } catch {
    /* already gone */
  }
}
