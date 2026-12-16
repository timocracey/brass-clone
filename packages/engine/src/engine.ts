import {
  ALL_INDUSTRY_TYPES,
  CITIES,
  CITY_BY_ID,
  EDGE_BY_ID,
  MERCHANT_TILES,
  ROUTE_EDGES,
  TILE_BY_ID,
  createDeckForPlayerCount,
  createInitialCoalMarket,
  createInitialIronMarket,
  createInitialPlayerMat,
  createWildIndustryStack,
  createWildLocationStack,
  getHighestSpaceForIncomeLevel,
  getIncomeLevelFromSpaces,
  getRoundsPerEra,
} from './data.js';
import {
  consumeBeer,
  consumeCoal,
  consumeIron,
  getActiveMerchantIds,
  getPersonalNetwork,
  hasBoardPresence,
  isConnected,
  isConnectedToAnyMerchant,
  listAvailableBeerSources,
  merchantSpaceKey,
  parseTileKey,
  sellToMarket,
  tileKey,
  totalCubesInMarket,
} from './network.js';
import type {
  BeerSource,
  Card,
  CityId,
  EraScoreSummary,
  GameAction,
  GameState,
  IndustryTileDef,
  IndustryType,
  MerchantBonus,
  MerchantSpaceState,
  PlacedIndustryTile,
  PlayerColor,
  PlayerEraScoreBreakdown,
  PlayerState,
  PublicGameState,
  SellTarget,
} from './types.js';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(items: readonly T[], seed: number): { result: T[]; nextSeed: number } {
  const arr = [...items];
  const rand = mulberry32(seed);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  const nextSeed = Math.floor(rand() * 0xffffffff) >>> 0;
  return { result: arr, nextSeed };
}

function getPlayer(state: GameState, playerId: string): PlayerState {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) {
    throw new Error(`Unknown player: ${playerId}`);
  }
  return player;
}

function updatePlayer(
  players: PlayerState[],
  playerId: string,
  updater: (p: PlayerState) => PlayerState,
): PlayerState[] {
  return players.map((p) => (p.id === playerId ? updater(p) : p));
}

export const PLAYER_COLORS: readonly PlayerColor[] = [
  'RED',
  'YELLOW',
  'PURPLE',
  'TEAL',
] as const;

export interface CreateInitialGameOptions {
  /** Whether to randomize initial turn order using the RNG seed (default: true). */
  randomizeTurnOrder?: boolean;
}

export function createInitialGame(
  playerNames: string[],
  seed = 1,
  options: CreateInitialGameOptions = {},
): GameState {
  if (playerNames.length < 2 || playerNames.length > 4) {
    throw new Error('Iron & Canal requires 2 to 4 players.');
  }
  const trimmed = playerNames.map((n) => n.trim());
  if (trimmed.some((n) => n.length === 0)) {
    throw new Error('Player names must be non-empty.');
  }

  const playerCount = playerNames.length as 2 | 3 | 4;
  const randomizeTurnOrder = options.randomizeTurnOrder ?? true;

  const { result: shuffledDeck, nextSeed: seedAfterDeck } = shuffleWithRng(
    createDeckForPlayerCount(playerCount),
    seed,
  );

  const eligibleMerchants = MERCHANT_TILES.filter(
    (t) => t.minPlayers <= playerCount,
  );
  const { result: shuffledMerchants, nextSeed: seedAfterMerchants } =
    shuffleWithRng(eligibleMerchants, seedAfterDeck);

  let deckCursor = 0;
  const players: PlayerState[] = trimmed.map((name, idx) => {
    const hand = shuffledDeck.slice(deckCursor, deckCursor + 8);
    deckCursor += 8;
    const discard = shuffledDeck.slice(deckCursor, deckCursor + 1);
    deckCursor += 1;

    return {
      id: `player_${idx + 1}`,
      name,
      color: PLAYER_COLORS[idx],
      money: 17,
      incomeSpaces: 10,
      vp: 0,
      moneySpentThisRound: 0,
      hand,
      discard,
      mat: createInitialPlayerMat(),
    };
  });

  const baseTurnOrder = players.map((p) => p.id);
  const { result: turnOrder, nextSeed: finalSeed } = randomizeTurnOrder
    ? shuffleWithRng(baseTurnOrder, seedAfterMerchants)
    : { result: baseTurnOrder, nextSeed: seedAfterMerchants };

  const drawDeck = shuffledDeck.slice(deckCursor);

  const merchantSpaces: Record<string, MerchantSpaceState> = {};
  let merchantIdx = 0;
  for (const city of CITIES) {
    if (!city.isMerchant || !city.merchantSpaces) continue;
    city.merchantSpaces.forEach((spaceDef, spaceIndex) => {
      if (spaceDef.minPlayers > playerCount) return;
      const tile = shuffledMerchants[merchantIdx++] ?? null;
      const key = merchantSpaceKey(city.id, spaceIndex);
      merchantSpaces[key] = {
        merchantId: city.id,
        spaceIndex,
        tile,
        hasBeer: tile !== null && tile.acceptedIndustries.length > 0,
        bonus: spaceDef.bonus,
      };
    });
  }

  return {
    seed: finalSeed,
    era: 'CANAL',
    phase: 'ACTIVE',
    round: 1,
    maxRounds: getRoundsPerEra(playerCount),
    turnOrder,
    currentTurnIndex: 0,
    actionsRemainingThisTurn: 1,
    players,
    drawDeck,
    wildLocationStack: createWildLocationStack(playerCount),
    wildIndustryStack: createWildIndustryStack(playerCount),
    boardTiles: {},
    merchantSpaces,
    builtLinks: {
      CANAL: {},
      RAIL: {},
    },
    coalMarket: createInitialCoalMarket(),
    ironMarket: createInitialIronMarket(),
    eraSummaries: [],
    pendingFreeDevelop: null,
    winners: [],
  };
}

function getLowestTileOnMat(
  player: PlayerState,
  industryType: IndustryType,
): IndustryTileDef | undefined {
  return player.mat[industryType][0];
}

function removeLowestTileFromMat(
  player: PlayerState,
  industryType: IndustryType,
): { player: PlayerState; tile: IndustryTileDef } {
  const [tile, ...rest] = player.mat[industryType];
  if (!tile) {
    throw new Error(`No ${industryType} tiles remaining on player mat.`);
  }
  return {
    player: {
      ...player,
      mat: {
        ...player.mat,
        [industryType]: rest,
      },
    },
    tile,
  };
}

function totalBoardCubesForIndustry(
  state: GameState,
  industryType: 'COAL_MINE' | 'IRON_WORKS',
): number {
  let total = 0;
  for (const tile of Object.values(state.boardTiles)) {
    if (tile.industryType !== industryType || tile.flipped) continue;
    total +=
      industryType === 'COAL_MINE' ? tile.coalRemaining : tile.ironRemaining;
  }
  return total;
}

