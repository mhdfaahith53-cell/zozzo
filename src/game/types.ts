export type WeaponId = 'scar' | 'ak47' | 'mp40' | 'm1887' | 'awm' | 'm249';

export type WeaponCategory = 'AR' | 'SMG' | 'SG' | 'SR' | 'LMG';

export interface WeaponConfig {
  id: WeaponId;
  name: string;
  category: WeaponCategory;
  categoryLabel: string;
  description: string;
  damage: number;
  headshotMult: number;
  fireRate: number; // shots per second
  pellets: number;
  spread: number; // radians base spread
  moveSpreadBonus: number;
  adsSpreadMult: number;
  recoilPitch: number;
  recoilYaw: number;
  magSize: number;
  reserveMax: number;
  reloadTime: number; // seconds
  range: number;
  adsFov: number;
  isAutomatic: boolean;
  isSniperScope: boolean;
  accentHex: string;
  stats: {
    damage: number; // 0-100 display bar
    fireRate: number;
    range: number;
    mobility: number;
  };
}

export interface WeaponSlotState {
  weaponId: WeaponId;
  ammo: number;
  reserve: number;
}

export type GamePhase =
  | 'lobby'
  | 'plane'
  | 'dropping'
  | 'playing'
  | 'paused'
  | 'victory'
  | 'eliminated';

export type DropZoneId = 'peak' | 'clockyard' | 'factory' | 'ridge';

export interface DropZoneInfo {
  id: DropZoneId;
  name: string;
  subtitle: string;
  x: number;
  z: number;
}

export interface KillFeedItem {
  id: number;
  killer: string;
  victim: string;
  weaponName: string;
  isHeadshot: boolean;
  isPlayerInvolved: boolean;
  timestamp: number;
}

export interface FloatingDamage {
  id: number;
  x: number;
  y: number;
  amount: number;
  isHeadshot: boolean;
  isArmor: boolean;
  createdAt: number;
}

export type LootKind =
  | 'gun'
  | 'ammo'
  | 'medkit'
  | 'armor'
  | 'crate'
  | 'mushroom'
  | 'wall';

export type MinimapBlipType =
  | 'enemy'
  | 'gun'
  | 'ammo'
  | 'medkit'
  | 'armor'
  | 'crate'
  | 'mushroom'
  | 'wall';

export type OperatorGender = 'male' | 'female';

export interface MinimapBlip {
  x: number;
  z: number;
  type: MinimapBlipType;
  firing?: boolean;
  label?: string;
  weaponId?: WeaponId;
}

export interface HudSnapshot {
  phase: GamePhase;
  pointerLocked: boolean;
  gender: OperatorGender;
  altitude: number;
  planeX: number;
  planeZ: number;
  planeYaw: number;
  planeStartX: number;
  planeStartZ: number;
  planeEndX: number;
  planeEndZ: number;
  planeProgress: number;
  targetDropName: string;
  targetDropDist: number;
  hp: number;
  maxHp: number;
  ep: number;
  maxEp: number;
  armor: number;
  maxArmor: number;
  medkits: number;
  shields: number;
  isHealing: boolean;
  healProgress: number;
  isEatingMushroom: boolean;
  mushroomProgress: number;
  isReloading: boolean;
  reloadProgress: number;
  isAiming: boolean;
  isSniperScoped: boolean;
  isCrouching: boolean;
  isSprinting: boolean;
  crosshairSpread: number;
  activeSlot: number;
  slots: Array<WeaponSlotState | null>;
  aliveCount: number;
  totalSurvivors: number;
  kills: number;
  damageDealt: number;
  headshots: number;
  shotsFired: number;
  shotsHit: number;
  matchTime: number;
  placement: number;
  eliminatedBy: string;
  zonePhase: number;
  zoneRadius: number;
  zoneTargetRadius: number;
  zoneCenterX: number;
  zoneCenterZ: number;
  zoneTargetX: number;
  zoneTargetZ: number;
  zoneTimer: number;
  zoneShrinking: boolean;
  outsideZone: boolean;
  zoneDamagePerSec: number;
  redZonePhase: 'none' | 'warning' | 'active';
  redZoneX: number;
  redZoneZ: number;
  redZoneRadius: number;
  redZoneTimer: number;
  insideRedZone: boolean;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  nearbyLootLabel: string | null;
  nearbyActionKind: 'gun' | 'mushroom' | null;
  lootToast: string | null;
  minimapBlips: MinimapBlip[];
  killFeed: KillFeedItem[];
  damageDirectionAngle: number | null;
  damageFlashOpacity: number;
  hitConfirmCounter: number;
  hitConfirmHeadshot: boolean;
  eliminationBanner: string | null;
}

export interface CareerStats {
  matchesPlayed: number;
  victories: number;
  eliminations: number;
  headshots: number;
  totalDamage: number;
  bestPlacement: number | null;
}

export interface PlayerSettings {
  sensitivity: number;
  showTouchControls: boolean;
  muted: boolean;
  dropZone: DropZoneId;
  gender: OperatorGender;
  autoPickup: boolean;
  graphicsQuality: 'high' | 'balanced';
}

export interface TouchInputState {
  moveX: number; // -1..1
  moveY: number; // -1..1 (forward positive)
  firing: boolean;
  aiming: boolean;
}
