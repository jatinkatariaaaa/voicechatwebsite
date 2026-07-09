import { NextResponse } from 'next/server'
import { getSupabaseAdminClient } from '@/lib/supabase/admin'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MAX_SIZE = 4 * 1024 * 1024 // 4MB
const ALLOWED_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
}

export async function POST(req: Request) {
  const formData = await req.formData().catch(() => null)
  if (!formData) {
    return NextResponse.json({ error: 'Invalid form data' }, { status: 400 })
  }

  const file = formData.get('file')
  const sessionId = formData.get('sessionId')
  const roomId = formData.get('roomId')

  if (
    !(file instanceof File) ||
    typeof sessionId !== 'string' ||
    typeof roomId !== 'string' ||
    !UUID_RE.test(sessionId) ||
    !UUID_RE.test(roomId)
  ) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }

  if (file.size > MAX_SIZE) {
    return NextResponse.json({ error: 'Image too large (max 4MB)' }, { status: 413 })
  }

  const ext = ALLOWED_TYPES[file.type]
  if (!ext) {
    return NextResponse.json({ error: 'Only JPEG, PNG, WebP, and GIF allowed' }, { status: 415 })
  }

  const supabase = getSupabaseAdminClient()

  // Verify the uploader is a member of an active room
  const { data: room } = await supabase
    .from('rooms')
    .select('id, peer_a, peer_b, status')
    .eq('id', roomId)
    .single()

  if (
    !room ||
    room.status !== 'active' ||
    (room.peer_a !== sessionId && room.peer_b !== sessionId)
  ) {
    return NextResponse.json({ error: 'Not in an active room' }, { status: 403 })
  }

  const path = `${roomId}/${crypto.randomUUID()}.${ext}`
  const { error: uploadError } = await supabase.storage
    .from('chat-images')
    .upload(path, file, { contentType: file.type })

  if (uploadError) {
    console.error('[voxly] upload error:', uploadError.message)
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 })
  }

  const { data: urlData } = supabase.storage.from('chat-images').getPublicUrl(path)

  return NextResponse.json({ url: urlData.publicUrl })
}
