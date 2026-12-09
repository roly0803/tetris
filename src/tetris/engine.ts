import {
  ALL_TETROMINO_TYPES,
  BOARD_COLS,
  BUFFER_ROWS,
  I_WALL_KICKS,
  JLSTZ_WALL_KICKS,
  RotationIndex,
  TETROMINO_SHAPES,
  TOTAL_ROWS,
  TetrominoType,
} from './constants';

export type CellValue = TetrominoType | null;
export type BoardGrid = CellValue[][];

export interface ActivePiece {
  type: TetrominoType;
  rotation: RotationIndex;
  x: number;
  y: number;
}

export function createEmptyBoard(): BoardGrid {
  return Array.from({ length: TOTAL_ROWS }, () => Array<CellValue>(BOARD_COLS).fill(null));
}

export function createShuffledBag(): TetrominoType[] {
  const bag = [...ALL_TETROMINO_TYPES];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

export function getPieceMatrix(type: TetrominoType, rotation: RotationIndex): number[][] {
  return TETROMINO_SHAPES[type][rotation];
}

export function createSpawnPiece(type: TetrominoType): ActivePiece {
  const matrix = getPieceMatrix(type, 0);
  const width = matrix[0].length;
  const x = Math.floor((BOARD_COLS - width) / 2);
  // Spawn in buffer area so row 0/1 of piece sits right at top of visible field
  const y = type === 'I' ? BUFFER_ROWS - 2 : BUFFER_ROWS - 1;
  return {
    type,
    rotation: 0,
    x,
    y,
  };
}

export function isValidPosition(
  board: BoardGrid,
  type: TetrominoType,
  rotation: RotationIndex,
  x: number,
  y: number,
): boolean {
  const matrix = getPieceMatrix(type, rotation);
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix[r].length; c++) {
      if (!matrix[r][c]) continue;
      const boardX = x + c;
      const boardY = y + r;
      if (boardX < 0 || boardX >= BOARD_COLS || boardY >= TOTAL_ROWS) {
        return false;
      }
      if (boardY >= 0 && board[boardY][boardX] !== null) {
        return false;
      }
    }
  }
  return true;
}

export function tryMovePiece(
  board: BoardGrid,
  piece: ActivePiece,
  dx: number,
  dy: number,
): ActivePiece | null {
  const nextX = piece.x + dx;
  const nextY = piece.y + dy;
  if (isValidPosition(board, piece.type, piece.rotation, nextX, nextY)) {
    return { ...piece, x: nextX, y: nextY };
  }
  return null;
}

export function tryRotatePiece(
  board: BoardGrid,
  piece: ActivePiece,
  direction: 1 | -1,
): { piece: ActivePiece; kicked: boolean; kickIndex: number } | null {
  if (piece.type === 'O') {
    return { piece, kicked: false, kickIndex: 0 };
  }

  const nextRotation = (((piece.rotation + direction) % 4 + 4) % 4) as RotationIndex;
  const kickKey = `${piece.rotation}->${nextRotation}` as const;
  const kicks = piece.type === 'I' ? I_WALL_KICKS[kickKey] : JLSTZ_WALL_KICKS[kickKey];

  for (let i = 0; i < kicks.length; i++) {
    const [dx, dy] = kicks[i];
    const nextX = piece.x + dx;
    const nextY = piece.y + dy;
    if (isValidPosition(board, piece.type, nextRotation, nextX, nextY)) {
      return {
        piece: {
          ...piece,
          rotation: nextRotation,
          x: nextX,
          y: nextY,
        },
        kicked: i > 0,
        kickIndex: i,
      };
    }
  }

  return null;
}

export function getGhostY(board: BoardGrid, piece: ActivePiece): number {
  let y = piece.y;
  while (isValidPosition(board, piece.type, piece.rotation, piece.x, y + 1)) {
    y++;
  }
  return y;
}

