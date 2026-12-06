import type { Metadata } from 'next'
import Link from 'next/link'
import { Clock, Flag, Gavel, LifeBuoy } from 'lucide-react'
import { ContactForm } from '@/components/site/contact-form'
import { Container, PageHeader } from '@/components/site/ui'

export const metadata: Metadata = {
  title: 'Contact us',
  description:
    'Questions, feedback, bug reports, ban appeals or business enquiries: send the Voxly team a message.',
  alternates: { canonical: '/contact' },
}

const NOTES = [
  {
    Icon: Flag,
    title: 'Reporting someone in a chat?',
    body: 'Use the Report button inside the chat instead. It ends the chat, blocks them, and gives our moderators the details they need.',
  },
  {
    Icon: Gavel,
    title: 'Appealing a ban?',
    body: 'Pick “Ban appeal” and keep “Attach my anonymous Voxly ID” ticked, so we can find your account.',
  },
  {
    Icon: Clock,
    title: 'When we reply',
    body: 'By email, usually within a few days. Contact messages are deleted after 90 days.',
  },
]

export default function ContactPage() {
  return (
    <>
      <PageHeader
        eyebrow="Contact"
        title="Say hello."
        intro="Questions, ideas, bug reports, or a ban you think was unfair. Send it here and it goes straight to the people who build Voxly."
      />

      <section className="py-16 sm:py-20">
        <Container className="grid items-start gap-8 lg:grid-cols-[1.25fr_0.75fr] lg:gap-10">
          <div className="relative rounded-[2rem] border border-border bg-card p-6 shadow-lift sm:p-9">
            <ContactForm />
          </div>

          <aside className="space-y-4">
            {NOTES.map(({ Icon, title, body }) => (
              <div key={title} className="rounded-3xl border border-border bg-card p-6">
                <span className="flex size-10 items-center justify-center rounded-xl bg-secondary text-brand">
                  <Icon className="size-[1.1rem]" aria-hidden="true" />
                </span>
                <h2 className="mt-4 font-sans text-base font-bold">{title}</h2>
                <p className="mt-1.5 leading-relaxed text-muted-foreground">{body}</p>
              </div>
            ))}
            <div className="panel-glow rounded-3xl p-6 text-navy-foreground">
              <span className="flex size-10 items-center justify-center rounded-xl bg-white/10 text-sun">
                <LifeBuoy className="size-[1.1rem]" aria-hidden="true" />
              </span>
              <h2 className="mt-4 font-sans text-base font-bold text-white">Quick answers</h2>
              <p className="mt-1.5 leading-relaxed text-navy-foreground/70">
                Most questions are answered in our{' '}
                <Link href="/#faq" className="font-semibold text-white underline underline-offset-4">
                  FAQ
                </Link>{' '}
                and the{' '}
                <Link href="/safety" className="font-semibold text-white underline underline-offset-4">
                  safety center
                </Link>
                .
              </p>
            </div>
          </aside>
        </Container>
      </section>
    </>
  )
}
