import React, { useState } from 'react';
import {
  Volume2,
  VolumeX,
  Smartphone,
  Monitor,
  Crosshair,
  User,
  Sliders,
  Sparkles,
  PackageCheck,
  Play,
  Trophy,
  ChevronRight,
  Shield,
} from 'lucide-react';
import {
  CareerStats,
  DropZoneId,
  OperatorGender,
  PlayerSettings,
  WeaponId,
} from '../game/types';
import { DROP_ZONES, WEAPON_CATALOG, WEAPON_LIST } from '../game/weapons';
import { WeaponIcon } from './WeaponIcon';

type LobbyTab = 'play' | 'character' | 'armory' | 'settings' | 'career';

interface LobbyOverlayProps {
  loadout: [WeaponId, WeaponId, WeaponId, WeaponId];
  onChangeLoadout: (next: [WeaponId, WeaponId, WeaponId, WeaponId]) => void;
  settings: PlayerSettings;
  onUpdateSettings: (patch: Partial<PlayerSettings>) => void;
  career: CareerStats;
  onDeploy: (dropZone: DropZoneId) => void;
}

const OPERATORS: Array<{
  gender: OperatorGender;
  codename: string;
  role: string;
  bio: string;
  perk: string;
}> = [
  {
    gender: 'male',
    codename: 'Kael',
    role: 'Assault Recon',
    bio: 'Armored tactical vest, slate-amber visor rig, and reinforced combat boots built for aggressive compound pushes.',
    perk: 'Balanced Heavy Silhouette',
  },
  {
    gender: 'female',
    codename: 'Sora',
    role: 'Shadow Striker',
    bio: 'Streamlined tactical frame, high ponytail, and agile field harness engineered for fast peeks and window flanks.',
    perk: 'Agile Tactical Silhouette',
  },
];

