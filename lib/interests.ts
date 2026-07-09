export const SUGGESTED_INTERESTS = [
  'music',
  'gaming',
  'movies',
  'travel',
  'sports',
  'anime',
  'books',
  'coding',
  'fitness',
  'food',
  'art',
  'photography',
  'languages',
  'science',
  'fashion',
  'crypto',
]

export function sanitizeInterests(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((i): i is string => typeof i === 'string')
    .map((i) => i.trim().toLowerCase().slice(0, 30))
    .filter((i) => i.length > 0 && /^[a-z0-9 \-_]+$/.test(i))
    .slice(0, 8)
}
