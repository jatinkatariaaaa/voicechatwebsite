import { ImageResponse } from 'next/og'

export const size = { width: 180, height: 180 }
export const contentType = 'image/png'

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(135deg, #3d74ff 0%, #2c63ec 60%, #1f45c4 100%)',
        }}
      >
        <svg width="124" height="124" viewBox="0 0 40 40">
          <path
            d="M12 4h16a9 9 0 0 1 9 9v8a9 9 0 0 1-9 9H17.5l-6.6 5.3A1.2 1.2 0 0 1 9 34.4v-4.8A9 9 0 0 1 3 21v-8a9 9 0 0 1 9-9Z"
            fill="#fff"
          />
          <rect x="11.75" y="13" width="3.5" height="8" rx="1.75" fill="#2c63ec" />
          <rect x="18.25" y="9.5" width="3.5" height="15" rx="1.75" fill="#2c63ec" />
          <rect x="24.75" y="12" width="3.5" height="10" rx="1.75" fill="#2c63ec" />
          <circle cx="33.5" cy="6.5" r="4.5" fill="#fcba43" stroke="#2c63ec" strokeWidth="2.5" />
        </svg>
      </div>
    ),
    { ...size },
  )
}
