'use client'

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { ArrowLeft, Ban, Check, Clock3, Inbox, Phone, ShieldCheck, Trash2, UsersRound, X, type LucideIcon } from 'lucide-react'
import { LIMITS } from '@/shared/protocol'
import { getVox, useVox } from '@/lib/realtime/client'
import { cn } from '@/lib/utils'
import { ChatLog, Composer, type LogLine } from './chat-log'
import { Avatar, Drawer, Flag, formatDuration, timeAgo } from './ui'

type Tab = 'friends' | 'requests' | 'recent' | 'blocked'

const row = 'flex items-center gap-3 rounded-2xl border border-border/70 bg-card px-3 py-2.5'
const iconBtn =
  'flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground'

function Empty({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-secondary text-primary" aria-hidden="true">
        <Icon className="size-6" />
      </span>
      <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted-foreground">{children}</p>
    </div>
  )
}

export function FriendsPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const activeDm = useVox((s) => s.activeDm)
  const requests = useVox((s) => s.requests)
  const incoming = requests.filter((r) => r.dir === 'in').length
  const [tab, setTab] = useState<Tab>('friends')

  return (
    <Drawer open={open} onClose={onClose} title="Friends">
      {activeDm ? (
        <DmView friendId={activeDm} />
      ) : (
        <>
          <div className="mx-4 mt-4 grid shrink-0 grid-cols-4 gap-1 rounded-full bg-secondary/80 p-1 text-xs">
            {(
              [
                ['friends', 'Friends'],
                ['requests', `Requests${incoming ? ` (${incoming})` : ''}`],
                ['recent', 'Recent'],
                ['blocked', 'Blocked'],
              ] as [Tab, string][]
            ).map(([t, label]) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                aria-pressed={tab === t}
                className={cn(
                  'h-9 truncate rounded-full px-1 font-semibold transition-colors',
                  tab === t ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4 pt-3">
            {tab === 'friends' && <FriendList />}
            {tab === 'requests' && <RequestList />}
            {tab === 'recent' && <RecentList />}
            {tab === 'blocked' && <BlockedList />}
          </div>
        </>
      )}
    </Drawer>
  )
}

function FriendList() {
  const vox = getVox()
  const friends = useVox((s) => s.friends)
  const sorted = useMemo(
    () => [...friends].sort((a, b) => Number(b.online) - Number(a.online) || b.unread - a.unread || a.name.localeCompare(b.name)),
    [friends],
  )
  if (!sorted.length) {
    return (
      <Empty icon={UsersRound}>
        No friends yet. Tap <b className="text-foreground">Add friend</b> during a chat — if they add you too, you can message
        and call each other any time.
      </Empty>
    )
  }
  return (
    <ul className="flex flex-col gap-2">
      {sorted.map((f) => (
        <li key={f.id} className={row}>
          <button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => vox.openDm(f.id)}>
            <Avatar name={f.name} online={f.online} />
            <span className="min-w-0">
              <span className="block truncate font-semibold">
                {f.name} <Flag code={f.country} />
              </span>
              <span className={cn('block text-xs', f.online ? 'font-medium text-success' : 'text-muted-foreground')}>
                {f.online ? (f.busy ? 'In a chat' : 'Online') : `Seen ${timeAgo(f.lastSeen)}`}
              </span>
            </span>
          </button>
          {f.unread > 0 && (
            <span className="min-w-6 rounded-full bg-primary px-1.5 py-0.5 text-center text-[11px] font-bold text-primary-foreground">
              {f.unread}
            </span>
          )}
          <button
            type="button"
            disabled={!f.online}
            onClick={() => void vox.ring(f.id)}
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-primary transition-colors enabled:hover:bg-primary enabled:hover:text-primary-foreground disabled:opacity-35"
            aria-label={`Call ${f.name}`}
          >
            <Phone className="size-4" />
          </button>
        </li>
      ))}
    </ul>
  )
}

function RequestList() {
  const vox = getVox()
  const requests = useVox((s) => s.requests)
  if (!requests.length) return <Empty icon={Inbox}>No pending friend requests.</Empty>
  return (
    <ul className="flex flex-col gap-2">
      {requests.map((r) => (
        <li key={`${r.dir}-${r.id}`} className={row}>
          <Avatar name={r.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">
              {r.name} <Flag code={r.country} />
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {r.dir === 'in' ? 'Wants to be your friend' : 'Waiting for them to accept'} · {timeAgo(r.at)}
            </p>
            {r.msg && <p className="mt-1 truncate rounded-lg bg-secondary/70 px-2 py-1 text-xs">“{r.msg}”</p>}
          </div>
          {r.dir === 'in' && (
            <button
              type="button"
              onClick={() => vox.acceptFriend(r.id)}
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
              aria-label={`Accept ${r.name}`}
            >
              <Check className="size-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => vox.declineFriend(r.id)}
            className="flex size-10 shrink-0 items-center justify-center rounded-full border border-border transition-colors hover:bg-secondary"
            aria-label={r.dir === 'in' ? `Decline ${r.name}` : `Cancel request to ${r.name}`}
          >
            <X className="size-4" />
          </button>
        </li>
      ))}
    </ul>
  )
}

function RecentList() {
  const recent = useVox((s) => s.recent)
  if (!recent.length) return <Empty icon={Clock3}>Your recent chats show up here.</Empty>
  return (
    <ul className="flex flex-col gap-2">
      {recent.map((c) => (
        <li key={c.roomId} className={row}>
          <Avatar name={c.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">
              {c.name} <Flag code={c.country} />
            </p>
            <p className="text-xs text-muted-foreground">
              {c.mode === 'voice' ? 'Voice' : 'Text'}
              {c.kind === 'friend' ? ' · friend call' : ''} · {timeAgo(c.at)}
              {c.durationSec > 0 && ` · ${formatDuration(c.durationSec)}`}
            </p>
          </div>
        </li>
      ))}
      <li className="px-2 pt-1 text-center text-xs text-muted-foreground">Recent chats are saved only in this browser.</li>
    </ul>
  )
}

function BlockedList() {
  const vox = getVox()
  const blocks = useVox((s) => s.blocks)
  useEffect(() => vox.loadBlocks(), [vox])
  if (!blocks.length) return <Empty icon={ShieldCheck}>You haven’t blocked anyone.</Empty>
  return (
    <ul className="flex flex-col gap-2">
      {blocks.map((b) => (
        <li key={b.id} className={row}>
          <Avatar name={b.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{b.name}</p>
            <p className="text-xs text-muted-foreground">Blocked {timeAgo(b.at)}</p>
          </div>
          <button
            type="button"
            onClick={() => vox.unblock(b.id)}
            className="h-9 shrink-0 rounded-full border border-border px-4 text-xs font-semibold transition-colors hover:bg-secondary"
          >
            Unblock
          </button>
        </li>
      ))}
    </ul>
  )
}

function DmView({ friendId }: { friendId: string }) {
  const vox = getVox()
  const friend = useVox((s) => s.friends.find((f) => f.id === friendId))
  const thread = useVox((s) => s.dms[friendId])
  const meId = useVox((s) => s.me?.id)
  const [confirm, setConfirm] = useState<'remove' | 'block' | null>(null)

  const lines: LogLine[] = useMemo(
    () =>
      (thread?.msgs ?? []).map((m) => ({
        id: m.cid ?? m.id,
        from: m.from === meId ? 'me' : 'peer',
        text: m.text,
        img: m.img,
        status: m.failed ? 'failed' : m.id < 0 ? 'sending' : 'sent',
      })),
    [thread, meId],
  )

  if (!friend) {
    return (
      <div className="p-6 text-center text-sm text-muted-foreground">
        This friend is no longer on your list.
        <button
          type="button"
          className="mx-auto mt-4 flex h-10 items-center rounded-full border border-border bg-card px-5 font-semibold text-foreground"
          onClick={() => vox.openDm(null)}
        >
          Back
        </button>
      </div>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-2 border-b border-border/80 px-3 py-2.5">
        <button type="button" onClick={() => vox.openDm(null)} className={iconBtn} aria-label="Back to friends">
          <ArrowLeft className="size-[1.1rem]" />
        </button>
        <Avatar name={friend.name} online={friend.online} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">
            {friend.name} <Flag code={friend.country} />
          </p>
          <p className={cn('text-xs', friend.online ? 'font-medium text-success' : 'text-muted-foreground')}>
            {friend.online ? (friend.busy ? 'In a chat' : 'Online') : `Seen ${timeAgo(friend.lastSeen)}`}
          </p>
        </div>
        <button
          type="button"
          disabled={!friend.online}
          onClick={() => void vox.ring(friend.id)}
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_6px_16px_-8px_var(--primary)] disabled:opacity-35 disabled:shadow-none"
          aria-label={`Call ${friend.name}`}
        >
          <Phone className="size-4" />
        </button>
        <button type="button" onClick={() => setConfirm('remove')} className={iconBtn} aria-label="Remove friend">
          <Trash2 className="size-[1.05rem]" />
        </button>
        <button type="button" onClick={() => setConfirm('block')} className={iconBtn} aria-label="Block">
          <Ban className="size-[1.05rem]" />
        </button>
      </div>
      {confirm && (
        <div className="mx-3 mt-3 flex items-center justify-between gap-3 rounded-2xl bg-destructive/10 px-4 py-2.5 text-sm">
          <span className="font-medium text-destructive">{confirm === 'remove' ? `Remove ${friend.name} from friends?` : `Block ${friend.name}?`}</span>
          <span className="flex shrink-0 gap-2">
            <button
              type="button"
              className="h-8 rounded-full bg-destructive px-4 text-xs font-semibold text-white"
              onClick={() => {
                if (confirm === 'remove') vox.removeFriend(friend.id)
                else vox.blockUser(friend.id)
                setConfirm(null)
                vox.openDm(null)
              }}
            >
              Yes
            </button>
            <button
              type="button"
              className="h-8 rounded-full border border-border bg-card px-4 text-xs font-semibold"
              onClick={() => setConfirm(null)}
            >
              No
            </button>
          </span>
        </div>
      )}
      <ChatLog
        lines={lines}
        peerName={friend.name}
        empty={thread?.loading ? 'Loading…' : `Say hi to ${friend.name}. Messages are kept for 14 days.`}
        hasOlder={!!thread?.more && lines.length > 0}
        onLoadOlder={() => vox.loadOlderDm(friend.id)}
      />
      <Composer
        maxLength={LIMITS.dmMax}
        onSend={(t) => vox.sendDm(friend.id, t)}
        onImage={(f) => vox.sendDmImage(friend.id, f)}
      />
    </div>
  )
}
