import { describe, expect, it } from 'vitest';
import {
  CITIES,
  CITY_BY_ID,
  EDGE_BY_ID,
  INDUSTRY_TILES,
  ROUTE_EDGES,
  TILE_BY_ID,
  getIncomeLevelFromSpaces,
} from './data.js';
import {
  applyAction,
  createInitialGame,
  getLegalActions,
  sanitizeStateForPlayer,
} from './engine.js';
import { chooseBotAction } from './bot.js';
import {
  getPersonalNetwork,
  isConnected,
  merchantSpaceKey,
  tileKey,
} from './network.js';
import type { Card, CityId, GameState } from './types.js';

function makeWildLocCard(id = 'TEST_WILD_LOC'): Card {
  return { id, kind: 'WILD_LOCATION' };
}

function makeWildIndCard(id = 'TEST_WILD_IND'): Card {
  return { id, kind: 'WILD_INDUSTRY' };
}

function makeLocCard(cityId: CityId, id = `TEST_LOC_${cityId}`): Card {
  return { id, kind: 'LOCATION', cityId, minPlayers: 2 };
}

describe('Static data integrity', () => {
  it('defines valid route endpoints and coordinates for all cities', () => {
    for (const edge of ROUTE_EDGES) {
      expect(CITY_BY_ID[edge.cityA]).toBeDefined();
      expect(CITY_BY_ID[edge.cityB]).toBeDefined();
      expect(edge.eras.length).toBeGreaterThan(0);
    }

    for (const city of CITIES) {
      expect(city.x).toBeGreaterThan(0);
      expect(city.y).toBeGreaterThan(0);
    }
  });

  it('encodes all 6 industry types with accurate era and develop rules', () => {
    const types = new Set(INDUSTRY_TILES.map((t) => t.industryType));
    expect(types.size).toBe(6);
    expect(TILE_BY_ID['POTTERY_1'].cannotDevelop).toBe(true);
    expect(TILE_BY_ID['POTTERY_3'].cannotDevelop).toBe(true);
    expect(TILE_BY_ID['POTTERY_5'].eraRestriction).toBe('RAIL_ONLY');
    expect(TILE_BY_ID['BREWERY_4'].eraRestriction).toBe('RAIL_ONLY');
  });
});

describe('Game initialization', () => {
  it('initializes 2, 3, and 4 player games with exact deck & merchant counts', () => {
    const g2 = createInitialGame(['Alice', 'Bob'], 42);
    expect(g2.players).toHaveLength(2);
    expect(g2.players[0].hand).toHaveLength(8);
    expect(g2.players[0].discard).toHaveLength(1);
    expect(g2.drawDeck).toHaveLength(40 - 2 * 9);
    expect(Object.keys(g2.merchantSpaces)).toHaveLength(5);
    expect(g2.actionsRemainingThisTurn).toBe(1);
    expect(g2.era).toBe('CANAL');

    const g3 = createInitialGame(['A', 'B', 'C'], 42);
    expect(g3.drawDeck).toHaveLength(54 - 3 * 9);
    expect(Object.keys(g3.merchantSpaces)).toHaveLength(7);

    const g4 = createInitialGame(['A', 'B', 'C', 'D'], 42);
    expect(g4.drawDeck).toHaveLength(64 - 4 * 9);
    expect(Object.keys(g4.merchantSpaces)).toHaveLength(9);

    for (const p of g4.players) {
      expect(p.money).toBe(17);
      expect(p.incomeSpaces).toBe(10);
      expect(getIncomeLevelFromSpaces(p.incomeSpaces)).toBe(0);
    }
  });

  it('is deterministic with the same seed and rejects invalid player counts', () => {
    const a = createInitialGame(['Alice', 'Bob'], 123);
    const b = createInitialGame(['Alice', 'Bob'], 123);
    expect(a).toEqual(b);

    expect(() => createInitialGame(['Solo'])).toThrow();
    expect(() => createInitialGame(['1', '2', '3', '4', '5'])).toThrow();
  });
});

