/** Site-wide constants for the marketing pages, metadata and sitemap. */

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://voicechatwebsite.vercel.app').replace(/\/+$/, '')

export const SITE = {
  name: 'Voxly',
  url: SITE_URL,
  title: 'Voxly: free random voice chat with strangers',
  description:
    'Talk to someone new, out loud. Voxly matches you with a random person for a live voice or text chat. Free, anonymous, no sign-up, and it works right in your phone browser.',
} as const

export const NAV_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/about', label: 'About' },
  { href: '/safety', label: 'Safety' },
  { href: '/blog', label: 'Blog' },
  { href: '/contact', label: 'Contact' },
] as const

export const FOOTER_LINKS: { title: string; links: { href: string; label: string }[] }[] = [
  {
    title: 'Talk',
    links: [
      { href: '/chat?mode=voice', label: 'Voice chat' },
      { href: '/chat?mode=text', label: 'Text chat' },
      { href: '/#how-it-works', label: 'How it works' },
      { href: '/#faq', label: 'FAQ' },
    ],
  },
  {
    title: 'Voxly',
    links: [
      { href: '/about', label: 'About us' },
      { href: '/blog', label: 'Blog' },
      { href: '/contact', label: 'Contact' },
    ],
  },
  {
    title: 'Safety & legal',
    links: [
      { href: '/safety', label: 'Safety center' },
      { href: '/safety#guidelines', label: 'Community guidelines' },
      { href: '/privacy', label: 'Privacy policy' },
      { href: '/terms', label: 'Terms of use' },
    ],
  },
]
