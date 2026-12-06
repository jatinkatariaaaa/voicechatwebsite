import type { CoverMotif } from '@/lib/blog'
import { cn } from '@/lib/utils'

const BLUE = '#2c63ec'
const NAVY = '#091431'
const SUN = '#fcba43'
const SKY = '#e3edff'
const LIGHT_BLUE = '#8fa9ff'

/** Illustrated covers for blog posts, drawn from the brand shapes (no stock photos). */
export function BlogCover({ motif, className, fill }: { motif: CoverMotif; className?: string; fill?: boolean }) {
  return (
    <svg
      viewBox="0 0 640 360"
      preserveAspectRatio={fill ? 'xMidYMid slice' : undefined}
      className={cn('block w-full', fill ? 'h-full' : 'h-auto', className)}
      role="presentation"
      aria-hidden="true"
    >
      {motif === 'bubbles' && <Bubbles />}
      {motif === 'shield' && <Shield />}
      {motif === 'wave' && <Wave />}
      {motif === 'globe' && <Globe />}
      {motif === 'signal' && <Signal />}
    </svg>
  )
}

function Bubbles() {
  return (
    <>
      <defs>
        <linearGradient id="cv-bubbles" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3d74ff" />
          <stop offset="1" stopColor="#1f45c4" />
        </linearGradient>
      </defs>
      <rect width="640" height="360" fill="url(#cv-bubbles)" />
      <circle cx="560" cy="40" r="120" fill="#fff" opacity=".06" />
      <circle cx="70" cy="330" r="90" fill="#fff" opacity=".06" />
      <g transform="translate(150 70) rotate(-6)">
        <path d="M24 0h196a24 24 0 0 1 24 24v74a24 24 0 0 1-24 24H70l-34 26c-4 3-9 0-9-5v-21H24A24 24 0 0 1 0 98V24A24 24 0 0 1 24 0Z" fill="#fff" />
        <rect x="28" y="34" width="150" height="14" rx="7" fill={SKY} />
        <rect x="28" y="62" width="110" height="14" rx="7" fill={SKY} />
      </g>
      <g transform="translate(300 170) rotate(5)">
        <path d="M24 0h168a24 24 0 0 1 24 24v62a24 24 0 0 1-24 24h-14v19c0 5-5 8-9 5l-31-24H24A24 24 0 0 1 0 86V24A24 24 0 0 1 24 0Z" fill={SUN} />
        <circle cx="70" cy="55" r="9" fill={NAVY} />
        <circle cx="108" cy="55" r="9" fill={NAVY} />
        <circle cx="146" cy="55" r="9" fill={NAVY} />
      </g>
    </>
  )
}

function Shield() {
  return (
    <>
      <rect width="640" height="360" fill={NAVY} />
      <g opacity=".5">
        {Array.from({ length: 9 }).map((_, i) => (
          <circle key={i} cx="320" cy="180" r={40 + i * 34} fill="none" stroke={BLUE} strokeOpacity={0.35 - i * 0.035} />
        ))}
      </g>
      <path d="M320 70l92 34v66c0 58-40 101-92 120-52-19-92-62-92-120v-66l92-34Z" fill={BLUE} />
      <path d="M320 70l92 34v66c0 58-40 101-92 120V70Z" fill="#fff" opacity=".1" />
      <path d="M282 180l26 26 50-54" fill="none" stroke={SUN} strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" />
    </>
  )
}

function Wave() {
  const bars = [30, 54, 90, 64, 120, 160, 110, 70, 140, 190, 130, 84, 150, 100, 60, 116, 170, 96, 56, 80, 44, 28]
  return (
    <>
      <rect width="640" height="360" fill={SUN} />
      <circle cx="80" cy="60" r="140" fill="#fff" opacity=".18" />
      <g transform="translate(76 0)">
        {bars.map((h, i) => (
          <rect key={i} x={i * 22} y={180 - h / 2} width="12" height={h} rx="6" fill={i % 5 === 4 ? BLUE : NAVY} />
        ))}
      </g>
    </>
  )
}

function Globe() {
  return (
    <>
      <defs>
        <linearGradient id="cv-globe" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2a37a6" />
          <stop offset="1" stopColor="#121a52" />
        </linearGradient>
      </defs>
      <rect width="640" height="360" fill="url(#cv-globe)" />
      <circle cx="600" cy="330" r="130" fill="#fff" opacity=".05" />
      <g transform="translate(250 180)">
        <circle r="120" fill={NAVY} stroke={LIGHT_BLUE} strokeWidth="6" />
        <ellipse rx="52" ry="120" fill="none" stroke={LIGHT_BLUE} strokeWidth="5" opacity=".7" />
        <ellipse rx="96" ry="120" fill="none" stroke={LIGHT_BLUE} strokeWidth="4" opacity=".35" />
        <line x1="-120" y1="0" x2="120" y2="0" stroke={LIGHT_BLUE} strokeWidth="5" opacity=".7" />
        <path d="M-108 -52h216M-108 52h216" stroke={LIGHT_BLUE} strokeWidth="4" opacity=".35" />
      </g>
      <g transform="translate(372 70) rotate(4)">
        <rect width="150" height="104" rx="26" fill="#fff" />
        <text x="75" y="70" textAnchor="middle" fontSize="52" fontWeight="800" fontFamily="system-ui, sans-serif" fill={NAVY}>
          Aa
        </text>
      </g>
      <g transform="translate(400 200) rotate(-5)">
        <rect width="130" height="86" rx="22" fill={SUN} />
        <text x="65" y="58" textAnchor="middle" fontSize="40" fontWeight="800" fontFamily="system-ui, sans-serif" fill={NAVY}>
          अ
        </text>
      </g>
    </>
  )
}

function Signal() {
  return (
    <>
      <defs>
        <linearGradient id="cv-signal" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#12245a" />
          <stop offset="1" stopColor={NAVY} />
        </linearGradient>
      </defs>
      <rect width="640" height="360" fill="url(#cv-signal)" />
      <path d="M170 210C250 90 390 90 470 210" fill="none" stroke={BLUE} strokeWidth="5" strokeDasharray="2 14" strokeLinecap="round" />
      <path d="M170 210C250 150 390 150 470 210" fill="none" stroke={SUN} strokeWidth="6" strokeLinecap="round" />
      <circle cx="320" cy="165" r="10" fill={SUN} />
      {[170, 470].map((x) => (
        <g key={x} transform={`translate(${x - 38} 200)`}>
          <rect width="76" height="120" rx="16" fill="#fff" />
          <rect x="10" y="12" width="56" height="84" rx="8" fill={BLUE} />
          <rect x="22" y="44" width="6" height="20" rx="3" fill="#fff" />
          <rect x="35" y="36" width="6" height="36" rx="3" fill="#fff" />
          <rect x="48" y="46" width="6" height="16" rx="3" fill="#fff" />
        </g>
      ))}
    </>
  )
}
