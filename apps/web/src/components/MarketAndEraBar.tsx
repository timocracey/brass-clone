import { useState } from 'react';
import {
  getIncomeLevelFromSpaces,
  type MarketTrack,
  type PublicGameState,
} from '@brass-clone/engine';
import { getPlayerPalette } from '../uiUtils';
import type { PublicRoomSummary } from '../multiplayerClient';

export type GameMode = 'HOTSEAT' | 'SOLO_BOT' | 'MULTIPLAYER';

interface MarketAndEraBarProps {
  publicState: PublicGameState | null;
  gameMode: GameMode;
  playerCount: 2 | 3 | 4;
  isBotThinking: boolean;
  thinkingBotName?: string | null;
  mpRoom?: PublicRoomSummary | null;
  mpConnected?: boolean;
  onChangeGameMode: (mode: GameMode) => void;
  onChangePlayerCount: (count: 2 | 3 | 4) => void;
  onNewGame: () => void;
  onLeaveRoom?: () => void;
  onOpenScoreboard?: () => void;
}

function getBuyPrice(track: MarketTrack): number {
  const idx = track.cubesPerSlot.findIndex((c) => c > 0);
  return idx === -1 ? track.overflowPrice : track.slotPrices[idx];
}

function getSellPrice(track: MarketTrack): number | null {
  for (let i = track.cubesPerSlot.length - 1; i >= 0; i--) {
    if (track.cubesPerSlot[i] < track.maxPerSlot) {
      return track.slotPrices[i];
    }
  }
  return null;
}

interface MarketWidgetProps {
  title: string;
  accent: 'coal' | 'iron';
  track: MarketTrack;
}

function MarketWidget({ title, accent, track }: MarketWidgetProps) {
  const [hoveredSlot, setHoveredSlot] = useState<number | null>(null);
  const buyPrice = getBuyPrice(track);
  const sellPrice = getSellPrice(track);

  const cubeFill =
    accent === 'coal'
      ? 'bg-zinc-200 border-zinc-400 shadow-sm'
      : 'bg-orange-400 border-orange-200 shadow-sm';
  const emptyFill = 'bg-stone-900/80 border-stone-700/70';

  return (
    <div className="flex flex-col gap-1 rounded-lg border border-stone-800 bg-stone-900/90 px-3 py-2">
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="font-semibold uppercase tracking-wider text-stone-300">
          {title} Market
        </span>
        <div className="flex items-center gap-2 text-[11px]">
          <span className="rounded bg-stone-800 px-1.5 py-0.5 font-mono text-amber-300">
            Buy £{buyPrice}
          </span>
          <span className="rounded bg-stone-800 px-1.5 py-0.5 font-mono text-emerald-300">
            {sellPrice !== null ? `Sell £${sellPrice}` : 'Full'}
          </span>
        </div>
      </div>

      <div className="flex items-end gap-1.5">
        {track.slotPrices.map((price, idx) => {
          const cubes = track.cubesPerSlot[idx];
          const isBuyTarget =
            price === buyPrice &&
            track.cubesPerSlot.findIndex((c) => c > 0) === idx;
          const isHovered = hoveredSlot === idx;

          return (
            <button
              key={price}
              type="button"
              onPointerEnter={() => setHoveredSlot(idx)}
              onPointerLeave={() => setHoveredSlot(null)}
              title={`${title} £${price} slot: ${cubes}/${track.maxPerSlot} cubes`}
              className={`flex flex-col items-center gap-1 rounded px-1 py-0.5 transition ${
                isBuyTarget
                  ? 'ring-1 ring-amber-400/70 bg-stone-800/80'
                  : isHovered
                    ? 'bg-stone-800/60'
                    : ''
              }`}
            >
              <div className="flex flex-col gap-0.5">
                {Array.from({ length: track.maxPerSlot }).map((_, slotPos) => {
                  const filled = slotPos < cubes;
                  return (
                    <span
                      key={slotPos}
                      className={`h-2.5 w-3.5 rounded-[2px] border ${
                        filled ? cubeFill : emptyFill
                      }`}
                    />
                  );
                })}
              </div>
              <span className="font-mono text-[10px] text-stone-400">
                £{price}
              </span>
            </button>
          );
        })}
        <div className="flex flex-col items-center gap-1 pl-1 text-[10px] text-stone-500">
          <span className="rounded border border-dashed border-stone-700 px-1 py-1 font-mono">
            ∞
          </span>
          <span className="font-mono">£{track.overflowPrice}</span>
        </div>
      </div>
    </div>
  );
}

