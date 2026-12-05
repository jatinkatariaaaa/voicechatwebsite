import { Check, Mic, PhoneOff, SkipForward, UserPlus } from 'lucide-react'

// Bar heights for the voice-level animation (percent of the wave box).
const WAVE = [28, 46, 70, 52, 88, 64, 40, 74, 96, 58, 36, 66, 84, 48, 30, 62, 90, 54, 38, 72, 50, 32]

/**
 * Illustration of a Voxly call, built with HTML/CSS so it stays crisp and
 * matches the real interface. Decorative only (hidden from screen readers).
 */
export function PhoneMock() {
  return (
    <div className="relative mx-auto w-[17.5rem] sm:w-[19rem]" aria-hidden="true">
      {/* soft glow behind the phone */}
      <div className="absolute inset-x-6 top-10 bottom-4 -z-10 rounded-[3rem] bg-primary/30 blur-3xl" />

      <div className="vox-float relative rounded-[2.75rem] bg-navy p-2.5 shadow-lift ring-1 ring-white/10">
        <div className="relative flex aspect-[9/18.5] flex-col overflow-hidden rounded-[2.25rem] bg-[linear-gradient(170deg,oklch(0.5_0.2_264)_0%,oklch(0.32_0.13_266)_55%,oklch(0.2_0.06_266)_100%)] px-5 pb-6 pt-4 text-white">
          {/* status bar */}
          <div className="flex items-center justify-between text-[0.68rem] font-semibold text-white/80">
            <span>9:41</span>
            <span className="h-5 w-20 rounded-full bg-navy" />
            <span className="flex items-center gap-1">
              <span className="flex items-end gap-px">
                <span className="h-1.5 w-[3px] rounded-sm bg-white/80" />
                <span className="h-2 w-[3px] rounded-sm bg-white/80" />
                <span className="h-2.5 w-[3px] rounded-sm bg-white/80" />
                <span className="h-3 w-[3px] rounded-sm bg-white/40" />
              </span>
              4G
            </span>
          </div>

          {/* call state */}
          <div className="mt-6 flex justify-center">
            <span className="flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-[0.7rem] font-semibold text-white ring-1 ring-white/15">
              <span className="size-1.5 rounded-full bg-[oklch(0.8_0.17_155)]" />
              Connected · 02:14
            </span>
          </div>

          {/* partner */}
          <div className="mt-7 flex flex-col items-center text-center">
            <div className="relative">
              <span className="absolute -inset-3 rounded-full border border-white/15" />
              <span className="absolute -inset-6 rounded-full border border-white/[0.07]" />
              <span className="relative flex size-20 items-center justify-center rounded-full bg-[oklch(0.83_0.15_78)] font-heading text-3xl font-extrabold text-navy">
                M
              </span>
            </div>
            <p className="mt-6 font-heading text-[1.6rem] font-bold leading-none tracking-tight">Meera</p>
            <p className="mt-1.5 text-[0.78rem] text-white/65">Pune, India</p>
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              {['music', 'cricket', 'late-night talks'].map((t) => (
                <span key={t} className="rounded-full bg-white/10 px-2.5 py-0.5 text-[0.68rem] font-medium text-white/85">
                  #{t}
                </span>
              ))}
            </div>
          </div>

          {/* live voice level */}
          <div className="mt-auto flex h-12 items-center justify-center gap-[3px]">
            {WAVE.map((h, i) => (
              <span
                key={i}
                className="vox-bar w-[3px] rounded-full bg-white/80"
                style={{ height: `${h}%`, animationDelay: `${(i % 7) * -0.17}s`, animationDuration: `${0.9 + (i % 5) * 0.12}s` }}
              />
            ))}
          </div>

          {/* controls */}
          <div className="mt-6 grid grid-cols-4 gap-2 text-center text-[0.6rem] font-medium text-white/70">
            {[
              { Icon: Mic, label: 'Mute', cls: 'bg-white/12' },
              { Icon: UserPlus, label: 'Add friend', cls: 'bg-white/12' },
              { Icon: SkipForward, label: 'Next', cls: 'bg-white text-navy' },
              { Icon: PhoneOff, label: 'End', cls: 'bg-[oklch(0.62_0.2_25)]' },
            ].map(({ Icon, label, cls }) => (
              <span key={label} className="flex flex-col items-center gap-1.5">
                <span className={`flex size-11 items-center justify-center rounded-full ${cls}`}>
                  <Icon className="size-[1.15rem]" />
                </span>
                {label}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* floating chat bubble */}
      <div className="absolute -left-24 top-[21%] hidden max-w-[10rem] rotate-[-4deg] rounded-2xl rounded-bl-md bg-white px-3.5 py-2.5 text-[0.82rem] leading-snug text-foreground shadow-lift ring-1 ring-border sm:block">
        wait, you also like AR Rahman?? 😄
      </div>

      {/* floating friend toast */}
      <div className="absolute -right-12 top-[58%] hidden items-center gap-2.5 rounded-2xl bg-white py-2.5 pl-2.5 pr-4 shadow-lift ring-1 ring-border sm:flex">
        <span className="flex size-8 items-center justify-center rounded-full bg-success/15 text-success">
          <Check className="size-4" strokeWidth={3} />
        </span>
        <span className="text-left text-[0.78rem] leading-tight text-foreground">
          <span className="block font-semibold">You and Meera</span>
          <span className="text-muted-foreground">are now friends</span>
        </span>
      </div>

      {/* sticker */}
      <div className="absolute -bottom-3 -left-6 rotate-[-8deg] rounded-xl bg-sun px-3 py-1.5 font-heading text-sm font-bold text-navy shadow-soft">
        no sign-up
      </div>
    </div>
  )
}
