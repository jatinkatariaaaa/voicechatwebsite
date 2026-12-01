/**
 * Wire protocol shared by the browser client (Next.js app) and the realtime
 * server (`server/`). Everything travels as JSON text frames over a single
 * WebSocket per user: `{ t: '<type>', ...fields }`.
 *
 * This file must stay dependency-free: it is compiled into both bundles.
 */

export const PROTOCOL_VERSION = 1

/* ------------------------------------------------------------------ */
/* Limits (enforced by the server, mirrored in the UI)                 */
/* ------------------------------------------------------------------ */

export const LIMITS = {
  nameMin: 2,
  nameMax: 20,
  interestsMax: 5,
  interestLen: 24,
  countriesMax: 30,
  chatMax: 1000,
  dmMax: 2000,
  friendMsgMax: 140,
  reportDetailsMax: 500,
  imageMaxBytes: 3 * 1024 * 1024,
  signalMaxBytes: 24 * 1024,
  friendsMax: 300,
} as const

/* ------------------------------------------------------------------ */
/* Shared value types                                                  */
/* ------------------------------------------------------------------ */

export type Mode = 'voice' | 'text'
/** Self-declared gender. `x` = prefer not to say. */
export type Gender = 'm' | 'f' | 'x'
export type WantGender = 'any' | 'm' | 'f'

export const REPORT_REASONS = [
  'harassment',
  'hate',
  'sexual',
  'spam',
  'scam',
  'underage',
  'other',
] as const
export type ReportReason = (typeof REPORT_REASONS)[number]

export interface Me {
  id: string
  name: string
  gender: Gender
  country: string
  createdAt: number
  /** Identity is saved to a Google account (survives clearing the browser). */
  linked: boolean
}

export interface SearchPrefs {
  mode: Mode
  /** Normalised interest tags (lowercase, no `#`). Shared tags are preferred. */
  interests: string[]
  /** Only match people who declared this gender. */
  wantGender: WantGender
  /** Preferred countries (ISO alpha-2). Empty = anywhere. */
  countries: string[]
  /** Never match people from these countries. */
  excludeCountries: string[]
}

export interface PeerProfile {
  name: string
  country: string
  gender: Gender
  /** Only present when the peer is (or becomes) your friend. */
  id?: string
}

export interface RoomInfo {
  id: string
  kind: 'random' | 'friend'
  mode: Mode
  /** 'a' sends WebRTC offers, 'b' answers. */
  role: 'a' | 'b'
  /** Is a WebRTC voice call active in this room right now? */
  voice: boolean
  peer: PeerProfile
  shared: string[]
  isFriend: boolean
  startedAt: number
  /** Peer temporarily disconnected and may come back. */
  peerAway: boolean
}

export interface FriendInfo {
  id: string
  name: string
  country: string
  online: boolean
  /** In a chat/call right now. */
  busy: boolean
  lastSeen: number
  unread: number
  since: number
}

export interface FriendRequestInfo {
  /** The other user's id. */
  id: string
  name: string
  country: string
  msg: string
  at: number
  dir: 'in' | 'out'
}

export interface BlockedUser {
  id: string
  name: string
  at: number
}

export interface DirectMessage {
  id: number
  from: string
  to: string
  text?: string
  /** Path of an image served by the realtime server, e.g. `/i/abc`. */
  img?: string
  at: number
  read: boolean
}

export interface IceServer {
  urls: string | string[]
  username?: string
  credential?: string
}

export interface GameState {
  kind: 'tictactoe'
  status: 'invited' | 'playing' | 'won' | 'draw' | 'declined' | 'quit'
  /** 9 cells, '' | 'X' | 'O' */
  board: string[]
  /** Which symbol the receiving client plays. */
  you: 'X' | 'O'
  /** Whose turn: 'X' | 'O' */
  turn: 'X' | 'O'
  winner: '' | 'X' | 'O'
  line: number[]
  /** Who sent the invite: 'me' | 'peer' */
  invitedBy: 'me' | 'peer'
}

/* ------------------------------------------------------------------ */
/* WebRTC signaling payload (relayed opaquely by the server)           */
/* ------------------------------------------------------------------ */

export interface SignalData {
  /**
   * Peer-connection id (random 31-bit int picked by role 'a' for every new
   * RTCPeerConnection; ICE restarts keep it). Data for other epochs is ignored.
   */
  e: number
  /**
   * offer/answer: SDP exchange (offers only ever come from role 'a').
   * cand: trickled ICE candidate.
   * restart: role 'b' asks role 'a' to restart ICE / renegotiate.
   * bye: sender tore down its peer connection.
   */
  k: 'offer' | 'answer' | 'cand' | 'restart' | 'bye'
  sdp?: string
  c?: { candidate: string; sdpMid: string | null; sdpMLineIndex: number | null; usernameFragment?: string }
  /** For 'restart': ask for a brand-new peer connection instead of an ICE restart. */
  full?: boolean
}

/* ------------------------------------------------------------------ */
/* Client -> Server                                                    */
/* ------------------------------------------------------------------ */

