import Link from 'next/link'
import { Mic, MessageSquare, ArrowRight } from 'lucide-react'

export function Hero() {
  return (
    <section className="border-b border-foreground/20">
      <div className="mx-auto max-w-7xl px-4 pb-16 pt-12 md:px-8 md:pb-24 md:pt-20">
        <p className="mb-6 font-mono text-xs uppercase tracking-widest text-muted-foreground">
          [ Anonymous voice &amp; text chat ]
        </p>
        <h1 className="text-balance font-heading text-[13vw] font-black uppercase leading-[0.9] tracking-tighter text-primary md:text-8xl lg:text-9xl">
          Talk to
          <br />
          strangers.
        </h1>
        <div className="mt-10 grid gap-10 md:grid-cols-12 md:gap-8">
          <div className="md:col-span-5">
            <p className="max-w-md font-mono text-sm uppercase leading-relaxed tracking-wide text-foreground">
              Voxly connects you with someone new anywhere in the world for a live voice call or
              text chat. Anonymous. Free. No account.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/chat?mode=voice"
                className="group flex h-12 items-center justify-between gap-4 border border-primary bg-primary px-5 font-mono text-sm font-semibold uppercase tracking-widest text-primary-foreground transition-colors hover:bg-background hover:text-primary"
              >
                <span className="flex items-center gap-2">
                  <Mic className="size-4" aria-hidden="true" />
                  Voice chat
                </span>
                <ArrowRight
                  className="size-4 transition-transform group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </Link>
              <Link
                href="/chat?mode=text"
                className="group flex h-12 items-center justify-between gap-4 border border-foreground px-5 font-mono text-sm font-semibold uppercase tracking-widest text-foreground transition-colors hover:bg-foreground hover:text-background"
              >
                <span className="flex items-center gap-2">
                  <MessageSquare className="size-4" aria-hidden="true" />
                  Text chat
                </span>
                <ArrowRight
                  className="size-4 transition-transform group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </div>
          <div className="md:col-span-7">
            <dl className="grid grid-cols-3 border-l border-t border-foreground/20">
              <div className="border-b border-r border-foreground/20 p-4 md:p-6">
                <dt className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  Signup
                </dt>
                <dd className="mt-2 font-heading text-2xl font-black uppercase md:text-3xl">
                  None
                </dd>
              </div>
              <div className="border-b border-r border-foreground/20 p-4 md:p-6">
                <dt className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  Countries
                </dt>
                <dd className="mt-2 font-heading text-2xl font-black uppercase md:text-3xl">
                  190+
                </dd>
              </div>
              <div className="border-b border-r border-foreground/20 p-4 md:p-6">
                <dt className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  Cost
                </dt>
                <dd className="mt-2 font-heading text-2xl font-black uppercase text-primary md:text-3xl">
                  Free
                </dd>
              </div>
              <div className="col-span-3 flex items-center justify-between border-b border-r border-foreground/20 p-4 md:p-6">
                <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  Chat history stored
                </span>
                <span className="font-heading text-xl font-black uppercase">Never</span>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </section>
  )
}
