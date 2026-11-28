import React, { useState, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  X,
  Check,
  Flame,
  Pencil,
  BookOpen,
  Share2,
  Calendar as CalIcon,
  Sparkles,
} from 'lucide-react';
import { Outfit, ClosetItem, JournalEntry } from '../../types';
import { STARTER_WARDROBE_ITEMS } from '../../data/studioAnchors';
import { translations, Language } from '../../i18n/translations';

interface Props {
  outfits: Outfit[];
  closetItems: ClosetItem[];
  journals: JournalEntry[];
  showDailyStreak?: boolean;
  onScheduleOutfit: (outfitId: string, dateStr: string) => void;
  onCreateLookForDate?: (dateStr: string) => void;
  onEditLookInStudio?: (outfit: Outfit) => void;
  onLogMoodForDate?: (dateStr: string, outfitId?: string | null) => void;
  onShareOutfit?: (outfit: Outfit) => void;
  lang: Language;
}

function formatLocalDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export const OutfitCalendar: React.FC<Props> = ({
  outfits,
  closetItems,
  journals,
  showDailyStreak = true,
  onScheduleOutfit,
  onCreateLookForDate,
  onEditLookInStudio,
  onLogMoodForDate,
  onShareOutfit,
  lang,
}) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDateStr, setSelectedDateStr] = useState<string>(formatLocalDate(new Date()));
  const [isMobileSheetOpen, setIsMobileSheetOpen] = useState(false);

  const t = translations[lang] || translations.en;
  const todayStr = formatLocalDate(new Date());

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const allPieceLookup = useMemo(
    () => [...closetItems, ...STARTER_WARDROBE_ITEMS],
    [closetItems]
  );

  // Real deterministic Daily Streak computed from scheduled outfits + journal check-ins
  const streakDays = useMemo(() => {
    const activeDates = new Set<string>();
    outfits.forEach((o) => (o.scheduledDates || []).forEach((d) => activeDates.add(d)));
    journals.forEach((j) => activeDates.add(j.date));

    let streak = 0;
    const cursor = new Date();
    for (let i = 0; i < 365; i++) {
      const key = formatLocalDate(cursor);
      if (activeDates.has(key)) {
        streak++;
        cursor.setDate(cursor.getDate() - 1);
      } else if (i === 0) {
        cursor.setDate(cursor.getDate() - 1);
      } else {
        break;
      }
    }
    return streak;
  }, [outfits, journals]);

  const getOutfitsForDate = (dStr: string) =>
    outfits.filter((o) => o.scheduledDates && o.scheduledDates.includes(dStr));

  const getJournalForDate = (dStr: string) => journals.find((j) => j.date === dStr) || null;

  const handleDayClick = (day: number) => {
    const dStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const hasOutfits = getOutfitsForDate(dStr).length > 0;
    setSelectedDateStr(dStr);

    // If empty day & no saved outfits yet, jump straight to Avatar Studio pre-selected for this date
    if (!hasOutfits && outfits.length === 0 && onCreateLookForDate) {
      onCreateLookForDate(dStr);
      return;
    }
    setIsMobileSheetOpen(true);
  };

  const selectedDayOutfits = getOutfitsForDate(selectedDateStr);
  const selectedDayJournal = getJournalForDate(selectedDateStr);

  const getMoodDotColor = (score: number) => {
    if (score >= 8) return 'bg-emerald-500';
    if (score >= 6) return 'bg-[#C5A059]';
    return 'bg-[#E2725B]';
  };

  const monthHeading = currentDate.toLocaleDateString(lang, {
    month: 'long',
    year: 'numeric',
  });

  const weekdayLabels = useMemo(() => {
    const base = new Date(2026, 0, 4); // Sunday
    return Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      return d.toLocaleDateString(lang, { weekday: 'short' });
    });
  }, [lang]);

  const renderDayDetailContent = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-[#E6DDD0] pb-3">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#B84A34]">
            {t.dailyLookInspector}
          </span>
          <h4 className="font-serif font-bold text-base text-[#3C2F2F] capitalize">
            {new Date(`${selectedDateStr}T00:00:00`).toLocaleDateString(lang, {
              weekday: 'long',
              month: 'short',
              day: 'numeric',
            })}
          </h4>
        </div>
        {selectedDayJournal && (
          <span className="px-2.5 py-1 rounded-full bg-[#3C2F2F] text-[#F3DFB0] text-xs font-bold">
            {selectedDayJournal.moodScore}/10
          </span>
        )}
      </div>

      {/* Scheduled Outfits */}
      {selectedDayOutfits.length === 0 ? (
        <div className="p-5 rounded-2xl bg-[#FAF7F2] border border-dashed border-[#D8CFC4] text-center space-y-3">
          <CalIcon className="w-7 h-7 mx-auto text-[#C5A059]" />
          <p className="text-xs text-[#6B5E58]">{t.noOutfitsScheduled}</p>
          {onCreateLookForDate && (
            <button
              type="button"
              onClick={() => {
                setIsMobileSheetOpen(false);
                onCreateLookForDate(selectedDateStr);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold cursor-pointer min-h-[40px]"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t.styleLookForDate}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {selectedDayOutfits.map((outfit) => {
            const linkedPieces = allPieceLookup.filter((ci) => outfit.itemIds.includes(ci.itemId));
            return (
              <div
                key={outfit.outfitId}
                className="p-3.5 rounded-2xl bg-white border border-[#E6DDD0] space-y-3 shadow-2xs"
              >
                <div className="flex gap-3">
                  {outfit.previewImageUrl && (
                    <div className="w-20 h-40 rounded-xl bg-[#FAF7F2] border border-[#EAE2D8] flex items-center justify-center p-1 shrink-0 overflow-hidden">
                      <img
                        src={outfit.previewImageUrl}
                        alt={outfit.name}
                        className="w-full h-full object-contain"
                      />
                    </div>
                  )}
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <h5 className="font-serif font-bold text-sm text-[#3C2F2F] leading-tight">
                        {outfit.name}
                      </h5>
                      <p className="text-xs text-[#B84A34] font-semibold mt-0.5">
                        {outfit.moodTarget}
                      </p>
                      <div className="flex flex-wrap gap-1 mt-2">
                        {linkedPieces.slice(0, 4).map((piece) => (
                          <span
                            key={piece.itemId}
                            className="px-2 py-0.5 rounded-md bg-[#FAF7F2] border border-[#E6DDD0] text-[10px] font-medium text-[#5C4D4D] truncate max-w-[120px]"
                          >
                            {piece.name}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-2">
                      {onEditLookInStudio && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsMobileSheetOpen(false);
                            onEditLookInStudio(outfit);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#D8CFC4] hover:border-[#3C2F2F] text-[11px] font-bold text-[#3C2F2F] cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" /> {t.editLook}
                        </button>
                      )}
                      {onLogMoodForDate && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsMobileSheetOpen(false);
                            onLogMoodForDate(selectedDateStr, outfit.outfitId);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#B84A34] text-white text-[11px] font-bold cursor-pointer"
                        >
                          <BookOpen className="w-3 h-3" /> {t.logMood}
                        </button>
                      )}
                      {onShareOutfit && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsMobileSheetOpen(false);
                            onShareOutfit(outfit);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#3C2F2F] text-[#F3DFB0] text-[11px] font-bold cursor-pointer"
                        >
                          <Share2 className="w-3 h-3" /> {t.share}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Linked Journal Entry */}
      {selectedDayJournal && (
        <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#C5A059]/40 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#3C2F2F]">
            <span>{t.linkedMoodJournal}</span>
            <span className="text-[#B84A34]">{selectedDayJournal.moodScore}/10</span>
          </div>
          <p className="text-xs italic text-[#5C4D4D] leading-relaxed">
            “{selectedDayJournal.entryText}”
          </p>
        </div>
      )}

      {/* Assign / Change Outfit for this date */}
      <div className="pt-3 border-t border-[#E6DDD0] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h5 className="text-[11px] font-bold uppercase tracking-wider text-[#5C4D4D]">
            {t.changeDateOrAssign}
          </h5>
          {onCreateLookForDate && (
            <button
              type="button"
              onClick={() => {
                setIsMobileSheetOpen(false);
                onCreateLookForDate(selectedDateStr);
              }}
              className="text-[11px] font-bold text-[#B84A34] hover:underline cursor-pointer"
            >
              + {t.newLook}
            </button>
          )}
        </div>
        {outfits.length === 0 ? (
          <p className="text-xs text-[#6B5E58]">{t.noSavedOutfitsYet}</p>
        ) : (
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {outfits.map((o) => {
              const isAssigned = o.scheduledDates?.includes(selectedDateStr);
              return (
                <button
                  key={o.outfitId}
                  type="button"
                  onClick={() => onScheduleOutfit(o.outfitId, selectedDateStr)}
                  className={`w-full p-2 rounded-xl border text-left flex items-center justify-between transition cursor-pointer ${
                    isAssigned
                      ? 'bg-[#B84A34]/10 border-[#B84A34]'
                      : 'bg-white border-[#E6DDD0] hover:border-[#C5A059]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {o.previewImageUrl && (
                      <div className="w-8 h-12 rounded-lg bg-[#FAF7F2] flex items-center justify-center shrink-0 overflow-hidden">
                        <img src={o.previewImageUrl} alt="" className="w-full h-full object-contain" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#3C2F2F] truncate">{o.name}</p>
                      <p className="text-[10px] text-[#6B5E58] truncate">{o.moodTarget}</p>
                    </div>
                  </div>
                  {isAssigned ? (
                    <span className="flex items-center gap-1 text-[11px] font-bold text-[#B84A34] shrink-0">
                      <Check className="w-3.5 h-3.5" /> {t.scheduled}
                    </span>
                  ) : (
                    <span className="text-[11px] font-bold text-[#6B5E58] shrink-0">+ {t.assign}</span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Centered Alta-Style Header: Streak Counter + < Month Year > */}
      <div className="p-4 sm:p-5 bg-white rounded-3xl border border-[#D8CFC4] shadow-xs flex flex-col items-center gap-3 text-center">
        {showDailyStreak && (
          <div
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#3C2F2F] text-white shadow-xs"
            title="Consecutive days with scheduled outfits or mood check-ins"
          >
            <Flame className="w-4 h-4 text-[#E2725B] fill-[#E2725B]" />
            <span className="text-xs font-extrabold text-[#F3DFB0]">{streakDays}</span>
            <span className="text-[10px] uppercase tracking-wider text-[#E6DDD0] font-semibold">
              {t.dayStreak}
            </span>
          </div>
        )}

        <div className="flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => setCurrentDate(new Date(year, month - 1, 1))}
            className="w-10 h-10 rounded-full border border-[#D8CFC4] hover:bg-[#FAF7F2] flex items-center justify-center text-[#3C2F2F] transition cursor-pointer"
            aria-label="Previous month"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <h3 className="font-serif font-extrabold text-xl sm:text-2xl text-[#3C2F2F] capitalize min-w-[180px]">
            {monthHeading}
          </h3>
          <button
            type="button"
            onClick={() => setCurrentDate(new Date(year, month + 1, 1))}
            className="w-10 h-10 rounded-full border border-[#D8CFC4] hover:bg-[#FAF7F2] flex items-center justify-center text-[#3C2F2F] transition cursor-pointer"
            aria-label="Next month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Adaptive Split-Pane on Desktop & Full Grid on Mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_330px] gap-5 items-start fold-split-container">
        {/* 7-Column Tall Clean Alta-Style Look Grid (aspect-[1/2.1] cells) */}
        <div className="bg-white rounded-3xl border border-[#D8CFC4] p-2.5 sm:p-5 shadow-xs">
          <div className="grid grid-cols-7 text-center font-bold text-[10px] sm:text-[11px] uppercase tracking-wider text-[#6B5E58] pb-3 border-b border-[#EAE2D8]">
            {weekdayLabels.map((lbl, idx) => (
              <span key={idx}>{lbl}</span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-2 pt-3">
            {Array.from({ length: firstDayOfMonth }).map((_, i) => (
              <div key={`empty-${i}`} className="aspect-[1/2.1] rounded-2xl bg-[#FAF7F2]/40" />
            ))}

            {Array.from({ length: daysInMonth }).map((_, i) => {
              const dayNum = i + 1;
              const dStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(
                dayNum
              ).padStart(2, '0')}`;
              const dayOutfits = getOutfitsForDate(dStr);
              const primaryOutfit = dayOutfits[0];
              const dayJournal = getJournalForDate(dStr);
              const isToday = todayStr === dStr;
              const isSelected = selectedDateStr === dStr;

              return (
                <button
                  key={dayNum}
                  type="button"
                  onClick={() => handleDayClick(dayNum)}
                  className={`group relative aspect-[1/2.1] p-1 sm:p-1.5 rounded-2xl border text-left transition flex flex-col justify-between overflow-hidden cursor-pointer ${
                    isSelected
                      ? 'border-[#B84A34] ring-2 ring-[#B84A34] bg-white'
                      : isToday
                      ? 'border-[#3C2F2F] bg-[#FAF7F2]'
                      : primaryOutfit
                      ? 'border-[#EAE2D8] hover:border-[#C5A059] bg-white'
                      : 'border-[#EAE2D8] hover:border-[#C5A059] bg-[#FAF7F2]/75'
                  }`}
                >
                  {/* Day number + Mood Dot */}
                  <div className="flex items-center justify-between w-full relative z-10 shrink-0">
                    <span
                      className={`text-[10px] sm:text-[11px] font-bold w-5 h-5 rounded-full flex items-center justify-center ${
                        isToday ? 'bg-[#3C2F2F] text-[#F3DFB0]' : 'text-[#3C2F2F]'
                      }`}
                    >
                      {dayNum}
                    </span>
                    {dayJournal && (
                      <span
                        className={`w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full border border-white shadow-xs ${getMoodDotColor(
                          dayJournal.moodScore
                        )}`}
                        title={`${dayJournal.moodScore}/10`}
                      />
                    )}
                  </div>

                  {/* Floating Transparent Full-Body Dressed Avatar OR Soft + Button */}
                  {primaryOutfit && primaryOutfit.previewImageUrl ? (
                    <div className="relative flex-1 w-full flex items-center justify-center overflow-hidden">
                      <img
                        src={primaryOutfit.previewImageUrl}
                        alt={primaryOutfit.name}
                        loading="lazy"
                        className="w-full h-full object-contain group-hover:scale-105 transition duration-300"
                      />
                      {dayOutfits.length > 1 && (
                        <span className="absolute bottom-0.5 right-0.5 px-1 py-0.5 rounded bg-[#3C2F2F]/85 text-[#F3DFB0] text-[8px] font-bold">
                          +{dayOutfits.length - 1}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="flex-1 flex items-center justify-center">
                      <span className="w-6 h-6 rounded-full bg-white border border-[#EAE2D8] group-hover:bg-[#B84A34] group-hover:border-[#B84A34] text-[#9A6F26] group-hover:text-white flex items-center justify-center transition shadow-2xs">
                        <Plus className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Tablet/Desktop Split-Pane Side Inspector */}
        <aside className="hidden lg:block p-5 rounded-3xl bg-white border border-[#D8CFC4] shadow-xs sticky top-24">
          {renderDayDetailContent()}
        </aside>
      </div>

      {/* Mobile Bottom Sheet Inspector */}
      {isMobileSheetOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-[#FAF7F2] rounded-t-3xl shadow-2xl border-t border-[#C5A059]/40 overflow-hidden animate-in slide-in-from-bottom duration-200 max-h-[85dvh] flex flex-col">
            <div className="px-5 py-3 bg-[#3C2F2F] text-white flex items-center justify-between shrink-0">
              <span className="text-xs font-bold uppercase tracking-wider text-[#F3DFB0]">
                {selectedDateStr}
              </span>
              <button
                type="button"
                onClick={() => setIsMobileSheetOpen(false)}
                className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-white/80 hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto flex-1 safe-pb">{renderDayDetailContent()}</div>
          </div>
        </div>
      )}
    </div>
  );
};
