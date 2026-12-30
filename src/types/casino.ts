export type CardTierId =
  | 'bronze'
  | 'silver'
  | 'gold'
  | 'platinum'
  | 'diamond'
  | 'nana_royale';

export type VolatilityLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'EXTREME';

export type BonusBoardType =
  | 'vault_pick'
  | 'mega_wheel'
  | 'hold_spin'
  | 'trail_board';

export type TableGameType =
  | 'blackjack'
  | 'roulette'
  | 'videopoker'
  | 'craps'
  | 'baccarat'
  | 'moneywheel';

export type JackpotTier =
  | 'mini'
  | 'minor'
  | 'major'
  | 'mega'
  | 'grand'
  | 'superNana';

export interface JackpotPool {
  mini: number;
  minor: number;
  major: number;
  mega: number;
  grand: number;
  superNana: number;
}

export interface CasinoFloorDef {
  floor: number; // 1..20
  name: string;
  eraTag: string;
  subtitle: string;
  payoutMultiplier: number; // scales jackpots/bonuses/stakes on upper floors
  minLevelReq: number;
  minWageredReq: number;
  minWinsReq: number; // total hands + spins won or milestone credits won
  promotionBonus: number;
  carpetPrimary: string;
  carpetAccent: string;
  neonPrimary: string;
  neonSecondary: string;
  ambientHex: string;
}

export interface LobbyNpcDef {
  id: string;
  name: string;
  role: string;
  avatarEmoji: string;
  outfitColor: string;
  accentColor: string;
  hairColor: string;
  skinTone: string;
  lines: string[];
  homePos: [number, number];
}

export interface PitBossDef {
  id: string;
  name: string;
  nickname: string;
  avatarEmoji: string;
  taunt: string;
  threatEffect: 'shoe_shuffle' | 'bet_squeeze' | 'cooler_switch' | 'heat_audit';
  threatLabel: string;
}

export interface DealerDef {
  tableType: TableGameType;
  name: string;
  title: string;
  avatarEmoji: string;
  greetings: string[];
  winQuips: string[];
  loseQuips: string[];
}

export interface CelebrationPayload {
  id: string;
  kind: 'jackpot' | 'bonus_board' | 'random_bonus' | 'floor_unlock' | 'drawing_win' | 'mega_win';
  badge: string;
  title: string;
  subtitle: string;
  amount: number;
  bonusComps?: number;
}

export interface QueuedRandomBonus {
  id: string;
  kind: 'mystery_drop' | 'confetti_vault' | 'nana_spotlight' | 'vip_envelope';
  title: string;
  subtitle: string;
  amount: number;
  comps: number;
  tickets: number;
}

export interface SlotSymbolDef {
  id: string;
  label: string;
  glyph: string;
  color: string;
  bg: string;
  weight: number;
  payouts: { 3: number; 4?: number; 5?: number };
  isWild?: boolean;
  isScatter?: boolean;
  isJackpot?: boolean;
}

export interface SlotMachineDef {
  id: string;
  name: string;
  era: string;
  tagline: string;
  reels: 3 | 5;
  rows: 3 | 4;
  maxLines: number;
  lineOptions: number[];
  betOptions: number[];
  volatility: VolatilityLevel;
  yieldProfile: string;
  rtpTarget: string;
  unlockLevel: number;
  vipOnly?: boolean;
  bonusType: BonusBoardType;
  bonusTitle: string;
  cabinetColor: string;
  neonPrimary: string;
  neonSecondary: string;
  floorPos: [number, number, number];
  rotationY: number;
  onCarousel?: boolean;
  carouselAngle?: number;
  symbols: SlotSymbolDef[];
}

export interface TableGameDef {
  id: string;
  type: TableGameType;
  name: string;
  subtitle: string;
  era: string;
  minBet: number;
  maxBet: number;
  unlockLevel: number;
  feltColor: string;
  accentColor: string;
  floorPos: [number, number, number];
  rotationY: number;
}

export type HairStyle =
  | 'pompadour'
  | 'big_perm'
  | 'flat_top'
  | 'sleek_bob'
  | 'mohawk'
  | 'classic_wave';

export type OutfitStyle =
  | 'miami_suit'
  | 'velvet_tux'
  | 'sequin_dress'
  | 'neon_bomber'
  | 'gold_blazer';

export type HatOption = 'none' | 'fedora' | 'visor' | 'cowboy' | 'vegas_crown';
export type EyewearOption = 'none' | 'aviators' | 'neon_shades' | 'gold_frames';
export type AuraOption = 'none' | 'cyan_pulse' | 'magenta_glam' | 'gold_vip' | 'nana_rainbow';

