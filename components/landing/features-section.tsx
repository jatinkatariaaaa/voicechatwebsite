import { Globe2, Sparkles, ShieldCheck, Zap, Languages, EyeOff } from 'lucide-react'

const FEATURES = [
  {
    icon: Zap,
    title: 'Instant matching',
    body: 'Our matchmaking pairs you with a compatible stranger in seconds. No lobbies, no waiting rooms.',
  },
  {
    icon: Sparkles,
    title: 'Interest matching',
    body: 'Add your interests — music, gaming, travel, anything — and we prioritize people who share them.',
  },
  {
    icon: Globe2,
    title: 'Country filter',
    body: 'Want to talk to someone from a specific country? Filter matches by region, or keep it worldwide.',
  },
  {
    icon: EyeOff,
    title: 'Truly anonymous',
    body: 'No account, no profile, no history. You get a random handle and your conversations are never stored.',
  },
  {
    icon: Languages,
    title: 'Practice languages',
    body: 'Voice chat is the fastest way to improve a new language with real native speakers around the globe.',
  },
  {
    icon: ShieldCheck,
    title: 'Safety first',
    body: 'One-tap reporting and instant skip keep the community respectful. You are always in control.',
  },
]

export function FeaturesSection() {
  return (
    <section id="features" className="border-y border-border bg-card/40">
      <div className="mx-auto max-w-6xl px-4 py-16 md:py-24">
        <div className="mb-12 flex flex-col items-center gap-3 text-center">
          <h2 className="text-balance text-3xl font-bold tracking-tight md:text-4xl">
            Built for good conversations
          </h2>
          <p className="max-w-xl text-pretty leading-relaxed text-muted-foreground">
            Everything you need to meet interesting people — and nothing you don&apos;t.
          </p>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-6">
              <span className="flex size-10 items-center justify-center rounded-xl bg-primary/15">
                <f.icon className="size-5 text-primary" aria-hidden="true" />
              </span>
              <h3 className="text-lg font-bold">{f.title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{f.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
