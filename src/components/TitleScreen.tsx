import React from 'react';
import { BookOpen, Play, Volume2, VolumeX } from 'lucide-react';
import { LEVELS_3D } from '../levels/levels3d';
import { WaxRank } from '../types/game3d';

interface TitleScreenProps {
  onStart: (levelIndex: number) => void;
  onOpenCodex: () => void;
  onToggleMute: () => void;
  muted: boolean;
  completedRanks: Partial<Record<number, WaxRank>>;
}

const blurClick = (fn: () => void) => (e: React.MouseEvent<HTMLButtonElement>) => {
  e.currentTarget.blur();
  fn();
};

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onStart,
  onOpenCodex,
  onToggleMute,
  muted,
  completedRanks,
}) => {
  return (
    <div
      data-ui
      className="pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-between py-9 px-8 sm:px-12"
    >
      {/* Top Bar */}
      <div className="flex w-full items-center justify-between">
        <div className="rounded-sm border border-[#e5b869]/25 bg-[#0d1018]/65 px-3 py-1 backdrop-blur-sm flex items-center gap-2.5 text-[10px] font-display tracking-[0.28em] text-[#e5b869]">
          <span>CARNEVALE DI VENEZIA</span>
          <span>•</span>
          <span>MARTEDÌ GRASSO</span>
        </div>
        <button
          type="button"
          onClick={blurClick(onToggleMute)}
          className="pointer-events-auto flex items-center gap-1.5 rounded-sm border border-[#e5b869]/35 bg-[#070812]/55 px-3 py-1.5 text-[10px] font-display tracking-[0.2em] text-[#e5b869] backdrop-blur-md transition hover:bg-[#e5b869]/20 cursor-pointer"
        >
          {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          <span>{muted ? 'MUTED' : 'AUDIO'}</span>
        </button>
      </div>

      {/* Center Minimal Glassmorphism Title Card */}
      <div className="flex flex-col items-center text-center">
        <div className="flex flex-col items-center animate-subtle-float rounded-sm px-6 py-3" style={{ background: 'radial-gradient(ellipse at center, rgba(16, 18, 28, 0.52) 0%, rgba(16, 18, 28, 0) 72%)' }}>
          <div className="mb-2 flex items-center gap-3 rounded-sm bg-[#0d1018]/55 px-4 py-0.5 backdrop-blur-sm text-[11px] font-display tracking-[0.4em] text-[#38f2ff]">
            <span className="h-px w-8 bg-[#38f2ff]/55" />
            <span>THE MIDNIGHT UNMASKING</span>
            <span className="h-px w-8 bg-[#38f2ff]/55" />
          </div>
          <h1
            className="font-display text-5xl sm:text-7xl lg:text-8xl font-black tracking-[0.24em] text-[#f5efe6]"
            style={{
              textShadow:
                '0 0 38px rgba(229, 184, 105, 0.45), 0 6px 28px rgba(0, 0, 0, 0.92), 0 0 6px rgba(56, 242, 255, 0.25)',
            }}
          >
            MASCHERA
          </h1>
          <p className="mt-3 rounded-sm bg-[#0d1018]/58 px-4 py-1 backdrop-blur-sm font-lore italic text-lg sm:text-xl tracking-wide text-[#f0cb82]">
            &ldquo;In Venice, everyone wears a mask. Only glass tells the truth.&rdquo;
          </p>
        </div>

        {/* Steady Action Buttons */}
        <div className="pointer-events-auto mt-8 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={blurClick(() => onStart(0))}
            className="flex items-center gap-2.5 rounded-sm border border-[#e5b869] bg-[#e5b869]/90 px-7 py-2.5 font-display text-xs sm:text-sm font-bold tracking-[0.22em] text-[#070812] shadow-[0_0_32px_rgba(229,184,105,0.4)] transition hover:bg-[#f2ca80] hover:shadow-[0_0_44px_rgba(229,184,105,0.65)] cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>ENTER PALAZZO</span>
          </button>

          <button
            type="button"
            onClick={blurClick(onOpenCodex)}
            className="flex items-center gap-2 rounded-sm border border-[#38f2ff]/55 bg-[#061322]/65 px-5 py-2.5 font-display text-xs sm:text-sm tracking-[0.2em] text-[#38f2ff] backdrop-blur-md transition hover:border-[#38f2ff] hover:bg-[#38f2ff]/15 cursor-pointer"
          >
            <BookOpen className="h-4 w-4" />
            <span>MASK CODEX</span>
          </button>
        </div>
      </div>

      {/* Bottom Chamber Selector & Key Hint */}
      <div className="flex flex-col items-center gap-3">
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2">
          {LEVELS_3D.map((lvl, idx) => {
            const rank = completedRanks[idx];
            return (
              <button
                key={lvl.id}
                type="button"
                onClick={blurClick(() => onStart(idx))}
                className="group flex items-center gap-2 rounded-sm border border-[#e5b869]/35 bg-[#070812]/60 px-3.5 py-1.5 backdrop-blur-md transition hover:border-[#e5b869] hover:bg-[#e5b869]/15 cursor-pointer"
              >
                <span className="font-display text-xs font-bold tracking-widest text-[#e5b869]">
                  {lvl.roman}
                </span>
                <span className="text-[11px] text-[#f5efe6]/75 group-hover:text-[#f5efe6] hidden sm:inline">
                  {lvl.name.replace('The ', '')}
                </span>
                {rank && (
                  <span className="ml-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#ff2e55]/90 font-display text-[9px] font-bold text-[#f5efe6]">
                    {rank}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <p className="rounded-sm border border-[#e5b869]/20 bg-[#0d1018]/65 px-4 py-1 backdrop-blur-sm font-display text-[10px] tracking-[0.22em] text-[#f5efe6]/90">
          WASD MOVE · [RMB/Q] TRUTH GLASS · [LMB/SPACE] ANCHOR / SHATTER · FIRST-PERSON 3D
        </p>
      </div>
    </div>
  );
};