export function MarketAndEraBar({
  publicState,
  gameMode,
  playerCount,
  isBotThinking,
  thinkingBotName,
  mpRoom,
  mpConnected,
  onChangeGameMode,
  onChangePlayerCount,
  onNewGame,
  onLeaveRoom,
  onOpenScoreboard,
}: MarketAndEraBarProps) {
  const allPlayers = publicState
    ? [publicState.viewer, ...publicState.opponents]
    : [];
  const playerMap = new Map(allPlayers.map((p) => [p.id, p]));
  const activePlayerId = publicState
    ? publicState.turnOrder[publicState.currentTurnIndex]
    : null;
  const seatMap = new Map((mpRoom?.seats ?? []).map((s) => [s.playerId, s]));

  return (
    <header className="border-b border-stone-800 bg-stone-950/95 px-4 py-2.5 shadow-md">
      <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-3">
        {/* Era, Round & Deck Info */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold tracking-wide text-amber-400 uppercase">
              Iron &amp; Canal
            </span>
            {publicState ? (
              <span
                className={`rounded-md border px-2.5 py-1 text-xs font-bold tracking-wider uppercase ${
                  publicState.era === 'CANAL'
                    ? 'border-cyan-600/70 bg-cyan-950/70 text-cyan-300'
                    : 'border-amber-600/70 bg-amber-950/70 text-amber-300'
                }`}
              >
                {publicState.era} Era
              </span>
            ) : (
              <span className="rounded-md border border-emerald-600/70 bg-emerald-950/70 px-2.5 py-1 text-xs font-bold tracking-wider text-emerald-300 uppercase">
                Multiplayer
              </span>
            )}
          </div>

          {publicState && (
            <div className="flex items-center gap-2 rounded-lg border border-stone-800 bg-stone-900 px-3 py-1.5 text-xs">
              <span className="font-semibold text-stone-200">
                Round {publicState.round}/{publicState.maxRounds}
              </span>
              <span className="text-stone-600">•</span>
              <span className="text-stone-400">
                Deck:{' '}
                <strong className="text-stone-200">
                  {publicState.drawDeckCount}
                </strong>
              </span>
              <span className="text-stone-600">•</span>
              <span className="text-stone-400">
                Actions Left:{' '}
                <strong className="text-emerald-300">
                  {publicState.phase === 'GAME_OVER'
                    ? 0
                    : publicState.actionsRemainingThisTurn}
                </strong>
              </span>
            </div>
          )}

          {gameMode === 'MULTIPLAYER' && mpRoom && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-950/35 px-2.5 py-1.5 text-xs">
              <span
                className={`h-2 w-2 rounded-full ${
                  mpConnected ? 'bg-emerald-400' : 'animate-pulse bg-rose-400'
                }`}
              />
              <span className="text-stone-400">Room</span>
              <span className="font-mono font-bold tracking-wider text-amber-300">
                {mpRoom.roomCode}
              </span>
            </div>
          )}
        </div>

        {/* Turn Order Track */}
        {publicState && (
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
              Turn Order
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {publicState.turnOrder.map((pid, idx) => {
                const p = playerMap.get(pid);
                if (!p) return null;
                const palette = getPlayerPalette(pid);
                const isCurrent =
                  publicState.phase === 'ACTIVE' && pid === activePlayerId;
                const income = getIncomeLevelFromSpaces(p.incomeSpaces);
                const seat = seatMap.get(pid);

                return (
                  <div
                    key={pid}
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition ${
                      isCurrent
                        ? `${palette.border} bg-stone-900 shadow-lg ${palette.glow} ring-1 ring-stone-500/40`
                        : 'border-stone-800 bg-stone-900/60 opacity-85'
                    }`}
                  >
                    <span className="font-mono text-[11px] text-stone-500">
                      #{idx + 1}
                    </span>
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: palette.stroke }}
                    />
                    <span className={`font-semibold ${palette.badgeText}`}>
                      {p.name}
                    </span>
                    {seat && !seat.isBot && !seat.connected && (
                      <span
                        className="rounded bg-rose-500/20 px-1 py-0.5 text-[9px] font-semibold uppercase text-rose-300"
                        title="Player disconnected"
                      >
                        Offline
                      </span>
                    )}
                    <span className="font-mono text-[11px] text-stone-300">
                      £{p.money}
                    </span>
                    <span className="font-mono text-[11px] text-stone-400">
                      ({income >= 0 ? `+${income}` : income})
                    </span>
                    <span className="rounded bg-stone-800 px-1.5 py-0.5 font-mono text-[10px] text-stone-300">
                      Spent £{p.moneySpentThisRound}
                    </span>
                    <span className="rounded bg-stone-800/90 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                      {p.vp} VP
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Coal & Iron Markets + Mode Toggle + New Game / Leave Room */}
        <div className="flex flex-wrap items-center gap-2.5">
          {publicState && (
            <>
              <MarketWidget
                title="Coal"
                accent="coal"
                track={publicState.coalMarket}
              />
              <MarketWidget
                title="Iron"
                accent="iron"
                track={publicState.ironMarket}
              />
            </>
          )}

          <div
            className="flex items-center rounded-lg border border-stone-700 bg-stone-900 p-0.5 text-xs"
            role="group"
            aria-label="Game Mode"
          >
            <button
              type="button"
              onClick={() => onChangeGameMode('HOTSEAT')}
              className={`rounded-md px-2.5 py-1.5 font-semibold transition ${
                gameMode === 'HOTSEAT'
                  ? 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-500/50'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Hotseat
            </button>
            <button
              type="button"
              onClick={() => onChangeGameMode('SOLO_BOT')}
              className={`rounded-md px-2.5 py-1.5 font-semibold transition ${
                gameMode === 'SOLO_BOT'
                  ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-500/50'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Solo vs. Bots
            </button>
            <button
              type="button"
              onClick={() => onChangeGameMode('MULTIPLAYER')}
              className={`rounded-md px-2.5 py-1.5 font-semibold transition ${
                gameMode === 'MULTIPLAYER'
                  ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-500/50'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Online MP
            </button>
          </div>

          {gameMode !== 'MULTIPLAYER' && (
            <div
              className="flex items-center rounded-lg border border-stone-700 bg-stone-900 p-0.5 text-xs"
              role="group"
              aria-label="Player Count"
            >
              {([2, 3, 4] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => onChangePlayerCount(cnt)}
                  title={
                    gameMode === 'SOLO_BOT'
                      ? `You + ${cnt - 1} AI Bot${cnt - 1 > 1 ? 's' : ''}`
                      : `${cnt}-Player Local Hotseat`
                  }
                  className={`rounded-md px-2 py-1.5 font-mono font-semibold transition ${
                    playerCount === cnt
                      ? 'bg-stone-700 text-amber-200 ring-1 ring-amber-500/40'
                      : 'text-stone-400 hover:text-stone-200'
                  }`}
                >
                  {cnt}P
                </button>
              ))}
            </div>
          )}

          {isBotThinking && (
            <span className="animate-pulse rounded-md border border-cyan-500/50 bg-cyan-950/60 px-2.5 py-1.5 text-xs font-semibold text-cyan-200">
              {thinkingBotName ? `${thinkingBotName} thinking…` : 'Bot thinking…'}
            </span>
          )}

          {publicState &&
            publicState.eraSummaries.length > 0 &&
            onOpenScoreboard && (
              <button
                type="button"
                onClick={onOpenScoreboard}
                className="rounded-lg border border-amber-500/50 bg-amber-950/40 px-3 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-900/50"
              >
                {publicState.phase === 'GAME_OVER'
                  ? 'Final Scoreboard'
                  : 'Canal Summary'}
              </button>
            )}

          {gameMode === 'MULTIPLAYER' ? (
            mpRoom && onLeaveRoom ? (
              <button
                type="button"
                onClick={onLeaveRoom}
                className="rounded-lg border border-rose-500/50 bg-rose-950/40 px-3 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-900/60"
              >
                Leave Room
              </button>
            ) : null
          ) : (
            <button
              type="button"
              onClick={onNewGame}
              className="rounded-lg border border-stone-700 bg-stone-800 px-3 py-2 text-xs font-semibold text-stone-200 transition hover:border-amber-500/60 hover:bg-stone-700"
            >
              New Game
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