function cardAllowsBuild(
  state: GameState,
  playerId: string,
  card: Card,
  cityId: CityId,
  industryType: IndustryType,
): string | null {
  const city = CITY_BY_ID[cityId];
  if (!city || city.isMerchant) {
    return `Cannot build industry in invalid or merchant city ${cityId}`;
  }

  if (card.kind === 'LOCATION') {
    if (card.cityId !== cityId) {
      return `Location card ${card.cityId} cannot build in ${cityId}`;
    }
    return null;
  }

  if (card.kind === 'WILD_LOCATION') {
    return null;
  }

  const network = getPersonalNetwork(state, playerId);
  if (!network.includes(cityId)) {
    return `City ${cityId} is not in ${playerId}'s personal network`;
  }

  if (card.kind === 'INDUSTRY') {
    if (!card.industries.includes(industryType)) {
      return `Industry card [${card.industries.join(', ')}] cannot build ${industryType}`;
    }
    return null;
  }

  // WILD_INDUSTRY allows any industry in personal network
  return null;
}

function tryExecuteBuild(
  state: GameState,
  action: Extract<GameAction, { type: 'BUILD' }>,
): { ok: true; state: GameState } | { ok: false; reason: string } {
  const { playerId, cardId, cityId, slotIndex, industryType } = action;
  const player = getPlayer(state, playerId);
  const card = player.hand.find((c) => c.id === cardId);
  if (!card) {
    return { ok: false, reason: `Card ${cardId} not in hand` };
  }

  const cardErr = cardAllowsBuild(state, playerId, card, cityId, industryType);
  if (cardErr) return { ok: false, reason: cardErr };

  const city = CITY_BY_ID[cityId];
  const slot = city.slots[slotIndex];
  if (!slot) {
    return { ok: false, reason: `Invalid slot index ${slotIndex} in ${cityId}` };
  }
  if (!slot.allowedIndustries.includes(industryType)) {
    return {
      ok: false,
      reason: `Slot ${slotIndex} in ${cityId} does not allow ${industryType}`,
    };
  }

  const nextTileDef = getLowestTileOnMat(player, industryType);
  if (!nextTileDef) {
    return {
      ok: false,
      reason: `No ${industryType} tiles remaining on mat`,
    };
  }

  if (nextTileDef.eraRestriction === 'RAIL_ONLY' && state.era !== 'RAIL') {
    return {
      ok: false,
      reason: `${nextTileDef.id} can only be built in RAIL era`,
    };
  }
  if (nextTileDef.eraRestriction === 'CANAL_ONLY' && state.era !== 'CANAL') {
    return {
      ok: false,
      reason: `${nextTileDef.id} can only be built in CANAL era`,
    };
  }

  const targetKey = tileKey(cityId, slotIndex);
  const existingTile = state.boardTiles[targetKey];

  if (existingTile) {
    if (existingTile.industryType !== industryType) {
      return {
        ok: false,
        reason: `Cannot overbuild ${existingTile.industryType} with ${industryType}`,
      };
    }
    if (nextTileDef.level <= existingTile.level) {
      return {
        ok: false,
        reason: `Overbuild requires strictly higher level (${nextTileDef.level} <= ${existingTile.level})`,
      };
    }
    if (existingTile.ownerId !== playerId) {
      if (industryType !== 'COAL_MINE' && industryType !== 'IRON_WORKS') {
        return {
          ok: false,
          reason: `Cannot overbuild opponent's ${industryType}`,
        };
      }
      const boardCubes = totalBoardCubesForIndustry(state, industryType);
      const marketCubes =
        industryType === 'COAL_MINE'
          ? totalCubesInMarket(state.coalMarket)
          : totalCubesInMarket(state.ironMarket);
      if (boardCubes > 0 || marketCubes > 0) {
        return {
          ok: false,
          reason: `Cannot overbuild opponent's ${industryType} while cubes remain on board or market`,
        };
      }
    }
  } else if (state.era === 'CANAL') {
    const alreadyInCity = Object.entries(state.boardTiles).some(([k, t]) => {
      const parsed = parseTileKey(k);
      return parsed.cityId === cityId && t.ownerId === playerId;
    });
    if (alreadyInCity) {
      return {
        ok: false,
        reason: `Cannot build more than one tile in ${cityId} during CANAL era`,
      };
    }
  }

  // Consume required Coal and Iron
  let workingState = state;
  let resourceCost = 0;

  if (nextTileDef.coalRequired > 0) {
    const coalRes = consumeCoal(workingState, [cityId], nextTileDef.coalRequired);
    if (!coalRes.ok) return coalRes;
    workingState = coalRes.state;
    resourceCost += coalRes.cost;
  }

  if (nextTileDef.ironRequired > 0) {
    const ironRes = consumeIron(workingState, nextTileDef.ironRequired);
    if (!ironRes.ok) return ironRes;
    workingState = ironRes.state;
    resourceCost += ironRes.cost;
  }

  const totalCost = nextTileDef.cost + resourceCost;
  const updatedPlayerAfterResources = getPlayer(workingState, playerId);
  if (updatedPlayerAfterResources.money < totalCost) {
    return {
      ok: false,
      reason: `Insufficient funds: need £${totalCost}, have £${updatedPlayerAfterResources.money}`,
    };
  }

  // Deduct money, remove tile from mat, place tile on board
  const { player: playerWithRemovedMat } = removeLowestTileFromMat(
    updatedPlayerAfterResources,
    industryType,
  );

  let nextMoney = playerWithRemovedMat.money - totalCost;
  let nextIncomeSpaces = playerWithRemovedMat.incomeSpaces;
  const nextSpent = playerWithRemovedMat.moneySpentThisRound + totalCost;

  let coalRemaining = nextTileDef.coalProduced;
  let ironRemaining = nextTileDef.ironProduced;
  const beerRemaining =
    workingState.era === 'CANAL'
      ? nextTileDef.beerProducedCanal
      : nextTileDef.beerProducedRail;
  let flipped = false;
  let nextCoalMarket = workingState.coalMarket;
  let nextIronMarket = workingState.ironMarket;

  if (
    industryType === 'COAL_MINE' &&
    coalRemaining > 0 &&
    isConnectedToAnyMerchant(workingState, [cityId])
  ) {
    const sold = sellToMarket(nextCoalMarket, coalRemaining);
    nextCoalMarket = sold.track;
    coalRemaining -= sold.soldCount;
    nextMoney += sold.revenue;
    if (coalRemaining === 0) {
      flipped = true;
      nextIncomeSpaces = Math.min(
        99,
        nextIncomeSpaces + nextTileDef.incomeSpaces,
      );
    }
  }

  if (industryType === 'IRON_WORKS' && ironRemaining > 0) {
    const sold = sellToMarket(nextIronMarket, ironRemaining);
    nextIronMarket = sold.track;
    ironRemaining -= sold.soldCount;
    nextMoney += sold.revenue;
    if (ironRemaining === 0) {
      flipped = true;
      nextIncomeSpaces = Math.min(
        99,
        nextIncomeSpaces + nextTileDef.incomeSpaces,
      );
    }
  }

  const placedTile: PlacedIndustryTile = {
    tileDefId: nextTileDef.id,
    ownerId: playerId,
    industryType,
    level: nextTileDef.level,
    flipped,
    coalRemaining,
    ironRemaining,
    beerRemaining,
    builtEra: workingState.era,
  };

  const nextPlayers = updatePlayer(workingState.players, playerId, () => ({
    ...playerWithRemovedMat,
    money: nextMoney,
    incomeSpaces: nextIncomeSpaces,
    moneySpentThisRound: nextSpent,
  }));

  return {
    ok: true,
    state: {
      ...workingState,
      players: nextPlayers,
      boardTiles: {
        ...workingState.boardTiles,
        [targetKey]: placedTile,
      },
      coalMarket: nextCoalMarket,
      ironMarket: nextIronMarket,
    },
  };
}