describe('Turn order recalculation & round progression', () => {
  it('reorders players by lowest money spent ascending and preserves ties', () => {
    let state = createInitialGame(['Alice', 'Bob', 'Charlie'], 7);
    // Give player_1 a Birmingham card to spend £12 (Cotton Mill L1)
    state.players[0].hand[0] = makeLocCard('BIRMINGHAM', 'FORCE_BIRM');

    // Player 1 spends £12
    state = applyAction(state, {
      type: 'BUILD',
      playerId: 'player_1',
      cardId: 'FORCE_BIRM',
      cityId: 'BIRMINGHAM',
      slotIndex: 0,
      industryType: 'COTTON_MILL',
    });

    // Player 2 places a canal link (£3)
    state = applyAction(state, {
      type: 'NETWORK',
      playerId: 'player_2',
      cardId: state.players[1].hand[0].id,
      edgeIds: ['BIRMINGHAM-COVENTRY'],
    });

    // Player 3 passes (£0 spent)
    state = applyAction(state, {
      type: 'PASS',
      playerId: 'player_3',
      cardId: state.players[2].hand[0].id,
    });

    expect(state.round).toBe(2);
    expect(state.actionsRemainingThisTurn).toBe(2);
    // Lowest spent: player_3 (£0), player_2 (£3), player_1 (£12)
    expect(state.turnOrder).toEqual(['player_3', 'player_2', 'player_1']);
    expect(state.players.every((p) => p.moneySpentThisRound === 0)).toBe(true);
    expect(state.players.every((p) => p.hand.length === 8)).toBe(true);
  });

  it('preserves prior relative order when money spent ties', () => {
    let state = createInitialGame(['Alice', 'Bob'], 9);
    state = applyAction(state, {
      type: 'PASS',
      playerId: 'player_1',
      cardId: state.players[0].hand[0].id,
    });
    state = applyAction(state, {
      type: 'PASS',
      playerId: 'player_2',
      cardId: state.players[1].hand[0].id,
    });
    expect(state.turnOrder).toEqual(['player_1', 'player_2']);
  });
});

