/** @type {import('next').NextConfig} */
const nextConfig = {
  // Dockerfile.web sets NEXT_OUTPUT=standalone; Vercel does not need it.
  ...(process.env.NEXT_OUTPUT === 'standalone' ? { output: 'standalone' } : {}),
  images: {
    unoptimized: true,
  },
  poweredByHeader: false,
  // `server/` is a separate Node.js app with its own dependencies.
  outputFileTracingExcludes: {
    '*': ['./server/**/*'],
  },
}

export default nextConfig