function tryExecuteNetwork(
  state: GameState,
  action: Extract<GameAction, { type: 'NETWORK' }>,
): { ok: true; state: GameState } | { ok: false; reason: string } {
  const { playerId, cardId, edgeIds, beerSource } = action;
  const player = getPlayer(state, playerId);
  if (!player.hand.some((c) => c.id === cardId)) {
    return { ok: false, reason: `Card ${cardId} not in hand` };
  }

  if (state.era === 'CANAL' && edgeIds.length !== 1) {
    return {
      ok: false,
      reason: 'CANAL era NETWORK action can only place 1 link',
    };
  }
  if (edgeIds.length < 1 || edgeIds.length > 2) {
    return { ok: false, reason: 'NETWORK must specify 1 or 2 edges' };
  }
  if (edgeIds.length === 2 && edgeIds[0] === edgeIds[1]) {
    return { ok: false, reason: 'Cannot build the same edge twice' };
  }

  let workingState = state;
  let totalResourceCost = 0;
  const baseMoneyCost =
    state.era === 'CANAL' ? 3 : edgeIds.length === 1 ? 5 : 15;

  for (let i = 0; i < edgeIds.length; i++) {
    const edgeId = edgeIds[i];
    const edge = EDGE_BY_ID[edgeId];
    if (!edge) {
      return { ok: false, reason: `Unknown edge ${edgeId}` };
    }
    if (!edge.eras.includes(workingState.era)) {
      return {
        ok: false,
        reason: `Edge ${edgeId} is not available in ${workingState.era} era`,
      };
    }
    if (workingState.builtLinks[workingState.era][edgeId]) {
      return { ok: false, reason: `Edge ${edgeId} is already built` };
    }

    const network = getPersonalNetwork(workingState, playerId);
    const hasPresence = network.length > 0;
    if (
      hasPresence &&
      !network.includes(edge.cityA) &&
      !network.includes(edge.cityB)
    ) {
      return {
        ok: false,
        reason: `Edge ${edgeId} is not adjacent to ${playerId}'s personal network`,
      };
    }

    if (workingState.era === 'RAIL') {
      const coalRes = consumeCoal(workingState, [edge.cityA, edge.cityB], 1);
      if (!coalRes.ok) return coalRes;
      workingState = coalRes.state;
      totalResourceCost += coalRes.cost;

      if (i === 1) {
        const beerRes = consumeBeer(
          workingState,
          playerId,
          [edge.cityA, edge.cityB],
          1,
          beerSource ? [beerSource] : undefined,
        );
        if (!beerRes.ok) return beerRes;
        workingState = beerRes.state;
      }
    }

    workingState = {
      ...workingState,
      builtLinks: {
        ...workingState.builtLinks,
        [workingState.era]: {
          ...workingState.builtLinks[workingState.era],
          [edgeId]: playerId,
        },
      },
    };
  }

  const totalCost = baseMoneyCost + totalResourceCost;
  const updatedPlayer = getPlayer(workingState, playerId);
  if (updatedPlayer.money < totalCost) {
    return {
      ok: false,
      reason: `Insufficient funds: need £${totalCost}, have £${updatedPlayer.money}`,
    };
  }

  return {
    ok: true,
    state: {
      ...workingState,
      players: updatePlayer(workingState.players, playerId, (p) => ({
        ...p,
        money: p.money - totalCost,
        moneySpentThisRound: p.moneySpentThisRound + totalCost,
      })),
    },
  };
}

function tryExecuteDevelop(
  state: GameState,
  action: Extract<GameAction, { type: 'DEVELOP' }>,
): { ok: true; state: GameState } | { ok: false; reason: string } {
  const { playerId, cardId, industries } = action;
  const player = getPlayer(state, playerId);
  if (!player.hand.some((c) => c.id === cardId)) {
    return { ok: false, reason: `Card ${cardId} not in hand` };
  }
  if (industries.length < 1 || industries.length > 2) {
    return { ok: false, reason: 'DEVELOP must specify 1 or 2 industries' };
  }

  let workingState = state;
  let ironCost = 0;

  for (const industryType of industries) {
    const p = getPlayer(workingState, playerId);
    const tile = getLowestTileOnMat(p, industryType);
    if (!tile) {
      return {
        ok: false,
        reason: `No ${industryType} tiles remaining to develop`,
      };
    }
    if (tile.cannotDevelop) {
      return {
        ok: false,
        reason: `Tile ${tile.id} cannot be removed by DEVELOP`,
      };
    }

    const ironRes = consumeIron(workingState, 1);
    if (!ironRes.ok) return ironRes;
    workingState = ironRes.state;
    ironCost += ironRes.cost;

    const { player: updatedP } = removeLowestTileFromMat(
      getPlayer(workingState, playerId),
      industryType,
    );
    workingState = {
      ...workingState,
      players: updatePlayer(workingState.players, playerId, () => updatedP),
    };
  }

  const finalPlayer = getPlayer(workingState, playerId);
  if (finalPlayer.money < ironCost) {
    return {
      ok: false,
      reason: `Insufficient funds for iron: need £${ironCost}, have £${finalPlayer.money}`,
    };
  }

  return {
    ok: true,
    state: {
      ...workingState,
      players: updatePlayer(workingState.players, playerId, (p) => ({
        ...p,
        money: p.money - ironCost,
        moneySpentThisRound: p.moneySpentThisRound + ironCost,
      })),
    },
  };
}

function hasDevelopableTile(player: PlayerState): boolean {
  return ALL_INDUSTRY_TYPES.some((ind) => {
    const lowest = getLowestTileOnMat(player, ind);
    return lowest !== undefined && !lowest.cannotDevelop;
  });
}

