import { useEffect, useRef, useState } from 'react';
import { CodexModal } from './components/CodexModal';
import { HUD } from './components/HUD';
import { LevelOverlay } from './components/LevelOverlay';
import { TitleScreen } from './components/TitleScreen';
import { MascheraEngine } from './engine/MascheraEngine';
import { GameSnapshot3D } from './types/game3d';

export default function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MascheraEngine | null>(null);
  const [snap, setSnap] = useState<GameSnapshot3D | null>(null);
  const [titleCodexOpen, setTitleCodexOpen] = useState(false);
  const [loading, setLoading] = useState<{ active: boolean; label: string; ratio: number }>({
    active: true,
    label: 'Preparing Venetian Palazzo…',
    ratio: 0.05,
  });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const engine = new MascheraEngine(
      el,
      (next) => setSnap(next),
      (label, ratio) => {
        setLoading((prev) => {
          if (!prev.active) return prev;
          if (ratio >= 1) return { active: false, label, ratio: 1 };
          return { active: true, label, ratio: Math.max(prev.ratio, ratio) };
        });
      }
    );
    engineRef.current = engine;
    setSnap(engine.getSnapshot());
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const engine = engineRef.current;
  const isPaused = snap?.mode === 'paused';

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#1b2436]">
      {/* Full-Viewport 100vw x 100vh Three.js WebGL Container */}
      <div ref={containerRef} className="fixed inset-0 h-full w-full" />

      {/* Sleek Loading Overlay while real HDRI, PBR maps & Rigged GLBs stream in */}
      {loading.active && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0d121d] px-6 text-center">
          <span className="font-display text-[11px] tracking-[0.42em] text-[#38f2ff]/85">
            CARNEVALE DI VENEZIA
          </span>
          <h1 className="mt-2 font-display text-5xl font-black tracking-[0.26em] text-[#f5efe6]">
            MASCHERA
          </h1>
          <div className="mt-7 h-1 w-64 overflow-hidden rounded-full bg-[#e5b869]/20">
            <div
              className="h-full bg-[#e5b869] transition-all duration-200"
              style={{ width: `${Math.round(loading.ratio * 100)}%` }}
            />
          </div>
          <p className="mt-3 font-lore italic text-sm tracking-wide text-[#e5b869]/85">
            {loading.label}
          </p>
        </div>
      )}

      {!loading.active && snap && engine && snap.mode === 'title' && (
        <TitleScreen
          onStart={(idx) => engine.startLevel(idx)}
          onOpenCodex={() => {
            engine.sound.unlock();
            setTitleCodexOpen(true);
          }}
          onToggleMute={() => engine.toggleMute()}
          muted={snap.muted}
          completedRanks={snap.completedRanks}
        />
      )}

      {!loading.active && snap && engine && (
        <HUD
          snap={snap}
          onRestart={() => engine.restartLevel()}
          onToggleMute={() => engine.toggleMute()}
          onHome={() => engine.returnToTitle()}
          onResumeLock={() => engine.requestLock()}
          onPause={() => engine.pauseGame()}
        />
      )}

      {!loading.active && snap && engine && (
        <LevelOverlay
          snap={snap}
          onRetry={() => engine.restartLevel()}
          onFullRestart={() => engine.restartFullChamber()}
          onNext={() => engine.nextLevel()}
          onHome={() => engine.returnToTitle()}
        />
      )}

      {!loading.active && snap && engine && (
        <CodexModal
          open={titleCodexOpen || isPaused}
          isPaused={!!isPaused}
          sensitivity={snap.sensitivity}
          onSensitivityChange={(v) => engine.setSensitivity(v)}
          onClose={() => {
            if (isPaused) engine.resumeGame();
            else setTitleCodexOpen(false);
          }}
          onRestart={isPaused ? () => engine.restartLevel() : undefined}
          onHome={isPaused ? () => engine.returnToTitle() : undefined}
        />
      )}
    </div>
  );
}
