'use client'

import { useState } from 'react'
import { Plus } from 'lucide-react'

const FAQS = [
  {
    q: 'Is Voxly really free?',
    a: 'Yes. Voice chat, text chat, photo sharing, gender and country filters, interests, friends and friend calls are all free.',
  },
  {
    q: 'Do I need to create an account?',
    a: 'No. You get a random name (change it anytime) and can start talking immediately. Optionally you can save your friends with Google so they survive clearing your browser — we never store your email.',
  },
  {
    q: 'Are my conversations saved anywhere?',
    a: 'Voice is never recorded. Random chats are relayed live and never stored. Messages between friends are kept for 14 days so they reach your friend when they come online, then deleted.',
  },
  {
    q: 'Can I talk to the same person again?',
    a: 'Yes — tap “Add friend” during the chat. If they add you too, you can message each other and call them any time they are online.',
  },
  {
    q: 'What if someone is being inappropriate?',
    a: 'Tap Skip, Block or Report. Reports are anonymous, you are never matched with that person again, and people reported by several users are banned automatically.',
  },
  {
    q: 'Can I choose who I get matched with?',
    a: 'Add interests (#music, #cricket…) to meet people like you, choose who to talk to (everyone, females or males), and pick countries to include or skip.',
  },
  {
    q: 'My internet dropped during a call — is it gone?',
    a: 'No. Voxly reconnects automatically and puts you back into the same call if you return within a few seconds, even after a page refresh.',
  },
]

export function FaqSection() {
  const [open, setOpen] = useState<number | null>(0)

  return (
    <section id="faq" className="border-b border-foreground/20">
      <div className="mx-auto max-w-7xl px-4 py-16 md:px-8 md:py-24">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
              [ 03 — FAQ ]
            </p>
            <h2 className="mt-2 text-balance font-heading text-4xl font-black uppercase tracking-tight md:text-6xl">
              Questions<span className="text-primary">.</span>
            </h2>
          </div>
          <div className="border-t border-foreground/20 lg:col-span-8">
            {FAQS.map((faq, i) => (
              <div key={faq.q} className="border-b border-foreground/20">
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-4 py-5 text-left"
                  onClick={() => setOpen(open === i ? null : i)}
                  aria-expanded={open === i}
                >
                  <span className="flex items-baseline gap-4">
                    <span className="font-mono text-xs text-muted-foreground">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span className="font-heading text-base font-bold uppercase tracking-tight md:text-lg">
                      {faq.q}
                    </span>
                  </span>
                  <Plus
                    className={`size-5 shrink-0 text-primary transition-transform ${open === i ? 'rotate-45' : ''}`}
                    aria-hidden="true"
                  />
                </button>
                {open === i && (
                  <p className="pb-6 pl-10 pr-4 text-sm leading-relaxed text-muted-foreground md:max-w-2xl">
                    {faq.a}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
