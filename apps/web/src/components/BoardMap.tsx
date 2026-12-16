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
  onSlotClick: (cityId: CityId, slotIndex: number) => void;
  onEdgeClick: (edgeId: string) => void;
  onMerchantSpaceClick: (merchantId: CityId, spaceIndex: number) => void;
}

const SLOT_WIDTH = 26;
const SLOT_HEIGHT = 20;
const SLOT_GAP = 4;

function getCityRadius(totalSlots: number): number {
  if (totalSlots === 1) return 30;
  if (totalSlots === 2) return 40;
  return 48;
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

function renderCubeIndicators(tile: PlacedIndustryTile) {
  const items: { color: string; count: number }[] = [];
  if (tile.coalRemaining > 0) {
    items.push({ color: '#e4e4e7', count: tile.coalRemaining });
  }
  if (tile.ironRemaining > 0) {
    items.push({ color: '#fb923c', count: tile.ironRemaining });
  }
  if (tile.beerRemaining > 0) {
    items.push({ color: '#fbbf24', count: tile.beerRemaining });
  }
  if (items.length === 0) return null;

  const entry = items[0];
  const dots = Math.min(entry.count, 4);
  const totalWidth = dots * 4.5 - 1;
  const startX = (SLOT_WIDTH - totalWidth) / 2;

  return (
    <g transform={`translate(${startX}, 14.5)`}>
      {Array.from({ length: dots }).map((_, idx) => (
        <rect
          key={idx}
          x={idx * 4.5}
          y={0}
          width={3.5}
          height={3.5}
          rx={0.7}
          fill={entry.color}
          stroke="#0c0a09"
          strokeWidth={0.5}
        />
      ))}
    </g>
  );
}

function edgeMidpoint(edge: RouteEdge): { x: number; y: number } {
  const a = CITY_BY_ID[edge.cityA];
  const b = CITY_BY_ID[edge.cityB];
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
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
  onSlotClick,
  onEdgeClick,
  onMerchantSpaceClick,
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
              Mode: {actionMode} — glowing green targets are valid
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-stone-400">
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-emerald-400 shadow-[0_0_8px_#10b981]" />
            Valid Target
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-zinc-200" />
            Coal
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-orange-400" />
            Iron
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-amber-400" />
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

          {/* Route Edges */}
          <g>
            {ROUTE_EDGES.map((edge) => {
              const cityA = CITY_BY_ID[edge.cityA];
              const cityB = CITY_BY_ID[edge.cityB];
              const isAvailableInEra = edge.eras.includes(era);
              const ownerId = activeBuiltLinks[edge.id];
              const isValidTarget = validNetworkEdgeIds.has(edge.id);
              const isPending = pendingNetworkEdgeIds.includes(edge.id);

              const palette = ownerId ? getPlayerPalette(ownerId) : null;
              const strokeColor = isPending
                ? '#facc15'
                : isValidTarget
                  ? '#10b981'
                  : palette
                    ? palette.stroke
                    : isAvailableInEra
                      ? era === 'CANAL'
                        ? '#155e75'
                        : '#78716c'
                      : '#292524';

              const strokeWidth = ownerId
                ? 6
                : isValidTarget || isPending
                  ? 5.5
                  : isAvailableInEra
                    ? 3.2
                    : 1.6;

              const dashArray = ownerId
                ? undefined
                : isAvailableInEra
                  ? era === 'CANAL'
                    ? '9 5'
                    : '4 4'
                  : '2 7';

              const mid = edgeMidpoint(edge);
              const canClick =
                actionMode === 'NETWORK' && isAvailableInEra && !ownerId;

              return (
                <g
                  key={edge.id}
                  onClick={() => {
                    if (canClick) onEdgeClick(edge.id);
                  }}
                  className={canClick ? 'cursor-pointer' : undefined}
                >
                  {/* Wide transparent hit area for easy route clicking */}
                  {canClick && (
                    <line
                      x1={cityA.x}
                      y1={cityA.y}
                      x2={cityB.x}
                      y2={cityB.y}
                      stroke="transparent"
                      strokeWidth={24}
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
                      strokeWidth={11}
                      strokeOpacity={0.34}
                      filter="url(#valid-glow)"
                    />
                  )}

                  <line
                    x1={cityA.x}
                    y1={cityA.y}
                    x2={cityB.x}
                    y2={cityB.y}
                    stroke={strokeColor}
                    strokeWidth={strokeWidth}
                    strokeDasharray={dashArray}
                    strokeLinecap="round"
                    opacity={isAvailableInEra || ownerId ? 0.95 : 0.35}
                  />

                  {/* Midpoint indicator for built links or valid network targets */}
                  {(ownerId || isValidTarget || isPending) && (
                    <g transform={`translate(${mid.x}, ${mid.y})`}>
                      <circle
                        r={6.5}
                        fill={
                          isPending
                            ? '#facc15'
                            : isValidTarget
                              ? '#10b981'
                              : '#0c0a09'
                        }
                        stroke={
                          isPending
                            ? '#fef08a'
                            : isValidTarget
                              ? '#6ee7b7'
                              : palette?.stroke ?? '#57534e'
                        }
                        strokeWidth={2}
                      />
                    </g>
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
                            <g transform="translate(17, 31)">
                              <rect
                                width={8}
                                height={7}
                                rx={1.5}
                                fill="#fbbf24"
                                stroke="#0c0a09"
                                strokeWidth={0.7}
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
                        className={canClickSlot ? 'cursor-pointer' : undefined}
                      >
                        <rect
                          width={SLOT_WIDTH}
                          height={SLOT_HEIGHT}
                          rx={4}
                          fill={slotFill}
                          stroke={slotStroke}
                          strokeWidth={
                            isValidTarget || isSellSelected ? 2.2 : 1.4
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
                              fontSize={8}
                              fontWeight={700}
                            >
                              {INDUSTRY_META[placed.industryType].short}
                              {placed.level}
                            </text>
                            {placed.flipped ? (
                              <text
                                x={SLOT_WIDTH / 2}
                                y={17}
                                textAnchor="middle"
                                fill="#fde68a"
                                fontSize={7.5}
                                fontWeight={700}
                              >
                                ★{TILE_BY_ID[placed.tileDefId]?.vp ?? ''}
                              </text>
                            ) : (
                              renderCubeIndicators(placed)
                            )}
                          </>
                        ) : (
                          <text
                            x={SLOT_WIDTH / 2}
                            y={12.5}
                            textAnchor="middle"
                            fill={isValidTarget ? '#a7f3d0' : '#78716c'}
                            fontSize={7}
                            fontWeight={600}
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
