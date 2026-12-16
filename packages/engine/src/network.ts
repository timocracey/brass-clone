import { CITY_BY_ID, EDGE_BY_ID, TILE_BY_ID } from './data.js';
import type {
  BeerSource,
  CityId,
  GameState,
  MarketTrack,
  MerchantBonus,
  PlacedIndustryTile,
  PlayerState,
} from './types.js';

export function tileKey(cityId: CityId, slotIndex: number): string {
  return `${cityId}:${slotIndex}`;
}

export function parseTileKey(key: string): { cityId: CityId; slotIndex: number } {
  const idx = key.lastIndexOf(':');
  return {
    cityId: key.slice(0, idx) as CityId,
    slotIndex: Number(key.slice(idx + 1)),
  };
}

export function merchantSpaceKey(merchantId: CityId, spaceIndex: number): string {
  return `${merchantId}:${spaceIndex}`;
}

function buildAdjacencyForCurrentEra(state: GameState): Map<CityId, CityId[]> {
  const adj = new Map<CityId, CityId[]>();
  const links = state.builtLinks[state.era];

  for (const edgeId of Object.keys(links)) {
    const edge = EDGE_BY_ID[edgeId];
    if (!edge) continue;

    let listA = adj.get(edge.cityA);
    if (!listA) {
      listA = [];
      adj.set(edge.cityA, listA);
    }
    listA.push(edge.cityB);

    let listB = adj.get(edge.cityB);
    if (!listB) {
      listB = [];
      adj.set(edge.cityB, listB);
    }
    listB.push(edge.cityA);
  }

  return adj;
}

export function getShortestDistancesFrom(
  state: GameState,
  origins: CityId[],
): Map<CityId, number> {
  const dist = new Map<CityId, number>();
  const adj = buildAdjacencyForCurrentEra(state);
  const queue: CityId[] = [];

  for (const origin of origins) {
    if (!dist.has(origin)) {
      dist.set(origin, 0);
      queue.push(origin);
    }
  }

  let head = 0;
  while (head < queue.length) {
    const current = queue[head++];
    const currentDist = dist.get(current)!;
    const neighbors = adj.get(current);
    if (!neighbors) continue;

    for (const next of neighbors) {
      if (!dist.has(next)) {
        dist.set(next, currentDist + 1);
        queue.push(next);
      }
    }
  }

  return dist;
}

export function isConnected(
  state: GameState,
  cityA: CityId,
  cityB: CityId,
): boolean {
  if (cityA === cityB) return true;
  const distances = getShortestDistancesFrom(state, [cityA]);
  return distances.has(cityB);
}

export function getPersonalNetwork(state: GameState, playerId: string): CityId[] {
  const cities = new Set<CityId>();

  for (const [key, tile] of Object.entries(state.boardTiles)) {
    if (tile.ownerId === playerId) {
      const { cityId } = parseTileKey(key);
      cities.add(cityId);
    }
  }

  const eraLinks = state.builtLinks[state.era];
  for (const [edgeId, ownerId] of Object.entries(eraLinks)) {
    if (ownerId !== playerId) continue;
    const edge = EDGE_BY_ID[edgeId];
    if (!edge) continue;
    cities.add(edge.cityA);
    cities.add(edge.cityB);
  }

  return Array.from(cities).sort();
}

export function hasBoardPresence(state: GameState, playerId: string): boolean {
  return getPersonalNetwork(state, playerId).length > 0;
}

export function getActiveMerchantIds(
  state: Pick<GameState, 'merchantSpaces'>,
): CityId[] {
  const ids = new Set<CityId>();
  for (const space of Object.values(state.merchantSpaces)) {
    if (CITY_BY_ID[space.merchantId]?.isMerchant) {
      ids.add(space.merchantId);
    }
  }
  return Array.from(ids);
}

export function isConnectedToAnyMerchant(
  state: GameState,
  origins: CityId[],
): boolean {
  const distances = getShortestDistancesFrom(state, origins);
  for (const merchantId of getActiveMerchantIds(state)) {
    if (distances.has(merchantId)) {
      return true;
    }
  }
  return false;
}

export function totalCubesInMarket(track: MarketTrack): number {
  return track.cubesPerSlot.reduce((sum, count) => sum + count, 0);
}

export function buyFromMarket(
  track: MarketTrack,
  amount: number,
): { track: MarketTrack; cost: number } {
  const cubesPerSlot = [...track.cubesPerSlot];
  let cost = 0;

  for (let i = 0; i < amount; i++) {
    const slotIdx = cubesPerSlot.findIndex((count) => count > 0);
    if (slotIdx === -1) {
      cost += track.overflowPrice;
    } else {
      cubesPerSlot[slotIdx] -= 1;
      cost += track.slotPrices[slotIdx];
    }
  }

  return {
    track: {
      ...track,
      cubesPerSlot,
    },
    cost,
  };
}

