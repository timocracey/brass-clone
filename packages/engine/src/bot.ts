import {
  ALL_INDUSTRY_TYPES,
  CITY_BY_ID,
  EDGE_BY_ID,
  TILE_BY_ID,
  getIncomeLevelFromSpaces,
} from './data.js';
import { applyAction, getLegalActions } from './engine.js';
import {
  getActiveMerchantIds,
  getPersonalNetwork,
  isConnected,
  isConnectedToAnyMerchant,
  listAvailableBeerSources,
  parseTileKey,
} from './network.js';
import type {
  Card,
  CityId,
  GameAction,
  GameState,
  PlayerState,
} from './types.js';

function getCardRetentionValue(state: GameState, player: PlayerState, card: Card): number {
  if (card.kind === 'WILD_LOCATION') return 5.5;
  if (card.kind === 'WILD_INDUSTRY') return 5.0;
  if (card.kind === 'INDUSTRY') {
    const net = getPersonalNetwork(state, player.id);
    return net.length > 0 ? 3.2 : 1.5;
  }
  // LOCATION card is more valuable if the city still has open slots
  const city = CITY_BY_ID[card.cityId];
  if (!city) return 1.0;
  const openSlots = city.slots.filter(
    (s) => !state.boardTiles[`${card.cityId}:${s.index}`],
  ).length;
  return openSlots > 0 ? 2.6 : 0.8;
}

function getPlayer(state: GameState, playerId: string): PlayerState {
  const found = state.players.find((p) => p.id === playerId);
  if (!found) {
    throw new Error(`Player ${playerId} not found in state`);
  }
  return found;
}

function countLevel1MatTiles(player: PlayerState): number {
  let count = 0;
  for (const ind of ALL_INDUSTRY_TYPES) {
    for (const tile of player.mat[ind]) {
      if (tile.level === 1 && !tile.cannotDevelop) {
        count += 1;
      }
    }
  }
  return count;
}

function getHighValueCityWeight(cityId: CityId): number {
  const city = CITY_BY_ID[cityId];
  if (!city) return 0;
  if (city.isMerchant) return 3.5;
  return city.slots.length * 0.9;
}

function scoreBoardAndNetwork(
  state: GameState,
  playerId: string,
): number {
  const player = getPlayer(state, playerId);
  const era = state.era;
  const roundsRemainingInEra = Math.max(0, state.maxRounds - state.round);
  const totalRoundsRemaining =
    era === 'CANAL'
      ? roundsRemainingInEra + state.maxRounds
      : roundsRemainingInEra;

  let score = 0;

  // 1. Direct VP already scored (e.g., merchant bonuses, Canal scoring)
  score += player.vp * 3.0;

  // 2. Income & Cash
  const incomeLevel = getIncomeLevelFromSpaces(player.incomeSpaces);
  const incomeMultiplier =
    era === 'CANAL'
      ? 1.5 + roundsRemainingInEra * 0.12
      : 0.4 + roundsRemainingInEra * 0.1;
  score += incomeLevel * incomeMultiplier;
  score += Math.min(player.money, 35) * 0.14;

  // 3. Hand quality (prefer retaining versatile cards)
  for (const card of player.hand) {
    score += getCardRetentionValue(state, player, card) * 0.35;
  }

  // 4. Industry tiles on the board
  const activeMerchants = getActiveMerchantIds(state);
  const cityFlippedLinkVp: Partial<Record<CityId, number>> = {};
  const cityPotentialLinkVp: Partial<Record<CityId, number>> = {};

  for (const [key, tile] of Object.entries(state.boardTiles)) {
    const { cityId } = parseTileKey(key);
    const def = TILE_BY_ID[tile.tileDefId];

    if (tile.flipped) {
      cityFlippedLinkVp[cityId] =
        (cityFlippedLinkVp[cityId] ?? 0) + def.linkVp;
    } else {
      cityPotentialLinkVp[cityId] =
        (cityPotentialLinkVp[cityId] ?? 0) + def.linkVp;
    }

    if (tile.ownerId !== playerId) continue;

    // Level 2+ tiles survive Canal -> Rail transition!
    const survivalBonus = era === 'CANAL' && tile.level >= 2 ? 4.5 : 0;

    if (tile.flipped) {
      score += def.vp * 2.6 + survivalBonus;
      continue;
    }

    // Unflipped tile heuristics
    if (tile.industryType === 'BREWERY') {
      score += def.vp * 1.4 + tile.beerRemaining * 3.2 + survivalBonus;
    } else if (tile.industryType === 'COAL_MINE') {
      score += def.vp * 1.1 + tile.coalRemaining * 1.4 + survivalBonus;
    } else if (tile.industryType === 'IRON_WORKS') {
      score += def.vp * 1.2 + tile.ironRemaining * 1.3 + survivalBonus;
    } else {
      // Cotton Mill, Manufacturer, Pottery: much stronger if merchant + beer are available
      const hasMerchantRoute = activeMerchants.some((mId) => {
        if (!isConnected(state, cityId, mId)) return false;
        return Object.values(state.merchantSpaces).some(
          (space) =>
            space.merchantId === mId &&
            space.tile?.acceptedIndustries.includes(tile.industryType),
        );
      });
      const beerAvailable =
        def.beerToSell === 0 ||
        listAvailableBeerSources(state, playerId, [cityId]).length >=
          def.beerToSell;

      const readinessFactor =
        hasMerchantRoute && beerAvailable
          ? 1.55
          : hasMerchantRoute
            ? 1.05
            : 0.6;

      // Avoid building unflipped Level 1 goods tiles very late in Canal Era if unlikely to flip
      const lateCanalPenalty =
        era === 'CANAL' && tile.level === 1 && roundsRemainingInEra <= 1
          ? -3.5
          : 0;

      score += def.vp * readinessFactor + survivalBonus + lateCanalPenalty;
    }
  }

  for (const mId of activeMerchants) {
    const mCity = CITY_BY_ID[mId];
    cityFlippedLinkVp[mId] =
      (cityFlippedLinkVp[mId] ?? 0) + (mCity.merchantLinkVp ?? 0);
  }

  // 5. Built links & network expansion
  const eraLinks = state.builtLinks[era];
  for (const [edgeId, ownerId] of Object.entries(eraLinks)) {
    if (ownerId !== playerId) continue;
    const edge = EDGE_BY_ID[edgeId];
    if (!edge) continue;

    const confirmedLinkVp =
      (cityFlippedLinkVp[edge.cityA] ?? 0) +
      (cityFlippedLinkVp[edge.cityB] ?? 0);
    const potentialLinkVp =
      (cityPotentialLinkVp[edge.cityA] ?? 0) +
      (cityPotentialLinkVp[edge.cityB] ?? 0);

    const hubValue =
      (getHighValueCityWeight(edge.cityA) +
        getHighValueCityWeight(edge.cityB)) *
      0.45;

    score += confirmedLinkVp * 2.2 + potentialLinkVp * 0.7 + hubValue;
  }

  // Personal network reach and merchant connectivity bonus
  const personalNet = getPersonalNetwork(state, playerId);
  score += personalNet.length * 0.85;
  if (personalNet.length > 0 && isConnectedToAnyMerchant(state, personalNet)) {
    score += 3.8;
  }

  // 6. Value developing away Level 1 tiles before Canal Era ends
  const level1Remaining = countLevel1MatTiles(player);
  if (era === 'CANAL') {
    score -= level1Remaining * (0.9 + (1 - roundsRemainingInEra / state.maxRounds) * 0.8);
  } else {
    // In Rail Era, keeping total rounds context avoids stale warnings
    score += totalRoundsRemaining * 0;
  }

  return score;
}

