'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { ArrowRight, Menu, Mic, X } from 'lucide-react'
import { Logo } from '@/components/brand/logo'
import { OnlineCounter } from '@/components/online-counter'
import { NAV_LINKS } from '@/lib/site'
import { cn } from '@/lib/utils'
import { buttonClass } from './ui'

function isActive(pathname: string, href: string) {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(href + '/')
}

export function Navbar() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Close the mobile menu after navigating.
  useEffect(() => setOpen(false), [pathname])

  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <header
      className={cn(
        'sticky top-0 z-50 transition-[background-color,box-shadow,border-color] duration-300',
        scrolled || open
          ? 'border-b border-border/80 bg-background/85 shadow-[0_1px_0_rgb(14_23_48/0.02)] backdrop-blur-md'
          : 'border-b border-transparent bg-background/0',
      )}
    >
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="rounded-lg text-foreground" aria-label="Voxly home">
          <Logo markClassName="size-8" />
        </Link>

        <nav aria-label="Main" className="hidden md:block">
          <ul className="flex items-center gap-1 rounded-full border border-border/80 bg-card/70 p-1 shadow-soft backdrop-blur">
            {NAV_LINKS.map((link) => {
              const active = isActive(pathname, link.href)
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'block rounded-full px-4 py-1.5 text-[0.92rem] font-medium transition-colors',
                      active ? 'bg-secondary text-secondary-foreground' : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {link.label}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>

        <div className="flex items-center gap-3">
          <OnlineCounter className="hidden items-center gap-2 text-sm font-medium text-muted-foreground lg:flex" />
          <Link href="/chat" className={buttonClass('primary', 'md', 'hidden h-10 px-4 sm:inline-flex')}>
            <Mic aria-hidden="true" />
            Start talking
          </Link>
          <button
            type="button"
            className="flex size-10 items-center justify-center rounded-full border border-border bg-card text-foreground md:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {open && (
        <div id="mobile-menu" className="h-[calc(100dvh-4rem)] overflow-y-auto border-t border-border/80 bg-background md:hidden">
          <nav aria-label="Mobile" className="px-4 pb-10 pt-4">
            <ul className="divide-y divide-border/80">
              {NAV_LINKS.map((link) => {
                const active = isActive(pathname, link.href)
                return (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      aria-current={active ? 'page' : undefined}
                      className="flex items-center justify-between py-4 font-heading text-2xl font-bold tracking-tight"
                    >
                      <span className={active ? 'text-primary' : 'text-foreground'}>{link.label}</span>
                      <ArrowRight className="size-5 text-muted-foreground" aria-hidden="true" />
                    </Link>
                  </li>
                )
              })}
            </ul>
            <div className="mt-8 rounded-3xl bg-navy p-6 text-navy-foreground">
              <OnlineCounter className="flex items-center gap-2 text-sm font-medium text-navy-foreground/80" />
              <p className="mt-3 font-heading text-xl font-bold text-white">Someone is up for a chat right now.</p>
              <Link href="/chat" className={buttonClass('primary', 'lg', 'mt-5 w-full')}>
                <Mic aria-hidden="true" />
                Start talking
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  )
}