export type ClientMessage =
  | {
      t: 'hello'
      v: number
      /** Identity token from a previous `welcome`. */
      token?: string
      /** One-time device-link code (moves an identity to this device). */
      link?: string
      name?: string
      gender?: Gender
      /** Country hint (used only when the server has no trusted geo header). */
      country?: string
      /** User confirmed they are 18+ and accept the rules. */
      ageOk: boolean
      /** Cloudflare Turnstile token (only needed for new identities when enabled). */
      captcha?: string
    }
  | { t: 'ping' }
  | { t: 'bye' }
  | { t: 'profile'; name?: string; gender?: Gender }
  | { t: 'find'; prefs: SearchPrefs }
  | { t: 'cancel' }
  | { t: 'leave'; r: string; reason?: 'skip' | 'end' }
  | { t: 'signal'; r: string; d: SignalData }
  | { t: 'chat'; r: string; text: string; cid: string }
  | { t: 'typing'; r: string }
  | { t: 'call_req'; r: string }
  | { t: 'call_res'; r: string; accept: boolean }
  | { t: 'call_stop'; r: string }
  | { t: 'friend_req'; r: string; msg?: string }
  | { t: 'friend_accept'; id: string }
  | { t: 'friend_decline'; id: string }
  | { t: 'friend_remove'; id: string }
  | { t: 'block'; r?: string; id?: string }
  | { t: 'unblock'; id: string }
  | { t: 'blocks' }
  | { t: 'report'; r: string; reason: ReportReason; details?: string }
  | { t: 'dm'; to: string; text: string; cid: string }
  | { t: 'dm_history'; with: string; before?: number }
  | { t: 'dm_read'; with: string }
  | { t: 'ring'; to: string }
  | { t: 'ring_answer'; id: string; accept: boolean }
  | { t: 'ring_cancel'; id: string }
  | { t: 'game'; r: string; op: 'invite' | 'accept' | 'decline' | 'move' | 'quit'; cell?: number }
  | { t: 'link_create' }
  /** Google Identity Services ID token ("credential"). */
  | { t: 'google'; credential: string }
  | { t: 'google_unlink' }

/* ------------------------------------------------------------------ */
/* Server -> Client                                                    */
/* ------------------------------------------------------------------ */

export type ErrorCode =
  | 'bad_request'
  | 'rate_limited'
  | 'not_in_room'
  | 'not_friends'
  | 'age_required'
  | 'version'
  | 'server_full'
  | 'captcha'
  | 'auth'
  | 'link_invalid'
  | 'too_many_identities'
  | 'mic_required'
  | 'friends_full'
  | 'internal'

export type RoomEndReason =
  /** You left / skipped. */
  | 'self'
  /** Peer pressed skip / next. */
  | 'skip'
  /** Peer ended the chat (or blocked/reported you; we do not reveal which). */
  | 'left'
  /** Peer lost connection and did not come back in time. */
  | 'disconnect'
  /** You were banned. */
  | 'banned'
  /** This session was replaced by another tab/device. */
  | 'replaced'

export type RingEndReason =
  | 'accepted'
  | 'declined'
  | 'cancelled'
  | 'timeout'
  | 'offline'
  | 'busy'
  | 'not_friends'

export type ServerMessage =
  | {
      t: 'welcome'
      token: string
      me: Me
      isNew: boolean
      ice: IceServer[]
      online: number
      friends: FriendInfo[]
      requests: FriendRequestInfo[]
      /** Set when you reconnected into a chat that is still alive. */
      room: RoomInfo | null
      serverTime: number
    }
  | { t: 'pong'; at: number }
  | { t: 'error'; code: ErrorCode; msg?: string; ref?: string; retryIn?: number }
  | { t: 'banned'; until: number; reason: string }
  | { t: 'replaced' }
  | { t: 'online'; n: number }
  | { t: 'ice'; servers: IceServer[] }
  | { t: 'me'; me: Me }
  | { t: 'searching'; since: number; mode: Mode }
  | { t: 'idle' }
  | { t: 'matched'; room: RoomInfo }
  | { t: 'room_end'; r: string; reason: RoomEndReason }
  | { t: 'peer_away'; r: string }
  | { t: 'peer_back'; r: string }
  | { t: 'signal'; r: string; d: SignalData }
  | { t: 'chat'; r: string; id: string; text?: string; img?: string; at: number }
  | { t: 'chat_ack'; cid: string; id: string; at: number }
  | { t: 'chat_rej'; cid: string; reason: 'links' | 'rate' | 'too_long' | 'empty' | 'spam' }
  | { t: 'typing'; r: string }
  | { t: 'call_req'; r: string }
  | { t: 'call_res'; r: string; accept: boolean }
  | { t: 'voice'; r: string; on: boolean }
  | { t: 'friend_req'; req: FriendRequestInfo; r?: string }
  | { t: 'friend_req_sent'; req: FriendRequestInfo; r?: string }
  | { t: 'friend_req_gone'; id: string }
  | { t: 'friend_added'; friend: FriendInfo; r?: string }
  | { t: 'friend_removed'; id: string }
  | { t: 'presence'; id: string; online: boolean; busy: boolean; lastSeen: number }
  | { t: 'blocks'; list: BlockedUser[] }
  | { t: 'blocked'; id: string }
  | { t: 'report_ok'; r: string }
  | { t: 'dm'; msg: DirectMessage }
  | { t: 'dm_ack'; cid: string; msg: DirectMessage }
  | { t: 'dm_rej'; cid: string; reason: 'not_friends' | 'rate' | 'too_long' | 'empty' }
  | { t: 'dm_history'; with: string; msgs: DirectMessage[]; more: boolean }
  | { t: 'ring_in'; id: string; from: { id: string; name: string; country: string } }
  | { t: 'ring_out'; id: string; to: string }
  | { t: 'ring_end'; id: string; reason: RingEndReason }
  | { t: 'game'; r: string; state: GameState | null }
  | { t: 'link_code'; code: string; expires: number }
  /** This Google account belongs to another identity: reconnect with this token. */
  | { t: 'switch'; token: string }
  | { t: 'notice'; level: 'info' | 'warn'; msg: string }

export type ServerMessageType = ServerMessage['t']
export type ClientMessageType = ClientMessage['t']
