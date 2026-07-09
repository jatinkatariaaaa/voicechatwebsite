import { NextRequest, NextResponse } from 'next/server'

/**
 * Detects the visitor's country from Vercel's geolocation header.
 * Falls back to 'XX' (unknown) in local dev or when the header is missing.
 */
export async function GET(req: NextRequest) {
  const country = req.headers.get('x-vercel-ip-country') ?? 'XX'
  return NextResponse.json({ country })
}
