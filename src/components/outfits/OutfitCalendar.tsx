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
} from 'lucide-react';
import { Outfit, ClosetItem, JournalEntry } from '../../types';
import { translations, Language } from '../../i18n/translations';

interface Props {
  outfits: Outfit[];
  closetItems: ClosetItem[];
  journals: JournalEntry[];
  onScheduleOutfit: (outfitId: string, dateStr: string) => void;
  onEditLookInStudio?: (outfit: Outfit) => void;
  onLogMoodForDate?: (dateStr: string, outfitId?: string | null) => void;
  onShareOutfit?: (outfit: Outfit) => void;
  lang: Language;
}

function formatLocalDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const OutfitCalendar: React.FC<Props> = ({
  outfits,
  closetItems,
  journals,
  onScheduleOutfit,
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

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];

  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // Compute Daily Intention Streak (consecutive days up to today with scheduled outfit OR journal entry)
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
        // Check yesterday if today isn't logged yet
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
    setSelectedDateStr(dStr);
    setIsMobileSheetOpen(true);
  };

  const selectedDayOutfits = getOutfitsForDate(selectedDateStr);
  const selectedDayJournal = getJournalForDate(selectedDateStr);

  const getMoodDotColor = (score: number) => {
    if (score >= 8) return 'bg-emerald-500';
    if (score >= 6) return 'bg-[#C5A059]';
    return 'bg-[#E2725B]';
  };

  const renderDayDetailContent = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-[#E6DDD0] pb-3">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#B84A34]">
            Daily Look Inspector
          </span>
          <h4 className="font-serif font-bold text-base text-[#3C2F2F]">
            {new Date(selectedDateStr + 'T00:00:00').toLocaleDateString(undefined, {
              weekday: 'long',
              month: 'short',
              day: 'numeric',
            })}
          </h4>
        </div>
        {selectedDayJournal && (
          <span className="px-2.5 py-1 rounded-full bg-[#3C2F2F] text-[#F3DFB0] text-xs font-bold">
            Mood {selectedDayJournal.moodScore}/10
          </span>
        )}
      </div>

      {/* Scheduled Outfits with Full Avatar Preview & Linked Closet Pieces */}
      {selectedDayOutfits.length === 0 ? (
        <div className="p-5 rounded-2xl bg-[#FAF7F2] border border-dashed border-[#D9CFC4] text-center space-y-2">
          <CalIcon className="w-7 h-7 mx-auto text-[#C5A059]" />
          <p className="text-xs text-[#6E5E5E]">{t.noOutfitsScheduled}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {selectedDayOutfits.map((outfit) => {
            const linkedPieces = closetItems.filter((ci) => outfit.itemIds.includes(ci.itemId));
            return (
              <div
                key={outfit.outfitId}
                className="p-3.5 rounded-2xl bg-white border border-[#E6DDD0] space-y-3 shadow-2xs"
              >
                <div className="flex gap-3">
                  {(outfit.aiTryOnUrl || outfit.previewImageUrl) && (
                    <img
                      src={outfit.aiTryOnUrl || outfit.previewImageUrl || ''}
                      alt={outfit.name}
                      className="w-20 h-36 rounded-xl object-cover border border-[#C5A059]/40 shrink-0"
                    />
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
                          onClick={() => onEditLookInStudio(outfit)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#D9CFC4] hover:border-[#3C2F2F] text-[11px] font-bold text-[#3C2F2F] cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" /> Edit Look
                        </button>
                      )}
                      {onLogMoodForDate && (
                        <button
                          type="button"
                          onClick={() => onLogMoodForDate(selectedDateStr, outfit.outfitId)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#B84A34] text-white text-[11px] font-bold cursor-pointer"
                        >
                          <BookOpen className="w-3 h-3" /> Log Mood
                        </button>
                      )}
                      {onShareOutfit && (
                        <button
                          type="button"
                          onClick={() => onShareOutfit(outfit)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#3C2F2F] text-[#F3DFB0] text-[11px] font-bold cursor-pointer"
                        >
                          <Share2 className="w-3 h-3" /> Share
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

      {/* Linked Journal Reflection Snippet */}
      {selectedDayJournal && (
        <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#C5A059]/40 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#3C2F2F]">
            <span>Linked Mood Journal</span>
            <span className="text-[#B84A34]">{selectedDayJournal.moodScore}/10</span>
          </div>
          <p className="text-xs italic text-[#5C4D4D] leading-relaxed">
            “{selectedDayJournal.entryText}”
          </p>
        </div>
      )}

      {/* Assign / Toggle Saved Outfits */}
      <div className="pt-3 border-t border-[#E6DDD0] space-y-2">
        <h5 className="text-[11px] font-bold uppercase tracking-wider text-[#5C4D4D]">
          Schedule / Change Outfit for {selectedDateStr}
        </h5>
        <div className="space-y-1.5 max-h-48 overflow-y-auto">
          {outfits.map((o) => {
            const isAssigned = o.scheduledDates?.includes(selectedDateStr);
            return (
              <button
                key={o.outfitId}
                type="button"
                onClick={() => onScheduleOutfit(o.outfitId, selectedDateStr)}
                className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between transition cursor-pointer ${
                  isAssigned
                    ? 'bg-[#B84A34]/10 border-[#B84A34]'
                    : 'bg-white border-[#E6DDD0] hover:border-[#C5A059]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {o.previewImageUrl && (
                    <img
                      src={o.previewImageUrl}
                      alt=""
                      className="w-8 h-10 rounded-lg object-cover shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#3C2F2F] truncate">{o.name}</p>
                    <p className="text-[10px] text-[#7A6A6A] truncate">{o.moodTarget}</p>
                  </div>
                </div>
                {isAssigned ? (
                  <span className="flex items-center gap-1 text-[11px] font-bold text-[#B84A34] shrink-0">
                    <Check className="w-3.5 h-3.5" /> Scheduled
                  </span>
                ) : (
                  <span className="text-[11px] font-bold text-[#6E5E5E] shrink-0">+ Assign</span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Calendar Header + Daily Intention Streak Counter */}
      <div className="p-4 sm:p-5 bg-white rounded-3xl border border-[#E6DDD0] shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-serif font-extrabold text-xl sm:text-2xl text-[#3C2F2F]">
            {monthNames[month]} {year}
          </h3>
          <p className="text-xs text-[#6E5E5E]">
            Visual lookbook calendar — tap any date to inspect or schedule.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Daily Intention Streak Flame Counter */}
          <div
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-gradient-to-r from-[#3C2F2F] to-[#261E1D] text-white shadow-sm"
            title="Consecutive days with scheduled outfits or mood check-ins"
          >
            <Flame className="w-4 h-4 text-[#E2725B] fill-[#E2725B]" />
            <span className="text-xs font-extrabold text-[#F3DFB0]">🔥 {streakDays}</span>
            <span className="hidden sm:inline text-[10px] uppercase tracking-wider text-[#E6DDD0] font-semibold">
              Day Streak
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setCurrentDate(new Date(year, month - 1, 1))}
              className="w-10 h-10 rounded-xl border border-[#E6DDD0] hover:bg-[#FAF7F2] flex items-center justify-center text-[#3C2F2F] transition cursor-pointer"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => setCurrentDate(new Date(year, month + 1, 1))}
              className="w-10 h-10 rounded-xl border border-[#E6DDD0] hover:bg-[#FAF7F2] flex items-center justify-center text-[#3C2F2F] transition cursor-pointer"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Adaptive Split-Pane on Tablets/Desktop (>=1024px) & Full Grid on Mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-5 items-start fold-split-container">
        {/* 7-Column Visual Monthly Grid */}
        <div className="bg-white rounded-3xl border border-[#E6DDD0] p-3 sm:p-5 shadow-xs">
          <div className="grid grid-cols-7 text-center font-bold text-[11px] uppercase tracking-wider text-[#7A6A6A] pb-3 border-b border-[#E6DDD0]">
            <span>Sun</span>
            <span>Mon</span>
            <span>Tue</span>
            <span>Wed</span>
            <span>Thu</span>
            <span>Fri</span>
            <span>Sat</span>
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-2 pt-3">
            {Array.from({ length: firstDayOfMonth }).map((_, i) => (
              <div key={`empty-${i}`} className="min-h-[96px] sm:min-h-[124px] rounded-xl bg-[#FAF7F2]/50" />
            ))}

            {Array.from({ length: daysInMonth }).map((_, i) => {
              const dayNum = i + 1;
              const dStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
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
                  className={`group relative min-h-[96px] sm:min-h-[124px] p-1 sm:p-1.5 rounded-2xl border text-left transition flex flex-col justify-between overflow-hidden cursor-pointer ${
                    isSelected
                      ? 'border-[#B84A34] ring-2 ring-[#B84A34] bg-[#B84A34]/5'
                      : isToday
                      ? 'border-[#3C2F2F] bg-[#FAF7F2]'
                      : 'border-[#E6DDD0] hover:border-[#C5A059] bg-white'
                  }`}
                >
                  {/* Day number + Mood Dot */}
                  <div className="flex items-center justify-between w-full relative z-10">
                    <span
                      className={`text-[11px] font-bold w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center ${
                        isToday ? 'bg-[#3C2F2F] text-[#F3DFB0]' : 'bg-white/85 text-[#3C2F2F]'
                      }`}
                    >
                      {dayNum}
                    </span>
                    {dayJournal && (
                      <span
                        className={`w-2.5 h-2.5 rounded-full border border-white shadow-xs ${getMoodDotColor(
                          dayJournal.moodScore
                        )}`}
                        title={`Mood logged: ${dayJournal.moodScore}/10`}
                      />
                    )}
                  </div>

                  {/* Full-Body Vertical Avatar Thumbnail OR Subtle + Button */}
                  {primaryOutfit && (primaryOutfit.aiTryOnUrl || primaryOutfit.previewImageUrl) ? (
                    <div className="mt-1 relative flex-1 w-full rounded-xl overflow-hidden bg-[#F3EDE3] border border-[#C5A059]/30">
                      <img
                        src={primaryOutfit.aiTryOnUrl || primaryOutfit.previewImageUrl || ''}
                        alt={primaryOutfit.name}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                      />
                      {dayOutfits.length > 1 && (
                        <span className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-[#3C2F2F]/85 text-[#F3DFB0] text-[8px] font-bold">
                          +{dayOutfits.length - 1}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="flex-1 flex items-center justify-center">
                      <span className="w-6 h-6 rounded-full bg-[#FAF7F2] group-hover:bg-[#B84A34] text-[#C5A059] group-hover:text-white flex items-center justify-center transition">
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
        <aside className="hidden lg:block p-5 rounded-3xl bg-white border border-[#E6DDD0] shadow-xs sticky top-24">
          {renderDayDetailContent()}
        </aside>
      </div>

      {/* Mobile/Small Tablet Bottom Sheet */}
      {isMobileSheetOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-[#FAF7F2] rounded-t-3xl shadow-2xl border-t border-[#C5A059]/40 overflow-hidden animate-in slide-in-from-bottom duration-200 max-h-[85dvh] flex flex-col">
            <div className="px-5 py-3 bg-[#3C2F2F] text-white flex items-center justify-between shrink-0">
              <span className="text-xs font-bold uppercase tracking-wider text-[#F3DFB0]">
                {selectedDateStr}
              </span>
              <button
                onClick={() => setIsMobileSheetOpen(false)}
                className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-white/80 hover:bg-white/10"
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
