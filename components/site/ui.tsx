import Link from 'next/link'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function Container({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8', className)} {...props} />
}

/** Small label above a heading, with the brand's voice-level glyph. */
export function Eyebrow({ children, className, tone = 'primary' }: { children: ReactNode; className?: string; tone?: 'primary' | 'light' }) {
  return (
    <p
      className={cn(
        'flex items-center gap-2 text-sm font-semibold',
        tone === 'primary' ? 'text-brand' : 'text-sun',
        className,
      )}
    >
      <svg viewBox="0 0 16 12" className="h-3 w-4" aria-hidden="true">
        <rect x="0" y="4" width="3" height="4" rx="1.5" fill="currentColor" />
        <rect x="4.5" y="0" width="3" height="12" rx="1.5" fill="currentColor" />
        <rect x="9" y="2.5" width="3" height="7" rx="1.5" fill="currentColor" />
        <rect x="13" y="4.5" width="3" height="3" rx="1.5" fill="currentColor" opacity=".5" />
      </svg>
      {children}
    </p>
  )
}

/** Hand-drawn style underline, used under one key word per page at most. */
export function Scribble({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 18"
      preserveAspectRatio="none"
      className={cn('pointer-events-none absolute -bottom-2 left-0 h-[0.32em] w-full text-sun', className)}
      aria-hidden="true"
    >
      <path
        d="M3 13.5C38 6.5 77 3.8 118 4.6c33 .7 66 3.4 99 8.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="7"
        strokeLinecap="round"
      />
    </svg>
  )
}

const BUTTON = {
  base: 'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-[background-color,color,box-shadow,transform] duration-200 active:translate-y-px focus-visible:outline-offset-4 [&_svg]:size-[1.15em] [&_svg]:shrink-0',
  size: {
    md: 'h-11 px-5 text-[0.95rem]',
    lg: 'h-13 px-7 text-base',
  },
  variant: {
    primary:
      'bg-primary text-primary-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.22),0_8px_22px_-8px_var(--primary)] hover:bg-[#3a5be8]',
    sun: 'btn-sun',
    secondary:
      'border border-border bg-white/[0.04] text-foreground backdrop-blur hover:border-brand/40 hover:bg-white/[0.08]',
    navy: 'bg-navy text-navy-foreground ring-1 ring-white/10 hover:bg-[#0d1433]',
    light: 'bg-white text-navy hover:bg-navy-foreground',
    ghost: 'text-foreground hover:bg-secondary',
  },
} as const

export type ButtonVariant = keyof typeof BUTTON.variant

export function buttonClass(variant: ButtonVariant = 'primary', size: keyof typeof BUTTON.size = 'md', className?: string) {
  return cn(BUTTON.base, BUTTON.size[size], BUTTON.variant[variant], className)
}

export function ButtonLink({
  href,
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...props
}: Omit<ComponentProps<typeof Link>, 'className'> & {
  variant?: ButtonVariant
  size?: keyof typeof BUTTON.size
  className?: string
}) {
  return (
    <Link href={href} className={buttonClass(variant, size, className)} {...props}>
      {children}
    </Link>
  )
}

export function SectionHeading({
  eyebrow,
  title,
  intro,
  align = 'left',
  tone = 'default',
  className,
}: {
  eyebrow?: ReactNode
  title: ReactNode
  intro?: ReactNode
  align?: 'left' | 'center'
  tone?: 'default' | 'dark'
  className?: string
}) {
  return (
    <div className={cn('max-w-2xl', align === 'center' && 'mx-auto text-center', className)}>
      {eyebrow && (
        <Eyebrow tone={tone === 'dark' ? 'light' : 'primary'} className={cn('mb-3', align === 'center' && 'justify-center')}>
          {eyebrow}
        </Eyebrow>
      )}
      <h2
        className={cn(
          'text-[2rem] font-bold leading-[1.08] tracking-[-0.03em] sm:text-[2.6rem]',
          tone === 'dark' ? 'text-white' : 'text-foreground',
        )}
      >
        {title}
      </h2>
      {intro && (
        <p className={cn('mt-4 text-lg leading-relaxed', tone === 'dark' ? 'text-navy-foreground/75' : 'text-muted-foreground')}>
          {intro}
        </p>
      )}
    </div>
  )
}

/** Header block used at the top of every inner page. */
export function PageHeader({
  eyebrow,
  title,
  intro,
  children,
}: {
  eyebrow: ReactNode
  title: ReactNode
  intro?: ReactNode
  children?: ReactNode
}) {
  return (
    <section className="relative -mt-16 overflow-hidden border-b border-border/70 pt-16">
      <div className="dot-grid pointer-events-none absolute inset-0 opacity-70" aria-hidden="true" />
      <div
        className="pointer-events-none absolute -right-24 -top-32 size-[28rem] rounded-full bg-primary/20 blur-3xl"
        aria-hidden="true"
      />
      <Container className="relative py-14 sm:py-20">
        <Eyebrow className="mb-4">{eyebrow}</Eyebrow>
        <h1 className="max-w-3xl text-[2.6rem] font-extrabold leading-[1.02] tracking-[-0.035em] sm:text-6xl">{title}</h1>
        {intro && <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted-foreground sm:text-xl">{intro}</p>}
        {children}
      </Container>
    </section>
  )
}
