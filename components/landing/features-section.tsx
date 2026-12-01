import { Globe2, Sparkles, ShieldCheck, Zap, UserPlus, EyeOff } from 'lucide-react'

const FEATURES = [
  {
    icon: Zap,
    num: '01',
    title: 'Instant matching',
    body: 'Our matchmaking pairs you with a compatible stranger in seconds. No lobbies, no waiting rooms.',
  },
  {
    icon: Sparkles,
    num: '02',
    title: 'Interest matching',
    body: 'Add your interests — music, gaming, travel, anything — and we prioritize people who share them.',
  },
  {
    icon: Globe2,
    num: '03',
    title: 'Country filter',
    body: 'Pick countries to include or skip, and choose who you want to talk to. Or keep it worldwide.',
  },
  {
    icon: EyeOff,
    num: '04',
    title: 'Truly anonymous',
    body: 'No signup. You get a random name, voice is never recorded and random chats are never stored.',
  },
  {
    icon: UserPlus,
    num: '05',
    title: 'Make friends',
    body: 'Liked the conversation? Add each other as friends to message, play and call again later.',
  },
  {
    icon: ShieldCheck,
    num: '06',
    title: 'Safety first',
    body: 'Skip, block or report in one tap. Repeat offenders are banned automatically.',
  },
]

export function FeaturesSection() {
  return (
    <section id="features" className="border-b border-foreground/20 bg-card">
      <div className="mx-auto max-w-7xl px-4 py-16 md:px-8 md:py-24">
        <div className="mb-10 flex flex-col gap-2 md:mb-14">
          <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
            [ 02 — Features ]
          </p>
          <h2 className="text-balance font-heading text-4xl font-black uppercase tracking-tight md:text-6xl">
            Built for good
            <br />
            <span className="text-primary">conversations.</span>
          </h2>
        </div>
        <div className="grid border-l border-t border-foreground/20 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div
              key={f.title}
              className="group flex flex-col gap-4 border-b border-r border-foreground/20 bg-background p-6 transition-colors hover:bg-primary md:p-8"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs tracking-widest text-muted-foreground group-hover:text-primary-foreground/70">
                  /{f.num}
                </span>
                <f.icon
                  className="size-5 text-primary group-hover:text-primary-foreground"
                  aria-hidden="true"
                />
              </div>
              <h3 className="font-heading text-lg font-black uppercase tracking-tight group-hover:text-primary-foreground">
                {f.title}
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground group-hover:text-primary-foreground/80">
                {f.body}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
