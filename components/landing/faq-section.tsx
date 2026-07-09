'use client'

import { useState } from 'react'
import { Plus } from 'lucide-react'

const FAQS = [
  {
    q: 'Is Voxly really free?',
    a: 'Yes. Voice chat, text chat, image sharing, country filters, and interest matching are all completely free. No hidden paywalls.',
  },
  {
    q: 'Do I need to create an account?',
    a: 'No. Voxly is fully anonymous — you get a random display handle and can start chatting immediately. We never ask for your name, email, or phone number.',
  },
  {
    q: 'Are my conversations saved anywhere?',
    a: 'No. Messages are relayed in real time between you and your match and are not stored in any database. When the chat ends, it is gone.',
  },
  {
    q: 'How does voice chat work? Is there video?',
    a: 'Voice calls are peer-to-peer using WebRTC, so audio streams directly between you and your match. There is no video on Voxly — it is voice and text only.',
  },
  {
    q: 'What if someone is being inappropriate?',
    a: 'Hit Skip to instantly disconnect, and use the Report button to flag them. Reports are reviewed and repeat offenders are blocked.',
  },
  {
    q: 'Can I choose who I get matched with?',
    a: 'You can filter by country and add interest tags. We prioritize matches who share your interests, falling back to anyone compatible so you never wait long.',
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
