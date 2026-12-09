import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { PiecePreview } from './components/PiecePreview';
import { TetrisBoard } from './components/TetrisBoard';
import { TouchControls } from './components/TouchControls';
import { tetrisAudio } from './tetris/audio';
import {
  GameStatus,
  LOCK_DELAY_MS,
  MAX_LOCK_RESETS,
  NEXT_QUEUE_SIZE,
  TetrominoType,
  getGravityIntervalMs,
} from './tetris/constants';
import {
  ActivePiece,
  BoardGrid,
  calculateClearScore,
  clearRows,
  createEmptyBoard,
  createShuffledBag,
  createSpawnPiece,
  findCompletedRows,
  getGhostY,
  isTSpin,
  isValidPosition,
  lockPieceOntoBoard,
  tryMovePiece,
  tryRotatePiece,
} from './tetris/engine';

const BEST_SCORE_STORAGE_KEY = 'tetris_arcade_best_score_v1';
const LINE_CLEAR_ANIMATION_MS = 170;
const DAS_DELAY_MS = 140;
const ARR_INTERVAL_MS = 38;
const SOFT_DROP_INTERVAL_MS = 45;

interface CalloutState {
  id: number;
  text: string;
  subtext?: string;
}

function loadBestScore(): number {
  try {
    const raw = localStorage.getItem(BEST_SCORE_STORAGE_KEY);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(score: number) {
  try {
    localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(score));
  } catch {
    // Ignore storage errors in restricted environments
  }
}

function drawFromBag(bagRef: React.MutableRefObject<TetrominoType[]>): TetrominoType {
  if (bagRef.current.length === 0) {
    bagRef.current = createShuffledBag();
  }
  return bagRef.current.shift()!;
}

export default function App() {
  const [status, setStatus] = useState<GameStatus>('TITLE_MENU');
  const [board, setBoard] = useState<BoardGrid>(() => createEmptyBoard());
  const [activePiece, setActivePiece] = useState<ActivePiece | null>(null);
  const [holdPiece, setHoldPiece] = useState<TetrominoType | null>(null);
  const [holdUsed, setHoldUsed] = useState(false);
  const [nextQueue, setNextQueue] = useState<TetrominoType[]>([]);
  const [clearingRows, setClearingRows] = useState<number[]>([]);

  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState<number>(() => loadBestScore());
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [lines, setLines] = useState(0);
  const [startLevel, setStartLevel] = useState(1);
  const [level, setLevel] = useState(1);
  const [combo, setCombo] = useState(-1);
  const [backToBack, setBackToBack] = useState(false);

  const [showGhost, setShowGhost] = useState(true);
  const [muted, setMuted] = useState(false);
  const [dropBumping, setDropBumping] = useState(false);
  const [callout, setCallout] = useState<CalloutState | null>(null);

  // Mutable refs for crisp 60fps loop access without stale closures
  const statusRef = useRef<GameStatus>(status);
  const boardRef = useRef<BoardGrid>(board);
  const activeRef = useRef<ActivePiece | null>(activePiece);
  const holdRef = useRef<TetrominoType | null>(holdPiece);
  const holdUsedRef = useRef(holdUsed);
  const queueRef = useRef<TetrominoType[]>(nextQueue);
  const bagRef = useRef<TetrominoType[]>(createShuffledBag());
  const scoreRef = useRef(score);
  const bestScoreRef = useRef(bestScore);
  const linesRef = useRef(lines);
  const levelRef = useRef(level);
  const startLevelRef = useRef(startLevel);
  const comboRef = useRef(combo);
  const b2bRef = useRef(backToBack);
  const isClearingRef = useRef(false);
  const lastActionWasRotateRef = useRef(false);

  // Timing refs
  const gravityAccRef = useRef(0);
  const lockTimerRef = useRef(0);
  const lockResetsRef = useRef(0);
  const clearTimeoutRef = useRef<number | null>(null);
  const bumpTimeoutRef = useRef<number | null>(null);
  const calloutCounterRef = useRef(0);

  // Input DAS/ARR refs
  const heldDirRef = useRef<-1 | 1 | 0>(0);
  const dasElapsedRef = useRef(0);
  const arrElapsedRef = useRef(0);
  const softDropHeldRef = useRef(false);
  const softDropElapsedRef = useRef(0);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    startLevelRef.current = startLevel;
  }, [startLevel]);

  const showCallout = useCallback((text: string, subtext?: string) => {
    calloutCounterRef.current += 1;
    setCallout({ id: calloutCounterRef.current, text, subtext });
  }, []);

  const addScore = useCallback((points: number) => {
    if (points <= 0) return;
    const nextScore = scoreRef.current + points;
    scoreRef.current = nextScore;
    setScore(nextScore);
    if (nextScore > bestScoreRef.current) {
      bestScoreRef.current = nextScore;
      setBestScore(nextScore);
      setIsNewRecord(true);
      saveBestScore(nextScore);
    }
  }, []);

  const triggerGameOver = useCallback(() => {
    statusRef.current = 'GAME_OVER';
    setStatus('GAME_OVER');
    activeRef.current = null;
    setActivePiece(null);
    tetrisAudio.playGameOver();
  }, []);

  const spawnNextPiece = useCallback(
    (explicitType?: TetrominoType) => {
      let nextType: TetrominoType;
      if (explicitType) {
        nextType = explicitType;
      } else {
        const q = [...queueRef.current];
        if (q.length === 0) {
          nextType = drawFromBag(bagRef);
        } else {
          nextType = q.shift()!;
        }
        while (q.length < NEXT_QUEUE_SIZE) {
          q.push(drawFromBag(bagRef));
        }
        queueRef.current = q;
        setNextQueue(q);
      }

      const spawned = createSpawnPiece(nextType);
      if (!isValidPosition(boardRef.current, spawned.type, spawned.rotation, spawned.x, spawned.y)) {
        triggerGameOver();
        return false;
      }

      activeRef.current = spawned;
      setActivePiece(spawned);
      gravityAccRef.current = 0;
      lockTimerRef.current = 0;
      lockResetsRef.current = 0;
      lastActionWasRotateRef.current = false;
      return true;
    },
    [triggerGameOver],
  );

  const lockActivePiece = useCallback(
    (wasHardDrop = false) => {
      const current = activeRef.current;
      if (!current || isClearingRef.current) return;

      const tSpinDetected = isTSpin(boardRef.current, current, lastActionWasRotateRef.current);
      const { nextBoard, lockedEntirelyInBuffer } = lockPieceOntoBoard(boardRef.current, current);

      if (lockedEntirelyInBuffer) {
        boardRef.current = nextBoard;
        setBoard(nextBoard);
        triggerGameOver();
        return;
      }

      boardRef.current = nextBoard;
      setBoard(nextBoard);
      activeRef.current = null;
      setActivePiece(null);
      holdUsedRef.current = false;
      setHoldUsed(false);

      if (wasHardDrop) {
        setDropBumping(true);
        if (bumpTimeoutRef.current !== null) {
          window.clearTimeout(bumpTimeoutRef.current);
        }
        bumpTimeoutRef.current = window.setTimeout(() => {
          setDropBumping(false);
        }, 145);
        tetrisAudio.playHardDrop();
      } else {
        tetrisAudio.playLock();
      }

      const completed = findCompletedRows(nextBoard);
      if (completed.length > 0) {
        isClearingRef.current = true;
        setClearingRows(completed);
        tetrisAudio.playLineClear(completed.length);

        const nextCombo = comboRef.current + 1;
        comboRef.current = nextCombo;
        setCombo(nextCombo);

        const { points, label, isDifficult } = calculateClearScore(
          completed.length,
          levelRef.current,
          nextCombo,
          tSpinDetected,
          b2bRef.current,
        );

        addScore(points);
        b2bRef.current = isDifficult;
        setBackToBack(isDifficult);

        const nextLines = linesRef.current + completed.length;
        linesRef.current = nextLines;
        setLines(nextLines);

        const computedLevel = Math.max(startLevelRef.current, Math.floor(nextLines / 10) + 1);
        if (computedLevel > levelRef.current) {
          levelRef.current = computedLevel;
          setLevel(computedLevel);
          tetrisAudio.playLevelUp();
        }

        if (label) {
          const comboText = nextCombo > 0 ? `${nextCombo} 콤보 · +${points}` : `+${points}`;
          showCallout(label, comboText);
        }

        if (clearTimeoutRef.current !== null) {
          window.clearTimeout(clearTimeoutRef.current);
        }
        clearTimeoutRef.current = window.setTimeout(() => {
          const collapsed = clearRows(boardRef.current, completed);
          boardRef.current = collapsed;
          setBoard(collapsed);
          setClearingRows([]);
          isClearingRef.current = false;
          if (statusRef.current === 'PLAYING') {
            spawnNextPiece();
          }
        }, LINE_CLEAR_ANIMATION_MS);
      } else {
        if (tSpinDetected) {
          const { points, label } = calculateClearScore(0, levelRef.current, 0, true, false);
          addScore(points);
          if (label) showCallout(label, `+${points}`);
        }
        comboRef.current = -1;
        setCombo(-1);
        spawnNextPiece();
      }
    },
    [addScore, showCallout, spawnNextPiece, triggerGameOver],
  );

  const resetLockIfGrounded = useCallback((nextPiece: ActivePiece) => {
    const onGround = !isValidPosition(
      boardRef.current,
      nextPiece.type,
      nextPiece.rotation,
      nextPiece.x,
      nextPiece.y + 1,
    );
    if (onGround && lockResetsRef.current < MAX_LOCK_RESETS) {
      lockTimerRef.current = 0;
      lockResetsRef.current += 1;
    }
  }, []);

  const moveHorizontal = useCallback(
    (dx: -1 | 1): boolean => {
      if (statusRef.current !== 'PLAYING' || isClearingRef.current || !activeRef.current) {
        return false;
      }
      const moved = tryMovePiece(boardRef.current, activeRef.current, dx, 0);
      if (!moved) return false;
      activeRef.current = moved;
      setActivePiece(moved);
      lastActionWasRotateRef.current = false;
      resetLockIfGrounded(moved);
      tetrisAudio.playMove();
      return true;
    },
    [resetLockIfGrounded],
  );

  const softDrop = useCallback(
    (awardPoint = true): boolean => {
      if (statusRef.current !== 'PLAYING' || isClearingRef.current || !activeRef.current) {
        return false;
      }
      const moved = tryMovePiece(boardRef.current, activeRef.current, 0, 1);
      if (!moved) return false;
      activeRef.current = moved;
      setActivePiece(moved);
      gravityAccRef.current = 0;
      lockTimerRef.current = 0;
      lastActionWasRotateRef.current = false;
      if (awardPoint) {
        addScore(1);
      }
      return true;
    },
    [addScore],
  );

  const hardDrop = useCallback(() => {
    if (statusRef.current !== 'PLAYING' || isClearingRef.current || !activeRef.current) {
      return;
    }
    const piece = activeRef.current;
    const targetY = getGhostY(boardRef.current, piece);
    const distance = Math.max(0, targetY - piece.y);
    if (distance > 0) {
      addScore(distance * 2);
      lastActionWasRotateRef.current = false;
    }
    activeRef.current = { ...piece, y: targetY };
    setActivePiece(activeRef.current);
    lockActivePiece(true);
  }, [addScore, lockActivePiece]);

  const rotatePiece = useCallback(
    (dir: 1 | -1) => {
      if (statusRef.current !== 'PLAYING' || isClearingRef.current || !activeRef.current) {
        return;
      }
      const result = tryRotatePiece(boardRef.current, activeRef.current, dir);
      if (!result) return;
      activeRef.current = result.piece;
      setActivePiece(result.piece);
      lastActionWasRotateRef.current = true;
      resetLockIfGrounded(result.piece);
      tetrisAudio.playRotate();
    },
    [resetLockIfGrounded],
  );

  const performHold = useCallback(() => {
    if (
      statusRef.current !== 'PLAYING' ||
      isClearingRef.current ||
      !activeRef.current ||
      holdUsedRef.current
    ) {
      return;
    }

    const currentType = activeRef.current.type;
    const prevHold = holdRef.current;

    holdRef.current = currentType;
    setHoldPiece(currentType);
    holdUsedRef.current = true;
    setHoldUsed(true);
    tetrisAudio.playHold();

    if (prevHold) {
      spawnNextPiece(prevHold);
    } else {
      spawnNextPiece();
    }
  }, [spawnNextPiece]);

  const startNewGame = useCallback(() => {
    if (clearTimeoutRef.current !== null) {
      window.clearTimeout(clearTimeoutRef.current);
      clearTimeoutRef.current = null;
    }
    isClearingRef.current = false;
    setClearingRows([]);

    const empty = createEmptyBoard();
    boardRef.current = empty;
    setBoard(empty);

    bagRef.current = createShuffledBag();
    const initialQueue: TetrominoType[] = [];
    for (let i = 0; i < NEXT_QUEUE_SIZE; i++) {
      initialQueue.push(drawFromBag(bagRef));
    }
    queueRef.current = initialQueue;
    setNextQueue(initialQueue);

    holdRef.current = null;
    setHoldPiece(null);
    holdUsedRef.current = false;
    setHoldUsed(false);

    scoreRef.current = 0;
    setScore(0);
    setIsNewRecord(false);
    linesRef.current = 0;
    setLines(0);
    levelRef.current = startLevelRef.current;
    setLevel(startLevelRef.current);
    comboRef.current = -1;
    setCombo(-1);
    b2bRef.current = false;
    setBackToBack(false);
    setCallout(null);

    heldDirRef.current = 0;
    softDropHeldRef.current = false;
    gravityAccRef.current = 0;
    lockTimerRef.current = 0;
    lockResetsRef.current = 0;

    statusRef.current = 'PLAYING';
    setStatus('PLAYING');
    spawnNextPiece();
  }, [spawnNextPiece]);

  const togglePause = useCallback(() => {
    if (statusRef.current === 'PLAYING') {
      statusRef.current = 'PAUSED';
      setStatus('PAUSED');
      heldDirRef.current = 0;
      softDropHeldRef.current = false;
    } else if (statusRef.current === 'PAUSED') {
      statusRef.current = 'PLAYING';
      setStatus('PLAYING');
    }
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      tetrisAudio.setMuted(next);
      return next;
    });
  }, []);

  // Main 60fps Game Loop (Gravity, Lock Delay, DAS/ARR, Soft Drop)
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(100, now - lastTime);
      lastTime = now;

      if (statusRef.current === 'PLAYING' && !isClearingRef.current && activeRef.current) {
        // Horizontal DAS/ARR
        if (heldDirRef.current !== 0) {
          dasElapsedRef.current += dt;
          if (dasElapsedRef.current >= DAS_DELAY_MS) {
            arrElapsedRef.current += dt;
            while (arrElapsedRef.current >= ARR_INTERVAL_MS) {
              arrElapsedRef.current -= ARR_INTERVAL_MS;
              if (!moveHorizontal(heldDirRef.current)) break;
            }
          }
        }

        // Soft Drop Auto-Repeat
        if (softDropHeldRef.current) {
          softDropElapsedRef.current += dt;
          while (softDropElapsedRef.current >= SOFT_DROP_INTERVAL_MS) {
            softDropElapsedRef.current -= SOFT_DROP_INTERVAL_MS;
            if (!softDrop(true)) break;
          }
        }

        const current = activeRef.current;
        if (current) {
          const canFall = isValidPosition(
            boardRef.current,
            current.type,
            current.rotation,
            current.x,
            current.y + 1,
          );

          if (canFall) {
            lockTimerRef.current = 0;
            gravityAccRef.current += dt;
            const interval = getGravityIntervalMs(levelRef.current);
            while (gravityAccRef.current >= interval) {
              gravityAccRef.current -= interval;
              const moved = tryMovePiece(boardRef.current, activeRef.current!, 0, 1);
              if (moved) {
                activeRef.current = moved;
                setActivePiece(moved);
                lastActionWasRotateRef.current = false;
              } else {
                break;
              }
            }
          } else {
            gravityAccRef.current = 0;
            lockTimerRef.current += dt;
            if (lockTimerRef.current >= LOCK_DELAY_MS) {
              lockActivePiece(false);
            }
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [lockActivePiece, moveHorizontal, softDrop]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (clearTimeoutRef.current !== null) {
        window.clearTimeout(clearTimeoutRef.current);
      }
      if (bumpTimeoutRef.current !== null) {
        window.clearTimeout(bumpTimeoutRef.current);
      }
    };
  }, []);

  // Keyboard Controls
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const code = e.code;

      if (statusRef.current === 'TITLE_MENU') {
        if (code === 'Enter' || code === 'Space') {
          e.preventDefault();
          startNewGame();
        }
        return;
      }

      if (statusRef.current === 'GAME_OVER') {
        if (code === 'Enter' || code === 'Space' || code === 'KeyR') {
          e.preventDefault();
          startNewGame();
        }
        return;
      }

      if (code === 'KeyP' || code === 'Escape') {
        e.preventDefault();
        togglePause();
        return;
      }

      if (code === 'KeyR') {
        e.preventDefault();
        startNewGame();
        return;
      }

      if (statusRef.current !== 'PLAYING') return;

      if (
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'ArrowDown' ||
        code === 'ArrowUp' ||
        code === 'Space'
      ) {
        e.preventDefault();
      }

      if (e.repeat) return;

      switch (code) {
        case 'ArrowLeft':
          heldDirRef.current = -1;
          dasElapsedRef.current = 0;
          arrElapsedRef.current = 0;
          moveHorizontal(-1);
          break;
        case 'ArrowRight':
          heldDirRef.current = 1;
          dasElapsedRef.current = 0;
          arrElapsedRef.current = 0;
          moveHorizontal(1);
          break;
        case 'ArrowDown':
          softDropHeldRef.current = true;
          softDropElapsedRef.current = 0;
          softDrop(true);
          break;
        case 'Space':
          hardDrop();
          break;
        case 'ArrowUp':
        case 'KeyX':
          rotatePiece(1);
          break;
        case 'KeyZ':
          rotatePiece(-1);
          break;
        case 'KeyC':
        case 'ShiftLeft':
        case 'ShiftRight':
          performHold();
          break;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' && heldDirRef.current === -1) {
        heldDirRef.current = 0;
      } else if (e.code === 'ArrowRight' && heldDirRef.current === 1) {
        heldDirRef.current = 0;
      } else if (e.code === 'ArrowDown') {
        softDropHeldRef.current = false;
      }
    };

    const handleBlur = () => {
      heldDirRef.current = 0;
      softDropHeldRef.current = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [hardDrop, moveHorizontal, performHold, rotatePiece, softDrop, startNewGame, togglePause]);

  const ghostY = activePiece && status === 'PLAYING' ? getGhostY(board, activePiece) : null;
  const linesInCurrentLevel = lines % 10;
  const levelProgressPct = Math.min(100, (linesInCurrentLevel / 10) * 100);

  return (
    <div className="min-h-screen bg-[#0F1115] text-[#F1F5F9] flex flex-col justify-between px-4 py-4 sm:px-6 sm:py-5">
      {/* Compact Arcade Top Bar */}
      <header className="w-full max-w-[960px] mx-auto flex items-center justify-between gap-4 pb-3 border-b border-[#1E232E]">
        <div className="flex items-baseline gap-3">
          <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0">
            테트리스 아케이드
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {status !== 'TITLE_MENU' && (
            <>
              <button
                type="button"
                onClick={togglePause}
                disabled={status === 'GAME_OVER'}
                className="h-9 px-3 rounded-lg bg-[#171A21] hover:bg-[#1F242E] border border-[#262B36] text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-40 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                {status === 'PAUSED' ? (
                  <>
                    <Play className="w-3.5 h-3.5 text-amber-400" />
                    <span>계속</span>
                  </>
                ) : (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    <span>일시정지</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={startNewGame}
                className="h-9 px-3 rounded-lg bg-[#171A21] hover:bg-[#1F242E] border border-[#262B36] text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>다시 시작</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={toggleMute}
            className="h-9 w-9 rounded-lg bg-[#171A21] hover:bg-[#1F242E] border border-[#262B36] text-slate-300 flex items-center justify-center transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
            aria-label={muted ? '효과음 켜기' : '효과음 끄기'}
            title={muted ? '효과음 켜기' : '효과음 끄기'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-slate-500" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Centered 3-Column Stage */}
      <main className="flex-1 flex flex-col items-center justify-center py-3">
        {/* Mobile Compact Info Strip */}
        <div className="lg:hidden w-full max-w-[380px] grid grid-cols-4 gap-2 mb-2.5 text-center">
          <div className="rounded-lg bg-[#171A21] border border-[#262B36] px-2 py-1.5">
            <div className="text-[11px] text-slate-400">보관</div>
            <div className="flex justify-center pt-0.5">
              <PiecePreview type={holdPiece} dimmed={holdUsed} cellSize={10} />
            </div>
          </div>
          <div className="rounded-lg bg-[#171A21] border border-[#262B36] px-2 py-1.5 flex flex-col justify-center">
            <div className="text-[11px] text-slate-400">점수</div>
            <div className="font-mono font-bold tabular-nums text-sm text-white truncate">
              {score.toLocaleString()}
            </div>
          </div>
          <div className="rounded-lg bg-[#171A21] border border-[#262B36] px-2 py-1.5 flex flex-col justify-center">
            <div className="text-[11px] text-slate-400">레벨</div>
            <div className="font-mono font-bold tabular-nums text-sm text-amber-400">
              {level}
            </div>
          </div>
          <div className="rounded-lg bg-[#171A21] border border-[#262B36] px-2 py-1.5">
            <div className="text-[11px] text-slate-400">다음</div>
            <div className="flex justify-center pt-0.5">
              <PiecePreview type={nextQueue[0] ?? null} cellSize={10} />
            </div>
          </div>
        </div>

        <div className="w-full max-w-[960px] flex items-start justify-center gap-6 lg:gap-8">
          {/* Left Panel: Hold + Stats + Keyboard Legend (Desktop) */}
          <aside className="hidden lg:flex w-[216px] flex-col gap-5 shrink-0">
            <section className="rounded-xl bg-[#171A21] border border-[#262B36] p-4">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-xs font-semibold text-slate-400">보관</h2>
                <span className="text-[11px] font-mono text-slate-500">C / Shift</span>
              </div>
              <PiecePreview type={holdPiece} dimmed={holdUsed} cellSize={18} />
            </section>

            <section className="rounded-xl bg-[#171A21] border border-[#262B36] p-4 space-y-3.5">
              <div>
                <div className="text-xs text-slate-400 mb-0.5">점수</div>
                <div className="text-2xl font-mono font-bold tabular-nums text-white tracking-tight">
                  {score.toLocaleString()}
                </div>
              </div>

              <div className="pt-3 border-t border-[#232834] flex items-baseline justify-between">
                <span className="text-xs text-slate-400">최고 점수</span>
                <span className="text-sm font-mono font-bold tabular-nums text-amber-400">
                  {bestScore.toLocaleString()}
                </span>
              </div>

              <div className="pt-3 border-t border-[#232834] space-y-2">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs text-slate-400">레벨</span>
                  <span className="text-base font-mono font-bold tabular-nums text-white">
                    {level}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#0F1115] overflow-hidden">
                  <div
                    className="h-full bg-amber-500 transition-[width] duration-200"
                    style={{ width: `${levelProgressPct}%` }}
                  />
                </div>
              </div>

              <div className="pt-2 flex items-baseline justify-between">
                <span className="text-xs text-slate-400">지운 줄</span>
                <span className="text-base font-mono font-bold tabular-nums text-slate-200">
                  {lines.toLocaleString()}
                </span>
              </div>
            </section>
          </aside>

          {/* Center Dominant Anchor: Playfield */}
          <div className="flex flex-col items-center">
            <TetrisBoard
              board={board}
              activePiece={activePiece}
              ghostY={ghostY}
              showGhost={showGhost}
              clearingRows={clearingRows}
              status={status}
              dropBumping={dropBumping}
              callout={callout}
              startLevel={startLevel}
              onStartLevelChange={setStartLevel}
              onToggleGhost={() => setShowGhost((g) => !g)}
              onStartGame={startNewGame}
              onResumeGame={togglePause}
              onRestartGame={startNewGame}
              score={score}
              bestScore={bestScore}
              isNewRecord={isNewRecord}
              lines={lines}
              level={level}
            />
          </div>

          {/* Right Panel: Next Queue + Controls Guide (Desktop) */}
          <aside className="hidden lg:flex w-[216px] flex-col gap-5 shrink-0">
            <section className="rounded-xl bg-[#171A21] border border-[#262B36] p-4">
              <h2 className="text-xs font-semibold text-slate-400 mb-3">다음 블록</h2>
              <div className="space-y-3">
                {Array.from({ length: NEXT_QUEUE_SIZE }).map((_, idx) => (
                  <div
                    key={idx}
                    className={
                      idx > 0 ? 'pt-2.5 border-t border-[#232834]/70' : ''
                    }
                  >
                    <PiecePreview
                      type={nextQueue[idx] ?? null}
                      cellSize={idx === 0 ? 18 : 15}
                    />
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-xl bg-[#171A21] border border-[#262B36] p-4">
              <h2 className="text-xs font-semibold text-slate-400 mb-3">조작법</h2>
              <dl className="space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-400">좌우 이동</dt>
                  <dd className="font-mono text-slate-200">← / →</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-400">시계 회전</dt>
                  <dd className="font-mono text-slate-200">↑ / X</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-400">반시계 회전</dt>
                  <dd className="font-mono text-slate-200">Z</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-400">천천히 내리기</dt>
                  <dd className="font-mono text-slate-200">↓</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-400">바로 내리기</dt>
                  <dd className="font-mono text-slate-200">Space</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-400">블록 보관</dt>
                  <dd className="font-mono text-slate-200">C / Shift</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-400">일시 정지</dt>
                  <dd className="font-mono text-slate-200">P / Esc</dd>
                </div>
              </dl>
            </section>
          </aside>
        </div>

        {/* Touch Controls for Mobile / Tablet */}
        <TouchControls
          disabled={status !== 'PLAYING'}
          onMoveLeft={() => moveHorizontal(-1)}
          onMoveRight={() => moveHorizontal(1)}
          onSoftDrop={() => softDrop(true)}
          onHardDrop={hardDrop}
          onRotateCW={() => rotatePiece(1)}
          onRotateCCW={() => rotatePiece(-1)}
          onHold={performHold}
        />
      </main>
    </div>
  );
}