export const LobbyOverlay: React.FC<LobbyOverlayProps> = ({
  loadout,
  onChangeLoadout,
  settings,
  onUpdateSettings,
  career,
  onDeploy,
}) => {
  const [tab, setTab] = useState<LobbyTab>('play');
  const [editingSlot, setEditingSlot] = useState<number>(0);

  const assignWeaponToSlot = (weaponId: WeaponId) => {
    const next: [WeaponId, WeaponId, WeaponId, WeaponId] = [...loadout];
    next[editingSlot] = weaponId;
    onChangeLoadout(next);
  };

  const selectedWeapon = WEAPON_CATALOG[loadout[editingSlot]];
  const activeOperator =
    OPERATORS.find((op) => op.gender === settings.gender) ?? OPERATORS[0];

  const navTabs: Array<{ id: LobbyTab; label: string; icon: typeof Play }> = [
    { id: 'play', label: 'Play', icon: Play },
    { id: 'character', label: 'Operator', icon: User },
    { id: 'armory', label: 'Armory', icon: Crosshair },
    { id: 'settings', label: 'Settings', icon: Sliders },
    { id: 'career', label: 'Career', icon: Trophy },
  ];

  return (
    <div className="lobby-shell fixed inset-0 z-10 flex flex-col justify-between pointer-events-none">
      {/* Three-Zone Top Bar: Brand — Nav Links — Primary Action */}
      <header className="lobby-header pointer-events-auto flex items-center justify-between gap-4 sm:gap-8 px-3 sm:px-6 py-3 sm:py-3.5 bg-[#0B0E14]/90 border-b border-white/10">
        <span className="font-display text-xl sm:text-2xl font-bold tracking-wider text-amber-400 whitespace-nowrap shrink-0">
          ZOZO<span className="brand-caption">BATTLE ROYALE</span>
        </span>
        <span className="lobby-device"><Smartphone size={14} /> READY TO PLAY</span>

        <nav
          className="lobby-nav flex items-center gap-3.5 sm:gap-7 text-xs sm:text-sm font-medium"
          aria-label="Lobby Navigation"
        >
          {navTabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              aria-current={tab === item.id ? 'page' : undefined}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                tab === item.id
                  ? 'border-amber-400 text-white font-semibold'
                  : 'border-transparent text-slate-400 hover:text-slate-100'
              }`}
            >
              <item.icon className="lobby-nav-icon" aria-hidden="true" />
              {item.label}
            </button>
          ))}
        </nav>

        <button
          type="button"
          onClick={() => onDeploy(settings.dropZone)}
          className="lobby-header-deploy min-h-[44px] px-4 sm:px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs sm:text-sm tracking-wide transition-colors whitespace-nowrap shrink-0"
        >
          Deploy
        </button>
      </header>

      {/* Main Content Area (Center stays unobstructed on Play & Character for live 3D Operator rotation) */}
      <div className="lobby-content pointer-events-auto md:pointer-events-none flex-1 min-h-0 flex flex-col md:flex-row items-center md:items-center justify-start md:justify-between px-3 sm:px-6 py-3 sm:py-6 overflow-y-auto touch-pan-y overscroll-contain gap-4">
        {tab === 'play' && (
          <>
            <section className="mobile-mission" aria-labelledby="mission-title">
              <div className="mission-eyebrow"><span /> SOLO · VS BOTS</div>
              <div className="mission-art" aria-hidden="true"><Crosshair /></div>
              <h1 id="mission-title">ONE ISLAND.<br /><span>BE THE LAST.</span></h1>
              <p>Your next drop starts here.</p>
              <div className="mission-tags">
                <span><User size={13} />21 survivors</span>
                <span><Shield size={13} />Battle royale</span>
              </div>
              <div className="mission-tip"><Smartphone size={17} /><span>Move with the joystick. Swipe to aim.<br /><strong>Hold FIRE to shoot.</strong></span></div>
            </section>
            {/* Left Tactical Column: Drop Zone & Active 4-Slot Loadout */}
            <aside className="pointer-events-auto w-full max-w-[360px] md:max-w-[330px] flex flex-col gap-3.5 sm:gap-4">
              <section className="bg-[#0B0E14]/88 border border-white/12 rounded-xl p-4">
                <div className="flex items-center justify-between mb-2.5">
                  <h2 className="font-display text-sm font-semibold text-slate-100 tracking-wide">
                    Drop Zone
                  </h2>
                  <span className="text-[11px] font-mono-num text-amber-400">
                    ZOZO Island
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {DROP_ZONES.map((zone) => {
                    const active = settings.dropZone === zone.id;
                    return (
                      <button
                        key={zone.id}
                        type="button"
                        onClick={() => onUpdateSettings({ dropZone: zone.id })}
                        aria-pressed={active}
                        className={`text-left px-3.5 py-2.5 rounded-lg border transition-colors ${
                          active
                            ? 'bg-amber-500/15 border-amber-400/80 text-white'
                            : 'bg-slate-900/65 border-white/8 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display font-semibold text-sm">
                            {zone.name}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {zone.subtitle}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="bg-[#0B0E14]/88 border border-white/12 rounded-xl p-4">
                <div className="flex items-center justify-between mb-2.5">
                  <h2 className="font-display text-sm font-semibold text-slate-100 tracking-wide">
                    Favorite Arsenal
                  </h2>
                  <button
                    type="button"
                    onClick={() => setTab('armory')}
                    className="text-xs font-medium text-amber-400 hover:text-amber-300 whitespace-nowrap"
                  >
                    Armory
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {loadout.map((weaponId, idx) => {
                    const cfg = WEAPON_CATALOG[weaponId];
                    return (
                      <button
                        key={`${weaponId}-${idx}`}
                        type="button"
                        onClick={() => {
                          setEditingSlot(idx);
                          setTab('armory');
                        }}
                        className="text-left p-2.5 rounded-lg bg-slate-900/75 border border-white/10 hover:border-amber-400/60 transition-colors"
                      >
                        <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                          <span className="font-mono-num">Slot {idx + 1}</span>
                          <span>{cfg.category}</span>
                        </div>
                        <WeaponIcon
                          weaponId={weaponId}
                          className="w-16 h-6 text-slate-200 my-1"
                        />
                        <div className="font-display text-xs font-semibold text-white truncate">
                          {cfg.name}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            </aside>

            {/* Right Match Briefing, Operator Switch & Quick Setup */}
            <aside className="pointer-events-auto flex w-full max-w-[360px] md:max-w-[310px] flex-col gap-3.5 md:self-end mb-2 sm:mb-4">
              <div className="bg-[#0B0E14]/88 border border-white/12 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[11px] text-slate-400">Operator</div>
                    <div className="font-display text-sm font-bold text-white">
                      {activeOperator.codename} · {activeOperator.role}
                    </div>
                  </div>
                  <div className="flex items-center bg-slate-900 border border-white/10 rounded-lg p-0.5 text-[11px]">
                    {(['male', 'female'] as const).map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => onUpdateSettings({ gender: g })}
                        className={`px-2.5 py-1 rounded-md font-medium capitalize transition-colors ${
                          settings.gender === g
                            ? 'bg-amber-500 text-slate-950 font-semibold'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>

                <p className="text-xs text-slate-400 leading-relaxed border-t border-white/10 pt-2.5">
                  All 21 survivors parachute from the transport plane unarmed. Land near houses, pick up guns & bullets, deploy Gloo Walls, eat mushrooms for EP, and survive the Safe Zone.
                </p>

                <div className="flex items-center justify-between text-xs text-slate-300 border-t border-white/10 pt-2.5">
                  <span>Controls</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        showTouchControls: !settings.showTouchControls,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-100 whitespace-nowrap"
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

                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span>Sound Effects</span>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ muted: !settings.muted })}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-100 whitespace-nowrap"
                  >
                    {settings.muted ? (
                      <>
                        <VolumeX className="w-3.5 h-3.5 text-red-400" />
                        <span>Muted</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Active</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onDeploy(settings.dropZone)}
                className="hidden md:block w-full py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-base tracking-wide shadow-lg transition-colors"
              >
                Start Match · Drop Now
              </button>
            </aside>
          </>
        )}

        {tab === 'character' && (
          <>
            <aside className="pointer-events-auto w-full max-w-[380px] bg-[#0B0E14]/90 border border-white/12 rounded-xl p-5 space-y-4">
              <div>
                <div className="flex items-center gap-2 text-amber-400 text-xs font-medium mb-1">
                  <User className="w-3.5 h-3.5" />
                  <span>Operator Customization</span>
                </div>
                <h2 className="font-display text-xl font-bold text-white">
                  Select Combat Character
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Switch between Male and Female operators and drag the 3D character to inspect gear from every angle.
                </p>
              </div>

              <div className="space-y-2.5">
                {OPERATORS.map((op) => {
                  const selected = settings.gender === op.gender;
                  return (
                    <button
                      key={op.gender}
                      type="button"
                      onClick={() => onUpdateSettings({ gender: op.gender })}
                      className={`w-full text-left p-3.5 rounded-xl border transition-colors ${
                        selected
                          ? 'bg-amber-500/15 border-amber-400 text-white'
                          : 'bg-slate-900/70 border-white/10 text-slate-300 hover:border-white/30'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-display text-base font-bold text-white">
                          {op.codename}
                        </span>
                        <span className="text-[11px] font-mono-num uppercase text-amber-300">
                          {op.gender}
                        </span>
                      </div>
                      <div className="text-xs font-medium text-cyan-300 mb-1.5">
                        {op.role}
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        {op.bio}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="border-t border-white/10 pt-3 flex items-center justify-between text-xs text-slate-300">
                <span>Drag 3D preview to rotate 360°</span>
                <button
                  type="button"
                  onClick={() => onDeploy(settings.dropZone)}
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs"
                >
                  Deploy as {activeOperator.codename}
                </button>
              </div>
            </aside>

            <div className="hidden md:flex pointer-events-none self-end mb-4 px-4 py-2 rounded-lg bg-[#0B0E14]/82 border border-white/10 text-xs text-slate-300">
              Drag the 3D operator to rotate · Currently equipped: {activeOperator.codename}
            </div>
          </>
        )}

        {tab === 'armory' && (
          <div className="pointer-events-auto w-full max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Slot Selector + Gun Grid */}
            <div className="lg:col-span-7 bg-[#0B0E14]/90 border border-white/12 rounded-xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-white">
                    Armory Arsenal
                  </h2>
                  <p className="text-xs text-slate-400">
                    All 6 firearms unlocked. Select a slot below, then click any gun to equip.
                  </p>
                </div>
                <div className="flex items-center gap-1.5 bg-slate-900 p-1 rounded-lg border border-white/10">
                  {[0, 1, 2, 3].map((slotIdx) => (
                    <button
                      key={slotIdx}
                      type="button"
                      onClick={() => setEditingSlot(slotIdx)}
                      className={`px-3 py-1.5 rounded-md text-xs font-mono-num font-medium transition-colors whitespace-nowrap ${
                        editingSlot === slotIdx
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Slot {slotIdx + 1}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {WEAPON_LIST.map((weapon) => {
                  const isEquippedInSlot = loadout[editingSlot] === weapon.id;
                  return (
                    <button
                      key={weapon.id}
                      type="button"
                      onClick={() => assignWeaponToSlot(weapon.id)}
                      className={`text-left p-3.5 rounded-xl border transition-colors ${
                        isEquippedInSlot
                          ? 'bg-amber-500/14 border-amber-400 text-white'
                          : 'bg-slate-900/70 border-white/10 text-slate-300 hover:border-white/30'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                        <span>{weapon.categoryLabel}</span>
                        <span className="font-mono-num">
                          {weapon.magSize} rd
                        </span>
                      </div>
                      <WeaponIcon
                        weaponId={weapon.id}
                        className="w-24 h-8 text-slate-100 mb-2"
                      />
                      <div className="flex items-center justify-between">
                        <span className="font-display font-bold text-sm text-white">
                          {weapon.name}
                        </span>
                        {isEquippedInSlot && (
                          <span className="text-[11px] font-medium text-amber-400">
                            Equipped
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Weapon Inspector */}
            <div className="lg:col-span-5 bg-[#0B0E14]/90 border border-white/12 rounded-xl p-5">
              <div className="text-xs text-slate-400 mb-1">
                Slot {editingSlot + 1} · {selectedWeapon.categoryLabel}
              </div>
              <h3 className="font-display text-2xl font-bold text-white mb-2">
                {selectedWeapon.name}
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed mb-5">
                {selectedWeapon.description}
              </p>

              <div className="space-y-3 mb-5">
                {[
                  { label: 'Damage', val: selectedWeapon.stats.damage },
                  { label: 'Fire Rate', val: selectedWeapon.stats.fireRate },
                  { label: 'Effective Range', val: selectedWeapon.stats.range },
                  { label: 'Mobility', val: selectedWeapon.stats.mobility },
                ].map((row) => (
                  <div key={row.label}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-slate-300">{row.label}</span>
                      <span className="font-mono-num text-amber-400">{row.val}</span>
                    </div>
                    <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-amber-400 rounded-full"
                        style={{ width: `${row.val}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2 text-center border-t border-white/10 pt-4 mb-5">
                <div>
                  <div className="text-[11px] text-slate-400">Magazine</div>
                  <div className="font-mono-num text-sm font-bold text-white">
                    {selectedWeapon.magSize}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">Headshot</div>
                  <div className="font-mono-num text-sm font-bold text-amber-400">
                    {selectedWeapon.headshotMult}x
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">Reload</div>
                  <div className="font-mono-num text-sm font-bold text-white">
                    {selectedWeapon.reloadTime}s
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onDeploy(settings.dropZone)}
                className="w-full py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm tracking-wide transition-colors"
              >
                Save & Deploy
              </button>
            </div>
          </div>
        )}

        {tab === 'settings' && (
          <div className="pointer-events-auto w-full max-w-4xl mx-auto bg-[#0B0E14]/92 border border-white/12 rounded-2xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-5 border-b border-white/10 pb-4">
              <div>
                <div className="flex items-center gap-2 text-amber-400 text-xs font-medium mb-1">
                  <Sliders className="w-3.5 h-3.5" />
                  <span>System & Gameplay</span>
                </div>
                <h2 className="font-display text-xl font-bold text-white">
                  Game Settings
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onDeploy(settings.dropZone)}
                className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs"
              >
                Save & Deploy
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Column 1: Gameplay & Controls */}
              <div className="space-y-4 bg-slate-900/60 border border-white/10 rounded-xl p-4">
                <h3 className="font-display text-sm font-semibold text-white">
                  Controls & Gameplay
                </h3>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-slate-300">Aim Sensitivity</span>
                    <span className="font-mono-num text-amber-400 font-bold">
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
                  <div>
                    <div className="text-slate-200 font-medium">Control Mode</div>
                    <div className="text-[11px] text-slate-400">
                      Choose Mouse + Keyboard or On-Screen Touch
                    </div>
                  </div>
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
                  <div>
                    <div className="text-slate-200 font-medium flex items-center gap-1.5">
                      <PackageCheck className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Auto-Pickup Loot</span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Automatically grab ammo, medkits, walls & mushrooms
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({ autoPickup: !settings.autoPickup })
                    }
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg font-medium ${
                      settings.autoPickup
                        ? 'bg-emerald-500/20 border border-emerald-400/60 text-emerald-300'
                        : 'bg-slate-800 border border-white/10 text-slate-300'
                    }`}
                  >
                    {settings.autoPickup ? 'On' : 'Off'}
                  </button>
                </div>

                <div className="flex items-center justify-between text-xs border-t border-white/10 pt-3">
                  <span className="text-slate-200 font-medium">Character Gender</span>
                  <div className="flex items-center bg-slate-800 border border-white/10 rounded-lg p-0.5">
                    {(['male', 'female'] as const).map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => onUpdateSettings({ gender: g })}
                        className={`px-3 py-1 rounded-md capitalize font-medium ${
                          settings.gender === g
                            ? 'bg-amber-500 text-slate-950 font-semibold'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Column 2: Display, Audio & Keybinds */}
              <div className="space-y-4 bg-slate-900/60 border border-white/10 rounded-xl p-4">
                <h3 className="font-display text-sm font-semibold text-white">
                  Graphics & Audio
                </h3>

                <div className="flex items-center justify-between text-xs">
                  <div>
                    <div className="text-slate-200 font-medium flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                      <span>Graphics Quality</span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      High enables dynamic shadows & crisp resolution
                    </div>
                  </div>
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

                <div className="flex items-center justify-between text-xs border-t border-white/10 pt-3">
                  <div>
                    <div className="text-slate-200 font-medium">Sound Effects</div>
                    <div className="text-[11px] text-slate-400">
                      Gunfire, shattering glass, heal & zone alerts
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ muted: !settings.muted })}
                    className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white"
                  >
                    {settings.muted ? (
                      <>
                        <VolumeX className="w-3.5 h-3.5 text-red-400" />
                        <span>Muted</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Active</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="border-t border-white/10 pt-3 text-[11px] text-slate-300 space-y-1.5">
                  <div className="font-display font-semibold text-white flex items-center gap-1.5">
                    <Crosshair className="w-3.5 h-3.5 text-amber-400" />
                    <span>Combat Controls Reference</span>
                  </div>
                  <div>PC Move: WASD · Shift Sprint · Space Jump · C Crouch</div>
                  <div>PC Combat: Left Fire · Right Scope · R Reload · G Gloo Wall · H Medkit</div>
                  <div>Interact: E Eat Mushroom / Swap Gun · M Tactical Map</div>
                  <div>Mobile: Left Joystick · Swipe Screen Aim · Hold & Drag FIRE</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'career' && (
          <div className="pointer-events-auto w-full max-w-3xl mx-auto bg-[#0B0E14]/90 border border-white/12 rounded-xl p-6">
            <h2 className="font-display text-xl font-bold text-white mb-1">
              Operator Record
            </h2>
            <p className="text-xs text-slate-400 mb-6">
              Lifetime Battle Royale metrics saved locally on this device.
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-6">
              {[
                { label: 'Victories (Booyah)', val: career.victories, accent: true },
                { label: 'Matches Played', val: career.matchesPlayed },
                { label: 'Total Eliminations', val: career.eliminations },
                { label: 'Headshots', val: career.headshots },
                { label: 'Total Damage', val: career.totalDamage.toLocaleString() },
                {
                  label: 'Best Placement',
                  val: career.bestPlacement ? `#${career.bestPlacement}` : '—',
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="bg-slate-900/75 border border-white/10 rounded-lg p-3.5"
                >
                  <div className="text-xs text-slate-400 mb-1">{stat.label}</div>
                  <div
                    className={`font-mono-num text-2xl font-bold ${
                      stat.accent ? 'text-amber-400' : 'text-white'
                    }`}
                  >
                    {stat.val}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 text-xs text-slate-300">
              <span>
                Active Operator: <strong className="text-white">{activeOperator.codename}</strong> ({settings.gender})
              </span>
              <button
                type="button"
                onClick={() => setTab('settings')}
                className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-medium"
              >
                Open Settings
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Footer Keystrip */}
      <div className="mobile-deploy pointer-events-auto">
        <div className="mobile-deploy-summary"><span>SOLO · {DROP_ZONES.find((zone) => zone.id === settings.dropZone)?.name}</span><span>{settings.showTouchControls ? 'Touch controls on' : 'Keyboard + mouse'}</span></div>
        <button type="button" onClick={() => onDeploy(settings.dropZone)}>
          <Play size={20} fill="currentColor" aria-hidden="true" /> START MATCH <ChevronRight size={21} aria-hidden="true" />
        </button>
      </div>
      <footer className="lobby-footer pointer-events-auto px-3 sm:px-6 py-2 sm:py-2.5 bg-[#0B0E14]/86 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 sm:gap-4 text-[11px] sm:text-xs text-slate-400">
        <span className="hidden sm:inline">
          WASD Move · Left Fire · Right Scope · 1–4 Guns · G Gloo Wall · H Medkit · E Mushroom/Loot · M Map
        </span>
        <span className="sm:hidden">
          {settings.showTouchControls ? 'Mobile Touch Mode Ready' : 'PC Keyboard + Mouse Ready'}
        </span>
        <span className="font-mono-num text-slate-300">
          {career.victories} Booyahs · {career.eliminations} Eliminations
        </span>
      </footer>
    </div>
  );
};
