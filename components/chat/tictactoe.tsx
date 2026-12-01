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
    <div className="flex flex-col items-center gap-3 border-b border-border bg-card px-4 py-3">
      <p className="text-sm font-medium" role="status">
        {status}
      </p>
      {(game.status === 'playing' || game.status === 'won' || game.status === 'draw') && (
        <div className="grid grid-cols-3 gap-1" role="grid" aria-label="Tic-tac-toe board">
          {game.board.map((cell, i) => (
            <button
              key={i}
              type="button"
              disabled={!myTurn || !!cell || ended}
              onClick={() => vox.game('move', i)}
              className={cn(
                'flex size-14 items-center justify-center border border-border bg-background text-2xl font-black',
                game.line.includes(i) && 'bg-primary text-primary-foreground',
                cell === game.you ? 'text-primary' : 'text-foreground',
                game.line.includes(i) && 'text-primary-foreground',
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
            <button type="button" className="bg-primary px-3 py-1.5 text-xs text-primary-foreground" onClick={() => vox.game('accept')}>
              Play
            </button>
            <button type="button" className="border border-border px-3 py-1.5 text-xs" onClick={() => vox.game('decline')}>
              No thanks
            </button>
          </>
        )}
        {(game.status === 'playing' || (game.status === 'invited' && game.invitedBy === 'me')) && (
          <button type="button" className="border border-border px-3 py-1.5 text-xs" onClick={() => vox.game('quit')}>
            Quit game
          </button>
        )}
        {(game.status === 'won' || game.status === 'draw' || game.status === 'declined' || game.status === 'quit') && !ended && (
          <button type="button" className="border border-border px-3 py-1.5 text-xs" onClick={() => vox.game('invite')}>
            Play again
          </button>
        )}
      </div>
    </div>
  )
}
