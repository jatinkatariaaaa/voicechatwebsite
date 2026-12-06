import type { Metadata } from 'next'
import Link from 'next/link'
import { Container, PageHeader } from '@/components/site/ui'

export const metadata: Metadata = {
  title: 'Terms of use',
  description: 'The rules for using Voxly: who can use it, what is not allowed, and how bans and liability work.',
  alternates: { canonical: '/terms' },
}

const UPDATED = '5 December 2026'

export default function TermsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Terms of use"
        title="The deal, kept short."
        intro="By using Voxly you agree to these terms. They exist to keep conversations safe and the service running for everyone."
      >
        <p className="mt-6 text-sm font-medium text-muted-foreground">Last updated: {UPDATED}</p>
      </PageHeader>

      <section className="py-16 sm:py-20">
        <Container className="max-w-3xl">
          <div className="article">
            <h2>1. Who can use Voxly</h2>
            <p>
              You must be at least <strong>18 years old</strong> to use Voxly. By starting a chat you confirm that you
              are. If you are under 18, you may not use the service, and accounts we believe belong to minors are banned.
            </p>

            <h2>2. Your account</h2>
            <p>
              Voxly does not require sign-up. Your anonymous account lives in your browser as a signed key. Keep it to
              yourself: anyone with access to your browser can use your account. You are responsible for what happens in
              your conversations.
            </p>

            <h2>3. How you must behave</h2>
            <p>
              You agree to follow our <Link href="/safety#guidelines">community guidelines</Link>. In particular, you
              will not:
            </p>
            <ul>
              <li>share nudity, sexual content, or make sexual requests;</li>
              <li>harass, threaten, bully or abuse anyone, or attack people for who they are;</li>
              <li>involve, describe or target minors in any sexual way;</li>
              <li>spam, advertise, sell, or push people to other services;</li>
              <li>scam people or ask for money, passwords, OTPs or payment details;</li>
              <li>record other people or share their personal information or images without consent;</li>
              <li>impersonate someone else, or break any law that applies to you;</li>
              <li>
                interfere with the service: bots, automated scripts, flooding, scraping, or trying to get around bans or
                rate limits.
              </li>
            </ul>

            <h2>4. Moderation and bans</h2>
            <p>
              We may limit, suspend or ban any account or network that breaks these terms, including automatically when
              several people report it. We may also remove content and end conversations. If you think a ban was a
              mistake, you can appeal through our <Link href="/contact?topic=ban">contact form</Link>.
            </p>

            <h2>5. What you share</h2>
            <p>
              You keep ownership of what you say and share on Voxly. You give us permission to transmit and temporarily
              store it only as needed to run the service, as described in our <Link href="/privacy">privacy policy</Link>.
              Do not share anything you do not have the right to share.
            </p>

            <h2>6. Other people</h2>
            <p>
              Voxly connects you with strangers. We do not check who people are, and we cannot guarantee how anyone will
              behave. Use your judgement, never share personal details you would regret sharing, and use Next, Block and
              Report whenever you need them.
            </p>

            <h2>7. The service itself</h2>
            <p>
              Voxly is free and provided “as is”. We work hard to keep it fast and available, but we cannot promise it
              will always be uninterrupted or error-free, and we may change, add or remove features at any time.
            </p>

            <h2>8. Liability</h2>
            <p>
              To the extent the law allows, Voxly is not liable for anything other users say or do, or for indirect
              losses arising from your use of the service. Nothing in these terms limits rights you have under laws that
              cannot be excluded.
            </p>

            <h2>9. Changes</h2>
            <p>
              We may update these terms as Voxly grows. When we do, we will change the date at the top. If you keep using
              Voxly after a change, you accept the updated terms.
            </p>

            <h2>10. Contact</h2>
            <p>
              Questions about these terms? <Link href="/contact">Send us a message</Link>.
            </p>
          </div>
        </Container>
      </section>
    </>
  )
}