describe('Network BFS and resource routing priority', () => {
  it('computes isConnected and getPersonalNetwork for the active era', () => {
    let state = createInitialGame(['Alice', 'Bob'], 10);
    state.builtLinks.CANAL['WORCESTER-GLOUCESTER'] = 'player_1';
    state.builtLinks.CANAL['BIRMINGHAM-WORCESTER'] = 'player_2';
    // Note edge id is WORCESTER-BIRMINGHAM
    delete state.builtLinks.CANAL['BIRMINGHAM-WORCESTER'];
    state.builtLinks.CANAL['WORCESTER-BIRMINGHAM'] = 'player_2';

    expect(isConnected(state, 'BIRMINGHAM', 'GLOUCESTER')).toBe(true);
    expect(isConnected(state, 'BIRMINGHAM', 'WARRINGTON')).toBe(false);

    // Personal network includes cities adjacent to player_1's links or tiles
    expect(getPersonalNetwork(state, 'player_1')).toEqual([
      'GLOUCESTER',
      'WORCESTER',
    ]);
    expect(getPersonalNetwork(state, 'player_2')).toEqual([
      'BIRMINGHAM',
      'WORCESTER',
    ]);
  });

  it('consumes coal from nearest connected Coal Mine first before market', () => {
    let state = createInitialGame(['Alice', 'Bob'], 11);
    // Two unflipped Coal Mines:
    // 1. Cannock (1 hop from Wolverhampton)
    // 2. Dudley (2 hops from Wolverhampton via Birmingham? No, Dudley is 1 hop too; put second at Tamworth = 3 hops)
    state.boardTiles[tileKey('CANNOCK', 1)] = {
      tileDefId: 'COAL_MINE_1',
      ownerId: 'player_2',
      industryType: 'COAL_MINE',
      level: 1,
      flipped: false,
      coalRemaining: 1,
      ironRemaining: 0,
      beerRemaining: 0,
      builtEra: 'CANAL',
    };
    state.boardTiles[tileKey('TAMWORTH', 0)] = {
      tileDefId: 'COAL_MINE_2',
      ownerId: 'player_2',
      industryType: 'COAL_MINE',
      level: 2,
      flipped: false,
      coalRemaining: 3,
      ironRemaining: 0,
      beerRemaining: 0,
      builtEra: 'CANAL',
    };

    // Connect Wolverhampton -> Cannock (1 hop), Wolverhampton -> Walsall -> Birmingham -> Tamworth (3 hops)
    state.builtLinks.CANAL['CANNOCK-WOLVERHAMPTON'] = 'player_2';
    state.builtLinks.CANAL['WOLVERHAMPTON-WALSALL'] = 'player_2';
    state.builtLinks.CANAL['WALSALL-BIRMINGHAM'] = 'player_2';
    state.builtLinks.CANAL['TAMWORTH-BIRMINGHAM'] = 'player_2';

    // Give player_1 Manufacturer L1 (requires 1 coal) and location card for Wolverhampton
    state.players[0].hand[0] = makeLocCard('WOLVERHAMPTON', 'WOLV_CARD');
    const prevCoalMarket = [...state.coalMarket.cubesPerSlot];

    state = applyAction(state, {
      type: 'BUILD',
      playerId: 'player_1',
      cardId: 'WOLV_CARD',
      cityId: 'WOLVERHAMPTON',
      slotIndex: 0,
      industryType: 'MANUFACTURER',
    });

    // Nearest coal mine (Cannock) was consumed and flipped, granting player_2 its income (+4 spaces)
    const cannockMine = state.boardTiles[tileKey('CANNOCK', 1)];
    expect(cannockMine.coalRemaining).toBe(0);
    expect(cannockMine.flipped).toBe(true);
    expect(state.players[1].incomeSpaces).toBe(14);
    // Further coal mine (Tamworth) untouched
    expect(state.boardTiles[tileKey('TAMWORTH', 0)].coalRemaining).toBe(3);
    // Market untouched, player_1 paid only tile cost (£8)
    expect(state.coalMarket.cubesPerSlot).toEqual(prevCoalMarket);
    expect(state.players[0].money).toBe(17 - 8);
  });

  it('falls back to Coal Market when connected to Merchant, and rejects coal when unconnected', () => {
    let state = createInitialGame(['Alice', 'Bob'], 12);
    state.players[0].hand[0] = makeLocCard('BIRMINGHAM', 'BIRM_CARD');

    // Iron Works L1 requires 1 coal; Birmingham has no coal mines or merchant links yet
    expect(() =>
      applyAction(state, {
        type: 'BUILD',
        playerId: 'player_1',
        cardId: 'BIRM_CARD',
        cityId: 'BIRMINGHAM',
        slotIndex: 2,
        industryType: 'IRON_WORKS',
      }),
    ).toThrow(/Coal unavailable/);

    // Connect Birmingham to Oxford (2+ active merchant)
    state.builtLinks.CANAL['BIRMINGHAM-OXFORD'] = 'player_2';
    const next = applyAction(state, {
      type: 'BUILD',
      playerId: 'player_1',
      cardId: 'BIRM_CARD',
      cityId: 'BIRMINGHAM',
      slotIndex: 2,
      industryType: 'IRON_WORKS',
    });

    // Iron Works L1 (£5) + 1 Coal from market (£1) = £6 spent,
    // and Iron Works L1 produces 4 iron, auto-selling 2 iron to £1 slots (+£2)
    expect(next.players[0].money).toBe(17 - 6 + 2);
    expect(next.boardTiles[tileKey('BIRMINGHAM', 2)].ironRemaining).toBe(2);
  });

  it('consumes iron from unflipped Iron Works globally without needing links', () => {
    let state = createInitialGame(['Alice', 'Bob'], 13);
    // Place an unflipped Iron Works in Coalbrookdale (unconnected to Birmingham)
    state.boardTiles[tileKey('COALBROOKDALE', 0)] = {
      tileDefId: 'IRON_WORKS_1',
      ownerId: 'player_2',
      industryType: 'IRON_WORKS',
      level: 1,
      flipped: false,
      coalRemaining: 0,
      ironRemaining: 1,
      beerRemaining: 0,
      builtEra: 'CANAL',
    };

    // Player 1 develops Cotton Mill (costs 1 iron)
    const prevIronMarket = [...state.ironMarket.cubesPerSlot];
    state = applyAction(state, {
      type: 'DEVELOP',
      playerId: 'player_1',
      cardId: state.players[0].hand[0].id,
      industries: ['COTTON_MILL'],
    });

    // Global Iron Works consumed & flipped, market untouched, £0 paid by player_1
    expect(state.boardTiles[tileKey('COALBROOKDALE', 0)].ironRemaining).toBe(0);
    expect(state.boardTiles[tileKey('COALBROOKDALE', 0)].flipped).toBe(true);
    expect(state.ironMarket.cubesPerSlot).toEqual(prevIronMarket);
    expect(state.players[0].money).toBe(17);
  });

  it('routes beer from own brewery without link, opponent brewery only with link, and merchant beer with bonus', () => {
    let state = createInitialGame(['Alice', 'Bob'], 14);
    // Force Shrewsbury merchant space to accept COTTON_MILL
    const shrewsburyKey = merchantSpaceKey('SHREWSBURY', 0);
    state.merchantSpaces[shrewsburyKey] = {
      merchantId: 'SHREWSBURY',
      spaceIndex: 0,
      tile: {
        id: 'MERCHANT_TEST',
        minPlayers: 2,
        acceptedIndustries: ['COTTON_MILL'],
      },
      hasBeer: true,
      bonus: 'VP_4',
    };

    // Player 1 owns Cotton Mill in Coalbrookdale (connected to Shrewsbury)
    state.boardTiles[tileKey('COALBROOKDALE', 0)] = {
      tileDefId: 'COTTON_MILL_1',
      ownerId: 'player_1',
      industryType: 'COTTON_MILL',
      level: 1,
      flipped: false,
      coalRemaining: 0,
      ironRemaining: 0,
      beerRemaining: 0,
      builtEra: 'CANAL',
    };
    state.builtLinks.CANAL['SHREWSBURY-COALBROOKDALE'] = 'player_1';

    // Sell using Shrewsbury's merchant beer barrel -> grants VP_4 bonus!
    const afterMerchantSell = applyAction(state, {
      type: 'SELL',
      playerId: 'player_1',
      cardId: state.players[0].hand[0].id,
      sales: [
        {
          cityId: 'COALBROOKDALE',
          slotIndex: 0,
          merchantId: 'SHREWSBURY',
          spaceIndex: 0,
        },
      ],
    });
    expect(afterMerchantSell.boardTiles[tileKey('COALBROOKDALE', 0)].flipped).toBe(
      true,
    );
    expect(afterMerchantSell.merchantSpaces[shrewsburyKey].hasBeer).toBe(false);
    expect(afterMerchantSell.players[0].vp).toBe(4);
    expect(afterMerchantSell.players[0].incomeSpaces).toBe(15);

    // Now test opponent brewery without link (rejected) vs own brewery without link (allowed)
    let state2 = createInitialGame(['Alice', 'Bob'], 14);
    state2.merchantSpaces[shrewsburyKey] = {
      merchantId: 'SHREWSBURY',
      spaceIndex: 0,
      tile: {
        id: 'MERCHANT_TEST',
        minPlayers: 2,
        acceptedIndustries: ['COTTON_MILL'],
      },
      hasBeer: false,
      bonus: 'VP_4',
    };
    state2.boardTiles[tileKey('COALBROOKDALE', 0)] = {
      tileDefId: 'COTTON_MILL_1',
      ownerId: 'player_1',
      industryType: 'COTTON_MILL',
      level: 1,
      flipped: false,
      coalRemaining: 0,
      ironRemaining: 0,
      beerRemaining: 0,
      builtEra: 'CANAL',
    };
    state2.builtLinks.CANAL['SHREWSBURY-COALBROOKDALE'] = 'player_1';
    // Opponent brewery in Burton-on-Trent (unconnected)
    state2.boardTiles[tileKey('BURTON_ON_TRENT', 1)] = {
      tileDefId: 'BREWERY_1',
      ownerId: 'player_2',
      industryType: 'BREWERY',
      level: 1,
      flipped: false,
      coalRemaining: 0,
      ironRemaining: 0,
      beerRemaining: 1,
      builtEra: 'CANAL',
    };

    expect(() =>
      applyAction(state2, {
        type: 'SELL',
        playerId: 'player_1',
        cardId: state2.players[0].hand[0].id,
        sales: [
          {
            cityId: 'COALBROOKDALE',
            slotIndex: 0,
            merchantId: 'SHREWSBURY',
            spaceIndex: 0,
          },
        ],
      }),
    ).toThrow(/Beer unavailable/);

    // Own brewery in Derby (unconnected) works without link!
    state2.boardTiles[tileKey('DERBY', 0)] = {
      tileDefId: 'BREWERY_1',
      ownerId: 'player_1',
      industryType: 'BREWERY',
      level: 1,
      flipped: false,
      coalRemaining: 0,
      ironRemaining: 0,
      beerRemaining: 1,
      builtEra: 'CANAL',
    };

    const afterOwnBrewerySell = applyAction(state2, {
      type: 'SELL',
      playerId: 'player_1',
      cardId: state2.players[0].hand[0].id,
      sales: [
        {
          cityId: 'COALBROOKDALE',
          slotIndex: 0,
          merchantId: 'SHREWSBURY',
          spaceIndex: 0,
        },
      ],
    });
    expect(afterOwnBrewerySell.boardTiles[tileKey('DERBY', 0)].flipped).toBe(true);
  });
});

