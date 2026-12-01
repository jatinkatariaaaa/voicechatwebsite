'use client'

import { useState } from 'react'
import { GOOGLE_CLIENT_ID } from '@/lib/config'
import { getVox, useVox } from '@/lib/realtime/client'
import { GoogleSignIn } from './google-signin'
import { Drawer } from './ui'

export function SettingsPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const vox = getVox()
  const me = useVox((s) => s.me)
  const autoNext = useVox((s) => s.autoNext)
  const linkCode = useVox((s) => s.linkCode)
  const [code, setCode] = useState('')

  return (
    <Drawer open={open} onClose={onClose} title="Settings">
      <div className="flex flex-col gap-6 overflow-y-auto p-4 text-sm">
        <section className="flex flex-col gap-1">
          <h3 className="font-mono text-xs uppercase tracking-widest text-muted-foreground">You</h3>
          <p>
            <b>{me?.name ?? '…'}</b> — change your name and gender on the start screen.
          </p>
        </section>

        {GOOGLE_CLIENT_ID && (
          <section className="flex flex-col gap-2">
            <h3 className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Save your friends</h3>
            {me?.linked ? (
              <>
                <p>✓ Saved to your Google account. Sign in with Google on any device to get your friends back.</p>
                <button type="button" onClick={() => vox.googleUnlink()} className="self-start border border-border px-3 py-1.5 text-xs hover:bg-secondary">
                  Unlink Google
                </button>
              </>
            ) : (
              <>
                <p className="text-xs text-muted-foreground">
                  Optional. Keeps your friends and messages if you clear your browser or switch phones. We only store an anonymous
                  key — never your email or name.
                </p>
                <GoogleSignIn onCredential={(c) => vox.googleLogin(c)} />
              </>
            )}
          </section>
        )}

        <section className="flex flex-col gap-2">
          <h3 className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Voice chat</h3>
          <label className="flex cursor-pointer items-center gap-3">
            <input type="checkbox" checked={autoNext} onChange={(e) => vox.setAutoNext(e.target.checked)} />
            Automatically find a new partner when someone leaves
          </label>
        </section>

        <section className="flex flex-col gap-2">
          <h3 className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Use on another device</h3>
          <p className="text-xs text-muted-foreground">
            Your friends live in this browser. To move them to your phone or another browser, create a code here and enter it on the
            other device (valid 10 minutes, one use).
          </p>
          {linkCode && linkCode.expires > Date.now() ? (
            <p className="border border-primary bg-primary/10 p-3 text-center font-mono text-2xl tracking-[0.3em]" data-testid="link-code">
              {linkCode.code}
            </p>
          ) : (
            <button type="button" onClick={() => vox.createLinkCode()} className="border border-border px-3 py-2 hover:bg-secondary">
              Create a code
            </button>
          )}
          <div className="mt-2 flex gap-2">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="Have a code? Enter it"
              maxLength={12}
              className="h-10 min-w-0 flex-1 border border-border bg-card px-3 font-mono uppercase outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <button
              type="button"
              disabled={code.trim().length < 6}
              onClick={() => {
                vox.useLinkCode(code)
                setCode('')
                onClose()
              }}
              className="bg-primary px-4 text-primary-foreground disabled:opacity-40"
            >
              Use
            </button>
          </div>
          <p className="text-xs text-muted-foreground">Using a code replaces the identity in this browser.</p>
        </section>
      </div>
    </Drawer>
  )
}
