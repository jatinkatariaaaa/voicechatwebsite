/** Tiny structured logger: one JSON object per line on stdout/stderr. */
const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 } as const
export type LogLevel = keyof typeof LEVELS

export interface Logger {
  debug(msg: string, data?: Record<string, unknown>): void
  info(msg: string, data?: Record<string, unknown>): void
  warn(msg: string, data?: Record<string, unknown>): void
  error(msg: string, data?: Record<string, unknown>): void
}

export function createLogger(level: LogLevel = 'info', silent = false): Logger {
  const min = LEVELS[level]
  const write = (lvl: LogLevel, msg: string, data?: Record<string, unknown>) => {
    if (silent || LEVELS[lvl] < min) return
    const line = JSON.stringify({ t: new Date().toISOString(), lvl, msg, ...data })
    if (LEVELS[lvl] >= LEVELS.warn) process.stderr.write(line + '\n')
    else process.stdout.write(line + '\n')
  }
  return {
    debug: (m, d) => write('debug', m, d),
    info: (m, d) => write('info', m, d),
    warn: (m, d) => write('warn', m, d),
    error: (m, d) => write('error', m, d),
  }
}

export function errInfo(err: unknown): Record<string, unknown> {
  if (err instanceof Error) return { err: err.message, stack: err.stack?.split('\n').slice(0, 4).join(' | ') }
  return { err: String(err) }
}
