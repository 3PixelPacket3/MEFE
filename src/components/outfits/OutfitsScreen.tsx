import React, { useState } from 'react';
import { Calendar, Layers } from 'lucide-react';
import { Outfit, ClosetItem, User, JournalEntry, AvatarConfig } from '../../types';
import { STARTER_WARDROBE_ITEMS } from '../../data/studioAnchors';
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
  onDirtyChange?: (isDirty: boolean) => void;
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
  onDirtyChange,
  initialMoodTarget,
  lang,
}) => {
  const [activeTab, setActiveTab] = useState<'builder' | 'calendar'>('builder');
  const [editingItems, setEditingItems] = useState<ClosetItem[] | undefined>(undefined);
  const [editingMood, setEditingMood] = useState<string | undefined>(initialMoodTarget);
  const [scheduleDateSeed, setScheduleDateSeed] = useState<string | null>(null);
  const [doorReplayKey, setDoorReplayKey] = useState(0);

  const t = translations[lang] || translations.en;

  const handleEditLookInStudio = (outfit: Outfit) => {
    const pool = [...closetItems, ...STARTER_WARDROBE_ITEMS];
    const pieces = pool.filter((c) => outfit.itemIds.includes(c.itemId));
    setEditingItems(pieces);
    setEditingMood(outfit.moodTarget);
    setActiveTab('builder');
  };

  const handleCreateLookForDate = (dateStr: string) => {
    setScheduleDateSeed(dateStr);
    setActiveTab('builder');
  };

  return (
    <div className="space-y-6 relative pb-14">
      <ClosetDoorsIntro
        reducedMotion={user.settings.appearance.reducedMotion}
        replayKey={doorReplayKey}
        lang={lang}
      />

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif font-extrabold text-2xl sm:text-3xl text-[#3C2F2F] tracking-tight">
            {activeTab === 'builder' ? t.avatarStudioTitle : t.visualCalendarTitle}
          </h2>
          <p className="text-xs sm:text-sm text-[#6B5E58]">
            {activeTab === 'builder' ? t.avatarStudioSubtitle : t.visualCalendarSubtitle}
          </p>
        </div>

        <div className="flex items-center p-1 bg-[#F3EDE3] rounded-2xl border border-[#D8CFC4]">
          <button
            type="button"
            onClick={() => setActiveTab('builder')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer min-h-[40px] ${
              activeTab === 'builder'
                ? 'bg-[#B84A34] text-white shadow-sm'
                : 'text-[#5C4D4D] hover:text-[#3C2F2F]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{t.tabBuilder}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('calendar')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer min-h-[40px] ${
              activeTab === 'calendar'
                ? 'bg-[#B84A34] text-white shadow-sm'
                : 'text-[#5C4D4D] hover:text-[#3C2F2F]'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>{t.tabCalendar}</span>
          </button>
        </div>
      </div>

      {activeTab === 'builder' ? (
        <OutfitBuilder
          closetItems={closetItems}
          avatarConfig={user.avatarConfig}
          userId={user.uid}
          onUpdateAvatarConfig={onUpdateAvatarConfig}
          onSaveOutfit={onSaveOutfit}
          onReplayClosetDoors={() => setDoorReplayKey((k) => k + 1)}
          onDirtyChange={onDirtyChange}
          initialSelectedItems={editingItems}
          initialMoodTarget={editingMood}
          initialScheduleDate={scheduleDateSeed}
          lang={lang}
        />
      ) : (
        <OutfitCalendar
          outfits={outfits}
          closetItems={closetItems}
          journals={journals}
          showDailyStreak={user.settings.privacy.showDailyStreak}
          onScheduleOutfit={onScheduleOutfit}
          onCreateLookForDate={handleCreateLookForDate}
          onEditLookInStudio={handleEditLookInStudio}
          onLogMoodForDate={onLogMoodForDate}
          onShareOutfit={onShareOutfit}
          lang={lang}
        />
      )}
    </div>
  );
};
