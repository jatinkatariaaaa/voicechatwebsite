import { Suspense } from 'react'
import type { Metadata } from 'next'
import { ChatApp } from '@/components/chat/chat-app'

export const metadata: Metadata = {
  title: 'Start a random voice chat',
  description: 'Get matched with a random person for a free, anonymous voice or text chat. No sign-up needed.',
  alternates: { canonical: '/chat' },
}

/** Shown for a moment while the app loads (the page reads the URL, so it renders in the browser). */
function Loading() {
  return (
    <div className="flex h-dvh flex-col" aria-busy="true">
      <div className="h-16 shrink-0 border-b border-border/70" />
      <div className="flex flex-1 items-center justify-center">
        <span className="size-40 animate-pulse rounded-full bg-sun/15 ring-[10px] ring-white/[0.04] sm:size-48" />
      </div>
    </div>
  )
}

export default function ChatPage() {
  return (
    <Suspense fallback={<Loading />}>
      <ChatApp />
    </Suspense>
  )
}
