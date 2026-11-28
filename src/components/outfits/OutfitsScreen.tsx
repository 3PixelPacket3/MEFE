import React, { useState } from 'react';
import { Calendar, Layers, UserPlus } from 'lucide-react';
import { Outfit, ClosetItem, User, JournalEntry } from '../../types';
import { translations, Language } from '../../i18n/translations';
import { OutfitBuilder } from './OutfitBuilder';
import { OutfitCalendar } from './OutfitCalendar';
import { AvatarSetupModal } from './AvatarSetupModal';
import { ClosetDoorsIntro } from '../closet/ClosetDoorsIntro';

interface Props {
  outfits: Outfit[];
  closetItems: ClosetItem[];
  journals: JournalEntry[];
  user: User;
  onSaveOutfit: (outfit: Outfit) => void;
  onScheduleOutfit: (outfitId: string, dateStr: string) => void;
  onUpdateUser: (user: User) => void;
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
  onUpdateUser,
  onLogMoodForDate,
  onShareOutfit,
  initialMoodTarget,
  lang,
}) => {
  const [activeTab, setActiveTab] = useState<'builder' | 'calendar'>('builder');
  const [isAvatarSetupOpen, setIsAvatarSetupOpen] = useState(false);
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
      {/* 900ms 3D Walnut & Gold Opening Closet Doors (once per session, skips if reduced-motion) */}
      <ClosetDoorsIntro />

      {/* Header & View Toggle */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif font-extrabold text-2xl sm:text-3xl text-[#3C2F2F] tracking-tight">
            {activeTab === 'builder' ? 'Avatar Studio' : 'Visual Outfit Calendar'}
          </h2>
          <p className="text-xs sm:text-sm text-[#6E5E5E]">
            Style on your personalized avatar, hear AI stylist feedback, and schedule your month.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setIsAvatarSetupOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-white border border-[#C5A059]/60 hover:border-[#B84A34] text-[#3C2F2F] text-xs font-bold shadow-2xs transition cursor-pointer min-h-[44px]"
          >
            <UserPlus className="w-4 h-4 text-[#B84A34]" />
            <span>{user.avatarConfig.customAvatarUrl ? 'My Avatar' : 'Setup Avatar'}</span>
          </button>

          <div className="flex items-center p-1 bg-[#F3EDE3] border border-[#D9CFC4] rounded-2xl">
            <button
              onClick={() => setActiveTab('builder')}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer min-h-[40px] ${
                activeTab === 'builder'
                  ? 'bg-[#3C2F2F] text-[#F3DFB0] shadow-xs'
                  : 'text-[#5C4D4D] hover:text-[#3C2F2F]'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>Studio</span>
            </button>
            <button
              onClick={() => setActiveTab('calendar')}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer min-h-[40px] ${
                activeTab === 'calendar'
                  ? 'bg-[#3C2F2F] text-[#F3DFB0] shadow-xs'
                  : 'text-[#5C4D4D] hover:text-[#3C2F2F]'
              }`}
            >
              <Calendar className="w-4 h-4" />
              <span>{t.tabCalendar}</span>
            </button>
          </div>
        </div>
      </div>

      {activeTab === 'builder' ? (
        <OutfitBuilder
          closetItems={closetItems}
          user={user}
          onSaveOutfit={onSaveOutfit}
          onOpenAvatarSetup={() => setIsAvatarSetupOpen(true)}
          initialMoodTarget={editingMood || initialMoodTarget}
          initialItems={editingItems}
          lang={lang}
        />
      ) : (
        <OutfitCalendar
          outfits={outfits}
          closetItems={closetItems}
          journals={journals}
          onScheduleOutfit={onScheduleOutfit}
          onEditLookInStudio={handleEditLookInStudio}
          onLogMoodForDate={onLogMoodForDate}
          onShareOutfit={onShareOutfit}
          lang={lang}
        />
      )}

      <AvatarSetupModal
        isOpen={isAvatarSetupOpen}
        onClose={() => setIsAvatarSetupOpen(false)}
        user={user}
        onAvatarUpdated={onUpdateUser}
      />
    </div>
  );
};
