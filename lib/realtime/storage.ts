/**
 * localStorage that never throws (private mode, blocked storage, SSR).
 */
export const storage = {
  get(key: string): string | null {
    try {
      return typeof window === 'undefined' ? null : window.localStorage.getItem(key)
    } catch {
      return null
    }
  },
  set(key: string, value: string) {
    try {
      window.localStorage.setItem(key, value)
    } catch {
      /* storage unavailable */
    }
  },
  remove(key: string) {
    try {
      window.localStorage.removeItem(key)
    } catch {
      /* storage unavailable */
    }
  },
  getJSON<T>(key: string, fallback: T): T {
    const raw = storage.get(key)
    if (!raw) return fallback
    try {
      return JSON.parse(raw) as T
    } catch {
      return fallback
    }
  },
  setJSON(key: string, value: unknown) {
    storage.set(key, JSON.stringify(value))
  },
}

export const KEYS = {
  token: 'voxly.token',
  ageOk: 'voxly.ageOk',
  prefs: 'voxly.prefs',
  history: 'voxly.history',
  autoNext: 'voxly.autoNext',
  country: 'voxly.country',
} as const