function applyMerchantBonus(
  state: GameState,
  playerId: string,
  bonus: MerchantBonus,
  merchantId: CityId,
  freeDevelopIndustry?: IndustryType,
): GameState {
  if (bonus === 'MONEY_5') {
    return {
      ...state,
      players: updatePlayer(state.players, playerId, (p) => ({
        ...p,
        money: p.money + 5,
      })),
    };
  }
  if (bonus === 'VP_3') {
    return {
      ...state,
      players: updatePlayer(state.players, playerId, (p) => ({
        ...p,
        vp: p.vp + 3,
      })),
    };
  }
  if (bonus === 'VP_4') {
    return {
      ...state,
      players: updatePlayer(state.players, playerId, (p) => ({
        ...p,
        vp: p.vp + 4,
      })),
    };
  }
  if (bonus === 'INCOME_2') {
    return {
      ...state,
      players: updatePlayer(state.players, playerId, (p) => ({
        ...p,
        incomeSpaces: Math.min(99, p.incomeSpaces + 2),
      })),
    };
  }

  // FREE_DEVELOP: if an explicit industry was requested inline, apply immediately;
  // otherwise pause in pendingFreeDevelop (CHOOSE_FREE_DEVELOP) so the player can choose.
  const player = getPlayer(state, playerId);
  if (freeDevelopIndustry) {
    const lowest = getLowestTileOnMat(player, freeDevelopIndustry);
    if (lowest && !lowest.cannotDevelop) {
      const { player: updatedP } = removeLowestTileFromMat(
        player,
        freeDevelopIndustry,
      );
      return {
        ...state,
        players: updatePlayer(state.players, playerId, () => updatedP),
      };
    }
    return state;
  }

  if (!hasDevelopableTile(player)) {
    return state;
  }

  const prevRemaining =
    state.pendingFreeDevelop && state.pendingFreeDevelop.playerId === playerId
      ? state.pendingFreeDevelop.remaining
      : 0;

  return {
    ...state,
    pendingFreeDevelop: {
      kind: 'CHOOSE_FREE_DEVELOP',
      playerId,
      remaining: prevRemaining + 1,
      merchantId,
    },
  };
}

function tryExecuteSell(
  state: GameState,
  action: Extract<GameAction, { type: 'SELL' }>,
): { ok: true; state: GameState } | { ok: false; reason: string } {
  const { playerId, cardId, sales } = action;
  const player = getPlayer(state, playerId);
  if (!player.hand.some((c) => c.id === cardId)) {
    return { ok: false, reason: `Card ${cardId} not in hand` };
  }
  if (sales.length === 0) {
    return { ok: false, reason: 'SELL requires at least one sale target' };
  }

  let workingState = state;
  const seenTiles = new Set<string>();

  for (const sale of sales) {
    const tKey = tileKey(sale.cityId, sale.slotIndex);
    if (seenTiles.has(tKey)) {
      return { ok: false, reason: `Duplicate tile ${tKey} in SELL action` };
    }
    seenTiles.add(tKey);

    const tile = workingState.boardTiles[tKey];
    if (!tile) {
      return { ok: false, reason: `No tile at ${tKey}` };
    }
    if (tile.ownerId !== playerId) {
      return { ok: false, reason: `Tile ${tKey} does not belong to ${playerId}` };
    }
    if (tile.flipped) {
      return { ok: false, reason: `Tile ${tKey} is already flipped` };
    }
    if (
      tile.industryType !== 'COTTON_MILL' &&
      tile.industryType !== 'MANUFACTURER' &&
      tile.industryType !== 'POTTERY'
    ) {
      return {
        ok: false,
        reason: `Industry ${tile.industryType} cannot be sold`,
      };
    }

    const mKey = merchantSpaceKey(sale.merchantId, sale.spaceIndex);
    const space = workingState.merchantSpaces[mKey];
    if (!space || !space.tile) {
      return { ok: false, reason: `Invalid merchant space ${mKey}` };
    }
    if (!space.tile.acceptedIndustries.includes(tile.industryType)) {
      return {
        ok: false,
        reason: `Merchant ${mKey} does not accept ${tile.industryType}`,
      };
    }
    if (!isConnected(workingState, sale.cityId, sale.merchantId)) {
      return {
        ok: false,
        reason: `${sale.cityId} is not connected to merchant ${sale.merchantId}`,
      };
    }

    const def = TILE_BY_ID[tile.tileDefId];
    if (def.beerToSell > 0) {
      const beerRes = consumeBeer(
        workingState,
        playerId,
        [sale.cityId],
        def.beerToSell,
        sale.beerSources,
        { merchantId: sale.merchantId, spaceIndex: sale.spaceIndex },
      );
      if (!beerRes.ok) return beerRes;
      workingState = beerRes.state;

      for (const bonus of beerRes.consumedMerchantBonuses) {
        workingState = applyMerchantBonus(
          workingState,
          playerId,
          bonus,
          sale.merchantId,
          sale.freeDevelopIndustry,
        );
      }
    }

    workingState = {
      ...workingState,
      boardTiles: {
        ...workingState.boardTiles,
        [tKey]: {
          ...workingState.boardTiles[tKey],
          flipped: true,
        },
      },
      players: updatePlayer(workingState.players, playerId, (p) => ({
        ...p,
        incomeSpaces: Math.min(99, p.incomeSpaces + def.incomeSpaces),
      })),
    };
  }

  return { ok: true, state: workingState };
}

function tryExecuteLoan(
  state: GameState,
  action: Extract<GameAction, { type: 'LOAN' }>,
): { ok: true; state: GameState } | { ok: false; reason: string } {
  const { playerId, cardId } = action;
  const player = getPlayer(state, playerId);
  if (!player.hand.some((c) => c.id === cardId)) {
    return { ok: false, reason: `Card ${cardId} not in hand` };
  }

  const currentLevel = getIncomeLevelFromSpaces(player.incomeSpaces);
  const nextLevel = currentLevel - 3;
  if (nextLevel < -10) {
    return {
      ok: false,
      reason: `Cannot take LOAN: income level ${currentLevel} would drop below -10`,
    };
  }

  const nextSpaces = getHighestSpaceForIncomeLevel(nextLevel);
  return {
    ok: true,
    state: {
      ...state,
      players: updatePlayer(state.players, playerId, (p) => ({
        ...p,
        money: p.money + 30,
        incomeSpaces: nextSpaces,
      })),
    },
  };
}

