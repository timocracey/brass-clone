import { useEffect, useRef } from 'react';
import type { Era } from '@brass-clone/engine';
import { getPlayerPalette } from '../uiUtils';

export interface GameLogEntry {
  id: number;
  era: Era;
  round: number;
  playerId?: string;
  message: string;
  kind: 'action' | 'system';
}

interface GameLogProps {
  entries: GameLogEntry[];
  validationError: string | null;
  onDismissError: () => void;
}

export function GameLog({
  entries,
  validationError,
  onDismissError,
}: GameLogProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [entries.length]);

  return (
    <aside className="flex h-full flex-col rounded-xl border border-stone-800 bg-stone-900/90 shadow-xl">
      <div className="flex items-center justify-between border-b border-stone-800 px-4 py-2.5">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-300">
          Ledger &amp; Validation
        </h2>
        <span className="rounded bg-stone-800 px-1.5 py-0.5 font-mono text-[10px] text-stone-400">
          {entries.length} events
        </span>
      </div>

      {/* Validation Error Banner */}
      {validationError && (
        <div
          role="alert"
          className="m-3 flex items-start justify-between gap-2 rounded-lg border border-rose-500/60 bg-rose-950/70 p-3 text-xs text-rose-100 shadow-lg"
        >
          <div className="flex flex-col gap-0.5">
            <span className="font-bold uppercase tracking-wider text-rose-300">
              Invalid Move
            </span>
            <p className="leading-relaxed text-rose-100">{validationError}</p>
          </div>
          <button
            type="button"
            onClick={onDismissError}
            className="rounded px-1.5 py-0.5 text-rose-300 hover:bg-rose-900/60 hover:text-white"
            aria-label="Dismiss validation error"
          >
            ✕
          </button>
        </div>
      )}

      {/* Scrolling History */}
      <div className="flex-1 space-y-1.5 overflow-y-auto px-3 py-3 text-xs max-h-[620px]">
        {entries.map((entry) => {
          const palette = entry.playerId
            ? getPlayerPalette(entry.playerId)
            : null;

          return (
            <div
              key={entry.id}
              className={`rounded-lg border px-2.5 py-2 ${
                entry.kind === 'system'
                  ? 'border-amber-500/30 bg-amber-950/25 text-amber-200'
                  : 'border-stone-800/90 bg-stone-950/80 text-stone-200'
              }`}
            >
              <div className="mb-0.5 flex items-center justify-between gap-2 text-[10px] text-stone-500">
                <span className="font-mono uppercase">
                  {entry.era} R{entry.round}
                </span>
                {palette && (
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: palette.stroke }}
                  />
                )}
              </div>
              <p className="leading-snug">{entry.message}</p>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
    </aside>
  );
}
