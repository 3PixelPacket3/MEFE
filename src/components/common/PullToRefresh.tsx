import React, { useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { triggerHaptic } from '../../utils/platform';

interface Props {
  onRefresh: () => Promise<void> | void;
  children: React.ReactNode;
}

const PULL_THRESHOLD = 64;
const MAX_PULL = 108;

/**
 * Native-feel mobile touch Pull-to-Refresh wrapper for Social Feed & Closet grids.
 * Activates strictly when window.scrollY <= 2 and user pulls downward vertically,
 * leaving normal vertical scrolling and horizontal swipes completely unobstructed.
 */
export const PullToRefresh: React.FC<Props> = ({ onRefresh, children }) => {
  const startYRef = useRef<number | null>(null);
  const startXRef = useRef<number | null>(null);
  const hapticFiredRef = useRef(false);
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (isRefreshing || typeof window === 'undefined') return;
    if (window.scrollY > 2) {
      startYRef.current = null;
      return;
    }
    const touch = e.touches[0];
    if (!touch) return;
    startYRef.current = touch.clientY;
    startXRef.current = touch.clientX;
    hapticFiredRef.current = false;
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (startYRef.current === null || isRefreshing) return;
    const touch = e.touches[0];
    if (!touch) return;

    const dy = touch.clientY - startYRef.current;
    const dx = Math.abs(touch.clientX - (startXRef.current ?? touch.clientX));

    if (dy <= 0 || dx > dy) {
      if (pullDistance > 0) setPullDistance(0);
      return;
    }

    const damped = Math.min(MAX_PULL, dy * 0.48);
    setPullDistance(damped);

    if (damped >= PULL_THRESHOLD && !hapticFiredRef.current) {
      hapticFiredRef.current = true;
      triggerHaptic('LIGHT').catch(() => {});
    }
  };

  const handleTouchEnd = async () => {
    if (startYRef.current === null) return;
    startYRef.current = null;
    startXRef.current = null;

    if (pullDistance >= PULL_THRESHOLD && !isRefreshing) {
      setIsRefreshing(true);
      setPullDistance(48);
      try {
        await Promise.all([
          Promise.resolve(onRefresh()),
          new Promise((r) => setTimeout(r, 380)),
        ]);
      } finally {
        setIsRefreshing(false);
        setPullDistance(0);
      }
    } else {
      setPullDistance(0);
    }
  };

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
    >
      {(pullDistance > 6 || isRefreshing) && (
        <div
          className="flex items-center justify-center overflow-hidden transition-all duration-150"
          style={{ height: `${pullDistance}px` }}
          aria-live="polite"
        >
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-[#C5A059]/60 shadow-sm text-[11px] font-bold text-[#3C2F2F]">
            <RefreshCw
              className={`w-3.5 h-3.5 text-[#B84A34] ${
                isRefreshing ? 'animate-spin' : ''
              }`}
              style={
                !isRefreshing
                  ? { transform: `rotate(${Math.round(pullDistance * 3.2)}deg)` }
                  : undefined
              }
            />
            <span>
              {isRefreshing
                ? 'Syncing wardrobe…'
                : pullDistance >= PULL_THRESHOLD
                ? 'Release to refresh'
                : 'Pull down to refresh'}
            </span>
          </div>
        </div>
      )}
      {children}
    </div>
  );
};
