/** @type {import('next').NextConfig} */
const nextConfig = {
  // Dockerfile.web sets NEXT_OUTPUT=standalone; Vercel does not need it.
  ...(process.env.NEXT_OUTPUT === 'standalone' ? { output: 'standalone' } : {}),
  images: {
    unoptimized: true,
  },
  poweredByHeader: false,
  // Note: no outputFileTracingExcludes for `server/` — the website never
  // imports it, so it is not traced anyway, and Next matches those globs
  // anywhere in a path (a `server/**` pattern also strips next/dist/server
  // and .next/server chunks, which crashes every serverless route).
}

export default nextConfig
