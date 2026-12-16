import {
  CITIES,
  CITY_BY_ID,
  ROUTE_EDGES,
  TILE_BY_ID,
  merchantSpaceKey,
  tileKey,
  type CityId,
  type IndustryType,
  type PlacedIndustryTile,
  type PublicGameState,
  type RouteEdge,
} from '@brass-clone/engine';
import type { ActionPreview } from '../actionPreview';
import {
  INDUSTRY_META,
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

const SLOT_WIDTH = 30;
const SLOT_HEIGHT = 23;
const SLOT_GAP = 4;

function getCityRadius(totalSlots: number): number {
  if (totalSlots === 1) return 32;
  if (totalSlots === 2) return 43;
  return 52;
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
    border = '#d4d4d8';
    textFill = '#fafafa';
    count = tile.coalRemaining;
    iconKind = 'cube';
  } else if (tile.ironRemaining > 0) {
    fill = '#431407';
    border = '#fb923c';
    textFill = '#fed7aa';
    count = tile.ironRemaining;
    iconKind = 'cube';
  } else if (tile.beerRemaining > 0) {
    fill = '#451a03';
    border = '#fbbf24';
    textFill = '#fde68a';
    count = tile.beerRemaining;
    iconKind = 'barrel';
  }

  if (count === 0) return null;

  const badgeWidth = 22;
  const badgeHeight = 10;
  const bx = (SLOT_WIDTH - badgeWidth) / 2;
  const by = 11.5;

  return (
    <g transform={`translate(${bx}, ${by})`}>
      <rect
        width={badgeWidth}
        height={badgeHeight}
        rx={2.5}
        fill={fill}
        stroke={border}
        strokeWidth={0.85}
      />
      {iconKind === 'cube' ? (
        <rect
          x={2.5}
          y={2.5}
          width={5}
          height={5}
          rx={0.9}
          fill={border}
          stroke="#09090b"
          strokeWidth={0.4}
        />
      ) : (
        <ellipse
          cx={5}
          cy={5}
          rx={2.7}
          ry={3.1}
          fill={border}
          stroke="#09090b"
          strokeWidth={0.4}
        />
      )}
      <text
        x={15}
        y={7.8}
        textAnchor="middle"
        fill={textFill}
        fontSize={7.8}
        fontWeight={800}
      >
        {count}
      </text>
    </g>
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

function formatAllowedShort(industries: IndustryType[]): string {
  return industries.map((i) => INDUSTRY_META[i].short).join('/');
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
          <div className="pointer-events-none absolute top-3 left-3 z-20 max-w-sm rounded-xl border border-emerald-500/50 bg-stone-950/92 px-3.5 py-2.5 text-xs shadow-2xl backdrop-blur-sm">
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
          viewBox="0 0 1360 1320"
          className="h-full max-h-[720px] w-full select-none"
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
            <pattern
              id="grid-dots"
              width="36"
              height="36"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="1" cy="1" r="1" fill="#292524" />
            </pattern>
          </defs>

          {/* Subtle Blueprint Background */}
          <rect width="1360" height="1320" fill="url(#grid-dots)" opacity={0.65} />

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
                  onMouseEnter={() => {
                    if (canClick) onHoverEdge?.(edge.id);
                  }}
                  onMouseLeave={() => {
                    if (canClick) onHoverEdge?.(null);
                  }}
                  className={canClick ? 'cursor-pointer' : undefined}
                >
                  {/* Wide transparent hit area for easy route clicking/hovering */}
                  {canClick && (
                    <line
                      x1={cityA.x}
                      y1={cityA.y}
                      x2={cityB.x}
                      y2={cityB.y}
                      stroke="transparent"
                      strokeWidth={26}
                    />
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
                      {(isValidTarget || isPending) && (
                        <g transform={`translate(${mid.x}, ${mid.y})`}>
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
                const boxWidth = spaces.length * 46 + 14;
                const boxHeight = 56;

                return (
                  <g
                    key={city.id}
                    transform={`translate(${city.x}, ${city.y})`}
                  >
                    <rect
                      x={-boxWidth / 2}
                      y={-boxHeight / 2}
                      width={boxWidth}
                      height={boxHeight}
                      rx={10}
                      fill="#1c1917"
                      stroke="#78716c"
                      strokeWidth={1.8}
                    />
                    <rect
                      x={-48}
                      y={-boxHeight / 2 - 20}
                      width={96}
                      height={16}
                      rx={4}
                      fill="#0c0a09"
                      fillOpacity={0.9}
                    />
                    <text
                      x={0}
                      y={-boxHeight / 2 - 8}
                      textAnchor="middle"
                      fill="#d6d3d1"
                      fontSize={11.5}
                      fontWeight={700}
                      letterSpacing="0.05em"
                    >
                      {city.name.toUpperCase()}
                    </text>

                    {spaces.map((spaceDef, spaceIndex) => {
                      const mKey = merchantSpaceKey(city.id, spaceIndex);
                      const spaceState = publicState.merchantSpaces[mKey];
                      const sx = -boxWidth / 2 + 7 + spaceIndex * 46;
                      const sy = -boxHeight / 2 + 7;
                      const isValidTarget = validMerchantSpaceKeys.has(mKey);
                      const isClickable =
                        actionMode === 'SELL' &&
                        selectedSellTileKey !== null &&
                        spaceState !== undefined;

                      if (!spaceState) {
                        return (
                          <g key={spaceIndex} transform={`translate(${sx}, ${sy})`}>
                            <rect
                              width={42}
                              height={42}
                              rx={6}
                              fill="#0c0a09"
                              stroke="#292524"
                              strokeDasharray="2 2"
                            />
                            <text
                              x={21}
                              y={25}
                              textAnchor="middle"
                              fill="#57534e"
                              fontSize={10}
                            >
                              {spaceDef.minPlayers}P+
                            </text>
                          </g>
                        );
                      }

                      const accepted =
                        spaceState.tile?.acceptedIndustries ?? [];
                      const acceptedLabel =
                        accepted.length === 0
                          ? '—'
                          : accepted.length === 3
                            ? 'ANY'
                            : accepted
                                .map((a) => INDUSTRY_META[a].short)
                                .join('/');

                      return (
                        <g
                          key={spaceIndex}
                          transform={`translate(${sx}, ${sy})`}
                          onClick={() => {
                            if (isClickable) {
                              onMerchantSpaceClick(city.id, spaceIndex);
                            }
                          }}
                          onMouseEnter={() => {
                            if (isClickable) {
                              onHoverMerchantSpace?.({
                                merchantId: city.id,
                                spaceIndex,
                              });
                            }
                          }}
                          onMouseLeave={() => {
                            if (isClickable) {
                              onHoverMerchantSpace?.(null);
                            }
                          }}
                          className={isClickable ? 'cursor-pointer' : undefined}
                        >
                          <rect
                            width={42}
                            height={42}
                            rx={6}
                            fill={isValidTarget ? '#064e3b' : '#292524'}
                            stroke={isValidTarget ? '#10b981' : '#57534e'}
                            strokeWidth={isValidTarget ? 2.4 : 1.2}
                            filter={isValidTarget ? 'url(#valid-glow)' : undefined}
                          />
                          <text
                            x={21}
                            y={14}
                            textAnchor="middle"
                            fill="#f5f5f4"
                            fontSize={9.5}
                            fontWeight={700}
                          >
                            {acceptedLabel}
                          </text>
                          <text
                            x={21}
                            y={27}
                            textAnchor="middle"
                            fill="#a8a29e"
                            fontSize={8.5}
                          >
                            {formatMerchantBonus(spaceState.bonus)}
                          </text>
                          {spaceState.hasBeer && (
                            <g transform="translate(15.5, 30)">
                              <rect
                                width={11}
                                height={9}
                                rx={2}
                                fill="#451a03"
                                stroke="#fbbf24"
                                strokeWidth={0.9}
                              />
                              <ellipse
                                cx={5.5}
                                cy={4.5}
                                rx={3.1}
                                ry={3.2}
                                fill="#fbbf24"
                              />
                            </g>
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

              const labelWidth = Math.max(66, displayName.length * 7.2 + 12);

              return (
                <g key={city.id} transform={`translate(${city.x}, ${city.y})`}>
                  {/* Circular City Node */}
                  <circle
                    r={radius}
                    fill="#181512"
                    stroke={cityHasValidTarget ? '#10b981' : regionColor}
                    strokeOpacity={cityHasValidTarget ? 1 : 0.78}
                    strokeWidth={cityHasValidTarget ? 2.8 : 2}
                    filter={cityHasValidTarget ? 'url(#valid-glow)' : undefined}
                  />
                  <circle
                    r={radius - 4}
                    fill="none"
                    stroke="#292524"
                    strokeWidth={1}
                  />

                  {/* City Name Pill above circle */}
                  <rect
                    x={-labelWidth / 2}
                    y={-radius - 21}
                    width={labelWidth}
                    height={16}
                    rx={4}
                    fill="#0c0a09"
                    fillOpacity={0.9}
                    stroke="#292524"
                    strokeWidth={0.8}
                  />
                  <text
                    x={0}
                    y={-radius - 9}
                    textAnchor="middle"
                    fill="#e7e5e4"
                    fontSize={11}
                    fontWeight={600}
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
                        : '#0c0a09';

                    const slotStroke = isSellSelected
                      ? '#facc15'
                      : isValidTarget
                        ? '#10b981'
                        : placed
                          ? ownerPalette!.stroke
                          : '#44403c';

                    return (
                      <g
                        key={slot.index}
                        transform={`translate(${pos.dx}, ${pos.dy})`}
                        onClick={() => {
                          if (canClickSlot) {
                            onSlotClick(city.id, slot.index);
                          }
                        }}
                        onMouseEnter={() => {
                          if (isValidTarget) {
                            onHoverSlot?.({
                              cityId: city.id,
                              slotIndex: slot.index,
                            });
                          }
                        }}
                        onMouseLeave={() => {
                          if (isValidTarget) {
                            onHoverSlot?.(null);
                          }
                        }}
                        className={canClickSlot ? 'cursor-pointer' : undefined}
                      >
                        <rect
                          width={SLOT_WIDTH}
                          height={SLOT_HEIGHT}
                          rx={4.5}
                          fill={slotFill}
                          stroke={slotStroke}
                          strokeWidth={
                            isValidTarget || isSellSelected ? 2.4 : 1.5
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
                              y={9.5}
                              textAnchor="middle"
                              fill="#fafaf9"
                              fontSize={8.2}
                              fontWeight={800}
                            >
                              {INDUSTRY_META[placed.industryType].short}
                              {placed.level}
                            </text>
                            {placed.flipped ? (
                              <text
                                x={SLOT_WIDTH / 2}
                                y={19}
                                textAnchor="middle"
                                fill="#fde68a"
                                fontSize={8}
                                fontWeight={800}
                              >
                                ★{TILE_BY_ID[placed.tileDefId]?.vp ?? ''}
                              </text>
                            ) : (
                              renderResourceBadge(placed)
                            )}
                          </>
                        ) : (
                          <text
                            x={SLOT_WIDTH / 2}
                            y={14}
                            textAnchor="middle"
                            fill={isValidTarget ? '#a7f3d0' : '#78716c'}
                            fontSize={7.2}
                            fontWeight={700}
                          >
                            {formatAllowedShort(slot.allowedIndustries)}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </g>
              );
            })}
          </g>
        </svg>
      </div>
    </div>
  );
}
