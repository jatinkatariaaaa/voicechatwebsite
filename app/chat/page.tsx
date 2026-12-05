import { Suspense } from 'react'
import type { Metadata } from 'next'
import { ChatApp } from '@/components/chat/chat-app'

export const metadata: Metadata = {
  title: 'Start a random voice chat',
  description: 'Get matched with a random person for a free, anonymous voice or text chat. No sign-up needed.',
  alternates: { canonical: '/chat' },
}

export default function ChatPage() {
  return (
    <Suspense>
      <ChatApp />
    </Suspense>
  )
}