function evaluateCandidateMove(
  prevState: GameState,
  nextState: GameState,
  action: GameAction,
  playerId: string,
): number {
  const prevPlayer = getPlayer(prevState, playerId);

  // Note: If the round ended on this action, nextState.era may have transitioned
  // from CANAL to RAIL (clearing Canal links and Level 1 tiles while scoring VP).
  // Scoring nextState directly captures the true post-transition value!
  let score = scoreBoardAndNetwork(nextState, playerId);

  const era = prevState.era;
  const roundsRemainingInEra = Math.max(
    0,
    prevState.maxRounds - prevState.round,
  );

  switch (action.type) {
    case 'LOAN': {
      if (era === 'CANAL' && prevState.round <= 5) {
        if (prevPlayer.money < 14) {
          score += 6.5;
        } else if (prevPlayer.money >= 26) {
          score -= 6.0;
        } else {
          score += 1.0;
        }
      } else if (era === 'RAIL') {
        if (roundsRemainingInEra <= 3) {
          score -= 22.0;
        } else if (prevPlayer.money >= 20) {
          score -= 8.0;
        }
      }
      break;
    }

    case 'DEVELOP': {
      // Extra tactical nudge for clearing Level 1 tiles in Canal Era
      if (era === 'CANAL') {
        const developedCount = action.industries.filter((ind) => {
          const nextTile = prevPlayer.mat[ind][0];
          return nextTile?.level === 1;
        }).length;
        score += developedCount * 2.4;
      }
      break;
    }

    case 'SELL': {
      score += action.sales.length * 3.5;
      if (nextState.pendingFreeDevelop) {
        score += 5.5;
      }
      break;
    }

    case 'FREE_DEVELOP': {
      if (action.industryType === null) {
        score -= 10.0;
      } else {
        const removed = prevPlayer.mat[action.industryType][0];
        score += 5.0;
        if (removed?.level === 1 && era === 'CANAL') {
          score += 6.5;
        }
        if (
          action.industryType === 'POTTERY' &&
          (removed?.level === 2 || removed?.level === 4)
        ) {
          score += 5.5;
        } else if (
          action.industryType === 'COTTON_MILL' ||
          action.industryType === 'MANUFACTURER'
        ) {
          score += 2.5;
        } else if (
          action.industryType === 'COAL_MINE' ||
          action.industryType === 'IRON_WORKS'
        ) {
          score += 2.0;
        }
      }
      break;
    }

    case 'BUILD': {
      if (action.industryType === 'BREWERY') {
        score += 3.0;
      } else if (action.industryType === 'COAL_MINE') {
        score += 2.2;
      }
      break;
    }

    case 'NETWORK': {
      const edgeBonus = action.edgeIds.length === 2 ? 2.4 : 1.2;
      score += edgeBonus;
      break;
    }

    case 'SCOUT': {
      if (era === 'RAIL' && roundsRemainingInEra <= 2) {
        score -= 5.0;
      }
      break;
    }

    case 'PASS': {
      score -= 12.0;
      break;
    }
  }

  return score;
}

export function chooseBotAction(
  state: GameState,
  playerId: string,
): GameAction {
  const legalActions = getLegalActions(state, playerId);
  if (legalActions.length === 0) {
    throw new Error(`No legal actions available for bot player ${playerId}.`);
  }

  let bestAction = legalActions[0];
  let bestScore = -Infinity;

  for (const action of legalActions) {
    const nextState = applyAction(state, action);
    const score = evaluateCandidateMove(state, nextState, action, playerId);
    if (score > bestScore) {
      bestScore = score;
      bestAction = action;
    }
  }

  return bestAction;
}
