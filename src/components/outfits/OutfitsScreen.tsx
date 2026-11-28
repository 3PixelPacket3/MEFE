import React, { useState } from 'react';
import { Calendar, Layers } from 'lucide-react';
import { Outfit, ClosetItem, User, JournalEntry, AvatarConfig } from '../../types';
import { translations, Language } from '../../i18n/translations';
import { OutfitBuilder } from './OutfitBuilder';
import { OutfitCalendar } from './OutfitCalendar';
import { ClosetDoorsIntro } from '../closet/ClosetDoorsIntro';

interface Props {
  outfits: Outfit[];
  closetItems: ClosetItem[];
  journals: JournalEntry[];
  user: User;
  onSaveOutfit: (outfit: Outfit) => void;
  onScheduleOutfit: (outfitId: string, dateStr: string) => void;
  onUpdateAvatarConfig: (avatarConfig: AvatarConfig) => void;
  onLogMoodForDate?: (dateStr: string, outfitId?: string | null) => void;
  onShareOutfit?: (outfit: Outfit) => void;
  initialMoodTarget?: string;
  lang: Language;
}

export const OutfitsScreen: React.FC<Props> = ({
  outfits,
  closetItems,
  journals,
  user,
  onSaveOutfit,
  onScheduleOutfit,
  onUpdateAvatarConfig,
  onLogMoodForDate,
  onShareOutfit,
  initialMoodTarget,
  lang,
}) => {
  const [activeTab, setActiveTab] = useState<'builder' | 'calendar'>('builder');
  const [editingItems, setEditingItems] = useState<ClosetItem[] | undefined>(undefined);
  const [editingMood, setEditingMood] = useState<string | undefined>(initialMoodTarget);

  const t = translations[lang] || translations.en;

  const handleEditLookInStudio = (outfit: Outfit) => {
    const pieces = closetItems.filter((c) => outfit.itemIds.includes(c.itemId));
    setEditingItems(pieces);
    setEditingMood(outfit.moodTarget);
    setActiveTab('builder');
  };

  return (
    <div className="space-y-6 relative pb-14">
      {!user.settings.appearance.reducedMotion && <ClosetDoorsIntro />}

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif font-extrabold text-2xl sm:text-3xl text-[#3C2F2F] tracking-tight">
            {activeTab === 'builder' ? 'Outfit Studio' : 'Visual Outfit Calendar'}
          </h2>
          <p className="text-xs sm:text-sm text-[#6B5E58]">
            Layer pieces from your closet onto your custom silhouette and plan your month.
          </p>
        </div>

        <div className="flex items-center p-1 bg-[#F3EDE3] border border-[#D8CFC4] rounded-2xl">
          <button
            onClick={() => setActiveTab('builder')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer min-h-[40px] ${
              activeTab === 'builder'
                ? 'bg-[#3C2F2F] text-white shadow-xs'
                : 'text-[#6B5E58] hover:text-[#3C2F2F]'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Studio</span>
          </button>
          <button
            onClick={() => setActiveTab('calendar')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer min-h-[40px] ${
              activeTab === 'calendar'
                ? 'bg-[#3C2F2F] text-white shadow-xs'
                : 'text-[#6B5E58] hover:text-[#3C2F2F]'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>{t.tabCalendar}</span>
          </button>
        </div>
      </div>

      {activeTab === 'builder' ? (
        <OutfitBuilder
          closetItems={closetItems}
          user={user}
          onSaveOutfit={onSaveOutfit}
          onUpdateAvatarConfig={onUpdateAvatarConfig}
          initialMoodTarget={editingMood || initialMoodTarget}
          initialItems={editingItems}
          lang={lang}
        />
      ) : (
        <OutfitCalendar
          outfits={outfits}
          closetItems={closetItems}
          journals={journals}
          showDailyStreak={user.settings.privacy.showDailyStreak}
          onScheduleOutfit={onScheduleOutfit}
          onEditLookInStudio={handleEditLookInStudio}
          onLogMoodForDate={onLogMoodForDate}
          onShareOutfit={onShareOutfit}
          lang={lang}
        />
      )}
    </div>
  );
};
