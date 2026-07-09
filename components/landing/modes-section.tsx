import Link from 'next/link'
import { Mic, MessageSquare, ImageIcon, SkipForward } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function ModesSection() {
  return (
    <section id="modes" className="mx-auto max-w-6xl px-4 py-16 md:py-24">
      <div className="mb-12 flex flex-col items-center gap-3 text-center">
        <h2 className="text-balance text-3xl font-bold tracking-tight md:text-4xl">
          Two ways to meet someone new
        </h2>
        <p className="max-w-xl text-pretty leading-relaxed text-muted-foreground">
          Feeling chatty? Jump on a voice call. Prefer typing? Text chat has you covered. Switch
          anytime.
        </p>
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        {/* Voice card */}
        <div className="flex flex-col gap-6 rounded-2xl border border-border bg-card p-6 md:p-8">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary/15">
              <Mic className="size-5 text-primary" aria-hidden="true" />
            </span>
            <h3 className="text-xl font-bold">Random Voice Chat</h3>
          </div>
          <p className="leading-relaxed text-muted-foreground">
            Real-time voice calls with strangers, no camera and no pressure. Hear a real human
            voice, practice a language, or vent about your day. One tap to skip to the next
            person.
          </p>
          <div className="flex flex-col gap-3 rounded-xl bg-background p-4" aria-hidden="true">
            <div className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-full bg-primary/20 text-sm font-semibold text-primary">
                SF
              </span>
              <div className="flex h-8 flex-1 items-center gap-1">
                {[3, 6, 9, 5, 8, 4, 7, 9, 6, 3, 5, 8, 6, 4, 7, 5, 9, 6, 4, 3].map((h, i) => (
                  <span
                    key={i}
                    className="w-1 rounded-full bg-primary/60"
                    style={{ height: `${h * 3}px` }}
                  />
                ))}
              </div>
              <span className="text-xs text-muted-foreground">02:41</span>
            </div>
          </div>
          <Button asChild className="gap-2 font-semibold">
            <Link href="/chat?mode=voice">
              <Mic className="size-4" aria-hidden="true" />
              Try Voice Chat
            </Link>
          </Button>
        </div>
        {/* Text card */}
        <div className="flex flex-col gap-6 rounded-2xl border border-border bg-card p-6 md:p-8">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-accent/15">
              <MessageSquare className="size-5 text-accent" aria-hidden="true" />
            </span>
            <h3 className="text-xl font-bold">Random Text Chat</h3>
          </div>
          <p className="leading-relaxed text-muted-foreground">
            Classic stranger chat, reimagined. Instant matching, typing indicators, and safe
            image sharing. Stay as long as the conversation is good, skip when it&apos;s not.
          </p>
          <div className="flex flex-col gap-2 rounded-xl bg-background p-4" aria-hidden="true">
            <div className="max-w-[75%] self-start rounded-2xl rounded-bl-sm bg-secondary px-3 py-2 text-sm">
              hey! where are you from?
            </div>
            <div className="max-w-[75%] self-end rounded-2xl rounded-br-sm bg-primary px-3 py-2 text-sm text-primary-foreground">
              Brazil! you? i love your music taste btw
            </div>
            <div className="flex items-center gap-1 self-start px-2 text-muted-foreground">
              <span className="size-1.5 animate-bounce rounded-full bg-current" />
              <span className="size-1.5 animate-bounce rounded-full bg-current [animation-delay:120ms]" />
              <span className="size-1.5 animate-bounce rounded-full bg-current [animation-delay:240ms]" />
            </div>
          </div>
          <Button asChild variant="secondary" className="gap-2 font-semibold">
            <Link href="/chat?mode=text">
              <MessageSquare className="size-4" aria-hidden="true" />
              Try Text Chat
            </Link>
          </Button>
        </div>
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
          <ImageIcon className="size-4 shrink-0 text-accent" aria-hidden="true" />
          Share images safely inside any chat, even during a voice call.
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
          <SkipForward className="size-4 shrink-0 text-accent" aria-hidden="true" />
          Not vibing? Hit skip and get matched with someone new in seconds.
        </div>
      </div>
    </section>
  )
}
