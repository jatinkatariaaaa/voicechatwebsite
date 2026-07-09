import Link from 'next/link'
import { Mic, MessageSquare, ImageIcon, SkipForward, ArrowRight } from 'lucide-react'

export function ModesSection() {
  return (
    <section id="modes" className="border-b border-foreground/20">
      <div className="mx-auto max-w-7xl px-4 py-16 md:px-8 md:py-24">
        <div className="mb-10 flex flex-col gap-2 md:mb-14">
          <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
            [ 01 — Chat modes ]
          </p>
          <h2 className="text-balance font-heading text-4xl font-black uppercase tracking-tight md:text-6xl">
            Two ways to
            <br />
            <span className="text-primary">meet someone.</span>
          </h2>
        </div>

        <div className="grid border-l border-t border-foreground/20 md:grid-cols-2">
          {/* Voice card */}
          <div className="flex flex-col gap-6 border-b border-r border-foreground/20 bg-card p-6 md:p-10">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
                Mode / 01
              </span>
              <Mic className="size-5 text-primary" aria-hidden="true" />
            </div>
            <h3 className="font-heading text-2xl font-black uppercase tracking-tight md:text-3xl">
              Random voice chat
            </h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Real-time voice calls with strangers — no camera, no pressure. Hear a real human
              voice, practice a language, or vent about your day. One tap to skip to the next
              person.
            </p>
            <div
              className="flex items-center gap-3 border border-foreground/20 bg-background p-4"
              aria-hidden="true"
            >
              <span className="flex size-9 items-center justify-center bg-primary font-mono text-xs font-semibold text-primary-foreground">
                SF
              </span>
              <div className="flex h-8 flex-1 items-center gap-1">
                {[3, 6, 9, 5, 8, 4, 7, 9, 6, 3, 5, 8, 6, 4, 7, 5, 9, 6, 4, 3].map((h, i) => (
                  <span key={i} className="w-1 bg-primary" style={{ height: `${h * 3}px` }} />
                ))}
              </div>
              <span className="font-mono text-xs text-muted-foreground">02:41</span>
            </div>
            <Link
              href="/chat?mode=voice"
              className="group mt-auto flex h-12 items-center justify-between border border-primary bg-primary px-5 font-mono text-sm font-semibold uppercase tracking-widest text-primary-foreground transition-colors hover:bg-card hover:text-primary"
            >
              Try voice chat
              <ArrowRight
                className="size-4 transition-transform group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
          </div>

          {/* Text card */}
          <div className="flex flex-col gap-6 border-b border-r border-foreground/20 bg-card p-6 md:p-10">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
                Mode / 02
              </span>
              <MessageSquare className="size-5 text-primary" aria-hidden="true" />
            </div>
            <h3 className="font-heading text-2xl font-black uppercase tracking-tight md:text-3xl">
              Random text chat
            </h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Classic stranger chat, reimagined. Instant matching, typing indicators, and safe
              image sharing. Stay as long as the conversation is good, skip when it&apos;s not.
            </p>
            <div
              className="flex flex-col gap-2 border border-foreground/20 bg-background p-4"
              aria-hidden="true"
            >
              <div className="max-w-[75%] self-start border border-foreground/20 bg-card px-3 py-2 text-sm">
                hey! where are you from?
              </div>
              <div className="max-w-[75%] self-end bg-primary px-3 py-2 text-sm text-primary-foreground">
                Brazil! you? i love your music taste btw
              </div>
              <div className="flex items-center gap-1 self-start px-1 text-muted-foreground">
                <span className="size-1.5 animate-bounce rounded-full bg-current" />
                <span className="size-1.5 animate-bounce rounded-full bg-current [animation-delay:120ms]" />
                <span className="size-1.5 animate-bounce rounded-full bg-current [animation-delay:240ms]" />
              </div>
            </div>
            <Link
              href="/chat?mode=text"
              className="group mt-auto flex h-12 items-center justify-between border border-foreground px-5 font-mono text-sm font-semibold uppercase tracking-widest text-foreground transition-colors hover:bg-foreground hover:text-background"
            >
              Try text chat
              <ArrowRight
                className="size-4 transition-transform group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
          </div>

          {/* Bottom strip */}
          <div className="flex items-center gap-3 border-b border-r border-foreground/20 px-6 py-4">
            <ImageIcon className="size-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
              Share images safely inside any chat — even during a voice call
            </span>
          </div>
          <div className="flex items-center gap-3 border-b border-r border-foreground/20 px-6 py-4">
            <SkipForward className="size-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
              Not vibing? Skip and match with someone new in seconds
            </span>
          </div>
        </div>
      </div>
    </section>
  )
}
