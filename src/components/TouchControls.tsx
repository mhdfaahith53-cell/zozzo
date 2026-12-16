import React, { useRef, useState } from 'react';
import {
  Crosshair,
  Heart,
  Shield,
  RotateCw,
  ArrowUp,
  ChevronDown,
  ArrowDown,
  Plane,
} from 'lucide-react';
import { ZozoGameEngine } from '../game/engine';
import { GamePhase } from '../game/types';

interface TouchControlsProps {
  engine: ZozoGameEngine | null;
  phase: GamePhase;
  isAiming: boolean;
  isCrouching: boolean;
  medkits: number;
  shields: number;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  engine,
  phase,
  isAiming,
  isCrouching,
  medkits,
  shields,
}) => {
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [isSprintingStick, setIsSprintingStick] = useState(false);

  const stickTouchId = useRef<number | null>(null);
  const stickOrigin = useRef({ x: 0, y: 0 });
  const lookTouchId = useRef<number | null>(null);
  const lookLast = useRef({ x: 0, y: 0 });
  const fireTouchId = useRef<number | null>(null);
  const fireLast = useRef({ x: 0, y: 0 });

  const handleStickStart = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const touch = e.changedTouches[0];
    if (!touch) return;
    const rect = e.currentTarget.getBoundingClientRect();
    stickTouchId.current = touch.identifier;
    stickOrigin.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    updateStick(touch.clientX, touch.clientY);
  };

  const handleStickMove = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === stickTouchId.current) {
        updateStick(t.clientX, t.clientY);
      }
    }
  };

  const handleStickEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === stickTouchId.current) {
        stickTouchId.current = null;
        setKnobOffset({ x: 0, y: 0 });
        setIsSprintingStick(false);
        engine?.setTouchInput({ moveX: 0, moveY: 0 });
      }
    }
  };

  const updateStick = (cx: number, cy: number) => {
    const maxR = 36;
    let dx = cx - stickOrigin.current.x;
    let dy = cy - stickOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    const moveY = -dy / maxR;
    setKnobOffset({ x: dx, y: dy });
    setIsSprintingStick(moveY > 0.85);
    engine?.setTouchInput({
      moveX: dx / maxR,
      moveY,
    });
  };

  const handleLookStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.changedTouches[0];
    if (!touch || lookTouchId.current !== null) return;
    lookTouchId.current = touch.identifier;
    lookLast.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleLookMove = (e: React.TouchEvent<HTMLDivElement>) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === lookTouchId.current) {
        const dx = t.clientX - lookLast.current.x;
        const dy = t.clientY - lookLast.current.y;
        lookLast.current = { x: t.clientX, y: t.clientY };
        engine?.addLookDelta(dx * 1.5, dy * 1.5);
      }
    }
  };

  const handleLookEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === lookTouchId.current) {
        lookTouchId.current = null;
      }
    }
  };

  // Free-Fire style Fire + Drag-to-Aim on the FIRE button
  const handleFireTouchStart = (e: React.TouchEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const touch = e.changedTouches[0];
    if (!touch) return;
    fireTouchId.current = touch.identifier;
    fireLast.current = { x: touch.clientX, y: touch.clientY };
    engine?.setTouchInput({ firing: true });
  };

  const handleFireTouchMove = (e: React.TouchEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === fireTouchId.current) {
        const dx = t.clientX - fireLast.current.x;
        const dy = t.clientY - fireLast.current.y;
        fireLast.current = { x: t.clientX, y: t.clientY };
        engine?.addLookDelta(dx * 1.35, dy * 1.35);
      }
    }
  };

  const handleFireTouchEnd = (e: React.TouchEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === fireTouchId.current) {
        fireTouchId.current = null;
        engine?.setTouchInput({ firing: false });
      }
    }
  };

  return (
    <div className="touch-controls fixed pointer-events-none z-20 touch-none select-none">
      {/* Touch-drag camera look zone across open battlefield */}
      <div
        className={`absolute top-14 right-0 bottom-36 pointer-events-auto touch-none ${
          phase === 'plane' ? 'left-0' : 'left-[28%]'
        }`}
        onTouchStart={handleLookStart}
        onTouchMove={handleLookMove}
        onTouchEnd={handleLookEnd}
        onTouchCancel={handleLookEnd}
      />

      {/* Left Virtual Joystick (disabled while aboard transport plane) */}
      {phase !== 'plane' && (
        <div
          className={`absolute bottom-[68px] [@media(max-height:500px)]:bottom-[56px] sm:bottom-24 left-3 sm:left-6 w-24 h-24 [@media(max-height:500px)]:w-20 [@media(max-height:500px)]:h-20 sm:w-28 sm:h-28 rounded-full bg-[#0B0E14]/65 border-2 flex items-center justify-center pointer-events-auto touch-none ${
            isSprintingStick ? 'border-amber-400/80' : 'border-white/25'
          }`}
          onTouchStart={handleStickStart}
          onTouchMove={handleStickMove}
          onTouchEnd={handleStickEnd}
          onTouchCancel={handleStickEnd}
        >
          <div
            className="w-11 h-11 [@media(max-height:500px)]:w-9 [@media(max-height:500px)]:h-9 sm:w-12 sm:h-12 rounded-full bg-amber-500/85 border border-amber-200/70 shadow-md"
            style={{
              transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
            }}
          />
        </div>
      )}

      {/* Left Utility Buttons (Medkit + Shield) — positioned cleanly for both portrait and compact landscape */}
      {phase === 'playing' && (
        <div className="absolute bottom-[172px] left-3 sm:bottom-56 sm:left-6 [@media(max-height:500px)]:bottom-[62px] [@media(max-height:500px)]:left-[102px] flex items-center gap-2 pointer-events-auto touch-none">
          <button
            type="button"
            onClick={() => engine?.triggerHeal()}
            className="min-w-[48px] min-h-[48px] px-2 rounded-xl bg-[#0B0E14]/88 border border-emerald-400/35 flex flex-col items-center justify-center text-emerald-400 active:scale-95"
            aria-label="Use Medkit"
          >
            <Heart className="w-4 h-4" />
            <span className="text-[10px] font-mono-num font-bold text-white leading-tight mt-0.5">
              {medkits}
            </span>
          </button>
          <button
            type="button"
            onClick={() => engine?.triggerShieldDeploy()}
            className="min-w-[48px] min-h-[48px] px-2 rounded-xl bg-[#0B0E14]/88 border border-cyan-400/40 flex flex-col items-center justify-center text-cyan-300 active:scale-95"
            aria-label="Deploy Gloo Wall"
          >
            <Shield className="w-4 h-4" />
            <span className="text-[9px] font-mono-num font-bold text-cyan-200 leading-tight mt-0.5">
              WALL {shields}
            </span>
          </button>
        </div>
      )}

      {/* Right Action Cluster */}
      {phase === 'plane' ? (
        <div className="absolute bottom-[74px] [@media(max-height:500px)]:bottom-[58px] right-4 pointer-events-auto touch-none">
          <button
            type="button"
            onClick={() => engine?.ejectFromPlane()}
            className="w-[84px] h-[84px] rounded-full bg-amber-500 text-slate-950 border-2 border-amber-200 font-display font-bold text-xs flex flex-col items-center justify-center gap-1 shadow-lg active:scale-95"
            aria-label="Jump from Plane"
          >
            <Plane className="w-5 h-5" />
            <span>JUMP</span>
          </button>
        </div>
      ) : phase === 'dropping' ? (
        <div className="absolute bottom-[68px] [@media(max-height:500px)]:bottom-[56px] right-4 pointer-events-auto touch-none">
          <button
            type="button"
            onTouchStart={(e) => {
              e.stopPropagation();
              engine?.setFastDrop(true);
            }}
            onTouchEnd={(e) => {
              e.stopPropagation();
              engine?.setFastDrop(false);
            }}
            onTouchCancel={(e) => {
              e.stopPropagation();
              engine?.setFastDrop(false);
            }}
            onMouseDown={() => engine?.setFastDrop(true)}
            onMouseUp={() => engine?.setFastDrop(false)}
            onMouseLeave={() => engine?.setFastDrop(false)}
            className="w-20 h-20 rounded-full bg-amber-500 text-slate-950 border-2 border-amber-200 font-display font-bold text-xs flex flex-col items-center justify-center gap-1 shadow-lg active:scale-95"
          >
            <ArrowDown className="w-5 h-5" />
            <span>DIVE</span>
          </button>
        </div>
      ) : (
        <div className="absolute bottom-[68px] [@media(max-height:500px)]:bottom-[56px] sm:bottom-24 right-3 sm:right-6 flex items-end gap-2 sm:gap-3 pointer-events-auto touch-none">
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => engine?.triggerScopeToggle()}
              className={`min-w-[44px] min-h-[44px] w-11 h-11 sm:w-12 sm:h-12 rounded-full border flex items-center justify-center active:scale-95 ${
                isAiming
                  ? 'bg-amber-500 text-slate-950 border-amber-300'
                  : 'bg-[#0B0E14]/82 text-white border-white/25'
              }`}
              aria-label="Toggle Scope"
            >
              <Crosshair className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => engine?.triggerReload()}
              className="min-w-[44px] min-h-[44px] w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#0B0E14]/82 border border-white/25 text-white flex items-center justify-center active:scale-95"
              aria-label="Reload"
            >
              <RotateCw className="w-5 h-5" />
            </button>
          </div>

          <div className="flex flex-col items-center gap-2">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => engine?.triggerJump()}
                className="min-w-[44px] min-h-[44px] w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#0B0E14]/82 border border-white/25 text-white flex items-center justify-center active:scale-95"
                aria-label="Jump"
              >
                <ArrowUp className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => engine?.triggerCrouchToggle()}
                className={`min-w-[44px] min-h-[44px] w-11 h-11 sm:w-12 sm:h-12 rounded-full border flex items-center justify-center active:scale-95 ${
                  isCrouching
                    ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                    : 'bg-[#0B0E14]/82 text-white border-white/25'
                }`}
                aria-label="Crouch"
              >
                <ChevronDown className="w-5 h-5" />
              </button>
            </div>

            <button
              type="button"
              onTouchStart={handleFireTouchStart}
              onTouchMove={handleFireTouchMove}
              onTouchEnd={handleFireTouchEnd}
              onTouchCancel={handleFireTouchEnd}
              onMouseDown={() => engine?.setTouchInput({ firing: true })}
              onMouseUp={() => engine?.setTouchInput({ firing: false })}
              onMouseLeave={() => engine?.setTouchInput({ firing: false })}
              className="w-[74px] h-[74px] [@media(max-height:500px)]:w-[66px] [@media(max-height:500px)]:h-[66px] sm:w-20 sm:h-20 rounded-full bg-red-600/92 border-2 border-red-300/85 text-white font-display font-bold text-sm tracking-wide shadow-lg active:scale-95"
              aria-label="Fire Weapon"
            >
              FIRE
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
