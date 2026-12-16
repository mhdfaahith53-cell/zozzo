import React, { useEffect, useState } from 'react';
import {
  Heart,
  Shield,
  Pause,
  Play,
  RotateCcw,
  Home,
  Smartphone,
  Monitor,
  Map as MapIcon,
  Plane,
  PackageOpen,
  Sparkles,
  PackageCheck,
} from 'lucide-react';
import { ZozoGameEngine } from '../game/engine';
import { FloatingDamage, HudSnapshot, PlayerSettings } from '../game/types';
import { WEAPON_CATALOG } from '../game/weapons';
import { KillFeedOverlay } from './KillFeedOverlay';
import { Minimap } from './Minimap';
import { TacticalMapOverlay } from './TacticalMapOverlay';
import { TouchControls } from './TouchControls';
import { WeaponIcon } from './WeaponIcon';

interface GameHudProps {
  hud: HudSnapshot;
  floatingDamages: FloatingDamage[];
  engine: ZozoGameEngine | null;
  settings: PlayerSettings;
  onUpdateSettings: (patch: Partial<PlayerSettings>) => void;
  onPlayAgain: () => void;
  onReturnLobby: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  floatingDamages,
  engine,
  settings,
  onUpdateSettings,
  onPlayAgain,
  onReturnLobby,
}) => {
  const [mapOpen, setMapOpen] = useState(false);

  useEffect(() => {
    engine?.setMapOpen(mapOpen);
  }, [engine, mapOpen]);

  useEffect(() => {
    if (hud.phase === 'victory' || hud.phase === 'eliminated' || hud.phase === 'lobby') {
      setMapOpen(false);
    }
  }, [hud.phase]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyM' || e.code === 'Tab') {
        if (hud.phase === 'plane' || hud.phase === 'dropping' || hud.phase === 'playing') {
          e.preventDefault();
          setMapOpen((prev) => !prev);
        }
      } else if (e.code === 'Escape' && mapOpen) {
        e.preventDefault();
        setMapOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud.phase, mapOpen]);

  const activeSlotState = hud.slots[hud.activeSlot] ?? null;
  const activeWeapon = activeSlotState
    ? WEAPON_CATALOG[activeSlotState.weaponId]
    : WEAPON_CATALOG.scar;

  const accuracyPct =
    hud.shotsFired > 0 ? Math.round((hud.shotsHit / hud.shotsFired) * 100) : 0;

  const isChanneling = hud.isHealing || hud.isEatingMushroom;
  const channelProgress = hud.isHealing
    ? hud.healProgress
    : hud.isEatingMushroom
    ? hud.mushroomProgress
    : 0;
  const ringRadius = 32;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - Math.min(1, Math.max(0, channelProgress)));

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none touch-none">
      {/* Screen-edge Damage & Storm Warning Vignette */}
      {(hud.damageFlashOpacity > 0.02 || hud.outsideZone) && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: hud.outsideZone
              ? 'inset 0 0 90px rgba(6, 182, 212, 0.52)'
              : `inset 0 0 95px rgba(239, 68, 68, ${hud.damageFlashOpacity})`,
          }}
        />
      )}

      {/* Sniper 8x Optical Scope Overlay */}
      {hud.isSniperScoped && (
        <div className="fixed inset-0 pointer-events-none flex items-center justify-center">
          <div
            className="w-full h-full"
            style={{
              background:
                'radial-gradient(circle at center, transparent 27%, rgba(5, 8, 13, 0.96) 36%)',
            }}
          />
          <div className="absolute w-[56vh] h-[56vh] rounded-full border-2 border-cyan-300/60" />
          <div className="absolute w-[54vh] h-[1px] bg-black/75" />
          <div className="absolute h-[54vh] w-[1px] bg-black/75" />
          <div className="absolute w-2 h-2 rounded-full bg-red-500" />
        </div>
      )}

      {/* Top Row: Left Minimap + Right Alive/Kills/Kill-Feed */}
      <div className="hud-top-row fixed top-2.5 sm:top-4 left-2.5 sm:left-4 right-2.5 sm:right-4 z-30 flex items-start justify-between gap-2 sm:gap-4 pointer-events-none">
        <div className="pointer-events-auto">
          <Minimap hud={hud} onOpenMap={() => setMapOpen(true)} />
          {hud.outsideZone && (
            <div className="mt-1.5 px-2.5 py-1 rounded-lg bg-red-950/90 border border-red-400/60 text-[11px] sm:text-xs font-medium text-red-100">
              Outside Zone · -{hud.zoneDamagePerSec} HP/s
            </div>
          )}
          {hud.insideRedZone && (
            <div className="mt-1 px-2.5 py-1 rounded-lg bg-red-950/92 border border-red-500/80 text-[11px] sm:text-xs font-medium text-red-100">
              {hud.redZonePhase === 'warning'
                ? `Incoming Red Zone · ${hud.redZoneTimer}s`
                : 'Active Red Zone · Take Cover'}
            </div>
          )}
        </div>

        <div className="hud-status-column flex flex-col items-end gap-1.5 sm:gap-2">
          <div className="hud-match-status pointer-events-auto flex items-center gap-2 sm:gap-3.5 bg-[#0B0E14]/90 border border-white/15 rounded-lg px-2.5 sm:px-4 py-1.5 sm:py-2 text-xs">
            <div className="flex items-center gap-1">
              <span className="text-slate-400">Alive</span>
              <span className="font-mono-num text-sm sm:text-base font-bold text-white">
                {hud.aliveCount}
              </span>
            </div>
            <span className="text-slate-600">·</span>
            <div className="flex items-center gap-1">
              <span className="text-slate-400">Kills</span>
              <span className="font-mono-num text-sm sm:text-base font-bold text-amber-400">
                {hud.kills}
              </span>
            </div>
            <span className="hidden sm:inline text-slate-600">·</span>
            <div className="hidden sm:flex items-center gap-1.5">
              <span className="text-slate-400">Damage</span>
              <span className="font-mono-num text-sm font-semibold text-slate-200">
                {hud.damageDealt}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMapOpen(true)}
              className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-amber-300"
              aria-label="Open Tactical Map"
              title="Open Map [M]"
            >
              <MapIcon className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({
                  showTouchControls: !settings.showTouchControls,
                })
              }
              className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200"
              aria-label="Toggle Touch Controls"
              title={settings.showTouchControls ? 'Switch to Mouse + Keys' : 'Enable Touch Controls'}
            >
              {settings.showTouchControls ? (
                <Smartphone className="w-3.5 h-3.5 text-cyan-400" />
              ) : (
                <Monitor className="w-3.5 h-3.5 text-amber-400" />
              )}
            </button>
            <button
              type="button"
              onClick={() => engine?.pauseMatch()}
              className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200"
              aria-label="Pause Game"
            >
              <Pause className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Mobile Compact Armor / EP / HP Vitals under top-right */}
          {settings.showTouchControls && (
            <div className="hud-mobile-vitals md:hidden w-[170px] bg-[#0B0E14]/88 border border-white/14 rounded-lg px-2.5 py-1.5 space-y-1">
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-cyan-300 font-medium">Armor</span>
                <span className="font-mono-num text-cyan-300 font-bold">{hud.armor}</span>
              </div>
              <div className="h-1 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-cyan-400 rounded-full"
                  style={{ width: `${(hud.armor / hud.maxArmor) * 100}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[10px]">
                <span className="text-amber-300 font-medium">EP</span>
                <span className="font-mono-num text-amber-300 font-bold">{hud.ep}</span>
              </div>
              <div className="h-1 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-orange-500 to-amber-400 rounded-full"
                  style={{ width: `${(hud.ep / hud.maxEp) * 100}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[10px]">
                <span className="text-slate-200 font-medium">HP</span>
                <span className="font-mono-num text-white font-bold">{hud.hp}</span>
              </div>
              <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    hud.hp > 35 ? 'bg-emerald-500' : 'bg-red-500'
                  }`}
                  style={{ width: `${(hud.hp / hud.maxHp) * 100}%` }}
                />
              </div>
            </div>
          )}

          {/* Kill Feed */}
          <KillFeedOverlay
            items={hud.killFeed}
            maxItems={settings.showTouchControls ? 3 : 5}
          />
        </div>
      </div>

      {/* Aeroplane Flight & Jump Banner */}
      {hud.phase === 'plane' && (
        <>
          <div className="hud-flight-banner fixed top-16 sm:top-20 left-1/2 -translate-x-1/2 max-w-[calc(100vw-24px)] bg-[#0B0E14]/90 border border-amber-400/60 rounded-xl px-3 sm:px-4 py-1.5 sm:py-2 text-center pointer-events-none">
            <div className="font-display text-xs sm:text-sm font-bold text-amber-400 whitespace-nowrap flex items-center justify-center gap-1.5">
              <Plane className="w-4 h-4 shrink-0" />
              <span>Transport Plane · {hud.altitude}m</span>
            </div>
            <div className="text-[11px] text-slate-300 truncate">
              {hud.targetDropName} ({hud.targetDropDist}m) · Jump & loot guns · Map [M]
            </div>
          </div>

          <div
            className={`fixed bottom-28 sm:bottom-36 left-1/2 -translate-x-1/2 z-30 pointer-events-auto ${
              settings.showTouchControls ? 'hidden md:block' : 'block'
            }`}
          >
            <button
              type="button"
              onClick={() => engine?.ejectFromPlane()}
              className="px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm sm:text-base tracking-wide shadow-xl flex items-center gap-2 whitespace-nowrap active:scale-95"
            >
              <Plane className="w-4 h-4" />
              <span>Jump From Plane [Space / F]</span>
            </button>
          </div>
        </>
      )}

      {/* Parachute Descent Banner */}
      {hud.phase === 'dropping' && (
        <div className="hud-flight-banner fixed top-16 sm:top-20 left-1/2 -translate-x-1/2 max-w-[calc(100vw-24px)] bg-[#0B0E14]/88 border border-amber-400/50 rounded-xl px-3.5 sm:px-4 py-1.5 sm:py-2 text-center pointer-events-none">
          <div className="font-display text-xs sm:text-sm font-bold text-amber-400 whitespace-nowrap">
            Parachute Drop · {hud.altitude}m
          </div>
          <div className="text-[11px] text-slate-300 hidden sm:block">
            Steer with WASD · Hold Space to Fast-Drop · Land near houses & guns
          </div>
        </div>
      )}

      {/* Loot Pickup Toast */}
      {hud.lootToast && hud.phase === 'playing' && (
        <div className="fixed bottom-40 sm:bottom-48 md:bottom-52 left-1/2 -translate-x-1/2 bg-[#0B0E14]/92 border border-emerald-400/60 text-emerald-200 font-display font-semibold text-xs sm:text-sm px-3.5 py-1.5 rounded-lg shadow-lg whitespace-nowrap pointer-events-none">
          {hud.lootToast}
        </div>
      )}

      {/* Interactive Ground Gun / Mushroom Prompt */}
      {hud.nearbyLootLabel && hud.phase === 'playing' && !isChanneling && (
        <div className="fixed bottom-26 sm:bottom-34 md:bottom-40 left-1/2 -translate-x-1/2 z-30 pointer-events-auto">
          <button
            type="button"
            onClick={() => engine?.triggerPickupNearby()}
            className={`min-h-[44px] px-4 py-2 rounded-xl font-display font-bold text-xs sm:text-sm shadow-xl flex items-center gap-2 whitespace-nowrap active:scale-95 ${
              hud.nearbyActionKind === 'mushroom'
                ? 'bg-orange-500 hover:bg-orange-400 text-slate-950'
                : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
            }`}
          >
            <PackageOpen className="w-4 h-4 shrink-0" />
            <span>
              {settings.showTouchControls
                ? hud.nearbyLootLabel
                : `[E] ${hud.nearbyLootLabel}`}
            </span>
          </button>
        </div>
      )}

      {/* Unarmed Loot Hint right after landing */}
      {hud.phase === 'playing' &&
        hud.slots.every((s) => s === null) &&
        !hud.nearbyLootLabel &&
        !isChanneling && (
          <div className="fixed bottom-26 sm:bottom-34 md:bottom-40 left-1/2 -translate-x-1/2 bg-[#0B0E14]/90 border border-amber-400/50 text-amber-200 font-display font-semibold text-[11px] sm:text-xs px-3.5 py-1.5 rounded-lg shadow-lg whitespace-nowrap pointer-events-none">
            Unarmed · Run to a house or glowing gun marker to loot a weapon
          </div>
        )}

      {/* Elimination Toast */}
      {hud.eliminationBanner && (
        <div className="fixed top-20 sm:top-24 left-1/2 -translate-x-1/2 bg-amber-500 text-slate-950 font-display font-bold text-xs sm:text-sm px-4 py-1.5 rounded-lg shadow-lg whitespace-nowrap pointer-events-none">
          {hud.eliminationBanner}
        </div>
      )}

      {/* Center Dynamic Reticle & Hit Markers */}
      {hud.phase === 'playing' && !hud.isSniperScoped && (
        <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          <div className="relative w-1 h-1">
            <div className="absolute -left-[1.5px] -top-[1.5px] w-[3px] h-[3px] rounded-full bg-white/95" />
            <div
              className="absolute -left-[1px] w-[2px] h-2.5 bg-white/90"
              style={{ bottom: `${hud.crosshairSpread}px` }}
            />
            <div
              className="absolute -left-[1px] w-[2px] h-2.5 bg-white/90"
              style={{ top: `${hud.crosshairSpread}px` }}
            />
            <div
              className="absolute -top-[1px] h-[2px] w-2.5 bg-white/90"
              style={{ right: `${hud.crosshairSpread}px` }}
            />
            <div
              className="absolute -top-[1px] h-[2px] w-2.5 bg-white/90"
              style={{ left: `${hud.crosshairSpread}px` }}
            />
          </div>
        </div>
      )}

      {/* Hit Confirmation X-Marker */}
      {hud.hitConfirmCounter > 0 && (
        <div
          key={hud.hitConfirmCounter}
          className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none animate-hit-flash"
        >
          <svg
            width="28"
            height="28"
            viewBox="0 0 28 28"
            className={hud.hitConfirmHeadshot ? 'text-red-500' : 'text-amber-300'}
          >
            <path
              d="M5 5l6 6M23 5l-6 6M5 23l6-6M23 23l-6-6"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </svg>
        </div>
      )}

      {/* Floating Projected Damage Numbers */}
      {floatingDamages.map((dmg) => (
        <div
          key={dmg.id}
          className={`fixed pointer-events-none font-mono-num font-bold animate-float-dmg ${
            dmg.isHeadshot
              ? 'text-red-400 text-xl'
              : dmg.isArmor
              ? 'text-cyan-300 text-base'
              : 'text-amber-300 text-base'
          }`}
          style={{ left: dmg.x, top: dmg.y }}
        >
          {dmg.isHeadshot ? `CRIT ${dmg.amount}` : dmg.amount}
        </div>
      ))}

      {/* Click-to-Lock Aim Hint (Desktop when pointer not locked) */}
      {hud.phase === 'playing' && !hud.pointerLocked && !settings.showTouchControls && (
        <div className="fixed top-1/2 left-1/2 translate-y-12 -translate-x-1/2 bg-[#0B0E14]/85 border border-white/15 rounded-lg px-4 py-1.5 text-xs text-slate-200 pointer-events-none whitespace-nowrap hidden sm:block">
          Click battlefield to lock aim · Drag or Arrow keys to look
        </div>
      )}

      {/* Free Fire Style Spinning Circular Channeling Ring (Medkit or Eating Mushroom) */}
      {isChanneling && (
        <div className="fixed bottom-32 sm:bottom-44 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1.5 pointer-events-none">
          <div className="relative w-20 h-20 flex items-center justify-center rounded-full bg-[#0B0E14]/90 border border-white/15 shadow-2xl">
            <svg
              className="absolute inset-0 w-full h-full animate-spin"
              style={{ animationDuration: '1.8s' }}
              viewBox="0 0 80 80"
            >
              <circle
                cx="40"
                cy="40"
                r="37"
                fill="none"
                stroke={hud.isHealing ? 'rgba(52, 211, 153, 0.35)' : 'rgba(251, 146, 60, 0.35)'}
                strokeWidth="2"
                strokeDasharray="24 18"
              />
            </svg>
            <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
              <circle
                cx="40"
                cy="40"
                r={ringRadius}
                fill="none"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="5"
              />
              <circle
                cx="40"
                cy="40"
                r={ringRadius}
                fill="none"
                stroke={hud.isHealing ? '#34d399' : '#fb923c'}
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span
                className={`font-mono-num text-sm font-bold ${
                  hud.isHealing ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                {Math.round(channelProgress * 100)}%
              </span>
            </div>
          </div>
          <div className="bg-[#0B0E14]/92 border border-white/14 rounded-md px-3 py-1 text-[11px] font-display font-semibold text-white whitespace-nowrap">
            {hud.isHealing ? 'Using Medkit · +60 HP' : 'Eating Mushroom · +65 EP'}
          </div>
        </div>
      )}

      {/* Reload Progress Bar (when not healing/eating) */}
      {hud.isReloading && !isChanneling && (
        <div className="fixed bottom-24 md:bottom-40 left-1/2 -translate-x-1/2 w-48 bg-[#0B0E14]/90 border border-white/15 rounded-lg p-2 pointer-events-none">
          <div className="text-[11px] font-medium text-center text-white mb-1">
            Reloading {activeWeapon.name}...
          </div>
          <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full bg-amber-400"
              style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Bottom-Center Tactical Combat Dock (Armor, EP, HP, Medkit, Gloo Wall, 4 Weapon Slots) */}
      <div
        className={`fixed bottom-1.5 sm:bottom-3 left-1/2 -translate-x-1/2 z-30 flex flex-col gap-2 pointer-events-none ${
          settings.showTouchControls
            ? 'w-[min(640px,96vw)] md:w-[min(640px,56vw)]'
            : 'w-[min(780px,95vw)]'
        }`}
      >
        {/* Armor + EP + HP + Medkit / Gloo Wall Quick Actions */}
        <div
          className={`${
            settings.showTouchControls ? 'hidden md:flex' : 'flex'
          } flex-wrap items-center justify-between gap-3 bg-[#0B0E14]/88 border border-white/14 rounded-xl px-4 py-2.5`}
        >
          <div className="flex items-center gap-4 flex-1 min-w-[220px]">
            <div className="flex-1 space-y-1.5">
              {/* Armor & EP Compact Top Row */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between text-[10px] mb-0.5">
                    <span className="text-slate-300 font-medium">Armor</span>
                    <span className="font-mono-num text-cyan-300 font-bold">
                      {hud.armor}/{hud.maxArmor}
                    </span>
                  </div>
                  <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-cyan-400 rounded-full transition-all duration-150"
                      style={{ width: `${(hud.armor / hud.maxArmor) * 100}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-[10px] mb-0.5">
                    <span className="text-amber-300 font-medium">EP Energy</span>
                    <span className="font-mono-num text-amber-300 font-bold">
                      {hud.ep}/{hud.maxEp}
                    </span>
                  </div>
                  <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-orange-500 to-amber-400 rounded-full transition-all duration-150"
                      style={{ width: `${(hud.ep / hud.maxEp) * 100}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Health Bar */}
              <div>
                <div className="flex items-center justify-between text-[11px] mb-0.5">
                  <span className="text-slate-200 font-medium">Health (HP)</span>
                  <span className="font-mono-num text-white font-bold">
                    {hud.hp}/{hud.maxHp}
                  </span>
                </div>
                <div className="h-2.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-150 ${
                      hud.hp > 35 ? 'bg-emerald-500' : 'bg-red-500'
                    }`}
                    style={{ width: `${(hud.hp / hud.maxHp) * 100}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => engine?.triggerHeal()}
              disabled={hud.medkits <= 0 || hud.hp >= hud.maxHp}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-45 border border-emerald-400/25 text-xs text-white"
              title="Use Medkit [H]"
            >
              <Heart className="w-4 h-4 text-emerald-400" />
              <span className="font-mono-num font-bold">{hud.medkits}</span>
              <span className="text-slate-400 hidden sm:inline">[H]</span>
            </button>

            <button
              type="button"
              onClick={() => engine?.triggerShieldDeploy()}
              disabled={hud.shields <= 0}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-45 border border-cyan-400/30 text-xs text-white"
              title="Deploy Gloo Wall [G]"
            >
              <Shield className="w-4 h-4 text-cyan-400" />
              <span className="font-medium text-cyan-200 hidden sm:inline">Wall</span>
              <span className="font-mono-num font-bold">{hud.shields}</span>
              <span className="text-slate-400 hidden sm:inline">[G]</span>
            </button>
          </div>
        </div>

        {/* 4-Slot Weapon Loadout Bar */}
        <div className="pointer-events-auto grid grid-cols-4 gap-1.5 sm:gap-2">
          {hud.slots.map((slot, idx) => {
            if (!slot) {
              return (
                <div
                  key={`empty-${idx}`}
                  className="min-h-[44px] text-left px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl border border-dashed border-white/15 bg-[#0B0E14]/65 text-slate-500 flex flex-col justify-between"
                >
                  <span className="text-[10px] font-mono-num">[{idx + 1}] Empty</span>
                  <span className="font-display text-[10px] sm:text-xs truncate">
                    Find Gun
                  </span>
                </div>
              );
            }
            const cfg = WEAPON_CATALOG[slot.weaponId];
            const isActive = idx === hud.activeSlot;
            return (
              <button
                key={`${slot.weaponId}-${idx}`}
                type="button"
                onClick={() => engine?.selectSlot(idx)}
                className={`min-h-[44px] text-left px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl border transition-colors ${
                  isActive
                    ? 'bg-amber-500/20 border-amber-400 text-white'
                    : 'bg-[#0B0E14]/88 border-white/12 text-slate-300 hover:border-white/30'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-slate-400">
                  <span className="font-mono-num font-semibold">[{idx + 1}]</span>
                  <span className="font-mono-num">
                    <span className={isActive ? 'text-amber-300 font-bold' : 'text-slate-200'}>
                      {slot.ammo}
                    </span>
                    <span className="hidden sm:inline">/{slot.reserve}</span>
                  </span>
                </div>
                <div className="flex items-center justify-between gap-1 sm:gap-2 mt-0.5 sm:mt-1">
                  <span className="font-display text-[11px] sm:text-xs font-semibold truncate">
                    {cfg.name}
                  </span>
                  <WeaponIcon
                    weaponId={slot.weaponId}
                    className="w-9 h-3.5 shrink-0 hidden md:block"
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Optional On-Screen Touch Controls */}
      {settings.showTouchControls &&
        !mapOpen &&
        (hud.phase === 'plane' || hud.phase === 'playing' || hud.phase === 'dropping') && (
          <TouchControls
            engine={engine}
            phase={hud.phase}
            isAiming={hud.isAiming}
            isCrouching={hud.isCrouching}
            medkits={hud.medkits}
            shields={hud.shields}
          />
        )}

      {/* Full Tactical Map Overlay (M / Tab / Tap Minimap) */}
      {mapOpen && (
        <TacticalMapOverlay
          hud={hud}
          onClose={() => setMapOpen(false)}
          onJumpFromPlane={() => engine?.ejectFromPlane()}
        />
      )}

      {/* Pause Modal */}
      {hud.phase === 'paused' && (
        <div className="fixed inset-0 z-40 bg-[#07090d]/85 flex items-center justify-center p-4 pointer-events-auto">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto touch-pan-y bg-[#0f141d] border border-white/15 rounded-2xl p-5 sm:p-6">
            <h2 className="font-display text-2xl font-bold text-white mb-1">
              Match Paused
            </h2>
            <p className="text-xs text-slate-400 mb-4">
              Tune sensitivity, auto-pickup, graphics quality, or switch controls.
            </p>

            <div className="space-y-3.5 mb-5">
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-slate-300">Aim Sensitivity</span>
                  <span className="font-mono-num text-amber-400">
                    {settings.sensitivity.toFixed(1)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={2.2}
                  step={0.1}
                  value={settings.sensitivity}
                  onChange={(e) =>
                    onUpdateSettings({ sensitivity: Number(e.target.value) })
                  }
                  className="w-full accent-amber-500"
                />
              </div>

              <div className="flex items-center justify-between text-xs border-t border-white/10 pt-3">
                <span className="text-slate-300">Control Mode</span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      showTouchControls: !settings.showTouchControls,
                    })
                  }
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white"
                >
                  {settings.showTouchControls ? (
                    <>
                      <Smartphone className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Mobile Touch</span>
                    </>
                  ) : (
                    <>
                      <Monitor className="w-3.5 h-3.5 text-amber-400" />
                      <span>PC Mouse + Keys</span>
                    </>
                  )}
                </button>
              </div>

              <div className="flex items-center justify-between text-xs border-t border-white/10 pt-3">
                <span className="text-slate-300 flex items-center gap-1.5">
                  <PackageCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Auto-Pickup Loot</span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ autoPickup: !settings.autoPickup })
                  }
                  className={`min-h-[34px] px-3 py-1 rounded-lg font-medium ${
                    settings.autoPickup
                      ? 'bg-emerald-500/20 border border-emerald-400/60 text-emerald-300'
                      : 'bg-slate-800 border border-white/10 text-slate-300'
                  }`}
                >
                  {settings.autoPickup ? 'On' : 'Off'}
                </button>
              </div>

              <div className="flex items-center justify-between text-xs border-t border-white/10 pt-3">
                <span className="text-slate-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>Graphics Quality</span>
                </span>
                <div className="flex items-center bg-slate-800 border border-white/10 rounded-lg p-0.5">
                  {(['high', 'balanced'] as const).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => onUpdateSettings({ graphicsQuality: q })}
                      className={`px-2.5 py-1 rounded-md capitalize font-medium ${
                        settings.graphicsQuality === q
                          ? 'bg-amber-500 text-slate-950 font-semibold'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-slate-900/75 border border-white/10 rounded-lg p-3 text-[11px] text-slate-300 space-y-1">
                {settings.showTouchControls ? (
                  <>
                    <div className="font-display font-semibold text-white">Touch Controls</div>
                    <div>Left Stick: Move & Sprint · Swipe Screen: Aim Camera</div>
                    <div>Hold & Drag FIRE: Shoot + Track · Tap WALL: Gloo Wall · Tap Slots 1–4</div>
                  </>
                ) : (
                  <>
                    <div className="font-display font-semibold text-white">PC Controls</div>
                    <div>WASD: Move · Shift: Sprint · Space: Jump · C: Crouch</div>
                    <div>Click: Fire · R-Click: Scope · G: Gloo Wall · H: Medkit · E: Mushroom/Loot</div>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => engine?.resumeMatch()}
                className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4" />
                <span>Resume Match</span>
              </button>
              <button
                type="button"
                onClick={onReturnLobby}
                className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-sm flex items-center justify-center gap-2"
              >
                <Home className="w-4 h-4" />
                <span>Return to Lobby</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Match Result Screen (BOOYAH Victory or Eliminated) */}
      {(hud.phase === 'victory' || hud.phase === 'eliminated') && (
        <div className="fixed inset-0 z-40 bg-[#07090d]/88 flex items-center justify-center p-4 pointer-events-auto">
          <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto touch-pan-y bg-[#0f141d] border border-white/15 rounded-2xl p-5 sm:p-6 text-center">
            <div className="text-xs font-mono-num text-slate-400 mb-1">
              Placement #{hud.placement} / {hud.totalSurvivors}
            </div>
            <h2
              className={`font-display text-4xl font-bold tracking-wide mb-2 ${
                hud.phase === 'victory' ? 'text-amber-400' : 'text-red-400'
              }`}
            >
              {hud.phase === 'victory' ? 'BOOYAH!' : 'ELIMINATED'}
            </h2>
            <p className="text-xs text-slate-400 mb-6">
              {hud.phase === 'victory'
                ? 'Last survivor standing on ZOZO Island.'
                : `Eliminated by ${hud.eliminatedBy || 'Opponent'}.`}
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6 text-left">
              {[
                { label: 'Eliminations', val: hud.kills },
                { label: 'Headshots', val: hud.headshots },
                { label: 'Damage', val: hud.damageDealt },
                { label: 'Accuracy', val: `${accuracyPct}%` },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="bg-slate-900/80 border border-white/10 rounded-lg p-3"
                >
                  <div className="text-[11px] text-slate-400">{stat.label}</div>
                  <div className="font-mono-num text-xl font-bold text-white">
                    {stat.val}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={onPlayAgain}
                className="flex-1 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Play Again</span>
              </button>
              <button
                type="button"
                onClick={onReturnLobby}
                className="flex-1 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-medium text-sm flex items-center justify-center gap-2"
              >
                <Home className="w-4 h-4" />
                <span>Return to Lobby</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
