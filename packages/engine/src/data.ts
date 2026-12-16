import type {
  Card,
  CityId,
  CityNode,
  IndustryTileDef,
  IndustryType,
  MarketTrack,
  MerchantTileDef,
  PlayerMat,
  RouteEdge,
} from './types.js';

export const CITIES: CityNode[] = [
  // Merchants (5)
  {
    id: 'WARRINGTON',
    name: 'Warrington',
    region: 'MERCHANT',
    x: 260,
    y: 120,
    isMerchant: true,
    slots: [],
    merchantSpaces: [
      { minPlayers: 3, bonus: 'MONEY_5' },
      { minPlayers: 3, bonus: 'MONEY_5' },
    ],
    merchantLinkVp: 2,
  },
  {
    id: 'NOTTINGHAM',
    name: 'Nottingham',
    region: 'MERCHANT',
    x: 1260,
    y: 265,
    isMerchant: true,
    slots: [],
    merchantSpaces: [
      { minPlayers: 4, bonus: 'VP_3' },
      { minPlayers: 4, bonus: 'VP_3' },
    ],
    merchantLinkVp: 2,
  },
  {
    id: 'SHREWSBURY',
    name: 'Shrewsbury',
    region: 'MERCHANT',
    x: 160,
    y: 660,
    isMerchant: true,
    slots: [],
    merchantSpaces: [{ minPlayers: 2, bonus: 'VP_4' }],
    merchantLinkVp: 1,
  },
  {
    id: 'GLOUCESTER',
    name: 'Gloucester',
    region: 'MERCHANT',
    x: 320,
    y: 1255,
    isMerchant: true,
    slots: [],
    merchantSpaces: [
      { minPlayers: 2, bonus: 'FREE_DEVELOP' },
      { minPlayers: 2, bonus: 'FREE_DEVELOP' },
    ],
    merchantLinkVp: 2,
  },
  {
    id: 'OXFORD',
    name: 'Oxford',
    region: 'MERCHANT',
    x: 1140,
    y: 1235,
    isMerchant: true,
    slots: [],
    merchantSpaces: [
      { minPlayers: 2, bonus: 'INCOME_2' },
      { minPlayers: 2, bonus: 'INCOME_2' },
    ],
    merchantLinkVp: 2,
  },

  // Teal (North)
  {
    id: 'STOKE_ON_TRENT',
    name: 'Stoke-on-Trent',
    region: 'TEAL',
    x: 445,
    y: 225,
    isMerchant: false,
    slots: [
      { index: 0, allowedIndustries: ['COTTON_MILL', 'MANUFACTURER'] },
      { index: 1, allowedIndustries: ['POTTERY', 'IRON_WORKS'] },
      { index: 2, allowedIndustries: ['MANUFACTURER'] },
    ],
  },
  {
    id: 'LEEK',
    name: 'Leek',
    region: 'TEAL',
    x: 665,
    y: 165,
    isMerchant: false,
    slots: [
      { index: 0, allowedIndustries: ['COTTON_MILL', 'MANUFACTURER'] },
      { index: 1, allowedIndustries: ['COTTON_MILL', 'COAL_MINE'] },
    ],
  },
  {
    id: 'BELPER',
    name: 'Belper',
    region: 'TEAL',
    x: 945,
    y: 145,
    isMerchant: false,
    slots: [
      { index: 0, allowedIndustries: ['COTTON_MILL', 'MANUFACTURER'] },
      { index: 1, allowedIndustries: ['COAL_MINE'] },
      { index: 2, allowedIndustries: ['POTTERY'] },
    ],
  },
  {
    id: 'DERBY',
    name: 'Derby',
    region: 'TEAL',
    x: 985,
    y: 315,
    isMerchant: false,
    slots: [
      { index: 0, allowedIndustries: ['COTTON_MILL', 'BREWERY'] },
      { index: 1, allowedIndustries: ['COTTON_MILL', 'MANUFACTURER'] },
      { index: 2, allowedIndustries: ['IRON_WORKS'] },
    ],
  },
  {
    id: 'UTTOXETER',
    name: 'Uttoxeter',
    region: 'TEAL',
    x: 735,
    y: 335,
    isMerchant: false,
    slots: [
      { index: 0, allowedIndustries: ['MANUFACTURER', 'BREWERY'] },
      { index: 1, allowedIndustries: ['COTTON_MILL', 'BREWERY'] },
    ],
  },

  // Blue (West)
  {
    id: 'STONE',
    name: 'Stone',
    region: 'BLUE',
    x: 455,
    y: 395,
    isMerchant: false,
    slots: [
      { index: 0, allowedIndustries: ['COTTON_MILL', 'BREWERY'] },
      { index: 1, allowedIndustries: ['MANUFACTURER', 'COAL_MINE'] },
    ],
  },
  {
    id: 'STAFFORD',
    name: 'Stafford',
    region: 'BLUE',
    x: 445,
    y: 550,
    isMerchant: false,
    slots: [
      { index: 0, allowedIndustries: ['MANUFACTURER', 'BREWERY'] },
      { index: 1, allowedIndustries: ['POTTERY'] },
    ],
  },
  {
    id: 'CANNOCK',
    name: 'Cannock',
    region: 'BLUE',
    x: 615,
    y: 605,
    isMerchant: false,
    slots: [
      { index: 0, allowedIndustries: ['MANUFACTURER', 'COAL_MINE'] },
      { index: 1, allowedIndustries: ['COAL_MINE'] },
    ],
  },
  {
    id: 'WOLVERHAMPTON',
    name: 'Wolverhampton',
    region: 'BLUE',
    x: 535,
    y: 765,
    isMerchant: false,
    slots: [
      { index: 0, allowedIndustries: ['MANUFACTURER'] },
      { index: 1, allowedIndustries: ['MANUFACTURER', 'COAL_MINE'] },
    ],
  },
  {
    id: 'COALBROOKDALE',
    name: 'Coalbrookdale',
    region: 'BLUE',
    x: 330,
    y: 735,
    isMerchant: false,
    slots: [
      { index: 0, allowedIndustries: ['IRON_WORKS', 'BREWERY'] },
      { index: 1, allowedIndustries: ['IRON_WORKS'] },
      { index: 2, allowedIndustries: ['COAL_MINE'] },
    ],
  },

  // Purple (Mid-East)
  {
    id: 'BURTON_ON_TRENT',
    name: 'Burton-on-Trent',
    region: 'PURPLE',
    x: 965,
    y: 470,
    isMerchant: false,
    slots: [
      { index: 0, allowedIndustries: ['MANUFACTURER', 'COAL_MINE'] },
      { index: 1, allowedIndustries: ['BREWERY'] },
    ],
  },
  {
    id: 'WALSALL',
    name: 'Walsall',
    region: 'PURPLE',
    x: 750,
    y: 695,
    isMerchant: false,
    slots: [
      { index: 0, allowedIndustries: ['IRON_WORKS', 'MANUFACTURER'] },
      { index: 1, allowedIndustries: ['MANUFACTURER', 'BREWERY'] },
    ],
  },
  {
    id: 'TAMWORTH',
    name: 'Tamworth',
    region: 'PURPLE',
    x: 975,
    y: 625,
    isMerchant: false,
    slots: [
      { index: 0, allowedIndustries: ['COTTON_MILL', 'COAL_MINE'] },
      { index: 1, allowedIndustries: ['COTTON_MILL', 'COAL_MINE'] },
    ],
  },
  {
    id: 'NUNEATON',
    name: 'Nuneaton',
    region: 'PURPLE',
    x: 1190,
    y: 710,
    isMerchant: false,
    slots: [
      { index: 0, allowedIndustries: ['MANUFACTURER', 'BREWERY'] },
      { index: 1, allowedIndustries: ['COTTON_MILL', 'COAL_MINE'] },
    ],
  },

  // Red (Center / South-East)
  {
    id: 'BIRMINGHAM',
    name: 'Birmingham',
    region: 'RED',
    x: 815,
    y: 860,
    isMerchant: false,
    slots: [
      { index: 0, allowedIndustries: ['COTTON_MILL', 'MANUFACTURER'] },
      { index: 1, allowedIndustries: ['MANUFACTURER'] },
      { index: 2, allowedIndustries: ['IRON_WORKS'] },
      { index: 3, allowedIndustries: ['MANUFACTURER'] },
    ],
  },
  {
    id: 'COVENTRY',
    name: 'Coventry',
    region: 'RED',
    x: 1210,
    y: 900,
    isMerchant: false,
    slots: [
      { index: 0, allowedIndustries: ['POTTERY'] },
      { index: 1, allowedIndustries: ['MANUFACTURER', 'COAL_MINE'] },
      { index: 2, allowedIndustries: ['IRON_WORKS', 'MANUFACTURER'] },
    ],
  },

  // Yellow (South / South-West)
  {
    id: 'DUDLEY',
    name: 'Dudley',
    region: 'YELLOW',
    x: 580,
    y: 915,
    isMerchant: false,
    slots: [
      { index: 0, allowedIndustries: ['COAL_MINE'] },
      { index: 1, allowedIndustries: ['IRON_WORKS'] },
    ],
  },
  {
    id: 'KIDDERMINSTER',
    name: 'Kidderminster',
    region: 'YELLOW',
    x: 410,
    y: 975,
    isMerchant: false,
    slots: [
      { index: 0, allowedIndustries: ['COTTON_MILL', 'COAL_MINE'] },
      { index: 1, allowedIndustries: ['COTTON_MILL'] },
    ],
  },
  {
    id: 'WORCESTER',
    name: 'Worcester',
    region: 'YELLOW',
    x: 470,
    y: 1110,
    isMerchant: false,
    slots: [
      { index: 0, allowedIndustries: ['COTTON_MILL'] },
      { index: 1, allowedIndustries: ['COTTON_MILL'] },
    ],
  },
  {
    id: 'REDDITCH',
    name: 'Redditch',
    region: 'YELLOW',
    x: 840,
    y: 1095,
    isMerchant: false,
    slots: [
      { index: 0, allowedIndustries: ['MANUFACTURER', 'COAL_MINE'] },
      { index: 1, allowedIndustries: ['IRON_WORKS'] },
    ],
  },

  // Standalone Farm Breweries (2)
  {
    id: 'CANNOCK_FARM',
    name: 'Cannock Farm Brewery',
    region: 'FARM',
    x: 745,
    y: 470,
    isMerchant: false,
    isFarmBrewery: true,
    slots: [{ index: 0, allowedIndustries: ['BREWERY'] }],
  },
  {
    id: 'KIDDERMINSTER_FARM',
    name: 'Kidderminster Farm Brewery',
    region: 'FARM',
    x: 235,
    y: 1080,
    isMerchant: false,
    isFarmBrewery: true,
    slots: [{ index: 0, allowedIndustries: ['BREWERY'] }],
  },
];

