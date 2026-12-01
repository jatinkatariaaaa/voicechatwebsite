import { COUNTRY_CODES } from '@/shared/validate'

export interface Country {
  code: string
  name: string
  flag: string
}

let displayNames: Intl.DisplayNames | null = null
function regionName(code: string): string {
  try {
    displayNames ??= new Intl.DisplayNames(['en'], { type: 'region' })
    return displayNames.of(code) ?? code
  } catch {
    return code
  }
}

/** Emoji flag from an ISO alpha-2 code (regional indicator symbols). */
export function countryFlag(code: string): string {
  if (!/^[A-Z]{2}$/.test(code) || code === 'XX') return '🌍'
  return String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65))
}

export function countryName(code: string): string {
  if (!code || code === 'XX' || code === 'ANY') return 'Somewhere'
  return regionName(code)
}

let cached: Country[] | null = null

/** Every country, sorted by name, with popular ones for our audience first. */
export function allCountries(): Country[] {
  if (cached) return cached
  const list = COUNTRY_CODES.map((code) => ({ code, name: regionName(code), flag: countryFlag(code) }))
  list.sort((a, b) => a.name.localeCompare(b.name))
  const popular = ['IN', 'US', 'GB', 'PK', 'BD', 'NP', 'AE', 'PH', 'ID', 'BR']
  cached = [
    ...popular.map((c) => list.find((x) => x.code === c)!).filter(Boolean),
    ...list.filter((x) => !popular.includes(x.code)),
  ]
  return cached
}
