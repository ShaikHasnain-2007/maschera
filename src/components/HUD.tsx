import React, { useEffect, useState } from 'react';
import {
  Anchor,
  Compass,
  Eye,
  EyeOff,
  Home,
  RotateCcw,
  ShieldAlert,
  Skull,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GameSnapshot3D } from '../types/game3d';

interface HUDProps {
  snap: GameSnapshot3D;
  onRestart: () => void;
  onToggleMute: () => void;
  onHome: () => void;
  onResumeLock: () => void;
  onPause: () => void;
}

const blurClick = (fn: () => void) => (e: React.MouseEvent<HTMLButtonElement>) => {
  e.currentTarget.blur();
  fn();
};

export const HUD: React.FC<HUDProps> = ({
  snap,
  onRestart,
  onToggleMute,
  onHome,
  onResumeLock,
  onPause,
}) => {
  const [showUnmasked, setShowUnmasked] = useState(false);
  const [showStunned, setShowStunned] = useState(false);

  useEffect(() => {
    if (snap.unmaskedFlash === 0) return;
    setShowUnmasked(true);
    const id = window.setTimeout(() => setShowUnmasked(false), 1600);
    return () => window.clearTimeout(id);
  }, [snap.unmaskedFlash]);

  useEffect(() => {
    if (snap.stunFlash === 0) return;
    setShowStunned(true);
    const id = window.setTimeout(() => setShowStunned(false), 1200);
    return () => window.clearTimeout(id);
  }, [snap.stunFlash]);

  if (snap.mode === 'title') return null;

  return (
    <>
      {/* Chromatic Truth Glass Vignette when raised */}
      <div
        className="pointer-events-none fixed inset-0 z-10 transition-opacity duration-200"
        style={{
          opacity: snap.glassRaised && snap.mode === 'playing' ? 1 : 0,
          boxShadow:
            'inset 0 0 90px rgba(56, 242, 255, 0.24), inset 0 0 180px rgba(255, 46, 85, 0.08), inset 0 0 12px rgba(229, 184, 105, 0.35)',
        }}
      />

      {/* Sovereign Seal Escape Border Pulse */}
      {snap.escapeActive && snap.mode === 'playing' && (
        <div
          className="pointer-events-none fixed inset-0 z-10 animate-gold-escape"
          style={{
            boxShadow: 'inset 0 0 65px rgba(255, 46, 85, 0.28)',
          }}
        />
      )}

      {/* Bridge Grace Cracking Vignette */}
      {snap.graceRatio > 0 && snap.mode === 'playing' && (
        <div
          className="pointer-events-none fixed inset-0 z-10"
          style={{
            boxShadow: `inset 0 0 80px rgba(255, 46, 85, ${0.35 + snap.graceRatio * 0.35})`,
          }}
        />
      )}

      {/* Top Ultra-Minimal Dark Glassmorphism Bar */}
      <div
        data-ui
        className="pointer-events-none fixed top-4 left-5 right-5 z-20 flex flex-wrap items-center justify-between gap-2"
      >
        {/* Left: Chamber Identity, Seals, Takedowns */}
        <div className="flex items-center gap-3 rounded-sm border border-[#e5b869]/30 bg-[#070812]/65 px-3.5 py-1.5 backdrop-blur-md">
          <span className="font-display text-xs font-bold tracking-[0.2em] text-[#e5b869]">
            {snap.levelRoman}
          </span>
          <span className="h-3.5 w-px bg-[#e5b869]/25" />
          <span className="font-display text-xs tracking-wider text-[#f5efe6]/95 hidden sm:inline">
            {snap.levelName}
          </span>
          <span className="h-3.5 w-px bg-[#e5b869]/25 hidden sm:inline" />
          <div className="flex items-center gap-1.5" title="Golden Seals">
            <Sparkles className="h-3.5 w-3.5 text-[#e5b869]" />
            <span className="text-xs font-semibold tabular-nums text-[#f5efe6]">
              {snap.sealsCollected}/{snap.sealsTotal}
            </span>
          </div>
          {snap.mode === 'playing' && (
            <>
              <span className="h-3.5 w-px bg-[#e5b869]/25" />
              <div
                className="flex items-center gap-1 text-[10px] font-display tracking-widest text-[#e5b869]"
                title="Objective Direction"
              >
                <span
                  className="inline-block text-xs font-bold leading-none transition-transform duration-75"
                  style={{ transform: `rotate(${Math.round((snap.objectiveRelAngle * 180) / Math.PI)}deg)` }}
                >
                  ↑
                </span>
                <span className="hidden sm:inline">{snap.objectiveLabel}</span>
                <span className="tabular-nums text-[#f5efe6]/80">{Math.round(snap.objectiveDist)}m</span>
              </div>
            </>
          )}
          {snap.takedowns > 0 && (
            <>
              <span className="h-3.5 w-px bg-[#e5b869]/25" />
              <div className="flex items-center gap-1" title="Canal Takedowns">
                <Skull className="h-3.5 w-3.5 text-[#38f2ff]" />
                <span className="text-xs font-semibold tabular-nums text-[#38f2ff]">
                  {snap.takedowns}
                </span>
              </div>
            </>
          )}
        </div>

        {/* Center: Escape Timer OR Lantern Shatter Warning */}
        <div className="flex items-center gap-2">
          {snap.escapeActive && snap.mode === 'playing' && (
            <div
              className={`flex items-center gap-2 rounded-sm border px-4 py-1.5 backdrop-blur-md font-display text-xs tracking-[0.18em] ${
                snap.escapeRemaining <= 5
                  ? 'border-[#ff2e55]/90 bg-[#2a0712]/80 text-[#ff9bb0]'
                  : 'border-[#e5b869]/80 bg-[#1a1207]/80 text-[#e5b869]'
              }`}
            >
              <ShieldAlert className="h-3.5 w-3.5 animate-pulse" />
              <span>ESCAPE</span>
              <span className="tabular-nums text-sm font-bold">
                {snap.escapeRemaining.toFixed(1)}s
              </span>
            </div>
          )}

          {!snap.escapeActive && snap.lanternWarningRatio > 0.04 && snap.mode === 'playing' && (
            <div className="flex items-center gap-2.5 rounded-sm border border-[#ffb020]/75 bg-[#221506]/80 px-3.5 py-1.5 backdrop-blur-md">
              <span className="font-display text-[10px] tracking-[0.18em] text-[#ffb020]">
                LANTERN HEAT
              </span>
              <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[#3f280b]">
                <div
                  className="h-full bg-[#ffb020] transition-all duration-75"
                  style={{ width: `${Math.round(snap.lanternWarningRatio * 100)}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Right: Truth Glass State, Anchor State, Timer, Controls */}
        <div
          data-ui
          className="pointer-events-auto relative z-30 flex items-center gap-2 rounded-sm border border-[#e5b869]/30 bg-[#070812]/72 px-3 py-1.5 backdrop-blur-md"
        >
          <div
            className={`hidden md:flex items-center gap-1.5 rounded-sm border px-2 py-0.5 font-display text-[10px] tracking-widest ${
              snap.glassRaised
                ? 'border-[#38f2ff]/80 bg-[#38f2ff]/15 text-[#38f2ff]'
                : 'border-[#f5efe6]/20 bg-[#f5efe6]/5 text-[#f5efe6]/60'
            }`}
          >
            {snap.glassRaised ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
            <span>{snap.glassRaised ? 'GLASS RAISED' : 'GLASS LOWERED'}</span>
          </div>

          <div
            className={`flex items-center gap-1.5 rounded-sm border px-2 py-0.5 font-display text-[10px] tracking-widest ${
              snap.anchorActive
                ? 'border-[#e5b869]/80 bg-[#e5b869]/20 text-[#e5b869]'
                : 'border-[#f5efe6]/20 bg-[#f5efe6]/5 text-[#f5efe6]/60'
            }`}
          >
            {snap.anchorActive ? <Anchor className="h-3 w-3" /> : <Compass className="h-3 w-3" />}
            <span>{snap.anchorActive ? 'ANCHOR ACTIVE' : 'ANCHOR FREE'}</span>
          </div>

          {/* Defensive Venetian Glass Ward Charges (E key) */}
          <div
            className="hidden sm:flex items-center gap-1 rounded-sm border border-[#38f2ff]/35 bg-[#061826]/70 px-2 py-0.5"
            title="Glass Ward / Stiletto Defense (E)"
          >
            <span className="font-display text-[9px] tracking-widest text-[#38f2ff]/85 mr-0.5">
              WARD
            </span>
            {Array.from({ length: snap.shardMaxCharges }).map((_, idx) => (
              <span
                key={idx}
                className={`inline-block h-2 w-2 rotate-45 transition ${
                  idx < snap.shardCharges
                    ? 'bg-[#38f2ff] shadow-[0_0_6px_rgba(56,242,255,0.85)]'
                    : 'bg-[#f5efe6]/20'
                }`}
              />
            ))}
          </div>

          <span className="h-3.5 w-px bg-[#e5b869]/25" />

          <div className="flex items-baseline gap-1 px-0.5">
            <span className="text-xs font-semibold tabular-nums text-[#f5efe6]">
              {snap.elapsed.toFixed(1)}s
            </span>
            <span className="text-[10px] tabular-nums text-[#e5b869]/65 hidden lg:inline">
              / {snap.parTime}s
            </span>
          </div>

          <button
            type="button"
            onClick={blurClick(onPause)}
            title="Codex & Pause (Tab)"
            className="rounded px-1.5 py-0.5 font-display text-[10px] tracking-wider text-[#e5b869]/85 transition hover:bg-[#e5b869]/15 hover:text-[#e5b869] cursor-pointer"
          >
            TAB
          </button>
          <button
            type="button"
            onClick={blurClick(onRestart)}
            title="Restart Chamber (R)"
            className="rounded p-1 text-[#f5efe6]/75 transition hover:bg-[#e5b869]/15 hover:text-[#e5b869] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={blurClick(onToggleMute)}
            title="Mute Audio (M)"
            className="rounded p-1 text-[#f5efe6]/75 transition hover:bg-[#e5b869]/15 hover:text-[#e5b869] cursor-pointer"
          >
            {snap.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={blurClick(onHome)}
            title="Return to Title"
            className="rounded p-1 text-[#f5efe6]/75 transition hover:bg-[#e5b869]/15 hover:text-[#e5b869] cursor-pointer"
          >
            <Home className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Center First-Person Diamond Reticle */}
      {snap.mode === 'playing' && (
        <div className="pointer-events-none fixed left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
          <div
            className={`h-3 w-3 rotate-45 border transition-all duration-100 ${
              snap.targetingBridge
                ? 'scale-125 border-[#38f2ff] bg-[#38f2ff]/30 shadow-[0_0_12px_rgba(56,242,255,0.9)]'
                : snap.glassRaised
                  ? 'border-[#38f2ff]/80 bg-transparent'
                  : 'border-[#e5b869]/80 bg-transparent'
            }`}
          />
          {snap.targetingBridge && (
            <span className="mt-3 rounded-sm bg-[#0d1018]/78 px-2.5 py-0.5 font-display text-[9px] tracking-[0.26em] text-[#38f2ff] backdrop-blur-sm">
              {snap.anchorActive ? 'CLICK TO ANCHOR / SHATTER' : 'CLICK TO ANCHOR'}
            </span>
          )}
        </div>
      )}

      {/* Subtle Pointer-Lock Prompt when unlocked mid-game */}
      {snap.mode === 'playing' && !snap.pointerLocked && (
        <button
          data-ui
          type="button"
          onClick={blurClick(onResumeLock)}
          className="fixed left-1/2 top-[72%] z-20 -translate-x-1/2 rounded-sm border border-[#e5b869]/60 bg-[#070812]/80 px-5 py-2 font-display text-xs tracking-[0.22em] text-[#e5b869] backdrop-blur-md transition hover:bg-[#e5b869]/20 cursor-pointer"
        >
          CLICK TO LOOK AROUND
        </button>
      )}

      {/* Canal Takedown UNMASKED Callout */}
      {showUnmasked && (
        <div className="pointer-events-none fixed left-1/2 top-[22%] z-20 -translate-x-1/2 text-center animate-fade-slide-up">
          <span className="font-display text-2xl font-black tracking-[0.3em] text-[#38f2ff] drop-shadow-[0_0_24px_rgba(56,242,255,0.85)]">
            UNMASKED
          </span>
        </div>
      )}

      {/* Glass Ward STUNNED Callout */}
      {showStunned && !showUnmasked && (
        <div className="pointer-events-none fixed left-1/2 top-[28%] z-20 -translate-x-1/2 text-center animate-fade-slide-up">
          <span className="rounded-sm bg-[#061826]/75 px-4 py-1 font-display text-sm font-bold tracking-[0.28em] text-[#38f2ff] backdrop-blur-sm">
            WARDED · STUNNED 3.5S
          </span>
        </div>
      )}

      {/* Fading Atmospheric Chamber Subtitle */}
      {snap.mode === 'playing' && (
        <div
          key={snap.subtitleKey}
          className="pointer-events-none fixed bottom-12 left-1/2 z-20 -translate-x-1/2 max-w-[80%] rounded-sm border border-[#e5b869]/35 bg-[#0d1018]/82 px-5 py-1.5 text-center backdrop-blur-md animate-subtitle-fade"
        >
          <p className="font-lore italic text-base tracking-wide text-[#e5b869]">
            {snap.levelSubtitle}
          </p>
        </div>
      )}

      {/* Subtle Bottom Edge Control Prompt */}
      {snap.mode === 'playing' && (
        <div className="pointer-events-none fixed bottom-3 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-sm border border-[#e5b869]/20 bg-[#0d1018]/72 px-4 py-1 font-display text-[10px] tracking-[0.18em] text-[#f5efe6]/90 backdrop-blur-sm">
          [RMB/Q] Truth Glass &nbsp;·&nbsp; [LMB/SPACE] Anchor/Shatter &nbsp;·&nbsp; [E] Ward Stun &nbsp;·&nbsp; [SHIFT] Sprint &nbsp;·&nbsp; [R] Retry
        </div>
      )}
    </>
  );
};
