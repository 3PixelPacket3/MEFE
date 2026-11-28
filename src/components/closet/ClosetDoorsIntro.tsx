import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { translations, Language } from '../../i18n/translations';

interface Props {
  onComplete?: () => void;
  reducedMotion?: boolean;
  /** Increment this counter to replay the closet entrance on demand */
  replayKey?: number;
  lang?: Language;
}

const SESSION_KEY = 'mefe_closet_doors_shown_v22';

export const ClosetDoorsIntro: React.FC<Props> = ({
  onComplete,
  reducedMotion = false,
  replayKey = 0,
  lang = 'en',
}) => {
  const [visible, setVisible] = useState(false);
  const [opening, setOpening] = useState(false);
  const t = translations[lang] || translations.en;

  const doorsUrl = `${import.meta.env.BASE_URL}assets/studio2d/closet_doors.jpg`;

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const prefersReduced =
      reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      if (onComplete) onComplete();
      return;
    }

    const isManualReplay = replayKey > 0;
    const alreadyShown = sessionStorage.getItem(SESSION_KEY) === 'true';
    if (!isManualReplay && alreadyShown) {
      if (onComplete) onComplete();
      return;
    }

    sessionStorage.setItem(SESSION_KEY, 'true');
    setVisible(true);
    setOpening(false);

    // Display closed doors briefly (250ms), then swing smoothly outward (900ms)
    const openTimer = window.setTimeout(() => setOpening(true), 250);
    const doneTimer = window.setTimeout(() => {
      setVisible(false);
      if (onComplete) onComplete();
    }, 1220);

    return () => {
      window.clearTimeout(openTimer);
      window.clearTimeout(doneTimer);
    };
  }, [replayKey, reducedMotion, onComplete]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="fixed inset-0 z-[70] closet-perspective overflow-hidden flex pointer-events-auto"
          style={{ perspective: '1400px' }}
          aria-label="Opening MEFE Closet Doors"
        >
          {/* Warm interior glow fading away as the doors reveal the studio stage */}
          <motion.div
            initial={{ opacity: 0.85 }}
            animate={{ opacity: opening ? 0 : 0.85 }}
            transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'radial-gradient(circle at 50% 45%, rgba(243, 223, 176, 0.55) 0%, rgba(197, 160, 89, 0.18) 45%, rgba(27, 22, 21, 0.65) 100%)',
            }}
          />

          {/* Left Door Panel (exact 0% - 50% vertical seam split) */}
          <motion.div
            initial={{ rotateY: 0 }}
            animate={{ rotateY: opening ? -105 : 0 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            className="closet-door-left w-1/2 h-full relative shadow-2xl overflow-hidden border-r border-[#C5A059]/60"
            style={{
              transformOrigin: 'left center',
              backgroundImage: `url("${doorsUrl}")`,
              backgroundSize: '200% 100%',
              backgroundPosition: '0% center',
              backgroundRepeat: 'no-repeat',
              backgroundColor: '#2E1F18',
              backfaceVisibility: 'hidden',
            }}
          >
            <div className="absolute inset-y-0 right-0 w-3 bg-gradient-to-l from-black/35 to-transparent pointer-events-none" />
          </motion.div>

          {/* Right Door Panel (exact 50% - 100% vertical seam split) */}
          <motion.div
            initial={{ rotateY: 0 }}
            animate={{ rotateY: opening ? 105 : 0 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            className="closet-door-right w-1/2 h-full relative shadow-2xl overflow-hidden border-l border-[#C5A059]/60"
            style={{
              transformOrigin: 'right center',
              backgroundImage: `url("${doorsUrl}")`,
              backgroundSize: '200% 100%',
              backgroundPosition: '100% center',
              backgroundRepeat: 'no-repeat',
              backgroundColor: '#2E1F18',
              backfaceVisibility: 'hidden',
            }}
          >
            <div className="absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-black/35 to-transparent pointer-events-none" />
          </motion.div>

          {/* Accessible Skip Button */}
          <button
            type="button"
            onClick={() => {
              setVisible(false);
              if (onComplete) onComplete();
            }}
            className="absolute bottom-6 right-6 z-20 px-4 py-2 rounded-full bg-black/60 text-[#FAF7F2] text-xs font-bold hover:bg-black/80 transition cursor-pointer backdrop-blur-xs border border-[#C5A059]/40"
          >
            {t.skip}
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