export function sellToMarket(
  track: MarketTrack,
  amount: number,
): { track: MarketTrack; soldCount: number; revenue: number } {
  const cubesPerSlot = [...track.cubesPerSlot];
  let soldCount = 0;
  let revenue = 0;

  for (let i = 0; i < amount; i++) {
    let targetIdx = -1;
    for (let idx = cubesPerSlot.length - 1; idx >= 0; idx--) {
      if (cubesPerSlot[idx] < track.maxPerSlot) {
        targetIdx = idx;
        break;
      }
    }
    if (targetIdx === -1) break;
    cubesPerSlot[targetIdx] += 1;
    revenue += track.slotPrices[targetIdx];
    soldCount += 1;
  }

  return {
    track: {
      ...track,
      cubesPerSlot,
    },
    soldCount,
    revenue,
  };
}

function grantIncomeToPlayer(
  players: PlayerState[],
  ownerId: string,
  incomeSpaces: number,
): PlayerState[] {
  if (incomeSpaces <= 0) return players;
  return players.map((p) =>
    p.id === ownerId
      ? { ...p, incomeSpaces: Math.min(99, p.incomeSpaces + incomeSpaces) }
      : p,
  );
}

export type ResourceConsumeResult =
  | { ok: true; state: GameState; cost: number }
  | { ok: false; reason: string };

export function consumeCoal(
  state: GameState,
  origins: CityId[],
  amount: number,
): ResourceConsumeResult {
  if (amount <= 0) return { ok: true, state, cost: 0 };

  let nextBoardTiles: Record<string, PlacedIndustryTile> = { ...state.boardTiles };
  let nextPlayers = state.players;
  let nextCoalMarket = state.coalMarket;
  let totalCost = 0;

  const distances = getShortestDistancesFrom(state, origins);

  for (let i = 0; i < amount; i++) {
    const candidates = Object.entries(nextBoardTiles)
      .filter(([, tile]) => {
        return (
          tile.industryType === 'COAL_MINE' &&
          !tile.flipped &&
          tile.coalRemaining > 0
        );
      })
      .map(([key, tile]) => {
        const { cityId } = parseTileKey(key);
        const dist = distances.get(cityId);
        return { key, tile, dist };
      })
      .filter(
        (entry): entry is { key: string; tile: PlacedIndustryTile; dist: number } =>
          entry.dist !== undefined,
      )
      .sort((a, b) => a.dist - b.dist || a.key.localeCompare(b.key));

    if (candidates.length > 0) {
      const chosen = candidates[0];
      const remaining = chosen.tile.coalRemaining - 1;
      const shouldFlip = remaining === 0;
      nextBoardTiles[chosen.key] = {
        ...chosen.tile,
        coalRemaining: remaining,
        flipped: chosen.tile.flipped || shouldFlip,
      };
      if (shouldFlip) {
        const def = TILE_BY_ID[chosen.tile.tileDefId];
        nextPlayers = grantIncomeToPlayer(
          nextPlayers,
          chosen.tile.ownerId,
          def.incomeSpaces,
        );
      }
      continue;
    }

    if (!isConnectedToAnyMerchant(state, origins)) {
      return {
        ok: false,
        reason: `Coal unavailable: no connected Coal Mine or Merchant from [${origins.join(', ')}]`,
      };
    }

    const marketResult = buyFromMarket(nextCoalMarket, 1);
    nextCoalMarket = marketResult.track;
    totalCost += marketResult.cost;
  }

  return {
    ok: true,
    state: {
      ...state,
      boardTiles: nextBoardTiles,
      players: nextPlayers,
      coalMarket: nextCoalMarket,
    },
    cost: totalCost,
  };
}

export function consumeIron(
  state: GameState,
  amount: number,
): ResourceConsumeResult {
  if (amount <= 0) return { ok: true, state, cost: 0 };

  const nextBoardTiles: Record<string, PlacedIndustryTile> = { ...state.boardTiles };
  let nextPlayers = state.players;
  let nextIronMarket = state.ironMarket;
  let totalCost = 0;

  for (let i = 0; i < amount; i++) {
    const candidates = Object.entries(nextBoardTiles)
      .filter(
        ([, tile]) =>
          tile.industryType === 'IRON_WORKS' &&
          !tile.flipped &&
          tile.ironRemaining > 0,
      )
      .sort(([keyA], [keyB]) => keyA.localeCompare(keyB));

    if (candidates.length > 0) {
      const [key, tile] = candidates[0];
      const remaining = tile.ironRemaining - 1;
      const shouldFlip = remaining === 0;
      nextBoardTiles[key] = {
        ...tile,
        ironRemaining: remaining,
        flipped: tile.flipped || shouldFlip,
      };
      if (shouldFlip) {
        const def = TILE_BY_ID[tile.tileDefId];
        nextPlayers = grantIncomeToPlayer(
          nextPlayers,
          tile.ownerId,
          def.incomeSpaces,
        );
      }
      continue;
    }

    const marketResult = buyFromMarket(nextIronMarket, 1);
    nextIronMarket = marketResult.track;
    totalCost += marketResult.cost;
  }

  return {
    ok: true,
    state: {
      ...state,
      boardTiles: nextBoardTiles,
      players: nextPlayers,
      ironMarket: nextIronMarket,
    },
    cost: totalCost,
  };
}