export const CITY_BY_ID: Record<CityId, CityNode> = CITIES.reduce(
  (acc, city) => {
    acc[city.id] = city;
    return acc;
  },
  {} as Record<CityId, CityNode>,
);

export const ROUTE_EDGES: RouteEdge[] = [
  // North / Teal
  { id: 'WARRINGTON-STOKE_ON_TRENT', cityA: 'WARRINGTON', cityB: 'STOKE_ON_TRENT', eras: ['CANAL', 'RAIL'] },
  { id: 'STOKE_ON_TRENT-LEEK', cityA: 'STOKE_ON_TRENT', cityB: 'LEEK', eras: ['CANAL', 'RAIL'] },
  { id: 'STOKE_ON_TRENT-STONE', cityA: 'STOKE_ON_TRENT', cityB: 'STONE', eras: ['CANAL', 'RAIL'] },
  { id: 'LEEK-BELPER', cityA: 'LEEK', cityB: 'BELPER', eras: ['RAIL'] },
  { id: 'BELPER-DERBY', cityA: 'BELPER', cityB: 'DERBY', eras: ['CANAL', 'RAIL'] },
  { id: 'DERBY-NOTTINGHAM', cityA: 'DERBY', cityB: 'NOTTINGHAM', eras: ['CANAL', 'RAIL'] },
  { id: 'DERBY-UTTOXETER', cityA: 'DERBY', cityB: 'UTTOXETER', eras: ['RAIL'] },
  { id: 'DERBY-BURTON_ON_TRENT', cityA: 'DERBY', cityB: 'BURTON_ON_TRENT', eras: ['CANAL', 'RAIL'] },
  { id: 'STONE-UTTOXETER', cityA: 'STONE', cityB: 'UTTOXETER', eras: ['RAIL'] },
  { id: 'UTTOXETER-BURTON_ON_TRENT', cityA: 'UTTOXETER', cityB: 'BURTON_ON_TRENT', eras: ['RAIL'] },

  // West / Blue & Mid-East / Purple
  { id: 'STONE-STAFFORD', cityA: 'STONE', cityB: 'STAFFORD', eras: ['CANAL', 'RAIL'] },
  { id: 'STAFFORD-CANNOCK', cityA: 'STAFFORD', cityB: 'CANNOCK', eras: ['CANAL', 'RAIL'] },
  { id: 'CANNOCK-CANNOCK_FARM', cityA: 'CANNOCK', cityB: 'CANNOCK_FARM', eras: ['CANAL', 'RAIL'] },
  { id: 'CANNOCK-BURTON_ON_TRENT', cityA: 'CANNOCK', cityB: 'BURTON_ON_TRENT', eras: ['RAIL'] },
  { id: 'CANNOCK-WOLVERHAMPTON', cityA: 'CANNOCK', cityB: 'WOLVERHAMPTON', eras: ['CANAL', 'RAIL'] },
  { id: 'CANNOCK-WALSALL', cityA: 'CANNOCK', cityB: 'WALSALL', eras: ['CANAL', 'RAIL'] },
  { id: 'SHREWSBURY-COALBROOKDALE', cityA: 'SHREWSBURY', cityB: 'COALBROOKDALE', eras: ['CANAL', 'RAIL'] },
  { id: 'COALBROOKDALE-WOLVERHAMPTON', cityA: 'COALBROOKDALE', cityB: 'WOLVERHAMPTON', eras: ['CANAL', 'RAIL'] },
  { id: 'COALBROOKDALE-KIDDERMINSTER', cityA: 'COALBROOKDALE', cityB: 'KIDDERMINSTER', eras: ['CANAL', 'RAIL'] },
  { id: 'WOLVERHAMPTON-WALSALL', cityA: 'WOLVERHAMPTON', cityB: 'WALSALL', eras: ['CANAL', 'RAIL'] },
  { id: 'WOLVERHAMPTON-DUDLEY', cityA: 'WOLVERHAMPTON', cityB: 'DUDLEY', eras: ['CANAL', 'RAIL'] },
  { id: 'WALSALL-BURTON_ON_TRENT', cityA: 'WALSALL', cityB: 'BURTON_ON_TRENT', eras: ['RAIL'] },
  { id: 'WALSALL-TAMWORTH', cityA: 'WALSALL', cityB: 'TAMWORTH', eras: ['RAIL'] },
  { id: 'WALSALL-BIRMINGHAM', cityA: 'WALSALL', cityB: 'BIRMINGHAM', eras: ['CANAL', 'RAIL'] },
  { id: 'BURTON_ON_TRENT-TAMWORTH', cityA: 'BURTON_ON_TRENT', cityB: 'TAMWORTH', eras: ['CANAL', 'RAIL'] },
  { id: 'TAMWORTH-BIRMINGHAM', cityA: 'TAMWORTH', cityB: 'BIRMINGHAM', eras: ['CANAL', 'RAIL'] },
  { id: 'TAMWORTH-NUNEATON', cityA: 'TAMWORTH', cityB: 'NUNEATON', eras: ['CANAL', 'RAIL'] },
  { id: 'NUNEATON-BIRMINGHAM', cityA: 'NUNEATON', cityB: 'BIRMINGHAM', eras: ['RAIL'] },
  { id: 'NUNEATON-COVENTRY', cityA: 'NUNEATON', cityB: 'COVENTRY', eras: ['CANAL', 'RAIL'] },

  // Center / South
  { id: 'DUDLEY-BIRMINGHAM', cityA: 'DUDLEY', cityB: 'BIRMINGHAM', eras: ['CANAL', 'RAIL'] },
  { id: 'DUDLEY-KIDDERMINSTER', cityA: 'DUDLEY', cityB: 'KIDDERMINSTER', eras: ['CANAL', 'RAIL'] },
  { id: 'KIDDERMINSTER-KIDDERMINSTER_FARM', cityA: 'KIDDERMINSTER', cityB: 'KIDDERMINSTER_FARM', eras: ['CANAL', 'RAIL'] },
  { id: 'KIDDERMINSTER_FARM-WORCESTER', cityA: 'KIDDERMINSTER_FARM', cityB: 'WORCESTER', eras: ['CANAL', 'RAIL'] },
  { id: 'KIDDERMINSTER-WORCESTER', cityA: 'KIDDERMINSTER', cityB: 'WORCESTER', eras: ['CANAL', 'RAIL'] },
  { id: 'WORCESTER-GLOUCESTER', cityA: 'WORCESTER', cityB: 'GLOUCESTER', eras: ['CANAL', 'RAIL'] },
  { id: 'WORCESTER-BIRMINGHAM', cityA: 'WORCESTER', cityB: 'BIRMINGHAM', eras: ['CANAL', 'RAIL'] },
  { id: 'BIRMINGHAM-REDDITCH', cityA: 'BIRMINGHAM', cityB: 'REDDITCH', eras: ['CANAL', 'RAIL'] },
  { id: 'BIRMINGHAM-COVENTRY', cityA: 'BIRMINGHAM', cityB: 'COVENTRY', eras: ['CANAL', 'RAIL'] },
  { id: 'BIRMINGHAM-OXFORD', cityA: 'BIRMINGHAM', cityB: 'OXFORD', eras: ['CANAL', 'RAIL'] },
  { id: 'REDDITCH-GLOUCESTER', cityA: 'REDDITCH', cityB: 'GLOUCESTER', eras: ['CANAL', 'RAIL'] },
  { id: 'REDDITCH-OXFORD', cityA: 'REDDITCH', cityB: 'OXFORD', eras: ['CANAL', 'RAIL'] },
  { id: 'COVENTRY-OXFORD', cityA: 'COVENTRY', cityB: 'OXFORD', eras: ['RAIL'] },
];

