import type { Metadata } from 'next'
import Link from 'next/link'
import {
  ArrowRight,
  BadgeCheck,
  Ban,
  Check,
  EyeOff,
  Flag,
  Link2Off,
  MicOff,
  Phone,
  ShieldCheck,
  Wifi,
} from 'lucide-react'
import { OnlineCounter } from '@/components/online-counter'
import { Faq, type FaqItem } from '@/components/site/faq'
import { PhoneMock } from '@/components/site/phone-mock'
import { ButtonLink, Container, Scribble, SectionHeading } from '@/components/site/ui'

export const metadata: Metadata = {
  alternates: { canonical: '/' },
}

const TAGS = [
  'cricket',
  'music',
  'english practice',
  'anime',
  'bollywood',
  'coding',
  'k-pop',
  'exam stress',
  'football',
  'travel',
  'late-night talks',
  'movies',
  'gaming',
  'poetry',
  'startups',
  'chai over coffee',
  'memes',
  'books',
]

const FAQS: FaqItem[] = [
  {
    q: 'Is Voxly really free?',
    a: 'Yes. Voice chat, text chat, photos, interest matching, the gender and country filters, friends and friend calls are all free to use.',
  },
  {
    q: 'Do I need to create an account?',
    a: 'No. You get a random name (change it any time) and can start talking straight away. Your identity lives in your browser. To use it on another phone or laptop, link the new device with a one-time code from Settings.',
  },
  {
    q: 'Is my voice recorded?',
    a: 'Never. Calls go straight between the two browsers whenever possible, and they are encrypted. When a direct path is not possible, the call passes through our relay server still encrypted, so we cannot listen in either. Random text chats are never stored.',
  },
  {
    q: 'Why does it sometimes take a few seconds to connect?',
    a: 'Two reasons. If you added interests, Voxly first waits a few seconds for someone who shares one. After that, the call needs a moment to find the best route between two devices. If you want the fastest possible match, remove your interests.',
  },
  {
    q: 'Can I talk to the same person again?',
    a: 'Yes. Tap Add friend during the chat. If they add you too, you are friends: you can message each other and call whenever you are both online.',
  },
  {
    q: 'What if someone is rude or creepy?',
    a: 'Tap Next to leave instantly, or Report. Reporting also blocks them, so you will never be matched with them again. People reported by several different users are banned automatically.',
  },
  {
    q: 'Can I choose who I talk to?',
    a: 'Add interests to meet people like you, choose whether to talk to everyone, women or men, and include or skip countries. Gender is self-declared, so treat that filter as a preference, not a promise.',
  },
  {
    q: 'Does it work on my phone?',
    a: 'Yes, in Chrome, Safari or any modern browser. There is nothing to install. Just allow the microphone when your browser asks.',
  },
]

export default function HomePage() {
  return (
    <>
      <Hero />
      <InterestStrip />
      <HowItWorks />
      <Features />
      <SafetyBand />
      <Friends />
      <FaqSection />
      <FinalCta />
    </>
  )
}

/* ------------------------------------------------------------------ */

function Hero() {
  return (
    <section className="relative -mt-16 overflow-hidden pt-16">
      <div className="dot-grid pointer-events-none absolute inset-0" aria-hidden="true" />
      <div
        className="pointer-events-none absolute -top-48 left-1/2 h-[40rem] w-[68rem] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(68_102_242/0.3),transparent)]"
        aria-hidden="true"
      />
      <Container className="relative grid items-center gap-16 pb-20 pt-10 sm:pt-16 lg:grid-cols-[1.12fr_0.88fr] lg:gap-10 lg:pb-28 lg:pt-20">
        <div>
          <OnlineCounter className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 text-sm font-medium text-muted-foreground shadow-soft" />
          <h1 className="mt-6 text-[3.05rem] font-extrabold leading-[0.98] tracking-[-0.035em] sm:text-7xl lg:text-[5.25rem]">
            Talk to someone new.{' '}
            <span className="relative inline-block whitespace-nowrap text-brand">
              Out loud.
              <Scribble />
            </span>
          </h1>
          <p className="mt-7 max-w-xl text-lg leading-relaxed text-muted-foreground sm:text-xl">
            Voxly puts you on a voice call with a random person in seconds. No camera, no sign-up, no phone
            number. Just two people and a conversation that could go anywhere.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/chat?mode=voice&go=1" size="lg" variant="sun">
              <Phone aria-hidden="true" />
              Start a voice chat
            </ButtonLink>
            <ButtonLink href="/chat?mode=text&go=1" size="lg" variant="secondary">
              Text chat instead
              <ArrowRight aria-hidden="true" />
            </ButtonLink>
          </div>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-muted-foreground">
            One tap and you are in a call. By starting, you confirm you are 18+ and agree to our{' '}
            <Link href="/safety#guidelines" className="font-medium text-foreground underline-offset-4 hover:underline">
              community guidelines
            </Link>
            .
          </p>
          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium text-muted-foreground">
            {['Free to use', 'Adults only (18+)', 'Works in your phone browser'].map((t) => (
              <li key={t} className="flex items-center gap-1.5">
                <Check className="size-4 text-success" strokeWidth={2.75} aria-hidden="true" />
                {t}
              </li>
            ))}
          </ul>
        </div>
        <PhoneMock />
      </Container>
    </section>
  )
}

