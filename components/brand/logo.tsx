import { cn } from '@/lib/utils'

/**
 * The Voxly mark: a speech bubble carrying a voice level, with a small "sun"
 * dot for the live/online feeling. `cutout` must match the surface behind it.
 */
export function LogoMark({ className, cutout = 'var(--background)' }: { className?: string; cutout?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cn('size-9 shrink-0', className)} aria-hidden="true">
      <path
        d="M12 4h16a9 9 0 0 1 9 9v8a9 9 0 0 1-9 9H17.5l-6.6 5.3A1.2 1.2 0 0 1 9 34.4v-4.8A9 9 0 0 1 3 21v-8a9 9 0 0 1 9-9Z"
        fill="var(--primary)"
      />
      <rect x="11.75" y="13" width="3.5" height="8" rx="1.75" fill="#fff" />
      <rect x="18.25" y="9.5" width="3.5" height="15" rx="1.75" fill="#fff" />
      <rect x="24.75" y="12" width="3.5" height="10" rx="1.75" fill="#fff" />
      <circle cx="33.5" cy="6.5" r="4.5" fill="var(--sun)" stroke={cutout} strokeWidth="2.5" />
    </svg>
  )
}

export function Logo({
  className,
  markClassName,
  cutout,
}: {
  className?: string
  markClassName?: string
  cutout?: string
}) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <LogoMark className={markClassName} cutout={cutout} />
      <span className="font-heading text-[1.4rem] font-extrabold leading-none tracking-[-0.04em]">voxly</span>
    </span>
  )
}