export const EDGE_BY_ID: Record<string, RouteEdge> = ROUTE_EDGES.reduce(
  (acc, edge) => {
    acc[edge.id] = edge;
    return acc;
  },
  {} as Record<string, RouteEdge>,
);

export const INDUSTRY_TILES: IndustryTileDef[] = [
  // Cotton Mill (11 tiles)
  {
    id: 'COTTON_MILL_1',
    industryType: 'COTTON_MILL',
    level: 1,
    quantity: 3,
    cost: 12,
    coalRequired: 0,
    ironRequired: 0,
    beerToSell: 1,
    coalProduced: 0,
    ironProduced: 0,
    beerProducedCanal: 0,
    beerProducedRail: 0,
    vp: 5,
    incomeSpaces: 5,
    linkVp: 1,
    eraRestriction: 'ANY',
    cannotDevelop: false,
  },
  {
    id: 'COTTON_MILL_2',
    industryType: 'COTTON_MILL',
    level: 2,
    quantity: 2,
    cost: 14,
    coalRequired: 1,
    ironRequired: 0,
    beerToSell: 1,
    coalProduced: 0,
    ironProduced: 0,
    beerProducedCanal: 0,
    beerProducedRail: 0,
    vp: 5,
    incomeSpaces: 4,
    linkVp: 2,
    eraRestriction: 'ANY',
    cannotDevelop: false,
  },
  {
    id: 'COTTON_MILL_3',
    industryType: 'COTTON_MILL',
    level: 3,
    quantity: 3,
    cost: 16,
    coalRequired: 1,
    ironRequired: 1,
    beerToSell: 1,
    coalProduced: 0,
    ironProduced: 0,
    beerProducedCanal: 0,
    beerProducedRail: 0,
    vp: 9,
    incomeSpaces: 3,
    linkVp: 1,
    eraRestriction: 'ANY',
    cannotDevelop: false,
  },
  {
    id: 'COTTON_MILL_4',
    industryType: 'COTTON_MILL',
    level: 4,
    quantity: 3,
    cost: 18,
    coalRequired: 1,
    ironRequired: 1,
    beerToSell: 1,
    coalProduced: 0,
    ironProduced: 0,
    beerProducedCanal: 0,
    beerProducedRail: 0,
    vp: 12,
    incomeSpaces: 2,
    linkVp: 1,
    eraRestriction: 'ANY',
    cannotDevelop: false,
  },

  // Coal Mine (7 tiles)
  {
    id: 'COAL_MINE_1',
    industryType: 'COAL_MINE',
    level: 1,
    quantity: 1,
    cost: 5,
    coalRequired: 0,
    ironRequired: 0,
    beerToSell: 0,
    coalProduced: 2,
    ironProduced: 0,
    beerProducedCanal: 0,
    beerProducedRail: 0,
    vp: 1,
    incomeSpaces: 4,
    linkVp: 2,
    eraRestriction: 'ANY',
    cannotDevelop: false,
  },
  {
    id: 'COAL_MINE_2',
    industryType: 'COAL_MINE',
    level: 2,
    quantity: 2,
    cost: 7,
    coalRequired: 0,
    ironRequired: 0,
    beerToSell: 0,
    coalProduced: 3,
    ironProduced: 0,
    beerProducedCanal: 0,
    beerProducedRail: 0,
    vp: 2,
    incomeSpaces: 7,
    linkVp: 1,
    eraRestriction: 'ANY',
    cannotDevelop: false,
  },
  {
    id: 'COAL_MINE_3',
    industryType: 'COAL_MINE',
    level: 3,
    quantity: 2,
    cost: 8,
    coalRequired: 0,
    ironRequired: 1,
    beerToSell: 0,
    coalProduced: 4,
    ironProduced: 0,
    beerProducedCanal: 0,
    beerProducedRail: 0,
    vp: 3,
    incomeSpaces: 6,
    linkVp: 1,
    eraRestriction: 'ANY',
    cannotDevelop: false,
  },
  {
    id: 'COAL_MINE_4',
    industryType: 'COAL_MINE',
    level: 4,
    quantity: 2,
    cost: 10,
    coalRequired: 0,
    ironRequired: 1,
    beerToSell: 0,
    coalProduced: 5,
    ironProduced: 0,
    beerProducedCanal: 0,
    beerProducedRail: 0,
    vp: 4,
    incomeSpaces: 5,
    linkVp: 1,
    eraRestriction: 'ANY',
    cannotDevelop: false,
  },

  // Iron Works (4 tiles)
  {
    id: 'IRON_WORKS_1',
    industryType: 'IRON_WORKS',
    level: 1,
    quantity: 1,
    cost: 5,
    coalRequired: 1,
    ironRequired: 0,
    beerToSell: 0,
    coalProduced: 0,
    ironProduced: 4,
    beerProducedCanal: 0,
    beerProducedRail: 0,
    vp: 3,
    incomeSpaces: 3,
    linkVp: 1,
    eraRestriction: 'ANY',
    cannotDevelop: false,
  },
  {
    id: 'IRON_WORKS_2',
    industryType: 'IRON_WORKS',
    level: 2,
    quantity: 1,
    cost: 7,
    coalRequired: 1,
    ironRequired: 0,
    beerToSell: 0,
    coalProduced: 0,
    ironProduced: 4,
    beerProducedCanal: 0,
    beerProducedRail: 0,
    vp: 5,
    incomeSpaces: 3,
    linkVp: 1,
    eraRestriction: 'ANY',
    cannotDevelop: false,
  },
  {
    id: 'IRON_WORKS_3',
    industryType: 'IRON_WORKS',
    level: 3,
    quantity: 1,
    cost: 9,
    coalRequired: 1,
    ironRequired: 0,
    beerToSell: 0,
    coalProduced: 0,
    ironProduced: 5,
    beerProducedCanal: 0,
    beerProducedRail: 0,
    vp: 7,
    incomeSpaces: 2,
    linkVp: 1,
    eraRestriction: 'ANY',
    cannotDevelop: false,
  },
  {
    id: 'IRON_WORKS_4',
    industryType: 'IRON_WORKS',
    level: 4,
    quantity: 1,
    cost: 12,
    coalRequired: 1,
    ironRequired: 0,
    beerToSell: 0,
    coalProduced: 0,
    ironProduced: 6,
    beerProducedCanal: 0,
    beerProducedRail: 0,
    vp: 9,
    incomeSpaces: 1,
    linkVp: 1,
    eraRestriction: 'ANY',
    cannotDevelop: false,
  },

  // Manufacturer (11 tiles)
  {
    id: 'MANUFACTURER_1',
    industryType: 'MANUFACTURER',
    level: 1,
    quantity: 1,
    cost: 8,
    coalRequired: 1,
    ironRequired: 0,
    beerToSell: 1,
    coalProduced: 0,
    ironProduced: 0,
    beerProducedCanal: 0,
    beerProducedRail: 0,
    vp: 3,
    incomeSpaces: 5,
    linkVp: 2,
    eraRestriction: 'ANY',
    cannotDevelop: false,
  },
  {
    id: 'MANUFACTURER_2',
    industryType: 'MANUFACTURER',
    level: 2,
    quantity: 2,
    cost: 10,
    coalRequired: 0,
    ironRequired: 1,
    beerToSell: 1,
    coalProduced: 0,
    ironProduced: 0,
    beerProducedCanal: 0,
    beerProducedRail: 0,
    vp: 5,
    incomeSpaces: 1,
    linkVp: 1,
    eraRestriction: 'ANY',
    cannotDevelop: false,
  },
  {
    id: 'MANUFACTURER_3',
    industryType: 'MANUFACTURER',
    level: 3,
    quantity: 1,
    cost: 12,
    coalRequired: 2,
    ironRequired: 0,
    beerToSell: 0,
    coalProduced: 0,
    ironProduced: 0,
    beerProducedCanal: 0,
    beerProducedRail: 0,
    vp: 4,
    incomeSpaces: 4,
    linkVp: 0,
    eraRestriction: 'ANY',
    cannotDevelop: false,
  },
  {
    id: 'MANUFACTURER_4',
    industryType: 'MANUFACTURER',
    level: 4,
    quantity: 1,
    cost: 8,
    coalRequired: 0,
    ironRequired: 1,
    beerToSell: 1,
    coalProduced: 0,
    ironProduced: 0,
    beerProducedCanal: 0,
    beerProducedRail: 0,
    vp: 3,
    incomeSpaces: 6,
    linkVp: 1,
    eraRestriction: 'ANY',
    cannotDevelop: false,
  },
  {
    id: 'MANUFACTURER_5',
    industryType: 'MANUFACTURER',
    level: 5,
    quantity: 2,
    cost: 16,
    coalRequired: 1,
    ironRequired: 0,
    beerToSell: 2,
    coalProduced: 0,
    ironProduced: 0,
    beerProducedCanal: 0,
    beerProducedRail: 0,
    vp: 8,
    incomeSpaces: 2,
    linkVp: 2,
    eraRestriction: 'ANY',
    cannotDevelop: false,
  },
  {
    id: 'MANUFACTURER_6',
    industryType: 'MANUFACTURER',
    level: 6,
    quantity: 1,
    cost: 20,
    coalRequired: 0,
    ironRequired: 0,
    beerToSell: 1,
    coalProduced: 0,
    ironProduced: 0,
    beerProducedCanal: 0,
    beerProducedRail: 0,
    vp: 7,
    incomeSpaces: 6,
    linkVp: 1,
    eraRestriction: 'ANY',
    cannotDevelop: false,
  },
  {
    id: 'MANUFACTURER_7',
    industryType: 'MANUFACTURER',
    level: 7,
    quantity: 1,
    cost: 16,
    coalRequired: 1,
    ironRequired: 1,
    beerToSell: 0,
    coalProduced: 0,
    ironProduced: 0,
    beerProducedCanal: 0,
    beerProducedRail: 0,
    vp: 9,
    incomeSpaces: 4,
    linkVp: 0,
    eraRestriction: 'ANY',
    cannotDevelop: false,
  },
  {
    id: 'MANUFACTURER_8',
    industryType: 'MANUFACTURER',
    level: 8,
    quantity: 2,
    cost: 20,
    coalRequired: 0,
    ironRequired: 2,
    beerToSell: 1,
    coalProduced: 0,
    ironProduced: 0,
    beerProducedCanal: 0,
    beerProducedRail: 0,
    vp: 11,
    incomeSpaces: 1,
    linkVp: 1,
    eraRestriction: 'ANY',
    cannotDevelop: false,
  },

  // Pottery (5 tiles)
  {
    id: 'POTTERY_1',
    industryType: 'POTTERY',
    level: 1,
    quantity: 1,
    cost: 17,
    coalRequired: 0,
    ironRequired: 1,
    beerToSell: 1,
    coalProduced: 0,
    ironProduced: 0,
    beerProducedCanal: 0,
    beerProducedRail: 0,
    vp: 10,
    incomeSpaces: 5,
    linkVp: 1,
    eraRestriction: 'ANY',
    cannotDevelop: true,
  },
  {
    id: 'POTTERY_2',
    industryType: 'POTTERY',
    level: 2,
    quantity: 1,
    cost: 0,
    coalRequired: 1,
    ironRequired: 0,
    beerToSell: 1,
    coalProduced: 0,
    ironProduced: 0,
    beerProducedCanal: 0,
    beerProducedRail: 0,
    vp: 1,
    incomeSpaces: 1,
    linkVp: 1,
    eraRestriction: 'ANY',
    cannotDevelop: false,
  },
  {
    id: 'POTTERY_3',
    industryType: 'POTTERY',
    level: 3,
    quantity: 1,
    cost: 22,
    coalRequired: 2,
    ironRequired: 0,
    beerToSell: 2,
    coalProduced: 0,
    ironProduced: 0,
    beerProducedCanal: 0,
    beerProducedRail: 0,
    vp: 11,
    incomeSpaces: 5,
    linkVp: 1,
    eraRestriction: 'ANY',
    cannotDevelop: true,
  },
  {
    id: 'POTTERY_4',
    industryType: 'POTTERY',
    level: 4,
    quantity: 1,
    cost: 0,
    coalRequired: 1,
    ironRequired: 0,
    beerToSell: 1,
    coalProduced: 0,
    ironProduced: 0,
    beerProducedCanal: 0,
    beerProducedRail: 0,
    vp: 1,
    incomeSpaces: 1,
    linkVp: 1,
    eraRestriction: 'ANY',
    cannotDevelop: false,
  },
  {
    id: 'POTTERY_5',
    industryType: 'POTTERY',
    level: 5,
    quantity: 1,
    cost: 24,
    coalRequired: 2,
    ironRequired: 2,
    beerToSell: 2,
    coalProduced: 0,
    ironProduced: 0,
    beerProducedCanal: 0,
    beerProducedRail: 0,
    vp: 20,
    incomeSpaces: 5,
    linkVp: 1,
    eraRestriction: 'RAIL_ONLY',
    cannotDevelop: false,
  },

  // Brewery (7 tiles)
  {
    id: 'BREWERY_1',
    industryType: 'BREWERY',
    level: 1,
    quantity: 2,
    cost: 5,
    coalRequired: 0,
    ironRequired: 1,
    beerToSell: 0,
    coalProduced: 0,
    ironProduced: 0,
    beerProducedCanal: 1,
    beerProducedRail: 1,
    vp: 4,
    incomeSpaces: 4,
    linkVp: 2,
    eraRestriction: 'ANY',
    cannotDevelop: false,
  },
  {
    id: 'BREWERY_2',
    industryType: 'BREWERY',
    level: 2,
    quantity: 2,
    cost: 7,
    coalRequired: 0,
    ironRequired: 1,
    beerToSell: 0,
    coalProduced: 0,
    ironProduced: 0,
    beerProducedCanal: 1,
    beerProducedRail: 2,
    vp: 5,
    incomeSpaces: 5,
    linkVp: 2,
    eraRestriction: 'ANY',
    cannotDevelop: false,
  },
  {
    id: 'BREWERY_3',
    industryType: 'BREWERY',
    level: 3,
    quantity: 2,
    cost: 9,
    coalRequired: 0,
    ironRequired: 1,
    beerToSell: 0,
    coalProduced: 0,
    ironProduced: 0,
    beerProducedCanal: 1,
    beerProducedRail: 2,
    vp: 7,
    incomeSpaces: 5,
    linkVp: 2,
    eraRestriction: 'ANY',
    cannotDevelop: false,
  },
  {
    id: 'BREWERY_4',
    industryType: 'BREWERY',
    level: 4,
    quantity: 1,
    cost: 9,
    coalRequired: 0,
    ironRequired: 1,
    beerToSell: 0,
    coalProduced: 0,
    ironProduced: 0,
    beerProducedCanal: 1,
    beerProducedRail: 2,
    vp: 10,
    incomeSpaces: 5,
    linkVp: 2,
    eraRestriction: 'RAIL_ONLY',
    cannotDevelop: false,
  },
];

