'use client'

import { useEffect, useState } from 'react'
import {
  Ban,
  Flag as FlagIcon,
  Gamepad2,
  Loader2,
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
    <span className="flex h-5 items-end gap-[3px]" aria-label={label} role="img">
      {[1, 2, 3, 4, 5].map((i) => (
        <span
          key={i}
          className={cn('w-[4px] rounded-full transition-colors', i <= level ? 'bg-white' : 'bg-white/25')}
          style={{ height: `${i * 3.5 + 2}px` }}
        />
      ))}
    </span>
  )
}

function VoiceBar({ room, voice }: { room: RoomState; voice: VoiceUi }) {
  const vox = getVox()
  const elapsed = useElapsed(room.info.startedAt, !room.ended)
  const peer = room.info.peer.name
  const label = room.peerAway
    ? `${peer}'s connection dropped, waiting…`
    : voice.status === 'mic'
      ? 'Waiting for microphone…'
      : voice.status === 'connecting'
        ? 'Connecting voice…'
        : voice.status === 'reconnecting'
          ? 'Reconnecting voice…'
          : voice.status === 'failed'
            ? voice.micError ?? 'Voice could not connect. Try Next.'
            : voice.status === 'connected'
              ? voice.peerLevel > 1
                ? `${peer} is speaking`
                : 'Connected'
              : 'Voice off'

  return (
    <div className="px-3 pt-3 sm:px-4">
      <div
        className={cn(
          'flex flex-col gap-3 rounded-3xl p-3.5 text-white shadow-soft transition-colors sm:p-4',
          voice.status === 'failed'
            ? 'bg-[linear-gradient(135deg,oklch(0.5_0.17_25),oklch(0.38_0.12_25))]'
            : 'bg-[linear-gradient(135deg,oklch(0.52_0.2_264),oklch(0.3_0.11_266))]',
        )}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className={cn(
                'flex size-10 shrink-0 items-center justify-center rounded-full',
                voice.status === 'connected' ? 'bg-white text-primary' : 'bg-white/15 text-white',
              )}
              aria-hidden="true"
            >
              {voice.status === 'connecting' || voice.status === 'reconnecting' || voice.status === 'mic' ? (
                <Loader2 className="size-[1.1rem] animate-spin" />
              ) : voice.status === 'failed' ? (
                <PhoneOff className="size-[1.1rem]" />
              ) : (
                <Volume2 className="size-[1.1rem]" />
              )}
            </span>
            <div className="min-w-0">
              <p
                className="truncate font-semibold"
                role="status"
                aria-live="polite"
                data-testid="voice-status"
                data-status={voice.status}
              >
                {label}
              </p>
              <p className="text-xs font-medium tabular-nums text-white/70">
                {formatDuration(elapsed)}
                {voice.relay && ' · relay'}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <span className="hidden items-center gap-2 sm:flex">
              <span className="text-[0.68rem] font-semibold uppercase tracking-wider text-white/60">You</span>
              <Bars level={voice.micLevel} label="Your mic level" />
              <span className="ml-1.5 text-[0.68rem] font-semibold uppercase tracking-wider text-white/60">Them</span>
              <Bars level={voice.peerLevel} label="Partner level" />
            </span>
            <button
              type="button"
              onClick={() => vox.setMuted(!voice.muted)}
              disabled={room.ended !== null}
              aria-pressed={voice.muted}
              className={cn(
                'inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors',
                voice.muted ? 'bg-white text-destructive' : 'bg-white/15 text-white ring-1 ring-white/20 hover:bg-white/25',
              )}
            >
              {voice.muted ? <MicOff className="size-4" /> : <Mic className="size-4" />}
              {voice.muted ? 'Unmute' : 'Mute'}
            </button>
          </div>
        </div>
        {voice.needsAudioUnlock && (
          <button
            type="button"
            onClick={() => vox.unlockAudio()}
            className="flex h-11 items-center justify-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-primary"
          >
            <Volume2 className="size-4" /> Tap to hear {peer}
          </button>
        )}
      </div>
    </div>
  )
}