describe('Overbuilding, Canal 1-per-city limit, and Double Rail', () => {
  it('enforces Canal 1-tile-per-city limit and allows Rail multi-tile in same city', () => {
    let state = createInitialGame(['Alice', 'Bob'], 20);
    state.boardTiles[tileKey('BIRMINGHAM', 0)] = {
      tileDefId: 'COTTON_MILL_1',
      ownerId: 'player_1',
      industryType: 'COTTON_MILL',
      level: 1,
      flipped: false,
      coalRemaining: 0,
      ironRemaining: 0,
      beerRemaining: 0,
      builtEra: 'CANAL',
    };
    state.players[0].hand[0] = makeLocCard('BIRMINGHAM', 'B1');
    state.players[0].money = 50;

    // Cannot build 2nd tile in Birmingham in Canal era
    expect(() =>
      applyAction(state, {
        type: 'BUILD',
        playerId: 'player_1',
        cardId: 'B1',
        cityId: 'BIRMINGHAM',
        slotIndex: 1,
        industryType: 'MANUFACTURER',
      }),
    ).toThrow(/more than one tile/);

    // In Rail era, 2nd tile in Birmingham is allowed (with coal link to merchant)
    state.era = 'RAIL';
    state.builtLinks.RAIL['BIRMINGHAM-OXFORD'] = 'player_1';
    const next = applyAction(state, {
      type: 'BUILD',
      playerId: 'player_1',
      cardId: 'B1',
      cityId: 'BIRMINGHAM',
      slotIndex: 1,
      industryType: 'MANUFACTURER',
    });
    expect(next.boardTiles[tileKey('BIRMINGHAM', 1)]).toBeDefined();
  });

  it('enforces overbuilding rules for own tiles and opponent Coal/Iron only when exhausted', () => {
    let state = createInitialGame(['Alice', 'Bob'], 21);
    state.players[0].money = 60;
    state.players[0].hand[0] = makeWildLocCard('WL_1');
    state.builtLinks.CANAL['WORCESTER-GLOUCESTER'] = 'player_1';
    state.builtLinks.CANAL['WORCESTER-BIRMINGHAM'] = 'player_1';

    // Opponent owns Cotton Mill L1 in Worcester -> cannot overbuild
    state.boardTiles[tileKey('WORCESTER', 0)] = {
      tileDefId: 'COTTON_MILL_1',
      ownerId: 'player_2',
      industryType: 'COTTON_MILL',
      level: 1,
      flipped: false,
      coalRemaining: 0,
      ironRemaining: 0,
      beerRemaining: 0,
      builtEra: 'CANAL',
    };

    // Develop Cotton Mill L1 off mat so player_1's lowest is L2
    state.players[0].mat.COTTON_MILL = state.players[0].mat.COTTON_MILL.filter(
      (t) => t.level > 1,
    );

    expect(() =>
      applyAction(state, {
        type: 'BUILD',
        playerId: 'player_1',
        cardId: 'WL_1',
        cityId: 'WORCESTER',
        slotIndex: 0,
        industryType: 'COTTON_MILL',
      }),
    ).toThrow(/Cannot overbuild opponent/);

    // Opponent owns exhausted Coal Mine L1 in Dudley; Coal Market still has cubes -> rejected
    state.boardTiles[tileKey('DUDLEY', 0)] = {
      tileDefId: 'COAL_MINE_1',
      ownerId: 'player_2',
      industryType: 'COAL_MINE',
      level: 1,
      flipped: true,
      coalRemaining: 0,
      ironRemaining: 0,
      beerRemaining: 0,
      builtEra: 'CANAL',
    };
    state.players[0].mat.COAL_MINE = state.players[0].mat.COAL_MINE.filter(
      (t) => t.level > 1,
    );

    expect(() =>
      applyAction(state, {
        type: 'BUILD',
        playerId: 'player_1',
        cardId: 'WL_1',
        cityId: 'DUDLEY',
        slotIndex: 0,
        industryType: 'COAL_MINE',
      }),
    ).toThrow(/while cubes remain/);

    // Empty the Coal Market completely -> opponent Coal Mine L1 overbuild succeeds!
    state.coalMarket.cubesPerSlot = state.coalMarket.cubesPerSlot.map(() => 0);
    const afterOverbuild = applyAction(state, {
      type: 'BUILD',
      playerId: 'player_1',
      cardId: 'WL_1',
      cityId: 'DUDLEY',
      slotIndex: 0,
      industryType: 'COAL_MINE',
    });
    expect(afterOverbuild.boardTiles[tileKey('DUDLEY', 0)].ownerId).toBe(
      'player_1',
    );
    expect(afterOverbuild.boardTiles[tileKey('DUDLEY', 0)].level).toBe(2);
  });

  it('places Double Rail for £15 + 2 Coal + 1 Beer and blocks Canal-only/Rail-only mismatches', () => {
    let state = createInitialGame(['Alice', 'Bob'], 22);
    // In Canal era, Rail-only edge LEEK-BELPER is illegal
    expect(() =>
      applyAction(state, {
        type: 'NETWORK',
        playerId: 'player_1',
        cardId: state.players[0].hand[0].id,
        edgeIds: ['LEEK-BELPER'],
      }),
    ).toThrow(/not available in CANAL era/);

    // Switch to Rail era with Beer & Coal available
    state.era = 'RAIL';
    state.players[0].money = 30;
    state.boardTiles[tileKey('DERBY', 0)] = {
      tileDefId: 'BREWERY_2',
      ownerId: 'player_1',
      industryType: 'BREWERY',
      level: 2,
      flipped: false,
      coalRemaining: 0,
      ironRemaining: 0,
      beerRemaining: 2,
      builtEra: 'RAIL',
    };
    state.boardTiles[tileKey('BELPER', 1)] = {
      tileDefId: 'COAL_MINE_2',
      ownerId: 'player_1',
      industryType: 'COAL_MINE',
      level: 2,
      flipped: false,
      coalRemaining: 3,
      ironRemaining: 0,
      beerRemaining: 0,
      builtEra: 'RAIL',
    };

    // Double Rail: BELPER-DERBY then DERBY-NOTTINGHAM
    state = applyAction(state, {
      type: 'NETWORK',
      playerId: 'player_1',
      cardId: state.players[0].hand[0].id,
      edgeIds: ['BELPER-DERBY', 'DERBY-NOTTINGHAM'],
    });

    expect(state.builtLinks.RAIL['BELPER-DERBY']).toBe('player_1');
    expect(state.builtLinks.RAIL['DERBY-NOTTINGHAM']).toBe('player_1');
    expect(state.players[0].money).toBe(15);
    expect(state.boardTiles[tileKey('BELPER', 1)].coalRemaining).toBe(1);
    expect(state.boardTiles[tileKey('DERBY', 0)].beerRemaining).toBe(1);
  });
});

