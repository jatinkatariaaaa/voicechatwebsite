import { NextResponse } from 'next/server'
import { getSupabaseAdminClient } from '@/lib/supabase/admin'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function POST(req: Request) {
  let body: { sessionId?: string; roomId?: string }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const sessionId = typeof body.sessionId === 'string' ? body.sessionId : ''
  const roomId = typeof body.roomId === 'string' ? body.roomId : ''

  if (!UUID_RE.test(sessionId) || !UUID_RE.test(roomId)) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }

  const supabase = getSupabaseAdminClient()

  // Verify the requester is actually in this room before ending it
  const { data: room } = await supabase
    .from('rooms')
    .select('id, peer_a, peer_b, status')
    .eq('id', roomId)
    .single()

  if (!room || (room.peer_a !== sessionId && room.peer_b !== sessionId)) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  if (room.status === 'active') {
    await supabase
      .from('rooms')
      .update({ status: 'ended', ended_at: new Date().toISOString() })
      .eq('id', roomId)
  }

  return NextResponse.json({ status: 'left' })
}
