import { NextRequest, NextResponse } from 'next/server'

/**
 * Visitor country from the hosting platform's geo header (Vercel:
 * x-vercel-ip-country, Cloudflare: cf-ipcountry). Used only as a hint by the
 * realtime server when it has no trusted geo header of its own.
 */
export async function GET(req: NextRequest) {
  const country = req.headers.get('x-vercel-ip-country') ?? req.headers.get('cf-ipcountry') ?? 'XX'
  return NextResponse.json(
    { country: /^[A-Z]{2}$/.test(country) ? country : 'XX' },
    { headers: { 'Cache-Control': 'private, max-age=3600' } },
  )
}