function InterestStrip() {
  const row = (hidden: boolean) => (
    <ul className="flex shrink-0 gap-3 pr-3" aria-hidden={hidden || undefined}>
      {TAGS.map((t) => (
        <li
          key={t}
          className="whitespace-nowrap rounded-full border border-border bg-background px-4 py-1.5 text-sm font-medium text-muted-foreground"
        >
          <span className="text-brand">#</span>
          {t}
        </li>
      ))}
    </ul>
  )
  return (
    <section aria-label="Things people chat about" className="overflow-hidden border-y border-border/80 bg-card py-4">
      <div className="vox-marquee flex w-max">
        {row(false)}
        {row(true)}
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */

function HowItWorks() {
  const steps = [
    {
      title: 'Tell us what you’re into',
      body: 'Add a few interests like #cricket or #anime, choose who you’d like to talk to, and pick countries if you care. Or skip all of it.',
      art: (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            {[
              ['cricket', true],
              ['anime', false],
              ['music', true],
            ].map(([t, on]) => (
              <span
                key={String(t)}
                className={
                  on
                    ? 'rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground'
                    : 'rounded-full border border-border bg-background px-3 py-1 text-xs font-semibold text-muted-foreground'
                }
              >
                #{t}
              </span>
            ))}
            <span className="rounded-full border border-dashed border-primary/40 px-3 py-1 text-xs font-semibold text-brand">
              + add
            </span>
          </div>
          <div className="grid grid-cols-3 rounded-full bg-muted p-1 text-center text-xs font-semibold">
            <span className="rounded-full bg-card py-1.5 text-foreground shadow-soft">Everyone</span>
            <span className="py-1.5 text-muted-foreground">Women</span>
            <span className="py-1.5 text-muted-foreground">Men</span>
          </div>
        </div>
      ),
    },
    {
      title: 'Get matched',
      body: 'We look for someone who shares an interest first. If nobody’s around, you meet someone new from anywhere in the world.',
      art: (
        <div className="relative flex h-full items-center justify-center">
          <span className="absolute size-28 rounded-full border border-primary/15" />
          <span className="absolute size-20 rounded-full border border-primary/25" />
          <span className="absolute size-12 animate-ping rounded-full bg-primary/10 motion-reduce:hidden" />
          <span className="relative flex size-11 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground shadow-soft">
            You
          </span>
          <span className="absolute left-[16%] top-1 flex size-8 items-center justify-center rounded-full bg-sun text-xs font-bold text-navy">
            A
          </span>
          <span className="absolute bottom-1 right-[18%] flex size-8 items-center justify-center rounded-full bg-success text-xs font-bold text-navy">
            R
          </span>
        </div>
      ),
    },
    {
      title: 'Talk, skip or stay friends',
      body: 'Not clicking? Hit Next and meet someone else. Great conversation? Add each other as friends and call again later.',
      art: (
        <div className="flex h-full flex-col justify-center gap-2.5">
          <div className="flex items-center justify-between rounded-2xl border border-border bg-background px-3 py-2 text-xs font-semibold">
            <span className="text-muted-foreground">Not vibing</span>
            <span className="rounded-full bg-foreground px-3 py-1 text-background">Next →</span>
          </div>
          <div className="flex items-center justify-between rounded-2xl border border-primary/30 bg-secondary px-3 py-2 text-xs font-semibold">
            <span className="text-secondary-foreground">Great chat</span>
            <span className="rounded-full bg-primary px-3 py-1 text-primary-foreground">Add friend</span>
          </div>
        </div>
      ),
    },
  ]
  return (
    <section id="how-it-works" className="scroll-mt-20 py-20 sm:py-28">
      <Container>
        <SectionHeading
          eyebrow="How it works"
          title="Three taps from hello."
          intro="No profile to build and no feed to scroll. This is the whole thing:"
        />
        <ol className="mt-14 grid gap-5 md:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.title} className="flex flex-col rounded-3xl border border-border bg-card p-6 shadow-soft sm:p-7">
              <div className="flex items-start justify-between">
                <span className="font-heading text-5xl font-extrabold leading-none tracking-tighter text-brand/20">
                  {String(i + 1).padStart(2, '0')}
                </span>
              </div>
              <div className="mt-6 h-28" aria-hidden="true">
                {s.art}
              </div>
              <h3 className="mt-7 text-xl font-bold">{s.title}</h3>
              <p className="mt-2 leading-relaxed text-muted-foreground">{s.body}</p>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  )
}

/* ------------------------------------------------------------------ */

function BentoCard({
  title,
  body,
  art,
  className = '',
}: {
  title: string
  body: string
  art: React.ReactNode
  className?: string
}) {
  return (
    <div className={`flex flex-col overflow-hidden rounded-3xl border border-border bg-card p-6 shadow-soft sm:p-7 ${className}`}>
      <div className="min-h-32 flex-1" aria-hidden="true">
        {art}
      </div>
      <h3 className="mt-6 text-xl font-bold">{title}</h3>
      <p className="mt-2 leading-relaxed text-muted-foreground">{body}</p>
    </div>
  )
}

function Features() {
  return (
    <section className="bg-[linear-gradient(to_bottom,transparent,rgb(27_37_82/0.45)_30%,transparent)] py-20 sm:py-28">
      <Container>
        <SectionHeading
          eyebrow="Why it feels different"
          title="Made for real conversations, not endless swiping."
          intro="The small things that decide whether a call with a stranger is fun or frustrating. We sweated them so you don’t have to."
        />

        <div className="mt-14 grid gap-5 lg:grid-cols-6">
          <BentoCard
            className="lg:col-span-4"
            title="Calls that survive bad networks"
            body="Lift goes out of range, Wi-Fi switches to mobile data, or you refresh the page by mistake? Voxly reconnects on its own and puts you back in the same call."
            art={
              <div className="flex h-full flex-col justify-center gap-5 rounded-2xl bg-[linear-gradient(135deg,#1a2452,#0f1634)] p-5 ring-1 ring-white/5">
                <div className="flex items-center gap-3 text-xs font-semibold">
                  <span className="flex items-center gap-1.5 rounded-full bg-card px-3 py-1.5 text-foreground shadow-soft">
                    <Wifi className="size-3.5 text-brand" /> Wi-Fi
                  </span>
                  <span className="h-px flex-1 border-t-2 border-dashed border-destructive/40" />
                  <span className="rounded-full bg-destructive/10 px-3 py-1.5 text-destructive">signal lost</span>
                  <span className="hidden h-px flex-1 border-t-2 border-dashed border-primary/30 sm:block" />
                  <span className="hidden items-center gap-1.5 rounded-full bg-card px-3 py-1.5 text-foreground shadow-soft sm:flex">
                    <span className="flex items-end gap-px">
                      <span className="h-1.5 w-[3px] rounded-sm bg-primary" />
                      <span className="h-2 w-[3px] rounded-sm bg-primary" />
                      <span className="h-2.5 w-[3px] rounded-sm bg-primary" />
                    </span>
                    4G
                  </span>
                </div>
                <div className="flex items-center gap-3 rounded-2xl bg-card p-3 shadow-soft">
                  <span className="flex size-10 items-center justify-center rounded-full bg-sun font-heading font-extrabold text-navy">
                    K
                  </span>
                  <div className="flex-1">
                    <p className="text-sm font-semibold">Kabir</p>
                    <p className="text-xs text-muted-foreground">Reconnected · same call</p>
                  </div>
                  <span className="flex items-center gap-1 rounded-full bg-success/12 px-2.5 py-1 text-xs font-semibold text-success">
                    <Check className="size-3.5" strokeWidth={3} /> Back
                  </span>
                </div>
              </div>
            }
          />
          <BentoCard
            className="lg:col-span-2"
            title="Interests come first"
            body="Shared interests get matched first, so the first minute isn’t just “hi… hello… so…”"
            art={
              <div className="flex h-full flex-col justify-center gap-3">
                {[
                  { who: 'You', tags: ['coding', 'k-pop', 'travel'] },
                  { who: 'Aisha', tags: ['football', 'k-pop', 'poetry'] },
                ].map((row) => (
                  <div key={row.who} className="flex items-center gap-2">
                    <span className="w-12 shrink-0 text-xs font-semibold text-muted-foreground">{row.who}</span>
                    <div className="flex flex-wrap gap-1.5">
                      {row.tags.map((t) => (
                        <span
                          key={t}
                          className={
                            t === 'k-pop'
                              ? 'rounded-full bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground shadow-soft'
                              : 'rounded-full border border-border px-2.5 py-1 text-xs font-medium text-muted-foreground'
                          }
                        >
                          #{t}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
                <span className="ml-14 inline-flex w-fit items-center gap-1.5 rounded-full bg-sun/15 px-2.5 py-1 text-xs font-semibold text-sun">
                  <Check className="size-3.5" strokeWidth={3} /> matched on #k-pop
                </span>
              </div>
            }
          />
          <BentoCard
            className="lg:col-span-2"
            title="You choose who you meet"
            body="Everyone, women or men. Include or skip countries. Change it any time between chats."
            art={
              <div className="flex h-full flex-col justify-center gap-3">
                <div className="grid grid-cols-3 rounded-full bg-muted p-1 text-center text-xs font-semibold">
                  <span className="py-1.5 text-muted-foreground">Everyone</span>
                  <span className="rounded-full bg-card py-1.5 text-foreground shadow-soft">Women</span>
                  <span className="py-1.5 text-muted-foreground">Men</span>
                </div>
                <div className="flex flex-wrap gap-2 text-xs font-semibold">
                  <span className="rounded-full bg-secondary px-3 py-1 text-secondary-foreground">India ✓</span>
                  <span className="rounded-full bg-secondary px-3 py-1 text-secondary-foreground">Nepal ✓</span>
                  <span className="rounded-full border border-dashed border-border px-3 py-1 text-muted-foreground">
                    skip: none
                  </span>
                </div>
              </div>
            }
          />
          <BentoCard
            className="lg:col-span-2"
            title="Text and photos, too"
            body="Prefer typing? Text chat works the same way. Photos you share are deleted from our server after two hours."
            art={
              <div className="flex h-full flex-col justify-center gap-2 text-sm">
                <span className="max-w-[80%] self-start rounded-2xl rounded-bl-md bg-muted px-3 py-2">
                  show me your city!
                </span>
                <span className="relative flex h-16 w-28 items-end self-end overflow-hidden rounded-2xl rounded-br-md bg-[linear-gradient(160deg,oklch(0.75_0.12_230),oklch(0.55_0.215_264)_60%,oklch(0.83_0.15_78))] p-1.5">
                  <span className="rounded-full bg-navy/70 px-2 py-0.5 text-[0.65rem] font-semibold text-white">
                    gone in 2h
                  </span>
                </span>
              </div>
            }
          />
          <BentoCard
            className="lg:col-span-2"
            title="A game for awkward silences"
            body="Run out of things to say? Challenge your partner to tic-tac-toe without leaving the chat."
            art={
              <div className="flex h-full items-center justify-center">
                <div className="grid grid-cols-3 gap-1.5">
                  {['X', 'O', '', '', 'X', 'O', '', '', 'X'].map((c, i) => (
                    <span
                      key={i}
                      className={`flex size-9 items-center justify-center rounded-lg font-heading text-lg font-extrabold ${
                        c === 'X' ? 'bg-primary text-primary-foreground' : c === 'O' ? 'bg-sun text-navy' : 'bg-muted'
                      }`}
                    >
                      {c}
                    </span>
                  ))}
                </div>
              </div>
            }
          />
          <div className="flex flex-col gap-6 rounded-3xl border border-border bg-card p-6 shadow-soft sm:p-7 lg:col-span-6 lg:flex-row lg:items-center lg:justify-between lg:gap-12">
            <div className="max-w-xl">
              <h3 className="text-xl font-bold">Nothing to install</h3>
              <p className="mt-2 leading-relaxed text-muted-foreground">
                Voxly runs in Chrome, Safari, Edge, Firefox or Samsung Internet, on your phone or your laptop. Open the
                site, allow the mic, talk.
              </p>
            </div>
            <ul className="flex flex-wrap gap-2 lg:max-w-md lg:justify-end" aria-label="Supported browsers">
              {['Chrome', 'Safari', 'Edge', 'Firefox', 'Samsung Internet'].map((b) => (
                <li
                  key={b}
                  className="flex items-center gap-2 whitespace-nowrap rounded-full border border-border bg-background px-3.5 py-1.5 text-sm font-medium"
                >
                  <span className="size-2 rounded-full bg-success" aria-hidden="true" />
                  {b}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Container>
    </section>
  )
}

/* ------------------------------------------------------------------ */

function SafetyBand() {
  const items = [
    { Icon: BadgeCheck, title: 'Adults only', body: 'Everyone confirms they are 18 or older before their first chat.' },
    {
      Icon: EyeOff,
      title: 'Anonymous by design',
      body: 'A random name, no phone number, no email. Strangers never see your account ID.',
    },
    { Icon: Ban, title: 'One tap to leave', body: 'Next, block or report instantly. Blocked people never match with you again.' },
    {
      Icon: Flag,
      title: 'Reports have teeth',
      body: 'When several different people report someone, they are banned automatically: a day, then a week, then a month.',
    },
    {
      Icon: Link2Off,
      title: 'No links from strangers',
      body: 'Links are blocked in random chats, which stops most spam and scams before they start.',
    },
    { Icon: MicOff, title: 'Nothing recorded', body: 'Voice is never recorded and random chats are never stored.' },
  ]
  return (
    <section className="relative overflow-hidden bg-navy py-20 text-navy-foreground sm:py-28">
      <div
        className="pointer-events-none absolute -left-40 top-0 size-[36rem] rounded-full bg-primary/25 blur-[120px]"
        aria-hidden="true"
      />
      <Container className="relative">
        <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div>
            <SectionHeading
              tone="dark"
              eyebrow="Safety"
              title="Safe by default, not by setting."
              intro="Talking to strangers should feel exciting, not risky. These protections are always on, for everyone, for free."
            />
            <ButtonLink href="/safety" variant="light" className="mt-8">
              <ShieldCheck aria-hidden="true" />
              Visit the safety center
            </ButtonLink>
          </div>
          <ul className="grid gap-x-8 gap-y-9 sm:grid-cols-2">
            {items.map(({ Icon, title, body }) => (
              <li key={title}>
                <span className="flex size-11 items-center justify-center rounded-2xl bg-white/[0.08] text-sun ring-1 ring-white/10">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-heading text-lg font-bold text-white">{title}</h3>
                <p className="mt-1.5 leading-relaxed text-navy-foreground/70">{body}</p>
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  )
}

/* ------------------------------------------------------------------ */

function Friends() {
  const friends = [
    { name: 'Meera', where: 'Pune', online: true, color: 'bg-sun text-navy' },
    { name: 'Kabir', where: 'Delhi', online: true, color: 'bg-primary text-primary-foreground' },
    { name: 'Zoya', where: 'Dubai', online: false, color: 'bg-success text-navy' },
  ]
  return (
    <section className="py-20 sm:py-28">
      <Container className="grid items-center gap-14 lg:grid-cols-2 lg:gap-20">
        <div className="order-2 lg:order-1" aria-hidden="true">
          <div className="relative mx-auto max-w-md">
            <div className="rounded-3xl border border-border bg-card p-5 shadow-lift">
              <div className="flex items-center justify-between">
                <p className="font-heading text-lg font-bold">Friends</p>
                <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-secondary-foreground">
                  2 online
                </span>
              </div>
              <ul className="mt-4 space-y-2">
                {friends.map((f) => (
                  <li key={f.name} className="flex items-center gap-3 rounded-2xl px-2 py-2 hover:bg-muted/60">
                    <span className="relative">
                      <span className={`flex size-11 items-center justify-center rounded-full font-heading font-extrabold ${f.color}`}>
                        {f.name[0]}
                      </span>
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full border-2 border-card ${
                          f.online ? 'bg-success' : 'bg-muted-foreground/40'
                        }`}
                      />
                    </span>
                    <span className="flex-1">
                      <span className="block font-semibold">{f.name}</span>
                      <span className="text-sm text-muted-foreground">
                        {f.online ? 'Online' : 'Last seen 2h ago'} · {f.where}
                      </span>
                    </span>
                    <span
                      className={`flex size-10 items-center justify-center rounded-full ${
                        f.online ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      <Phone className="size-4" />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="absolute -bottom-6 -right-3 flex items-center gap-3 rounded-2xl bg-navy py-3 pl-3 pr-5 text-white shadow-lift ring-1 ring-white/10 sm:-right-8">
              <span className="flex size-10 items-center justify-center rounded-full bg-primary font-heading font-extrabold">
                K
              </span>
              <span className="text-sm leading-tight">
                <span className="block font-semibold">Kabir is calling…</span>
                <span className="text-white/60">Voice call</span>
              </span>
            </div>
          </div>
        </div>

        <div className="order-1 lg:order-2">
          <SectionHeading
            eyebrow="Friends"
            title="Strangers on Monday. Friends by Friday."
            intro="Some conversations deserve a second round. Tap Add friend during a chat; if they add you too, you’re connected."
          />
          <ul className="mt-8 space-y-4">
            {[
              'Message each other any time. Messages wait up to 14 days for your friend to come online.',
              'See who’s online and call them directly, no random matching needed.',
              'Switching phones? Link your new device with a one-time code and keep your friends.',
            ].map((t) => (
              <li key={t} className="flex gap-3">
                <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/12 text-brand">
                  <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
                </span>
                <span className="leading-relaxed text-foreground/85">{t}</span>
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  )
}

/* ------------------------------------------------------------------ */

function FaqSection() {
  return (
    <section id="faq" className="scroll-mt-20 border-t border-border/70 py-20 sm:py-28">
      <Container className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <div>
          <SectionHeading eyebrow="FAQ" title="Questions people ask before their first call." />
          <p className="mt-6 leading-relaxed text-muted-foreground">
            Something else on your mind?{' '}
            <Link href="/contact" className="font-semibold text-brand underline-offset-4 hover:underline">
              Send us a message
            </Link>
            .
          </p>
        </div>
        <Faq items={FAQS} />
      </Container>
    </section>
  )
}

function FinalCta() {
  return (
    <section className="pb-20 sm:pb-28">
      <Container>
        <div className="relative overflow-hidden rounded-[2.5rem] bg-[linear-gradient(140deg,#4f6ff7_0%,#3550d8_45%,#1c2a85_100%)] px-6 py-14 text-center text-primary-foreground shadow-glow sm:px-12 sm:py-20">
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.18] [background-image:radial-gradient(circle_at_1px_1px,white_1px,transparent_0)] [background-size:20px_20px]"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -left-24 -top-24 size-96 rounded-full bg-white/15 blur-3xl"
            aria-hidden="true"
          />
          <div className="relative">
            <OnlineCounter className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1.5 text-sm font-medium text-white ring-1 ring-white/20" />
            <h2 className="mx-auto mt-6 max-w-2xl text-4xl font-extrabold leading-[1.02] tracking-[-0.035em] text-white sm:text-6xl">
              Someone, somewhere, is up for a chat.
            </h2>
            <p className="mx-auto mt-5 max-w-md text-lg text-white/80">Say hi. Worst case, you hit Next.</p>
            <ButtonLink href="/chat?mode=voice&go=1" size="lg" variant="sun" className="mt-9">
              <Phone aria-hidden="true" />
              Start a voice chat
            </ButtonLink>
            <p className="mx-auto mt-4 max-w-sm text-sm text-white/70">For adults only (18+). Voice is never recorded.</p>
          </div>
        </div>
      </Container>
    </section>
  )
}