export function isTSpin(
  board: BoardGrid,
  piece: ActivePiece,
  lastActionWasRotate: boolean,
): boolean {
  if (piece.type !== 'T' || !lastActionWasRotate) return false;
  // Check 4 corners around the 3x3 T bounding box center (x+1, y+1)
  const corners: [number, number][] = [
    [piece.x, piece.y],
    [piece.x + 2, piece.y],
    [piece.x, piece.y + 2],
    [piece.x + 2, piece.y + 2],
  ];
  let occupiedCorners = 0;
  for (const [cx, cy] of corners) {
    if (cx < 0 || cx >= BOARD_COLS || cy >= TOTAL_ROWS || (cy >= 0 && board[cy][cx] !== null)) {
      occupiedCorners++;
    }
  }
  return occupiedCorners >= 3;
}

export function lockPieceOntoBoard(
  board: BoardGrid,
  piece: ActivePiece,
): { nextBoard: BoardGrid; lockedEntirelyInBuffer: boolean } {
  const nextBoard = board.map((row) => [...row]);
  const matrix = getPieceMatrix(piece.type, piece.rotation);
  let hasVisibleCell = false;

  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix[r].length; c++) {
      if (!matrix[r][c]) continue;
      const boardX = piece.x + c;
      const boardY = piece.y + r;
      if (boardY >= BUFFER_ROWS) {
        hasVisibleCell = true;
      }
      if (boardY >= 0 && boardY < TOTAL_ROWS && boardX >= 0 && boardX < BOARD_COLS) {
        nextBoard[boardY][boardX] = piece.type;
      }
    }
  }

  return {
    nextBoard,
    lockedEntirelyInBuffer: !hasVisibleCell,
  };
}

export function findCompletedRows(board: BoardGrid): number[] {
  const completed: number[] = [];
  for (let r = 0; r < TOTAL_ROWS; r++) {
    if (board[r].every((cell) => cell !== null)) {
      completed.push(r);
    }
  }
  return completed;
}

export function clearRows(board: BoardGrid, rowsToClear: number[]): BoardGrid {
  if (rowsToClear.length === 0) return board;
  const clearSet = new Set(rowsToClear);
  const remaining = board.filter((_, idx) => !clearSet.has(idx));
  const emptyRows = Array.from({ length: rowsToClear.length }, () =>
    Array<CellValue>(BOARD_COLS).fill(null),
  );
  return [...emptyRows, ...remaining];
}

export interface ClearScoreResult {
  points: number;
  label: string | null;
  isDifficult: boolean;
}

export function calculateClearScore(
  linesCleared: number,
  level: number,
  combo: number,
  tSpin: boolean,
  backToBack: boolean,
): ClearScoreResult {
  if (linesCleared === 0) {
    if (tSpin) {
      return { points: 400 * level, label: 'T-스핀', isDifficult: false };
    }
    return { points: 0, label: null, isDifficult: false };
  }

  let basePoints = 0;
  let label = '';
  let isDifficult = false;

  if (tSpin) {
    isDifficult = true;
    if (linesCleared === 1) {
      basePoints = 800;
      label = 'T-스핀 싱글';
    } else if (linesCleared === 2) {
      basePoints = 1200;
      label = 'T-스핀 더블';
    } else {
      basePoints = 1600;
      label = 'T-스핀 트리플';
    }
  } else {
    if (linesCleared === 1) {
      basePoints = 100;
      label = '싱글';
    } else if (linesCleared === 2) {
      basePoints = 300;
      label = '더블';
    } else if (linesCleared === 3) {
      basePoints = 500;
      label = '트리플';
    } else if (linesCleared >= 4) {
      basePoints = 800;
      label = '테트리스!';
      isDifficult = true;
    }
  }

  let total = basePoints * level;
  if (isDifficult && backToBack) {
    total = Math.round(total * 1.5);
    label = `연속 ${label}`;
  }

  if (combo > 0) {
    total += 50 * combo * level;
  }

  return { points: total, label, isDifficult };
}
