import type { GameState } from '../../shared/protocol'

const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
]

/** Server-authoritative tic-tac-toe played inside a chat room. */
export class TicTacToe {
  board: ('' | 'X' | 'O')[] = Array(9).fill('')
  turn: 'X' | 'O' = 'X'
  status: GameState['status'] = 'invited'
  winner: '' | 'X' | 'O' = ''
  line: number[] = []

  /** The inviter plays X and moves first. */
  constructor(
    readonly x: string,
    readonly o: string,
  ) {}

  get active(): boolean {
    return this.status === 'invited' || this.status === 'playing'
  }

  symbolOf(userId: string): 'X' | 'O' | null {
    return userId === this.x ? 'X' : userId === this.o ? 'O' : null
  }

  accept(userId: string): boolean {
    if (this.status !== 'invited' || userId !== this.o) return false
    this.status = 'playing'
    return true
  }

  decline(userId: string): boolean {
    if (this.status !== 'invited' || userId !== this.o) return false
    this.status = 'declined'
    return true
  }

  quit(userId: string): boolean {
    if (!this.active || !this.symbolOf(userId)) return false
    this.status = 'quit'
    return true
  }

  move(userId: string, cell: number): boolean {
    if (this.status !== 'playing') return false
    const sym = this.symbolOf(userId)
    if (!sym || sym !== this.turn) return false
    if (!Number.isInteger(cell) || cell < 0 || cell > 8 || this.board[cell] !== '') return false
    this.board[cell] = sym
    for (const l of LINES) {
      if (l.every((i) => this.board[i] === sym)) {
        this.status = 'won'
        this.winner = sym
        this.line = l
        return true
      }
    }
    if (this.board.every((c) => c !== '')) {
      this.status = 'draw'
      return true
    }
    this.turn = sym === 'X' ? 'O' : 'X'
    return true
  }

  stateFor(userId: string): GameState {
    return {
      kind: 'tictactoe',
      status: this.status,
      board: [...this.board],
      you: userId === this.x ? 'X' : 'O',
      turn: this.turn,
      winner: this.winner,
      line: [...this.line],
      invitedBy: userId === this.x ? 'me' : 'peer',
    }
  }
}
