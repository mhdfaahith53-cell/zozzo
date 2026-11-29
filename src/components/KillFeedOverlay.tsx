import React from 'react';
import { Crosshair, Skull } from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { KillFeedItem } from '../game/types';

interface KillFeedOverlayProps {
  items: KillFeedItem[];
  maxItems?: number;
}

export const KillFeedOverlay: React.FC<KillFeedOverlayProps> = ({
  items,
  maxItems = 5,
}) => {
  const visibleItems = items.slice(0, maxItems);

  return (
    <MotionConfig reducedMotion="user">
      <div
        aria-live="polite"
        aria-label="Kill Feed"
        className="w-[218px] sm:w-[330px] max-w-[calc(100vw-160px)] overflow-hidden flex flex-col items-end gap-1.5 pointer-events-none"
      >
        <AnimatePresence initial={false} mode="popLayout">
          {visibleItems.map((item) => {
            const playerScored = item.killer === 'YOU';
            const playerEliminated = item.victim === 'YOU';

            const containerTone = playerScored
              ? 'bg-amber-950/92 border-amber-400/75 text-amber-50'
              : playerEliminated
                ? 'bg-red-950/92 border-red-400/75 text-red-50'
                : 'bg-[#0B0E14]/88 border-white/15 text-slate-200';

            const killerTone = playerScored
              ? 'text-amber-300 font-bold'
              : 'text-white font-semibold';

            const victimTone = playerEliminated
              ? 'text-red-300 font-bold'
              : 'text-slate-100 font-semibold';

            return (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, x: 44, y: -12 }}
                animate={{ opacity: 1, x: 0, y: 0 }}
                exit={{ opacity: 0, x: 36, y: 12 }}
                transition={{
                  duration: 0.24,
                  ease: [0.16, 1, 0.3, 1],
                  layout: { duration: 0.2, ease: [0.16, 1, 0.3, 1] },
                }}
                className={`w-full max-w-fit rounded-lg border px-2.5 sm:px-3 py-1 sm:py-1.5 shadow-lg ${containerTone}`}
              >
                <div className="flex items-center justify-end gap-1.5 text-[10px] sm:text-xs leading-tight whitespace-nowrap">
                  {item.isHeadshot ? (
                    <Crosshair
                      className={`w-3 h-3 shrink-0 ${
                        playerScored ? 'text-amber-300' : 'text-red-400'
                      }`}
                    />
                  ) : (
                    <Skull
                      className={`w-3 h-3 shrink-0 ${
                        playerScored
                          ? 'text-amber-300'
                          : playerEliminated
                            ? 'text-red-400'
                            : 'text-slate-400'
                      }`}
                    />
                  )}
                  <span className={`truncate max-w-[72px] sm:max-w-[96px] ${killerTone}`}>
                    {item.killer}
                  </span>
                  <span className="text-slate-400 text-[10px] sm:text-[11px]">
                    eliminated
                  </span>
                  <span className={`truncate max-w-[72px] sm:max-w-[96px] ${victimTone}`}>
                    {item.victim}
                  </span>
                  <span className="hidden sm:inline text-slate-500">·</span>
                  <span className="hidden sm:inline font-mono-num text-[10px] uppercase tracking-wide text-slate-300">
                    {item.weaponName}
                    {item.isHeadshot ? ' HS' : ''}
                  </span>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
};