function tryExecuteScout(
  state: GameState,
  action: Extract<GameAction, { type: 'SCOUT' }>,
): { ok: true; state: GameState } | { ok: false; reason: string } {
  const { playerId, cardId, discardCardIds } = action;
  const player = getPlayer(state, playerId);

  if (
    player.hand.some(
      (c) => c.kind === 'WILD_LOCATION' || c.kind === 'WILD_INDUSTRY',
    )
  ) {
    return {
      ok: false,
      reason: 'Cannot SCOUT while already holding a wild card',
    };
  }
  if (
    state.wildLocationStack.length === 0 ||
    state.wildIndustryStack.length === 0
  ) {
    return { ok: false, reason: 'Wild card stacks are empty' };
  }

  const allDiscardIds = [cardId, discardCardIds[0], discardCardIds[1]];
  if (new Set(allDiscardIds).size !== 3) {
    return { ok: false, reason: 'SCOUT requires 3 distinct cards from hand' };
  }

  const cardsToDiscard: Card[] = [];
  for (const id of allDiscardIds) {
    const found = player.hand.find((c) => c.id === id);
    if (!found) {
      return { ok: false, reason: `Card ${id} not in hand` };
    }
    if (found.kind === 'WILD_LOCATION' || found.kind === 'WILD_INDUSTRY') {
      return { ok: false, reason: 'Cannot discard wild cards during SCOUT' };
    }
    cardsToDiscard.push(found);
  }

  const [wildLoc, ...restWildLoc] = state.wildLocationStack;
  const [wildInd, ...restWildInd] = state.wildIndustryStack;

  // Discard the two extra cards here; the main action cardId is discarded by the outer runner
  const extraIds = new Set(discardCardIds);
  const extraCards = cardsToDiscard.filter((c) => extraIds.has(c.id));

  return {
    ok: true,
    state: {
      ...state,
      wildLocationStack: restWildLoc,
      wildIndustryStack: restWildInd,
      players: updatePlayer(state.players, playerId, (p) => ({
        ...p,
        hand: [...p.hand.filter((c) => !extraIds.has(c.id)), wildLoc, wildInd],
        discard: [...p.discard, ...extraCards],
      })),
    },
  };
}

function discardPlayedCard(
  state: GameState,
  playerId: string,
  cardId: string,
): GameState {
  const player = getPlayer(state, playerId);
  const card = player.hand.find((c) => c.id === cardId);
  if (!card) {
    throw new Error(`Played card ${cardId} missing from hand`);
  }

  let wildLocationStack = state.wildLocationStack;
  let wildIndustryStack = state.wildIndustryStack;
  let nextDiscard = player.discard;

  if (card.kind === 'WILD_LOCATION') {
    wildLocationStack = [...wildLocationStack, card];
  } else if (card.kind === 'WILD_INDUSTRY') {
    wildIndustryStack = [...wildIndustryStack, card];
  } else {
    nextDiscard = [...nextDiscard, card];
  }

  return {
    ...state,
    wildLocationStack,
    wildIndustryStack,
    players: updatePlayer(state.players, playerId, (p) => ({
      ...p,
      hand: p.hand.filter((c) => c.id !== cardId),
      discard: nextDiscard,
    })),
  };
}

export function getCityLinkVpValue(
  state: Pick<GameState, 'boardTiles' | 'merchantSpaces'>,
  cityId: CityId,
): number {
  let total = 0;

  for (const [key, tile] of Object.entries(state.boardTiles)) {
    if (!tile.flipped) continue;
    const parsed = parseTileKey(key);
    if (parsed.cityId !== cityId) continue;
    const def = TILE_BY_ID[tile.tileDefId];
    if (def) {
      total += def.linkVp;
    }
  }

  const city = CITY_BY_ID[cityId];
  if (city?.isMerchant && getActiveMerchantIds(state).includes(cityId)) {
    total += city.merchantLinkVp ?? 0;
  }

  return total;
}

export function calculateRouteVp(
  state: Pick<GameState, 'boardTiles' | 'merchantSpaces'>,
  routeId: string,
): number {
  const edge = EDGE_BY_ID[routeId];
  if (!edge) return 0;
  return (
    getCityLinkVpValue(state, edge.cityA) +
    getCityLinkVpValue(state, edge.cityB)
  );
}

function scoreEndOfEra(state: GameState): GameState {
  const linkVpByPlayer: Record<string, number> = {};
  const linksCountByPlayer: Record<string, number> = {};
  const industryVpByPlayer: Record<string, number> = {};
  const tilesCountByPlayer: Record<string, number> = {};

  for (const p of state.players) {
    linkVpByPlayer[p.id] = 0;
    linksCountByPlayer[p.id] = 0;
    industryVpByPlayer[p.id] = 0;
    tilesCountByPlayer[p.id] = 0;
  }

  // City link VP sums from flipped industry tiles and active merchant locations
  const cityLinkValue: Partial<Record<CityId, number>> = {};

  for (const [key, tile] of Object.entries(state.boardTiles)) {
    if (!tile.flipped) continue;
    const def = TILE_BY_ID[tile.tileDefId];
    industryVpByPlayer[tile.ownerId] += def.vp;
    tilesCountByPlayer[tile.ownerId] += 1;

    const { cityId } = parseTileKey(key);
    cityLinkValue[cityId] = (cityLinkValue[cityId] ?? 0) + def.linkVp;
  }

  for (const merchantId of getActiveMerchantIds(state)) {
    const city = CITY_BY_ID[merchantId];
    cityLinkValue[merchantId] =
      (cityLinkValue[merchantId] ?? 0) + (city.merchantLinkVp ?? 0);
  }

  const eraLinks = state.builtLinks[state.era];
  for (const [edgeId, ownerId] of Object.entries(eraLinks)) {
    const edge = EDGE_BY_ID[edgeId];
    if (!edge) continue;
    const score =
      (cityLinkValue[edge.cityA] ?? 0) + (cityLinkValue[edge.cityB] ?? 0);
    linkVpByPlayer[ownerId] += score;
    linksCountByPlayer[ownerId] += 1;
  }

  const removedLevel1TilesCount =
    state.era === 'CANAL'
      ? Object.values(state.boardTiles).filter((t) => t.level === 1).length
      : 0;
  const removedLinksCount =
    state.era === 'CANAL' ? Object.keys(eraLinks).length : 0;

  const breakdownPlayers: PlayerEraScoreBreakdown[] = state.players.map((p) => {
    const linkVp = linkVpByPlayer[p.id];
    const industryVp = industryVpByPlayer[p.id];
    const totalEraVp = linkVp + industryVp;
    return {
      playerId: p.id,
      playerName: p.name,
      vpBefore: p.vp,
      linkVp,
      linksScoredCount: linksCountByPlayer[p.id],
      industryVp,
      flippedTilesCount: tilesCountByPlayer[p.id],
      totalEraVp,
      vpAfter: p.vp + totalEraVp,
      incomeLevel: getIncomeLevelFromSpaces(p.incomeSpaces),
      money: p.money,
    };
  });

  const summary: EraScoreSummary = {
    era: state.era,
    players: breakdownPlayers,
    removedLevel1TilesCount,
    removedLinksCount,
  };

  return {
    ...state,
    players: state.players.map((p) => ({
      ...p,
      vp: p.vp + linkVpByPlayer[p.id] + industryVpByPlayer[p.id],
    })),
    eraSummaries: [...(state.eraSummaries ?? []), summary],
  };
}

