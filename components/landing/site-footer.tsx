import Link from 'next/link'
import { AudioLines, Mic } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function FinalCta() {
  return (
    <section className="border-t border-border bg-card/40">
      <div className="mx-auto flex max-w-4xl flex-col items-center gap-6 px-4 py-16 text-center md:py-24">
        <h2 className="text-balance text-3xl font-bold tracking-tight md:text-4xl">
          Your next great conversation is one tap away
        </h2>
        <p className="max-w-xl text-pretty leading-relaxed text-muted-foreground">
          Thousands of strangers are online right now. Say hi to one of them.
        </p>
        <Button asChild size="lg" className="gap-2 text-base font-semibold">
          <Link href="/chat">
            <Mic className="size-5" aria-hidden="true" />
            Start Chatting Now
          </Link>
        </Button>
      </div>
    </section>
  )
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-muted-foreground md:flex-row">
        <div className="flex items-center gap-2">
          <span className="flex size-6 items-center justify-center rounded-md bg-primary">
            <AudioLines className="size-4 text-primary-foreground" aria-hidden="true" />
          </span>
          <span className="font-heading font-bold text-foreground">Voxly</span>
        </div>
        <p>Be kind. Stay anonymous. Have fun.</p>
        <p>&copy; {new Date().getFullYear()} Voxly. All rights reserved.</p>
      </div>
    </footer>
  )
}
