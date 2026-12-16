import {
  CITIES,
  CITY_BY_ID,
  ROUTE_EDGES,
  TILE_BY_ID,
  calculateRouteVp,
  merchantSpaceKey,
  tileKey,
  type CityId,
  type IndustryType,
  type PlacedIndustryTile,
  type PublicGameState,
  type RouteEdge,
} from '@brass-clone/engine';
import type { ActionPreview } from '../actionPreview';
import { MidlandsMapBackdrop } from './MidlandsMapBackdrop';
import {
  REGION_COLORS,
  formatMerchantBonus,
  getPlayerPalette,
} from '../uiUtils';

export type ActionMode =
  | 'BUILD'
  | 'NETWORK'
  | 'DEVELOP'
  | 'SELL'
  | 'LOAN'
  | 'SCOUT'
  | 'PASS'
  | null;

interface BoardMapProps {
  publicState: PublicGameState;
  actionMode: ActionMode;
  validBuildSlotKeys: Set<string>;
  validNetworkEdgeIds: Set<string>;
  pendingNetworkEdgeIds: string[];
  validSellTileKeys: Set<string>;
  selectedSellTileKey: string | null;
  validMerchantSpaceKeys: Set<string>;
  actionPreview: ActionPreview | null;
  onSlotClick: (cityId: CityId, slotIndex: number) => void;
  onEdgeClick: (edgeId: string) => void;
  onMerchantSpaceClick: (merchantId: CityId, spaceIndex: number) => void;
  onHoverSlot?: (target: { cityId: CityId; slotIndex: number } | null) => void;
  onHoverEdge?: (edgeId: string | null) => void;
  onHoverMerchantSpace?: (
    target: { merchantId: CityId; spaceIndex: number } | null,
  ) => void;
}

const SLOT_WIDTH = 46;
const SLOT_HEIGHT = 31;
const SLOT_GAP = 4;

const MERCHANT_SPACE_WIDTH = 62;
const MERCHANT_SPACE_HEIGHT = 60;
const MERCHANT_SPACE_GAP = 6;
const MERCHANT_BOX_PAD = 9;

const SLOT_INDUSTRY_STYLE: Record<
  IndustryType,
  {
    label: string;
    shortLabel: string;
    color: string;
    soloSize: number;
    dualSize: number;
  }
> = {
  COTTON_MILL: {
    label: 'COTTON',
    shortLabel: 'COTN',
    color: '#bae6fd',
    soloSize: 10.6,
    dualSize: 9.6,
  },
  COAL_MINE: {
    label: 'COAL',
    shortLabel: 'COAL',
    color: '#f8fafc',
    soloSize: 12.5,
    dualSize: 10.8,
  },
  IRON_WORKS: {
    label: 'IRON',
    shortLabel: 'IRON',
    color: '#fdba74',
    soloSize: 12.5,
    dualSize: 10.8,
  },
  MANUFACTURER: {
    label: 'MFG',
    shortLabel: 'MFG',
    color: '#c7d2fe',
    soloSize: 12.5,
    dualSize: 10.8,
  },
  POTTERY: {
    label: 'POTTERY',
    shortLabel: 'POT',
    color: '#a7f3d0',
    soloSize: 9.4,
    dualSize: 8.8,
  },
  BREWERY: {
    label: 'BREW',
    shortLabel: 'BREW',
    color: '#fde68a',
    soloSize: 12.5,
    dualSize: 10.8,
  },
};

function getCityRadius(totalSlots: number): number {
  if (totalSlots === 1) return 36;
  if (totalSlots === 2) return 56;
  return 64;
}

function getSlotPosition(
  slotIndex: number,
  totalSlots: number,
): { dx: number; dy: number } {
  if (totalSlots === 1) {
    return { dx: -SLOT_WIDTH / 2, dy: -SLOT_HEIGHT / 2 };
  }
  if (totalSlots === 2) {
    const startX = -((2 * SLOT_WIDTH + SLOT_GAP) / 2);
    return {
      dx: startX + slotIndex * (SLOT_WIDTH + SLOT_GAP),
      dy: -SLOT_HEIGHT / 2,
    };
  }
  if (totalSlots === 3) {
    if (slotIndex < 2) {
      const startX = -((2 * SLOT_WIDTH + SLOT_GAP) / 2);
      return {
        dx: startX + slotIndex * (SLOT_WIDTH + SLOT_GAP),
        dy: -SLOT_HEIGHT - 1,
      };
    }
    return {
      dx: -SLOT_WIDTH / 2,
      dy: 3,
    };
  }
  // 4 slots (2x2 grid)
  const col = slotIndex % 2;
  const row = Math.floor(slotIndex / 2);
  const startX = -((2 * SLOT_WIDTH + SLOT_GAP) / 2);
  const startY = -SLOT_HEIGHT - 2;
  return {
    dx: startX + col * (SLOT_WIDTH + SLOT_GAP),
    dy: startY + row * (SLOT_HEIGHT + 4),
  };
}

