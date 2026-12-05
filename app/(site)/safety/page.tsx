import type { Metadata } from 'next'
import Link from 'next/link'
import { BadgeCheck, Ban, Check, EyeOff, Flag, Link2Off, MicOff, Phone, ShieldAlert, X } from 'lucide-react'
import { ButtonLink, Container, PageHeader, SectionHeading } from '@/components/site/ui'

export const metadata: Metadata = {
  title: 'Safety center & community guidelines',
  description:
    'How Voxly keeps random voice chat safe: 18+ only, anonymous by default, one-tap reporting, automatic bans, and the community guidelines everyone agrees to.',
  alternates: { canonical: '/safety' },
}

const ALWAYS_ON = [
  { Icon: BadgeCheck, title: 'Adults only', body: 'Everyone confirms they are 18 or older before their first chat. Accounts reported as under 18 are removed quickly.' },
  { Icon: EyeOff, title: 'Anonymous by default', body: 'You get a random name. We never ask for your phone number, and strangers never see your account ID.' },
  { Icon: Link2Off, title: 'No links with strangers', body: 'Links and invite codes are blocked in random chats. Copy-paste spam is detected and stopped.' },
  { Icon: MicOff, title: 'No recordings', body: 'Voice calls are never recorded and random chats are never stored. Photos are deleted after two hours.' },
]

const DO = [
  'Be kind. Treat the person on the other end like someone you’d meet at a friend’s place.',
  'Skip politely if you’re not feeling it. Next is always fine.',
  'Keep personal details to yourself until you really trust someone.',
  'Report anything that breaks these rules. It helps everyone.',
]

const DONT = [
  'No nudity, sexual content or sexual requests.',
  'No harassment, threats, bullying or hate based on religion, caste, race, gender, sexuality or nationality.',
  'No users under 18, and no sexual talk about minors. We report this to the authorities.',
  'No spam, selling, promotions, or pushing people to other apps.',
  'No scams or asking for money, OTPs, passwords or payment details.',
  'No sharing someone else’s photos or personal information.',
  'No pretending to be someone else to mislead or hurt people.',
]

const TIPS = [
  { title: 'Keep it on Voxly', body: 'Be careful when someone quickly pushes to move to WhatsApp, Instagram or Telegram. It is often the first step of a scam.' },
  { title: 'Guard your details', body: 'Your phone number, address, college, workplace and social handles are worth more than they seem. Share them only when you are sure.' },
  { title: 'Never send money', body: 'Real friends do not ask strangers for money, gift cards, OTPs or crypto. Not for an emergency, not as a loan.' },
  { title: 'Sextortion is a crime, not your fault', body: 'If someone threatens to share pictures unless you pay, do not pay. Stop replying, block, report, and contact the cyber crime helpline below.' },
  { title: 'Trust your gut', body: 'If a conversation makes you uncomfortable, you do not owe anyone an explanation. Leave first, think later.' },
]

