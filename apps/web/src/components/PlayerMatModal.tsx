import { useEffect, useState } from 'react';
import {
  ALL_INDUSTRY_TYPES,
  INDUSTRY_TILES,
  type Era,
  type IndustryTileDef,
  type IndustryType,
  type PlayerMat,
  type PublicGameState,
} from '@brass-clone/engine';
import { INDUSTRY_META, getPlayerPalette } from '../uiUtils';

interface PlayerMatModalProps {
  publicState: PublicGameState;
  initialIndustry?: IndustryType | null;
  pendingDevelopIndustries?: IndustryType[];
  onClose: () => void;
}

const TILES_BY_INDUSTRY: Record<IndustryType, IndustryTileDef[]> =
  ALL_INDUSTRY_TYPES.reduce(
    (acc, ind) => {
      acc[ind] = INDUSTRY_TILES.filter((t) => t.industryType === ind).sort(
        (a, b) => a.level - b.level,
      );
      return acc;
    },
    {} as Record<IndustryType, IndustryTileDef[]>,
  );

function CrossedLightbulbIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="h-3.5 w-3.5 shrink-0"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M5.5 10.5C4.5 9.6 4 8.5 4 7.2a4 4 0 1 1 8 0c0 1.3-.5 2.4-1.5 3.3-.4.4-.5.9-.5 1.5H6c0-.6-.1-1.1-.5-1.5Z"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6.3 13.7h3.4"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <line
        x1="2.2"
        y1="2.2"
        x2="13.8"
        y2="13.8"
        stroke="#fb7185"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function TileLevelCard({
  def,
  remainingCount,
  isNextAvailable,
  era,
}: {
  def: IndustryTileDef;
  remainingCount: number;
  isNextAvailable: boolean;
  era: Era;
}) {
  const isDepleted = remainingCount === 0;
  const isLevel1Canal = def.level === 1 || def.eraRestriction === 'CANAL_ONLY';
  const isRailOnly = def.eraRestriction === 'RAIL_ONLY';
  const isSellable =
    def.industryType === 'COTTON_MILL' ||
    def.industryType === 'MANUFACTURER' ||
    def.industryType === 'POTTERY';

  return (
    <div
      className={`relative flex flex-col gap-1.5 rounded-lg border p-2.5 text-[11px] transition ${
        isDepleted
          ? 'border-stone-800/80 bg-stone-950/50 opacity-45 grayscale-[35%]'
          : isNextAvailable
            ? 'border-emerald-400/80 bg-stone-900 shadow-lg shadow-emerald-500/15 ring-1 ring-emerald-400/50'
            : 'border-stone-700/80 bg-stone-900/85'
      }`}
    >
      {/* Top Row: Level, Next Badge & Remaining Count */}
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5">
          <span
            className={`font-mono text-xs font-extrabold ${
              isNextAvailable
                ? 'text-emerald-300'
                : isDepleted
                  ? 'text-stone-500'
                  : 'text-stone-100'
            }`}
          >
            L{def.level}
          </span>
          {isNextAvailable && (
            <span className="rounded bg-emerald-500/25 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-emerald-200 ring-1 ring-emerald-400/50">
              Next
            </span>
          )}
          {isDepleted && (
            <span className="rounded bg-stone-800 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-stone-500">
              Gone
            </span>
          )}
        </div>

        <span
          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
            isDepleted
              ? 'bg-stone-900 text-stone-500'
              : isNextAvailable
                ? 'bg-emerald-950 text-emerald-200 ring-1 ring-emerald-500/40'
                : 'bg-stone-800 text-stone-200'
          }`}
          title={`${remainingCount} of ${def.quantity} remaining on mat`}
        >
          ×{remainingCount}
          <span className="text-stone-500">/{def.quantity}</span>
        </span>
      </div>

      {/* Build Cost Row */}
      <div className="flex flex-wrap items-center gap-1 font-mono text-[10px]">
        <span className="rounded border border-amber-500/35 bg-amber-950/50 px-1.5 py-0.5 font-bold text-amber-200">
          £{def.cost}
        </span>
        {def.coalRequired > 0 && (
          <span
            className="flex items-center gap-1 rounded border border-zinc-500/40 bg-zinc-900 px-1.5 py-0.5 text-zinc-200"
            title={`Requires ${def.coalRequired} Coal to build`}
          >
            <span className="inline-block h-2 w-2 rounded-[2px] bg-zinc-200" />
            {def.coalRequired}C
          </span>
        )}
        {def.ironRequired > 0 && (
          <span
            className="flex items-center gap-1 rounded border border-orange-500/40 bg-orange-950/60 px-1.5 py-0.5 text-orange-200"
            title={`Requires ${def.ironRequired} Iron to build`}
          >
            <span className="inline-block h-2 w-2 rounded-[2px] bg-orange-400" />
            {def.ironRequired}I
          </span>
        )}
      </div>

      {/* Output / Sell Requirement Row */}
      <div className="flex flex-wrap items-center gap-1 text-[10px]">
        {def.coalProduced > 0 && (
          <span className="rounded bg-zinc-800/90 px-1.5 py-0.5 font-medium text-zinc-200">
            Produces <strong>{def.coalProduced}</strong> Coal
          </span>
        )}
        {def.ironProduced > 0 && (
          <span className="rounded bg-orange-950/70 px-1.5 py-0.5 font-medium text-orange-200">
            Produces <strong>{def.ironProduced}</strong> Iron
          </span>
        )}
        {(def.beerProducedCanal > 0 || def.beerProducedRail > 0) && (
          <span className="rounded bg-amber-950/70 px-1.5 py-0.5 font-medium text-amber-200">
            Brew:{' '}
            <strong className={era === 'CANAL' ? 'text-cyan-200 underline' : ''}>
              {def.beerProducedCanal}B Canal
            </strong>{' '}
            /{' '}
            <strong className={era === 'RAIL' ? 'text-amber-100 underline' : ''}>
              {def.beerProducedRail}B Rail
            </strong>
          </span>
        )}
        {isSellable && (
          <span className="rounded bg-stone-800/80 px-1.5 py-0.5 text-stone-300">
            {def.beerToSell > 0 ? (
              <>
                Sell: <strong className="text-amber-300">{def.beerToSell} Beer</strong>
              </>
            ) : (
              <strong className="text-emerald-300">Free Sell (0 Beer)</strong>
            )}
          </span>
        )}
      </div>

      {/* Flip Rewards Row: VP, Income Spaces, Link VP Pips */}
      <div className="flex flex-wrap items-center justify-between gap-1 rounded bg-stone-950/80 px-2 py-1 font-mono text-[10px]">
        <span className="font-bold text-amber-300" title="Victory Points when flipped">
          ★ {def.vp} VP
        </span>
        <span
          className="font-semibold text-emerald-300"
          title="Income spaces gained when flipped"
        >
          +{def.incomeSpaces} Inc
        </span>
        <span
          className="flex items-center gap-0.5 font-semibold text-sky-300"
          title="Link VP pips contributed to adjacent routes when flipped"
        >
          <span>◆</span>
          {def.linkVp} Link
        </span>
      </div>

      {/* Special Rules & Era Badges */}
      {(isLevel1Canal || isRailOnly || def.cannotDevelop) && (
        <div className="flex flex-wrap items-center gap-1 pt-0.5 text-[9.5px] font-bold">
          {isLevel1Canal && (
            <span
              className="rounded border border-cyan-500/45 bg-cyan-950/60 px-1.5 py-0.5 text-cyan-200"
              title="Level 1 tiles are removed from the board at the end of the Canal Era"
            >
              Canal Only (L1)
            </span>
          )}
          {isRailOnly && (
            <span
              className="rounded border border-amber-500/50 bg-amber-950/70 px-1.5 py-0.5 text-amber-200"
              title="Can only be built during the Rail Era"
            >
              Rail Only
            </span>
          )}
          {def.cannotDevelop && (
            <span
              className="inline-flex items-center gap-1 rounded border border-rose-500/50 bg-rose-950/70 px-1.5 py-0.5 text-rose-200"
              title="Cannot be removed via the Develop action"
            >
              <CrossedLightbulbIcon />
              No Develop
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export function PlayerMatModal({
  publicState,
  initialIndustry = null,
  pendingDevelopIndustries = [],
  onClose,
}: PlayerMatModalProps) {
  const allPlayers: { id: string; name: string; mat: PlayerMat }[] = [
    {
      id: publicState.viewer.id,
      name: publicState.viewer.name,
      mat: publicState.viewer.mat,
    },
    ...publicState.opponents.map((o) => ({
      id: o.id,
      name: o.name,
      mat: o.mat,
    })),
  ];

  const [selectedPlayerId, setSelectedPlayerId] = useState<string>(
    publicState.viewer.id,
  );
  const [focusedIndustry, setFocusedIndustry] = useState<IndustryType | null>(
    initialIndustry,
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const activePlayer =
    allPlayers.find((p) => p.id === selectedPlayerId) ?? allPlayers[0];
  const palette = getPlayerPalette(activePlayer.id);
  const visibleIndustries = focusedIndustry
    ? [focusedIndustry]
    : ALL_INDUSTRY_TYPES;

  const totalRemainingTiles = ALL_INDUSTRY_TYPES.reduce(
    (sum, ind) => sum + activePlayer.mat[ind].length,
    0,
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Full Player Mat Inspector"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-[1520px] flex-col overflow-hidden rounded-2xl border border-amber-500/45 bg-stone-950 shadow-2xl shadow-black/90">
        {/* Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 bg-stone-900/95 px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span
                className="h-3 w-3 rounded-full"
                style={{ backgroundColor: palette.stroke }}
              />
              <h2 className="text-base font-bold tracking-wide text-amber-300">
                {activePlayer.name}&apos;s Industry Mat
              </h2>
            </div>
            <span className="rounded-md border border-stone-700 bg-stone-950 px-2 py-0.5 font-mono text-xs text-stone-300">
              {totalRemainingTiles} tiles unbuilt
            </span>
            <span
              className={`rounded-md border px-2 py-0.5 text-[11px] font-bold uppercase ${
                publicState.era === 'CANAL'
                  ? 'border-cyan-600/60 bg-cyan-950/60 text-cyan-300'
                  : 'border-amber-600/60 bg-amber-950/60 text-amber-300'
              }`}
            >
              {publicState.era} Era
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Player Switcher Tabs */}
            <div className="flex items-center rounded-lg border border-stone-700 bg-stone-950 p-0.5 text-xs">
              {allPlayers.map((p) => {
                const pPal = getPlayerPalette(p.id);
                const isSelected = p.id === activePlayer.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedPlayerId(p.id)}
                    className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 font-semibold transition ${
                      isSelected
                        ? `${pPal.badgeBg} ${pPal.badgeText} ring-1 ring-stone-600`
                        : 'text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: pPal.stroke }}
                    />
                    <span>{p.name}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-stone-700 bg-stone-800 px-3 py-1.5 text-xs font-semibold text-stone-200 transition hover:border-amber-500/60 hover:bg-stone-700"
            >
              Close (Esc)
            </button>
          </div>
        </div>

        {/* Filter Bar & Legend */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800/90 bg-stone-900/60 px-5 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFocusedIndustry(null)}
              className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition ${
                focusedIndustry === null
                  ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                  : 'border-stone-700 bg-stone-900 text-stone-400 hover:text-stone-200'
              }`}
            >
              All 6 Industries
            </button>
            {ALL_INDUSTRY_TYPES.map((ind) => {
              const meta = INDUSTRY_META[ind];
              const active = focusedIndustry === ind;
              const left = activePlayer.mat[ind].length;
              return (
                <button
                  key={ind}
                  type="button"
                  onClick={() =>
                    setFocusedIndustry((prev) => (prev === ind ? null : ind))
                  }
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition ${
                    active
                      ? `${meta.badgeClass} ring-1 ring-amber-400/70`
                      : 'border-stone-800 bg-stone-900/80 text-stone-400 hover:border-stone-600 hover:text-stone-200'
                  }`}
                >
                  {meta.label}{' '}
                  <span className="font-mono text-[10px] opacity-75">
                    ({left})
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-stone-400">
            <span className="flex items-center gap-1 text-emerald-300">
              <span className="inline-block h-2 w-2 rounded-full bg-emerald-400" />
              Next Build / Develop
            </span>
            <span className="flex items-center gap-1 text-cyan-300">
              Canal Only = cleared post-Canal
            </span>
            <span className="inline-flex items-center gap-1 text-rose-300">
              <CrossedLightbulbIcon />
              Cannot Develop
            </span>
          </div>
        </div>

        {/* Scrollable Industry Columns Grid */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          <div
            className={`grid gap-3 ${
              focusedIndustry
                ? 'mx-auto max-w-2xl grid-cols-1'
                : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6'
            }`}
          >
            {visibleIndustries.map((ind) => {
              const meta = INDUSTRY_META[ind];
              const remainingStack = activePlayer.mat[ind];
              const nextLevel = remainingStack[0]?.level ?? null;
              const allLevels = TILES_BY_INDUSTRY[ind];
              const developQueued =
                activePlayer.id === publicState.viewer.id
                  ? pendingDevelopIndustries.filter((d) => d === ind).length
                  : 0;

              const countByLevel = new Map<number, number>();
              for (const tile of remainingStack) {
                countByLevel.set(
                  tile.level,
                  (countByLevel.get(tile.level) ?? 0) + 1,
                );
              }

              return (
                <div
                  key={ind}
                  className="flex flex-col gap-2 rounded-xl border border-stone-800 bg-stone-900/50 p-3"
                >
                  {/* Column Header */}
                  <div
                    className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 ${meta.badgeClass}`}
                  >
                    <div className="flex flex-col">
                      <span className="text-xs font-extrabold tracking-wide uppercase">
                        {meta.label}
                      </span>
                      <span className="text-[10px] opacity-80">
                        {nextLevel !== null
                          ? `Next: Level ${nextLevel}`
                          : 'Track Exhausted'}
                      </span>
                    </div>
                    <div className="flex flex-col items-end gap-0.5">
                      <span className="rounded bg-black/35 px-1.5 py-0.5 font-mono text-[10px] font-bold">
                        {remainingStack.length} left
                      </span>
                      {developQueued > 0 && (
                        <span className="rounded bg-indigo-500/30 px-1 text-[9px] font-bold text-indigo-200">
                          Dev ×{developQueued}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Level Cards (L1 -> Max) */}
                  <div
                    className={
                      focusedIndustry
                        ? 'grid grid-cols-1 gap-2 sm:grid-cols-2'
                        : 'flex flex-col gap-2'
                    }
                  >
                    {allLevels.map((def) => {
                      const remainingCount = countByLevel.get(def.level) ?? 0;
                      const isNextAvailable =
                        nextLevel !== null && def.level === nextLevel;

                      return (
                        <TileLevelCard
                          key={def.id}
                          def={def}
                          remainingCount={remainingCount}
                          isNextAvailable={isNextAvailable}
                          era={publicState.era}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
