import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { OnlineCounter } from '@/components/online-counter'

export function FinalCta() {
  return (
    <section className="border-b border-foreground/20 bg-foreground text-background">
      <div className="mx-auto max-w-7xl px-4 py-16 md:px-8 md:py-24">
        <p className="font-mono text-xs uppercase tracking-widest text-background/60">
          [ 04 — Start now ]
        </p>
        <h2 className="mt-2 text-balance font-heading text-[10vw] font-black uppercase leading-[0.95] tracking-tighter md:text-7xl lg:text-8xl">
          Your next great
          <br />
          conversation is
          <br />
          <span className="text-primary">one tap away.</span>
        </h2>
        <div className="mt-10 flex flex-col gap-6 sm:flex-row sm:items-center">
          <Link
            href="/chat"
            className="group flex h-14 w-fit items-center gap-4 bg-primary px-8 font-mono text-sm font-semibold uppercase tracking-widest text-primary-foreground transition-colors hover:bg-background hover:text-foreground"
          >
            Start chatting now
            <ArrowRight
              className="size-4 transition-transform group-hover:translate-x-1"
              aria-hidden="true"
            />
          </Link>
          <OnlineCounter className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-background/60" />
        </div>
      </div>
    </section>
  )
}

export function SiteFooter() {
  return (
    <footer className="bg-foreground text-background">
      <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 px-4 py-8 md:flex-row md:items-center md:px-8">
        <span className="font-heading text-lg font-black uppercase tracking-tight text-primary">
          Voxly
        </span>
        <p className="font-mono text-[10px] uppercase tracking-widest text-background/60">
          Be kind. Stay anonymous. Have fun.
        </p>
        <p className="font-mono text-[10px] uppercase tracking-widest text-background/60">
          &copy; {new Date().getFullYear()} Voxly — All rights reserved
        </p>
      </div>
    </footer>
  )
}
