// Bundles the server (and ../shared) into a single CommonJS file.
import { build } from 'esbuild'

await build({
  entryPoints: ['src/main.ts'],
  outfile: 'dist/server.cjs',
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  sourcemap: true,
  // Optional native speed-ups for `ws`; it falls back to JS when absent.
  external: ['bufferutil', 'utf-8-validate'],
  logLevel: 'info',
})
