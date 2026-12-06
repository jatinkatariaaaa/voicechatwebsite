import type { Metadata } from 'next'
import { ArrowRight, Gift, HeartHandshake, Leaf, MessagesSquare } from 'lucide-react'
import { ButtonLink, Container, PageHeader, Scribble, SectionHeading } from '@/components/site/ui'

export const metadata: Metadata = {
  title: 'About us',
  description:
    'Why we built Voxly: a free, anonymous place to have real voice conversations with new people, without feeds, followers or a camera.',
  alternates: { canonical: '/about' },
}

const PRINCIPLES = [
  {
    Icon: MessagesSquare,
    title: 'Conversation over content',
    body: 'No feed, no likes, no follower counts. The only thing on your screen is the person you are talking to.',
  },
  {
    Icon: HeartHandshake,
    title: 'Anonymous, not lawless',
    body: 'You never owe a stranger your name or your number. Everyone owes each other respect, and the rules are enforced.',
  },
  {
    Icon: Gift,
    title: 'Free means free',
    body: 'Every feature on Voxly today is free to use. No coins, no locked filters, no “pay to skip”.',
  },
  {
    Icon: Leaf,
    title: 'Light on data',
    body: 'We collect as little as we can, never record calls, and delete what we keep on a fixed schedule.',
  },
]

const FACTS = [
  { value: '0', label: 'voice calls recorded. Ever.' },
  { value: '2 hrs', label: 'before a photo shared with a stranger is deleted from our server' },
  { value: '14 days', label: 'that a message waits for your friend before it is deleted' },
  { value: '18+', label: 'the age you have to be to use Voxly, no exceptions' },
]

export default function AboutPage() {
  return (
    <>
      <PageHeader
        eyebrow="About Voxly"
        title={
          <>
            We’re betting people still{' '}
            <span className="relative inline-block whitespace-nowrap">
              like to talk.
              <Scribble />
            </span>
          </>
        }
        intro="Most of the internet is built for scrolling. Voxly is built for the opposite: a real voice on the other end, a conversation you didn’t plan, and that small thrill of “okay, so where are you from?”"
      />

      <section className="py-20 sm:py-24">
        <Container className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
          <SectionHeading eyebrow="Why voice" title="Text lets you hide. Video asks too much." />
          <div className="space-y-5 text-lg leading-relaxed text-foreground/80">
            <p>
              Voice sits right in the sweet spot. You hear the laugh, the accent, the pause before an honest answer, but
              nobody sees your face, your room or what you’re wearing at 1 a.m. It’s how many of us already talk to
              friends, so why not to someone new?
            </p>
            <p>
              The old “talk to strangers” sites showed what’s fun about meeting people at random. They also showed
              what goes wrong: spam, creeps, and calls that drop the moment your network blinks. Voxly is our attempt at
              keeping the fun part and fixing the rest.
            </p>
            <p>
              So we started with the boring stuff that matters: calls that reconnect on their own, safety tools that
              work in one tap, and matching that puts people with something in common together first.
            </p>
          </div>
        </Container>
      </section>

      <section className="border-y border-border/70 bg-card py-20 sm:py-24">
        <Container>
          <SectionHeading
            eyebrow="What we believe"
            title="Four rules we build by."
            intro="When we’re unsure about a feature, these settle the argument."
          />
          <ul className="mt-12 grid gap-5 sm:grid-cols-2">
            {PRINCIPLES.map(({ Icon, title, body }, i) => (
              <li key={title} className="relative rounded-3xl border border-border bg-background p-7">
                <span className="absolute right-6 top-5 font-heading text-4xl font-extrabold text-primary/10">
                  {i + 1}
                </span>
                <span className="flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-soft">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-5 text-xl font-bold">{title}</h3>
                <p className="mt-2 leading-relaxed text-muted-foreground">{body}</p>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <section className="py-20 sm:py-24">
        <Container>
          <SectionHeading
            eyebrow="By the numbers"
            title="The honest kind of numbers."
            intro="No inflated user counts here. These are promises built into how Voxly works."
          />
          <dl className="mt-12 grid gap-px overflow-hidden rounded-3xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
            {FACTS.map((f) => (
              <div key={f.label} className="bg-card p-7">
                <dt className="sr-only">{f.label}</dt>
                <dd>
                  <span className="block font-heading text-5xl font-extrabold tracking-tight text-primary">{f.value}</span>
                  <span className="mt-3 block leading-relaxed text-muted-foreground">{f.label}</span>
                </dd>
              </div>
            ))}
          </dl>
        </Container>
      </section>

      <section className="pb-20 sm:pb-28">
        <Container>
          <div className="grid gap-10 overflow-hidden rounded-[2.5rem] bg-navy p-8 text-navy-foreground sm:p-12 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
            <div>
              <p className="font-heading text-sm font-bold uppercase tracking-[0.18em] text-sun">Built in India</p>
              <h2 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
                Lucknow or Lisbon, you’re one tap from someone new.
              </h2>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-navy-foreground/75">
                Voxly is built and run from India, and it’s made to work on the phones and networks most of us actually
                use. Anyone, anywhere, is welcome on the other end of the call.
              </p>
            </div>
            <div className="flex flex-col gap-3 lg:items-end">
              <ButtonLink href="/chat" size="lg">
                Start talking
                <ArrowRight aria-hidden="true" />
              </ButtonLink>
              <ButtonLink href="/contact" size="lg" variant="light">
                Send us feedback
              </ButtonLink>
            </div>
          </div>
        </Container>
      </section>
    </>
  )
}
