'use client'

const SESSION_KEY = 'voxly_session_id'
const HANDLE_KEY = 'voxly_handle'

const ADJECTIVES = [
  'Blue',
  'Swift',
  'Cosmic',
  'Silent',
  'Golden',
  'Lucky',
  'Neon',
  'Wandering',
  'Brave',
  'Mellow',
  'Electric',
  'Sunny',
]

const ANIMALS = [
  'Fox',
  'Owl',
  'Panda',
  'Wolf',
  'Otter',
  'Falcon',
  'Koala',
  'Tiger',
  'Dolphin',
  'Lynx',
  'Raven',
  'Gecko',
]

export function getSessionId(): string {
  if (typeof window === 'undefined') return ''
  let id = localStorage.getItem(SESSION_KEY)
  if (!id) {
    id = crypto.randomUUID()
    localStorage.setItem(SESSION_KEY, id)
  }
  return id
}

export function getHandle(): string {
  if (typeof window === 'undefined') return ''
  let handle = localStorage.getItem(HANDLE_KEY)
  if (!handle) {
    const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)]
    const animal = ANIMALS[Math.floor(Math.random() * ANIMALS.length)]
    const num = Math.floor(Math.random() * 90) + 10
    handle = `${adj}${animal}${num}`
    localStorage.setItem(HANDLE_KEY, handle)
  }
  return handle
}
