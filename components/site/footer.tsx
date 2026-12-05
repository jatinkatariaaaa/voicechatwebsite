import Link from 'next/link'
import { Mic } from 'lucide-react'
import { Logo } from '@/components/brand/logo'
import { OnlineCounter } from '@/components/online-counter'
import { FOOTER_LINKS } from '@/lib/site'
import { buttonClass } from './ui'

export function Footer() {
  const year = new Date().getFullYear()
  return (
    <footer className="relative overflow-hidden bg-navy text-navy-foreground">
      <div className="mx-auto w-full max-w-6xl px-4 pt-16 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-[1.1fr_1.9fr]">
          <div>
            <Link href="/" className="inline-block rounded-lg text-white" aria-label="Voxly home">
              <Logo markClassName="size-9" cutout="var(--navy)" />
            </Link>
            <p className="mt-5 max-w-xs leading-relaxed text-navy-foreground/70">
              Random voice chat for people who would rather talk than scroll. Built in India, open to the whole world.
            </p>
            <div className="mt-6 flex flex-col items-start gap-4">
              <OnlineCounter className="flex items-center gap-2 text-sm font-medium text-navy-foreground/80" />
              <Link href="/chat" className={buttonClass('primary', 'md')}>
                <Mic aria-hidden="true" />
                Start talking
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {FOOTER_LINKS.map((col) => (
              <nav key={col.title} aria-label={col.title}>
                <h2 className="font-sans text-sm font-semibold text-white">{col.title}</h2>
                <ul className="mt-4 space-y-3">
                  {col.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="text-[0.95rem] text-navy-foreground/65 transition-colors hover:text-white"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-3 border-t border-white/10 py-6 text-sm text-navy-foreground/55 sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} Voxly. For adults (18+) only.</p>
          <p>Voice calls are never recorded.</p>
        </div>
      </div>

      {/* Oversized wordmark: decoration only. */}
      <div
        className="pointer-events-none -mb-[0.22em] select-none text-center font-heading text-[27vw] font-extrabold leading-[0.8] tracking-[-0.06em] text-white/[0.035] lg:text-[17rem]"
        aria-hidden="true"
      >
        voxly
      </div>
    </footer>
  )
}