export type BeerConsumeResult =
  | {
      ok: true;
      state: GameState;
      consumedMerchantBonuses: MerchantBonus[];
    }
  | { ok: false; reason: string };

export function listAvailableBeerSources(
  state: GameState,
  playerId: string,
  origins: CityId[],
  allowedMerchantSpace?: { merchantId: CityId; spaceIndex: number },
): BeerSource[] {
  const sources: BeerSource[] = [];
  const distances = getShortestDistancesFrom(state, origins);

  if (allowedMerchantSpace) {
    const mKey = merchantSpaceKey(
      allowedMerchantSpace.merchantId,
      allowedMerchantSpace.spaceIndex,
    );
    const space = state.merchantSpaces[mKey];
    if (space && space.hasBeer && distances.has(allowedMerchantSpace.merchantId)) {
      sources.push({
        kind: 'MERCHANT',
        merchantId: allowedMerchantSpace.merchantId,
        spaceIndex: allowedMerchantSpace.spaceIndex,
      });
    }
  }

  const ownBreweries: BeerSource[] = [];
  const opponentBreweries: BeerSource[] = [];

  for (const [key, tile] of Object.entries(state.boardTiles).sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    if (tile.industryType !== 'BREWERY' || tile.flipped || tile.beerRemaining <= 0) {
      continue;
    }
    const { cityId, slotIndex } = parseTileKey(key);
    if (tile.ownerId === playerId) {
      for (let b = 0; b < tile.beerRemaining; b++) {
        ownBreweries.push({ kind: 'BREWERY', cityId, slotIndex });
      }
    } else if (distances.has(cityId)) {
      for (let b = 0; b < tile.beerRemaining; b++) {
        opponentBreweries.push({ kind: 'BREWERY', cityId, slotIndex });
      }
    }
  }

  return [...sources, ...ownBreweries, ...opponentBreweries];
}

export function consumeBeer(
  state: GameState,
  playerId: string,
  origins: CityId[],
  amount: number,
  preferredSources?: BeerSource[],
  allowedMerchantSpace?: { merchantId: CityId; spaceIndex: number },
): BeerConsumeResult {
  if (amount <= 0) {
    return { ok: true, state, consumedMerchantBonuses: [] };
  }

  const chosenSources: BeerSource[] =
    preferredSources !== undefined
      ? preferredSources
      : listAvailableBeerSources(state, playerId, origins, allowedMerchantSpace).slice(
          0,
          amount,
        );

  if (chosenSources.length !== amount) {
    return {
      ok: false,
      reason: `Beer unavailable: needed ${amount}, found ${chosenSources.length}`,
    };
  }

  const nextBoardTiles = { ...state.boardTiles };
  const nextMerchantSpaces = { ...state.merchantSpaces };
  let nextPlayers = state.players;
  const distances = getShortestDistancesFrom(state, origins);
  const consumedMerchantBonuses: MerchantBonus[] = [];

  for (const source of chosenSources) {
    if (source.kind === 'MERCHANT') {
      if (
        !allowedMerchantSpace ||
        allowedMerchantSpace.merchantId !== source.merchantId ||
        allowedMerchantSpace.spaceIndex !== source.spaceIndex
      ) {
        return {
          ok: false,
          reason: 'Cannot consume beer from a merchant space not targeted by the sale',
        };
      }
      if (!distances.has(source.merchantId)) {
        return {
          ok: false,
          reason: `Not connected to merchant ${source.merchantId}`,
        };
      }
      const mKey = merchantSpaceKey(source.merchantId, source.spaceIndex);
      const space = nextMerchantSpaces[mKey];
      if (!space || !space.hasBeer) {
        return {
          ok: false,
          reason: `Merchant space ${mKey} has no beer remaining`,
        };
      }
      nextMerchantSpaces[mKey] = {
        ...space,
        hasBeer: false,
      };
      consumedMerchantBonuses.push(space.bonus);
    } else {
      const bKey = tileKey(source.cityId, source.slotIndex);
      const tile = nextBoardTiles[bKey];
      if (
        !tile ||
        tile.industryType !== 'BREWERY' ||
        tile.flipped ||
        tile.beerRemaining <= 0
      ) {
        return {
          ok: false,
          reason: `Brewery at ${bKey} has no beer remaining`,
        };
      }
      if (tile.ownerId !== playerId && !distances.has(source.cityId)) {
        return {
          ok: false,
          reason: `Opponent brewery at ${source.cityId} is not connected`,
        };
      }
      const remaining = tile.beerRemaining - 1;
      const shouldFlip = remaining === 0;
      nextBoardTiles[bKey] = {
        ...tile,
        beerRemaining: remaining,
        flipped: tile.flipped || shouldFlip,
      };
      if (shouldFlip) {
        const def = TILE_BY_ID[tile.tileDefId];
        nextPlayers = grantIncomeToPlayer(
          nextPlayers,
          tile.ownerId,
          def.incomeSpaces,
        );
      }
    }
  }

  return {
    ok: true,
    state: {
      ...state,
      boardTiles: nextBoardTiles,
      merchantSpaces: nextMerchantSpaces,
      players: nextPlayers,
    },
    consumedMerchantBonuses,
  };
}
