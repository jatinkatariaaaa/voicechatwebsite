'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Check, Info } from 'lucide-react'
import { GOOGLE_CLIENT_ID } from '@/lib/config'
import { getVox, useVox } from '@/lib/realtime/client'
import { GoogleSignIn } from './google-signin'
import { Avatar, Drawer } from './ui'

const card = 'flex flex-col gap-3 rounded-2xl border border-border bg-card/80 p-4'
const heading = 'font-heading text-base font-bold'
const note = 'text-[0.82rem] leading-relaxed text-muted-foreground'
const pill =
  'inline-flex h-10 items-center justify-center rounded-full border border-border bg-white/[0.04] px-4 text-sm font-semibold transition-colors hover:bg-secondary'

export function SettingsPanel({
  open,
  onClose,
  onUseCode,
}: {
  open: boolean
  onClose: () => void
  /** Switch this browser to the identity behind a link code. */
  onUseCode: (code: string) => void
}) {
  const vox = getVox()
  const me = useVox((s) => s.me)
  const connected = useVox((s) => s.conn === 'open')
  const linkCode = useVox((s) => s.linkCode)
  const [code, setCode] = useState('')

  return (
    <Drawer open={open} onClose={onClose} title="Settings">
      <div className="flex flex-col gap-3 overflow-y-auto p-4 text-sm">
        <section className={card}>
          <h3 className="sr-only">You</h3>
          <div className="flex items-center gap-3">
            <Avatar name={me?.name ?? '?'} className="size-12 text-base" />
            <div className="min-w-0">
              <p className="truncate font-heading text-lg font-bold leading-tight">{me?.name ?? '…'}</p>
              <p className={note}>Change your name and gender in the side menu.</p>
            </div>
          </div>
        </section>

        {!connected && (
          <p className="flex gap-2.5 rounded-2xl border border-brand/20 bg-primary/10 p-4 leading-relaxed text-secondary-foreground">
            <Info className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
            Start your first chat to save friends with Google or create a device code. Already use Voxly on another device?
            Enter its code below.
          </p>
        )}

        {GOOGLE_CLIENT_ID && connected && (
          <section className={card}>
            <h3 className={heading}>Save your friends</h3>
            {me?.linked ? (
              <>
                <p className="flex gap-2 leading-relaxed">
                  <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                  Saved to your Google account. Sign in with Google on any device to get your friends back.
                </p>
                <button type="button" onClick={() => vox.googleUnlink()} className={`${pill} self-start`}>
                  Unlink Google
                </button>
              </>
            ) : (
              <>
                <p className={note}>
                  Optional. Keeps your friends and messages if you clear your browser or switch phones. We only store an
                  anonymous key — never your email or name.
                </p>
                <GoogleSignIn onCredential={(c) => vox.googleLogin(c)} />
              </>
            )}
          </section>
        )}

        <section className={card}>
          <h3 className={heading}>Use on another device</h3>
          <p className={note}>
            Your friends live in this browser. To move them to your phone or another browser, create a code here and enter
            it on the other device (valid 10 minutes, one use).
          </p>
          {!connected ? null : linkCode && linkCode.expires > Date.now() ? (
            <p
              className="rounded-2xl border-2 border-dashed border-primary/40 bg-secondary px-3 py-4 text-center font-heading text-3xl font-bold tracking-[0.3em] text-secondary-foreground"
              data-testid="link-code"
            >
              {linkCode.code}
            </p>
          ) : (
            <button type="button" onClick={() => vox.createLinkCode()} className={pill}>
              Create a code
            </button>
          )}
          <div className="mt-1 flex gap-2">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="Have a code? Enter it"
              aria-label="Have a code? Enter it"
              maxLength={12}
              className="h-11 min-w-0 flex-1 rounded-full border border-input bg-background/70 px-4 font-semibold uppercase tracking-widest outline-none transition-shadow placeholder:font-normal placeholder:normal-case placeholder:tracking-normal focus-visible:border-primary/60 focus-visible:ring-4 focus-visible:ring-primary/25"
            />
            <button
              type="button"
              disabled={code.trim().length < 6}
              onClick={() => {
                onUseCode(code)
                setCode('')
                onClose()
              }}
              className="h-11 rounded-full bg-primary px-5 font-semibold text-primary-foreground transition-opacity disabled:opacity-40"
            >
              Use
            </button>
          </div>
          <p className={note}>Using a code replaces the identity in this browser.</p>
        </section>

        <nav aria-label="Voxly pages" className="flex flex-wrap justify-center gap-x-4 gap-y-1 px-2 pt-2 text-[0.82rem] text-muted-foreground">
          {[
            ['/safety', 'Safety'],
            ['/privacy', 'Privacy'],
            ['/terms', 'Terms'],
            ['/contact', 'Contact'],
          ].map(([href, label]) => (
            <Link key={href} href={href} className="hover:text-foreground">
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </Drawer>
  )
}
