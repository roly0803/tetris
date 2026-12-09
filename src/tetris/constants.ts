export type TetrominoType = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';
export type RotationIndex = 0 | 1 | 2 | 3;
export type GameStatus = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export const BOARD_COLS = 10;
export const VISIBLE_ROWS = 20;
export const BUFFER_ROWS = 2;
export const TOTAL_ROWS = VISIBLE_ROWS + BUFFER_ROWS;
export const NEXT_QUEUE_SIZE = 3;
export const LOCK_DELAY_MS = 500;
export const MAX_LOCK_RESETS = 15;

export interface PieceStyle {
  base: string;
  light: string;
  dark: string;
  ghostBorder: string;
  ghostFill: string;
  label: string;
}

export const PIECE_STYLES: Record<TetrominoType, PieceStyle> = {
  I: {
    base: '#06B6D4',
    light: '#67E8F9',
    dark: '#0E7490',
    ghostBorder: 'rgba(6, 182, 212, 0.55)',
    ghostFill: 'rgba(6, 182, 212, 0.12)',
    label: 'I',
  },
  O: {
    base: '#F59E0B',
    light: '#FCD34D',
    dark: '#B45309',
    ghostBorder: 'rgba(245, 158, 11, 0.55)',
    ghostFill: 'rgba(245, 158, 11, 0.12)',
    label: 'O',
  },
  T: {
    base: '#8B5CF6',
    light: '#C4B5FD',
    dark: '#6D28D9',
    ghostBorder: 'rgba(139, 92, 246, 0.55)',
    ghostFill: 'rgba(139, 92, 246, 0.12)',
    label: 'T',
  },
  S: {
    base: '#10B981',
    light: '#6EE7B7',
    dark: '#047857',
    ghostBorder: 'rgba(16, 185, 129, 0.55)',
    ghostFill: 'rgba(16, 185, 129, 0.12)',
    label: 'S',
  },
  Z: {
    base: '#EF4444',
    light: '#FCA5A5',
    dark: '#B91C1C',
    ghostBorder: 'rgba(239, 68, 68, 0.55)',
    ghostFill: 'rgba(239, 68, 68, 0.12)',
    label: 'Z',
  },
  J: {
    base: '#3B82F6',
    light: '#93C5FD',
    dark: '#1D4ED8',
    ghostBorder: 'rgba(59, 130, 246, 0.55)',
    ghostFill: 'rgba(59, 130, 246, 0.12)',
    label: 'J',
  },
  L: {
    base: '#F97316',
    light: '#FDBA74',
    dark: '#C2410C',
    ghostBorder: 'rgba(249, 115, 22, 0.55)',
    ghostFill: 'rgba(249, 115, 22, 0.12)',
    label: 'L',
  },
};

// SRS rotation matrices (row-major, 1 = filled)
export const TETROMINO_SHAPES: Record<TetrominoType, number[][][]> = {
  I: [
    [
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 0, 1, 0],
      [0, 0, 1, 0],
      [0, 0, 1, 0],
      [0, 0, 1, 0],
    ],
    [
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
    ],
    [
      [0, 1, 0, 0],
      [0, 1, 0, 0],
      [0, 1, 0, 0],
      [0, 1, 0, 0],
    ],
  ],
  O: [
    [
      [1, 1],
      [1, 1],
    ],
    [
      [1, 1],
      [1, 1],
    ],
    [
      [1, 1],
      [1, 1],
    ],
    [
      [1, 1],
      [1, 1],
    ],
  ],
  T: [
    [
      [0, 1, 0],
      [1, 1, 1],
      [0, 0, 0],
    ],
    [
      [0, 1, 0],
      [0, 1, 1],
      [0, 1, 0],
    ],
    [
      [0, 0, 0],
      [1, 1, 1],
      [0, 1, 0],
    ],
    [
      [0, 1, 0],
      [1, 1, 0],
      [0, 1, 0],
    ],
  ],
  S: [
    [
      [0, 1, 1],
      [1, 1, 0],
      [0, 0, 0],
    ],
    [
      [0, 1, 0],
      [0, 1, 1],
      [0, 0, 1],
    ],
    [
      [0, 0, 0],
      [0, 1, 1],
      [1, 1, 0],
    ],
    [
      [1, 0, 0],
      [1, 1, 0],
      [0, 1, 0],
    ],
  ],
  Z: [
    [
      [1, 1, 0],
      [0, 1, 1],
      [0, 0, 0],
    ],
    [
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
    ],
    [
      [0, 0, 0],
      [1, 1, 0],
      [0, 1, 1],
    ],
    [
      [0, 1, 0],
      [1, 1, 0],
      [1, 0, 0],
    ],
  ],
  J: [
    [
      [1, 0, 0],
      [1, 1, 1],
      [0, 0, 0],
    ],
    [
      [0, 1, 1],
      [0, 1, 0],
      [0, 1, 0],
    ],
    [
      [0, 0, 0],
      [1, 1, 1],
      [0, 0, 1],
    ],
    [
      [0, 1, 0],
      [0, 1, 0],
      [1, 1, 0],
    ],
  ],
  L: [
    [
      [0, 0, 1],
      [1, 1, 1],
      [0, 0, 0],
    ],
    [
      [0, 1, 0],
      [0, 1, 0],
      [0, 1, 1],
    ],
    [
      [0, 0, 0],
      [1, 1, 1],
      [1, 0, 0],
    ],
    [
      [1, 1, 0],
      [0, 1, 0],
      [0, 1, 0],
    ],
  ],
};

// SRS wall kick offsets [dx, dy] where +dx is right and +dy is DOWN in grid coords
// Note: standard SRS tables define +y as UP, so we negate dy here for downward row indexing.
type KickKey = `${RotationIndex}->${RotationIndex}`;

export const JLSTZ_WALL_KICKS: Record<KickKey, ReadonlyArray<[number, number]>> = {
  '0->1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  '1->0': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  '1->2': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  '2->1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  '2->3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
  '3->2': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  '3->0': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  '0->3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
  '0->0': [[0, 0]],
  '1->1': [[0, 0]],
  '2->2': [[0, 0]],
  '3->3': [[0, 0]],
  '0->2': [[0, 0]],
  '2->0': [[0, 0]],
  '1->3': [[0, 0]],
  '3->1': [[0, 0]],
};

export const I_WALL_KICKS: Record<KickKey, ReadonlyArray<[number, number]>> = {
  '0->1': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
  '1->0': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
  '1->2': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
  '2->1': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
  '2->3': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
  '3->2': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
  '3->0': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
  '0->3': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
  '0->0': [[0, 0]],
  '1->1': [[0, 0]],
  '2->2': [[0, 0]],
  '3->3': [[0, 0]],
  '0->2': [[0, 0]],
  '2->0': [[0, 0]],
  '1->3': [[0, 0]],
  '3->1': [[0, 0]],
};

export const ALL_TETROMINO_TYPES: readonly TetrominoType[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];

export function getGravityIntervalMs(level: number): number {
  const clamped = Math.max(1, Math.min(20, level));
  // Classic marathon speed curve (in ms per row drop)
  const seconds = Math.pow(0.8 - (clamped - 1) * 0.007, clamped - 1);
  return Math.max(45, Math.round(seconds * 1000));
}
