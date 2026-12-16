import {
  CITY_BY_ID,
  EDGE_BY_ID,
  TILE_BY_ID,
  applyAction,
  calculateRouteVp,
  consumeBeer,
  consumeCoal,
  consumeIron,
  getIncomeLevelFromSpaces,
  listAvailableBeerSources,
  tileKey,
  totalCubesInMarket,
  type Card,
  type GameAction,
  type GameState,
  type MerchantBonus,
  type PublicGameState,
} from '@brass-clone/engine';
import { publicStateToLegalActionState } from './multiplayerClient';
import {
  INDUSTRY_META,
  formatCardTitle,
  formatMerchantBonus,
} from './uiUtils';

export interface ResourceBreakdown {
  total: number;
  fromBoard: number;
  fromMarket: number;
  marketCost: number;
}

export interface BeerBreakdown {
  total: number;
  fromMerchant: number;
  fromOwnBrewery: number;
  fromOpponentBrewery: number;
  merchantBonuses: MerchantBonus[];
}

export interface ActionPreview {
  kind: 'ACTION' | 'CARD';
  title: string;
  subtitle?: string;
  moneyCost: number;
  moneyGain: number;
  coal: ResourceBreakdown;
  iron: ResourceBreakdown;
  beer: BeerBreakdown;
  incomeSpacesDelta?: number;
  incomeLevelsDelta?: number;
  vpGain?: number;
  notes: string[];
}

const EMPTY_RES: ResourceBreakdown = {
  total: 0,
  fromBoard: 0,
  fromMarket: 0,
  marketCost: 0,
};

const EMPTY_BEER: BeerBreakdown = {
  total: 0,
  fromMerchant: 0,
  fromOwnBrewery: 0,
  fromOpponentBrewery: 0,
  merchantBonuses: [],
};