function renderResourceBadge(tile: PlacedIndustryTile) {
  let fill = '';
  let textFill = '';
  let border = '';
  let count = 0;
  let iconKind: 'cube' | 'barrel' = 'cube';

  if (tile.coalRemaining > 0) {
    fill = '#18181b';
    border = '#e4e4e7';
    textFill = '#ffffff';
    count = tile.coalRemaining;
    iconKind = 'cube';
  } else if (tile.ironRemaining > 0) {
    fill = '#431407';
    border = '#fb923c';
    textFill = '#ffedd5';
    count = tile.ironRemaining;
    iconKind = 'cube';
  } else if (tile.beerRemaining > 0) {
    fill = '#451a03';
    border = '#fbbf24';
    textFill = '#fef3c7';
    count = tile.beerRemaining;
    iconKind = 'barrel';
  }

  if (count === 0) return null;

  const badgeWidth = 34;
  const badgeHeight = 13;
  const bx = (SLOT_WIDTH - badgeWidth) / 2;
  const by = 15.5;

  return (
    <g transform={`translate(${bx}, ${by})`}>
      <rect
        width={badgeWidth}
        height={badgeHeight}
        rx={3}
        fill={fill}
        stroke={border}
        strokeWidth={1.1}
      />
      {iconKind === 'cube' ? (
        <rect
          x={4.5}
          y={3}
          width={7}
          height={7}
          rx={1.2}
          fill={border}
          stroke="#09090b"
          strokeWidth={0.5}
        />
      ) : (
        <ellipse
          cx={8}
          cy={6.5}
          rx={3.6}
          ry={4}
          fill={border}
          stroke="#09090b"
          strokeWidth={0.5}
        />
      )}
      <text
        x={23}
        y={10.1}
        textAnchor="middle"
        fill={textFill}
        fontSize={10.2}
        fontWeight={800}
      >
        {count}
      </text>
    </g>
  );
}

function renderEmptySlotLabels(
  industries: IndustryType[],
  isValidTarget: boolean,
) {
  if (industries.length === 1) {
    const info = SLOT_INDUSTRY_STYLE[industries[0]];
    return (
      <text
        x={SLOT_WIDTH / 2}
        y={SLOT_HEIGHT / 2 + info.soloSize * 0.36}
        textAnchor="middle"
        fill={isValidTarget ? '#ecfdf5' : info.color}
        fontSize={info.soloSize}
        fontWeight={800}
        letterSpacing="0.03em"
        stroke="#090705"
        strokeWidth={2.6}
        paintOrder="stroke"
      >
        {info.label}
      </text>
    );
  }

  const top = SLOT_INDUSTRY_STYLE[industries[0]];
  const bottom = SLOT_INDUSTRY_STYLE[industries[1]];

  return (
    <>
      <text
        x={SLOT_WIDTH / 2}
        y={12.4}
        textAnchor="middle"
        fill={isValidTarget ? '#ecfdf5' : top.color}
        fontSize={top.dualSize}
        fontWeight={800}
        letterSpacing="0.025em"
        stroke="#090705"
        strokeWidth={2.4}
        paintOrder="stroke"
      >
        {top.label}
      </text>
      <line
        x1={5}
        y1={15.5}
        x2={SLOT_WIDTH - 5}
        y2={15.5}
        stroke={isValidTarget ? '#34d399' : '#57534e'}
        strokeWidth={0.85}
        opacity={0.75}
      />
      <text
        x={SLOT_WIDTH / 2}
        y={26.4}
        textAnchor="middle"
        fill={isValidTarget ? '#ecfdf5' : bottom.color}
        fontSize={bottom.dualSize}
        fontWeight={800}
        letterSpacing="0.025em"
        stroke="#090705"
        strokeWidth={2.4}
        paintOrder="stroke"
      >
        {bottom.label}
      </text>
    </>
  );
}

