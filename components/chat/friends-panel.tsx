'use client'

import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Ban, Check, Phone, Trash2, X } from 'lucide-react'
import { LIMITS } from '@/shared/protocol'
import { getVox, useVox } from '@/lib/realtime/client'
import { cn } from '@/lib/utils'
import { ChatLog, Composer, type LogLine } from './chat-log'
import { Avatar, Drawer, Flag, formatDuration, timeAgo } from './ui'

type Tab = 'friends' | 'requests' | 'recent' | 'blocked'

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
          <div className="grid shrink-0 grid-cols-4 border-b border-border text-xs">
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
                className={cn('h-10 border-b-2', tab === t ? 'border-primary font-semibold' : 'border-transparent text-muted-foreground')}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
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
      <p className="p-6 text-center text-sm text-muted-foreground">
        No friends yet. Tap <b>Add friend</b> during a chat — if they add you too, you can message and call each other any time.
      </p>
    )
  }
  return (
    <ul className="divide-y divide-border">
      {sorted.map((f) => (
        <li key={f.id} className="flex items-center gap-3 px-4 py-3">
          <button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => vox.openDm(f.id)}>
            <Avatar name={f.name} online={f.online} />
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">
                {f.name} <Flag code={f.country} />
              </span>
              <span className="block text-xs text-muted-foreground">
                {f.online ? (f.busy ? 'In a chat' : 'Online') : `Seen ${timeAgo(f.lastSeen)}`}
              </span>
            </span>
          </button>
          {f.unread > 0 && (
            <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground">{f.unread}</span>
          )}
          <button
            type="button"
            disabled={!f.online}
            onClick={() => void vox.ring(f.id)}
            className="flex size-9 items-center justify-center rounded-full border border-border hover:bg-secondary disabled:opacity-30"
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
  if (!requests.length) return <p className="p-6 text-center text-sm text-muted-foreground">No pending friend requests.</p>
  return (
    <ul className="divide-y divide-border">
      {requests.map((r) => (
        <li key={`${r.dir}-${r.id}`} className="flex items-center gap-3 px-4 py-3">
          <Avatar name={r.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">
              {r.name} <Flag code={r.country} />
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {r.dir === 'in' ? 'Wants to be your friend' : 'Waiting for them to accept'} · {timeAgo(r.at)}
            </p>
            {r.msg && <p className="mt-0.5 truncate text-xs italic">“{r.msg}”</p>}
          </div>
          {r.dir === 'in' && (
            <button
              type="button"
              onClick={() => vox.acceptFriend(r.id)}
              className="flex size-9 items-center justify-center bg-primary text-primary-foreground"
              aria-label={`Accept ${r.name}`}
            >
              <Check className="size-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => vox.declineFriend(r.id)}
            className="flex size-9 items-center justify-center border border-border"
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
  if (!recent.length) return <p className="p-6 text-center text-sm text-muted-foreground">Your recent chats show up here.</p>
  return (
    <ul className="divide-y divide-border">
      {recent.map((c) => (
        <li key={c.roomId} className="flex items-center gap-3 px-4 py-3">
          <Avatar name={c.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">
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
      <li className="px-4 py-3 text-xs text-muted-foreground">Recent chats are saved only in this browser.</li>
    </ul>
  )
}

function BlockedList() {
  const vox = getVox()
  const blocks = useVox((s) => s.blocks)
  useEffect(() => vox.loadBlocks(), [vox])
  if (!blocks.length) return <p className="p-6 text-center text-sm text-muted-foreground">You haven’t blocked anyone.</p>
  return (
    <ul className="divide-y divide-border">
      {blocks.map((b) => (
        <li key={b.id} className="flex items-center gap-3 px-4 py-3">
          <Avatar name={b.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{b.name}</p>
            <p className="text-xs text-muted-foreground">Blocked {timeAgo(b.at)}</p>
          </div>
          <button type="button" onClick={() => vox.unblock(b.id)} className="border border-border px-3 py-1.5 text-xs hover:bg-secondary">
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
        <button type="button" className="mt-3 block w-full underline" onClick={() => vox.openDm(null)}>
          Back
        </button>
      </div>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-2 border-b border-border px-2 py-2">
        <button type="button" onClick={() => vox.openDm(null)} className="rounded p-2 hover:bg-secondary" aria-label="Back to friends">
          <ArrowLeft className="size-4" />
        </button>
        <Avatar name={friend.name} online={friend.online} className="size-8" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">
            {friend.name} <Flag code={friend.country} />
          </p>
          <p className="text-[11px] text-muted-foreground">
            {friend.online ? (friend.busy ? 'In a chat' : 'Online') : `Seen ${timeAgo(friend.lastSeen)}`}
          </p>
        </div>
        <button
          type="button"
          disabled={!friend.online}
          onClick={() => void vox.ring(friend.id)}
          className="flex size-9 items-center justify-center rounded-full bg-primary text-primary-foreground disabled:opacity-30"
          aria-label={`Call ${friend.name}`}
        >
          <Phone className="size-4" />
        </button>
        <button type="button" onClick={() => setConfirm('remove')} className="rounded p-2 hover:bg-secondary" aria-label="Remove friend">
          <Trash2 className="size-4" />
        </button>
        <button type="button" onClick={() => setConfirm('block')} className="rounded p-2 hover:bg-secondary" aria-label="Block">
          <Ban className="size-4" />
        </button>
      </div>
      {confirm && (
        <div className="flex items-center justify-between gap-2 border-b border-border bg-destructive/10 px-4 py-2 text-xs">
          <span>{confirm === 'remove' ? `Remove ${friend.name} from friends?` : `Block ${friend.name}?`}</span>
          <span className="flex gap-1.5">
            <button
              type="button"
              className="bg-destructive px-2.5 py-1 text-white"
              onClick={() => {
                if (confirm === 'remove') vox.removeFriend(friend.id)
                else vox.blockUser(friend.id)
                setConfirm(null)
                vox.openDm(null)
              }}
            >
              Yes
            </button>
            <button type="button" className="border border-border px-2.5 py-1" onClick={() => setConfirm(null)}>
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
