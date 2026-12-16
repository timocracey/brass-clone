export type Era = 'CANAL' | 'RAIL';

export type GamePhase = 'ACTIVE' | 'GAME_OVER';

export type PlayerColor = 'RED' | 'YELLOW' | 'PURPLE' | 'TEAL';

export type IndustryType =
  | 'COTTON_MILL'
  | 'COAL_MINE'
  | 'IRON_WORKS'
  | 'MANUFACTURER'
  | 'POTTERY'
  | 'BREWERY';

export type CityId =
  | 'BELPER'
  | 'DERBY'
  | 'LEEK'
  | 'STOKE_ON_TRENT'
  | 'UTTOXETER'
  | 'BURTON_ON_TRENT'
  | 'STAFFORD'
  | 'STONE'
  | 'CANNOCK'
  | 'WOLVERHAMPTON'
  | 'COALBROOKDALE'
  | 'WALSALL'
  | 'TAMWORTH'
  | 'NUNEATON'
  | 'BIRMINGHAM'
  | 'COVENTRY'
  | 'DUDLEY'
  | 'KIDDERMINSTER'
  | 'WORCESTER'
  | 'REDDITCH'
  | 'CANNOCK_FARM'
  | 'KIDDERMINSTER_FARM'
  | 'WARRINGTON'
  | 'NOTTINGHAM'
  | 'SHREWSBURY'
  | 'GLOUCESTER'
  | 'OXFORD';

export type RegionColor =
  | 'TEAL'
  | 'BLUE'
  | 'PURPLE'
  | 'RED'
  | 'YELLOW'
  | 'FARM'
  | 'MERCHANT';

export type MerchantBonus =
  | 'MONEY_5'
  | 'VP_3'
  | 'VP_4'
  | 'INCOME_2'
  | 'FREE_DEVELOP';

export interface IndustrySlot {
  index: number;
  allowedIndustries: IndustryType[];
}

export interface CityNode {
  id: CityId;
  name: string;
  region: RegionColor;
  x: number;
  y: number;
  isMerchant: boolean;
  isFarmBrewery?: boolean;
  slots: IndustrySlot[];
  merchantSpaces?: {
    minPlayers: 2 | 3 | 4;
    bonus: MerchantBonus;
  }[];
  merchantLinkVp?: number;
}

export interface RouteEdge {
  id: string;
  cityA: CityId;
  cityB: CityId;
  eras: Era[];
}

export interface IndustryTileDef {
  id: string;
  industryType: IndustryType;
  level: number;
  quantity: number;
  cost: number;
  coalRequired: number;
  ironRequired: number;
  beerToSell: number;
  coalProduced: number;
  ironProduced: number;
  beerProducedCanal: number;
  beerProducedRail: number;
  vp: number;
  incomeSpaces: number;
  linkVp: number;
  eraRestriction: 'ANY' | 'CANAL_ONLY' | 'RAIL_ONLY';
  cannotDevelop: boolean;
}

export interface PlacedIndustryTile {
  tileDefId: string;
  ownerId: string;
  industryType: IndustryType;
  level: number;
  flipped: boolean;
  coalRemaining: number;
  ironRemaining: number;
  beerRemaining: number;
  builtEra: Era;
}

export type Card =
  | {
      id: string;
      kind: 'LOCATION';
      cityId: CityId;
      minPlayers: 2 | 3 | 4;
    }
  | {
      id: string;
      kind: 'INDUSTRY';
      industries: IndustryType[];
      minPlayers: 2 | 3 | 4;
    }
  | {
      id: string;
      kind: 'WILD_LOCATION';
    }
  | {
      id: string;
      kind: 'WILD_INDUSTRY';
    };

export interface MerchantTileDef {
  id: string;
  minPlayers: 2 | 3 | 4;
  acceptedIndustries: IndustryType[];
}

export interface MerchantSpaceState {
  merchantId: CityId;
  spaceIndex: number;
  tile: MerchantTileDef | null;
  hasBeer: boolean;
  bonus: MerchantBonus;
}

export interface MarketTrack {
  /** Prices from lowest (index 0) to highest. */
  slotPrices: number[];
  /** Maximum cubes per slot (2 in standard Coal/Iron tracks). */
  maxPerSlot: number;
  /** Current number of cubes at each price slot. */
  cubesPerSlot: number[];
  /** Fallback price when the track is empty. */
  overflowPrice: number;
}

export type PlayerMat = Record<IndustryType, IndustryTileDef[]>;

