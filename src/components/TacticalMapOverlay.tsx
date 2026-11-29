import React, { useEffect, useRef, useState } from 'react';
import { MapPin, Plane, X } from 'lucide-react';
import { HudSnapshot } from '../game/types';
import { DROP_ZONES } from '../game/weapons';

interface TacticalMapOverlayProps {
  hud: HudSnapshot;
  onClose: () => void;
  onJumpFromPlane?: () => void;
}

type MapFilter = 'all' | 'weapons' | 'ammo';

const SHORT_WEAPON_LABELS: Record<string, string> = {
  scar: 'SCAR',
  ak47: 'AK-47',
  mp40: 'MP40',
  m1887: 'M1887',
  awm: 'AWM',
  m249: 'M249',
};

export const TacticalMapOverlay: React.FC<TacticalMapOverlayProps> = ({
  hud,
  onClose,
  onJumpFromPlane,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [filter, setFilter] = useState<MapFilter>('all');

  const distToZoneEdge = Math.max(
    0,
    Math.round(
      Math.hypot(hud.playerX - hud.zoneCenterX, hud.playerZ - hud.zoneCenterZ) -
        hud.zoneRadius,
    ),
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 720;
    const half = size / 2;
    const worldSpan = 350;
    const scale = size / worldSpan;

    const toPx = (wx: number, wz: number): [number, number] => [
      half + wx * scale,
      half + wz * scale,
    ];

    ctx.clearRect(0, 0, size, size);

    // 1. Ocean Backdrop
    ctx.fillStyle = '#091f30';
    ctx.fillRect(0, 0, size, size);

    // 2. Island Terrain Silhouette & Elevation Rings
    ctx.fillStyle = '#2d4228';
    ctx.beginPath();
    ctx.arc(half, half, 152 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Coastal beach trim
    ctx.strokeStyle = '#c4ab7a';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(half, half, 150 * scale, 0, Math.PI * 2);
    ctx.stroke();

    // Inner highland contour
    ctx.fillStyle = '#3b5333';
    ctx.beginPath();
    ctx.arc(half, half, 92 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Peak & Ridge elevation highlights
    const [pkx, pkz] = toPx(0, 0);
    ctx.fillStyle = '#4a6040';
    ctx.beginPath();
    ctx.arc(pkx, pkz, 36 * scale, 0, Math.PI * 2);
    ctx.fill();

    const [rgx, rgz] = toPx(74, -56);
    ctx.beginPath();
    ctx.arc(rgx, rgz, 32 * scale, 0, Math.PI * 2);
    ctx.fill();

    // 3. Tactical Grid + Coordinates
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    const cols = ['A', 'B', 'C', 'D', 'E', 'F'];
    const step = size / 6;
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(226,232,240,0.45)';
    for (let i = 1; i < 6; i++) {
      const p = i * step;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
    for (let i = 0; i < 6; i++) {
      ctx.fillText(cols[i], i * step + 10, 18);
      ctx.fillText(String(i + 1), 8, i * step + 34);
    }

    // 4. Storm Overlay outside Safe Zone
    const [zx, zz] = toPx(hud.zoneCenterX, hud.zoneCenterZ);
    const zr = hud.zoneRadius * scale;
    ctx.fillStyle = 'rgba(6, 182, 212, 0.16)';
    ctx.beginPath();
    ctx.rect(0, 0, size, size);
    ctx.arc(zx, zz, zr, 0, Math.PI * 2, true);
    ctx.fill('evenodd');

    // 5. Named POIs & Compound Markers
    ctx.font = '700 15px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    for (const dz of DROP_ZONES) {
      const [px, pz] = toPx(dz.x, dz.z);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(px - 18, pz - 12, 36, 24);
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(px - 18, pz - 12, 36, 24);

      ctx.fillStyle = '#f8fafc';
      ctx.fillText(dz.name.toUpperCase(), px, pz - 18);
    }
    ctx.textAlign = 'left';

    // 6. Incoming / Active Red Zone
    if (hud.redZonePhase !== 'none') {
      const [rx, rz] = toPx(hud.redZoneX, hud.redZoneZ);
      const rr = hud.redZoneRadius * scale;
      ctx.fillStyle =
        hud.redZonePhase === 'active'
          ? 'rgba(239, 68, 68, 0.36)'
          : 'rgba(239, 68, 68, 0.2)';
      ctx.beginPath();
      ctx.arc(rx, rz, rr, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      if (hud.redZonePhase === 'warning') {
        ctx.setLineDash([10, 7]);
      }
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(rx, rz, rr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.font = '700 12px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#fecaca';
      ctx.textAlign = 'center';
      ctx.fillText(
        hud.redZonePhase === 'warning' ? 'RED ZONE INCOMING' : 'RED ZONE DANGER',
        rx,
        rz + 4,
      );
      ctx.textAlign = 'left';
    }

    // 7. Next Safe Zone (Dashed White) + Current Safe Zone (Solid Cyan)
    const [tx, tz] = toPx(hud.zoneTargetX, hud.zoneTargetZ);
    ctx.save();
    ctx.setLineDash([9, 6]);
    ctx.strokeStyle = 'rgba(255,255,255,0.82)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(tx, tz, hud.zoneTargetRadius * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = '#06b6d4';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(zx, zz, zr, 0, Math.PI * 2);
    ctx.stroke();

    // 8. Safe Zone Route Guide Line from Player
    const [plx, plz] = toPx(hud.playerX, hud.playerZ);
    if (hud.outsideZone) {
      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(plx, plz);
      ctx.lineTo(zx, zz);
      ctx.stroke();
      ctx.restore();
    }

    // 9. Aeroplane Flight Corridor + Live Plane Marker
    if (hud.planeProgress < 1.25) {
      const [psx, psz] = toPx(hud.planeStartX, hud.planeStartZ);
      const [pex, pez] = toPx(hud.planeEndX, hud.planeEndZ);
      ctx.save();
      ctx.setLineDash([12, 8]);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(psx, psz);
      ctx.lineTo(pex, pez);
      ctx.stroke();
      ctx.restore();

      const [px, pz] = toPx(hud.planeX, hud.planeZ);
      ctx.save();
      ctx.translate(px, pz);
      ctx.rotate(-hud.planeYaw + Math.PI);
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = '#0b0e14';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(4, -3);
      ctx.lineTo(15, 2);
      ctx.lineTo(15, 6);
      ctx.lineTo(4, 4);
      ctx.lineTo(3, 12);
      ctx.lineTo(8, 15);
      ctx.lineTo(0, 13);
      ctx.lineTo(-8, 15);
      ctx.lineTo(-3, 12);
      ctx.lineTo(-4, 4);
      ctx.lineTo(-15, 6);
      ctx.lineTo(-15, 2);
      ctx.lineTo(-4, -3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 10. All Ground Guns, Ammo/Bullets, Medkits, Armor, Crates & Enemies
    ctx.font = '700 10px "JetBrains Mono", monospace';
    for (const b of hud.minimapBlips) {
      const [bx, bz] = toPx(b.x, b.z);

      if (b.type === 'gun') {
        if (filter === 'ammo') continue;
        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = '#0b0e14';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(bx, bz, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        const tag = b.weaponId ? SHORT_WEAPON_LABELS[b.weaponId] || 'GUN' : 'GUN';
        ctx.fillStyle = '#fde68a';
        ctx.fillText(tag, bx + 7, bz + 3.5);
      } else if (b.type === 'ammo') {
        if (filter === 'weapons') continue;
        ctx.fillStyle = '#4ade80';
        ctx.strokeStyle = '#052e16';
        ctx.lineWidth = 1.2;
        ctx.fillRect(bx - 4, bz - 4, 8, 8);
        ctx.strokeRect(bx - 4, bz - 4, 8, 8);
      } else if (b.type === 'medkit') {
        if (filter !== 'all') continue;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(bx - 4.5, bz - 4.5, 9, 9);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(bx - 1.2, bz - 3.2, 2.4, 6.4);
        ctx.fillRect(bx - 3.2, bz - 1.2, 6.4, 2.4);
      } else if (b.type === 'armor') {
        if (filter !== 'all') continue;
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(bx, bz, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.type === 'mushroom') {
        if (filter !== 'all') continue;
        ctx.fillStyle = '#f97316';
        ctx.strokeStyle = '#0b0e14';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(bx, bz, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (b.type === 'wall') {
        if (filter !== 'all') continue;
        ctx.fillStyle = '#22d3ee';
        ctx.strokeStyle = '#0b0e14';
        ctx.lineWidth = 1.2;
        ctx.save();
        ctx.translate(bx, bz);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-3.8, -3.8, 7.6, 7.6);
        ctx.strokeRect(-3.8, -3.8, 7.6, 7.6);
        ctx.restore();
      } else if (b.type === 'crate') {
        ctx.fillStyle = '#fbbf24';
        ctx.strokeStyle = '#0b0e14';
        ctx.lineWidth = 1.5;
        ctx.save();
        ctx.translate(bx, bz);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-5.5, -5.5, 11, 11);
        ctx.strokeRect(-5.5, -5.5, 11, 11);
        ctx.restore();
      } else if (b.type === 'enemy') {
        ctx.fillStyle = b.firing ? '#ef4444' : 'rgba(248,113,113,0.9)';
        ctx.strokeStyle = '#0b0e14';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(bx, bz, b.firing ? 6.5 : 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // 11. Player Position + Look Direction
    ctx.save();
    ctx.translate(plx, plz);
    ctx.rotate(-hud.playerYaw);

    ctx.fillStyle = 'rgba(251, 191, 36, 0.24)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 32, -Math.PI * 0.72, -Math.PI * 0.28);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#0b0e14';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(8, 9);
    ctx.lineTo(0, 5);
    ctx.lineTo(-8, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [hud, filter]);

  return (
    <div className="fixed inset-0 z-40 bg-[#07090d]/92 flex items-center justify-center p-2.5 sm:p-6 pointer-events-auto">
      <div className="w-full max-w-[900px] bg-[#0B0E14] border border-white/15 rounded-2xl p-3 sm:p-5 flex flex-col gap-2.5 sm:gap-3 max-h-[92dvh] overflow-y-auto touch-pan-y overscroll-contain">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <MapPin className="w-4 h-4 text-amber-400 shrink-0" />
            <h2 className="font-display text-sm sm:text-lg font-bold text-white">
              ZOZO Island Tactical Map
            </h2>
            <span className="text-xs font-mono-num text-cyan-400">
              {hud.outsideZone
                ? `Outside Safe Zone (${distToZoneEdge}m)`
                : `Safe Zone ${hud.zonePhase}`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 bg-slate-900 border border-white/10 rounded-lg p-1 text-[11px]">
              {(
                [
                  { id: 'all', label: 'Show All' },
                  { id: 'weapons', label: 'Guns' },
                  { id: 'ammo', label: 'Bullets' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  className={`min-h-[32px] px-2.5 py-1 rounded-md font-medium whitespace-nowrap transition-colors ${
                    filter === item.id
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {hud.phase === 'plane' && onJumpFromPlane && (
              <button
                type="button"
                onClick={() => {
                  onJumpFromPlane();
                  onClose();
                }}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs flex items-center gap-1.5 whitespace-nowrap"
              >
                <Plane className="w-3.5 h-3.5" />
                <span>Jump Now</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="min-w-[40px] min-h-[38px] px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-medium flex items-center gap-1"
              aria-label="Close Map"
            >
              <X className="w-4 h-4" />
              <span className="hidden sm:inline">Close [M]</span>
            </button>
          </div>
        </div>

        {/* Full Square Tactical Map */}
        <div className="flex-1 min-h-0 flex items-center justify-center">
          <div className="relative w-full max-w-[min(64dvh,600px)] aspect-square rounded-xl overflow-hidden border border-white/15 bg-[#091f30]">
            <canvas
              ref={canvasRef}
              width={720}
              height={720}
              className="w-full h-full block"
              aria-label="Full Tactical Battle Royale Map"
            />
          </div>
        </div>

        {/* Clean Unboxed Legend */}
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[11px] text-slate-300 border-t border-white/10 pt-2.5">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
            <span>Guns</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-green-400" />
            <span>Bullets / Ammo</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-white border border-red-500" />
            <span>Medkits</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-orange-500" />
            <span>Mushrooms (EP)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rotate-45 bg-cyan-400 border border-slate-900" />
            <span>Gloo Wall</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
            <span>Armor</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rotate-45 bg-amber-400 border border-slate-900" />
            <span>Supply Crates</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-400" />
            <span>Safe Zone</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
            <span>Red Zone / Enemies</span>
          </span>
        </div>
      </div>
    </div>
  );
};
