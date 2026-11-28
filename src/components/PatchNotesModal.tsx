import React, { useState } from 'react';
import {
  X,
  Bookmark,
  CheckCircle2,
  History,
  BookOpen,
  Code2,
} from 'lucide-react';
import { PATCH_NOTES } from '../data/patchNotes';
import { MefeSymbol } from './MefeSymbol';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

type PatchViewMode = 'english' | 'tech';

export const PatchNotesModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const [viewMode, setViewMode] = useState<PatchViewMode>('english');

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="MEFE Patch Notes"
      className="fixed inset-0 z-50 flex items-center justify-center safe-modal bg-black/65 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-3xl max-h-[90dvh] bg-[#FAF7F2] text-[#3C2F2F] rounded-3xl overflow-hidden shadow-2xl flex flex-col border border-[#C5A059]/40">
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[#E6DDD0] bg-[#3C2F2F] text-white shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#FAF7F2] border border-[#C5A059] overflow-hidden shrink-0">
              <MefeSymbol className="w-full h-full" variant="logo" />
            </div>
            <div className="min-w-0">
              <h2 className="font-serif font-bold text-base sm:text-lg text-white leading-tight flex items-center gap-2 flex-wrap">
                <span>MEFE Patch Notes</span>
                <span className="text-[10px] font-sans uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#C5A059] text-[#3C2F2F] font-extrabold">
                  {PATCH_NOTES[0]?.version}
                </span>
              </h2>
              <p className="text-[11px] text-[#E6DDD0] truncate">
                {viewMode === 'english'
                  ? 'What’s new in MEFE — written in plain, everyday English'
                  : 'Complete engineering changelog — architecture, rules, functions & mobile packaging'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white/75 hover:bg-white/10 hover:text-white transition cursor-pointer shrink-0"
            aria-label="Close patch notes"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Plain English vs. Technical Version Switcher */}
        <div className="px-5 sm:px-6 py-3 bg-[#F3EDE3] border-b border-[#E6DDD0] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
          <div className="inline-flex items-center p-1 rounded-2xl bg-white border border-[#D8CFC4] w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setViewMode('english')}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer min-h-[38px] ${
                viewMode === 'english'
                  ? 'bg-[#B84A34] text-white shadow-xs'
                  : 'text-[#5C4D4D] hover:text-[#3C2F2F]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Plain English</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('tech')}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer min-h-[38px] ${
                viewMode === 'tech'
                  ? 'bg-[#3C2F2F] text-[#F3DFB0] shadow-xs'
                  : 'text-[#5C4D4D] hover:text-[#3C2F2F]'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>Tech Version</span>
            </button>
          </div>

          <span className="text-[11px] font-semibold text-[#6B5E58]">
            {viewMode === 'english'
              ? 'Easy-to-read feature summary for everyone'
              : 'Detailed engineering & security implementation notes'}
          </span>
        </div>

        {/* Scrollable Changelog Timeline */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {PATCH_NOTES.map((entry) => {
            const activeBullets =
              viewMode === 'tech' && entry.techHighlights?.length > 0
                ? entry.techHighlights
                : entry.highlights;
            const activeHeading =
              viewMode === 'tech' && entry.techTitle ? entry.techTitle : entry.title;

            return (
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
                    {viewMode === 'tech' && (
                      <span className="px-2 py-0.5 rounded-full bg-[#F3EDE3] text-[#3C2F2F] text-[10px] font-bold uppercase tracking-wider">
                        Engineering
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-semibold text-[#7A6A6A] flex items-center gap-1">
                    <History className="w-3.5 h-3.5 text-[#C5A059]" />
                    {entry.date}
                  </span>
                </div>

                <div className="space-y-1">
                  <h3 className="font-serif font-bold text-base text-[#3C2F2F] flex items-start gap-1.5">
                    <Bookmark className="w-4 h-4 text-[#C5A059] shrink-0 mt-0.5" />
                    <span>{activeHeading}</span>
                  </h3>
                  {viewMode === 'english' && entry.summary && (
                    <p className="text-xs text-[#6B5E58] pl-5.5 leading-relaxed">
                      {entry.summary}
                    </p>
                  )}
                </div>

                <ul className="space-y-2.5 pt-1">
                  {activeBullets.map((item, idx) => {
                    const colonIdx = item.indexOf(':');
                    const hasLead = colonIdx > 0 && colonIdx < 68;
                    return (
                      <li
                        key={idx}
                        className="flex items-start gap-2 text-xs text-[#4A3E3E] leading-relaxed"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                        <span>
                          {hasLead ? (
                            <>
                              <strong className="text-[#3C2F2F]">
                                {item.slice(0, colonIdx + 1)}
                              </strong>
                              {item.slice(colonIdx + 1)}
                            </>
                          ) : (
                            item
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>

        <div className="px-6 py-3.5 border-t border-[#E6DDD0] bg-[#FAF7F2] flex items-center justify-between shrink-0">
          <span className="text-[11px] text-[#7A6A6A]">
            MEFE Wardrobe & Mindful Style Platform • {PATCH_NOTES.length} Releases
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
