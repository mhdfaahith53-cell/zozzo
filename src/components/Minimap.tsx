import React, { useEffect, useRef } from 'react';
import { HudSnapshot } from '../game/types';
import { DROP_ZONES } from '../game/weapons';

interface MinimapProps {
  hud: HudSnapshot;
  onOpenMap?: () => void;
}

export const Minimap: React.FC<MinimapProps> = ({ hud, onOpenMap }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cssSize = 160;
    const dpr = 2;
    const size = cssSize * dpr;
    const half = size / 2;
    const worldSpan = 340; // maps [-170..170] onto circular radar
    const scale = size / worldSpan;

    const toPx = (wx: number, wz: number): [number, number] => [
      half + wx * scale,
      half + wz * scale,
    ];

    ctx.save();
    ctx.clearRect(0, 0, size, size);

    // Clip everything to a true circle
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.clip();

    // Ocean base
    ctx.fillStyle = '#0c2334';
    ctx.fillRect(0, 0, size, size);

    // Island landmass
    ctx.fillStyle = '#364a2e';
    ctx.beginPath();
    ctx.arc(half, half, 152 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Tactical grid lines
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let g = 40 * dpr; g < size; g += 40 * dpr) {
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, g);
      ctx.lineTo(size, g);
      ctx.stroke();
    }

    // Storm shade outside Current Safe Zone (evenodd fill)
    const [zx, zz] = toPx(hud.zoneCenterX, hud.zoneCenterZ);
    const zr = hud.zoneRadius * scale;
    ctx.fillStyle = 'rgba(6, 182, 212, 0.14)';
    ctx.beginPath();
    ctx.rect(0, 0, size, size);
    ctx.arc(zx, zz, zr, 0, Math.PI * 2, true);
    ctx.fill('evenodd');

    // POI markers
    ctx.fillStyle = 'rgba(255,255,255,0.34)';
    for (const dz of DROP_ZONES) {
      const [px, pz] = toPx(dz.x, dz.z);
      ctx.fillRect(px - 2.5, pz - 2.5, 5, 5);
    }

    // Incoming / Active Red Zone Boundaries
    if (hud.redZonePhase !== 'none') {
      const [rx, rz] = toPx(hud.redZoneX, hud.redZoneZ);
      const rr = hud.redZoneRadius * scale;

      ctx.fillStyle =
        hud.redZonePhase === 'active'
          ? 'rgba(239, 68, 68, 0.34)'
          : 'rgba(239, 68, 68, 0.2)';
      ctx.beginPath();
      ctx.arc(rx, rz, rr, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      if (hud.redZonePhase === 'warning') {
        ctx.setLineDash([7, 5]);
      }
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(rx, rz, rr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      if (hud.redZonePhase === 'warning') {
        ctx.strokeStyle = 'rgba(252, 165, 165, 0.65)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(rx, rz, rr * 0.55, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Next Safe Zone dashed target boundary
    const [tx, tz] = toPx(hud.zoneTargetX, hud.zoneTargetZ);
    ctx.save();
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = 'rgba(255,255,255,0.72)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(tx, tz, hud.zoneTargetRadius * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Current Safe Zone solid cyan boundary
    ctx.strokeStyle = '#06b6d4';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(zx, zz, zr, 0, Math.PI * 2);
    ctx.stroke();

    // Aeroplane flight path & live aircraft marker
    if (hud.planeProgress < 1.25) {
      const [psx, psz] = toPx(hud.planeStartX, hud.planeStartZ);
      const [pex, pez] = toPx(hud.planeEndX, hud.planeEndZ);
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(psx, psz);
      ctx.lineTo(pex, pez);
      ctx.stroke();
      ctx.restore();

      const [plax, plaz] = toPx(hud.planeX, hud.planeZ);
      ctx.save();
      ctx.translate(plax, plaz);
      ctx.rotate(-hud.planeYaw + Math.PI);
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(9, 3);
      ctx.lineTo(2, 2);
      ctx.lineTo(2, 7);
      ctx.lineTo(-2, 7);
      ctx.lineTo(-2, 2);
      ctx.lineTo(-9, 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Enemy gunfire & detailed loot blips (Guns, Bullets, Medkits, Armor, Crates)
    for (const b of hud.minimapBlips) {
      const [bx, bz] = toPx(b.x, b.z);
      if (b.type === 'enemy') {
        ctx.fillStyle = b.firing ? '#ef4444' : 'rgba(248,113,113,0.82)';
        ctx.beginPath();
        ctx.arc(bx, bz, b.firing ? 5.2 : 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.type === 'crate') {
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(bx - 3.5, bz - 3.5, 7, 7);
      } else if (b.type === 'gun') {
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(bx, bz, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.type === 'ammo') {
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(bx - 2.2, bz - 2.2, 4.4, 4.4);
      } else if (b.type === 'medkit') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(bx - 2.2, bz - 2.2, 4.4, 4.4);
      } else if (b.type === 'mushroom') {
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(bx, bz, 2.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.type === 'wall') {
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(bx - 2.5, bz - 2.5, 5, 5);
      } else {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(bx - 2, bz - 2, 4, 4);
      }
    }

    // Player FOV cone + directional position arrow
    const [plx, plz] = toPx(hud.playerX, hud.playerZ);
    if (hud.outsideZone) {
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(plx, plz);
      ctx.lineTo(zx, zz);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(plx, plz);
    ctx.rotate(-hud.playerYaw);

    ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 22, -Math.PI * 0.72, -Math.PI * 0.28);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#0b0e14';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(7, 8);
    ctx.lineTo(0, 4);
    ctx.lineTo(-7, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }, [hud]);

  return (
    <div className="flex flex-col items-center gap-1 sm:gap-1.5">
      {/* Circular Radar Frame (tap or click to expand full Tactical Map) */}
      <button
        type="button"
        onClick={onOpenMap}
        className="group relative w-[114px] h-[114px] sm:w-[166px] sm:h-[166px] rounded-full bg-[#0B0E14]/90 border-2 border-white/20 hover:border-amber-400/75 p-[2px] sm:p-[3px] shadow-xl transition-colors"
        aria-label="Open Full Tactical Map"
        title="Open Full Map [M]"
      >
        <canvas
          ref={canvasRef}
          width={320}
          height={320}
          className="w-full h-full rounded-full block"
        />
        <span className="absolute -top-2 left-1/2 -translate-x-1/2 bg-[#0B0E14] px-1.5 text-[9px] sm:text-[10px] font-mono-num font-bold text-slate-300 border border-white/15 rounded">
          N
        </span>
      </button>

      {/* Compact Zone, Red Zone & Map Expand Telemetry */}
      <div className="w-[126px] sm:w-[166px] bg-[#0B0E14]/88 border border-white/15 rounded-lg px-2 sm:px-2.5 py-1 sm:py-1.5 text-[10px] sm:text-[11px] font-mono-num space-y-0.5">
        <div className="flex items-center justify-between gap-1">
          <span className={hud.zoneShrinking ? 'text-cyan-400 font-semibold truncate' : 'text-slate-300 truncate'}>
            {hud.zoneShrinking ? 'Closing' : `Zone ${hud.zonePhase}`}
          </span>
          <span className="text-amber-400 font-bold shrink-0">{hud.zoneTimer}s</span>
        </div>

        {hud.redZonePhase !== 'none' && (
          <div className="flex items-center justify-between gap-1 border-t border-white/10 pt-0.5">
            <span className="text-red-400 font-semibold truncate">
              {hud.redZonePhase === 'warning' ? 'Red Incoming' : 'Red Active'}
            </span>
            <span className="text-red-300 font-bold shrink-0">{hud.redZoneTimer}s</span>
          </div>
        )}

        {onOpenMap && (
          <button
            type="button"
            onClick={onOpenMap}
            className="w-full border-t border-white/10 pt-0.5 text-center text-[10px] text-amber-300 hover:text-amber-200 font-semibold"
          >
            Full Map [M]
          </button>
        )}
      </div>
    </div>
  );
};
