import React from 'react';
import { X, Bookmark, CheckCircle2, History } from 'lucide-react';
import { PATCH_NOTES } from '../data/patchNotes';
import { MefeSymbol } from './MefeSymbol';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const PatchNotesModal: React.FC<Props> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="MEFE Patch Notes"
      className="fixed inset-0 z-50 flex items-center justify-center safe-modal bg-black/65 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-2xl max-h-[88dvh] bg-[#FAF7F2] text-[#3C2F2F] rounded-3xl overflow-hidden shadow-2xl flex flex-col border border-[#C5A059]/40">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E6DDD0] bg-[#3C2F2F] text-white shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FAF7F2] border border-[#C5A059] overflow-hidden shrink-0">
              <MefeSymbol className="w-full h-full" variant="logo" />
            </div>
            <div>
              <h2 className="font-serif font-bold text-lg text-white leading-tight flex items-center gap-2">
                <span>MEFE Patch Notes</span>
                <span className="text-[10px] font-sans uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#C5A059] text-[#3C2F2F] font-extrabold">
                  {PATCH_NOTES[0]?.version}
                </span>
              </h2>
              <p className="text-[11px] text-[#E6DDD0]">
                Release history, platform upgrades, and security milestones
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white/75 hover:bg-white/10 hover:text-white transition cursor-pointer"
            aria-label="Close patch notes"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Changelog Timeline */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {PATCH_NOTES.map((entry) => (
            <section
              key={entry.version}
              className="p-5 rounded-2xl bg-white border border-[#E6DDD0] shadow-xs space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#F3EDE3]">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-full bg-[#3C2F2F] text-[#F3DFB0] text-xs font-extrabold">
                    {entry.version}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[#B84A34]/12 text-[#B84A34] text-[10px] font-bold uppercase tracking-wider">
                    {entry.tag}
                  </span>
                </div>
                <span className="text-xs font-semibold text-[#7A6A6A] flex items-center gap-1">
                  <History className="w-3.5 h-3.5 text-[#C5A059]" />
                  {entry.date}
                </span>
              </div>

              <h3 className="font-serif font-bold text-base text-[#3C2F2F] flex items-center gap-1.5">
                <Bookmark className="w-4 h-4 text-[#C5A059] shrink-0" />
                <span>{entry.title}</span>
              </h3>

              <ul className="space-y-2">
                {entry.highlights.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-xs text-[#4A3E3E] leading-relaxed">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <div className="px-6 py-3.5 border-t border-[#E6DDD0] bg-[#FAF7F2] flex items-center justify-between shrink-0">
          <span className="text-[11px] text-[#7A6A6A]">
            MEFE Wardrobe & Mindful Style Platform
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-[#3C2F2F] hover:bg-[#261E1D] text-white text-xs font-bold transition cursor-pointer min-h-[44px]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
