import React from 'react';
import { PIECE_STYLES, TETROMINO_SHAPES, TetrominoType } from '../tetris/constants';

interface PiecePreviewProps {
  type: TetrominoType | null;
  dimmed?: boolean;
  cellSize?: number;
}

export const PiecePreview: React.FC<PiecePreviewProps> = ({
  type,
  dimmed = false,
  cellSize = 18,
}) => {
  if (!type) {
    return (
      <div
        className="flex items-center justify-center text-xs text-slate-600 select-none"
        style={{ height: cellSize * 2.5 }}
      >
        비어 있음
      </div>
    );
  }

  const matrix = TETROMINO_SHAPES[type][0];
  const style = PIECE_STYLES[type];

  // Trim empty rows and columns to center the piece cleanly
  let minR = matrix.length;
  let maxR = -1;
  let minC = matrix[0].length;
  let maxC = -1;

  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix[r].length; c++) {
      if (matrix[r][c]) {
        if (r < minR) minR = r;
        if (r > maxR) maxR = r;
        if (c < minC) minC = c;
        if (c > maxC) maxC = c;
      }
    }
  }

  const rows = maxR - minR + 1;
  const cols = maxC - minC + 1;

  return (
    <div
      className={`flex items-center justify-center transition-opacity duration-150 ${
        dimmed ? 'opacity-35' : 'opacity-100'
      }`}
      style={{ height: cellSize * 2.5 }}
    >
      <div
        className="grid gap-[2px]"
        style={{
          gridTemplateColumns: `repeat(${cols}, ${cellSize}px)`,
          gridTemplateRows: `repeat(${rows}, ${cellSize}px)`,
        }}
      >
        {Array.from({ length: rows }).map((_, rIdx) =>
          Array.from({ length: cols }).map((__, cIdx) => {
            const filled = matrix[minR + rIdx][minC + cIdx] === 1;
            if (!filled) {
              return <div key={`${rIdx}-${cIdx}`} />;
            }
            return (
              <div
                key={`${rIdx}-${cIdx}`}
                className="rounded-[3px]"
                style={{
                  backgroundColor: style.base,
                  boxShadow: `inset 0 2px 0 ${style.light}, inset 0 -2px 0 ${style.dark}`,
                }}
              />
            );
          }),
        )}
      </div>
    </div>
  );
};
