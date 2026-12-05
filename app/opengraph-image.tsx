import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'

export const alt = 'Voxly: talk to someone new, out loud. Free random voice chat.'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

const WAVE = [70, 120, 200, 140, 260, 330, 230, 150, 290, 380, 270, 170, 310, 210, 120, 240, 340, 190, 110, 160]

export default async function OpengraphImage() {
  const [heading, body] = await Promise.all([
    readFile(join(process.cwd(), 'assets/fonts/BricolageGrotesque-ExtraBold.ttf')),
    readFile(join(process.cwd(), 'assets/fonts/Figtree-SemiBold.ttf')),
  ])

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          position: 'relative',
          background: 'linear-gradient(135deg, #3d74ff 0%, #2c63ec 45%, #1a3cb3 100%)',
          color: '#fff',
          fontFamily: 'Figtree',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            position: 'absolute',
            right: -120,
            top: -160,
            width: 620,
            height: 620,
            borderRadius: 620,
            background: 'rgba(255,255,255,0.07)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            right: 70,
            bottom: 0,
            display: 'flex',
            alignItems: 'flex-end',
            gap: 14,
            height: 400,
          }}
        >
          {WAVE.map((h, i) => (
            <div
              key={i}
              style={{
                width: 16,
                height: h,
                borderRadius: 16,
                background: i % 6 === 4 ? '#fcba43' : 'rgba(255,255,255,0.22)',
              }}
            />
          ))}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', padding: '72px 80px', width: '100%' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            <svg width="72" height="72" viewBox="0 0 40 40">
              <path
                d="M12 4h16a9 9 0 0 1 9 9v8a9 9 0 0 1-9 9H17.5l-6.6 5.3A1.2 1.2 0 0 1 9 34.4v-4.8A9 9 0 0 1 3 21v-8a9 9 0 0 1 9-9Z"
                fill="#fff"
              />
              <rect x="11.75" y="13" width="3.5" height="8" rx="1.75" fill="#2c63ec" />
              <rect x="18.25" y="9.5" width="3.5" height="15" rx="1.75" fill="#2c63ec" />
              <rect x="24.75" y="12" width="3.5" height="10" rx="1.75" fill="#2c63ec" />
              <circle cx="33.5" cy="6.5" r="4.5" fill="#fcba43" stroke="#2c63ec" strokeWidth="2.5" />
            </svg>
            <div style={{ fontFamily: 'Bricolage', fontSize: 54, letterSpacing: -2 }}>voxly</div>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              marginTop: 70,
              fontFamily: 'Bricolage',
              fontSize: 104,
              lineHeight: 0.98,
              letterSpacing: -4.5,
            }}
          >
            <div>Talk to someone new.</div>
            <div style={{ display: 'flex', color: '#fcba43' }}>Out loud.</div>
          </div>

          <div style={{ display: 'flex', gap: 16, marginTop: 'auto', fontSize: 30 }}>
            {['Free', 'No sign-up', 'Voice & text', '18+'].map((t) => (
              <div
                key={t}
                style={{
                  display: 'flex',
                  padding: '10px 24px',
                  borderRadius: 999,
                  background: 'rgba(255,255,255,0.14)',
                  border: '1px solid rgba(255,255,255,0.22)',
                }}
              >
                {t}
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: 'Bricolage', data: heading, style: 'normal', weight: 800 },
        { name: 'Figtree', data: body, style: 'normal', weight: 600 },
      ],
    },
  )
}
