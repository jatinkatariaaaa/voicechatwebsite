import { NextResponse } from 'next/server'
import { getSupabaseAdminClient } from '@/lib/supabase/admin'
import { VALID_COUNTRY_CODES } from '@/lib/countries'
import { sanitizeInterests } from '@/lib/interests'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const HANDLE_RE = /^[a-zA-Z0-9]{3,24}$/

export async function POST(req: Request) {
  let body: {
    sessionId?: string
    handle?: string
    mode?: string
    country?: string
    countryWanted?: string
    interests?: string[]
  }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const sessionId = typeof body.sessionId === 'string' ? body.sessionId : ''
  const handle = typeof body.handle === 'string' ? body.handle : ''
  const mode = body.mode === 'voice' || body.mode === 'text' ? body.mode : null
  const country =
    typeof body.country === 'string' && VALID_COUNTRY_CODES.has(body.country)
      ? body.country
      : 'XX'
  const countryWanted =
    typeof body.countryWanted === 'string' && VALID_COUNTRY_CODES.has(body.countryWanted)
      ? body.countryWanted
      : 'ANY'
  const interests = sanitizeInterests(body.interests)

  if (!UUID_RE.test(sessionId) || !HANDLE_RE.test(handle) || !mode) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }

  const supabase = getSupabaseAdminClient()

  // Try to atomically claim a compatible waiting user
  const { data: claimed, error: claimError } = await supabase.rpc('claim_match', {
    p_session_id: sessionId,
    p_mode: mode,
    p_country: country,
    p_country_wanted: countryWanted,
    p_interests: interests,
  })

  if (claimError) {
    console.error('[voxly] claim_match error:', claimError.message)
    return NextResponse.json({ error: 'Matchmaking failed' }, { status: 500 })
  }

  const match = Array.isArray(claimed) && claimed.length > 0 ? claimed[0] : null

  if (match) {
    const sharedInterests = interests.filter((i) =>
      (match.matched_interests ?? []).includes(i),
    )

    const { data: room, error: roomError } = await supabase
      .from('rooms')
      .insert({
        mode,
        peer_a: match.matched_session,
        peer_a_handle: match.matched_handle,
        peer_a_country: match.matched_country,
        peer_b: sessionId,
        peer_b_handle: handle,
        peer_b_country: country,
        shared_interests: sharedInterests,
      })
      .select('id')
      .single()

    if (roomError || !room) {
      console.error('[voxly] room insert error:', roomError?.message)
      return NextResponse.json({ error: 'Room creation failed' }, { status: 500 })
    }

    // Notify the waiting peer on their private channel
    const notifyChannel = supabase.channel(`user:${match.matched_session}`)
    await notifyChannel.send({
      type: 'broadcast',
      event: 'matched',
      payload: {
        roomId: room.id,
        mode,
        // waiting peer is peer_a; they initiate the WebRTC offer
        role: 'a',
        peer: { handle, country, sessionId },
        sharedInterests,
      },
    })
    await supabase.removeChannel(notifyChannel)

    return NextResponse.json({
      status: 'matched',
      roomId: room.id,
      role: 'b',
      peer: {
        handle: match.matched_handle,
        country: match.matched_country,
        sessionId: match.matched_session,
      },
      sharedInterests,
    })
  }

  // No match found — join the pool and wait for a broadcast
  const { error: insertError } = await supabase.from('waiting_pool').upsert(
    {
      session_id: sessionId,
      handle,
      mode,
      country,
      country_wanted: countryWanted,
      interests,
      created_at: new Date().toISOString(),
    },
    { onConflict: 'session_id' },
  )

  if (insertError) {
    console.error('[voxly] pool insert error:', insertError.message)
    return NextResponse.json({ error: 'Could not join pool' }, { status: 500 })
  }

  return NextResponse.json({ status: 'waiting' })
}
