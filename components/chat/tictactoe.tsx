'use client'

import type { GameState } from '@/shared/protocol'
import { getVox } from '@/lib/realtime/client'
import { cn } from '@/lib/utils'

export function TicTacToe({ game, peerName, ended }: { game: GameState; peerName: string; ended: boolean }) {
  const vox = getVox()
  const myTurn = game.status === 'playing' && game.turn === game.you
  const status =
    game.status === 'invited'
      ? game.invitedBy === 'me'
        ? `Waiting for ${peerName} to accept…`
        : `${peerName} challenged you to tic-tac-toe!`
      : game.status === 'playing'
        ? myTurn
          ? `Your turn (${game.you})`
          : `${peerName}'s turn`
        : game.status === 'won'
          ? game.winner === game.you
            ? 'You won! 🎉'
            : `${peerName} won`
          : game.status === 'draw'
            ? 'Draw!'
            : game.status === 'declined'
              ? 'Game declined'
              : 'Game over'

  return (
    <div className="mx-3 mt-3 flex flex-col items-center gap-3.5 rounded-3xl border border-border bg-card px-4 py-4 shadow-soft sm:mx-4">
      <p className="font-heading text-base font-bold" role="status">
        {status}
      </p>
      {(game.status === 'playing' || game.status === 'won' || game.status === 'draw') && (
        <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-secondary/70 p-1.5" role="grid" aria-label="Tic-tac-toe board">
          {game.board.map((cell, i) => (
            <button
              key={i}
              type="button"
              disabled={!myTurn || !!cell || ended}
              onClick={() => vox.game('move', i)}
              className={cn(
                'flex size-16 items-center justify-center rounded-xl bg-card font-heading text-3xl font-extrabold shadow-[0_1px_2px_oklch(0.2_0.03_265/0.08)] transition-colors enabled:hover:bg-secondary',
                cell === game.you ? 'text-primary' : 'text-navy',
                game.line.includes(i) && 'bg-primary text-primary-foreground',
              )}
              aria-label={`Cell ${i + 1}${cell ? `: ${cell}` : ''}`}
            >
              {cell}
            </button>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        {game.status === 'invited' && game.invitedBy === 'peer' && (
          <>
            <button
              type="button"
              className="h-9 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground"
              onClick={() => vox.game('accept')}
            >
              Play
            </button>
            <button
              type="button"
              className="h-9 rounded-full border border-border px-4 text-sm font-semibold"
              onClick={() => vox.game('decline')}
            >
              No thanks
            </button>
          </>
        )}
        {(game.status === 'playing' || (game.status === 'invited' && game.invitedBy === 'me')) && (
          <button
            type="button"
            className="h-9 rounded-full border border-border px-4 text-sm font-semibold"
            onClick={() => vox.game('quit')}
          >
            Quit game
          </button>
        )}
        {(game.status === 'won' || game.status === 'draw' || game.status === 'declined' || game.status === 'quit') && !ended && (
          <button
            type="button"
            className="h-9 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground"
            onClick={() => vox.game('invite')}
          >
            Play again
          </button>
        )}
      </div>
    </div>
  )
}