export interface CharacterConfig {
  name: string;
  build: 'slim' | 'classic' | 'bold';
  skinTone: string;
  hairStyle: HairStyle;
  hairColor: string;
  outfitStyle: OutfitStyle;
  primaryColor: string;
  accentColor: string;
  hat: HatOption;
  eyewear: EyewearOption;
  goldChain: boolean;
  aura: AuraOption;
}

export interface CardTierDef {
  id: CardTierId;
  name: string;
  minLifetimeComps: number;
  gradient: string;
  borderColor: string;
  textColor: string;
  xpMultiplier: number;
  compMultiplier: number;
  cashbackRate: number;
  dailyReload: number;
  drawingWeightBonus: number;
  maxBetMultiplier: number;
  pitBossResistance: number; // 0..1 chance/reduction of pit boss disruption
  perksSummary: string[];
}

export interface CasinoPerkDef {
  id: string;
  name: string;
  description: string;
  costComps: number;
  icon: string;
  category: 'luck' | 'payout' | 'vip' | 'style';
}

export type UnlockBoardId = 'floor' | 'jackpots' | 'wardrobe' | 'stamps';

export interface UnlockTileDef {
  id: string;
  boardId: UnlockBoardId;
  title: string;
  requirementText: string;
  rewardCredits: number;
  rewardComps: number;
  rewardUnlockItem?: string;
  icon: string;
  check: (state: PlayerSaveState) => boolean;
}

export interface DrawingHistoryEntry {
  id: string;
  timestamp: string;
  clockLabel: string;
  type: '3am_grand' | 'hot_seat' | 'mystery_bell';
  winnerName: string;
  isPlayer: boolean;
  prizeAmount: number;
}

export interface PlayerStats {
  totalSpins: number;
  totalTableHands: number;
  biggestWin: number;
  jackpotsWon: number;
  jackpotsByTier: Record<JackpotTier, number>;
  bonusBoardsPlayed: number;
  drawingsWon: number;
  gamesPlayedSet: string[];
  winStreak: number;
  bestWinStreak: number;
  npcTalks: number;
  pitBossesOutsmarted: number;
}

export interface CasinoSettings {
  soundEnabled: boolean;
  ambienceEnabled: boolean;
  floorSpinCam: boolean;
  turboDefault: boolean;
  hapticsEnabled: boolean;
}

export interface OccupiedSlotInfo {
  machineId: string;
  npcName: string;
  npcEmoji: string;
  spinsRemaining: number;
  lastActionText: string;
  outfitColor: string;
  hairColor: string;
  skinTone: string;
}

export interface BuffetItemDef {
  id: string;
  name: string;
  category: 'food' | 'beverage';
  icon: string;
  description: string;
  energyRestore: number;
  clearsTilt?: boolean;
  luckBoostSpins?: number;
  costCredits: number;
  costComps: number;
}

export interface PlayerSaveState {
  version: number;
  credits: number;
  totalWon: number;
  totalWagered: number;
  xp: number;
  level: number;
  energy: number; // 0..100 — depletes while gambling, restored at Nana's 3D Buffet & Bar!
  maxEnergy: number;
  lossStreak: number; // tracks realistic cold streaks & negative gambling consequences
  bailoutCooldownUntil: number; // timestamp ms — prevents infinite instant bailout spam
  currentFloor: number; // 1..20 currently visiting
  highestUnlockedFloor: number; // 1..20 earned so far
  hotGameId: string | null;
  hotGameSpinsLeft: number;
  npcCooldowns: Record<string, number>;
  compPoints: number;
  lifetimeCompPoints: number;
  cashbackPool: number;
  drawingTickets: number;
  freeReloadsUsed: number;
  lastDailyClaimDate: string | null;
  casinoClockMinutes: number;
  character: CharacterConfig;
  ownedPerks: string[];
  claimedBoardTiles: string[];
  jackpots: JackpotPool;
  drawingHistory: DrawingHistoryEntry[];
  stats: PlayerStats;
  settings: CasinoSettings;
  lastSavedAt: number;
}

export interface ActiveDrawingModal {
  id: string;
  type: '3am_grand' | 'hot_seat' | 'mystery_bell';
  clockLabel: string;
  prizePool: number;
  candidates: string[];
  winnerName: string;
  isPlayerWinner: boolean;
  bonusComps: number;
}

export type ActiveInteraction =
  | { kind: 'none' }
  | { kind: 'slot'; machineId: string }
  | { kind: 'wait_slot'; machineId: string }
  | { kind: 'table'; tableId: string }
  | { kind: 'npc'; npcId: string }
  | { kind: 'buffet' }
  | { kind: 'side_bonus' }
  | { kind: 'elevator' }
  | { kind: 'character' }
  | { kind: 'card' }
  | { kind: 'boards' }
  | { kind: 'drawings' }
  | { kind: 'settings' };
