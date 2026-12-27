import React from 'react';
import { Home, Play, RotateCcw, X } from 'lucide-react';

interface CodexModalProps {
  open: boolean;
  isPaused: boolean;
  sensitivity: number;
  onSensitivityChange: (v: number) => void;
  onClose: () => void;
  onRestart?: () => void;
  onHome?: () => void;
}

const ENTRIES = [
  {
    name: 'Colombina',
    tag: 'PLAYER',
    accent: '#e5b869',
    desc: 'Fleet-footed Venetian courier carrying the handheld brass Truth Glass. Raising the glass (Right-Click / Q) reveals hidden reality; anchoring (Left-Click / Space) makes spectral bridges solid. Enjoys a 0.65s cracking grace window if a bridge collapses beneath her.',
  },
  {
    name: 'Il Volto',
    tag: 'HARMLESS GUEST',
    accent: '#f5efe6',
    desc: 'Tall porcelain nobles lost in the midnight waltz. They sway gracefully ON the 3/4 rhythm and display a calm cyan verification halo when viewed through the Truth Glass.',
  },
  {
    name: 'La Bauta',
    tag: 'ASSASSIN',
    accent: '#ff2e55',
    desc: 'Indistinguishable to the naked eye—except they sway HALF A BEAT OFF the waltz. Through the Truth Glass, their mask fractures crimson, a glowing red stiletto materializes, and their floor vision cone appears. Shatter a bridge beneath them for zero-grace lagoon takedowns.',
  },
  {
    name: 'Il Medico della Peste',
    tag: 'CHAMBER IV WARDEN',
    accent: '#ffb020',
    desc: 'Towering long-beaked inquisitor rotating a volumetric amber lantern cone. If his beam touches your active Reality Anchor prism, sparks fly and a 0.75s warning hum builds before shattering the anchor.',
  },
  {
    name: 'Ovi Odoriferi',
    tag: 'GOLDEN SEALS',
    accent: '#ffd27a',
    desc: 'Levitating gilded Venetian seals guarded across the palazzo. Raising the Truth Glass amplifies their guiding vertical aura shaft. Claim all seals to unlock the Exit Arch—or seize the Sovereign Seal in Chamber IV to trigger the 15s escape.',
  },
];

export const CodexModal: React.FC<CodexModalProps> = ({
  open,
  isPaused,
  sensitivity,
  onSensitivityChange,
  onClose,
  onRestart,
  onHome,
}) => {
  if (!open) return null;

  return (
    <div
      data-ui
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060812]/78 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-sm border border-[#e5b869]/50 bg-[#0b0b15]/95 p-6 shadow-[0_28px_90px_rgba(0,0,0,0.92)] animate-fade-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-[#e5b869]/25 pb-3">
          <div>
            <span className="font-display text-[10px] tracking-[0.34em] text-[#38f2ff]">
              {isPaused ? 'PAUSED • ARCHIVE OF PORCELAIN' : 'ARCHIVE OF PORCELAIN'}
            </span>
            <h2 className="mt-0.5 font-display text-xl font-bold tracking-[0.18em] text-[#e5b869]">
              VENETIAN MASK CODEX
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close Mask Codex"
            onClick={(e) => {
              e.currentTarget.blur();
              onClose();
            }}
            className="rounded p-1 text-[#f5efe6]/70 transition hover:bg-[#e5b869]/15 hover:text-[#e5b869] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-2.5 max-h-[52vh] overflow-y-auto pr-1">
          {ENTRIES.map((entry) => (
            <div
              key={entry.name}
              className="rounded-sm border border-[#f5efe6]/10 bg-[#131320]/80 px-4 py-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h3
                  className="font-display text-sm font-bold tracking-wider"
                  style={{ color: entry.accent }}
                >
                  {entry.name}
                </h3>
                <span
                  className="rounded-sm border px-1.5 py-0.5 font-display text-[9px] tracking-[0.2em]"
                  style={{ color: entry.accent, borderColor: `${entry.accent}55` }}
                >
                  {entry.tag}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#f5efe6]/80">{entry.desc}</p>
            </div>
          ))}
        </div>

        {/* Mouse Look Sensitivity & Pause Actions */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[#e5b869]/20 pt-4">
          <div className="flex items-center gap-3">
            <label className="font-display text-[10px] tracking-[0.2em] text-[#e5b869]/85">
              MOUSE SENSITIVITY
            </label>
            <input
              type="range"
              min={0.35}
              max={2.4}
              step={0.05}
              value={sensitivity}
              onChange={(e) => onSensitivityChange(parseFloat(e.target.value))}
              className="w-28 accent-[#e5b869] cursor-pointer"
            />
            <span className="w-8 text-xs tabular-nums text-[#f5efe6]/80">
              {sensitivity.toFixed(1)}×
            </span>
          </div>

          {isPaused && (
            <div className="flex items-center gap-2">
              {onRestart && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onRestart();
                  }}
                  className="flex items-center gap-1.5 rounded-sm border border-[#e5b869]/35 px-3 py-1.5 font-display text-[10px] tracking-[0.18em] text-[#e5b869] transition hover:bg-[#e5b869]/15 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>RESTART</span>
                </button>
              )}
              {onHome && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onHome();
                  }}
                  className="flex items-center gap-1.5 rounded-sm border border-[#f5efe6]/20 px-3 py-1.5 font-display text-[10px] tracking-[0.18em] text-[#f5efe6]/75 transition hover:border-[#e5b869]/50 hover:text-[#e5b869] cursor-pointer"
                >
                  <Home className="h-3.5 w-3.5" />
                  <span>TITLE</span>
                </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onClose();
                }}
                className="flex items-center gap-1.5 rounded-sm border border-[#e5b869] bg-[#e5b869] px-4 py-1.5 font-display text-[10px] font-bold tracking-[0.2em] text-[#070812] transition hover:bg-[#f2ca80] cursor-pointer"
              >
                <Play className="h-3 w-3 fill-current" />
                <span>RESUME</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
