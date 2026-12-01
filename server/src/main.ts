import { loadConfig } from './config'
import { createLogger, errInfo } from './log'
import { startServer } from './server'

async function main() {
  const cfg = loadConfig()
  const log = createLogger(cfg.logLevel)
  if (cfg.allowedOrigins.includes('*')) {
    log.warn('ALLOWED_ORIGINS is "*": any website can connect. Set it to your site origin in production.')
  }
  const server = await startServer(cfg, log)

  let stopping = false
  const shutdown = async (signal: string) => {
    if (stopping) return
    stopping = true
    log.info('shutting down', { signal })
    const force = setTimeout(() => process.exit(0), 5000)
    force.unref()
    try {
      await server.close()
    } catch (err) {
      log.error('shutdown error', errInfo(err))
    }
    process.exit(0)
  }
  process.on('SIGTERM', () => void shutdown('SIGTERM'))
  process.on('SIGINT', () => void shutdown('SIGINT'))
  process.on('uncaughtException', (err) => log.error('uncaughtException', errInfo(err)))
  process.on('unhandledRejection', (err) => log.error('unhandledRejection', errInfo(err)))
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
