import React, { useState, useEffect } from 'react';
import {
  Calendar,
  Sparkles,
  Shirt,
  Check,
  X,
  TrendingUp,
  Pencil,
  Trash2,
  Info,
} from 'lucide-react';
import { JournalEntry, Outfit, ClosetItem } from '../../types';
import { translations, Language } from '../../i18n/translations';
import { analyzeJournalSentiment } from '../../services/geminiService';
import confetti from 'canvas-confetti';

interface Props {
  entries: JournalEntry[];
  outfits: Outfit[];
  closetItems: ClosetItem[];
  onSaveEntry: (entry: JournalEntry) => void;
  onDeleteEntry: (journalId: string) => void;
  initialDate?: string | null;
  initialOutfitId?: string | null;
  userId: string;
  lang: Language;
}

const AVAILABLE_EMOTIONS = [
  'confident',
  'grounded',
  'energized',
  'poised',
  'serene',
  'anxious',
  'cozy',
  'unstoppable',
  'creative',
  'composed',
];

function getTodayLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const MoodJournalScreen: React.FC<Props> = ({
  entries,
  outfits,
  onSaveEntry,
  onDeleteEntry,
  initialDate,
  initialOutfitId,
  userId,
  lang,
}) => {
  const todayStr = initialDate || getTodayLocal();
  const findScheduledOutfitForDate = (dStr: string) =>
    outfits.find((o) => o.scheduledDates?.includes(dStr)) || null;

  const existingForDate = entries.find((e) => e.date === todayStr);
  const scheduledToday = findScheduledOutfitForDate(todayStr);

  const [date, setDate] = useState(todayStr);
  const [editingJournalId, setEditingJournalId] = useState<string | null>(
    existingForDate?.journalId || null
  );
  const [moodScore, setMoodScore] = useState<number>(existingForDate?.moodScore || 8);
  const [selectedEmotions, setSelectedEmotions] = useState<string[]>(
    existingForDate?.emotionsLogged || ['confident', 'grounded']
  );
  const [selectedOutfitId, setSelectedOutfitId] = useState<string | null>(
    initialOutfitId ?? existingForDate?.outfitId ?? scheduledToday?.outfitId ?? outfits[0]?.outfitId ?? null
  );
  const [entryText, setEntryText] = useState(existingForDate?.entryText || '');
  const [isOutfitModalOpen, setIsOutfitModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const t = translations[lang] || translations.en;

  // Auto-suggest scheduled Calendar outfit whenever date changes
  useEffect(() => {
    const existing = entries.find((e) => e.date === date);
    if (existing) {
      setEditingJournalId(existing.journalId);
      setMoodScore(existing.moodScore);
      setSelectedEmotions(existing.emotionsLogged);
      setSelectedOutfitId(existing.outfitId);
      setEntryText(existing.entryText);
    } else {
      setEditingJournalId(null);
      const scheduled = findScheduledOutfitForDate(date);
      if (scheduled) {
        setSelectedOutfitId(scheduled.outfitId);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);

  const toggleEmotion = (emotion: string) => {
    setSelectedEmotions((prev) =>
      prev.includes(emotion) ? prev.filter((e) => e !== emotion) : [...prev, emotion]
    );
  };

  const handleLoadEntryForEdit = (entry: JournalEntry) => {
    setDate(entry.date);
    setEditingJournalId(entry.journalId);
    setMoodScore(entry.moodScore);
    setSelectedEmotions(entry.emotionsLogged);
    setSelectedOutfitId(entry.outfitId);
    setEntryText(entry.entryText);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const linkedOutfit = outfits.find((o) => o.outfitId === selectedOutfitId);
      const wornItemIds = linkedOutfit ? linkedOutfit.itemIds : [];
      const sentiment = await analyzeJournalSentiment(entryText, moodScore);

      const entry: JournalEntry = {
        journalId: editingJournalId || `${userId}_${date}`,
        userId,
        date,
        moodScore,
        emotionsLogged:
          selectedEmotions.length > 0 ? selectedEmotions : sentiment.suggestedEmotions,
        outfitId: selectedOutfitId,
        wornItemIds,
        entryText: entryText.trim(),
        sentimentScore: sentiment.sentimentScore,
        aiProcessed: true,
        createdAt: new Date().toISOString(),
      };

      onSaveEntry(entry);
      setEditingJournalId(entry.journalId);

      confetti({
        particleCount: 40,
        spread: 50,
        origin: { y: 0.6 },
        colors: ['#B84A34', '#C5A059', '#3C2F2F'],
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const getMoodEmoji = (score: number) => {
    if (score >= 8) return '✨ Terrific';
    if (score >= 6) return '🌿 Balanced';
    if (score >= 4) return '☁️ Reflective';
    return '🌧️ Low Energy';
  };

  const selectedOutfit = outfits.find((o) => o.outfitId === selectedOutfitId);
  const scheduledForCurrentDate = findScheduledOutfitForDate(date);

  return (
    <div className="space-y-7 max-w-4xl mx-auto pb-12">
      <div>
        <h2 className="font-serif font-extrabold text-2xl sm:text-3xl text-[#3C2F2F] tracking-tight">
          {t.journalTitle}
        </h2>
        <p className="text-xs sm:text-sm text-[#6E5E5E]">{t.journalSubtitle}</p>
      </div>

      {/* Split-pane on large screens: Check-in Form + History Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-6 items-start">
        {/* Daily Input Card */}
        <form
          onSubmit={handleSubmit}
          className="p-5 sm:p-6 rounded-3xl bg-white border border-[#E6DDD0] shadow-md space-y-5"
        >
          <div className="flex items-center justify-between pb-3 border-b border-[#E6DDD0] gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-[#3C2F2F]">
              <Calendar className="w-4 h-4 text-[#B84A34]" />
              <span>{editingJournalId ? 'Editing Check-in' : 'Check-in Date'}</span>
            </div>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-[#D9CFC4] bg-[#FAF7F2] text-xs font-semibold text-[#3C2F2F] focus:outline-none focus:border-[#B84A34]"
            />
          </div>

          {/* 1-10 Mood Slider */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold uppercase tracking-wider text-[#5C4D4D]">
                {t.moodRating}
              </label>
              <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#B84A34]/12 text-[#B84A34] font-extrabold text-sm">
                <span>{moodScore}/10</span>
                <span className="text-xs font-semibold">({getMoodEmoji(moodScore)})</span>
              </div>
            </div>

            <div className="py-2">
              <input
                type="range"
                min="1"
                max="10"
                step="1"
                value={moodScore}
                onChange={(e) => setMoodScore(parseInt(e.target.value, 10))}
                className="w-full"
              />
            </div>
            <div className="flex justify-between text-[11px] font-semibold text-[#7A6A6A] pt-1">
              <span>1 ({t.moodLow})</span>
              <span>5 ({t.moodMid})</span>
              <span>10 ({t.moodHigh})</span>
            </div>
          </div>

          {/* Auto-suggested Calendar Outfit */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold uppercase tracking-wider text-[#5C4D4D]">
                {t.whatDidYouWear}
              </label>
              {scheduledForCurrentDate &&
                scheduledForCurrentDate.outfitId === selectedOutfitId && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#C5A059]/20 text-[#8E6B32]">
                    Auto-linked from Calendar
                  </span>
                )}
            </div>
            <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E6DDD0] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {selectedOutfit?.previewImageUrl ? (
                  <img
                    src={selectedOutfit.previewImageUrl}
                    alt={selectedOutfit.name}
                    className="w-12 h-14 rounded-xl object-cover border border-[#C5A059]/40 shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-[#E6DDD0] flex items-center justify-center text-[#7A6A6A] shrink-0">
                    <Shirt className="w-5 h-5" />
                  </div>
                )}
                <div className="min-w-0">
                  <h4 className="font-bold text-sm text-[#3C2F2F] truncate">
                    {selectedOutfit ? selectedOutfit.name : t.noOutfitLinked}
                  </h4>
                  <p className="text-xs text-[#B84A34] font-medium truncate">
                    {selectedOutfit ? selectedOutfit.moodTarget : 'Tap to tag what you wore'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsOutfitModalOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-white border border-[#D9CFC4] text-xs font-bold text-[#3C2F2F] hover:border-[#B84A34] transition shrink-0 cursor-pointer min-h-[40px]"
              >
                {selectedOutfit ? t.changeOutfit : 'Select'}
              </button>
            </div>
          </div>

          {/* Emotion Chips */}
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-[#5C4D4D] block mb-2">
              {t.howAreYouFeeling}
            </label>
            <div className="flex flex-wrap gap-2">
              {AVAILABLE_EMOTIONS.map((emotion) => {
                const isSelected = selectedEmotions.includes(emotion);
                return (
                  <button
                    type="button"
                    key={emotion}
                    onClick={() => toggleEmotion(emotion)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold capitalize transition cursor-pointer min-h-[36px] ${
                      isSelected
                        ? 'bg-[#B84A34] text-white shadow-xs'
                        : 'bg-[#FAF7F2] text-[#5C4D4D] hover:bg-[#E6DDD0] border border-[#D9CFC4]/60'
                    }`}
                  >
                    #{emotion}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-[#5C4D4D] block mb-1.5">
              {t.journalNotes}
            </label>
            <textarea
              rows={3}
              value={entryText}
              onChange={(e) => setEntryText(e.target.value)}
              placeholder={t.journalNotesPlaceholder}
              className="w-full p-3.5 rounded-2xl border border-[#D9CFC4] bg-[#FAF7F2] text-[#3C2F2F] placeholder-[#8C7C7C] focus:bg-white focus:outline-none focus:border-[#B84A34]"
            />
          </div>

          <div className="pt-1 flex justify-end">
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-sm font-bold shadow-md transition disabled:opacity-50 cursor-pointer min-h-[46px]"
            >
              <Sparkles className="w-4 h-4 text-[#F3DFB0]" />
              <span>
                {isSubmitting
                  ? 'Analyzing...'
                  : editingJournalId
                  ? 'Update Check-In'
                  : t.submitJournal}
              </span>
            </button>
          </div>
        </form>

        {/* History Feed with Edit & Delete */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-serif font-bold text-xl text-[#3C2F2F]">{t.recentEntries}</h3>
            <span className="text-xs text-[#6E5E5E]">{entries.length} archived</span>
          </div>

          {entries.length === 0 ? (
            <div className="text-center py-10 px-4 rounded-3xl bg-white border border-[#E6DDD0]">
              <p className="text-xs text-[#6E5E5E] italic">{t.noJournalEntries}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {entries.map((entry) => {
                const linkedOutfit = outfits.find((o) => o.outfitId === entry.outfitId);
                return (
                  <div
                    key={entry.journalId}
                    className="p-4 rounded-3xl bg-white border border-[#E6DDD0] hover:border-[#C5A059] shadow-xs transition space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-[#3C2F2F]">
                          {new Date(entry.date + 'T00:00:00').toLocaleDateString(undefined, {
                            weekday: 'short',
                            month: 'short',
                            day: 'numeric',
                          })}
                        </span>
                        {entry.sentimentScore !== null && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#C5A059]/20 text-[#3C2F2F] flex items-center gap-1">
                            <TrendingUp className="w-3 h-3 text-[#B84A34]" />
                            {entry.sentimentScore > 0
                              ? `+${Math.round(entry.sentimentScore * 100)}%`
                              : `${Math.round(entry.sentimentScore * 100)}%`}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className="px-2.5 py-1 rounded-full bg-[#3C2F2F] text-[#F3DFB0] font-bold text-xs">
                          {entry.moodScore}/10
                        </span>
                        <button
                          type="button"
                          onClick={() => handleLoadEntryForEdit(entry)}
                          className="p-1.5 rounded-lg text-[#6E5E5E] hover:bg-[#FAF7F2] hover:text-[#3C2F2F] cursor-pointer"
                          title="Edit entry"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteEntry(entry.journalId)}
                          className="p-1.5 rounded-lg text-[#6E5E5E] hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          title="Delete entry"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {linkedOutfit && (
                      <div className="flex items-center gap-2.5 p-2 rounded-xl bg-[#FAF7F2] text-xs">
                        {linkedOutfit.previewImageUrl && (
                          <img
                            src={linkedOutfit.previewImageUrl}
                            alt={linkedOutfit.name}
                            className="w-8 h-10 rounded-lg object-cover"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="font-bold text-[#3C2F2F] truncate">{linkedOutfit.name}</p>
                          <p className="text-[10px] text-[#B84A34] truncate">
                            {linkedOutfit.moodTarget}
                          </p>
                        </div>
                      </div>
                    )}

                    {entry.entryText && (
                      <p className="text-xs text-[#4A3E3E] leading-relaxed">“{entry.entryText}”</p>
                    )}

                    <div className="flex flex-wrap gap-1.5">
                      {entry.emotionsLogged.map((tag, i) => (
                        <span
                          key={i}
                          className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#E2725B]/12 text-[#B84A34]"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Non-Medical Wellness Disclaimer */}
      <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E6DDD0] flex items-start gap-2.5 text-[11px] text-[#6E5E5E]">
        <Info className="w-4 h-4 text-[#C5A059] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>Wellness Note:</strong> MEFE’s Mood Journal and Wardrobe Insights are designed for mindful personal style reflection only and are not a substitute for professional medical or mental-health advice, diagnosis, or treatment.
        </p>
      </div>

      {/* Select Outfit Modal */}
      {isOutfitModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs safe-modal">
          <div className="w-full max-w-md bg-[#FAF7F2] rounded-3xl p-5 shadow-2xl border border-[#C5A059]/30">
            <div className="flex items-center justify-between pb-3 border-b border-[#E6DDD0] mb-4">
              <h3 className="font-serif font-bold text-base text-[#3C2F2F]">
                {t.selectOutfitTitle}
              </h3>
              <button
                onClick={() => setIsOutfitModalOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#7A6A6A] hover:bg-[#E6DDD0]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 max-h-[60dvh] overflow-y-auto">
              <button
                type="button"
                onClick={() => {
                  setSelectedOutfitId(null);
                  setIsOutfitModalOpen(false);
                }}
                className={`w-full p-3 rounded-xl border text-left flex items-center justify-between cursor-pointer ${
                  selectedOutfitId === null
                    ? 'border-[#B84A34] bg-[#B84A34]/10 font-bold'
                    : 'border-[#E6DDD0] bg-white'
                }`}
              >
                <span className="text-xs text-[#3C2F2F]">Skip Linking (Casual / Ungrouped)</span>
                {selectedOutfitId === null && <Check className="w-4 h-4 text-[#B84A34]" />}
              </button>

              {outfits.map((o) => {
                const isSelected = selectedOutfitId === o.outfitId;
                return (
                  <button
                    key={o.outfitId}
                    type="button"
                    onClick={() => {
                      setSelectedOutfitId(o.outfitId);
                      setIsOutfitModalOpen(false);
                    }}
                    className={`w-full p-3 rounded-2xl border text-left flex items-center justify-between transition cursor-pointer ${
                      isSelected
                        ? 'border-[#B84A34] bg-[#B84A34]/10 font-bold'
                        : 'border-[#E6DDD0] bg-white hover:border-[#C5A059]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      {o.previewImageUrl ? (
                        <img
                          src={o.previewImageUrl}
                          alt={o.name}
                          className="w-10 h-12 rounded-lg object-cover"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-[#F3EDE3] flex items-center justify-center">
                          <Shirt className="w-4 h-4 text-[#8C7C7C]" />
                        </div>
                      )}
                      <div>
                        <p className="text-xs font-bold text-[#3C2F2F]">{o.name}</p>
                        <p className="text-[10px] text-[#B84A34]">{o.moodTarget}</p>
                      </div>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-[#B84A34]" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
