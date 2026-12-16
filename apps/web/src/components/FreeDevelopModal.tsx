import {
  ALL_INDUSTRY_TYPES,
  type IndustryType,
  type PublicGameState,
} from '@brass-clone/engine';
import { INDUSTRY_META } from '../uiUtils';

interface FreeDevelopModalProps {
  publicState: PublicGameState;
  onChoose: (industryType: IndustryType | null) => void;
}

export function FreeDevelopModal({
  publicState,
  onChoose,
}: FreeDevelopModalProps) {
  const pending = publicState.pendingFreeDevelop;
  if (!pending) return null;

  const viewer = publicState.viewer;
  const anyDevelopable = ALL_INDUSTRY_TYPES.some((ind) => {
    const lowest = viewer.mat[ind][0];
    return lowest !== undefined && !lowest.cannotDevelop;
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Gloucester Free Develop Bonus"
    >
      <div className="flex w-full max-w-3xl flex-col gap-4 rounded-2xl border border-emerald-500/60 bg-stone-900 p-6 shadow-2xl shadow-black/85">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-800 pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-amber-500/60 bg-amber-950/70 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                Gloucester Merchant Beer Bonus
              </span>
              <span className="rounded-md border border-emerald-500/50 bg-emerald-950/70 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-emerald-300">
                £0 • 0 Iron • 0 Actions
              </span>
              {pending.remaining > 1 && (
                <span className="rounded-md border border-cyan-500/50 bg-cyan-950/70 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-200">
                  {pending.remaining} Remaining
                </span>
              )}
            </div>
            <h2 className="mt-2 text-lg font-bold text-stone-100">
              Choose 1 Tile to Develop for Free
            </h2>
            <p className="mt-0.5 text-xs text-stone-400">
              Consuming Gloucester&apos;s Merchant Beer lets you remove 1
              lowest-level developable tile from your player mat without
              spending Iron or an action.
            </p>
          </div>
        </div>

        {/* 6 Industry Options Grid */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {ALL_INDUSTRY_TYPES.map((ind) => {
            const stack = viewer.mat[ind];
            const nextTile = stack[0];
            const afterTile = stack[1];
            const meta = INDUSTRY_META[ind];
            const eligible = Boolean(nextTile && !nextTile.cannotDevelop);

            return (
              <button
                key={ind}
                type="button"
                disabled={!eligible}
                onClick={() => {
                  if (eligible) onChoose(ind);
                }}
                className={`flex flex-col justify-between gap-2 rounded-xl border p-3 text-left transition ${
                  eligible
                    ? `${meta.badgeClass} cursor-pointer hover:border-emerald-400 hover:ring-2 hover:ring-emerald-400/50`
                    : 'cursor-not-allowed border-stone-800 bg-stone-950/60 text-stone-500 opacity-55'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wide">
                    {meta.label}
                  </span>
                  <span className="rounded bg-black/35 px-1.5 py-0.5 font-mono text-[10px]">
                    {stack.length} left
                  </span>
                </div>

                {nextTile ? (
                  <div className="flex flex-col gap-1 text-[11px]">
                    <div className="flex items-center justify-between font-mono">
                      <span>
                        Remove: <strong>L{nextTile.level}</strong> (£
                        {nextTile.cost})
                      </span>
                      <span className="text-amber-300">
                        ★{nextTile.vp} VP / +{nextTile.incomeSpaces} Inc
                      </span>
                    </div>

                    {nextTile.cannotDevelop ? (
                      <span className="mt-1 inline-block rounded border border-rose-500/50 bg-rose-950/70 px-2 py-1 text-[10px] font-bold text-rose-200">
                        Cannot Develop (Pottery L{nextTile.level})
                      </span>
                    ) : (
                      <>
                        <div className="text-[10px] text-stone-300 opacity-85">
                          {afterTile ? (
                            <>
                              Unlocks:{' '}
                              <strong>L{afterTile.level}</strong> (£
                              {afterTile.cost}, ★{afterTile.vp} VP)
                            </>
                          ) : (
                            'Clears final tile in stack'
                          )}
                        </div>
                        <span className="mt-1 inline-flex w-fit items-center rounded-md border border-emerald-400/60 bg-emerald-600/25 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-200">
                          Develop Free →
                        </span>
                      </>
                    )}
                  </div>
                ) : (
                  <span className="text-xs italic text-stone-500">
                    No tiles remaining
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Footer: Skip option */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-800 pt-3">
          <span className="text-[11px] text-stone-400">
            {anyDevelopable
              ? 'You may also skip if you prefer to keep all current tiles on your mat.'
              : 'No developable tiles remain on your mat.'}
          </span>
          <button
            type="button"
            onClick={() => onChoose(null)}
            className="rounded-lg border border-stone-700 bg-stone-800 px-4 py-2 text-xs font-semibold text-stone-200 transition hover:border-stone-500 hover:bg-stone-700"
          >
            {anyDevelopable ? 'Skip Free Develop' : 'Continue'}
          </button>
        </div>
      </div>
    </div>
  );
}
