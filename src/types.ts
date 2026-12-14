export type YchaTierKey = 'MR' | 'LR' | 'UR' | 'SSR' | 'SR' | 'R' | 'N';
export type YchaPackKey = 'all' | 'aial' | 'vtuber' | 'game' | 'variety' | 'foodtech';

export interface YchaTierDef {
  key: YchaTierKey;
  label: string;
  rate: number;
  subCriterion: string;
  newPts: number;
  dupPts: number;
  pickCost: number;
  basePower: number;
  visualDesc: string;
}

export interface YchaPackDef {
  key: YchaPackKey;
  title: string;
  subtitle: string;
  icon: string;
  unlockCost: number;
  accent: string;
}

export interface YchaCardDef {
  id: string;
  name: string;
  handle: string;
  tier: YchaTierKey;
  pack: Exclude<YchaPackKey, 'all'>;
  subs: string;
  quote: string;
  emoji: string;
  color: string;
  basePower: number;
  fusionOnly?: boolean;
  img?: string;
  setId?: string;
}

export interface YchaEnhanceStepDef {
  fromLevel: number;
  toLevel: number;
  successRate: number;
  ptsCost: number;
  powerMult: number;
}

export interface YchaTierSynthRule {
  fromTier: Exclude<YchaTierKey, 'MR' | 'LR'>;
  toTier: Exclude<YchaTierKey, 'MR' | 'N'>;
  materialCount: number;
  ptsCost: number;
}

export interface YchaMythicRecipeDef {
  id: string;
  resultCardId: string;
  name: string;
  desc: string;
  coreCardId: string;
  coreMinLevel: number;
  materialCardIds: string[];
  ptsCost: number;
}

export interface YchaSetStatus {
  id: string;
  name: string;
  desc: string;
  rewardPts: number;
  titleReward: string;
  cardIds: string[];
  ownedCount: number;
  totalCount: number;
  completed: boolean;
  claimed: boolean;
}

export interface YchaAchDef {
  id: string;
  title: string;
  desc: string;
  badge: string;
}

export interface YchaSolBundle {
  count: number;
  cardsPerPack: number;
  totalCards: number;
  solCost: number;
  label: string;
  badge: string;
}

export interface YchaCardEntry {
  count: number;
  level?: number;
  failBonus?: number;
  failCount?: number;
  firstAt?: number;
  lastAt?: number;
}

export interface YchaProfile {
  points: number;
  unlockedPacks: YchaPackKey[];
  cards: Record<string, YchaCardEntry>;
  claimedSets: string[];
  favoriteShelf: string[];
  equippedTitleId: string | null;
  totalPacksOpened: number;
  totalCardsDrawn: number;
  totalSolSpent: number;
  challengeBestScore: number;
  challengeTotalRuns: number;
  deckPower?: number;
  maxEnhance?: number;
}

export interface YchaRankingRow {
  member: string;
  kinds: number;
  total: number;
  pct: number;
  xrCount: number;
  mrCount?: number;
  lrCount?: number;
  urCount?: number;
  deckPower?: number;
  maxEnhance?: number;
  solSpent?: number;
  packs: number;
  challengeBest: number;
  equippedTitleId: string | null;
}

export interface YchaNotice {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
  createdAt: number;
}

export interface YchaLogItem {
  id: string;
  member: string;
  text: string;
  tier: YchaTierKey | null;
  createdAt: number;
}

export interface YchaStateResponse {
  success: boolean;
  serverNow: number;
  today: string;
  suspended: boolean;
  members: string[];
  member: string;
  availableSol: number;
  earnedSol: number;
  tickets: number;
  profile: YchaProfile;
  dailyCard: YchaCardDef;
  dailyClaimed: boolean;
  unlockedAchIds: string[];
  sets: YchaSetStatus[];
  ranking: YchaRankingRow[];
  notices?: YchaNotice[];
  recentLogs: YchaLogItem[];
  pricing: {
    bundles: YchaSolBundle[];
    guaranteeNewCost: number;
    packUnlockCosts: Record<string, number>;
  };
  catalog: {
    tiers: Record<YchaTierKey, YchaTierDef>;
    tierOrder: YchaTierKey[];
    packTierOrder?: YchaTierKey[];
    packs: YchaPackDef[];
    cards: YchaCardDef[];
    sets: Array<{ id: string; name: string; desc: string; rewardPts: number; titleReward: string; cardIds: string[] }>;
    achievements: YchaAchDef[];
    xrCount: number;
    maxEnhance?: number;
    enhanceSteps?: YchaEnhanceStepDef[];
    shatterLimits?: Record<YchaTierKey, number | null>;
    tierSynthRules?: YchaTierSynthRule[];
    mythicRecipes?: YchaMythicRecipeDef[];
  };
}

export interface YchaDrawnCard {
  card: YchaCardDef;
  isNew: boolean;
  newCount: number;
  gainedPts: number;
  justXr: boolean;
}
