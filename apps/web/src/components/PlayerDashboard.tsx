import { useState } from 'react';
import {
  ALL_INDUSTRY_TYPES,
  getIncomeLevelFromSpaces,
  type Card,
  type CityId,
  type IndustryType,
  type PublicGameState,
  type SellTarget,
} from '@brass-clone/engine';
import {
  INDUSTRY_META,
  formatCardSubtitle,
  formatCardTitle,
  getPlayerPalette,
} from '../uiUtils';
import type { ActionPreview } from '../actionPreview';
import type { ActionMode } from './BoardMap';
import { PlayerMatModal } from './PlayerMatModal';

export interface BuildChoicePrompt {
  cityId: CityId;
  slotIndex: number;
  options: IndustryType[];
}

interface PlayerDashboardProps {
  publicState: PublicGameState;
  isSoloBot: boolean;
  isMultiplayer?: boolean;
  isViewingActivePlayer: boolean;
  passAndPlay: boolean;
  canUndo: boolean;
  selectedCardId: string | null;
  actionMode: ActionMode;
  pendingBuildChoice: BuildChoicePrompt | null;
  pendingNetworkEdgeIds: string[];
  canConfirmSingleRail: boolean;
  pendingDevelopIndustries: IndustryType[];
  pendingScoutDiscardIds: string[];
  pendingSales: SellTarget[];
  selectedSellTileKey: string | null;
  legalActionCountsByType: Record<Exclude<ActionMode, null>, number>;
  actionPreview: ActionPreview | null;
  onSelectCard: (cardId: string) => void;
  onHoverCard?: (cardId: string | null) => void;
  onSelectActionMode: (mode: Exclude<ActionMode, null>) => void;
  onHoverActionMode?: (mode: Exclude<ActionMode, null> | null) => void;
  onConfirmBuildChoice: (industryType: IndustryType) => void;
  onHoverBuildChoice?: (industryType: IndustryType | null) => void;
  onConfirmSingleRail: () => void;
  onCancelPendingNetwork: () => void;
  onToggleDevelopIndustry: (industryType: IndustryType) => void;
  onHoverDevelopIndustry?: (industryType: IndustryType | null) => void;
  onConfirmDevelop: () => void;
  onConfirmScout: () => void;
  onConfirmSell: () => void;
  onClearPendingSell: () => void;
  onUndo: () => void;
  onSwitchSeat: () => void;
  onTogglePassAndPlay: () => void;
  onJumpToActivePlayer: () => void;
}

const ACTION_BUTTONS: {
  mode: Exclude<ActionMode, null>;
  label: string;
  hint: string;
}[] = [
  { mode: 'BUILD', label: 'Build', hint: 'Place an industry tile' },
  { mode: 'NETWORK', label: 'Network', hint: 'Lay canal or rail link' },
  { mode: 'DEVELOP', label: 'Develop', hint: 'Remove 1–2 mat tiles (1 Iron each)' },
  { mode: 'SELL', label: 'Sell', hint: 'Flip goods to a connected merchant' },
  { mode: 'LOAN', label: 'Loan', hint: '+£30, -3 income levels' },
  { mode: 'SCOUT', label: 'Scout', hint: 'Discard 3 cards for 2 Wilds' },
  { mode: 'PASS', label: 'Pass', hint: 'Discard 1 card and do nothing' },
];