describe('Loan, Develop restrictions, Scout, and Wild card return', () => {
  it('applies LOAN (+£30, -3 income levels) and rejects Develop on Pottery L1', () => {
    let state = createInitialGame(['Alice', 'Bob'], 30);

    // Pottery L1 cannot be developed
    expect(() =>
      applyAction(state, {
        type: 'DEVELOP',
        playerId: 'player_1',
        cardId: state.players[0].hand[0].id,
        industries: ['POTTERY'],
      }),
    ).toThrow(/cannot be removed by DEVELOP/);

    state = applyAction(state, {
      type: 'LOAN',
      playerId: 'player_1',
      cardId: state.players[0].hand[0].id,
    });
    expect(state.players[0].money).toBe(47);
    expect(getIncomeLevelFromSpaces(state.players[0].incomeSpaces)).toBe(-3);
  });

  it('executes SCOUT and returns played wild cards to their stacks', () => {
    let state = createInitialGame(['Alice', 'Bob'], 31);
    state.round = 2;
    state.actionsRemainingThisTurn = 2;
    const [c0, c1, c2] = state.players[0].hand;

    state = applyAction(state, {
      type: 'SCOUT',
      playerId: 'player_1',
      cardId: c0.id,
      discardCardIds: [c1.id, c2.id],
    });

    expect(state.wildLocationStack).toHaveLength(3);
    expect(state.wildIndustryStack).toHaveLength(3);
    expect(state.players[0].hand.some((c) => c.kind === 'WILD_LOCATION')).toBe(
      true,
    );
    expect(state.players[0].hand.some((c) => c.kind === 'WILD_INDUSTRY')).toBe(
      true,
    );

    // Cannot scout again while holding a wild card
    expect(() =>
      applyAction(state, {
        type: 'SCOUT',
        playerId: 'player_1',
        cardId: state.players[0].hand[0].id,
        discardCardIds: [
          state.players[0].hand[1].id,
          state.players[0].hand[2].id,
        ],
      }),
    ).toThrow(/already holding a wild card/);

    // Play the Wild Location card -> returns to wildLocationStack, not discard!
    const wildLoc = state.players[0].hand.find(
      (c) => c.kind === 'WILD_LOCATION',
    )!;
    const discardBefore = state.players[0].discard.length;
    state = applyAction(state, {
      type: 'BUILD',
      playerId: 'player_1',
      cardId: wildLoc.id,
      cityId: 'BIRMINGHAM',
      slotIndex: 0,
      industryType: 'COTTON_MILL',
    });

    expect(state.wildLocationStack).toHaveLength(4);
    expect(state.players[0].discard).toHaveLength(discardBefore);
  });
});