export const TILE_BY_ID: Record<string, IndustryTileDef> = INDUSTRY_TILES.reduce(
  (acc, tile) => {
    acc[tile.id] = tile;
    return acc;
  },
  {} as Record<string, IndustryTileDef>,
);

export const ALL_INDUSTRY_TYPES: IndustryType[] = [
  'COTTON_MILL',
  'COAL_MINE',
  'IRON_WORKS',
  'MANUFACTURER',
  'POTTERY',
  'BREWERY',
];

export function createInitialPlayerMat(): PlayerMat {
  const mat = {
    COTTON_MILL: [],
    COAL_MINE: [],
    IRON_WORKS: [],
    MANUFACTURER: [],
    POTTERY: [],
    BREWERY: [],
  } as PlayerMat;

  for (const def of INDUSTRY_TILES) {
    for (let i = 0; i < def.quantity; i++) {
      mat[def.industryType].push({ ...def });
    }
  }

  for (const type of ALL_INDUSTRY_TYPES) {
    mat[type].sort((a, b) => a.level - b.level);
  }

  return mat;
}

export const MERCHANT_TILES: MerchantTileDef[] = [
  // 2+ players (5 tiles)
  { id: 'MERCHANT_2P_COTTON', minPlayers: 2, acceptedIndustries: ['COTTON_MILL'] },
  { id: 'MERCHANT_2P_MANUFACTURER', minPlayers: 2, acceptedIndustries: ['MANUFACTURER'] },
  { id: 'MERCHANT_2P_POTTERY', minPlayers: 2, acceptedIndustries: ['POTTERY'] },
  {
    id: 'MERCHANT_2P_ANY',
    minPlayers: 2,
    acceptedIndustries: ['COTTON_MILL', 'MANUFACTURER', 'POTTERY'],
  },
  { id: 'MERCHANT_2P_BLANK', minPlayers: 2, acceptedIndustries: [] },

  // 3+ players (2 additional = 7 total)
  {
    id: 'MERCHANT_3P_ANY',
    minPlayers: 3,
    acceptedIndustries: ['COTTON_MILL', 'MANUFACTURER', 'POTTERY'],
  },
  { id: 'MERCHANT_3P_BLANK', minPlayers: 3, acceptedIndustries: [] },

  // 4 players (2 additional = 9 total)
  { id: 'MERCHANT_4P_MANUFACTURER', minPlayers: 4, acceptedIndustries: ['MANUFACTURER'] },
  { id: 'MERCHANT_4P_POTTERY', minPlayers: 4, acceptedIndustries: ['POTTERY'] },
];

