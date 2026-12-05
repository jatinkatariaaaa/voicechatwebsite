/**
 * Contact form rules, shared by the website (instant feedback) and the
 * realtime server (the check that counts). Dependency-free.
 */

export const CONTACT_TOPICS = [
  { id: 'general', label: 'General question' },
  { id: 'feedback', label: 'Feedback or an idea' },
  { id: 'bug', label: 'Something is not working' },
  { id: 'safety', label: 'Safety or abuse' },
  { id: 'ban', label: 'Ban appeal' },
  { id: 'business', label: 'Business or press' },
] as const

export type ContactTopic = (typeof CONTACT_TOPICS)[number]['id']

export const CONTACT_LIMITS = {
  nameMax: 80,
  emailMax: 200,
  messageMin: 10,
  messageMax: 4000,
} as const

export interface ContactInput {
  name: string
  email: string
  topic: ContactTopic
  message: string
  /** The sender's anonymous Voxly user id, if they chose to attach it. */
  voxlyId: string
}

export type ContactField = keyof ContactInput

export type ContactCheck =
  | { ok: true; value: ContactInput }
  | { ok: false; field: ContactField; error: string }

const TOPIC_IDS = new Set<string>(CONTACT_TOPICS.map((t) => t.id))
const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:".]{2,}$/
const VOXLY_ID_RE = /^[A-Za-z0-9_-]{16,64}$/
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g

function text(v: unknown): string {
  return typeof v === 'string' ? v.normalize('NFC').replace(CONTROL_CHARS, '') : ''
}

export function checkContact(raw: unknown): ContactCheck {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>

  const name = text(o.name).replace(/\s+/g, ' ').trim()
  if (name.length > CONTACT_LIMITS.nameMax) {
    return { ok: false, field: 'name', error: `Please keep your name under ${CONTACT_LIMITS.nameMax} characters.` }
  }

  const email = text(o.email).trim()
  if (!email) return { ok: false, field: 'email', error: 'We need your email to reply.' }
  if (email.length > CONTACT_LIMITS.emailMax || !EMAIL_RE.test(email)) {
    return { ok: false, field: 'email', error: 'That email address does not look right.' }
  }

  const topic = text(o.topic)
  if (!TOPIC_IDS.has(topic)) return { ok: false, field: 'topic', error: 'Please pick a topic.' }

  const message = text(o.message).replace(/\r\n?/g, '\n').trim()
  if (message.length < CONTACT_LIMITS.messageMin) {
    return { ok: false, field: 'message', error: 'Tell us a little more (at least a sentence).' }
  }
  if (message.length > CONTACT_LIMITS.messageMax) {
    return {
      ok: false,
      field: 'message',
      error: `Please keep it under ${CONTACT_LIMITS.messageMax.toLocaleString('en-US')} characters.`,
    }
  }

  const id = text(o.voxlyId).trim()
  const voxlyId = VOXLY_ID_RE.test(id) ? id : ''

  return { ok: true, value: { name, email, topic: topic as ContactTopic, message, voxlyId } }
}