function endRoundAndMaybeEra(state: GameState): GameState {
  const eraOver =
    state.drawDeck.length === 0 &&
    state.players.every((p) => p.hand.length === 0);

  let working = state;

  // 1. Collect Income (skipped only on the final round of the RAIL era)
  const skipIncome = working.era === 'RAIL' && eraOver;
  if (!skipIncome) {
    working = {
      ...working,
      players: working.players.map((p) => {
        const income = getIncomeLevelFromSpaces(p.incomeSpaces);
        const rawMoney = p.money + income;
        if (rawMoney >= 0) {
          return { ...p, money: rawMoney };
        }
        const shortfall = -rawMoney;
        return {
          ...p,
          money: 0,
          vp: Math.max(0, p.vp - shortfall),
        };
      }),
    };
  }

  // 2. Refill hands in current turnOrder
  const remainingDeck = [...working.drawDeck];
  const playersById = new Map(working.players.map((p) => [p.id, p]));
  for (const playerId of working.turnOrder) {
    const p = playersById.get(playerId)!;
    const needed = Math.max(0, 8 - p.hand.length);
    const drawn = remainingDeck.splice(0, needed);
    playersById.set(playerId, {
      ...p,
      hand: [...p.hand, ...drawn],
    });
  }

  // 3. Recalculate turn order (lowest money spent first, preserving prior relative order on ties)
  const nextTurnOrder = [...working.turnOrder].sort((aId, bId) => {
    const aSpent = playersById.get(aId)!.moneySpentThisRound;
    const bSpent = playersById.get(bId)!.moneySpentThisRound;
    return aSpent - bSpent;
  });

  const resetPlayers = working.players.map((p) => ({
    ...playersById.get(p.id)!,
    moneySpentThisRound: 0,
  }));

  working = {
    ...working,
    drawDeck: remainingDeck,
    turnOrder: nextTurnOrder,
    players: resetPlayers,
  };

  if (!eraOver) {
    return {
      ...working,
      round: working.round + 1,
      currentTurnIndex: 0,
      actionsRemainingThisTurn: 2,
    };
  }

  // Era has ended: score links & flipped industries
  working = scoreEndOfEra(working);

  if (working.era === 'CANAL') {
    // Remove all Level 1 tiles
    const survivingTiles: Record<string, PlacedIndustryTile> = {};
    for (const [key, tile] of Object.entries(working.boardTiles)) {
      if (tile.level > 1) {
        survivingTiles[key] = tile;
      }
    }

    // Reset merchant beer barrels
    const resetMerchants: Record<string, MerchantSpaceState> = {};
    for (const [key, space] of Object.entries(working.merchantSpaces)) {
      resetMerchants[key] = {
        ...space,
        hasBeer: space.tile !== null && space.tile.acceptedIndustries.length > 0,
      };
    }

    // Collect all deck cards from discards + deck, reshuffle, deal 8 cards per player
    const allDeckCards: Card[] = [...working.drawDeck];
    let wildLoc = [...working.wildLocationStack];
    let wildInd = [...working.wildIndustryStack];

    for (const p of working.players) {
      for (const c of [...p.hand, ...p.discard]) {
        if (c.kind === 'WILD_LOCATION') wildLoc.push(c);
        else if (c.kind === 'WILD_INDUSTRY') wildInd.push(c);
        else allDeckCards.push(c);
      }
    }

    const { result: railDeck, nextSeed } = shuffleWithRng(
      allDeckCards,
      working.seed,
    );

    let cursor = 0;
    const railPlayers = working.players.map((p) => {
      const hand = railDeck.slice(cursor, cursor + 8);
      cursor += 8;
      return {
        ...p,
        hand,
        discard: [],
      };
    });

    return {
      ...working,
      seed: nextSeed,
      era: 'RAIL',
      round: 1,
      currentTurnIndex: 0,
      actionsRemainingThisTurn: 2,
      boardTiles: survivingTiles,
      builtLinks: {
        CANAL: {},
        RAIL: {},
      },
      merchantSpaces: resetMerchants,
      wildLocationStack: wildLoc,
      wildIndustryStack: wildInd,
      players: railPlayers,
      drawDeck: railDeck.slice(cursor),
    };
  }

  // End of RAIL era -> Game Over + tie-breakers
  const ranked = [...working.players].sort((a, b) => {
    if (b.vp !== a.vp) return b.vp - a.vp;
    const aInc = getIncomeLevelFromSpaces(a.incomeSpaces);
    const bInc = getIncomeLevelFromSpaces(b.incomeSpaces);
    if (bInc !== aInc) return bInc - aInc;
    return b.money - a.money;
  });

  const top = ranked[0];
  const topIncome = getIncomeLevelFromSpaces(top.incomeSpaces);
  const winners = ranked
    .filter(
      (p) =>
        p.vp === top.vp &&
        getIncomeLevelFromSpaces(p.incomeSpaces) === topIncome &&
        p.money === top.money,
    )
    .map((p) => p.id);

  return {
    ...working,
    phase: 'GAME_OVER',
    winners,
  };
}

function advanceTurn(state: GameState, activePlayerId: string): GameState {
  const activePlayer = getPlayer(state, activePlayerId);
  const remaining = state.actionsRemainingThisTurn - 1;

  if (remaining > 0 && activePlayer.hand.length > 0) {
    return {
      ...state,
      actionsRemainingThisTurn: remaining,
    };
  }

  const nextTurnIdx = state.currentTurnIndex + 1;
  if (nextTurnIdx < state.turnOrder.length) {
    const actionsForNext =
      state.era === 'CANAL' && state.round === 1 ? 1 : 2;
    return {
      ...state,
      currentTurnIndex: nextTurnIdx,
      actionsRemainingThisTurn: actionsForNext,
    };
  }

  return endRoundAndMaybeEra(state);
}

