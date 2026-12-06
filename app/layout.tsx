import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Bricolage_Grotesque, Figtree } from 'next/font/google'
import { SITE } from '@/lib/site'
import './theme.css'

const bricolage = Bricolage_Grotesque({
  subsets: ['latin'],
  variable: '--font-bricolage',
  axes: ['opsz'],
  display: 'swap',
})

const figtree = Figtree({
  subsets: ['latin'],
  variable: '--font-figtree',
  display: 'swap',
})

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: SITE.title, template: '%s · Voxly' },
  description: SITE.description,
  applicationName: SITE.name,
  keywords: [
    'random voice chat',
    'talk to strangers',
    'voice chat with strangers',
    'anonymous voice chat',
    'random call app',
    'make new friends online',
    'stranger chat India',
  ],
  openGraph: {
    type: 'website',
    siteName: SITE.name,
    locale: 'en_IN',
    title: SITE.title,
    description: SITE.description,
  },
  twitter: { card: 'summary_large_image', title: SITE.title, description: SITE.description },
  formatDetection: { telephone: false },
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#f5f7fc',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={`${bricolage.variable} ${figtree.variable}`}>
      <body>
        {children}
        {/* Vercel Web Analytics only exists on Vercel; elsewhere its script 404s. */}
        {process.env.VERCEL === '1' && <Analytics />}
      </body>
    </html>
  )
}
