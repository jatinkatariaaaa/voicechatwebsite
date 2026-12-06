'use client'

import { useEffect, useState, type ReactNode } from 'react'
import {
  Ban,
  Flag as FlagIcon,
  Gamepad2,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  SkipForward,
  UserCheck,
  UserPlus,
  Volume2,
  X,
} from 'lucide-react'
import { countryName } from '@/lib/countries'
import { getVox, useVox, type RoomState } from '@/lib/realtime/client'
import type { VoiceUi } from '@/lib/realtime/voice'
import { cn } from '@/lib/utils'
import { ChatLog, Composer } from './chat-log'
import { ReportDialog } from './report-dialog'
import { TicTacToe } from './tictactoe'
import { Avatar, Flag, formatDuration, genderLabel } from './ui'

function useElapsed(since: number, running: boolean) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!running) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [running])
  return Math.max(0, Math.floor((now - since) / 1000))
}

function Bars({ level, label }: { level: number; label: string }) {
  return (
    <span className="flex h-4 items-end gap-[3px]" aria-label={label} role="img">
      {[1, 2, 3, 4, 5].map((i) => (
        <span
          key={i}
          className={cn('w-[3px] rounded-full transition-colors', i <= level ? 'bg-success' : 'bg-white/15')}
          style={{ height: `${i * 2.6 + 3}px` }}
        />
      ))}
    </span>
  )
}

function voiceLabel(room: RoomState, voice: VoiceUi): string {
  const peer = room.info.peer.name
  if (room.peerAway) return `${peer}'s connection dropped, waiting…`
  switch (voice.status) {
    case 'mic':
      return 'Waiting for microphone…'
    case 'connecting':
      return 'Connecting voice…'
    case 'reconnecting':
      return 'Reconnecting voice…'
    case 'failed':
      return voice.micError ?? 'Voice could not connect. Try Next.'
    case 'connected':
      return voice.peerLevel > 1 ? `${peer} is speaking` : 'Connected'
    default:
      return 'Voice off'
  }
}

/** Round call control with its label underneath (Mute, Next, Add friend…). */
function Control({
  icon,
  label,
  tone = 'default',
  className,
  ...props
}: {
  icon: ReactNode
  label: ReactNode
  tone?: 'default' | 'sun' | 'active' | 'danger' | 'warn'
} & React.ComponentProps<'button'>) {
  return (
    <button
      type="button"
      className={cn(
        'group flex w-16 shrink-0 flex-col items-center gap-1.5 text-[0.72rem] font-semibold text-foreground/80 transition-opacity disabled:opacity-45 sm:w-[4.6rem] sm:text-xs',
        className,
      )}
      {...props}
    >
      <span
        className={cn(
          'flex size-12 items-center justify-center rounded-full ring-1 transition-[transform,background-color,filter] group-enabled:group-hover:-translate-y-0.5 group-active:scale-95 sm:size-14 [&_svg]:size-5 sm:[&_svg]:size-[1.35rem]',
          tone === 'default' && 'bg-white/[0.06] text-foreground ring-border group-enabled:group-hover:bg-white/[0.11]',
          tone === 'sun' && 'btn-sun ring-transparent',
          tone === 'active' && 'bg-primary text-primary-foreground ring-primary shadow-[0_8px_22px_-8px_var(--primary)]',
          tone === 'danger' && 'bg-destructive text-white ring-transparent shadow-[0_8px_22px_-10px_var(--destructive)]',
          tone === 'warn' && 'bg-white/[0.06] text-destructive ring-border group-enabled:group-hover:bg-destructive/15',
        )}
        aria-hidden="true"
      >
        {icon}
      </span>
      <span className="line-clamp-2 max-w-full text-center leading-tight">{label}</span>
    </button>
  )
}

const pill =
  'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-border bg-white/[0.04] px-3.5 text-sm font-medium transition-colors hover:border-foreground/25 hover:bg-white/[0.08] disabled:opacity-50 [&_svg]:size-4'

