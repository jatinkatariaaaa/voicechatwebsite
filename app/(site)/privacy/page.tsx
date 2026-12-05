import type { Metadata } from 'next'
import Link from 'next/link'
import { Container, PageHeader } from '@/components/site/ui'

export const metadata: Metadata = {
  title: 'Privacy policy',
  description:
    'What Voxly collects, why, and when it is deleted. Voice is never recorded, random chats are never stored, and we never sell your data.',
  alternates: { canonical: '/privacy' },
}

const UPDATED = '5 December 2026'

const RETENTION = [
  ['Voice calls', 'Never recorded or stored'],
  ['Messages in random chats', 'Never stored; relayed live only'],
  ['Photos shared in random chats', 'Deleted after 2 hours'],
  ['Messages and photos between friends', 'Deleted after 14 days'],
  ['Friendships and friend requests', 'Deleted after 90 days without activity'],
  ['Reports', 'Deleted after 30 days'],
  ['Contact form messages', 'Deleted after 90 days'],
  ['Your anonymous profile (no friends)', 'Deleted after 30 days of inactivity'],
  ['Your anonymous profile (with friends or a saved login)', 'Deleted after 1 year of inactivity'],
]

export default function PrivacyPage() {
  return (
    <>
      <PageHeader
        eyebrow="Privacy policy"
        title="Your privacy, in plain words."
        intro="Voxly is built to know as little about you as possible. This page explains exactly what we collect, why we need it, and when it is deleted."
      >
        <p className="mt-6 text-sm font-medium text-muted-foreground">Last updated: {UPDATED}</p>
      </PageHeader>

      <section className="py-16 sm:py-20">
        <Container className="max-w-3xl">
          <div className="rounded-3xl border border-primary/20 bg-secondary/60 p-6 sm:p-8">
            <h2 className="font-heading text-xl font-bold">The short version</h2>
            <ul className="mt-4 space-y-2.5 leading-relaxed text-foreground/85">
              <li>• No sign-up: no phone number, no email address, no real name needed.</li>
              <li>• Voice calls are never recorded. Messages in random chats are never stored.</li>
              <li>• We never store your IP address, only a scrambled code made from it to stop abuse.</li>
              <li>• We do not sell your data, and there are no advertising trackers on Voxly.</li>
              <li>• Everything we keep is deleted on a fixed schedule (table below).</li>
            </ul>
          </div>

          <div className="article mt-12">
            <h2>1. Who we are</h2>
            <p>
              Voxly (“we”, “us”) runs the website and the voice chat service you are using. If you have a question
              about this policy or your data, write to us through our <Link href="/contact">contact page</Link>.
            </p>

            <h2>2. What we collect, and why</h2>
            <h3>Your anonymous profile</h3>
            <p>
              When you first chat, our server creates a random account ID for you and gives your browser a signed key
              that it keeps in local storage. Along with that ID we store the display name you choose (a random one if
              you don’t), your gender if you choose to set one, your country (based on your connection), when the
              profile was created and last used, and any ban on the account. Your match sees your display name,
              country, gender if you set it, and the interests you both share. Never your account ID.
            </p>
            <h3>Network information</h3>
            <p>
              To limit spam and enforce bans we need to recognise networks. We never store your IP address itself.
              Instead we store a keyed, one-way code made from it, which cannot be turned back into the address.
            </p>
            <h3>Calls and chats</h3>
            <p>
              Voice calls are encrypted and travel directly between the two browsers whenever possible. When a direct
              connection isn’t possible, the encrypted audio passes through our relay server, which cannot listen to
              it. We never record calls. Text messages and photos in random chats pass through our server live and are
              not saved, except that photos are kept for up to 2 hours so they can be shown in the chat.
            </p>
            <h3>Friends</h3>
            <p>
              If two people add each other as friends, we store the friendship, pending friend requests, people you have
              blocked, and messages and photos between friends, so they can be delivered when your friend comes online.
            </p>
            <h3>Reports</h3>
            <p>
              When you report someone we store who reported whom, the reason, any details you add, and the network code
              described above, so that we can enforce bans fairly and stop one person from faking many reports.
            </p>
            <h3>Contact form</h3>
            <p>
              If you write to us, we store your name (if given), your email address, your message, your anonymous Voxly
              ID if you choose to attach it, and the network code, so we can reply and prevent spam. We use your email
              only to answer you.
            </p>
            <h3>Optional sign-in</h3>
            <p>
              If you choose to save your account with Google, we store only a keyed code made from your Google account
              ID, so we can restore your profile on another device. We never receive or store your email address or
              name from Google.
            </p>

            <h2>3. How long we keep it</h2>
            <table>
              <thead>
                <tr>
                  <th scope="col">Data</th>
                  <th scope="col">Kept for</th>
                </tr>
              </thead>
              <tbody>
                {RETENTION.map(([what, how]) => (
                  <tr key={what}>
                    <td>{what}</td>
                    <td>{how}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <h2>4. Cookies and local storage</h2>
            <p>
              Voxly does not use advertising or tracking cookies. Your browser’s local storage holds your account key,
              your chat preferences and your 18+ confirmation, so you don’t have to set them up again. Clearing your
              browser’s site data removes them. To measure which pages are visited, the website uses Vercel Web
              Analytics, which counts visits without cookies and without identifying you.
            </p>

            <h2>5. Services we rely on</h2>
            <ul>
              <li>
                <strong>Vercel</strong> hosts the website. Like any web host, it processes your IP address to deliver
                pages and tells us which country a visit comes from.
              </li>
              <li>
                <strong>Oracle Cloud</strong> hosts our chat server in India, where the data described above is stored.
              </li>
              <li>
                <strong>Google and Cloudflare STUN servers</strong> help two browsers find a direct path for a call. They
                see your IP address for that purpose only.
              </li>
              <li>
                <strong>Google Sign-In</strong> and <strong>Cloudflare Turnstile</strong> (a bot check) are used only if
                they are switched on and, for sign-in, only if you choose to use it.
              </li>
              <li>
                We may use an automated moderation service to check photos for nudity or violence before they are
                delivered. If we do, a photo is sent to that service only for the check.
              </li>
            </ul>
            <p>We do not sell or rent your information to anyone, and we do not share it for advertising.</p>

            <h2>6. When we share information</h2>
            <p>
              We share information only when the law requires it, for example a valid request from the police, or when
              it is necessary to protect someone from serious harm, such as reports involving children.
            </p>

            <h2>7. Your choices</h2>
            <ul>
              <li>Change your display name or gender at any time in the app.</li>
              <li>Unfriend or block anyone; unfriending deletes your messages with that person.</li>
              <li>Clear your browser’s site data to remove your account key from your device.</li>
              <li>
                Ask us to delete your profile or send you a copy of your data through the{' '}
                <Link href="/contact">contact form</Link>. Please attach your Voxly ID so we can find it.
              </li>
            </ul>

            <h2>8. Adults only</h2>
            <p>
              Voxly is only for people aged 18 and over. We do not knowingly collect data from anyone younger, and
              accounts reported as under 18 are banned.
            </p>

            <h2>9. Security</h2>
            <p>
              Connections to Voxly are encrypted (HTTPS and encrypted WebRTC). Account keys are signed so they cannot be
              forged, and stored data is kept to the minimum described here. No system is perfectly secure, but we
              design Voxly so that there is very little to steal in the first place.
            </p>

            <h2>10. Changes to this policy</h2>
            <p>
              If we change how we handle data, we will update this page and the date at the top. Significant changes
              will also be announced on the website.
            </p>
          </div>
        </Container>
      </section>
    </>
  )
}