export function PlayerDashboard({
  publicState,
  isSoloBot,
  isMultiplayer = false,
  isViewingActivePlayer,
  passAndPlay,
  canUndo,
  selectedCardId,
  actionMode,
  pendingBuildChoice,
  pendingNetworkEdgeIds,
  canConfirmSingleRail,
  pendingDevelopIndustries,
  pendingScoutDiscardIds,
  pendingSales,
  selectedSellTileKey,
  legalActionCountsByType,
  actionPreview,
  onSelectCard,
  onHoverCard,
  onSelectActionMode,
  onHoverActionMode,
  onConfirmBuildChoice,
  onHoverBuildChoice,
  onConfirmSingleRail,
  onCancelPendingNetwork,
  onToggleDevelopIndustry,
  onHoverDevelopIndustry,
  onConfirmDevelop,
  onConfirmScout,
  onConfirmSell,
  onClearPendingSell,
  onUndo,
  onSwitchSeat,
  onTogglePassAndPlay,
  onJumpToActivePlayer,
}: PlayerDashboardProps) {
  const viewer = publicState.viewer;
  const palette = getPlayerPalette(viewer.id);
  const incomeLevel = getIncomeLevelFromSpaces(viewer.incomeSpaces);
  const activePlayerId = publicState.turnOrder[publicState.currentTurnIndex];

  const [matModal, setMatModal] = useState<{
    open: boolean;
    industry: IndustryType | null;
  }>({ open: false, industry: null });

  const getStepInstruction = (): string => {
    if (publicState.phase === 'GAME_OVER') {
      return 'Game Over — inspect final scores or start a new game.';
    }
    if (publicState.pendingFreeDevelop) {
      if (isViewingActivePlayer) {
        return 'Gloucester Merchant Bonus: choose 1 eligible tile on your mat to Develop for free (or skip).';
      }
      const activeName =
        publicState.opponents.find((o) => o.id === activePlayerId)?.name ??
        activePlayerId;
      return `Waiting for ${activeName} to resolve Gloucester's Free Develop bonus…`;
    }
    if (!isViewingActivePlayer) {
      const activeName =
        publicState.opponents.find((o) => o.id === activePlayerId)?.name ??
        activePlayerId;
      return isMultiplayer
        ? `Waiting for ${activeName} to complete their turn…`
        : `Observing ${viewer.name}. It is currently ${activeName}'s turn.`;
    }
    if (!selectedCardId) {
      return 'Step 1: Select a card from your hand below to discard for your action.';
    }
    if (!actionMode) {
      return 'Step 2: Choose an action button (Build, Network, Develop, Sell, Loan, Scout, or Pass).';
    }
    switch (actionMode) {
      case 'BUILD':
        return pendingBuildChoice
          ? `Step 3: Choose which industry to build in ${pendingBuildChoice.cityId}.`
          : 'Step 3: Click a glowing green city slot on the map to build.';
      case 'NETWORK':
        if (pendingNetworkEdgeIds.length === 1) {
          return 'Step 3: Confirm 1 Rail link, or click a 2nd glowing rail edge for Double Rail.';
        }
        return 'Step 3: Click a glowing green route edge on the map.';
      case 'DEVELOP':
        return 'Step 3: Click 1 or 2 unbuilt industry stacks on your mat, then click Confirm Develop.';
      case 'SELL':
        if (selectedSellTileKey) {
          return 'Step 3b: Click a glowing green Merchant space to sell this tile.';
        }
        return pendingSales.length > 0
          ? 'Step 3: Click Confirm Sale, or select another glowing tile to chain-sell.'
          : 'Step 3a: Click one of your glowing unflipped tiles on the map to sell.';
      case 'SCOUT':
        return `Step 3: Pick ${2 - pendingScoutDiscardIds.length} more non-wild card(s) in hand to discard, then Confirm Scout.`;
      default:
        return 'Ready to execute action.';
    }
  };

  const renderCardBadge = (card: Card) => {
    switch (card.kind) {
      case 'LOCATION':
        return 'border-stone-600/80 bg-stone-800/90 text-stone-200';
      case 'INDUSTRY':
        return 'border-indigo-600/60 bg-indigo-950/60 text-indigo-200';
      case 'WILD_LOCATION':
        return 'border-amber-500/70 bg-amber-950/60 text-amber-200';
      case 'WILD_INDUSTRY':
        return 'border-emerald-500/70 bg-emerald-950/60 text-emerald-200';
    }
  };

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-stone-800 bg-stone-900/90 p-3.5 shadow-xl">
      {/* Top Bar: Viewer Identity, Stats, Seat & Undo Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 pb-3">
        <div className="flex flex-wrap items-center gap-3">
          <div
            className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 ${palette.border} ${palette.badgeBg}`}
          >
            <span
              className="h-3 w-3 rounded-full"
              style={{ backgroundColor: palette.stroke }}
            />
            <span className={`text-sm font-bold ${palette.badgeText}`}>
              {viewer.name}
            </span>
            {isViewingActivePlayer && publicState.phase === 'ACTIVE' && (
              <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                Active Turn
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="rounded-md border border-stone-800 bg-stone-950 px-2.5 py-1.5">
              <span className="text-stone-400">Money: </span>
              <span className="font-mono font-bold text-amber-300">
                £{viewer.money}
              </span>
            </div>
            <div className="rounded-md border border-stone-800 bg-stone-950 px-2.5 py-1.5">
              <span className="text-stone-400">Income: </span>
              <span
                className={`font-mono font-bold ${
                  incomeLevel >= 0 ? 'text-emerald-300' : 'text-rose-400'
                }`}
              >
                {incomeLevel >= 0 ? `+${incomeLevel}` : incomeLevel}
              </span>
              <span className="ml-1 text-[10px] text-stone-500">
                (sp {viewer.incomeSpaces})
              </span>
            </div>
            <div className="rounded-md border border-stone-800 bg-stone-950 px-2.5 py-1.5">
              <span className="text-stone-400">VP: </span>
              <span className="font-mono font-bold text-stone-100">
                {viewer.vp}
              </span>
            </div>
            <div className="rounded-md border border-stone-800 bg-stone-950 px-2.5 py-1.5">
              <span className="text-stone-400">Spent: </span>
              <span className="font-mono font-semibold text-stone-200">
                £{viewer.moneySpentThisRound}
              </span>
            </div>
            <div className="rounded-md border border-stone-800 bg-stone-950 px-2.5 py-1.5">
              <span className="text-stone-400">Discard: </span>
              <span className="font-mono text-stone-300">
                {viewer.discard.length}
              </span>
            </div>
          </div>
        </div>

        {/* Hotseat Controls & Undo */}
        <div className="flex flex-wrap items-center gap-2">
          {!isSoloBot &&
            !isMultiplayer &&
            !isViewingActivePlayer &&
            publicState.phase === 'ACTIVE' && (
              <button
                type="button"
                onClick={onJumpToActivePlayer}
                className="rounded-lg border border-emerald-500/60 bg-emerald-950/60 px-2.5 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-900/70"
              >
                Jump to Active Turn
              </button>
            )}

          {!isSoloBot && !isMultiplayer && (
            <>
              <button
                type="button"
                onClick={onTogglePassAndPlay}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                  passAndPlay
                    ? 'border-amber-500/60 bg-amber-950/50 text-amber-200'
                    : 'border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
                }`}
                title="Automatically switch seat view to whoever is taking the active turn"
              >
                Pass &amp; Play: {passAndPlay ? 'ON' : 'OFF'}
              </button>

              <button
                type="button"
                onClick={onSwitchSeat}
                className="rounded-lg border border-stone-700 bg-stone-800 px-2.5 py-1.5 text-xs font-medium text-stone-200 transition hover:border-stone-500 hover:bg-stone-700"
              >
                Switch Seat
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            className="rounded-lg border border-stone-700 bg-stone-800 px-2.5 py-1.5 text-xs font-semibold text-stone-200 transition hover:border-amber-500/60 hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-40"
            title="Revert GameState to the snapshot saved before Action 1 of this turn"
          >
            Undo Last Action
          </button>
        </div>
      </div>

      {/* All Players Standings Strip (2–4 Players at a Glance) */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {publicState.turnOrder.map((pid, orderIdx) => {
          const isViewerRow = pid === viewer.id;
          const opp = publicState.opponents.find((o) => o.id === pid);
          const pData = isViewerRow
            ? {
                id: viewer.id,
                name: viewer.name,
                money: viewer.money,
                incomeSpaces: viewer.incomeSpaces,
                vp: viewer.vp,
                moneySpentThisRound: viewer.moneySpentThisRound,
                handCount: viewer.hand.length,
              }
            : opp;
          if (!pData) return null;

          const pPal = getPlayerPalette(pData.id);
          const pInc = getIncomeLevelFromSpaces(pData.incomeSpaces);
          const isTurn =
            publicState.phase === 'ACTIVE' && pid === activePlayerId;

          return (
            <div
              key={pid}
              className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] transition ${
                isTurn
                  ? `${pPal.border} bg-stone-950 ring-1 ring-stone-500/40`
                  : 'border-stone-800/90 bg-stone-950/60'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[10px] text-stone-500">
                  #{orderIdx + 1}
                </span>
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: pPal.stroke }}
                />
                <span className={`font-bold ${pPal.badgeText}`}>
                  {pData.name}
                </span>
                {isViewerRow && (
                  <span className="rounded bg-stone-800 px-1 text-[9px] font-semibold uppercase text-stone-400">
                    Viewing
                  </span>
                )}
                {isTurn && (
                  <span className="rounded bg-emerald-500/20 px-1 text-[9px] font-bold uppercase text-emerald-300">
                    Turn
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 font-mono text-[10px]">
                <span className="text-amber-300">£{pData.money}</span>
                <span
                  className={pInc >= 0 ? 'text-emerald-300' : 'text-rose-400'}
                >
                  ({pInc >= 0 ? `+${pInc}` : pInc})
                </span>
                <span className="rounded bg-stone-900 px-1 text-stone-400">
                  Sp £{pData.moneySpentThisRound}
                </span>
                <span className="font-bold text-stone-100">{pData.vp} VP</span>
                <span className="text-stone-500" title="Cards in hand">
                  • {pData.handCount}c
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Step-by-Step Guidance & Action Mode Bar */}
      <div className="flex flex-col gap-2 rounded-lg border border-stone-800 bg-stone-950/80 p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-medium text-stone-200">
            {getStepInstruction()}
          </p>
          <span className="text-[11px] text-stone-500">
            Wild Supply: {publicState.wildLocationCount} Loc •{' '}
            {publicState.wildIndustryCount} Ind
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {ACTION_BUTTONS.map((btn) => {
            const isSelected = actionMode === btn.mode;
            const legalCount = legalActionCountsByType[btn.mode];
            const disabled =
              publicState.phase !== 'ACTIVE' || !isViewingActivePlayer;

            return (
              <button
                key={btn.mode}
                type="button"
                disabled={disabled}
                onClick={() => onSelectActionMode(btn.mode)}
                onPointerEnter={() => {
                  if (!disabled && selectedCardId) onHoverActionMode?.(btn.mode);
                }}
                onPointerLeave={() => onHoverActionMode?.(null)}
                title={btn.hint}
                className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition ${
                  isSelected
                    ? 'border-emerald-400 bg-emerald-950/80 text-emerald-200 ring-1 ring-emerald-400/50'
                    : legalCount > 0 && selectedCardId
                      ? 'border-stone-700 bg-stone-800 text-stone-100 hover:border-emerald-500/60 hover:bg-stone-700'
                      : 'border-stone-800 bg-stone-900/70 text-stone-400 hover:border-stone-700 hover:text-stone-200'
                } disabled:cursor-not-allowed disabled:opacity-40`}
              >
                <span>{btn.label}</span>
                {selectedCardId && isViewingActivePlayer && (
                  <span
                    className={`rounded px-1 py-0.2 font-mono text-[10px] ${
                      legalCount > 0
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-stone-800 text-stone-500'
                    }`}
                  >
                    {legalCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Sub-prompts for multi-step actions */}
        {pendingBuildChoice && (
          <div className="mt-1 flex flex-wrap items-center gap-2 rounded border border-emerald-500/40 bg-emerald-950/40 px-3 py-2 text-xs">
            <span className="font-semibold text-emerald-200">
              Choose industry for {pendingBuildChoice.cityId} (slot{' '}
              {pendingBuildChoice.slotIndex + 1}):
            </span>
            {pendingBuildChoice.options.map((ind) => (
              <button
                key={ind}
                type="button"
                onClick={() => onConfirmBuildChoice(ind)}
                onPointerEnter={() => onHoverBuildChoice?.(ind)}
                onPointerLeave={() => onHoverBuildChoice?.(null)}
                className="rounded border border-emerald-400/60 bg-emerald-900/70 px-2.5 py-1 font-semibold text-emerald-100 hover:bg-emerald-800"
              >
                Build {INDUSTRY_META[ind].label}
              </button>
            ))}
          </div>
        )}

        {actionMode === 'NETWORK' && pendingNetworkEdgeIds.length === 1 && (
          <div className="mt-1 flex flex-wrap items-center gap-2 rounded border border-amber-500/40 bg-amber-950/40 px-3 py-2 text-xs">
            <span className="text-amber-200">
              1st Rail selected: <strong>{pendingNetworkEdgeIds[0]}</strong>
            </span>
            {canConfirmSingleRail && (
              <button
                type="button"
                onClick={onConfirmSingleRail}
                className="rounded border border-emerald-400/60 bg-emerald-900/70 px-2.5 py-1 font-semibold text-emerald-100 hover:bg-emerald-800"
              >
                Confirm 1 Rail (£5 + 1 Coal)
              </button>
            )}
            <button
              type="button"
              onClick={onCancelPendingNetwork}
              className="rounded border border-stone-600 bg-stone-800 px-2 py-1 text-stone-300 hover:bg-stone-700"
            >
              Reset
            </button>
          </div>
        )}

        {actionMode === 'DEVELOP' && (
          <div className="mt-1 flex flex-wrap items-center gap-2 rounded border border-indigo-500/40 bg-indigo-950/40 px-3 py-2 text-xs">
            <span className="text-indigo-200">
              Develop queue ({pendingDevelopIndustries.length}/2):{' '}
              {pendingDevelopIndustries.length === 0
                ? 'None selected'
                : pendingDevelopIndustries
                    .map((i) => INDUSTRY_META[i].label)
                    .join(' + ')}
            </span>
            <button
              type="button"
              disabled={pendingDevelopIndustries.length === 0}
              onClick={onConfirmDevelop}
              className="rounded border border-emerald-400/60 bg-emerald-900/70 px-2.5 py-1 font-semibold text-emerald-100 hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Confirm Develop ({pendingDevelopIndustries.length} Iron)
            </button>
          </div>
        )}

        {actionMode === 'SCOUT' && (
          <div className="mt-1 flex flex-wrap items-center gap-2 rounded border border-amber-500/40 bg-amber-950/40 px-3 py-2 text-xs">
            <span className="text-amber-200">
              Extra discards selected: {pendingScoutDiscardIds.length}/2
            </span>
            <button
              type="button"
              disabled={pendingScoutDiscardIds.length !== 2}
              onClick={onConfirmScout}
              className="rounded border border-emerald-400/60 bg-emerald-900/70 px-2.5 py-1 font-semibold text-emerald-100 hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Confirm Scout (+2 Wild Cards)
            </button>
          </div>
        )}

        {actionMode === 'SELL' && pendingSales.length > 0 && (
          <div className="mt-1 flex flex-wrap items-center gap-2 rounded border border-emerald-500/40 bg-emerald-950/40 px-3 py-2 text-xs">
            <span className="text-emerald-200">
              Queued sales: {pendingSales.length} (
              {pendingSales.map((s) => `${s.cityId}→${s.merchantId}`).join(', ')})
            </span>
            <button
              type="button"
              onClick={onConfirmSell}
              className="rounded border border-emerald-400/60 bg-emerald-900/70 px-2.5 py-1 font-semibold text-emerald-100 hover:bg-emerald-800"
            >
              Confirm Sale
            </button>
            <button
              type="button"
              onClick={onClearPendingSell}
              className="rounded border border-stone-600 bg-stone-800 px-2 py-1 text-stone-300 hover:bg-stone-700"
            >
              Clear
            </button>
          </div>
        )}

        {/* Fixed-Height Reserved Resource Preview Bar (prevents layout shift & hover flicker) */}
        <div
          className={`pointer-events-none mt-1 flex h-9 select-none items-center justify-between gap-3 overflow-hidden rounded-lg border px-3 text-xs transition-colors ${
            actionPreview
              ? 'border-emerald-500/35 bg-stone-900/95'
              : 'border-stone-800/70 bg-stone-900/40'
          }`}
        >
          {actionPreview ? (
            <>
              <div className="flex min-w-0 items-center gap-2 overflow-hidden">
                <span className="shrink-0 font-semibold text-emerald-200">
                  {actionPreview.title}
                </span>
                {actionPreview.notes[0] && (
                  <span className="truncate text-[11px] text-stone-400">
                    — {actionPreview.notes[0]}
                  </span>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1.5 font-mono text-[11px]">
                <span className="rounded bg-amber-950/70 px-1.5 py-0.5 text-amber-200 ring-1 ring-amber-500/30">
                  £{actionPreview.moneyCost}
                </span>
                {actionPreview.moneyGain > 0 && (
                  <span className="rounded bg-emerald-950/70 px-1.5 py-0.5 text-emerald-200 ring-1 ring-emerald-500/30">
                    +£{actionPreview.moneyGain}
                  </span>
                )}
                {actionPreview.coal.total > 0 && (
                  <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-200">
                    {actionPreview.coal.total} Coal
                    {actionPreview.coal.fromMarket > 0
                      ? ` (£${actionPreview.coal.marketCost} Mkt)`
                      : ' (Free)'}
                  </span>
                )}
                {actionPreview.iron.total > 0 && (
                  <span className="rounded bg-orange-950/80 px-1.5 py-0.5 text-orange-200">
                    {actionPreview.iron.total} Iron
                    {actionPreview.iron.fromMarket > 0
                      ? ` (£${actionPreview.iron.marketCost} Mkt)`
                      : ' (Free)'}
                  </span>
                )}
                {actionPreview.beer.total > 0 && (
                  <span className="rounded bg-amber-950/80 px-1.5 py-0.5 text-amber-200">
                    {actionPreview.beer.total} Beer
                  </span>
                )}
              </div>
            </>
          ) : (
            <span className="truncate text-[11px] text-stone-500">
              Hover a card in hand, action button, or glowing board target to
              preview exact resource consumption.
            </span>
          )}
        </div>
      </div>

      {/* Player Hand & Industry Mat */}
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
        {/* Hand */}
        <div className="xl:col-span-6">
          <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-stone-400">
            <span>Hand ({viewer.hand.length} cards)</span>
            {actionMode === 'SCOUT' && (
              <span className="text-amber-300">
                Click 2 additional cards to discard
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {viewer.hand.map((card) => {
              const isPrimary = selectedCardId === card.id;
              const isScoutDiscard = pendingScoutDiscardIds.includes(card.id);
              const canClick =
                publicState.phase === 'ACTIVE' && isViewingActivePlayer;

              return (
                <button
                  key={card.id}
                  type="button"
                  disabled={!canClick}
                  onClick={() => onSelectCard(card.id)}
                  onPointerEnter={() => {
                    if (canClick) onHoverCard?.(card.id);
                  }}
                  onPointerLeave={() => onHoverCard?.(null)}
                  className={`flex flex-col items-start justify-between rounded-lg border p-2 text-left transition ${renderCardBadge(
                    card,
                  )} ${
                    isPrimary
                      ? 'ring-2 ring-emerald-400 border-emerald-400 shadow-md shadow-emerald-500/20'
                      : isScoutDiscard
                        ? 'ring-2 ring-amber-400 border-amber-400'
                        : 'hover:border-stone-400'
                  } disabled:cursor-not-allowed disabled:opacity-60`}
                >
                  <span className="text-[10px] font-semibold uppercase tracking-wider opacity-75">
                    {formatCardSubtitle(card)}
                  </span>
                  <span className="mt-1 text-xs font-bold leading-tight">
                    {formatCardTitle(card)}
                  </span>
                  {isPrimary && (
                    <span className="mt-1 rounded bg-emerald-500/25 px-1 text-[9px] font-bold uppercase text-emerald-200">
                      Selected
                    </span>
                  )}
                  {isScoutDiscard && (
                    <span className="mt-1 rounded bg-amber-500/25 px-1 text-[9px] font-bold uppercase text-amber-200">
                      Scout Discard
                    </span>
                  )}
                </button>
              );
            })}
            {viewer.hand.length === 0 && (
              <div className="col-span-full rounded-lg border border-dashed border-stone-800 py-4 text-center text-xs text-stone-500">
                No cards in hand
              </div>
            )}
          </div>
        </div>

        {/* Unbuilt Industry Tile Stacks */}
        <div className="xl:col-span-6">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-stone-400">
            <div className="flex items-center gap-2">
              <span>Industry Mat (Unbuilt Stacks)</span>
              {actionMode === 'DEVELOP' ? (
                <span className="text-indigo-300">
                  • Click stacks to queue for Develop
                </span>
              ) : (
                <span className="hidden text-[10px] font-normal normal-case text-stone-500 sm:inline">
                  Click any stack to inspect all levels
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setMatModal({ open: true, industry: null })}
              className="rounded-md border border-amber-500/50 bg-amber-950/45 px-2.5 py-1 text-[10px] font-bold tracking-wider text-amber-200 uppercase transition hover:border-amber-400 hover:bg-amber-900/50"
            >
              View Full Player Mat
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {ALL_INDUSTRY_TYPES.map((type) => {
              const stack = viewer.mat[type];
              const nextTile = stack[0];
              const meta = INDUSTRY_META[type];
              const developQueuedCount = pendingDevelopIndustries.filter(
                (i) => i === type,
              ).length;
              const isDevelopMode =
                actionMode === 'DEVELOP' && isViewingActivePlayer;

              // Group remaining counts by level
              const levelCounts = new Map<number, number>();
              for (const t of stack) {
                levelCounts.set(t.level, (levelCounts.get(t.level) ?? 0) + 1);
              }

              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => {
                    if (isDevelopMode && nextTile) {
                      onToggleDevelopIndustry(type);
                    } else {
                      setMatModal({ open: true, industry: type });
                    }
                  }}
                  onPointerEnter={() => {
                    if (isDevelopMode && nextTile) {
                      onHoverDevelopIndustry?.(type);
                    }
                  }}
                  onPointerLeave={() => onHoverDevelopIndustry?.(null)}
                  title={
                    isDevelopMode
                      ? `Queue ${meta.label} for Develop`
                      : `Click to inspect all ${meta.label} levels`
                  }
                  className={`flex flex-col justify-between rounded-lg border p-2 text-left transition cursor-pointer ${
                    meta.badgeClass
                  } ${
                    isDevelopMode && nextTile && !nextTile.cannotDevelop
                      ? 'hover:ring-1 hover:ring-indigo-400'
                      : 'hover:ring-1 hover:ring-amber-400/70'
                  } ${
                    developQueuedCount > 0 ? 'ring-2 ring-indigo-400' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold">{meta.label}</span>
                    <span className="rounded bg-black/30 px-1.5 py-0.5 font-mono text-[10px]">
                      {stack.length} left
                    </span>
                  </div>

                  {nextTile ? (
                    <div className="mt-1.5 flex flex-col gap-0.5 text-[10px]">
                      <div className="flex items-center justify-between font-mono">
                        <span>
                          Next: <strong>L{nextTile.level}</strong> (£
                          {nextTile.cost})
                        </span>
                        <span className="text-amber-300">
                          {nextTile.vp} VP / +{nextTile.incomeSpaces} Inc
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[10px] opacity-85">
                        <span>
                          Req: {nextTile.coalRequired}C {nextTile.ironRequired}I
                          {nextTile.beerToSell > 0
                            ? ` • Sell ${nextTile.beerToSell}B`
                            : ''}
                          {` • ◆${nextTile.linkVp}`}
                        </span>
                        {nextTile.eraRestriction === 'RAIL_ONLY' && (
                          <span className="rounded bg-amber-500/20 px-1 text-[9px] text-amber-200">
                            Rail Only
                          </span>
                        )}
                        {nextTile.cannotDevelop && (
                          <span className="rounded bg-rose-500/20 px-1 text-[9px] text-rose-200">
                            No Dev
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap gap-1 font-mono text-[9px] opacity-80">
                        {Array.from(levelCounts.entries()).map(([lvl, cnt]) => (
                          <span
                            key={lvl}
                            className={`rounded px-1 py-0.2 ${
                              lvl === nextTile.level
                                ? 'bg-emerald-500/25 font-bold text-emerald-200'
                                : 'bg-black/25'
                            }`}
                          >
                            L{lvl}×{cnt}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <span className="mt-2 text-[11px] italic opacity-65">
                      Stack exhausted — click to view track
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {matModal.open && (
        <PlayerMatModal
          publicState={publicState}
          initialIndustry={matModal.industry}
          pendingDevelopIndustries={pendingDevelopIndustries}
          onClose={() => setMatModal({ open: false, industry: null })}
        />
      )}
    </section>
  );
}
