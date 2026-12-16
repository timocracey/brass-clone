import {
  CITY_BY_ID,
  type Card,
  type GameAction,
  type IndustryType,
  type MerchantBonus,
  type RegionColor,
} from '@brass-clone/engine';

export interface PlayerPalette {
  name: string;
  stroke: string;
  fill: string;
  badgeBg: string;
  badgeText: string;
  border: string;
  glow: string;
}

export const PLAYER_PALETTES: Record<string, PlayerPalette> = {
  player_1: {
    name: 'Red',
    stroke: '#ef4444',
    fill: '#b91c1c',
    badgeBg: 'bg-rose-500/20',
    badgeText: 'text-rose-300',
    border: 'border-rose-500/60',
    glow: 'shadow-rose-500/20',
  },
  player_2: {
    name: 'Yellow',
    stroke: '#f59e0b',
    fill: '#b45309',
    badgeBg: 'bg-amber-500/20',
    badgeText: 'text-amber-300',
    border: 'border-amber-500/60',
    glow: 'shadow-amber-500/20',
  },
  player_3: {
    name: 'Purple',
    stroke: '#a855f7',
    fill: '#7e22ce',
    badgeBg: 'bg-purple-500/20',
    badgeText: 'text-purple-300',
    border: 'border-purple-500/60',
    glow: 'shadow-purple-500/20',
  },
  player_4: {
    name: 'Teal',
    stroke: '#14b8a6',
    fill: '#0f766e',
    badgeBg: 'bg-teal-500/20',
    badgeText: 'text-teal-300',
    border: 'border-teal-500/60',
    glow: 'shadow-teal-500/20',
  },
};

export function getPlayerPalette(playerId: string): PlayerPalette {
  return PLAYER_PALETTES[playerId] ?? PLAYER_PALETTES.player_1;
}

export const INDUSTRY_META: Record<
  IndustryType,
  { label: string; short: string; badgeClass: string; svgBg: string }
> = {
  COTTON_MILL: {
    label: 'Cotton Mill',
    short: 'CM',
    badgeClass: 'bg-sky-900/60 text-sky-200 border-sky-700/60',
    svgBg: '#0369a1',
  },
  COAL_MINE: {
    label: 'Coal Mine',
    short: 'CL',
    badgeClass: 'bg-zinc-800 text-zinc-200 border-zinc-600/80',
    svgBg: '#27272a',
  },
  IRON_WORKS: {
    label: 'Iron Works',
    short: 'IR',
    badgeClass: 'bg-orange-950/80 text-orange-200 border-orange-700/70',
    svgBg: '#9a3412',
  },
  MANUFACTURER: {
    label: 'Manufacturer',
    short: 'MF',
    badgeClass: 'bg-indigo-950/70 text-indigo-200 border-indigo-700/60',
    svgBg: '#3730a3',
  },
  POTTERY: {
    label: 'Pottery',
    short: 'PT',
    badgeClass: 'bg-emerald-950/70 text-emerald-200 border-emerald-700/60',
    svgBg: '#065f46',
  },
  BREWERY: {
    label: 'Brewery',
    short: 'BR',
    badgeClass: 'bg-amber-950/70 text-amber-200 border-amber-700/60',
    svgBg: '#92400e',
  },
};

export const REGION_COLORS: Record<RegionColor, string> = {
  TEAL: '#14b8a6',
  BLUE: '#3b82f6',
  PURPLE: '#a855f7',
  RED: '#ef4444',
  YELLOW: '#eab308',
  FARM: '#84cc16',
  MERCHANT: '#d6d3d1',
};

export function formatMerchantBonus(bonus: MerchantBonus): string {
  switch (bonus) {
    case 'MONEY_5':
      return '+£5';
    case 'VP_3':
      return '+3 VP';
    case 'VP_4':
      return '+4 VP';
    case 'INCOME_2':
      return '+2 Inc';
    case 'FREE_DEVELOP':
      return 'Free Dev';
  }
}

export function formatCardTitle(card: Card): string {
  switch (card.kind) {
    case 'LOCATION':
      return CITY_BY_ID[card.cityId]?.name ?? card.cityId;
    case 'INDUSTRY':
      return card.industries.map((ind) => INDUSTRY_META[ind].label).join(' / ');
    case 'WILD_LOCATION':
      return 'Wild Location';
    case 'WILD_INDUSTRY':
      return 'Wild Industry';
  }
}

export function formatCardSubtitle(card: Card): string {
  switch (card.kind) {
    case 'LOCATION':
      return 'Location';
    case 'INDUSTRY':
      return 'Industry';
    case 'WILD_LOCATION':
      return 'Any City';
    case 'WILD_INDUSTRY':
      return 'Any Industry (Network)';
  }
}

export function formatActionSummary(
  action: GameAction,
  playerName: string,
): string {
  switch (action.type) {
    case 'BUILD': {
      const city = CITY_BY_ID[action.cityId]?.name ?? action.cityId;
      const ind = INDUSTRY_META[action.industryType].label;
      return `${playerName} built ${ind} in ${city} (slot ${action.slotIndex + 1}).`;
    }
    case 'NETWORK': {
      const count = action.edgeIds.length;
      const routeNames = action.edgeIds.join(' & ');
      return `${playerName} laid ${count} link${count > 1 ? 's' : ''}: ${routeNames}.`;
    }
    case 'DEVELOP': {
      const inds = action.industries
        .map((i) => INDUSTRY_META[i].label)
        .join(' & ');
      return `${playerName} developed ${inds}.`;
    }
    case 'SELL': {
      const details = action.sales
        .map((s) => {
          const from = CITY_BY_ID[s.cityId]?.name ?? s.cityId;
          const to = CITY_BY_ID[s.merchantId]?.name ?? s.merchantId;
          return `${from} → ${to}`;
        })
        .join(', ');
      return `${playerName} sold ${action.sales.length} tile${action.sales.length > 1 ? 's' : ''} (${details}).`;
    }
    case 'LOAN':
      return `${playerName} took a £30 Loan (-3 income levels).`;
    case 'SCOUT':
      return `${playerName} scouted Wild Location & Wild Industry cards.`;
    case 'PASS':
      return `${playerName} passed.`;
    case 'FREE_DEVELOP':
      return action.industryType
        ? `${playerName} used Gloucester's Free Develop on ${INDUSTRY_META[action.industryType].label}.`
        : `${playerName} skipped Gloucester's Free Develop.`;
  }
}
