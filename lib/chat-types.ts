export type ChatMode = 'voice' | 'text'

export interface PeerInfo {
  handle: string
  country: string
  sessionId: string
}

export interface MatchInfo {
  roomId: string
  mode: ChatMode
  /** 'a' initiates the WebRTC offer, 'b' answers */
  role: 'a' | 'b'
  peer: PeerInfo
  sharedInterests: string[]
}

export interface ChatMessage {
  id: string
  from: string
  kind: 'text' | 'image' | 'system'
  content: string
  at: number
}

export interface MatchPreferences {
  mode: ChatMode
  country: string
  countryWanted: string
  interests: string[]
}
