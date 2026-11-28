import React, { useState, useEffect } from 'react';
import {
  X,
  Sparkles,
  Check,
  Trash2,
  Volume2,
  Wand2,
  UserPlus,
  ZoomIn,
  ZoomOut,
  Calendar as CalIcon,
  HelpCircle,
  Flag,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from 'lucide-react';
import { ClosetItem, ClothingCategory, Outfit, User } from '../../types';
import { translations, Language } from '../../i18n/translations';
import { generateStylistDialogue, renderAvatarTryOn } from '../../services/geminiService';
import { generateOutfitSnapshotWebP, uploadImageToStorage } from '../../utils/imageUtils';
import { storage } from '../../services/storageService';
import { triggerHaptic } from '../../utils/platform';
import confetti from 'canvas-confetti';

interface Props {
  closetItems: ClosetItem[];
  user: User;
  onSaveOutfit: (outfit: Outfit) => void;
  onOpenAvatarSetup: () => void;
  initialMoodTarget?: string;
  initialItems?: ClosetItem[];
  lang: Language;
}

const TOOLTIP_SEEN_KEY = 'mefe_studio_tooltips_seen_v2';

function getLocalDateOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const ZONE_POSITIONS: Record<
  ClothingCategory,
  { top: string; left: string; width: string; zIndex: number }
> = {
  bottoms: { top: '47%', left: '50%', width: '48%', zIndex: 15 },
  tops: { top: '23%', left: '50%', width: '50%', zIndex: 20 },
  dresses: { top: '24%', left: '50%', width: '52%', zIndex: 22 },
  outerwear: { top: '22%', left: '50%', width: '56%', zIndex: 26 },
  shoes: { top: '79%', left: '50%', width: '38%', zIndex: 28 },
  accessories: { top: '38%', left: '78%', width: '28%', zIndex: 32 },
};

export const OutfitBuilder: React.FC<Props> = ({
  closetItems,
  user,
  onSaveOutfit,
  onOpenAvatarSetup,
  initialMoodTarget,
  initialItems,
  lang,
}) => {
  const [selectedItems, setSelectedItems] = useState<ClosetItem[]>(initialItems || []);
  const [itemScales, setItemScales] = useState<Record<string, number>>({});
  const [activeCategory, setActiveCategory] = useState<ClothingCategory | 'all'>('all');
  const [outfitName, setOutfitName] = useState('');
  const [moodTarget, setMoodTarget] = useState(initialMoodTarget || 'Confident & Intentional');
  const [scheduledDates, setScheduledDates] = useState<string[]>([getLocalDateOffset(0)]);
  const [customDateInput, setCustomDateInput] = useState(getLocalDateOffset(0));
  const [isDragOver, setIsDragOver] = useState(false);

  // AI Stylist Voice + Try-On Preview
  const [stylistLine, setStylistLine] = useState(
    'Pick the feeling first, then tap pieces from your Clueless wardrobe rail to style your avatar!'
  );
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isLoadingStylist, setIsLoadingStylist] = useState(false);
  const [aiTryOnUrl, setAiTryOnUrl] = useState<string | null>(null);
  const [isRenderingTryOn, setIsRenderingTryOn] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [showTooltips, setShowTooltips] = useState(() => {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(TOOLTIP_SEEN_KEY) !== 'true';
  });

  const t = translations[lang] || translations.en;

  useEffect(() => {
    if (initialMoodTarget) setMoodTarget(initialMoodTarget);
  }, [initialMoodTarget]);

  useEffect(() => {
    if (initialItems && initialItems.length > 0) {
      setSelectedItems(initialItems);
    }
  }, [initialItems]);

  const dismissTooltips = () => {
    setShowTooltips(false);
    localStorage.setItem(TOOLTIP_SEEN_KEY, 'true');
  };

  const toggleItem = (item: ClosetItem) => {
    triggerHaptic('LIGHT');
    setAiTryOnUrl(null);
    setSelectedItems((prev) => {
      const exists = prev.some((i) => i.itemId === item.itemId);
      if (exists) return prev.filter((i) => i.itemId !== item.itemId);
      // Replace same-slot category for clean body-zone snapping (except accessories)
      const withoutSameSlot =
        item.category === 'accessories'
          ? prev
          : prev.filter((i) => i.category !== item.category);
      return [...withoutSameSlot, item];
    });
  };

  const adjustScale = (itemId: string, delta: number) => {
    setItemScales((prev) => {
      const curr = prev[itemId] || 1;
      const next = Math.max(0.7, Math.min(1.45, Number((curr + delta).toFixed(2))));
      return { ...prev, [itemId]: next };
    });
  };

  const toggleDatePill = (dateStr: string) => {
    setScheduledDates((prev) =>
      prev.includes(dateStr) ? prev.filter((d) => d !== dateStr) : [...prev, dateStr].sort()
    );
  };

  const handleAskStylist = async () => {
    setIsLoadingStylist(true);
    try {
      const line = await generateStylistDialogue(selectedItems, moodTarget, lang);
      setStylistLine(line);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(line);
        utter.lang = lang === 'fr' ? 'fr-FR' : lang === 'es' ? 'es-ES' : 'en-US';
        utter.rate = 1.02;
        utter.onstart = () => setIsSpeaking(true);
        utter.onend = () => setIsSpeaking(false);
        utter.onerror = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utter);
      }
    } finally {
      setIsLoadingStylist(false);
    }
  };

  const handleRenderTryOn = async () => {
    if (selectedItems.length === 0) return;
    setIsRenderingTryOn(true);
    try {
      const res = await renderAvatarTryOn({
        avatarUrl: user.avatarConfig.customAvatarUrl || '',
        items: selectedItems.map((i) => ({
          itemId: i.itemId,
          name: i.name,
          category: i.category,
          imageUrl: i.imageUrl,
        })),
        moodTarget,
      });

      if (res.source === 'cloud_function' && res.previewUrl) {
        setAiTryOnUrl(res.previewUrl);
      } else {
        // Generate high-res composite preview immediately so user sees dressed look
        const snap = await generateOutfitSnapshotWebP({
          avatarUrl: user.avatarConfig.customAvatarUrl,
          skinTone: user.avatarConfig.skinTone,
          hairColor: user.avatarConfig.hairColor,
          items: selectedItems,
          outfitName: outfitName.trim() || 'AI Try-On Look',
          moodTarget,
        });
        setAiTryOnUrl(snap.dataUrl);
      }
    } finally {
      setIsRenderingTryOn(false);
    }
  };

  const handleReportAiOutput = () => {
    storage.submitReport({
      reporterId: user.uid,
      targetType: 'ai_output',
      targetId: `studio_${Date.now()}`,
      reason: 'User flagged AI Stylist or Try-On output',
    });
    setSaveToast('AI output feedback submitted to MEFE safety review.');
    setTimeout(() => setSaveToast(null), 3500);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedItems.length === 0) return;
    setIsSaving(true);

    try {
      const outfitId = `outfit_${Date.now()}`;
      const finalName =
        outfitName.trim() || `MEFE Look • ${moodTarget.split(' ')[0] || 'Signature'}`;

      // Generate tall 360x720 WebP dressed-avatar snapshot for Visual Calendar cells
      let previewImageUrl = aiTryOnUrl || selectedItems[0]?.imageUrl || null;
      let previewStoragePath: string | null = null;
      try {
        const snapshot = await generateOutfitSnapshotWebP({
          avatarUrl: user.avatarConfig.customAvatarUrl,
          skinTone: user.avatarConfig.skinTone,
          hairColor: user.avatarConfig.hairColor,
          items: selectedItems,
          outfitName: finalName,
          moodTarget,
        });
        const uploaded = await uploadImageToStorage(
          snapshot.blob,
          `users/${user.uid}/outfits/${outfitId}_360x720.webp`,
          snapshot.dataUrl
        );
        previewImageUrl = uploaded.downloadUrl;
        previewStoragePath = uploaded.storagePath;
      } catch {
        // Keep fallback previewImageUrl
      }

      const canvasState: Outfit['avatarCanvasState'] = {};
      selectedItems.forEach((item, idx) => {
        canvasState[item.itemId] = {
          x: 50,
          y: parseFloat(ZONE_POSITIONS[item.category].top),
          zIndex: ZONE_POSITIONS[item.category].zIndex + idx,
          scale: itemScales[item.itemId] || 1,
        };
      });

      const newOutfit: Outfit = {
        outfitId,
        userId: user.uid,
        name: finalName,
        itemIds: selectedItems.map((i) => i.itemId),
        moodTarget: moodTarget.trim() || 'Confident & Intentional',
        scheduledDates: scheduledDates.length > 0 ? scheduledDates : [getLocalDateOffset(0)],
        avatarCanvasState: canvasState,
        previewImageUrl,
        previewStoragePath,
        aiTryOnUrl,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      onSaveOutfit(newOutfit);
      triggerHaptic('MEDIUM');
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.6 },
        colors: ['#B84A34', '#C5A059', '#3C2F2F'],
      });

      setSaveToast(`Saved "${finalName}" to your Calendar (${newOutfit.scheduledDates.join(', ')})!`);
      setTimeout(() => setSaveToast(null), 4000);
      setOutfitName('');
    } finally {
      setIsSaving(false);
    }
  };

  const todayDate = getLocalDateOffset(0);
  const tomorrowDate = getLocalDateOffset(1);
  const filteredCloset =
    activeCategory === 'all'
      ? closetItems
      : closetItems.filter((c) => c.category === activeCategory);

  const cycleCategoryItem = (dir: -1 | 1) => {
    if (filteredCloset.length === 0) return;
    const currentInCat = selectedItems.find((s) =>
      filteredCloset.some((fc) => fc.itemId === s.itemId)
    );
    const idx = currentInCat
      ? filteredCloset.findIndex((fc) => fc.itemId === currentInCat.itemId)
      : -1;
    const nextIdx = (idx + dir + filteredCloset.length) % filteredCloset.length;
    toggleItem(filteredCloset[nextIdx]);
  };

  return (
    <div className="space-y-6 fold-flex-studio">
      {saveToast && (
        <div className="p-3 rounded-2xl bg-[#3C2F2F] text-white text-xs font-semibold flex items-center gap-2 shadow-md">
          <Check className="w-4 h-4 text-[#C5A059]" />
          <span>{saveToast}</span>
        </div>
      )}

      {/* First-Visit Interactive Studio Guide */}
      {showTooltips && (
        <div className="p-4 rounded-2xl bg-gradient-to-r from-[#FAF7F2] to-[#F3EDE3] border border-[#C5A059] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-2.5 text-xs text-[#3C2F2F]">
            <HelpCircle className="w-5 h-5 text-[#B84A34] shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Welcome to MEFE Avatar Studio!</p>
              <p className="text-[#5C4D4D] mt-0.5">
                1) Personalize your Avatar or style our Atelier Mannequin • 2) Tap or drag pieces from the Clueless Rail below to snap onto body zones • 3) Hear your AI Stylist or click AI Try-On, then save directly to your Calendar.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={dismissTooltips}
            className="px-4 py-2 rounded-xl bg-[#3C2F2F] text-white text-xs font-bold shrink-0 cursor-pointer"
          >
            Got It
          </button>
        </div>
      )}

      {/* Stage + Styling Controls Split Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-[320px_minmax(0,1fr)] gap-5 items-start">
        {/* LEFT: Avatar Stage (Never a blank ambiguous canvas!) */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragOver(false);
            const itemId = e.dataTransfer.getData('text/plain');
            const found = closetItems.find((ci) => ci.itemId === itemId);
            if (found) toggleItem(found);
          }}
          className={`min-w-0 rounded-3xl border-2 p-4 relative overflow-hidden transition-all shadow-md ${
            isDragOver
              ? 'border-[#B84A34] bg-[#B84A34]/10 ring-4 ring-[#B84A34]/20'
              : 'border-[#C5A059]/50 bg-gradient-to-b from-[#FAF7F2] via-[#F4ECE0] to-[#EAE0D0]'
          }`}
        >
          {/* Stage Top Bar */}
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#3C2F2F] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#C5A059]" />
              {aiTryOnUrl ? 'AI Try-On Preview' : 'Avatar Stage'}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onOpenAvatarSetup}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#3C2F2F] text-[#F3DFB0] text-[10px] font-bold hover:bg-[#261E1D] transition cursor-pointer"
              >
                <UserPlus className="w-3 h-3" />
                <span>{user.avatarConfig.customAvatarUrl ? 'Update Avatar' : 'Personalize Avatar'}</span>
              </button>
              {selectedItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedItems([]);
                    setAiTryOnUrl(null);
                  }}
                  className="p-1.5 rounded-full bg-white/80 text-rose-600 hover:bg-rose-50 cursor-pointer"
                  title={t.clearCanvas}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Tall 9:16 Avatar & Garment Layering Viewport */}
          <div className="relative mx-auto w-full max-w-[290px] aspect-[1/1.85] rounded-2xl bg-[#FAF7F2] border border-[#C5A059]/40 overflow-hidden shadow-inner">
            {aiTryOnUrl ? (
              <div className="relative w-full h-full">
                <img
                  src={aiTryOnUrl}
                  alt="AI Try-On Rendered Outfit"
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setAiTryOnUrl(null)}
                  className="absolute top-2 right-2 px-2.5 py-1 rounded-full bg-black/65 text-white text-[10px] font-bold cursor-pointer"
                >
                  Back to 2D Layers
                </button>
              </div>
            ) : (
              <>
                {/* Personalized Avatar Photo OR Styled Couture Mannequin */}
                {user.avatarConfig.customAvatarUrl ? (
                  <img
                    src={user.avatarConfig.customAvatarUrl}
                    alt="Personalized Avatar"
                    className="w-full h-full object-cover opacity-95"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center relative select-none">
                    <svg viewBox="0 0 220 420" className="w-full h-full">
                      {/* Atelier pedestal */}
                      <ellipse cx="110" cy="398" rx="68" ry="12" fill="#E6DDD0" />
                      {/* Hair silhouette */}
                      <ellipse cx="110" cy="54" rx="26" ry="30" fill={user.avatarConfig.hairColor || '#3C2F2F'} />
                      {/* Head */}
                      <ellipse cx="110" cy="56" rx="19" ry="23" fill={user.avatarConfig.skinTone || '#E8C3AE'} />
                      {/* Neck */}
                      <rect x="103" y="76" width="14" height="16" rx="6" fill={user.avatarConfig.skinTone || '#E8C3AE'} />
                      {/* Dress form torso */}
                      <path
                        d="M72 98 C82 90 138 90 148 98 L138 205 L82 205 Z"
                        fill="#ECE4D9"
                        stroke="#C5A059"
                        strokeWidth="1.5"
                      />
                      {/* Waist gold ribbon */}
                      <line x1="86" y1="166" x2="134" y2="166" stroke="#C5A059" strokeWidth="2.5" />
                      {/* Arms */}
                      <path d="M72 102 L52 195" stroke={user.avatarConfig.skinTone || '#E8C3AE'} strokeWidth="12" strokeLinecap="round" />
                      <path d="M148 102 L168 195" stroke={user.avatarConfig.skinTone || '#E8C3AE'} strokeWidth="12" strokeLinecap="round" />
                      {/* Legs */}
                      <rect x="86" y="205" width="18" height="168" rx="9" fill={user.avatarConfig.skinTone || '#E8C3AE'} />
                      <rect x="116" y="205" width="18" height="168" rx="9" fill={user.avatarConfig.skinTone || '#E8C3AE'} />
                      {/* Subtle mannequin center seam */}
                      <line x1="110" y1="95" x2="110" y2="205" stroke="#C5A059" strokeDasharray="3 3" strokeOpacity="0.6" />
                    </svg>
                    {selectedItems.length === 0 && (
                      <div className="absolute bottom-4 inset-x-4 text-center">
                        <button
                          type="button"
                          onClick={onOpenAvatarSetup}
                          className="px-3.5 py-2 rounded-xl bg-[#3C2F2F]/90 text-[#F3DFB0] text-[11px] font-bold shadow-md cursor-pointer hover:bg-[#3C2F2F]"
                        >
                          Personalize Your Avatar →
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Real-Time 2D Layered Garments Snapped to Body Zones */}
                {selectedItems.map((item) => {
                  const zone = ZONE_POSITIONS[item.category];
                  const scale = itemScales[item.itemId] || 1;
                  const src = item.transparentPngUrl || item.imageUrl;
                  return (
                    <div
                      key={item.itemId}
                      style={{
                        top: zone.top,
                        left: zone.left,
                        width: zone.width,
                        zIndex: zone.zIndex,
                        transform: `translate(-50%, 0) scale(${scale})`,
                      }}
                      className="absolute group transition-transform duration-200"
                    >
                      <img
                        src={src}
                        alt={item.name}
                        className={`w-full aspect-square object-cover drop-shadow-lg ${
                          item.transparentPngUrl
                            ? 'object-contain'
                            : 'rounded-2xl border-2 border-white/90'
                        }`}
                      />
                      {/* Hover quick scale/remove pill */}
                      <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition absolute -top-2.5 right-0 flex items-center gap-0.5 bg-[#3C2F2F] text-white rounded-full px-1 py-0.5 shadow-md">
                        <button
                          type="button"
                          onClick={() => adjustScale(item.itemId, -0.1)}
                          className="p-0.5 hover:text-[#C5A059] cursor-pointer"
                          title="Scale down"
                        >
                          <ZoomOut className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => adjustScale(item.itemId, 0.1)}
                          className="p-0.5 hover:text-[#C5A059] cursor-pointer"
                          title="Scale up"
                        >
                          <ZoomIn className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleItem(item)}
                          className="p-0.5 hover:text-rose-400 cursor-pointer"
                          title="Remove layer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </>
            )}
          </div>

          {/* Stage Footer: AI Try-On Preview + Stylist Voice Feedback */}
          <div className="mt-3 space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={selectedItems.length === 0 || isRenderingTryOn}
                onClick={handleRenderTryOn}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold shadow-xs transition cursor-pointer min-h-[44px] disabled:opacity-50"
              >
                {isRenderingTryOn ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Wand2 className="w-3.5 h-3.5 text-[#F3DFB0]" />
                )}
                <span>{isRenderingTryOn ? 'Rendering...' : 'AI Try-On Preview'}</span>
              </button>

              <button
                type="button"
                disabled={isLoadingStylist}
                onClick={handleAskStylist}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#3C2F2F] hover:bg-[#261E1D] text-white text-xs font-bold shadow-xs transition cursor-pointer min-h-[44px]"
              >
                <Volume2 className={`w-4 h-4 text-[#C5A059] ${isSpeaking ? 'animate-pulse' : ''}`} />
                <span>{isLoadingStylist ? 'Thinking...' : 'AI Stylist Voice'}</span>
              </button>
            </div>

            {/* Speech Bubble */}
            <div className="p-3 rounded-2xl bg-white border border-[#C5A059]/40 text-xs text-[#3C2F2F] flex items-start justify-between gap-2">
              <p className="italic leading-relaxed">“{stylistLine}”</p>
              <button
                type="button"
                onClick={handleReportAiOutput}
                className="p-1 text-[#8C7C7C] hover:text-rose-600 shrink-0 cursor-pointer"
                title="Report AI Output"
              >
                <Flag className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT: '90s Clueless Wardrobe Rail + Save & Schedule Card */}
        <div className="min-w-0 space-y-5">
          {/* Clueless Wardrobe Rail */}
          <div className="p-4 sm:p-5 rounded-3xl bg-white border border-[#E6DDD0] shadow-xs space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h3 className="font-serif font-bold text-base text-[#3C2F2F]">
                  ’90s Clueless Wardrobe Rail
                </h3>
                <p className="text-[11px] text-[#6E5E5E]">
                  Tap or drag garments onto your avatar — arrows cycle pieces per slot.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => cycleCategoryItem(-1)}
                  className="w-9 h-9 rounded-xl border border-[#D9CFC4] hover:bg-[#FAF7F2] flex items-center justify-center text-[#3C2F2F] cursor-pointer"
                  aria-label="Previous piece"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => cycleCategoryItem(1)}
                  className="w-9 h-9 rounded-xl border border-[#D9CFC4] hover:bg-[#FAF7F2] flex items-center justify-center text-[#3C2F2F] cursor-pointer"
                  aria-label="Next piece"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Category Slot Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'tops', label: t.categoryTops },
                  { id: 'outerwear', label: t.categoryOuterwear },
                  { id: 'bottoms', label: t.categoryBottoms },
                  { id: 'dresses', label: t.categoryDresses },
                  { id: 'shoes', label: t.categoryShoes },
                  { id: 'accessories', label: t.categoryAccessories },
                ] as const
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`px-3.5 py-2 rounded-full text-xs font-bold transition shrink-0 cursor-pointer min-h-[38px] ${
                    activeCategory === cat.id
                      ? 'bg-[#B84A34] text-white'
                      : 'bg-[#FAF7F2] text-[#5C4D4D] border border-[#E6DDD0] hover:border-[#C5A059]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Garments Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-h-[330px] overflow-y-auto pr-1">
              {filteredCloset.map((item) => {
                const isSelected = selectedItems.some((i) => i.itemId === item.itemId);
                return (
                  <div
                    key={item.itemId}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('text/plain', item.itemId)}
                    onClick={() => toggleItem(item)}
                    className={`group relative rounded-2xl overflow-hidden aspect-[3/4] border text-left transition flex flex-col justify-end p-2 cursor-pointer select-none ${
                      isSelected
                        ? 'border-[#B84A34] ring-2 ring-[#B84A34] shadow-md'
                        : 'border-[#E6DDD0] hover:border-[#C5A059] bg-[#FAF7F2]'
                    }`}
                  >
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      loading="lazy"
                      className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition pointer-events-none"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent pointer-events-none" />
                    {isSelected && (
                      <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-[#B84A34] text-white flex items-center justify-center shadow-md">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    )}
                    <span className="relative text-[11px] font-bold text-white line-clamp-1">
                      {item.name}
                    </span>
                    <span className="relative text-[9px] uppercase font-semibold text-[#F3DFB0]">
                      {item.category}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Save Outfit & Schedule Date(s) Form */}
          <form
            onSubmit={handleSave}
            className="p-5 rounded-3xl bg-white border border-[#E6DDD0] shadow-xs space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif font-bold text-base text-[#3C2F2F]">
                Save & Schedule Outfit ({selectedItems.length} pieces)
              </h3>
              <span className="text-[11px] font-semibold text-[#8E6B32]">
                Generates 360×720 Calendar Thumbnail
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#5C4D4D] block mb-1">
                  {t.outfitName} *
                </label>
                <input
                  type="text"
                  required
                  value={outfitName}
                  onChange={(e) => setOutfitName(e.target.value)}
                  placeholder={t.outfitNamePlaceholder}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#D9CFC4] text-[#3C2F2F] focus:border-[#B84A34] focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#5C4D4D] block mb-1">
                  {t.moodTarget}
                </label>
                <input
                  type="text"
                  value={moodTarget}
                  onChange={(e) => setMoodTarget(e.target.value)}
                  placeholder={t.moodTargetPlaceholder}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#D9CFC4] text-[#3C2F2F] focus:border-[#B84A34] focus:outline-none"
                />
              </div>
            </div>

            {/* Schedule Date(s) Quick Pills + Multi-Date Picker */}
            <div className="space-y-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#5C4D4D] flex items-center gap-1.5">
                <CalIcon className="w-3.5 h-3.5 text-[#B84A34]" />
                Schedule Date(s) on Calendar
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleDatePill(todayDate)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer min-h-[40px] ${
                    scheduledDates.includes(todayDate)
                      ? 'bg-[#3C2F2F] text-[#F3DFB0]'
                      : 'bg-[#FAF7F2] text-[#5C4D4D] border border-[#D9CFC4]'
                  }`}
                >
                  Today ({todayDate.slice(5)})
                </button>

                <button
                  type="button"
                  onClick={() => toggleDatePill(tomorrowDate)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer min-h-[40px] ${
                    scheduledDates.includes(tomorrowDate)
                      ? 'bg-[#3C2F2F] text-[#F3DFB0]'
                      : 'bg-[#FAF7F2] text-[#5C4D4D] border border-[#D9CFC4]'
                  }`}
                >
                  Tomorrow ({tomorrowDate.slice(5)})
                </button>

                <div className="flex items-center gap-1.5">
                  <input
                    type="date"
                    value={customDateInput}
                    onChange={(e) => setCustomDateInput(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#D9CFC4] text-xs font-semibold text-[#3C2F2F]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (customDateInput && !scheduledDates.includes(customDateInput)) {
                        setScheduledDates((prev) => [...prev, customDateInput].sort());
                      }
                    }}
                    className="px-3 py-2 rounded-xl bg-[#C5A059]/25 hover:bg-[#C5A059]/40 text-[#3C2F2F] text-xs font-bold cursor-pointer min-h-[40px]"
                  >
                    + Add Date
                  </button>
                </div>
              </div>

              {scheduledDates.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {scheduledDates.map((d) => (
                    <span
                      key={d}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#B84A34]/12 text-[#B84A34] text-[11px] font-bold"
                    >
                      {d}
                      <button
                        type="button"
                        onClick={() => toggleDatePill(d)}
                        className="hover:text-[#3C2F2F] cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2 border-t border-[#F3EDE3]">
              <button
                type="submit"
                disabled={selectedItems.length === 0 || isSaving}
                className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold shadow-md transition cursor-pointer min-h-[44px] disabled:opacity-50"
              >
                {isSaving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4 text-[#F3DFB0]" />
                )}
                <span>{isSaving ? 'Rendering & Saving...' : t.saveOutfit}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
