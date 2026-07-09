import { Suspense } from 'react'
import type { Metadata } from 'next'
import { ChatApp } from '@/components/chat/chat-app'

export const metadata: Metadata = {
  title: 'Chat | Voxly',
  description: 'Get matched with a random stranger for a voice or text chat.',
}

export default function ChatPage() {
  return (
    <Suspense>
      <ChatApp />
    </Suspense>
  )
}
