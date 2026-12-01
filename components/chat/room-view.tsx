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
    <span className="flex h-4 items-end gap-0.5" aria-label={label} role="img">
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={cn('w-1 rounded-sm', i <= level ? 'bg-primary' : 'bg-border')} style={{ height: `${i * 3 + 1}px` }} />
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
    <div className="flex flex-col gap-2 border-b border-border bg-secondary/40 px-4 py-2.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={cn(
              'flex size-8 shrink-0 items-center justify-center rounded-full',
              voice.status === 'connected' ? 'bg-primary/20 text-primary' : 'bg-muted text-muted-foreground',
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
          <div className="min-w-0">
            <p className="truncate text-sm" role="status" aria-live="polite" data-testid="voice-status" data-status={voice.status}>
              {label}
            </p>
            <p className="font-mono text-[11px] text-muted-foreground">
              {formatDuration(elapsed)}
              {voice.relay && ' · relay'}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <span className="hidden items-center gap-1.5 sm:flex">
            <span className="font-mono text-[10px] text-muted-foreground">YOU</span>
            <Bars level={voice.micLevel} label="Your mic level" />
            <span className="ml-2 font-mono text-[10px] text-muted-foreground">THEM</span>
            <Bars level={voice.peerLevel} label="Partner level" />
          </span>
          <button
            type="button"
            onClick={() => vox.setMuted(!voice.muted)}
            disabled={room.ended !== null}
            aria-pressed={voice.muted}
            className={cn(
              'inline-flex h-9 items-center gap-1.5 px-3 text-sm',
              voice.muted ? 'bg-destructive text-white' : 'border border-border bg-card hover:bg-secondary',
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
          className="flex items-center justify-center gap-2 bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground"
        >
          <Volume2 className="size-4" /> Tap to hear {peer}
        </button>
      )}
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

  return (
    <div className="flex min-h-0 flex-1 flex-col" data-testid="room" data-room-id={info.id}>
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-border bg-card px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={peer.name} />
          <div className="min-w-0">
            <p className="truncate font-semibold leading-tight" data-testid="peer-name">
              {peer.name} <Flag code={peer.country} />
              {info.isFriend && <span className="ml-1.5 align-middle font-mono text-[10px] uppercase text-primary">friend</span>}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {[countryName(peer.country), genderLabel(peer.gender)].filter(Boolean).join(' · ')}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => vox.next()}
            className="inline-flex h-9 items-center gap-1.5 bg-primary px-3 text-sm font-semibold text-primary-foreground"
            data-testid="next"
          >
            <SkipForward className="size-4" aria-hidden="true" />
            {ended ? 'Next' : 'Skip'}
          </button>
          <button
            type="button"
            onClick={() => vox.endChat()}
            className="flex size-9 items-center justify-center border border-border hover:bg-secondary"
            aria-label="End chat"
            title="End chat"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>

      {/* Shared interests + actions */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-border bg-card px-3 py-2">
        {info.shared.length > 0 && (
          <span className="mr-1 text-xs text-muted-foreground">
            You both like{' '}
            {info.shared.map((s) => (
              <span key={s} className="mr-1 font-mono text-primary">
                #{s}
              </span>
            ))}
          </span>
        )}
        <div className="ml-auto flex flex-wrap gap-1.5">
          {!ended && room.friendReq !== 'friends' && (
            <button
              type="button"
              onClick={() => vox.addFriend()}
              disabled={room.friendReq === 'sent'}
              className="inline-flex h-8 items-center gap-1 border border-border px-2.5 text-xs hover:bg-secondary disabled:opacity-50"
              data-testid="add-friend"
            >
              {room.friendReq === 'received' ? <UserCheck className="size-3.5" /> : <UserPlus className="size-3.5" />}
              {room.friendReq === 'sent' ? 'Request sent' : room.friendReq === 'received' ? 'Accept friend' : 'Add friend'}
            </button>
          )}
          {isTextRoom && !ended && !info.voice && room.callReq !== 'out' && (
            <button
              type="button"
              onClick={() => void vox.requestCall()}
              className="inline-flex h-8 items-center gap-1 border border-border px-2.5 text-xs hover:bg-secondary"
            >
              <Phone className="size-3.5" /> Voice call
            </button>
          )}
          {isTextRoom && info.voice && !ended && (
            <button
              type="button"
              onClick={() => vox.stopCall()}
              className="inline-flex h-8 items-center gap-1 border border-border px-2.5 text-xs hover:bg-secondary"
            >
              <PhoneOff className="size-3.5" /> Hang up
            </button>
          )}
          {!ended && !room.game?.status.match(/invited|playing/) && (
            <button
              type="button"
              onClick={() => vox.game('invite')}
              className="inline-flex h-8 items-center gap-1 border border-border px-2.5 text-xs hover:bg-secondary"
            >
              <Gamepad2 className="size-3.5" /> Tic-tac-toe
            </button>
          )}
          {!room.reported && (
            <button
              type="button"
              onClick={() => setReporting(true)}
              className="inline-flex h-8 items-center gap-1 border border-border px-2.5 text-xs text-destructive hover:bg-destructive/10"
            >
              <FlagIcon className="size-3.5" /> Report
            </button>
          )}
          {!ended && (
            <button
              type="button"
              onClick={() => vox.blockPeer()}
              className="inline-flex h-8 items-center gap-1 border border-border px-2.5 text-xs hover:bg-secondary"
            >
              <Ban className="size-3.5" /> Block
            </button>
          )}
        </div>
      </div>

      {info.voice && !ended && <VoiceBar room={room} voice={voice} />}

      {room.callReq === 'in' && !ended && (
        <div className="flex items-center justify-between gap-2 border-b border-border bg-primary/10 px-4 py-2 text-sm">
          <span>{peer.name} wants to start a voice call</span>
          <span className="flex gap-1.5">
            <button type="button" className="bg-primary px-3 py-1 text-xs text-primary-foreground" onClick={() => void vox.answerCall(true)}>
              Accept
            </button>
            <button type="button" className="border border-border px-3 py-1 text-xs" onClick={() => void vox.answerCall(false)}>
              Decline
            </button>
          </span>
        </div>
      )}

      {room.game && <TicTacToe game={room.game} peerName={peer.name} ended={ended} />}

      {ended && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary/60 px-4 py-2.5 text-sm" data-testid="ended">
          <span>
            {room.ended === 'skip'
              ? `${peer.name} skipped.`
              : room.ended === 'disconnect'
                ? `${peer.name} lost connection.`
                : room.ended === 'self'
                  ? 'Chat ended.'
                  : `${peer.name} left.`}
            {autoNext && info.mode === 'voice' && info.kind === 'random' && room.ended !== 'self' && ' Finding someone new…'}
          </span>
          <span className="flex gap-1.5">
            {!room.reported && room.ended !== 'self' && (
              <button type="button" className="border border-border px-3 py-1 text-xs" onClick={() => setReporting(true)}>
                Report
              </button>
            )}
            <button type="button" className="bg-primary px-3 py-1 text-xs text-primary-foreground" onClick={() => vox.next()}>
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