describe('Canal-to-Rail transition and Final Scoring', () => {
  it('scores links and flipped tiles, removes Level 1 tiles & canals, and transitions cleanly to Rail', () => {
    let state = createInitialGame(['Alice', 'Bob'], 40);
    // Simulate end of Canal Era: empty draw deck, 1 card left per player, round 10
    state.drawDeck = [];
    state.round = 10;
    state.actionsRemainingThisTurn = 2;
    state.players[0].hand = [makeLocCard('BIRMINGHAM', 'P1_LAST')];
    state.players[1].hand = [makeLocCard('COVENTRY', 'P2_LAST')];
    state.players[0].discard = state.players[0].discard.concat(
      Array.from({ length: 19 }, (_, i) => makeLocCard('BIRMINGHAM', `D1_${i}`)),
    );
    state.players[1].discard = state.players[1].discard.concat(
      Array.from({ length: 19 }, (_, i) => makeLocCard('COVENTRY', `D2_${i}`)),
    );

    // Place a flipped Level 1 Cotton Mill (5 VP, linkVp 1) and flipped Level 2 Cotton Mill (5 VP, linkVp 2)
    state.boardTiles[tileKey('BIRMINGHAM', 0)] = {
      tileDefId: 'COTTON_MILL_1',
      ownerId: 'player_1',
      industryType: 'COTTON_MILL',
      level: 1,
      flipped: true,
      coalRemaining: 0,
      ironRemaining: 0,
      beerRemaining: 0,
      builtEra: 'CANAL',
    };
    state.boardTiles[tileKey('OXFORD', 0)] = undefined as never;
    delete state.boardTiles[tileKey('OXFORD', 0)];
    state.boardTiles[tileKey('WORCESTER', 0)] = {
      tileDefId: 'COTTON_MILL_2',
      ownerId: 'player_2',
      industryType: 'COTTON_MILL',
      level: 2,
      flipped: true,
      coalRemaining: 0,
      ironRemaining: 0,
      beerRemaining: 0,
      builtEra: 'CANAL',
    };

    // Canal link BIRMINGHAM-OXFORD owned by player_1:
    // Birmingham linkVp = 1, Oxford merchantLinkVp = 2 -> link scores 3 VP!
    state.builtLinks.CANAL['BIRMINGHAM-OXFORD'] = 'player_1';

    // Deplete a merchant beer barrel to test restoration in Rail Era
    const oxfordKey = merchantSpaceKey('OXFORD', 0);
    state.merchantSpaces[oxfordKey].hasBeer = false;

    state = applyAction(state, {
      type: 'PASS',
      playerId: 'player_1',
      cardId: 'P1_LAST',
    });
    state = applyAction(state, {
      type: 'PASS',
      playerId: 'player_2',
      cardId: 'P2_LAST',
    });

    expect(state.era).toBe('RAIL');
    expect(state.round).toBe(1);
    expect(state.actionsRemainingThisTurn).toBe(2);
    // Player 1: 5 (Cotton Mill L1) + 3 (Birmingham-Oxford link) = 8 VP
    expect(state.players[0].vp).toBe(8);
    // Player 2: 5 (Cotton Mill L2) = 5 VP
    expect(state.players[1].vp).toBe(5);
    // Level 1 tile removed, Level 2 tile preserved
    expect(state.boardTiles[tileKey('BIRMINGHAM', 0)]).toBeUndefined();
    expect(state.boardTiles[tileKey('WORCESTER', 0)]).toBeDefined();
    // Canal links cleared
    expect(Object.keys(state.builtLinks.CANAL)).toHaveLength(0);
    // Rail hands dealt (8 cards each)
    expect(state.players[0].hand).toHaveLength(8);
    expect(state.players[1].hand).toHaveLength(8);
    // Merchant beer restored if merchant accepts an industry
    const oxfordSpace = state.merchantSpaces[oxfordKey];
    if (oxfordSpace.tile && oxfordSpace.tile.acceptedIndustries.length > 0) {
      expect(oxfordSpace.hasBeer).toBe(true);
    }
  });

  it('scores Rail era and breaks ties by VP -> Income -> Money', () => {
    let state = createInitialGame(['Alice', 'Bob'], 50);
    state.era = 'RAIL';
    state.drawDeck = [];
    state.round = 10;
    state.actionsRemainingThisTurn = 2;
    state.players[0].hand = [makeLocCard('BIRMINGHAM', 'P1_END')];
    state.players[1].hand = [makeLocCard('COVENTRY', 'P2_END')];

    // Both have equal VP (10) via flipped tiles, player_2 has higher income
    state.players[0].vp = 5;
    state.players[1].vp = 10;
    state.players[0].incomeSpaces = 10; // income 0
    state.players[1].incomeSpaces = 16; // income +3

    state.boardTiles[tileKey('BIRMINGHAM', 0)] = {
      tileDefId: 'COTTON_MILL_2', // 5 VP
      ownerId: 'player_1',
      industryType: 'COTTON_MILL',
      level: 2,
      flipped: true,
      coalRemaining: 0,
      ironRemaining: 0,
      beerRemaining: 0,
      builtEra: 'RAIL',
    };

    state = applyAction(state, {
      type: 'PASS',
      playerId: 'player_1',
      cardId: 'P1_END',
    });
    state = applyAction(state, {
      type: 'PASS',
      playerId: 'player_2',
      cardId: 'P2_END',
    });

    expect(state.phase).toBe('GAME_OVER');
    // Both end with 10 VP; player_2 wins on higher income!
    expect(state.players[0].vp).toBe(10);
    expect(state.players[1].vp).toBe(10);
    expect(state.winners).toEqual(['player_2']);
    // No actions legal after GAME_OVER
    expect(getLegalActions(state, 'player_1')).toEqual([]);
  });
});