interface DeckBlueprintEntry {
  minPlayers: 2 | 3 | 4;
  count: number;
  kind: 'LOCATION' | 'INDUSTRY';
  cityId?: CityId;
  industries?: IndustryType[];
}

const DECK_BLUEPRINT: DeckBlueprintEntry[] = [
  // 2+ Location Cards (22)
  { kind: 'LOCATION', cityId: 'BIRMINGHAM', count: 3, minPlayers: 2 },
  { kind: 'LOCATION', cityId: 'COALBROOKDALE', count: 3, minPlayers: 2 },
  { kind: 'LOCATION', cityId: 'WOLVERHAMPTON', count: 2, minPlayers: 2 },
  { kind: 'LOCATION', cityId: 'DUDLEY', count: 2, minPlayers: 2 },
  { kind: 'LOCATION', cityId: 'KIDDERMINSTER', count: 2, minPlayers: 2 },
  { kind: 'LOCATION', cityId: 'WORCESTER', count: 2, minPlayers: 2 },
  { kind: 'LOCATION', cityId: 'STAFFORD', count: 2, minPlayers: 2 },
  { kind: 'LOCATION', cityId: 'BURTON_ON_TRENT', count: 2, minPlayers: 2 },
  { kind: 'LOCATION', cityId: 'CANNOCK', count: 2, minPlayers: 2 },
  { kind: 'LOCATION', cityId: 'WALSALL', count: 1, minPlayers: 2 },
  { kind: 'LOCATION', cityId: 'REDDITCH', count: 1, minPlayers: 2 },

  // 2+ Industry Cards (18) -> 40 total for 2p
  { kind: 'INDUSTRY', industries: ['IRON_WORKS'], count: 4, minPlayers: 2 },
  { kind: 'INDUSTRY', industries: ['BREWERY'], count: 5, minPlayers: 2 },
  { kind: 'INDUSTRY', industries: ['COAL_MINE'], count: 2, minPlayers: 2 },
  { kind: 'INDUSTRY', industries: ['POTTERY'], count: 2, minPlayers: 2 },
  { kind: 'INDUSTRY', industries: ['COTTON_MILL', 'MANUFACTURER'], count: 5, minPlayers: 2 },

  // 3+ Cards (14) -> 54 total for 3p
  { kind: 'LOCATION', cityId: 'COVENTRY', count: 3, minPlayers: 3 },
  { kind: 'LOCATION', cityId: 'STONE', count: 2, minPlayers: 3 },
  { kind: 'LOCATION', cityId: 'UTTOXETER', count: 2, minPlayers: 3 },
  { kind: 'LOCATION', cityId: 'TAMWORTH', count: 1, minPlayers: 3 },
  { kind: 'LOCATION', cityId: 'NUNEATON', count: 1, minPlayers: 3 },
  { kind: 'LOCATION', cityId: 'WALSALL', count: 1, minPlayers: 3 },
  { kind: 'INDUSTRY', industries: ['COAL_MINE'], count: 1, minPlayers: 3 },
  { kind: 'INDUSTRY', industries: ['POTTERY'], count: 1, minPlayers: 3 },
  { kind: 'INDUSTRY', industries: ['COTTON_MILL', 'MANUFACTURER'], count: 2, minPlayers: 3 },

  // 4+ Cards (10) -> 64 total for 4p
  { kind: 'LOCATION', cityId: 'STOKE_ON_TRENT', count: 3, minPlayers: 4 },
  { kind: 'LOCATION', cityId: 'DERBY', count: 3, minPlayers: 4 },
  { kind: 'LOCATION', cityId: 'BELPER', count: 2, minPlayers: 4 },
  { kind: 'LOCATION', cityId: 'LEEK', count: 1, minPlayers: 4 },
  { kind: 'INDUSTRY', industries: ['COTTON_MILL', 'MANUFACTURER'], count: 1, minPlayers: 4 },
];

