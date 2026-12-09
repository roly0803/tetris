import React from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ChevronsDown,
  Repeat2,
  RotateCcw,
  RotateCw,
} from 'lucide-react';

interface TouchControlsProps {
  disabled: boolean;
  onMoveLeft: () => void;
  onMoveRight: () => void;
  onSoftDrop: () => void;
  onHardDrop: () => void;
  onRotateCW: () => void;
  onRotateCCW: () => void;
  onHold: () => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  disabled,
  onMoveLeft,
  onMoveRight,
  onSoftDrop,
  onHardDrop,
  onRotateCW,
  onRotateCCW,
  onHold,
}) => {
  const preventTouchDefault = (fn: () => void) => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (!disabled) fn();
  };

  return (
    <div className="lg:hidden w-full max-w-[380px] mx-auto pt-2 select-none">
      <div className="grid grid-cols-5 gap-2">
        <button
          type="button"
          onPointerDown={preventTouchDefault(onHold)}
          disabled={disabled}
          className="h-12 rounded-lg bg-[#171A21] active:bg-[#262B36] border border-[#262B36] text-slate-200 flex items-center justify-center gap-1 text-xs font-semibold disabled:opacity-40 touch-manipulation"
          aria-label="블록 보관"
        >
          <Repeat2 className="w-4 h-4" />
          <span>보관</span>
        </button>

        <button
          type="button"
          onPointerDown={preventTouchDefault(onRotateCCW)}
          disabled={disabled}
          className="h-12 rounded-lg bg-[#171A21] active:bg-[#262B36] border border-[#262B36] text-slate-200 flex items-center justify-center disabled:opacity-40 touch-manipulation"
          aria-label="반시계 회전"
        >
          <RotateCcw className="w-5 h-5" />
        </button>

        <button
          type="button"
          onPointerDown={preventTouchDefault(onHardDrop)}
          disabled={disabled}
          className="h-12 rounded-lg bg-amber-500/15 active:bg-amber-500/30 border border-amber-500/40 text-amber-300 flex items-center justify-center gap-1 text-xs font-bold disabled:opacity-40 touch-manipulation"
          aria-label="바로 내리기"
        >
          <ChevronsDown className="w-5 h-5" />
        </button>

        <button
          type="button"
          onPointerDown={preventTouchDefault(onRotateCW)}
          disabled={disabled}
          className="h-12 rounded-lg bg-[#171A21] active:bg-[#262B36] border border-[#262B36] text-slate-200 flex items-center justify-center disabled:opacity-40 touch-manipulation"
          aria-label="시계 회전"
        >
          <RotateCw className="w-5 h-5" />
        </button>

        <button
          type="button"
          onPointerDown={preventTouchDefault(onSoftDrop)}
          disabled={disabled}
          className="h-12 rounded-lg bg-[#171A21] active:bg-[#262B36] border border-[#262B36] text-slate-200 flex items-center justify-center disabled:opacity-40 touch-manipulation"
          aria-label="아래로 이동"
        >
          <ArrowDown className="w-5 h-5" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 mt-2">
        <button
          type="button"
          onPointerDown={preventTouchDefault(onMoveLeft)}
          disabled={disabled}
          className="h-12 rounded-lg bg-[#171A21] active:bg-[#262B36] border border-[#262B36] text-slate-100 flex items-center justify-center disabled:opacity-40 touch-manipulation"
          aria-label="왼쪽 이동"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          onPointerDown={preventTouchDefault(onMoveRight)}
          disabled={disabled}
          className="h-12 rounded-lg bg-[#171A21] active:bg-[#262B36] border border-[#262B36] text-slate-100 flex items-center justify-center disabled:opacity-40 touch-manipulation"
          aria-label="오른쪽 이동"
        >
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};