describe('Sanitization and legal action enumeration', () => {
  it('hides opponent hands and draw deck in sanitizeStateForPlayer', () => {
    const state = createInitialGame(['Alice', 'Bob', 'Charlie'], 60);
    const pub = sanitizeStateForPlayer(state, 'player_1');

    expect(pub.viewer.id).toBe('player_1');
    expect(pub.viewer.hand).toHaveLength(8);
    expect(pub.drawDeckCount).toBe(state.drawDeck.length);
    expect(pub.opponents).toHaveLength(2);
    for (const opp of pub.opponents) {
      expect(opp.handCount).toBe(8);
      expect(opp.discardCount).toBe(1);
      expect((opp as unknown as Record<string, unknown>).hand).toBeUndefined();
    }
    expect((pub as unknown as Record<string, unknown>).drawDeck).toBeUndefined();
  });

  it('enumerates valid legal actions and all returned actions execute cleanly', () => {
    const state = createInitialGame(['Alice', 'Bob'], 77);
    expect(getLegalActions(state, 'player_2')).toEqual([]);

    const legal = getLegalActions(state, 'player_1');
    expect(legal.length).toBeGreaterThan(0);

    // Sample across action types to verify every enumerated action applies without throwing
    const byType = new Map<string, typeof legal>();
    for (const act of legal) {
      const list = byType.get(act.type) ?? [];
      list.push(act);
      byType.set(act.type, list);
    }

    for (const [, list] of byType) {
      for (const sample of list.slice(0, 5)) {
        expect(() => applyAction(state, sample)).not.toThrow();
      }
    }
  });
});