function tryExecuteFreeDevelop(
  state: GameState,
  action: Extract<GameAction, { type: 'FREE_DEVELOP' }>,
): { ok: true; state: GameState } | { ok: false; reason: string } {
  const pending = state.pendingFreeDevelop;
  if (!pending) {
    return { ok: false, reason: 'No pending Free Develop bonus to resolve' };
  }
  if (pending.playerId !== action.playerId) {
    return {
      ok: false,
      reason: `Free Develop bonus belongs to ${pending.playerId}`,
    };
  }

  if (action.industryType === null) {
    return {
      ok: true,
      state: {
        ...state,
        pendingFreeDevelop: null,
      },
    };
  }

  const player = getPlayer(state, action.playerId);
  const lowest = getLowestTileOnMat(player, action.industryType);
  if (!lowest) {
    return {
      ok: false,
      reason: `No ${action.industryType} tiles remaining on mat to develop`,
    };
  }
  if (lowest.cannotDevelop) {
    return {
      ok: false,
      reason: `Tile ${lowest.id} cannot be removed by Free Develop`,
    };
  }

  const { player: updatedP } = removeLowestTileFromMat(
    player,
    action.industryType,
  );
  const nextRemaining = pending.remaining - 1;
  const keepPending = nextRemaining > 0 && hasDevelopableTile(updatedP);

  return {
    ok: true,
    state: {
      ...state,
      players: updatePlayer(state.players, action.playerId, () => updatedP),
      pendingFreeDevelop: keepPending
        ? { ...pending, remaining: nextRemaining }
        : null,
    },
  };
}

export function applyAction(state: GameState, action: GameAction): GameState {
  if (state.phase !== 'ACTIVE') {
    throw new Error('Cannot apply action: game is already over.');
  }

  const currentPlayerId = state.turnOrder[state.currentTurnIndex];
  if (action.playerId !== currentPlayerId) {
    throw new Error(
      `Not ${action.playerId}'s turn (expected ${currentPlayerId}).`,
    );
  }

  // Handle pending CHOOSE_FREE_DEVELOP sub-state before any normal turn actions
  if (state.pendingFreeDevelop) {
    if (action.type !== 'FREE_DEVELOP') {
      throw new Error(
        'Must resolve pending Gloucester Free Develop bonus before taking another action.',
      );
    }
    const freeRes = tryExecuteFreeDevelop(state, action);
    if (!freeRes.ok) {
      throw new Error(`Illegal FREE_DEVELOP action: ${freeRes.reason}`);
    }
    if (freeRes.state.pendingFreeDevelop) {
      return freeRes.state;
    }
    return advanceTurn(freeRes.state, action.playerId);
  }

  if (action.type === 'FREE_DEVELOP') {
    throw new Error(
      'Illegal FREE_DEVELOP action: No pending Free Develop bonus to resolve.',
    );
  }

  let result: { ok: true; state: GameState } | { ok: false; reason: string };

  switch (action.type) {
    case 'BUILD':
      result = tryExecuteBuild(state, action);
      break;
    case 'NETWORK':
      result = tryExecuteNetwork(state, action);
      break;
    case 'DEVELOP':
      result = tryExecuteDevelop(state, action);
      break;
    case 'SELL':
      result = tryExecuteSell(state, action);
      break;
    case 'LOAN':
      result = tryExecuteLoan(state, action);
      break;
    case 'SCOUT':
      result = tryExecuteScout(state, action);
      break;
    case 'PASS': {
      const player = getPlayer(state, action.playerId);
      if (!player.hand.some((c) => c.id === action.cardId)) {
        result = { ok: false, reason: `Card ${action.cardId} not in hand` };
      } else {
        result = { ok: true, state };
      }
      break;
    }
  }

  if (!result.ok) {
    throw new Error(`Illegal ${action.type} action: ${result.reason}`);
  }

  const afterDiscard = discardPlayedCard(
    result.state,
    action.playerId,
    action.cardId,
  );

  // Pause turn progression if a merchant FREE_DEVELOP bonus was triggered
  if (afterDiscard.pendingFreeDevelop) {
    return afterDiscard;
  }

  return advanceTurn(afterDiscard, action.playerId);
}