export function previewActionResources(
  publicState: PublicGameState,
  action: GameAction,
): ActionPreview | null {
  const state: GameState = publicStateToLegalActionState(publicState);
  const viewer = publicState.viewer;
  const notes: string[] = [];

  if (action.type === 'PASS') {
    return {
      kind: 'ACTION',
      title: 'Pass Turn Action',
      subtitle: 'Discard selected card and end this action.',
      moneyCost: 0,
      moneyGain: 0,
      coal: EMPTY_RES,
      iron: EMPTY_RES,
      beer: EMPTY_BEER,
      notes: ['£0 spent (helps maintain earlier turn order next round).'],
    };
  }

  if (action.type === 'LOAN') {
    const currentLvl = getIncomeLevelFromSpaces(viewer.incomeSpaces);
    return {
      kind: 'ACTION',
      title: 'Take £30 Bank Loan',
      subtitle: `Income drops from ${currentLvl >= 0 ? `+${currentLvl}` : currentLvl} to ${currentLvl - 3 >= 0 ? `+${currentLvl - 3}` : currentLvl - 3}`,
      moneyCost: 0,
      moneyGain: 30,
      coal: EMPTY_RES,
      iron: EMPTY_RES,
      beer: EMPTY_BEER,
      incomeLevelsDelta: -3,
      notes: ['Gain £30 immediately; income level drops by 3.'],
    };
  }

  if (action.type === 'SCOUT') {
    return {
      kind: 'ACTION',
      title: 'Scout Wild Cards',
      subtitle: 'Discard 3 non-wild cards from hand',
      moneyCost: 0,
      moneyGain: 0,
      coal: EMPTY_RES,
      iron: EMPTY_RES,
      beer: EMPTY_BEER,
      notes: ['Gain 1 Wild Location card and 1 Wild Industry card.'],
    };
  }

  if (action.type === 'DEVELOP') {
    const count = action.industries.length;
    const beforeIronMarket = totalCubesInMarket(state.ironMarket);
    const ironRes = consumeIron(state, count);
    if (!ironRes.ok) return null;
    const afterIronMarket = totalCubesInMarket(ironRes.state.ironMarket);
    const fromMarket = Math.max(0, beforeIronMarket - afterIronMarket);
    const fromBoard = count - fromMarket;
    const labels = action.industries
      .map((ind) => INDUSTRY_META[ind].label)
      .join(' + ');

    if (fromBoard > 0) {
      notes.push(`${fromBoard} Iron pulled free from board Iron Works.`);
    }
    if (fromMarket > 0) {
      notes.push(
        `${fromMarket} Iron bought from Iron Market (£${ironRes.cost}).`,
      );
    }

    return {
      kind: 'ACTION',
      title: `Develop ${labels}`,
      subtitle: `Remove ${count} lowest tile${count > 1 ? 's' : ''} from mat`,
      moneyCost: ironRes.cost,
      moneyGain: 0,
      coal: EMPTY_RES,
      iron: {
        total: count,
        fromBoard,
        fromMarket,
        marketCost: ironRes.cost,
      },
      beer: EMPTY_BEER,
      notes,
    };
  }

  if (action.type === 'NETWORK') {
    const isCanal = state.era === 'CANAL';
    const baseCost = isCanal ? 3 : action.edgeIds.length === 1 ? 5 : 15;
    let working = state;
    let coalFromBoard = 0;
    let coalFromMarket = 0;
    let coalMarketCost = 0;
    let beerFromOwn = 0;
    let beerFromOpp = 0;

    if (!isCanal) {
      for (let i = 0; i < action.edgeIds.length; i++) {
        const edge = EDGE_BY_ID[action.edgeIds[i]];
        if (!edge) return null;
        const beforeCoalMkt = totalCubesInMarket(working.coalMarket);
        const coalRes = consumeCoal(working, [edge.cityA, edge.cityB], 1);
        if (!coalRes.ok) return null;
        const afterCoalMkt = totalCubesInMarket(coalRes.state.coalMarket);
        const mktUsed = Math.max(0, beforeCoalMkt - afterCoalMkt);
        coalFromMarket += mktUsed;
        coalFromBoard += 1 - mktUsed;
        coalMarketCost += coalRes.cost;
        working = coalRes.state;

        if (i === 1) {
          const sources = listAvailableBeerSources(
            working,
            action.playerId,
            [edge.cityA, edge.cityB],
          );
          const chosen = action.beerSource ?? sources[0];
          if (!chosen) return null;
          if (chosen.kind === 'BREWERY') {
            const bTile =
              working.boardTiles[tileKey(chosen.cityId, chosen.slotIndex)];
            if (bTile?.ownerId === action.playerId) beerFromOwn += 1;
            else beerFromOpp += 1;
          }
          const beerRes = consumeBeer(
            working,
            action.playerId,
            [edge.cityA, edge.cityB],
            1,
            [chosen],
          );
          if (!beerRes.ok) return null;
          working = beerRes.state;
        }

        working = {
          ...working,
          builtLinks: {
            ...working.builtLinks,
            RAIL: {
              ...working.builtLinks.RAIL,
              [edge.id]: action.playerId,
            },
          },
        };
      }
    }

    const totalCost = baseCost + coalMarketCost;
    const edgeNames = action.edgeIds
      .map((id) => {
        const e = EDGE_BY_ID[id];
        if (!e) return id;
        return `${CITY_BY_ID[e.cityA]?.name ?? e.cityA}–${CITY_BY_ID[e.cityB]?.name ?? e.cityB}`;
      })
      .join(' & ');

    if (!isCanal) {
      if (coalFromBoard > 0) {
        notes.push(`${coalFromBoard} Coal free from nearest connected mine.`);
      }
      if (coalFromMarket > 0) {
        notes.push(
          `${coalFromMarket} Coal from Market (£${coalMarketCost}).`,
        );
      }
      if (action.edgeIds.length === 2) {
        notes.push(
          beerFromOwn > 0
            ? '1 Beer from your own Brewery (no link needed).'
            : '1 Beer from connected opponent Brewery.',
        );
      }
    } else {
      notes.push('Canal link costs £3 (no coal or beer needed).');
    }

    const routeVpTotal = action.edgeIds.reduce(
      (sum, id) => sum + calculateRouteVp(publicState, id),
      0,
    );
    notes.push(
      `Current era scoring value: +${routeVpTotal} VP (${action.edgeIds.length > 1 ? 'combined links' : 'this link'}).`,
    );

    return {
      kind: 'ACTION',
      title: isCanal
        ? `Lay Canal: ${edgeNames}`
        : action.edgeIds.length === 2
          ? `Double Rail: ${edgeNames}`
          : `Lay Rail: ${edgeNames}`,
      subtitle: `Base £${baseCost}${coalMarketCost > 0 ? ` + £${coalMarketCost} Coal Market` : ''}`,
      moneyCost: totalCost,
      moneyGain: 0,
      coal: isCanal
        ? EMPTY_RES
        : {
            total: action.edgeIds.length,
            fromBoard: coalFromBoard,
            fromMarket: coalFromMarket,
            marketCost: coalMarketCost,
          },
      iron: EMPTY_RES,
      beer:
        !isCanal && action.edgeIds.length === 2
          ? {
              total: 1,
              fromMerchant: 0,
              fromOwnBrewery: beerFromOwn,
              fromOpponentBrewery: beerFromOpp,
              merchantBonuses: [],
            }
          : EMPTY_BEER,
      notes,
    };
  }

  if (action.type === 'BUILD') {
    const nextTileDef = viewer.mat[action.industryType][0];
    if (!nextTileDef) return null;

    let working = state;
    let coalFromBoard = 0;
    let coalFromMarket = 0;
    let coalMarketCost = 0;

    if (nextTileDef.coalRequired > 0) {
      const before = totalCubesInMarket(working.coalMarket);
      const coalRes = consumeCoal(
        working,
        [action.cityId],
        nextTileDef.coalRequired,
      );
      if (!coalRes.ok) return null;
      const after = totalCubesInMarket(coalRes.state.coalMarket);
      coalFromMarket = Math.max(0, before - after);
      coalFromBoard = nextTileDef.coalRequired - coalFromMarket;
      coalMarketCost = coalRes.cost;
      working = coalRes.state;
    }

    let ironFromBoard = 0;
    let ironFromMarket = 0;
    let ironMarketCost = 0;

    if (nextTileDef.ironRequired > 0) {
      const before = totalCubesInMarket(working.ironMarket);
      const ironRes = consumeIron(working, nextTileDef.ironRequired);
      if (!ironRes.ok) return null;
      const after = totalCubesInMarket(ironRes.state.ironMarket);
      ironFromMarket = Math.max(0, before - after);
      ironFromBoard = nextTileDef.ironRequired - ironFromMarket;
      ironMarketCost = ironRes.cost;
      working = ironRes.state;
    }

    const totalCost = nextTileDef.cost + coalMarketCost + ironMarketCost;
    let moneyGain = 0;
    let incomeSpacesDelta = 0;

    try {
      const simulated = applyAction(state, action);
      const simPlayer = simulated.players.find((p) => p.id === action.playerId);
      if (simPlayer) {
        const netMoneyChange = simPlayer.money - viewer.money;
        moneyGain = Math.max(0, netMoneyChange + totalCost);
        incomeSpacesDelta = simPlayer.incomeSpaces - viewer.incomeSpaces;
      }
    } catch {
      // Ignore if action triggers round end with empty deck placeholders
    }

    const cityName = CITY_BY_ID[action.cityId]?.name ?? action.cityId;
    const indLabel = INDUSTRY_META[action.industryType].label;
    const existing = state.boardTiles[tileKey(action.cityId, action.slotIndex)];
    if (existing) {
      notes.push(
        `Overbuilds ${existing.ownerId === action.playerId ? 'your' : "opponent's"} L${existing.level} ${indLabel}.`,
      );
    }
    if (coalFromBoard > 0) {
      notes.push(`${coalFromBoard} Coal free from nearest connected mine.`);
    }
    if (coalFromMarket > 0) {
      notes.push(`${coalFromMarket} Coal from Market (£${coalMarketCost}).`);
    }
    if (ironFromBoard > 0) {
      notes.push(`${ironFromBoard} Iron free from board Iron Works.`);
    }
    if (ironFromMarket > 0) {
      notes.push(`${ironFromMarket} Iron from Market (£${ironMarketCost}).`);
    }
    if (moneyGain > 0) {
      notes.push(`Auto-sells produced cubes to Market (+£${moneyGain}).`);
    }

    return {
      kind: 'ACTION',
      title: `Build ${indLabel} L${nextTileDef.level} in ${cityName}`,
      subtitle: `Base £${nextTileDef.cost} • ${nextTileDef.vp} VP / +${nextTileDef.incomeSpaces} Inc when flipped`,
      moneyCost: totalCost,
      moneyGain,
      coal: {
        total: nextTileDef.coalRequired,
        fromBoard: coalFromBoard,
        fromMarket: coalFromMarket,
        marketCost: coalMarketCost,
      },
      iron: {
        total: nextTileDef.ironRequired,
        fromBoard: ironFromBoard,
        fromMarket: ironFromMarket,
        marketCost: ironMarketCost,
      },
      beer: EMPTY_BEER,
      incomeSpacesDelta: incomeSpacesDelta !== 0 ? incomeSpacesDelta : undefined,
      notes,
    };
  }

  if (action.type === 'SELL') {
    let working = state;
    let totalBeer = 0;
    let fromMerchant = 0;
    let fromOwnBrewery = 0;
    let fromOpponentBrewery = 0;
    const merchantBonuses: MerchantBonus[] = [];
    let incomeSpacesDelta = 0;
    let moneyGain = 0;
    let vpGain = 0;

    for (const sale of action.sales) {
      const tKey = tileKey(sale.cityId, sale.slotIndex);
      const tile = working.boardTiles[tKey];
      if (!tile) return null;
      const def = TILE_BY_ID[tile.tileDefId];
      if (!def) return null;

      incomeSpacesDelta += def.incomeSpaces;
      totalBeer += def.beerToSell;

      if (def.beerToSell > 0) {
        const chosen =
          sale.beerSources ??
          listAvailableBeerSources(
            working,
            action.playerId,
            [sale.cityId],
            { merchantId: sale.merchantId, spaceIndex: sale.spaceIndex },
          ).slice(0, def.beerToSell);

        for (const src of chosen) {
          if (src.kind === 'MERCHANT') {
            fromMerchant += 1;
          } else {
            const bTile =
              working.boardTiles[tileKey(src.cityId, src.slotIndex)];
            if (bTile?.ownerId === action.playerId) fromOwnBrewery += 1;
            else fromOpponentBrewery += 1;
          }
        }

        const beerRes = consumeBeer(
          working,
          action.playerId,
          [sale.cityId],
          def.beerToSell,
          chosen,
          { merchantId: sale.merchantId, spaceIndex: sale.spaceIndex },
        );
        if (!beerRes.ok) return null;
        working = beerRes.state;
        for (const bonus of beerRes.consumedMerchantBonuses) {
          merchantBonuses.push(bonus);
          if (bonus === 'MONEY_5') moneyGain += 5;
          if (bonus === 'VP_3') vpGain += 3;
          if (bonus === 'VP_4') vpGain += 4;
          if (bonus === 'INCOME_2') incomeSpacesDelta += 2;
        }
      }
    }

    if (fromMerchant > 0) {
      notes.push(
        `${fromMerchant} Merchant Beer (${merchantBonuses.map(formatMerchantBonus).join(', ')}).`,
      );
    }
    if (fromOwnBrewery > 0) {
      notes.push(`${fromOwnBrewery} Beer from your own Brewery.`);
    }
    if (fromOpponentBrewery > 0) {
      notes.push(`${fromOpponentBrewery} Beer from connected opponent Brewery.`);
    }

    const summary = action.sales
      .map(
        (s) =>
          `${CITY_BY_ID[s.cityId]?.name ?? s.cityId} → ${CITY_BY_ID[s.merchantId]?.name ?? s.merchantId}`,
      )
      .join(', ');

    return {
      kind: 'ACTION',
      title: `Sell ${action.sales.length} Tile${action.sales.length > 1 ? 's' : ''}`,
      subtitle: summary,
      moneyCost: 0,
      moneyGain,
      coal: EMPTY_RES,
      iron: EMPTY_RES,
      beer: {
        total: totalBeer,
        fromMerchant,
        fromOwnBrewery,
        fromOpponentBrewery,
        merchantBonuses,
      },
      incomeSpacesDelta,
      vpGain: vpGain > 0 ? vpGain : undefined,
      notes,
    };
  }

  return null;
}

