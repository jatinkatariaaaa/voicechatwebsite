import { NextResponse } from 'next/server'
import { getSupabaseAdminClient } from '@/lib/supabase/admin'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const VALID_REASONS = new Set(['inappropriate', 'harassment', 'spam', 'underage', 'other'])

export async function POST(req: Request) {
  let body: {
    sessionId?: string
    roomId?: string
    reportedSession?: string
    reason?: string
    details?: string
  }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const sessionId = typeof body.sessionId === 'string' ? body.sessionId : ''
  const roomId = typeof body.roomId === 'string' ? body.roomId : ''
  const reportedSession = typeof body.reportedSession === 'string' ? body.reportedSession : ''
  const reason =
    typeof body.reason === 'string' && VALID_REASONS.has(body.reason)
      ? body.reason
      : 'inappropriate'
  const details =
    typeof body.details === 'string' ? body.details.slice(0, 500) : null

  if (!UUID_RE.test(sessionId) || !UUID_RE.test(roomId) || !UUID_RE.test(reportedSession)) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }

  const supabase = getSupabaseAdminClient()

  // Verify both parties were actually in this room
  const { data: room } = await supabase
    .from('rooms')
    .select('id, peer_a, peer_b')
    .eq('id', roomId)
    .single()

  const members = room ? [room.peer_a, room.peer_b] : []
  if (!room || !members.includes(sessionId) || !members.includes(reportedSession)) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  await supabase.from('reports').insert({
    room_id: roomId,
    reporter_session: sessionId,
    reported_session: reportedSession,
    reason,
    details,
  })

  return NextResponse.json({ status: 'reported' })
}