export function getLegalActions(
  state: GameState,
  playerId: string,
): GameAction[] {
  if (state.phase !== 'ACTIVE') return [];
  if (state.turnOrder[state.currentTurnIndex] !== playerId) return [];

  const player = getPlayer(state, playerId);

  if (state.pendingFreeDevelop) {
    if (state.pendingFreeDevelop.playerId !== playerId) return [];
    const freeActions: GameAction[] = [];
    for (const industryType of ALL_INDUSTRY_TYPES) {
      const lowest = getLowestTileOnMat(player, industryType);
      if (lowest && !lowest.cannotDevelop) {
        freeActions.push({
          type: 'FREE_DEVELOP',
          playerId,
          industryType,
        });
      }
    }
    freeActions.push({
      type: 'FREE_DEVELOP',
      playerId,
      industryType: null,
    });
    return freeActions;
  }

  if (player.hand.length === 0) return [];

  const actions: GameAction[] = [];
  const personalNetwork = getPersonalNetwork(state, playerId);
  const nonMerchantCities = CITIES.filter((c) => !c.isMerchant);

  // PASS & LOAN per card
  const canLoan = getIncomeLevelFromSpaces(player.incomeSpaces) - 3 >= -10;
  for (const card of player.hand) {
    actions.push({ type: 'PASS', playerId, cardId: card.id });
    if (canLoan) {
      actions.push({ type: 'LOAN', playerId, cardId: card.id });
    }
  }

  // SCOUT (canonical triples of non-wild cards)
  const hasWild = player.hand.some(
    (c) => c.kind === 'WILD_LOCATION' || c.kind === 'WILD_INDUSTRY',
  );
  if (
    !hasWild &&
    state.wildLocationStack.length > 0 &&
    state.wildIndustryStack.length > 0 &&
    player.hand.length >= 3
  ) {
    for (let i = 0; i < player.hand.length - 2; i++) {
      for (let j = i + 1; j < player.hand.length - 1; j++) {
        for (let k = j + 1; k < player.hand.length; k++) {
          actions.push({
            type: 'SCOUT',
            playerId,
            cardId: player.hand[i].id,
            discardCardIds: [player.hand[j].id, player.hand[k].id],
          });
        }
      }
    }
  }

  // DEVELOP (1 or 2 developable industries)
  const developable = ALL_INDUSTRY_TYPES.filter((type) => {
    const tile = getLowestTileOnMat(player, type);
    return tile !== undefined && !tile.cannotDevelop;
  });

  if (developable.length > 0) {
    const validDevCombos: ([IndustryType] | [IndustryType, IndustryType])[] = [];
    for (const t1 of developable) {
      const single: [IndustryType] = [t1];
      if (
        tryExecuteDevelop(state, {
          type: 'DEVELOP',
          playerId,
          cardId: player.hand[0].id,
          industries: single,
        }).ok
      ) {
        validDevCombos.push(single);
      }
      for (const t2 of developable) {
        if (t2 < t1) continue;
        const pair: [IndustryType, IndustryType] = [t1, t2];
        if (
          tryExecuteDevelop(state, {
            type: 'DEVELOP',
            playerId,
            cardId: player.hand[0].id,
            industries: pair,
          }).ok
        ) {
          validDevCombos.push(pair);
        }
      }
    }
    for (const card of player.hand) {
      for (const industries of validDevCombos) {
        actions.push({ type: 'DEVELOP', playerId, cardId: card.id, industries });
      }
    }
  }

  // NETWORK (1 link in CANAL, 1 or 2 links in RAIL)
  const firstEdges = ROUTE_EDGES.filter((edge) => {
    if (!edge.eras.includes(state.era)) return false;
    if (state.builtLinks[state.era][edge.id]) return false;
    if (!hasBoardPresence(state, playerId)) return true;
    return (
      personalNetwork.includes(edge.cityA) ||
      personalNetwork.includes(edge.cityB)
    );
  });

  const validEdgeTuples: ([string] | [string, string])[] = [];
  for (const e1 of firstEdges) {
    const single: [string] = [e1.id];
    const singleTest = tryExecuteNetwork(state, {
      type: 'NETWORK',
      playerId,
      cardId: player.hand[0].id,
      edgeIds: single,
    });
    if (singleTest.ok) {
      validEdgeTuples.push(single);
    }

    if (state.era === 'RAIL') {
      const firstIsInitiallyValid = new Set(firstEdges.map((e) => e.id));
      const networkAfterFirst = new Set([
        ...personalNetwork,
        e1.cityA,
        e1.cityB,
      ]);
      for (const e2 of ROUTE_EDGES) {
        if (e2.id === e1.id) continue;
        if (!e2.eras.includes('RAIL')) continue;
        if (state.builtLinks.RAIL[e2.id]) continue;
        if (
          !networkAfterFirst.has(e2.cityA) &&
          !networkAfterFirst.has(e2.cityB)
        ) {
          continue;
        }
        if (firstIsInitiallyValid.has(e2.id) && e2.id < e1.id) {
          continue;
        }
        const pair: [string, string] = [e1.id, e2.id];
        if (
          tryExecuteNetwork(state, {
            type: 'NETWORK',
            playerId,
            cardId: player.hand[0].id,
            edgeIds: pair,
          }).ok
        ) {
          validEdgeTuples.push(pair);
        }
      }
    }
  }

  for (const card of player.hand) {
    for (const edgeIds of validEdgeTuples) {
      actions.push({ type: 'NETWORK', playerId, cardId: card.id, edgeIds });
    }
  }

  // BUILD
  for (const card of player.hand) {
    const candidateCities =
      card.kind === 'LOCATION'
        ? [CITY_BY_ID[card.cityId]]
        : card.kind === 'WILD_LOCATION'
          ? nonMerchantCities
          : personalNetwork.map((id) => CITY_BY_ID[id]);

    for (const city of candidateCities) {
      if (!city || city.isMerchant) continue;
      for (const slot of city.slots) {
        for (const industryType of slot.allowedIndustries) {
          const candidate: Extract<GameAction, { type: 'BUILD' }> = {
            type: 'BUILD',
            playerId,
            cardId: card.id,
            cityId: city.id,
            slotIndex: slot.index,
            industryType,
          };
          if (tryExecuteBuild(state, candidate).ok) {
            actions.push(candidate);
          }
        }
      }
    }
  }

  // SELL
  const sellableTiles = Object.entries(state.boardTiles)
    .filter(
      ([, tile]) =>
        tile.ownerId === playerId &&
        !tile.flipped &&
        (tile.industryType === 'COTTON_MILL' ||
          tile.industryType === 'MANUFACTURER' ||
          tile.industryType === 'POTTERY'),
    )
    .map(([key, tile]) => ({ ...parseTileKey(key), tile }));

  if (sellableTiles.length > 0) {
    const validSalesLists: SellTarget[][] = [];
    const optionsPerTile: SellTarget[][] = sellableTiles.map(
      ({ cityId, slotIndex, tile }) => {
        const targets: SellTarget[] = [];
        for (const space of Object.values(state.merchantSpaces)) {
          if (!space.tile) continue;
          if (!space.tile.acceptedIndustries.includes(tile.industryType)) {
            continue;
          }
          if (!isConnected(state, cityId, space.merchantId)) continue;
          const def = TILE_BY_ID[tile.tileDefId];
          const availableBeer = listAvailableBeerSources(
            state,
            playerId,
            [cityId],
            { merchantId: space.merchantId, spaceIndex: space.spaceIndex },
          );
          if (availableBeer.length >= def.beerToSell) {
            targets.push({
              cityId,
              slotIndex,
              merchantId: space.merchantId,
              spaceIndex: space.spaceIndex,
            });
          }
        }
        return targets;
      },
    );

    const buildSellSubsets = (idx: number, current: SellTarget[]) => {
      if (current.length > 0) {
        if (
          tryExecuteSell(state, {
            type: 'SELL',
            playerId,
            cardId: player.hand[0].id,
            sales: current,
          }).ok
        ) {
          validSalesLists.push(current);
        }
      }
      if (idx >= optionsPerTile.length) return;
      for (let i = idx; i < optionsPerTile.length; i++) {
        for (const target of optionsPerTile[i]) {
          buildSellSubsets(i + 1, [...current, target]);
        }
      }
    };

    buildSellSubsets(0, []);

    for (const card of player.hand) {
      for (const sales of validSalesLists) {
        actions.push({ type: 'SELL', playerId, cardId: card.id, sales });
      }
    }
  }

  return actions;
}

export function sanitizeStateForPlayer(
  state: GameState,
  playerId: string,
): PublicGameState {
  const viewer = getPlayer(state, playerId);
  const opponents = state.players
    .filter((p) => p.id !== playerId)
    .map((p) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      money: p.money,
      incomeSpaces: p.incomeSpaces,
      vp: p.vp,
      moneySpentThisRound: p.moneySpentThisRound,
      handCount: p.hand.length,
      discardCount: p.discard.length,
      mat: p.mat,
    }));

  return {
    viewerPlayerId: playerId,
    era: state.era,
    phase: state.phase,
    round: state.round,
    maxRounds: state.maxRounds,
    turnOrder: state.turnOrder,
    currentTurnIndex: state.currentTurnIndex,
    actionsRemainingThisTurn: state.actionsRemainingThisTurn,
    viewer,
    opponents,
    drawDeckCount: state.drawDeck.length,
    wildLocationCount: state.wildLocationStack.length,
    wildIndustryCount: state.wildIndustryStack.length,
    boardTiles: state.boardTiles,
    merchantSpaces: state.merchantSpaces,
    builtLinks: state.builtLinks,
    coalMarket: state.coalMarket,
    ironMarket: state.ironMarket,
    eraSummaries: state.eraSummaries ?? [],
    pendingFreeDevelop: state.pendingFreeDevelop ?? null,
    winners: state.winners,
  };
}

export const IronAndCanalEngine = {
  createInitialGame,
  getLegalActions,
  applyAction,
  sanitizeStateForPlayer,
  calculateRouteVp,
  isConnected,
  getPersonalNetwork,
} as const;
