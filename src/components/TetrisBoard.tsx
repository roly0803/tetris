import React from 'react';
import {
  BOARD_COLS,
  BUFFER_ROWS,
  GameStatus,
  PIECE_STYLES,
  TOTAL_ROWS,
  TetrominoType,
  VISIBLE_ROWS,
} from '../tetris/constants';
import { ActivePiece, BoardGrid, getPieceMatrix } from '../tetris/engine';

interface CalloutInfo {
  id: number;
  text: string;
  subtext?: string;
}

interface TetrisBoardProps {
  board: BoardGrid;
  activePiece: ActivePiece | null;
  ghostY: number | null;
  showGhost: boolean;
  clearingRows: number[];
  status: GameStatus;
  dropBumping: boolean;
  callout: CalloutInfo | null;
  startLevel: number;
  onStartLevelChange: (level: number) => void;
  onToggleGhost: () => void;
  onStartGame: () => void;
  onResumeGame: () => void;
  onRestartGame: () => void;
  score: number;
  bestScore: number;
  isNewRecord: boolean;
  lines: number;
  level: number;
}

export const TetrisBoard: React.FC<TetrisBoardProps> = ({
  board,
  activePiece,
  ghostY,
  showGhost,
  clearingRows,
  status,
  dropBumping,
  callout,
  startLevel,
  onStartLevelChange,
  onToggleGhost,
  onStartGame,
  onResumeGame,
  onRestartGame,
  score,
  bestScore,
  isNewRecord,
  lines,
  level,
}) => {
  const clearingSet = new Set(clearingRows);

  // Build lookup maps for active piece and ghost cells in visible coordinates
  const activeCells = new Map<string, TetrominoType>();
  const ghostCells = new Map<string, TetrominoType>();

  if (activePiece && status === 'PLAYING') {
    const matrix = getPieceMatrix(activePiece.type, activePiece.rotation);
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (!matrix[r][c]) continue;
        const bx = activePiece.x + c;
        const by = activePiece.y + r;
        if (by >= BUFFER_ROWS && by < TOTAL_ROWS && bx >= 0 && bx < BOARD_COLS) {
          activeCells.set(`${by}-${bx}`, activePiece.type);
        }
        if (showGhost && ghostY !== null && ghostY !== activePiece.y) {
          const gy = ghostY + r;
          if (gy >= BUFFER_ROWS && gy < TOTAL_ROWS && bx >= 0 && bx < BOARD_COLS) {
            ghostCells.set(`${gy}-${bx}`, activePiece.type);
          }
        }
      }
    }
  }

  return (
    <div
      className={`relative aspect-[1/2] h-[min(56vh,520px)] sm:h-[min(64vh,580px)] lg:h-[min(76vh,640px)] max-w-full rounded-xl bg-[#13161D] border border-[#262B36] p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.55)] ${
        dropBumping ? 'animate-drop-bump' : ''
      }`}
    >
      {/* 10x20 Grid */}
      <div
        className="grid h-full w-full gap-[1px] bg-[#1C212C] rounded-[7px] overflow-hidden"
        style={{
          gridTemplateColumns: `repeat(${BOARD_COLS}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${VISIBLE_ROWS}, minmax(0, 1fr))`,
        }}
        role="grid"
        aria-label="테트리스 게임 보드"
      >
        {Array.from({ length: VISIBLE_ROWS }).map((_, visR) => {
          const r = visR + BUFFER_ROWS;
          const isClearing = clearingSet.has(r);

          return Array.from({ length: BOARD_COLS }).map((__, c) => {
            const key = `${r}-${c}`;
            const lockedType = board[r][c];
            const activeType = activeCells.get(key);
            const ghostType = ghostCells.get(key);
            const cellType = activeType ?? lockedType;

            if (cellType) {
              const style = PIECE_STYLES[cellType];
              return (
                <div
                  key={key}
                  className={`relative rounded-[2px] ${isClearing ? 'animate-line-flash' : ''}`}
                  style={{
                    backgroundColor: style.base,
                    boxShadow: `inset 0 2px 0 ${style.light}, inset 0 -2px 0 ${style.dark}`,
                  }}
                />
              );
            }

            if (ghostType) {
              const style = PIECE_STYLES[ghostType];
              return (
                <div
                  key={key}
                  className="bg-[#11141B] flex items-center justify-center"
                >
                  <div
                    className="w-[88%] h-[88%] rounded-[2px]"
                    style={{
                      backgroundColor: style.ghostFill,
                      border: `1.5px solid ${style.ghostBorder}`,
                    }}
                  />
                </div>
              );
            }

            return <div key={key} className="bg-[#11141B]" />;
          });
        })}
      </div>

      {/* Floating Line-Clear Callout */}
      {callout && status === 'PLAYING' && (
        <div
          key={callout.id}
          className="pointer-events-none absolute inset-x-0 top-8 flex flex-col items-center justify-center animate-callout-pop z-10"
        >
          <span className="text-lg font-extrabold tracking-tight text-amber-300 drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
            {callout.text}
          </span>
          {callout.subtext && (
            <span className="text-xs font-mono font-bold text-slate-200 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
              {callout.subtext}
            </span>
          )}
        </div>
      )}

      {/* Title Menu Overlay */}
      {status === 'TITLE_MENU' && (
        <div className="absolute inset-1.5 rounded-[7px] bg-[#0F1115]/92 backdrop-blur-[2px] flex flex-col items-center justify-center px-6 text-center z-20">
          <p className="text-xs font-medium tracking-widest text-amber-400 mb-2">
            CLASSIC ARCADE
          </p>
          <h2 className="text-3xl font-extrabold tracking-tight text-white mb-2">
            테트리스
          </h2>
          <p className="text-sm text-slate-400 leading-relaxed mb-7 max-w-[240px] text-balance">
            빈틈없이 블록을 맞춰 줄을 지우고 최고 기록에 도전하세요.
          </p>

          <div className="w-full max-w-[240px] space-y-4 mb-7">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-300 font-medium">시작 레벨</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onStartLevelChange(Math.max(1, startLevel - 1))}
                  className="w-8 h-8 rounded-md bg-[#1C212C] hover:bg-[#262D3B] border border-[#2D3545] text-slate-200 font-mono text-sm transition-colors flex items-center justify-center focus-visible:outline-2 focus-visible:outline-amber-400"
                  aria-label="시작 레벨 낮추기"
                >
                  -
                </button>
                <span className="w-8 text-center font-mono font-bold tabular-nums text-white">
                  {startLevel}
                </span>
                <button
                  type="button"
                  onClick={() => onStartLevelChange(Math.min(10, startLevel + 1))}
                  className="w-8 h-8 rounded-md bg-[#1C212C] hover:bg-[#262D3B] border border-[#2D3545] text-slate-200 font-mono text-sm transition-colors flex items-center justify-center focus-visible:outline-2 focus-visible:outline-amber-400"
                  aria-label="시작 레벨 높이기"
                >
                  +
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-300 font-medium">낙하 위치 가이드</span>
              <button
                type="button"
                onClick={onToggleGhost}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                  showGhost
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'bg-[#1C212C] text-slate-400 border border-[#2D3545]'
                }`}
              >
                {showGhost ? '켜짐' : '꺼짐'}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onStartGame}
            className="w-full max-w-[240px] py-3 px-6 rounded-lg bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-bold text-sm transition-all whitespace-nowrap shrink-0 shadow-[0_6px_20px_rgba(245,158,11,0.28)] focus-visible:outline-2 focus-visible:outline-white"
          >
            게임 시작
          </button>
          <p className="mt-3 text-xs text-slate-500">Enter 또는 Space로 바로 시작</p>
        </div>
      )}

      {/* Pause Overlay */}
      {status === 'PAUSED' && (
        <div className="absolute inset-1.5 rounded-[7px] bg-[#0F1115]/88 backdrop-blur-[2px] flex flex-col items-center justify-center px-6 text-center z-20">
          <h2 className="text-2xl font-extrabold tracking-tight text-white mb-2">
            일시 정지
          </h2>
          <p className="text-sm text-slate-400 mb-7">
            P 또는 Esc 키를 누르면 이어서 플레이합니다.
          </p>
          <div className="w-full max-w-[210px] space-y-2.5">
            <button
              type="button"
              onClick={onResumeGame}
              className="w-full py-2.5 px-5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-white"
            >
              계속하기
            </button>
            <button
              type="button"
              onClick={onRestartGame}
              className="w-full py-2.5 px-5 rounded-lg bg-[#1C212C] hover:bg-[#262D3B] border border-[#2D3545] text-slate-200 font-semibold text-sm transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              처음부터 다시
            </button>
          </div>
        </div>
      )}

      {/* Game Over Overlay */}
      {status === 'GAME_OVER' && (
        <div className="absolute inset-1.5 rounded-[7px] bg-[#0F1115]/92 backdrop-blur-[2px] flex flex-col items-center justify-center px-6 text-center z-20">
          {isNewRecord && (
            <p className="text-xs font-bold tracking-wider text-amber-400 mb-1.5">
              최고 기록 달성
            </p>
          )}
          <h2 className="text-2xl font-extrabold tracking-tight text-white mb-5">
            게임 종료
          </h2>

          <div className="w-full max-w-[230px] border-t border-b border-[#262B36] py-4 mb-6 space-y-2.5 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">최종 점수</span>
              <span className="font-mono font-bold tabular-nums text-white text-base">
                {score.toLocaleString()}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">최고 점수</span>
              <span className="font-mono font-bold tabular-nums text-amber-400">
                {bestScore.toLocaleString()}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">지운 줄</span>
              <span className="font-mono font-bold tabular-nums text-slate-200">
                {lines.toLocaleString()}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">도달 레벨</span>
              <span className="font-mono font-bold tabular-nums text-slate-200">
                {level}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onRestartGame}
            className="w-full max-w-[230px] py-3 px-6 rounded-lg bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-bold text-sm transition-all whitespace-nowrap shrink-0 shadow-[0_6px_20px_rgba(245,158,11,0.28)] focus-visible:outline-2 focus-visible:outline-white"
          >
            다시 플레이
          </button>
        </div>
      )}
    </div>
  );
};