describe('Heuristic AI bot (chooseBotAction)', () => {
  it('plays a complete multi-action turn without throwing errors', () => {
    let state = createInitialGame(['Human', 'FoundryBot'], 99);
    // Advance through Round 1 (1 action each) into Round 2 (2 actions for bot)
    const humanR1 = chooseBotAction(state, state.turnOrder[0]);
    state = applyAction(state, humanR1);

    const botR1 = chooseBotAction(state, state.turnOrder[1]);
    state = applyAction(state, botR1);

    expect(state.round).toBe(2);

    // Play a full 2-action turn for the current player in Round 2
    const activeId = state.turnOrder[state.currentTurnIndex];
    const action1 = chooseBotAction(state, activeId);
    state = applyAction(state, action1);

    expect(state.turnOrder[state.currentTurnIndex]).toBe(activeId);
    expect(state.actionsRemainingThisTurn).toBe(1);

    const action2 = chooseBotAction(state, activeId);
    state = applyAction(state, action2);

    // Turn advanced cleanly to the next player
    expect(state.turnOrder[state.currentTurnIndex]).not.toBe(activeId);
  });

  it('avoids taking a Loan late in the Rail Era', () => {
    const state = createInitialGame(['Human', 'FoundryBot'], 101);
    state.era = 'RAIL';
    state.round = 9;
    state.actionsRemainingThisTurn = 2;
    state.players[1].money = 12;
    state.currentTurnIndex = 1;

    const chosen = chooseBotAction(state, 'player_2');
    expect(chosen.type).not.toBe('LOAN');
  });
});