export function previewCardOpportunities(
  publicState: PublicGameState,
  card: Card,
  legalActions: GameAction[],
): ActionPreview {
  const cardActions = legalActions.filter(
    (a) => 'cardId' in a && a.cardId === card.id,
  );
  const buildActions = cardActions.filter(
    (a): a is Extract<GameAction, { type: 'BUILD' }> => a.type === 'BUILD',
  );
  const networkCount = cardActions.filter((a) => a.type === 'NETWORK').length;
  const sellCount = cardActions.filter((a) => a.type === 'SELL').length;
  const devCount = cardActions.filter((a) => a.type === 'DEVELOP').length;

  const notes: string[] = [];
  let minBuildCost = 0;
  let sampleCoal = EMPTY_RES;
  let sampleIron = EMPTY_RES;

  if (buildActions.length > 0) {
    // Deduplicate by (cityId, industryType) and preview up to 3 options
    const seen = new Set<string>();
    const samples: ActionPreview[] = [];
    for (const act of buildActions) {
      const k = `${act.cityId}:${act.industryType}`;
      if (seen.has(k)) continue;
      seen.add(k);
      const prev = previewActionResources(publicState, act);
      if (prev) samples.push(prev);
    }
    samples.sort((a, b) => a.moneyCost - b.moneyCost);
    if (samples.length > 0) {
      minBuildCost = samples[0].moneyCost;
      sampleCoal = samples[0].coal;
      sampleIron = samples[0].iron;
      const topLabels = samples
        .slice(0, 3)
        .map(
          (s) =>
            `${s.title.replace(/^Build /, '')} (£${s.moneyCost}${s.coal.total > 0 ? `, ${s.coal.total}C` : ''}${s.iron.total > 0 ? `, ${s.iron.total}I` : ''})`,
        );
      notes.push(`Can build: ${topLabels.join(' • ')}`);
    }
  } else {
    notes.push(
      'No legal Builds with this card right now — usable for Network, Develop, Sell, Loan, Scout, or Pass.',
    );
  }

  return {
    kind: 'CARD',
    title: `Card Preview: ${formatCardTitle(card)}`,
    subtitle: `${buildActions.length} Build • ${networkCount} Network • ${devCount} Develop • ${sellCount} Sell`,
    moneyCost: minBuildCost,
    moneyGain: 0,
    coal: sampleCoal,
    iron: sampleIron,
    beer: EMPTY_BEER,
    notes,
  };
}
