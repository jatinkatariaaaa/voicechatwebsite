/**
 * Pure validation / normalisation helpers shared by the browser and the
 * realtime server so both sides agree on what is valid. Dependency-free.
 */
import { LIMITS } from './protocol'

/** ISO 3166-1 alpha-2 codes (+ XK Kosovo, which geo providers use). */
export const COUNTRY_CODES: readonly string[] = (
  'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ ' +
  'BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM ' +
  'DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS ' +
  'GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN ' +
  'KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ ' +
  'MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM ' +
  'PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV ' +
  'SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI ' +
  'VN VU WF WS XK YE YT ZA ZM ZW'
).split(' ')

const COUNTRY_SET = new Set(COUNTRY_CODES)

/** `XX` means "unknown". */
export function normalizeCountry(raw: unknown): string {
  if (typeof raw !== 'string') return 'XX'
  const code = raw.trim().toUpperCase()
  return COUNTRY_SET.has(code) ? code : 'XX'
}

export function normalizeCountryList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const out = new Set<string>()
  for (const item of raw) {
    const c = normalizeCountry(item)
    if (c !== 'XX') out.add(c)
    if (out.size >= LIMITS.countriesMax) break
  }
  return [...out]
}

const INTEREST_ALLOWED = /[^\p{L}\p{M}\p{N} +_-]/gu

export function normalizeInterest(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  return raw
    .normalize('NFC')
    .toLowerCase()
    .replace(/^#+/, '')
    .replace(INTEREST_ALLOWED, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, LIMITS.interestLen)
    .trim()
}

export function normalizeInterests(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const out: string[] = []
  for (const item of raw) {
    const tag = normalizeInterest(item)
    if (tag && !out.includes(tag)) out.push(tag)
    if (out.length >= LIMITS.interestsMax) break
  }
  return out
}

/* ------------------------------------------------------------------ */
/* Text checks                                                          */
/* ------------------------------------------------------------------ */

const LINK_RE =
  /(https?:\/\/|www\.|\b[a-z0-9-]{2,}\s*(\.|\(dot\)|\[dot\])\s*(com|net|org|io|in|me|co|ly|gg|xyz|app|site|online|link|info|biz|ru|tk|ml|top|club|shop|live|tv|us|uk|ai|to|cc|fun|vip|bio|page|store)\b|\bt\.me\/|\bwa\.me\/|\bdiscord\.gg\/|\bbit\.ly\/)/i

/** True if the text contains something that looks like a URL / invite link. */
export function containsLink(text: string): boolean {
  return LINK_RE.test(text)
}

// Abusive words that are never acceptable inside a display name.
// SUBSTRING words are long/unusual enough to be matched anywhere in a
// separator-stripped copy (so "f.u.c.k" is caught). TOKEN words are short and
// appear inside innocent names (e.g. "Ishita" contains "shit"), so they only
// match a whole alphabetic token.
const NAME_BLOCK_SUBSTRING = [
  'fuck', 'bitch', 'slut', 'whore', 'nigger', 'nigga', 'faggot', 'porn', 'pussy', 'blowjob',
  'dildo', 'boobs', 'horny', 'chutiya', 'chutia', 'madarchod', 'behenchod', 'bhenchod',
  'bhosdi', 'bhosda', 'gandu',
]
const NAME_BLOCK_TOKEN = new Set([
  'shit', 'cunt', 'rape', 'nude', 'penis', 'vagina', 'sex', 'dick', 'cock', 'lauda', 'lawda',
  'loda', 'harami', 'kutti', 'chut', 'lund', 'admin', 'moderator', 'mod', 'official', 'support',
])

export interface NameCheck {
  ok: boolean
  name: string
  error?: 'length' | 'chars' | 'blocked'
}

const NAME_ALLOWED = /^[\p{L}\p{M}\p{N} ._-]+$/u

export function checkName(raw: unknown): NameCheck {
  if (typeof raw !== 'string') return { ok: false, name: '', error: 'length' }
  const name = raw.normalize('NFC').replace(/\s+/g, ' ').trim()
  const len = [...name].length
  if (len < LIMITS.nameMin || len > LIMITS.nameMax) return { ok: false, name, error: 'length' }
  if (!NAME_ALLOWED.test(name)) return { ok: false, name, error: 'chars' }
  const lower = name.toLowerCase()
  const squashed = lower.replace(/[\s._-]+/g, '')
  const tokens = lower.split(/[^\p{L}]+/u).filter(Boolean)
  if (
    NAME_BLOCK_SUBSTRING.some((w) => squashed.includes(w)) ||
    tokens.some((tok) => NAME_BLOCK_TOKEN.has(tok)) ||
    containsLink(name)
  ) {
    return { ok: false, name, error: 'blocked' }
  }
  return { ok: true, name }
}

const ADJECTIVES = [
  'Blue', 'Swift', 'Cosmic', 'Silent', 'Golden', 'Lucky', 'Neon', 'Wandering', 'Brave',
  'Mellow', 'Electric', 'Sunny', 'Misty', 'Happy', 'Clever', 'Calm', 'Witty', 'Gentle',
]
const ANIMALS = [
  'Fox', 'Owl', 'Panda', 'Wolf', 'Otter', 'Falcon', 'Koala', 'Tiger', 'Dolphin', 'Lynx',
  'Raven', 'Gecko', 'Peacock', 'Parrot', 'Bear', 'Eagle', 'Deer', 'Hawk',
]

export function randomName(rand: () => number = Math.random): string {
  const adj = ADJECTIVES[Math.floor(rand() * ADJECTIVES.length)]
  const animal = ANIMALS[Math.floor(rand() * ANIMALS.length)]
  return `${adj}${animal}${Math.floor(rand() * 90) + 10}`
}
