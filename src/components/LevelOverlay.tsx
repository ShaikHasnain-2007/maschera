import React from 'react';
import { ArrowRight, Home, RotateCcw, Skull, Sparkles, Timer } from 'lucide-react';
import { GameSnapshot3D } from '../types/game3d';

interface LevelOverlayProps {
  snap: GameSnapshot3D;
  onRetry: () => void;
  onFullRestart: () => void;
  onNext: () => void;
  onHome: () => void;
}

const blurClick = (fn: () => void) => (e: React.MouseEvent<HTMLButtonElement>) => {
  e.currentTarget.blur();
  fn();
};

export const LevelOverlay: React.FC<LevelOverlayProps> = ({
  snap,
  onRetry,
  onFullRestart,
  onNext,
  onHome,
}) => {
  if (snap.mode === 'caught') {
    return (
      <div
        data-ui
        className="fixed inset-0 z-30 flex items-center justify-center bg-[#060812]/65 backdrop-blur-sm animate-fade-slide-up"
      >
        <div className="flex max-w-md flex-col items-center rounded-sm border border-[#ff2e55]/50 bg-[#0b0912]/92 px-9 py-7 text-center shadow-[0_24px_80px_rgba(0,0,0,0.88)]">
          <span className="font-display text-[10px] tracking-[0.34em] text-[#ff2e55]">
            {snap.caughtByCanal ? 'CLAIMED BY THE LAGOON' : 'UNMASKED'}
          </span>
          <h2 className="mt-2 font-lore italic text-2xl text-[#f5efe6]">
            &ldquo;{snap.caughtWhisper}&rdquo;
          </h2>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={blurClick(onRetry)}
              className="flex items-center gap-2 rounded-sm border border-[#e5b869] bg-[#e5b869] px-5 py-2 font-display text-xs font-bold tracking-[0.18em] text-[#070812] transition hover:bg-[#f2ca80] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{snap.checkpointActive ? 'RETRY ESCAPE (R)' : 'TRY AGAIN (R)'}</span>
            </button>
            {snap.checkpointActive && (
              <button
                type="button"
                onClick={blurClick(onFullRestart)}
                className="rounded-sm border border-[#f5efe6]/25 px-4 py-2 font-display text-[11px] tracking-[0.16em] text-[#f5efe6]/80 transition hover:border-[#e5b869]/60 hover:text-[#e5b869] cursor-pointer"
              >
                RESTART CHAMBER
              </button>
            )}
            <button
              type="button"
              onClick={blurClick(onHome)}
              className="rounded-sm border border-[#f5efe6]/20 px-3 py-2 text-[#f5efe6]/70 transition hover:border-[#e5b869]/50 hover:text-[#e5b869] cursor-pointer"
              title="Title Screen"
            >
              <Home className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (snap.mode === 'level_clear') {
    const rankColor =
      snap.rank === 'S'
        ? 'from-[#d11d42] to-[#7a0921] ring-[#e5b869]'
        : snap.rank === 'A'
          ? 'from-[#b82242] to-[#680b1f] ring-[#e5b869]/75'
          : 'from-[#8f293c] to-[#4c0d1a] ring-[#f5efe6]/45';

    return (
      <div
        data-ui
        className="fixed inset-0 z-30 flex items-center justify-center bg-[#060812]/52 backdrop-blur-sm"
      >
        <div className="flex w-[390px] max-w-[92%] flex-col items-center rounded-sm border border-[#e5b869]/55 bg-[#0a0a14]/90 px-8 py-6 text-center shadow-[0_24px_80px_rgba(0,0,0,0.85)] animate-fade-slide-up">
          <span className="font-display text-[10px] tracking-[0.34em] text-[#e5b869]">
            CHAMBER {snap.levelRoman} CLEARED
          </span>
          <h2 className="mt-1 font-display text-xl font-bold tracking-[0.14em] text-[#f5efe6]">
            {snap.levelName}
          </h2>

          <div className="relative my-5 flex items-center justify-center">
            <div
              className={`animate-seal-stamp flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br ${rankColor} ring-2 ring-offset-2 ring-offset-[#0a0a14] shadow-[0_0_28px_rgba(255,46,85,0.45)]`}
            >
              <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[#e5b869]/55">
                <span className="font-display text-4xl font-black text-[#f5efe6] drop-shadow">
                  {snap.rank}
                </span>
              </div>
            </div>
          </div>

          <div className="grid w-full grid-cols-3 gap-2 border-y border-[#e5b869]/20 py-3 text-center">
            <div>
              <div className="flex items-center justify-center gap-1 text-[10px] font-display tracking-widest text-[#e5b869]/75">
                <Timer className="h-3 w-3" />
                <span>TIME</span>
              </div>
              <div className="mt-0.5 text-sm font-semibold tabular-nums text-[#f5efe6]">
                {snap.elapsed.toFixed(1)}s
              </div>
            </div>
            <div>
              <div className="flex items-center justify-center gap-1 text-[10px] font-display tracking-widest text-[#e5b869]/75">
                <Sparkles className="h-3 w-3" />
                <span>PAR</span>
              </div>
              <div className="mt-0.5 text-sm font-semibold tabular-nums text-[#e5b869]">
                {snap.parTime}s
              </div>
            </div>
            <div>
              <div className="flex items-center justify-center gap-1 text-[10px] font-display tracking-widest text-[#38f2ff]/80">
                <Skull className="h-3 w-3" />
                <span>DROPS</span>
              </div>
              <div className="mt-0.5 text-sm font-semibold tabular-nums text-[#38f2ff]">
                {snap.takedowns}
              </div>
            </div>
          </div>

          <div className="mt-5 flex items-center gap-3">
            <button
              type="button"
              onClick={blurClick(onFullRestart)}
              className="flex items-center gap-1.5 rounded-sm border border-[#e5b869]/40 px-4 py-2 font-display text-xs tracking-[0.16em] text-[#e5b869] transition hover:bg-[#e5b869]/15 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>REPLAY</span>
            </button>
            <button
              type="button"
              onClick={blurClick(onNext)}
              className="flex items-center gap-2 rounded-sm border border-[#e5b869] bg-[#e5b869] px-5 py-2 font-display text-xs font-bold tracking-[0.18em] text-[#070812] transition hover:bg-[#f2ca80] cursor-pointer"
            >
              <span>NEXT CHAMBER</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (snap.mode === 'victory') {
    return (
      <div
        data-ui
        className="fixed inset-0 z-30 flex items-center justify-center bg-[#060812]/58 backdrop-blur-sm animate-fade-slide-up"
      >
        <div className="flex max-w-lg flex-col items-center rounded-sm border border-[#e5b869]/65 bg-[#090913]/92 px-10 py-8 text-center shadow-[0_28px_90px_rgba(0,0,0,0.9)]">
          <span className="font-display text-[11px] tracking-[0.38em] text-[#38f2ff]">
            THE TWELFTH BELL
          </span>
          <h2 className="mt-2 font-display text-3xl font-black tracking-[0.2em] text-[#e5b869]">
            VENICE UNMASKED
          </h2>
          <p className="mt-3 font-lore italic text-lg text-[#f5efe6]/95 leading-relaxed">
            &ldquo;The twelfth bell tolls across the lagoon. Porcelain shatters into gold dust.
            Venice breathes again.&rdquo;
          </p>

          <div className="my-5 flex items-center justify-center">
            <div className="animate-seal-stamp flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-[#d11d42] to-[#6a081d] ring-2 ring-[#e5b869] ring-offset-2 ring-offset-[#090913] shadow-[0_0_38px_rgba(229,184,105,0.5)]">
              <div className="flex h-20 w-20 flex-col items-center justify-center rounded-full border border-[#e5b869]/60">
                <span className="font-display text-4xl font-black text-[#f5efe6]">
                  {snap.rank}
                </span>
                <span className="font-display text-[8px] tracking-[0.22em] text-[#e5b869]">
                  SEAL
                </span>
              </div>
            </div>
          </div>

          <div className="grid w-full grid-cols-2 gap-4 border-y border-[#e5b869]/25 py-3 mb-6">
            <div>
              <div className="font-display text-[10px] tracking-[0.22em] text-[#e5b869]/70">
                FINAL CHAMBER TIME
              </div>
              <div className="mt-1 text-base font-semibold tabular-nums text-[#f5efe6]">
                {snap.elapsed.toFixed(1)}s
              </div>
            </div>
            <div>
              <div className="font-display text-[10px] tracking-[0.22em] text-[#38f2ff]/80">
                CANAL TAKEDOWNS
              </div>
              <div className="mt-1 text-base font-semibold tabular-nums text-[#38f2ff]">
                {snap.totalTakedowns}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={blurClick(onFullRestart)}
              className="flex items-center gap-1.5 rounded-sm border border-[#e5b869]/45 px-4 py-2 font-display text-xs tracking-[0.18em] text-[#e5b869] transition hover:bg-[#e5b869]/15 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>REPLAY FINALE</span>
            </button>
            <button
              type="button"
              onClick={blurClick(onHome)}
              className="flex items-center gap-2 rounded-sm border border-[#e5b869] bg-[#e5b869] px-5 py-2 font-display text-xs font-bold tracking-[0.18em] text-[#070812] transition hover:bg-[#f2ca80] cursor-pointer"
            >
              <Home className="h-3.5 w-3.5" />
              <span>TITLE SCREEN</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