function edgeMidpoint(edge: RouteEdge): { x: number; y: number } {
  const a = CITY_BY_ID[edge.cityA];
  const b = CITY_BY_ID[edge.cityB];
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function edgeAngleDeg(edge: RouteEdge): number {
  const a = CITY_BY_ID[edge.cityA];
  const b = CITY_BY_ID[edge.cityB];
  return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
}

export function BoardMap({
  publicState,
  actionMode,
  validBuildSlotKeys,
  validNetworkEdgeIds,
  pendingNetworkEdgeIds,
  validSellTileKeys,
  selectedSellTileKey,
  validMerchantSpaceKeys,
  actionPreview,
  onSlotClick,
  onEdgeClick,
  onMerchantSpaceClick,
  onHoverSlot,
  onHoverEdge,
  onHoverMerchantSpace,
}: BoardMapProps) {
  const era = publicState.era;
  const activeBuiltLinks = publicState.builtLinks[era];

  return (
    <div className="flex h-full flex-col rounded-xl border border-stone-800 bg-stone-900/90 shadow-xl">
      {/* Header / Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 px-4 py-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="font-semibold uppercase tracking-wider text-stone-300">
            Midlands Industrial Map
          </span>
          {actionMode && (
            <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300 ring-1 ring-emerald-500/40">
              Mode: {actionMode} — hover glowing targets to preview cost
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-stone-400">
          {era === 'CANAL' ? (
            <span className="flex items-center gap-1.5 text-sky-300">
              <span className="inline-block h-2 w-5 rounded-full border border-sky-300/70 bg-sky-500/80" />
              Canal Waterway
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-stone-300">
              <span className="inline-block h-2 w-5 rounded-sm border border-stone-400 bg-stone-700 bg-[repeating-linear-gradient(90deg,#a8a29e_0_2px,transparent_2px_5px)]" />
              Iron Rail Track
            </span>
          )}
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-emerald-400 shadow-[0_0_8px_#10b981]" />
            Valid Target
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-sm border border-zinc-300 bg-zinc-900" />
            Coal
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-sm border border-orange-400 bg-orange-950" />
            Iron
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-full border border-amber-400 bg-amber-950" />
            Beer
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-sm border border-amber-300 bg-amber-500/30" />
            Flipped (★)
          </span>
        </div>
      </div>

      {/* SVG Map Canvas */}
      <div className="relative flex-1 overflow-hidden bg-radial from-stone-900 via-stone-950 to-stone-950 p-2">
        {/* Floating Resource Consumption Preview Overlay */}
        {actionPreview && (
          <div className="pointer-events-none absolute top-3 left-3 z-20 max-w-sm select-none rounded-xl border border-emerald-500/50 bg-stone-950/92 px-3.5 py-2.5 text-xs shadow-2xl backdrop-blur-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-emerald-200">
                {actionPreview.title}
              </span>
              <span className="rounded bg-stone-800 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-stone-400">
                Preview
              </span>
            </div>
            {actionPreview.subtitle && (
              <p className="mt-0.5 text-[11px] text-stone-400">
                {actionPreview.subtitle}
              </p>
            )}

            <div className="mt-2 flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
              <span className="rounded border border-amber-500/40 bg-amber-950/50 px-1.5 py-0.5 text-amber-200">
                Cost: £{actionPreview.moneyCost}
              </span>
              {actionPreview.moneyGain > 0 && (
                <span className="rounded border border-emerald-500/40 bg-emerald-950/50 px-1.5 py-0.5 text-emerald-200">
                  +£{actionPreview.moneyGain}
                </span>
              )}
              {actionPreview.coal.total > 0 && (
                <span className="rounded border border-zinc-500/50 bg-zinc-900 px-1.5 py-0.5 text-zinc-200">
                  Coal: {actionPreview.coal.total}
                  {actionPreview.coal.fromMarket > 0
                    ? ` (${actionPreview.coal.fromMarket} Mkt £${actionPreview.coal.marketCost})`
                    : ' (Mine)'}
                </span>
              )}
              {actionPreview.iron.total > 0 && (
                <span className="rounded border border-orange-500/50 bg-orange-950/50 px-1.5 py-0.5 text-orange-200">
                  Iron: {actionPreview.iron.total}
                  {actionPreview.iron.fromMarket > 0
                    ? ` (${actionPreview.iron.fromMarket} Mkt £${actionPreview.iron.marketCost})`
                    : ' (Works)'}
                </span>
              )}
              {actionPreview.beer.total > 0 && (
                <span className="rounded border border-amber-400/50 bg-amber-950/50 px-1.5 py-0.5 text-amber-200">
                  Beer: {actionPreview.beer.total}
                </span>
              )}
              {actionPreview.vpGain ? (
                <span className="rounded border border-yellow-400/50 bg-yellow-950/50 px-1.5 py-0.5 text-yellow-200">
                  +{actionPreview.vpGain} VP
                </span>
              ) : null}
              {actionPreview.incomeSpacesDelta ? (
                <span className="rounded border border-emerald-500/40 bg-emerald-950/40 px-1.5 py-0.5 text-emerald-300">
                  +{actionPreview.incomeSpacesDelta} Inc Sp
                </span>
              ) : null}
              {actionPreview.incomeLevelsDelta ? (
                <span className="rounded border border-rose-500/40 bg-rose-950/40 px-1.5 py-0.5 text-rose-300">
                  {actionPreview.incomeLevelsDelta} Inc Lvl
                </span>
              ) : null}
            </div>

            {actionPreview.notes.length > 0 && (
              <div className="mt-1.5 space-y-0.5 text-[11px] text-stone-300">
                {actionPreview.notes.map((note, idx) => (
                  <p key={idx} className="leading-snug">
                    • {note}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}

        <svg
          viewBox="0 0 1440 1360"
          className="h-full max-h-[820px] w-full select-none"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <filter id="valid-glow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Layered Victorian Antique Cartography Backdrop of the West Midlands */}
          <MidlandsMapBackdrop />

          {/* Route Edges: Distinct Canal Waterway vs. Rail Track Styling */}
          <g>
            {ROUTE_EDGES.map((edge) => {
              const cityA = CITY_BY_ID[edge.cityA];
              const cityB = CITY_BY_ID[edge.cityB];
              const isAvailableInEra = edge.eras.includes(era);
              const ownerId = activeBuiltLinks[edge.id];
              const isValidTarget = validNetworkEdgeIds.has(edge.id);
              const isPending = pendingNetworkEdgeIds.includes(edge.id);

              const palette = ownerId ? getPlayerPalette(ownerId) : null;
              const mid = edgeMidpoint(edge);
              const angle = edgeAngleDeg(edge);
              const canClick =
                actionMode === 'NETWORK' && isAvailableInEra && !ownerId;

              return (
                <g
                  key={edge.id}
                  onClick={() => {
                    if (canClick) onEdgeClick(edge.id);
                  }}
                  onPointerEnter={() => {
                    if (canClick) onHoverEdge?.(edge.id);
                  }}
                  onPointerLeave={() => {
                    if (canClick) onHoverEdge?.(null);
                  }}
                  className={canClick ? 'cursor-pointer' : undefined}
                >
                  {/* Wide transparent hit area for easy route clicking/hovering */}
                  {canClick && (
                    <>
                      <line
                        x1={cityA.x}
                        y1={cityA.y}
                        x2={cityB.x}
                        y2={cityB.y}
                        stroke="transparent"
                        strokeWidth={30}
                      />
                      <rect
                        x={mid.x - 30}
                        y={mid.y - 13}
                        width={60}
                        height={26}
                        rx={12}
                        fill="transparent"
                      />
                    </>
                  )}

                  {/* Glow halo for valid network targets */}
                  {(isValidTarget || isPending) && (
                    <line
                      x1={cityA.x}
                      y1={cityA.y}
                      x2={cityB.x}
                      y2={cityB.y}
                      stroke={isPending ? '#facc15' : '#10b981'}
                      strokeWidth={13}
                      strokeOpacity={0.36}
                      filter="url(#valid-glow)"
                      pointerEvents="none"
                    />
                  )}

                  {ownerId && palette ? (
                    era === 'CANAL' ? (
                      /* Built CANAL Link: Blue Waterway with Player-Color Bank Accent & Barge Badge */
                      <>
                        {/* Outer player-colored canal banks */}
                        <line
                          x1={cityA.x}
                          y1={cityA.y}
                          x2={cityB.x}
                          y2={cityB.y}
                          stroke={palette.stroke}
                          strokeWidth={12}
                          strokeLinecap="round"
                          opacity={0.9}
                        />
                        {/* Deep blue water channel */}
                        <line
                          x1={cityA.x}
                          y1={cityA.y}
                          x2={cityB.x}
                          y2={cityB.y}
                          stroke="#0284c7"
                          strokeWidth={7.5}
                          strokeLinecap="round"
                        />
                        {/* Shimmering turquoise current */}
                        <line
                          x1={cityA.x}
                          y1={cityA.y}
                          x2={cityB.x}
                          y2={cityB.y}
                          stroke="#7dd3fc"
                          strokeWidth={2.2}
                          strokeDasharray="8 7"
                          strokeLinecap="round"
                        />
                        {/* Midpoint Canal Barge Token */}
                        <g
                          transform={`translate(${mid.x}, ${mid.y}) rotate(${angle})`}
                        >
                          <path
                            d="M -11 0 L -6 -5.5 L 6 -5.5 L 11 0 L 6 5.5 L -6 5.5 Z"
                            fill={palette.fill}
                            stroke={palette.stroke}
                            strokeWidth={2}
                          />
                          <line
                            x1={-5}
                            y1={0}
                            x2={5}
                            y2={0}
                            stroke="#e0f2fe"
                            strokeWidth={1.3}
                            strokeLinecap="round"
                          />
                        </g>
                      </>
                    ) : (
                      /* Built RAIL Link: Iron Ballast + Crosstie Sleepers + Steel Rail + Player Accent */
                      <>
                        {/* Dark gravel ballast bed */}
                        <line
                          x1={cityA.x}
                          y1={cityA.y}
                          x2={cityB.x}
                          y2={cityB.y}
                          stroke="#1c1917"
                          strokeWidth={13}
                          strokeLinecap="round"
                        />
                        {/* Iron/timber crosstie sleepers */}
                        <line
                          x1={cityA.x}
                          y1={cityA.y}
                          x2={cityB.x}
                          y2={cityB.y}
                          stroke="#78716c"
                          strokeWidth={10}
                          strokeDasharray="2.8 5.5"
                          strokeLinecap="butt"
                        />
                        {/* Metallic iron rail sheen */}
                        <line
                          x1={cityA.x}
                          y1={cityA.y}
                          x2={cityB.x}
                          y2={cityB.y}
                          stroke="#d6d3d1"
                          strokeWidth={5.2}
                          strokeLinecap="round"
                        />
                        {/* Player-colored central rail stripe */}
                        <line
                          x1={cityA.x}
                          y1={cityA.y}
                          x2={cityB.x}
                          y2={cityB.y}
                          stroke={palette.stroke}
                          strokeWidth={2.8}
                          strokeLinecap="round"
                        />
                        {/* Midpoint Locomotive / Rail Emblem */}
                        <g
                          transform={`translate(${mid.x}, ${mid.y}) rotate(${angle})`}
                        >
                          <rect
                            x={-9}
                            y={-6}
                            width={18}
                            height={12}
                            rx={2.5}
                            fill={palette.fill}
                            stroke={palette.stroke}
                            strokeWidth={2}
                          />
                          <circle cx={-4.5} cy={0} r={1.6} fill="#e7e5e4" />
                          <circle cx={4.5} cy={0} r={1.6} fill="#e7e5e4" />
                        </g>
                      </>
                    )
                  ) : (
                    /* Unbuilt Route Edge */
                    <>
                      {era === 'RAIL' && isAvailableInEra && !isValidTarget && !isPending && (
                        <line
                          x1={cityA.x}
                          y1={cityA.y}
                          x2={cityB.x}
                          y2={cityB.y}
                          stroke="#57534e"
                          strokeWidth={6}
                          strokeDasharray="2 7"
                          strokeLinecap="butt"
                          opacity={0.55}
                        />
                      )}
                      <line
                        x1={cityA.x}
                        y1={cityA.y}
                        x2={cityB.x}
                        y2={cityB.y}
                        stroke={
                          isPending
                            ? '#facc15'
                            : isValidTarget
                              ? '#10b981'
                              : isAvailableInEra
                                ? era === 'CANAL'
                                  ? '#0284c7'
                                  : '#78716c'
                                : '#292524'
                        }
                        strokeWidth={
                          isValidTarget || isPending
                            ? 6
                            : isAvailableInEra
                              ? era === 'CANAL'
                                ? 4
                                : 2.8
                              : 1.5
                        }
                        strokeDasharray={
                          isValidTarget || isPending
                            ? undefined
                            : isAvailableInEra
                              ? era === 'CANAL'
                                ? '10 5'
                                : '5 5'
                              : '2 8'
                        }
                        strokeLinecap="round"
                        opacity={
                          isValidTarget || isPending
                            ? 0.98
                            : isAvailableInEra
                              ? 0.72
                              : 0.3
                        }
                      />
                      {(isValidTarget || isPending) &&
                        actionMode !== 'NETWORK' && (
                          <g
                            transform={`translate(${mid.x}, ${mid.y})`}
                            pointerEvents="none"
                          >
                            <circle
                              r={7}
                              fill={isPending ? '#facc15' : '#10b981'}
                              stroke={isPending ? '#fef08a' : '#a7f3d0'}
                              strokeWidth={2}
                            />
                          </g>
                        )}
                    </>
                  )}
                </g>
              );
            })}
          </g>

          {/* City Circles & Merchant Hubs */}
          <g>
            {CITIES.map((city) => {
              if (city.isMerchant) {
                const spaces = city.merchantSpaces ?? [];
                const spacesSpan =
                  spaces.length * MERCHANT_SPACE_WIDTH +
                  Math.max(0, spaces.length - 1) * MERCHANT_SPACE_GAP;
                const boxWidth = Math.max(92, spacesSpan + MERCHANT_BOX_PAD * 2);
                const boxHeight = MERCHANT_SPACE_HEIGHT + MERCHANT_BOX_PAD * 2;
                const startSpacesX = -spacesSpan / 2;

                const isPortActive = spaces.some(
                  (_, spaceIndex) =>
                    publicState.merchantSpaces[
                      merchantSpaceKey(city.id, spaceIndex)
                    ] !== undefined,
                );
                const merchantHasValidTarget = spaces.some((_, spaceIndex) =>
                  validMerchantSpaceKeys.has(
                    merchantSpaceKey(city.id, spaceIndex),
                  ),
                );
                const titleWidth = Math.max(
                  96,
                  city.name.length * 9 + 20,
                );

                return (
                  <g
                    key={city.id}
                    transform={`translate(${city.x}, ${city.y})`}
                    opacity={isPortActive ? 1 : 0.45}
                  >
                    {/* Outer Antique Gold/Brass Merchant Shield Plaque */}
                    <rect
                      x={-boxWidth / 2}
                      y={-boxHeight / 2}
                      width={boxWidth}
                      height={boxHeight}
                      rx={10}
                      fill={isPortActive ? '#18130d' : '#121110'}
                      fillOpacity={0.96}
                      stroke={
                        !isPortActive
                          ? '#57534e'
                          : merchantHasValidTarget
                            ? '#10b981'
                            : '#d4a857'
                      }
                      strokeWidth={
                        !isPortActive
                          ? 1.8
                          : merchantHasValidTarget
                            ? 3.2
                            : 2.8
                      }
                      strokeDasharray={isPortActive ? undefined : '5 3.5'}
                      filter={
                        merchantHasValidTarget ? 'url(#valid-glow)' : undefined
                      }
                    />
                    {/* Inner recessed brass hairline rule */}
                    <rect
                      x={-boxWidth / 2 + 4}
                      y={-boxHeight / 2 + 4}
                      width={boxWidth - 8}
                      height={boxHeight - 8}
                      rx={7}
                      fill="none"
                      stroke={isPortActive ? '#7a5b30' : '#44403c'}
                      strokeWidth={1}
                      opacity={0.75}
                    />

                    {/* Corner Brass Rivets */}
                    {[
                      [-boxWidth / 2 + 6, -boxHeight / 2 + 6],
                      [boxWidth / 2 - 6, -boxHeight / 2 + 6],
                      [-boxWidth / 2 + 6, boxHeight / 2 - 6],
                      [boxWidth / 2 - 6, boxHeight / 2 - 6],
                    ].map(([rx, ry], idx) => (
                      <circle
                        key={idx}
                        cx={rx}
                        cy={ry}
                        r={2.1}
                        fill={isPortActive ? '#d4a857' : '#57534e'}
                        stroke="#2b1e0c"
                        strokeWidth={0.6}
                      />
                    ))}

                    {/* High-Contrast Merchant Name Header Banner */}
                    <rect
                      x={-titleWidth / 2}
                      y={-boxHeight / 2 - 14}
                      width={titleWidth}
                      height={20}
                      rx={5}
                      fill="#0e0b08"
                      fillOpacity={0.96}
                      stroke={isPortActive ? '#c89d54' : '#57534e'}
                      strokeWidth={1.5}
                    />
                    <text
                      x={0}
                      y={-boxHeight / 2 + 0.5}
                      textAnchor="middle"
                      fill={isPortActive ? '#fde68a' : '#a8a29e'}
                      fontSize={12.5}
                      fontWeight={800}
                      letterSpacing="0.07em"
                      stroke="#090705"
                      strokeWidth={2.5}
                      paintOrder="stroke"
                    >
                      {city.name.toUpperCase()}
                    </text>

                    {spaces.map((spaceDef, spaceIndex) => {
                      const mKey = merchantSpaceKey(city.id, spaceIndex);
                      const spaceState = publicState.merchantSpaces[mKey];
                      const sx =
                        startSpacesX +
                        spaceIndex * (MERCHANT_SPACE_WIDTH + MERCHANT_SPACE_GAP);
                      const sy = -MERCHANT_SPACE_HEIGHT / 2;
                      const isValidTarget = validMerchantSpaceKeys.has(mKey);
                      const isClickable =
                        actionMode === 'SELL' &&
                        selectedSellTileKey !== null &&
                        spaceState !== undefined;

                      if (!spaceState) {
                        return (
                          <g
                            key={spaceIndex}
                            transform={`translate(${sx}, ${sy})`}
                          >
                            <rect
                              width={MERCHANT_SPACE_WIDTH}
                              height={MERCHANT_SPACE_HEIGHT}
                              rx={6}
                              fill="#100d0a"
                              stroke="#3f362d"
                              strokeWidth={1.2}
                              strokeDasharray="3 2.5"
                            />
                            <text
                              x={MERCHANT_SPACE_WIDTH / 2}
                              y={MERCHANT_SPACE_HEIGHT / 2 + 4.5}
                              textAnchor="middle"
                              fill="#78716c"
                              fontSize={12}
                              fontWeight={800}
                              letterSpacing="0.04em"
                            >
                              {spaceDef.minPlayers}P+
                            </text>
                          </g>
                        );
                      }

                      const accepted =
                        spaceState.tile?.acceptedIndustries ?? [];
                      let demandLabel = 'BLANK';
                      let demandColor = '#78716c';
                      let demandSize = 10.5;

                      if (accepted.length === 3) {
                        demandLabel = 'ANY';
                        demandColor = '#fde68a';
                        demandSize = 13;
                      } else if (accepted.length === 1) {
                        const style = SLOT_INDUSTRY_STYLE[accepted[0]];
                        demandLabel = style.label;
                        demandColor = style.color;
                        demandSize =
                          style.label.length >= 7
                            ? 10.2
                            : style.label.length >= 6
                              ? 11.2
                              : 12.8;
                      } else if (accepted.length > 1) {
                        demandLabel = accepted
                          .map((a) => SLOT_INDUSTRY_STYLE[a].shortLabel)
                          .join('/');
                        demandColor = '#f5f5f4';
                        demandSize = 10;
                      }

                      const bonusText = formatMerchantBonus(
                        spaceState.bonus,
                      ).toUpperCase();

                      return (
                        <g
                          key={spaceIndex}
                          transform={`translate(${sx}, ${sy})`}
                          onClick={() => {
                            if (isClickable) {
                              onMerchantSpaceClick(city.id, spaceIndex);
                            }
                          }}
                          onPointerEnter={() => {
                            if (isClickable) {
                              onHoverMerchantSpace?.({
                                merchantId: city.id,
                                spaceIndex,
                              });
                            }
                          }}
                          onPointerLeave={() => {
                            if (isClickable) {
                              onHoverMerchantSpace?.(null);
                            }
                          }}
                          className={isClickable ? 'cursor-pointer' : undefined}
                        >
                          <rect
                            width={MERCHANT_SPACE_WIDTH}
                            height={MERCHANT_SPACE_HEIGHT}
                            rx={6}
                            fill={isValidTarget ? '#064e3b' : '#241d16'}
                            stroke={isValidTarget ? '#10b981' : '#8a6b3e'}
                            strokeWidth={isValidTarget ? 2.6 : 1.5}
                            filter={
                              isValidTarget ? 'url(#valid-glow)' : undefined
                            }
                          />

                          {/* Demanded Goods Header */}
                          <text
                            x={MERCHANT_SPACE_WIDTH / 2}
                            y={17}
                            textAnchor="middle"
                            fill={isValidTarget ? '#ecfdf5' : demandColor}
                            fontSize={demandSize}
                            fontWeight={800}
                            letterSpacing="0.03em"
                            stroke="#090705"
                            strokeWidth={2.6}
                            paintOrder="stroke"
                          >
                            {demandLabel}
                          </text>

                          {/* Subtle Divider */}
                          <line
                            x1={6}
                            y1={22}
                            x2={MERCHANT_SPACE_WIDTH - 6}
                            y2={22}
                            stroke={isValidTarget ? '#34d399' : '#5e492c'}
                            strokeWidth={0.9}
                            opacity={0.75}
                          />

                          {/* Merchant Bonus Label */}
                          <text
                            x={MERCHANT_SPACE_WIDTH / 2}
                            y={35}
                            textAnchor="middle"
                            fill={isValidTarget ? '#d1fae5' : '#f3d499'}
                            fontSize={bonusText.length > 6 ? 9.4 : 10.6}
                            fontWeight={800}
                            letterSpacing="0.02em"
                            stroke="#090705"
                            strokeWidth={2.2}
                            paintOrder="stroke"
                          >
                            {bonusText}
                          </text>

                          {/* Enlarged Merchant Bonus Beer Barrel Badge */}
                          {spaceState.hasBeer ? (
                            <g transform="translate(6, 40.5)">
                              <rect
                                width={MERCHANT_SPACE_WIDTH - 12}
                                height={15}
                                rx={3.5}
                                fill="#451a03"
                                stroke="#fbbf24"
                                strokeWidth={1.2}
                              />
                              <ellipse
                                cx={9.5}
                                cy={7.5}
                                rx={3.6}
                                ry={4.2}
                                fill="#fbbf24"
                                stroke="#090705"
                                strokeWidth={0.5}
                              />
                              <text
                                x={31}
                                y={10.8}
                                textAnchor="middle"
                                fill="#fef3c7"
                                fontSize={9.2}
                                fontWeight={800}
                                letterSpacing="0.04em"
                              >
                                BEER
                              </text>
                            </g>
                          ) : (
                            <text
                              x={MERCHANT_SPACE_WIDTH / 2}
                              y={51}
                              textAnchor="middle"
                              fill="#57534e"
                              fontSize={8}
                              fontWeight={700}
                              letterSpacing="0.03em"
                            >
                              {accepted.length === 0 ? 'NO DEMAND' : 'USED'}
                            </text>
                          )}
                        </g>
                      );
                    })}
                  </g>
                );
              }

              // Standard City or Farm Brewery (Circular Node)
              const totalSlots = city.slots.length;
              const radius = getCityRadius(totalSlots);
              const regionColor = REGION_COLORS[city.region];
              const displayName = city.isFarmBrewery
                ? 'Farm Brewery'
                : city.name;

              const cityHasValidTarget = city.slots.some((slot) => {
                const sKey = tileKey(city.id, slot.index);
                return (
                  validBuildSlotKeys.has(sKey) || validSellTileKeys.has(sKey)
                );
              });

              const labelWidth = Math.max(76, displayName.length * 8 + 16);

              return (
                <g key={city.id} transform={`translate(${city.x}, ${city.y})`}>
                  {/* Circular City Node */}
                  <circle
                    r={radius}
                    fill="#16120e"
                    fillOpacity={0.95}
                    stroke={cityHasValidTarget ? '#10b981' : regionColor}
                    strokeOpacity={cityHasValidTarget ? 1 : 0.88}
                    strokeWidth={cityHasValidTarget ? 3 : 2.3}
                    filter={cityHasValidTarget ? 'url(#valid-glow)' : undefined}
                  />
                  <circle
                    r={radius - 4.5}
                    fill="none"
                    stroke="#3f3326"
                    strokeWidth={1.1}
                  />

                  {/* City Name Pill straddling top rim */}
                  <rect
                    x={-labelWidth / 2}
                    y={-radius - 13}
                    width={labelWidth}
                    height={18}
                    rx={4.5}
                    fill="#0c0a09"
                    fillOpacity={0.94}
                    stroke="#574632"
                    strokeWidth={1}
                  />
                  <text
                    x={0}
                    y={-radius}
                    textAnchor="middle"
                    fill="#f5f5f4"
                    fontSize={12}
                    fontWeight={700}
                    letterSpacing="0.02em"
                  >
                    {displayName}
                  </text>

                  {/* Industry Slot Badges */}
                  {city.slots.map((slot) => {
                    const sKey = tileKey(city.id, slot.index);
                    const placed = publicState.boardTiles[sKey];
                    const pos = getSlotPosition(slot.index, totalSlots);

                    const isBuildValid = validBuildSlotKeys.has(sKey);
                    const isSellValid = validSellTileKeys.has(sKey);
                    const isSellSelected = selectedSellTileKey === sKey;
                    const isValidTarget = isBuildValid || isSellValid;

                    const canClickSlot =
                      actionMode === 'BUILD' ||
                      (actionMode === 'SELL' && placed !== undefined);

                    const ownerPalette = placed
                      ? getPlayerPalette(placed.ownerId)
                      : null;

                    const slotFill = placed
                      ? placed.flipped
                        ? ownerPalette!.fill
                        : '#292524'
                      : isValidTarget
                        ? '#064e3b'
                        : '#120f0c';

                    const slotStroke = isSellSelected
                      ? '#facc15'
                      : isValidTarget
                        ? '#10b981'
                        : placed
                          ? ownerPalette!.stroke
                          : '#6b5e50';

                    return (
                      <g
                        key={slot.index}
                        transform={`translate(${pos.dx}, ${pos.dy})`}
                        onClick={() => {
                          if (canClickSlot) {
                            onSlotClick(city.id, slot.index);
                          }
                        }}
                        onPointerEnter={() => {
                          if (isValidTarget) {
                            onHoverSlot?.({
                              cityId: city.id,
                              slotIndex: slot.index,
                            });
                          }
                        }}
                        onPointerLeave={() => {
                          if (isValidTarget) {
                            onHoverSlot?.(null);
                          }
                        }}
                        className={canClickSlot ? 'cursor-pointer' : undefined}
                      >
                        <rect
                          width={SLOT_WIDTH}
                          height={SLOT_HEIGHT}
                          rx={5}
                          fill={slotFill}
                          stroke={slotStroke}
                          strokeWidth={
                            isValidTarget || isSellSelected ? 2.6 : 1.6
                          }
                          strokeDasharray={
                            placed && !placed.flipped ? '3 1.5' : undefined
                          }
                          filter={isValidTarget ? 'url(#valid-glow)' : undefined}
                        />

                        {placed ? (
                          <>
                            <text
                              x={SLOT_WIDTH / 2}
                              y={12.2}
                              textAnchor="middle"
                              fill="#ffffff"
                              fontSize={10}
                              fontWeight={800}
                              stroke="#090705"
                              strokeWidth={2.4}
                              paintOrder="stroke"
                            >
                              {SLOT_INDUSTRY_STYLE[placed.industryType].shortLabel}{' '}
                              L{placed.level}
                            </text>
                            {placed.flipped ? (
                              <text
                                x={SLOT_WIDTH / 2}
                                y={25.5}
                                textAnchor="middle"
                                fill="#fde68a"
                                fontSize={10.5}
                                fontWeight={800}
                                stroke="#090705"
                                strokeWidth={2.2}
                                paintOrder="stroke"
                              >
                                ★{TILE_BY_ID[placed.tileDefId]?.vp ?? ''} VP
                              </text>
                            ) : (
                              renderResourceBadge(placed)
                            )}
                          </>
                        ) : (
                          renderEmptySlotLabels(
                            slot.allowedIndustries,
                            isValidTarget,
                          )
                        )}
                      </g>
                    );
                  })}
                </g>
              );
            })}
          </g>

          {/* Live +X VP Route Preview Badges (shown only during NETWORK mode; pointerEvents="none" so route hit-area handles clicks without flicker) */}
          {actionMode === 'NETWORK' && (
            <g pointerEvents="none">
              {ROUTE_EDGES.map((edge) => {
                const isAvailableInEra = edge.eras.includes(era);
                const ownerId = activeBuiltLinks[edge.id];
                if (!isAvailableInEra || ownerId) return null;

                const isValidTarget = validNetworkEdgeIds.has(edge.id);
                const isPending = pendingNetworkEdgeIds.includes(edge.id);
                if (!isValidTarget && !isPending) return null;

                const mid = edgeMidpoint(edge);
                const routeVp = calculateRouteVp(publicState, edge.id);
                const label = `+${routeVp} VP`;
                const pillWidth = label.length >= 6 ? 58 : 52;
                const pillHeight = 22;

                return (
                  <g
                    key={`vp-${edge.id}`}
                    transform={`translate(${mid.x}, ${mid.y})`}
                    pointerEvents="none"
                  >
                    <rect
                      x={-pillWidth / 2}
                      y={-pillHeight / 2}
                      width={pillWidth}
                      height={pillHeight}
                      rx={11}
                      fill={isPending ? '#241c06' : '#081711'}
                      fillOpacity={0.95}
                      stroke={
                        isPending
                          ? '#facc15'
                          : routeVp > 0
                            ? '#fbbf24'
                            : '#34d399'
                      }
                      strokeWidth={isPending || routeVp > 0 ? 2.2 : 1.8}
                      filter="url(#valid-glow)"
                    />
                    <text
                      x={0}
                      y={4.2}
                      textAnchor="middle"
                      fill={
                        isPending
                          ? '#fef08a'
                          : routeVp > 0
                            ? '#fde68a'
                            : '#a7f3d0'
                      }
                      fontSize={11.5}
                      fontWeight={800}
                      letterSpacing="0.02em"
                      stroke="#090705"
                      strokeWidth={2.4}
                      paintOrder="stroke"
                    >
                      {label}
                    </text>
                  </g>
                );
              })}
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}
