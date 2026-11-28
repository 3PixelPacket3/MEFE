import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { MefeSymbol } from '../MefeSymbol';

interface Props {
  onComplete?: () => void;
  forcePlay?: boolean;
}

const SESSION_KEY = 'mefe_closet_doors_shown_v2';

export const ClosetDoorsIntro: React.FC<Props> = ({ onComplete, forcePlay = false }) => {
  const [visible, setVisible] = useState(false);
  const [opening, setOpening] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      if (onComplete) onComplete();
      return;
    }

    const alreadyShown = sessionStorage.getItem(SESSION_KEY) === 'true';
    if (!forcePlay && alreadyShown) {
      if (onComplete) onComplete();
      return;
    }

    sessionStorage.setItem(SESSION_KEY, 'true');
    setVisible(true);

    const openTimer = setTimeout(() => setOpening(true), 120);
    const doneTimer = setTimeout(() => {
      setVisible(false);
      if (onComplete) onComplete();
    }, 1050);

    return () => {
      clearTimeout(openTimer);
      clearTimeout(doneTimer);
    };
  }, [forcePlay, onComplete]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="fixed inset-0 z-[70] closet-perspective overflow-hidden flex pointer-events-auto"
          aria-label="Opening MEFE Closet Doors"
        >
          {/* Left Walnut & Brushed Gold Door */}
          <motion.div
            initial={{ rotateY: 0 }}
            animate={{ rotateY: opening ? -104 : 0 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            className="closet-door-left w-1/2 h-full relative bg-gradient-to-br from-[#4D372B] via-[#3C2F2F] to-[#261B16] border-r-2 border-[#C5A059] shadow-2xl flex items-center justify-end overflow-hidden"
          >
            {/* Inset walnut molding */}
            <div className="absolute inset-6 sm:inset-10 border border-[#C5A059]/40 rounded-2xl pointer-events-none" />
            <div className="absolute inset-9 sm:inset-14 border border-[#C5A059]/20 rounded-xl pointer-events-none" />
            {/* Brushed gold handle */}
            <div className="mr-4 sm:mr-7 w-2.5 h-20 rounded-full bg-gradient-to-b from-[#F3DFB0] via-[#C5A059] to-[#8E6B32] shadow-lg" />
          </motion.div>

          {/* Right Walnut & Brushed Gold Door */}
          <motion.div
            initial={{ rotateY: 0 }}
            animate={{ rotateY: opening ? 104 : 0 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            className="closet-door-right w-1/2 h-full relative bg-gradient-to-bl from-[#4D372B] via-[#3C2F2F] to-[#261B16] border-l-2 border-[#C5A059] shadow-2xl flex items-center justify-start overflow-hidden"
          >
            <div className="absolute inset-6 sm:inset-10 border border-[#C5A059]/40 rounded-2xl pointer-events-none" />
            <div className="absolute inset-9 sm:inset-14 border border-[#C5A059]/20 rounded-xl pointer-events-none" />
            <div className="ml-4 sm:ml-7 w-2.5 h-20 rounded-full bg-gradient-to-b from-[#F3DFB0] via-[#C5A059] to-[#8E6B32] shadow-lg" />
          </motion.div>

          {/* Center Coat-Hanger MEFE Crest fading as doors split */}
          <motion.div
            initial={{ opacity: 1, scale: 1 }}
            animate={{ opacity: opening ? 0 : 1, scale: opening ? 1.12 : 1 }}
            transition={{ duration: 0.45 }}
            className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none"
          >
            <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-[#FAF7F2] border-2 border-[#C5A059] shadow-2xl overflow-hidden flex items-center justify-center p-1">
              <MefeSymbol className="w-full h-full rounded-full" variant="logo" />
            </div>
            <p className="mt-3 font-serif italic text-sm text-[#F3DFB0] tracking-wide">
              Pick the feeling first.
            </p>
          </motion.div>

          {/* Accessible Skip Button */}
          <button
            type="button"
            onClick={() => {
              setVisible(false);
              if (onComplete) onComplete();
            }}
            className="absolute bottom-6 right-6 z-10 px-3.5 py-2 rounded-full bg-black/50 text-[#FAF7F2] text-xs font-semibold hover:bg-black/70 transition cursor-pointer"
          >
            Skip
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