export function RoomView() {
  const vox = getVox()
  const room = useVox((s) => s.room)
  const voice = useVox((s) => s.voice)
  const autoNext = useVox((s) => s.autoNext)
  const [reporting, setReporting] = useState(false)
  const elapsed = useElapsed(room?.info.startedAt ?? 0, !!room && room.ended === null)

  if (!room) return null
  const { info } = room
  const peer = info.peer
  const ended = room.ended !== null
  const isTextRoom = info.mode === 'text'
  const voiceOn = info.voice && !ended
  const speaking = voiceOn && voice.status === 'connected' && voice.peerLevel > 1
  const details = [countryName(peer.country), genderLabel(peer.gender)].filter(Boolean).join(' · ')

  return (
    <div
      className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden"
      data-testid="room"
      data-room-id={info.id}
    >
      {/* ---------- Call stage ---------- */}
      <section
        aria-label={`Chat with ${peer.name}`}
        className="relative flex shrink-0 flex-col border-b border-border/70 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:border-b-0"
      >
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <div className="absolute left-1/2 top-[38%] size-[36rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(68_102_242/0.22),transparent)] lg:size-[46rem]" />
        </div>

        <div className="relative mx-auto flex w-full max-w-xl flex-col gap-4 px-4 py-4 sm:px-6 lg:my-auto lg:items-center lg:gap-6 lg:py-10">
          {/* Who */}
          <div className="flex items-center gap-3.5 lg:flex-col lg:gap-5 lg:text-center">
            <div className="relative shrink-0">
              <span
                aria-hidden="true"
                className={cn(
                  'absolute -inset-1 rounded-full bg-success/25 transition-[opacity,transform] duration-150 lg:-inset-3',
                  speaking ? 'opacity-100' : 'opacity-0',
                )}
                style={{ transform: `scale(${speaking ? 1 + voice.peerLevel * 0.025 : 1})` }}
              />
              <span
                aria-hidden="true"
                className="absolute -inset-4 hidden rounded-full border border-brand/10 lg:block"
              />
              <span
                aria-hidden="true"
                className="absolute -inset-9 hidden rounded-full border border-brand/[0.06] lg:block"
              />
              <Avatar
                name={peer.name}
                className="size-14 text-lg ring-4 ring-background lg:size-36 lg:text-5xl lg:ring-8"
              />
            </div>
            <div className="min-w-0 flex-1 lg:flex-none">
              <p
                className="truncate font-heading text-xl font-bold leading-tight tracking-tight lg:text-[2rem]"
                data-testid="peer-name"
              >
                {peer.name} <Flag code={peer.country} />
                {info.isFriend && (
                  <span className="ml-1.5 inline-flex rounded-full bg-primary/20 px-2 py-0.5 align-middle font-sans text-[0.7rem] font-semibold text-brand">
                    friend
                  </span>
                )}
              </p>
              <p className="mt-0.5 truncate text-sm text-muted-foreground lg:mt-1.5">
                {details || (info.kind === 'friend' ? 'Friend call' : 'Random stranger')}
              </p>
            </div>
            {!voiceOn && (
              <span className="shrink-0 rounded-full bg-white/[0.05] px-2.5 py-1 text-xs font-semibold tabular-nums text-muted-foreground ring-1 ring-border lg:hidden">
                {formatDuration(elapsed)}
              </span>
            )}
          </div>

          {info.shared.length > 0 && (
            <p className="-mt-1 flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground lg:-mt-2 lg:justify-center">
              You both like
              {info.shared.map((s) => (
                <span key={s} className="rounded-full bg-sun/15 px-2.5 py-0.5 text-sm font-semibold text-sun">
                  #{s}
                </span>
              ))}
            </p>
          )}

          {/* Voice status */}
          {voiceOn ? (
            <div
              className={cn(
                'flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 ring-1 lg:w-full lg:max-w-sm',
                voice.status === 'failed'
                  ? 'bg-destructive/10 text-destructive ring-destructive/25'
                  : 'bg-white/[0.04] ring-border',
              )}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className={cn(
                    'flex size-8 shrink-0 items-center justify-center rounded-full',
                    voice.status === 'connected' ? 'bg-success/15 text-success' : 'bg-white/[0.06] text-muted-foreground',
                    voice.status === 'failed' && 'bg-destructive/15 text-destructive',
                  )}
                  aria-hidden="true"
                >
                  {voice.status === 'connecting' || voice.status === 'reconnecting' || voice.status === 'mic' ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : voice.status === 'failed' ? (
                    <PhoneOff className="size-4" />
                  ) : (
                    <Volume2 className="size-4" />
                  )}
                </span>
                <div className="min-w-0 text-left">
                  <p
                    className="truncate text-sm font-semibold"
                    role="status"
                    aria-live="polite"
                    data-testid="voice-status"
                    data-status={voice.status}
                  >
                    {voiceLabel(room, voice)}
                  </p>
                  <p className="text-xs font-medium tabular-nums text-muted-foreground">
                    {formatDuration(elapsed)}
                    {voice.relay && ' · relay'}
                  </p>
                </div>
              </div>
              <span className="flex shrink-0 items-center gap-1.5">
                <span className="text-[0.62rem] font-bold uppercase tracking-wider text-muted-foreground">You</span>
                <Bars level={voice.micLevel} label="Your mic level" />
                <span className="ml-1 text-[0.62rem] font-bold uppercase tracking-wider text-muted-foreground">Them</span>
                <Bars level={voice.peerLevel} label="Partner level" />
              </span>
            </div>
          ) : (
            !ended && (
              <p className="hidden items-center gap-2 text-sm text-muted-foreground lg:flex">
                <MessageSquare className="size-4 text-brand" aria-hidden="true" />
                Text chat · <span className="tabular-nums">{formatDuration(elapsed)}</span>
              </p>
            )
          )}

          {voiceOn && voice.needsAudioUnlock && (
            <button
              type="button"
              onClick={() => vox.unlockAudio()}
              className="btn-sun flex h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold lg:w-full lg:max-w-sm"
            >
              <Volume2 className="size-4" aria-hidden="true" /> Tap to hear {peer.name}
            </button>
          )}

          {/* Main controls */}
          <div className="flex items-start justify-between gap-1 sm:justify-center sm:gap-3">
            {voiceOn && (
              <Control
                icon={voice.muted ? <MicOff /> : <Mic />}
                label={voice.muted ? 'Unmute' : 'Mute'}
                tone={voice.muted ? 'active' : 'default'}
                aria-pressed={voice.muted}
                onClick={() => vox.setMuted(!voice.muted)}
              />
            )}
            <Control icon={<SkipForward />} label="Next" tone="sun" onClick={() => vox.next()} data-testid="next" />
            {!ended && room.friendReq !== 'friends' && (
              <Control
                icon={room.friendReq === 'received' ? <UserCheck /> : <UserPlus />}
                label={room.friendReq === 'sent' ? 'Request sent' : room.friendReq === 'received' ? 'Accept friend' : 'Add friend'}
                tone={room.friendReq === 'received' ? 'active' : 'default'}
                disabled={room.friendReq === 'sent'}
                onClick={() => vox.addFriend()}
                data-testid="add-friend"
              />
            )}
            {!room.reported && (
              <Control icon={<FlagIcon />} label="Report" tone="warn" onClick={() => setReporting(true)} />
            )}
            <Control
              icon={<X />}
              label={<span aria-hidden="true">End</span>}
              tone="danger"
              onClick={() => vox.endChat()}
              aria-label="End chat"
              title="End chat"
            />
          </div>

          {/* Extras */}
          {!ended && (
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] sm:mx-0 sm:justify-center sm:px-0 [&::-webkit-scrollbar]:hidden">
              {isTextRoom && !info.voice && room.callReq !== 'out' && (
                <button type="button" onClick={() => void vox.requestCall()} className={pill}>
                  <Phone aria-hidden="true" /> Voice call
                </button>
              )}
              {isTextRoom && info.voice && (
                <button type="button" onClick={() => vox.stopCall()} className={pill}>
                  <PhoneOff aria-hidden="true" /> Hang up
                </button>
              )}
              {!room.game?.status.match(/invited|playing/) && (
                <button type="button" onClick={() => vox.game('invite')} className={pill}>
                  <Gamepad2 aria-hidden="true" /> Tic-tac-toe
                </button>
              )}
              <button type="button" onClick={() => vox.blockPeer()} className={pill}>
                <Ban aria-hidden="true" /> Block
              </button>
            </div>
          )}

          {room.callReq === 'in' && !ended && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand/25 bg-primary/10 px-4 py-3 text-sm lg:w-full lg:max-w-sm">
              <span className="font-medium text-secondary-foreground">{peer.name} wants to start a voice call</span>
              <span className="flex gap-2">
                <button
                  type="button"
                  className="h-9 rounded-full bg-primary px-4 font-semibold text-primary-foreground"
                  onClick={() => void vox.answerCall(true)}
                >
                  Accept
                </button>
                <button
                  type="button"
                  className="h-9 rounded-full border border-border bg-white/[0.04] px-4 font-semibold"
                  onClick={() => void vox.answerCall(false)}
                >
                  Decline
                </button>
              </span>
            </div>
          )}

          {room.game && (
            <div className="lg:w-full lg:max-w-sm">
              <TicTacToe game={room.game} peerName={peer.name} ended={ended} />
            </div>
          )}

          {ended && (
            <div
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card/80 px-4 py-3 text-sm shadow-soft lg:w-full lg:max-w-sm"
              data-testid="ended"
            >
              <span className="font-medium">
                {room.ended === 'skip'
                  ? `${peer.name} skipped.`
                  : room.ended === 'disconnect'
                    ? `${peer.name} lost connection.`
                    : room.ended === 'self'
                      ? 'Chat ended.'
                      : `${peer.name} left.`}
                {autoNext && info.mode === 'voice' && info.kind === 'random' && room.ended !== 'self' && (
                  <span className="text-muted-foreground"> Finding someone new…</span>
                )}
              </span>
              <span className="flex gap-2">
                {!room.reported && room.ended !== 'self' && (
                  <button
                    type="button"
                    className="h-9 rounded-full border border-border px-4 font-semibold text-destructive"
                    onClick={() => setReporting(true)}
                  >
                    Report
                  </button>
                )}
                <button
                  type="button"
                  className="btn-sun h-9 rounded-full px-4 font-semibold"
                  onClick={() => vox.next()}
                >
                  New chat
                </button>
              </span>
            </div>
          )}
        </div>
      </section>

      {/* ---------- Chat panel ---------- */}
      <section
        aria-label="Chat"
        className="flex min-h-[16rem] flex-1 flex-col bg-surface/60 lg:w-[21.5rem] lg:flex-none lg:border-l lg:border-border/70 xl:w-[25rem]"
      >
        <header className="hidden h-14 shrink-0 items-center justify-between gap-3 border-b border-border/70 px-4 lg:flex">
          <p className="flex items-center gap-2 font-heading font-bold">
            <MessageSquare className="size-4 text-brand" aria-hidden="true" />
            Chat
          </p>
          <p className="text-xs text-muted-foreground">
            {info.kind === 'friend' ? 'Only you two can see this' : 'Random chats are never stored'}
          </p>
        </header>
        <ChatLog
          lines={room.lines}
          peerName={peer.name}
          peerTyping={room.peerTyping && !ended}
          empty={`Say hi to ${peer.name}! ${info.mode === 'voice' ? 'You can also type here.' : 'Random chats are never stored.'}`}
        />
        <Composer
          disabled={ended}
          onSend={(t) => vox.sendChat(t)}
          onTyping={() => vox.typing()}
          onImage={(f) => vox.sendImage(f)}
        />
      </section>

      {reporting && (
        <ReportDialog
          name={peer.name}
          onClose={() => setReporting(false)}
          onSubmit={(reason, details) => {
            vox.report(reason, details, info.id)
            setReporting(false)
          }}
        />
      )}
    </div>
  )
}
