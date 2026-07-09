import Link from 'next/link'
import { OnlineCounter } from '@/components/online-counter'

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-foreground/20 bg-background">
      <div className="mx-auto flex h-14 max-w-7xl items-stretch justify-between px-4 md:px-8">
        <Link href="/" className="flex items-center gap-3">
          <span className="font-heading text-xl font-black uppercase tracking-tight text-primary">
            Voxly
          </span>
          <span className="hidden font-mono text-[10px] uppercase tracking-widest text-muted-foreground sm:inline">
            v1.0
          </span>
        </Link>
        <nav
          className="hidden items-center gap-8 font-mono text-xs uppercase tracking-widest md:flex"
          aria-label="Main navigation"
        >
          <a href="#modes" className="text-muted-foreground transition-colors hover:text-primary">
            Modes
          </a>
          <a
            href="#features"
            className="text-muted-foreground transition-colors hover:text-primary"
          >
            Features
          </a>
          <a href="#faq" className="text-muted-foreground transition-colors hover:text-primary">
            FAQ
          </a>
        </nav>
        <div className="flex items-center gap-4">
          <OnlineCounter className="hidden items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground lg:flex" />
          <Link
            href="/chat"
            className="flex h-8 items-center border border-primary bg-primary px-4 font-mono text-xs font-semibold uppercase tracking-widest text-primary-foreground transition-colors hover:bg-background hover:text-primary"
          >
            Start
          </Link>
        </div>
      </div>
    </header>
  )
}
