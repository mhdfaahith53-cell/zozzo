/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { LobbyOverlay } from './components/LobbyOverlay';
import { ZozoGameEngine } from './game/engine';
import {
  loadCareerStats,
  loadLoadout,
  loadSettings,
  recordMatchStats,
  saveLoadout,
  saveSettings,
} from './game/storage';
import {
  CareerStats,
  DropZoneId,
  FloatingDamage,
  HudSnapshot,
  PlayerSettings,
  WeaponId,
} from './game/types';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ZozoGameEngine | null>(null);

  const [loadout, setLoadout] = useState<[WeaponId, WeaponId, WeaponId, WeaponId]>(
    () => loadLoadout(),
  );
  const [settings, setSettings] = useState<PlayerSettings>(() => loadSettings());
  const [career, setCareer] = useState<CareerStats>(() => loadCareerStats());
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [floatingDamages, setFloatingDamages] = useState<FloatingDamage[]>([]);
  const [webglError, setWebglError] = useState<string | null>(null);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new ZozoGameEngine(mount, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onFloatingDamage: (dmg) => {
        setFloatingDamages((prev) => [...prev.slice(-8), dmg]);
        window.setTimeout(() => {
          setFloatingDamages((prev) => prev.filter((item) => item.id !== dmg.id));
        }, 720);
      },
      onMatchEnd: (result) => {
        const updated = recordMatchStats(result);
        setCareer(updated);
      },
      onWebglError: (msg) => {
        setWebglError(msg);
      },
    });

    engine.setLoadout(loadLoadout());
    const initSettings = loadSettings();
    engine.setSensitivity(initSettings.sensitivity);
    engine.setMuted(initSettings.muted);
    engine.setGender(initSettings.gender);
    engine.setAutoPickup(initSettings.autoPickup);
    engine.setGraphicsQuality(initSettings.graphicsQuality);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleLoadoutChange = useCallback(
    (next: [WeaponId, WeaponId, WeaponId, WeaponId]) => {
      setLoadout(next);
      saveLoadout(next);
      engineRef.current?.setLoadout(next);
    },
    [],
  );

  const handleUpdateSettings = useCallback((patch: Partial<PlayerSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      if (patch.sensitivity !== undefined) {
        engineRef.current?.setSensitivity(next.sensitivity);
      }
      if (patch.muted !== undefined) {
        engineRef.current?.setMuted(next.muted);
      }
      if (patch.gender !== undefined) {
        engineRef.current?.setGender(next.gender);
      }
      if (patch.autoPickup !== undefined) {
        engineRef.current?.setAutoPickup(next.autoPickup);
      }
      if (patch.graphicsQuality !== undefined) {
        engineRef.current?.setGraphicsQuality(next.graphicsQuality);
      }
      return next;
    });
  }, []);

  const handleDeploy = useCallback((dropZone: DropZoneId) => {
    setFloatingDamages([]);
    engineRef.current?.startMatch(dropZone);
  }, []);

  const handleReturnLobby = useCallback(() => {
    setFloatingDamages([]);
    engineRef.current?.activateLobbyView();
  }, []);

  const phase = hud?.phase ?? 'lobby';

  return (
    <div className="relative w-screen h-[100dvh] overflow-hidden bg-[#0B0E14]">
      {/* Dedicated isolated WebGL canvas mount */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 w-full h-full touch-none"
        aria-label="ZOZO 3D Battlefield Viewport"
      />

      {webglError && (
        <div className="fixed inset-0 z-50 bg-[#0B0E14] flex items-center justify-center p-6 text-center">
          <div className="max-w-md bg-slate-900 border border-white/15 rounded-2xl p-6">
            <h1 className="font-display text-2xl font-bold text-amber-400 mb-2">
              ZOZO
            </h1>
            <p className="text-sm text-slate-300">{webglError}</p>
          </div>
        </div>
      )}

      {!webglError && phase === 'lobby' && (
        <LobbyOverlay
          loadout={loadout}
          onChangeLoadout={handleLoadoutChange}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          career={career}
          onDeploy={handleDeploy}
        />
      )}

      {!webglError && phase !== 'lobby' && hud && (
        <GameHud
          hud={hud}
          floatingDamages={floatingDamages}
          engine={engineRef.current}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onPlayAgain={() => handleDeploy(settings.dropZone)}
          onReturnLobby={handleReturnLobby}
        />
      )}
    </div>
  );
}