export default function SafetyPage() {
  return (
    <>
      <PageHeader
        eyebrow="Safety center"
        title="Talk freely. We’ve got your back."
        intro="Meeting strangers is the whole point of Voxly, so safety is not an afterthought. Here is what protects you on every call, the rules everyone agrees to, and what to do if something goes wrong."
      >
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href="#guidelines">Community guidelines</ButtonLink>
          <ButtonLink href="#help" variant="secondary">
            Get help now
          </ButtonLink>
        </div>
      </PageHeader>

      <section className="py-20 sm:py-24">
        <Container>
          <SectionHeading eyebrow="Always on" title="Protection you don’t have to switch on." />
          <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {ALWAYS_ON.map(({ Icon, title, body }) => (
              <li key={title} className="rounded-3xl border border-border bg-card p-6 shadow-soft">
                <span className="flex size-11 items-center justify-center rounded-2xl bg-secondary text-primary">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-5 text-lg font-bold">{title}</h3>
                <p className="mt-2 leading-relaxed text-muted-foreground">{body}</p>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <section id="guidelines" className="scroll-mt-20 border-y border-border/70 bg-card py-20 sm:py-24">
        <Container>
          <SectionHeading
            eyebrow="Community guidelines"
            title="The house rules."
            intro="By using Voxly you agree to these. Breaking them gets you reported, and reports lead to bans."
          />
          <div className="mt-12 grid gap-5 lg:grid-cols-2">
            <div className="rounded-3xl border border-success/25 bg-success/[0.06] p-7">
              <h3 className="flex items-center gap-2 text-lg font-bold">
                <span className="flex size-7 items-center justify-center rounded-full bg-success text-white">
                  <Check className="size-4" strokeWidth={3} aria-hidden="true" />
                </span>
                Please do
              </h3>
              <ul className="mt-5 space-y-3.5">
                {DO.map((t) => (
                  <li key={t} className="flex gap-3 leading-relaxed text-foreground/85">
                    <Check className="mt-1 size-4 shrink-0 text-success" strokeWidth={3} aria-hidden="true" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-3xl border border-destructive/20 bg-destructive/[0.05] p-7">
              <h3 className="flex items-center gap-2 text-lg font-bold">
                <span className="flex size-7 items-center justify-center rounded-full bg-destructive text-white">
                  <X className="size-4" strokeWidth={3} aria-hidden="true" />
                </span>
                Never
              </h3>
              <ul className="mt-5 space-y-3.5">
                {DONT.map((t) => (
                  <li key={t} className="flex gap-3 leading-relaxed text-foreground/85">
                    <X className="mt-1 size-4 shrink-0 text-destructive" strokeWidth={3} aria-hidden="true" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Container>
      </section>

      <section className="py-20 sm:py-24">
        <Container className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
          <SectionHeading
            eyebrow="Reporting"
            title="What happens when you tap Report."
            intro="Reports are anonymous. The person you report is never told who reported them."
          />
          <ol className="relative space-y-8 border-l-2 border-dashed border-primary/25 pl-8">
            {[
              {
                Icon: Flag,
                title: 'You pick a reason',
                body: 'Harassment, sexual content, hate, spam, a scam, someone who seems under 18, or something else. Adding details helps.',
              },
              {
                Icon: Ban,
                title: 'The chat ends and they are blocked',
                body: 'You are out of the conversation instantly, and Voxly will never match the two of you again.',
              },
              {
                Icon: ShieldAlert,
                title: 'Repeat offenders are banned automatically',
                body: 'When several different people report the same person within an hour, they are banned: one day the first time, then a week, then a month. Reports for being under 18 lead to a ban even faster.',
              },
              {
                Icon: BadgeCheck,
                title: 'A human can step in',
                body: 'Our moderators review reports and can ban people directly. New accounts from a banned network are slowed down too.',
              },
            ].map(({ Icon, title, body }) => (
              <li key={title} className="relative">
                <span className="absolute -left-[3.05rem] flex size-9 items-center justify-center rounded-full bg-primary text-primary-foreground ring-4 ring-background">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <h3 className="text-lg font-bold">{title}</h3>
                <p className="mt-1.5 leading-relaxed text-muted-foreground">{body}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <section className="border-t border-border/70 py-20 sm:py-24">
        <Container>
          <SectionHeading eyebrow="Stay sharp" title="Five habits of people who never get burned." />
          <ul className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {TIPS.map((t, i) => (
              <li key={t.title} className="rounded-3xl border border-border bg-card p-6 shadow-soft">
                <span className="font-heading text-sm font-bold text-primary">Tip {i + 1}</span>
                <h3 className="mt-2 text-lg font-bold">{t.title}</h3>
                <p className="mt-2 leading-relaxed text-muted-foreground">{t.body}</p>
              </li>
            ))}
            <li className="flex flex-col justify-between rounded-3xl bg-primary p-6 text-primary-foreground">
              <p className="font-heading text-xl font-bold leading-snug text-white">
                Want the longer version? Read our guide to staying safe on random voice chat.
              </p>
              <Link
                href="/blog/stay-safe-on-random-voice-chat"
                className="mt-6 inline-flex items-center gap-2 font-semibold text-white underline-offset-4 hover:underline"
              >
                Read the guide →
              </Link>
            </li>
          </ul>
        </Container>
      </section>

      <section id="help" className="scroll-mt-20 pb-20 sm:pb-28">
        <Container>
          <div className="rounded-[2.5rem] bg-navy p-8 text-navy-foreground sm:p-12">
            <SectionHeading
              tone="dark"
              eyebrow="Need help now?"
              title="If you are in danger, contact the people who can act."
              intro="Voxly can block and ban accounts, but we are not an emergency service. If you’re in India, these numbers are free to call:"
            />
            <ul className="mt-10 grid gap-4 md:grid-cols-3">
              {[
                { num: '112', title: 'Emergency', body: 'Police, fire and ambulance anywhere in India.' },
                { num: '1930', title: 'Cyber crime helpline', body: 'Report online fraud, blackmail or harassment. Or file at cybercrime.gov.in.' },
                { num: '14416', title: 'Tele MANAS', body: 'Free mental health support from the Government of India, 24×7, in many languages.' },
              ].map((h) => (
                <li key={h.num} className="rounded-3xl bg-white/[0.06] p-6 ring-1 ring-white/10">
                  <a href={`tel:${h.num}`} className="flex items-center gap-3 font-heading text-4xl font-extrabold tracking-tight text-white">
                    <Phone className="size-6 text-sun" aria-hidden="true" />
                    {h.num}
                  </a>
                  <p className="mt-3 font-semibold text-white">{h.title}</p>
                  <p className="mt-1 leading-relaxed text-navy-foreground/70">{h.body}</p>
                </li>
              ))}
            </ul>
            <p className="mt-8 text-navy-foreground/70">
              Outside India? Call your local emergency number. To report a Voxly user outside of a chat, use our{' '}
              <Link href="/contact" className="font-semibold text-white underline underline-offset-4">
                contact form
              </Link>{' '}
              and choose “Safety or abuse”.
            </p>
          </div>
        </Container>
      </section>
    </>
  )
}
