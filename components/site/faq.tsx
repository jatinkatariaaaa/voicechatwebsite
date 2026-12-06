import { Plus } from 'lucide-react'
import type { ReactNode } from 'react'

export interface FaqItem {
  q: string
  a: ReactNode
}

/** Accordion built on <details>, so it works without JavaScript. */
export function Faq({ items }: { items: FaqItem[] }) {
  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        <details
          key={item.q}
          className="group rounded-2xl border border-border bg-card shadow-soft transition-colors open:border-primary/25"
          open={i === 0}
        >
          <summary className="flex cursor-pointer list-none items-center justify-between gap-6 px-5 py-4 text-left font-heading text-[1.05rem] font-semibold tracking-tight sm:px-6 sm:py-5 [&::-webkit-details-marker]:hidden">
            {item.q}
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground transition-transform duration-300 group-open:rotate-45 group-open:bg-primary group-open:text-primary-foreground">
              <Plus className="size-4" aria-hidden="true" />
            </span>
          </summary>
          <div className="px-5 pb-5 leading-relaxed text-muted-foreground sm:px-6 sm:pb-6">{item.a}</div>
        </details>
      ))}
    </div>
  )
}
