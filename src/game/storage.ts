import { CareerStats, PlayerSettings, WeaponId } from './types';
import { DEFAULT_LOADOUT, WEAPON_CATALOG } from './weapons';

const STATS_KEY = 'zozo_career_stats_v1';
const LOADOUT_KEY = 'zozo_loadout_v1';
const SETTINGS_KEY = 'zozo_settings_v1';

const DEFAULT_STATS: CareerStats = {
  matchesPlayed: 0,
  victories: 0,
  eliminations: 0,
  headshots: 0,
  totalDamage: 0,
  bestPlacement: null,
};

const DEFAULT_SETTINGS: PlayerSettings = {
  sensitivity: 1.0,
  showTouchControls: false,
  muted: false,
  dropZone: 'peak',
  gender: 'male',
  autoPickup: true,
  graphicsQuality: 'high',
};

export function loadCareerStats(): CareerStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return { ...DEFAULT_STATS };
    const parsed = JSON.parse(raw) as Partial<CareerStats>;
    return { ...DEFAULT_STATS, ...parsed };
  } catch {
    return { ...DEFAULT_STATS };
  }
}

export function saveCareerStats(stats: CareerStats): void {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignore storage errors
  }
}

export function recordMatchStats(result: {
  victory: boolean;
  kills: number;
  headshots: number;
  damage: number;
  placement: number;
}): CareerStats {
  const prev = loadCareerStats();
  const next: CareerStats = {
    matchesPlayed: prev.matchesPlayed + 1,
    victories: prev.victories + (result.victory ? 1 : 0),
    eliminations: prev.eliminations + result.kills,
    headshots: prev.headshots + result.headshots,
    totalDamage: prev.totalDamage + Math.round(result.damage),
    bestPlacement:
      prev.bestPlacement === null
        ? result.placement
        : Math.min(prev.bestPlacement, result.placement),
  };
  saveCareerStats(next);
  return next;
}

export function loadLoadout(): [WeaponId, WeaponId, WeaponId, WeaponId] {
  try {
    const raw = localStorage.getItem(LOADOUT_KEY);
    if (!raw) return [...DEFAULT_LOADOUT];
    const parsed = JSON.parse(raw) as unknown;
    if (
      Array.isArray(parsed) &&
      parsed.length === 4 &&
      parsed.every((id) => typeof id === 'string' && id in WEAPON_CATALOG)
    ) {
      return parsed as [WeaponId, WeaponId, WeaponId, WeaponId];
    }
    return [...DEFAULT_LOADOUT];
  } catch {
    return [...DEFAULT_LOADOUT];
  }
}

export function saveLoadout(loadout: [WeaponId, WeaponId, WeaponId, WeaponId]): void {
  try {
    localStorage.setItem(LOADOUT_KEY, JSON.stringify(loadout));
  } catch {
    // ignore
  }
}

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = Boolean(
    window.matchMedia && window.matchMedia('(pointer: coarse)').matches,
  );
  const noHover = Boolean(
    window.matchMedia && window.matchMedia('(hover: none)').matches,
  );
  const hasTouch =
    'ontouchstart' in window ||
    (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0);
  return (coarse && hasTouch) || (noHover && hasTouch);
}

export function loadSettings(): PlayerSettings {
  const defaults: PlayerSettings = {
    ...DEFAULT_SETTINGS,
    showTouchControls: detectTouchDevice(),
    graphicsQuality: detectTouchDevice() ? 'balanced' : 'high',
  };
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) {
      return { ...defaults };
    }
    const parsed = JSON.parse(raw) as Partial<PlayerSettings>;
    return {
      ...defaults,
      ...parsed,
      showTouchControls:
        typeof parsed.showTouchControls === 'boolean'
          ? parsed.showTouchControls
          : detectTouchDevice(),
    };
  } catch {
    return { ...defaults };
  }
}

export function saveSettings(settings: PlayerSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}