export function RoomView() {
  const vox = getVox()
  const room = useVox((s) => s.room)
  const voice = useVox((s) => s.voice)
  const autoNext = useVox((s) => s.autoNext)
  const [reporting, setReporting] = useState(false)

  if (!room) return null
  const { info } = room
  const peer = info.peer
  const ended = room.ended !== null
  const isTextRoom = info.mode === 'text'

  const chip =
    'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-sm font-medium transition-colors hover:border-foreground/20 disabled:opacity-50'

  return (
    <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col" data-testid="room" data-room-id={info.id}>
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-border/80 px-3 py-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={peer.name} className="size-12 text-base" />
          <div className="min-w-0">
            <p className="truncate font-heading text-lg font-bold leading-tight" data-testid="peer-name">
              {peer.name} <Flag code={peer.country} />
              {info.isFriend && (
                <span className="ml-1.5 inline-flex rounded-full bg-secondary px-2 py-0.5 align-middle font-sans text-[0.7rem] font-semibold text-secondary-foreground">
                  friend
                </span>
              )}
            </p>
            <p className="truncate text-sm text-muted-foreground">
              {[countryName(peer.country), genderLabel(peer.gender)].filter(Boolean).join(' · ')}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => vox.next()}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-primary pl-4 pr-5 text-sm font-semibold text-primary-foreground shadow-[0_6px_16px_-8px_var(--primary)] transition-colors hover:bg-[oklch(0.5_0.215_264)]"
            data-testid="next"
          >
            <SkipForward className="size-4" aria-hidden="true" />
            Next
          </button>
          <button
            type="button"
            onClick={() => vox.endChat()}
            className="flex size-11 items-center justify-center rounded-full border border-border bg-card transition-colors hover:border-destructive/40 hover:text-destructive"
            aria-label="End chat"
            title="End chat"
          >
            <X className="size-[1.1rem]" />
          </button>
        </div>
      </div>

      {/* Shared interests + actions */}
      <div className="border-b border-border/80 px-3 py-2.5 sm:px-4">
        {info.shared.length > 0 && (
          <p className="mb-2 flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
            You both like
            {info.shared.map((s) => (
              <span key={s} className="rounded-full bg-sun/25 px-2.5 py-0.5 text-sm font-semibold text-foreground">
                #{s}
              </span>
            ))}
          </p>
        )}
        <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-0.5 [scrollbar-width:none] sm:-mx-4 sm:px-4 [&::-webkit-scrollbar]:hidden">
          {!ended && room.friendReq !== 'friends' && (
            <button
              type="button"
              onClick={() => vox.addFriend()}
              disabled={room.friendReq === 'sent'}
              className={cn(chip, room.friendReq === 'received' && 'border-primary bg-primary text-primary-foreground hover:border-primary')}
              data-testid="add-friend"
            >
              {room.friendReq === 'received' ? <UserCheck className="size-4" /> : <UserPlus className="size-4" />}
              {room.friendReq === 'sent' ? 'Request sent' : room.friendReq === 'received' ? 'Accept friend' : 'Add friend'}
            </button>
          )}
          {isTextRoom && !ended && !info.voice && room.callReq !== 'out' && (
            <button type="button" onClick={() => void vox.requestCall()} className={chip}>
              <Phone className="size-4" /> Voice call
            </button>
          )}
          {isTextRoom && info.voice && !ended && (
            <button type="button" onClick={() => vox.stopCall()} className={chip}>
              <PhoneOff className="size-4" /> Hang up
            </button>
          )}
          {!ended && !room.game?.status.match(/invited|playing/) && (
            <button type="button" onClick={() => vox.game('invite')} className={chip}>
              <Gamepad2 className="size-4" /> Tic-tac-toe
            </button>
          )}
          {!room.reported && (
            <button
              type="button"
              onClick={() => setReporting(true)}
              className={cn(chip, 'text-destructive hover:border-destructive/40')}
            >
              <FlagIcon className="size-4" /> Report
            </button>
          )}
          {!ended && (
            <button type="button" onClick={() => vox.blockPeer()} className={chip}>
              <Ban className="size-4" /> Block
            </button>
          )}
        </div>
      </div>

      {info.voice && !ended && <VoiceBar room={room} voice={voice} />}

      {room.callReq === 'in' && !ended && (
        <div className="mx-3 mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/25 bg-secondary px-4 py-3 text-sm sm:mx-4">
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
              className="h-9 rounded-full border border-border bg-card px-4 font-semibold"
              onClick={() => void vox.answerCall(false)}
            >
              Decline
            </button>
          </span>
        </div>
      )}

      {room.game && <TicTacToe game={room.game} peerName={peer.name} ended={ended} />}

      {ended && (
        <div
          className="mx-3 mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-sm shadow-soft sm:mx-4"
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
              className="h-9 rounded-full bg-primary px-4 font-semibold text-primary-foreground"
              onClick={() => vox.next()}
            >
              New chat
            </button>
          </span>
        </div>
      )}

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