export function createDeckForPlayerCount(playerCount: 2 | 3 | 4): Card[] {
  const cards: Card[] = [];
  let seq = 1;

  for (const entry of DECK_BLUEPRINT) {
    if (entry.minPlayers > playerCount) continue;
    for (let i = 0; i < entry.count; i++) {
      if (entry.kind === 'LOCATION' && entry.cityId) {
        cards.push({
          id: `CARD_LOC_${entry.cityId}_${seq++}`,
          kind: 'LOCATION',
          cityId: entry.cityId,
          minPlayers: entry.minPlayers,
        });
      } else if (entry.kind === 'INDUSTRY' && entry.industries) {
        cards.push({
          id: `CARD_IND_${entry.industries.join('_')}_${seq++}`,
          kind: 'INDUSTRY',
          industries: [...entry.industries],
          minPlayers: entry.minPlayers,
        });
      }
    }
  }

  return cards;
}

export function createWildLocationStack(count = 4): Card[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `WILD_LOCATION_${idx + 1}`,
    kind: 'WILD_LOCATION' as const,
  }));
}

export function createWildIndustryStack(count = 4): Card[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `WILD_INDUSTRY_${idx + 1}`,
    kind: 'WILD_INDUSTRY' as const,
  }));
}

export function createInitialCoalMarket(): MarketTrack {
  return {
    slotPrices: [1, 2, 3, 4, 5, 6, 7],
    maxPerSlot: 2,
    cubesPerSlot: [1, 2, 2, 2, 2, 2, 2],
    overflowPrice: 8,
  };
}

export function createInitialIronMarket(): MarketTrack {
  return {
    slotPrices: [1, 2, 3, 4, 5],
    maxPerSlot: 2,
    cubesPerSlot: [0, 2, 2, 2, 2],
    overflowPrice: 6,
  };
}

export function getIncomeLevelFromSpaces(spaces: number): number {
  const clamped = Math.max(0, Math.min(99, spaces));
  if (clamped <= 10) return clamped - 10;
  if (clamped <= 30) return Math.ceil((clamped - 10) / 2);
  if (clamped <= 60) return 10 + Math.ceil((clamped - 30) / 3);
  return 20 + Math.ceil((clamped - 60) / 4);
}

export function getHighestSpaceForIncomeLevel(level: number): number {
  const clamped = Math.max(-10, Math.min(30, level));
  if (clamped <= 0) return clamped + 10;
  if (clamped <= 10) return 10 + clamped * 2;
  if (clamped <= 20) return 30 + (clamped - 10) * 3;
  return Math.min(99, 60 + (clamped - 20) * 4);
}

export function getRoundsPerEra(playerCount: 2 | 3 | 4): number {
  if (playerCount === 2) return 10;
  if (playerCount === 3) return 9;
  return 8;
}