export interface PlayerState {
  id: string;
  name: string;
  color: PlayerColor;
  money: number;
  incomeSpaces: number;
  vp: number;
  moneySpentThisRound: number;
  hand: Card[];
  discard: Card[];
  mat: PlayerMat;
}

export interface BuiltLinks {
  /** Map from RouteEdge.id to owner playerId for Canal era. */
  CANAL: Record<string, string>;
  /** Map from RouteEdge.id to owner playerId for Rail era. */
  RAIL: Record<string, string>;
}

export interface PlayerEraScoreBreakdown {
  playerId: string;
  playerName: string;
  vpBefore: number;
  linkVp: number;
  linksScoredCount: number;
  industryVp: number;
  flippedTilesCount: number;
  totalEraVp: number;
  vpAfter: number;
  incomeLevel: number;
  money: number;
}

export interface EraScoreSummary {
  era: Era;
  players: PlayerEraScoreBreakdown[];
  removedLevel1TilesCount: number;
  removedLinksCount: number;
}

export interface PendingFreeDevelop {
  kind: 'CHOOSE_FREE_DEVELOP';
  playerId: string;
  remaining: number;
  merchantId: CityId;
}

export interface GameState {
  seed: number;
  era: Era;
  phase: GamePhase;
  round: number;
  maxRounds: number;
  turnOrder: string[];
  currentTurnIndex: number;
  actionsRemainingThisTurn: number;
  players: PlayerState[];
  drawDeck: Card[];
  wildLocationStack: Card[];
  wildIndustryStack: Card[];
  /** Keyed by `${cityId}:${slotIndex}` */
  boardTiles: Record<string, PlacedIndustryTile>;
  /** Keyed by `${merchantId}:${spaceIndex}` */
  merchantSpaces: Record<string, MerchantSpaceState>;
  builtLinks: BuiltLinks;
  coalMarket: MarketTrack;
  ironMarket: MarketTrack;
  eraSummaries: EraScoreSummary[];
  pendingFreeDevelop: PendingFreeDevelop | null;
  winners: string[];
}

export type BeerSource =
  | { kind: 'BREWERY'; cityId: CityId; slotIndex: number }
  | { kind: 'MERCHANT'; merchantId: CityId; spaceIndex: number };

export interface SellTarget {
  cityId: CityId;
  slotIndex: number;
  merchantId: CityId;
  spaceIndex: number;
  beerSources?: BeerSource[];
  freeDevelopIndustry?: IndustryType;
}

export type GameAction =
  | {
      type: 'BUILD';
      playerId: string;
      cardId: string;
      cityId: CityId;
      slotIndex: number;
      industryType: IndustryType;
    }
  | {
      type: 'NETWORK';
      playerId: string;
      cardId: string;
      edgeIds: [string] | [string, string];
      beerSource?: Extract<BeerSource, { kind: 'BREWERY' }>;
    }
  | {
      type: 'DEVELOP';
      playerId: string;
      cardId: string;
      industries: [IndustryType] | [IndustryType, IndustryType];
    }
  | {
      type: 'SELL';
      playerId: string;
      cardId: string;
      sales: SellTarget[];
    }
  | {
      type: 'LOAN';
      playerId: string;
      cardId: string;
    }
  | {
      type: 'SCOUT';
      playerId: string;
      cardId: string;
      discardCardIds: [string, string];
    }
  | {
      type: 'PASS';
      playerId: string;
      cardId: string;
    }
  | {
      type: 'FREE_DEVELOP';
      playerId: string;
      industryType: IndustryType | null;
    };

export interface PublicOpponentState {
  id: string;
  name: string;
  color: PlayerColor;
  money: number;
  incomeSpaces: number;
  vp: number;
  moneySpentThisRound: number;
  handCount: number;
  discardCount: number;
  mat: PlayerMat;
}

export interface PublicGameState {
  viewerPlayerId: string;
  era: Era;
  phase: GamePhase;
  round: number;
  maxRounds: number;
  turnOrder: string[];
  currentTurnIndex: number;
  actionsRemainingThisTurn: number;
  viewer: PlayerState;
  opponents: PublicOpponentState[];
  drawDeckCount: number;
  wildLocationCount: number;
  wildIndustryCount: number;
  boardTiles: Record<string, PlacedIndustryTile>;
  merchantSpaces: Record<string, MerchantSpaceState>;
  builtLinks: BuiltLinks;
  coalMarket: MarketTrack;
  ironMarket: MarketTrack;
  eraSummaries: EraScoreSummary[];
  pendingFreeDevelop: PendingFreeDevelop | null;
  winners: string[];
}
