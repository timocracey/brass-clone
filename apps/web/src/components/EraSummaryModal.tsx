import type { EraScoreSummary, PublicGameState } from '@brass-clone/engine';
import { getPlayerPalette } from '../uiUtils';

interface EraSummaryModalProps {
  publicState: PublicGameState;
  mode: 'CANAL_SUMMARY' | 'FINAL_SCOREBOARD';
  isMultiplayer: boolean;
  onClose: () => void;
  onNewGameOrLobby: () => void;
}

export function EraSummaryModal({
  publicState,
  mode,
  isMultiplayer,
  onClose,
  onNewGameOrLobby,
}: EraSummaryModalProps) {
  const canalSummary: EraScoreSummary | undefined =
    publicState.eraSummaries.find((s) => s.era === 'CANAL');
  const railSummary: EraScoreSummary | undefined =
    publicState.eraSummaries.find((s) => s.era === 'RAIL');

  const isFinal = mode === 'FINAL_SCOREBOARD';
  const activeSummary = isFinal ? (railSummary ?? canalSummary) : canalSummary;
  if (!activeSummary) return null;

  const allPlayers = [publicState.viewer, ...publicState.opponents];
  const winnerNames = publicState.winners
    .map((id) => allPlayers.find((p) => p.id === id)?.name ?? id)
    .join(' & ');

  // Sort rows by VP descending, then income level descending, then money descending
  const sortedRows = [...activeSummary.players].sort((a, b) => {
    if (b.vpAfter !== a.vpAfter) return b.vpAfter - a.vpAfter;
    if (b.incomeLevel !== a.incomeLevel) return b.incomeLevel - a.incomeLevel;
    return b.money - a.money;
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={isFinal ? 'Final Scoreboard' : 'Canal Era Scoring Summary'}
    >
      <div className="flex w-full max-w-3xl flex-col gap-4 rounded-2xl border border-amber-500/50 bg-stone-900 p-6 shadow-2xl shadow-black/80">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-800 pb-4">
          <div>
            <span
              className={`inline-block rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                isFinal
                  ? 'border-amber-500/60 bg-amber-950/70 text-amber-300'
                  : 'border-cyan-500/60 bg-cyan-950/70 text-cyan-300'
              }`}
            >
              {isFinal ? 'Rail Era Complete • Final Results' : 'Canal Era Complete'}
            </span>
            <h2 className="mt-1.5 text-xl font-bold text-stone-100">
              {isFinal
                ? `${winnerNames} Win${publicState.winners.length > 1 ? '' : 's'}!`
                : 'Canal Era VP Breakdown'}
            </h2>
            <p className="mt-0.5 text-xs text-stone-400">
              {isFinal
                ? 'Final standings ranked by Victory Points, then Income Level, then remaining Money.'
                : 'Canal links and flipped industry tiles scored before entering the Rail Era.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-stone-700 bg-stone-800 px-2.5 py-1 text-xs font-semibold text-stone-300 hover:bg-stone-700 hover:text-white"
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        {/* Canal-to-Rail Cleanup Notice */}
        {!isFinal && canalSummary && (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-cyan-500/30 bg-cyan-950/25 px-4 py-2.5 text-xs text-cyan-200">
            <span className="font-semibold text-cyan-300">
              Canal-to-Rail Cleanup:
            </span>
            <span>
              Removed{' '}
              <strong>{canalSummary.removedLinksCount}</strong> Canal link
              {canalSummary.removedLinksCount === 1 ? '' : 's'} &amp;{' '}
              <strong>{canalSummary.removedLevel1TilesCount}</strong> Level 1
              industry tile
              {canalSummary.removedLevel1TilesCount === 1 ? '' : 's'}. Merchant
              beer restocked &amp; Rail Era hands dealt (2 actions/turn).
            </span>
          </div>
        )}

        {/* Scoreboard Table */}
        <div className="overflow-x-auto rounded-xl border border-stone-800 bg-stone-950/80">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-stone-800 bg-stone-900/90 text-[11px] uppercase tracking-wider text-stone-400">
              <tr>
                <th className="px-3.5 py-2.5">Player</th>
                {isFinal && canalSummary && (
                  <th className="px-3 py-2.5 text-right text-cyan-300">
                    Canal VP
                  </th>
                )}
                <th className="px-3 py-2.5 text-right">
                  {isFinal ? 'Rail Links' : 'Canal Links'}
                </th>
                <th className="px-3 py-2.5 text-right">
                  {isFinal ? 'Rail Tiles' : 'Flipped Tiles'}
                </th>
                <th className="px-3 py-2.5 text-right text-emerald-300">
                  {isFinal ? 'Rail Era VP' : 'Era VP'}
                </th>
                <th className="px-3 py-2.5 text-right text-amber-300">
                  Total VP
                </th>
                <th className="px-3 py-2.5 text-right">Income</th>
                <th className="px-3.5 py-2.5 text-right">Money</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/80">
              {sortedRows.map((row, idx) => {
                const palette = getPlayerPalette(row.playerId);
                const isWinner =
                  isFinal && publicState.winners.includes(row.playerId);
                const canalRow = canalSummary?.players.find(
                  (p) => p.playerId === row.playerId,
                );

                return (
                  <tr
                    key={row.playerId}
                    className={
                      isWinner
                        ? 'bg-amber-950/30 text-stone-100'
                        : 'text-stone-200'
                    }
                  >
                    <td className="px-3.5 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] text-stone-500">
                          #{idx + 1}
                        </span>
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: palette.stroke }}
                        />
                        <span className={`font-bold ${palette.badgeText}`}>
                          {row.playerName}
                        </span>
                        {isWinner && (
                          <span className="rounded bg-amber-500/25 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                            Winner
                          </span>
                        )}
                      </div>
                    </td>
                    {isFinal && canalSummary && (
                      <td className="px-3 py-3 text-right font-mono text-cyan-200">
                        +{canalRow?.totalEraVp ?? 0}
                        <span className="ml-1 text-[10px] text-stone-500">
                          ({canalRow?.linkVp ?? 0}L/{canalRow?.industryVp ?? 0}T)
                        </span>
                      </td>
                    )}
                    <td className="px-3 py-3 text-right font-mono">
                      +{row.linkVp}
                      <span className="ml-1 text-[10px] text-stone-500">
                        ({row.linksScoredCount})
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-mono">
                      +{row.industryVp}
                      <span className="ml-1 text-[10px] text-stone-500">
                        ({row.flippedTilesCount})
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-semibold text-emerald-300">
                      +{row.totalEraVp}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-sm font-bold text-amber-300">
                      {row.vpAfter}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-stone-300">
                      {row.incomeLevel >= 0
                        ? `+${row.incomeLevel}`
                        : row.incomeLevel}
                    </td>
                    <td className="px-3.5 py-3 text-right font-mono text-stone-300">
                      £{row.money}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
          {isFinal ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-stone-700 bg-stone-800 px-4 py-2 text-xs font-semibold text-stone-200 transition hover:bg-stone-700"
              >
                Inspect Final Board
              </button>
              <button
                type="button"
                onClick={onNewGameOrLobby}
                className="rounded-lg border border-amber-400 bg-amber-500/25 px-4 py-2 text-xs font-bold text-amber-100 transition hover:bg-amber-500/40"
              >
                {isMultiplayer ? 'Return to Lobby' : 'Play Again'}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-emerald-400/70 bg-emerald-500/25 px-5 py-2 text-xs font-bold text-emerald-100 transition hover:bg-emerald-500/40"
            >
              Continue to Rail Era →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
