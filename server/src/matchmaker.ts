import type { Gender, Mode, WantGender } from '../../shared/protocol'

export interface Ticket {
  userId: string
  mode: Mode
  gender: Gender
  country: string
  wantGender: WantGender
  /** Preferred countries; empty = anywhere. */
  countries: Set<string>
  excludeCountries: Set<string>
  interests: string[]
  since: number
}

export interface Match {
  /** Waited longer; becomes role 'a' (WebRTC offerer). */
  a: Ticket
  b: Ticket
  shared: string[]
}

export interface MatchmakerOptions {
  /** Seekers with interests only accept shared-interest partners for this long. */
  interestWaitMs: number
  /**
   * Extra veto from the caller (blocks, recently-met pairs...). Called only
   * for pairs that already satisfy mode/gender/country/interest rules.
   */
  canPair: (a: Ticket, b: Ticket, now: number) => boolean
  now?: () => number
  /** Safety valve so a pathological queue can never stall the event loop. */
  maxScanPerTick?: number
}

/** Hard filters both sides must accept. */
export function compatible(x: Ticket, y: Ticket): boolean {
  if (x.mode !== y.mode || x.userId === y.userId) return false
  if (x.wantGender !== 'any' && y.gender !== x.wantGender) return false
  if (y.wantGender !== 'any' && x.gender !== y.wantGender) return false
  if (x.countries.size > 0 && !x.countries.has(y.country)) return false
  if (y.countries.size > 0 && !y.countries.has(x.country)) return false
  if (x.excludeCountries.has(y.country) || y.excludeCountries.has(x.country)) return false
  return true
}

export function sharedInterests(x: Ticket, y: Ticket): string[] {
  if (x.interests.length === 0 || y.interests.length === 0) return []
  const set = new Set(y.interests)
  return x.interests.filter((i) => set.has(i))
}

/**
 * In-memory matchmaking queue.
 *
 * - `add()` tries an instant match against everyone waiting (O(n)).
 * - `tick()` (run every second) re-pairs the queue so time-based relaxations
 *   (interest fallback, re-match cooldown) kick in. Oldest waiters pick first.
 * Preference order for a seeker: most shared interests, then longest waiting.
 */
export class Matchmaker {
  private queues: Record<Mode, Map<string, Ticket>> = { voice: new Map(), text: new Map() }
  private readonly now: () => number
  private readonly maxScan: number

  constructor(private readonly opts: MatchmakerOptions) {
    this.now = opts.now ?? Date.now
    this.maxScan = opts.maxScanPerTick ?? 3000
  }

  size(mode?: Mode): number {
    return mode ? this.queues[mode].size : this.queues.voice.size + this.queues.text.size
  }

  has(userId: string): boolean {
    return this.queues.voice.has(userId) || this.queues.text.has(userId)
  }

  remove(userId: string): boolean {
    const a = this.queues.voice.delete(userId)
    const b = this.queues.text.delete(userId)
    return a || b
  }

  /** Enqueue (replacing any previous ticket) and try to match immediately. */
  add(ticket: Ticket): Match | null {
    this.remove(ticket.userId)
    const queue = this.queues[ticket.mode]
    const now = this.now()
    let best: Ticket | null = null
    let bestShared: string[] = []
    let scanned = 0
    for (const cand of queue.values()) {
      if (++scanned > this.maxScan) break
      const shared = this.pairable(ticket, cand, now)
      if (!shared) continue
      if (!best || shared.length > bestShared.length) {
        best = cand
        bestShared = shared
        // Queue iterates oldest-first, so the first candidate with the
        // maximum possible overlap is already the best one.
        if (shared.length === ticket.interests.length) break
      }
    }
    if (best) {
      queue.delete(best.userId)
      return { a: best, b: ticket, shared: bestShared }
    }
    queue.set(ticket.userId, ticket)
    return null
  }

  /** Pair up whoever can be paired now. */
  tick(): Match[] {
    const out: Match[] = []
    const now = this.now()
    for (const mode of ['voice', 'text'] as const) {
      const queue = this.queues[mode]
      if (queue.size < 2) continue
      const list = [...queue.values()].slice(0, this.maxScan)
      const taken = new Set<string>()
      for (let i = 0; i < list.length; i++) {
        const seeker = list[i]
        if (taken.has(seeker.userId)) continue
        let best: Ticket | null = null
        let bestShared: string[] = []
        for (let j = i + 1; j < list.length; j++) {
          const cand = list[j]
          if (taken.has(cand.userId)) continue
          const shared = this.pairable(seeker, cand, now)
          if (!shared) continue
          if (!best || shared.length > bestShared.length) {
            best = cand
            bestShared = shared
            if (shared.length === seeker.interests.length) break
          }
        }
        if (best) {
          taken.add(seeker.userId)
          taken.add(best.userId)
          queue.delete(seeker.userId)
          queue.delete(best.userId)
          out.push({ a: seeker, b: best, shared: bestShared })
        }
      }
    }
    return out
  }

  /** Returns shared interests when the pair is allowed, otherwise null. */
  private pairable(x: Ticket, y: Ticket, now: number): string[] | null {
    if (!compatible(x, y)) return null
    const shared = sharedInterests(x, y)
    if (shared.length === 0) {
      // A seeker with interests holds out for a shared-interest partner for a
      // few seconds, then accepts anyone (like the classic "interests" UX).
      if (x.interests.length > 0 && now - x.since < this.opts.interestWaitMs) return null
      if (y.interests.length > 0 && now - y.since < this.opts.interestWaitMs) return null
    }
    if (!this.opts.canPair(x, y, now)) return null
    return shared
  }
}
