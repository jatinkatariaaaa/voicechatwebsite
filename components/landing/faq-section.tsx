'use client'

import { useState } from 'react'
import { ChevronDown } from 'lucide-react'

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
    <section id="faq" className="mx-auto max-w-3xl px-4 py-16 md:py-24">
      <div className="mb-10 flex flex-col items-center gap-3 text-center">
        <h2 className="text-balance text-3xl font-bold tracking-tight md:text-4xl">
          Frequently asked questions
        </h2>
      </div>
      <div className="flex flex-col gap-3">
        {FAQS.map((faq, i) => (
          <div key={faq.q} className="overflow-hidden rounded-xl border border-border bg-card">
            <button
              type="button"
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-semibold"
              onClick={() => setOpen(open === i ? null : i)}
              aria-expanded={open === i}
            >
              {faq.q}
              <ChevronDown
                className={`size-5 shrink-0 text-muted-foreground transition-transform ${open === i ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>
            {open === i && (
              <p className="px-5 pb-5 text-sm leading-relaxed text-muted-foreground">{faq.a}</p>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}
