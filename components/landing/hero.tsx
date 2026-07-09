import Link from 'next/link'
import { Mic, MessageSquare, ShieldCheck, Globe2, UserX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { OnlineCounter } from '@/components/online-counter'

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(ellipse 60% 45% at 50% 0%, oklch(0.62 0.21 262 / 0.22), transparent)',
        }}
      />
      <div className="relative mx-auto flex max-w-4xl flex-col items-center gap-6 px-4 pb-20 pt-16 text-center md:pb-28 md:pt-24">
        <OnlineCounter className="flex items-center gap-2 rounded-full border border-border bg-card px-4 py-1.5 text-sm text-muted-foreground" />
        <h1 className="text-balance text-4xl font-bold leading-tight tracking-tight md:text-6xl">
          Talk to strangers. <span className="text-primary">Make real connections.</span>
        </h1>
        <p className="max-w-2xl text-pretty text-base leading-relaxed text-muted-foreground md:text-lg">
          Voxly instantly connects you with someone new anywhere in the world for a live voice
          call or text chat. Completely anonymous, totally free, and no account needed.
        </p>
        <div className="flex w-full flex-col items-center gap-3 sm:w-auto sm:flex-row">
          <Button asChild size="lg" className="w-full gap-2 text-base font-semibold sm:w-auto">
            <Link href="/chat?mode=voice">
              <Mic className="size-5" aria-hidden="true" />
              Start Voice Chat
            </Link>
          </Button>
          <Button
            asChild
            size="lg"
            variant="secondary"
            className="w-full gap-2 text-base font-semibold sm:w-auto"
          >
            <Link href="/chat?mode=text">
              <MessageSquare className="size-5" aria-hidden="true" />
              Start Text Chat
            </Link>
          </Button>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <UserX className="size-4 text-accent" aria-hidden="true" />
            No signup required
          </span>
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="size-4 text-accent" aria-hidden="true" />
            Anonymous & moderated
          </span>
          <span className="flex items-center gap-1.5">
            <Globe2 className="size-4 text-accent" aria-hidden="true" />
            190+ countries
          </span>
        </div>
      </div>
    </section>
  )
}
