import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Check,
  Trash2,
  ZoomIn,
  ZoomOut,
  Calendar as CalIcon,
  HelpCircle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Palette,
  Camera,
  Image as ImageIcon,
  Globe,
  Lock,
} from 'lucide-react';
import { AvatarConfig, ClosetItem, ClothingCategory, Outfit, User } from '../../types';
import { translations, Language } from '../../i18n/translations';
import {
  compressImageToWebP,
  generateOutfitSnapshotWebP,
  uploadImageToStorage,
} from '../../utils/imageUtils';
import { CameraCaptureModal } from '../camera/CameraCaptureModal';
import { triggerHaptic } from '../../utils/platform';
import confetti from 'canvas-confetti';

interface Props {
  closetItems: ClosetItem[];
  user: User;
  onSaveOutfit: (outfit: Outfit) => void;
  onUpdateAvatarConfig: (avatarConfig: AvatarConfig) => void;
  initialMoodTarget?: string;
  initialItems?: ClosetItem[];
  lang: Language;
}

const TOOLTIP_SEEN_KEY = 'mefe_studio_guide_v21';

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

const SKIN_TONES = [
  { hex: '#F6DFCE', depth: 1, label: 'Porcelain' },
  { hex: '#E8C1A8', depth: 2, label: 'Warm Sand' },
  { hex: '#D4A17E', depth: 3, label: 'Honey' },
  { hex: '#B47D56', depth: 4, label: 'Caramel' },
  { hex: '#8B5A3C', depth: 5, label: 'Chestnut' },
  { hex: '#5A3825', depth: 6, label: 'Espresso' },
];

const HAIR_COLORS = ['#1E1816', '#3C2A21', '#6E4730', '#A87C4F', '#C79B5A', '#8B3A2B', '#6B6662'];

const SILHOUETTES: Array<{ id: AvatarConfig['baseModelId']; label: string }> = [
  { id: 'editorial_classic', label: 'Editorial' },
  { id: 'athletic_tall', label: 'Tailored' },
  { id: 'curvy_sculpted', label: 'Sculpted' },
  { id: 'petite_tailored', label: 'Petite' },
];

const HAIRSTYLES = [
  { id: 'soft_waves', label: 'Waves' },
  { id: 'sleek_bun', label: 'Sleek Bun' },
  { id: 'cropped_chic', label: 'Bob' },
  { id: 'curly_crown', label: 'Curly' },
  { id: 'short_fade', label: 'Short' },
];

export const OutfitBuilder: React.FC<Props> = ({
  closetItems,
  user,
  onSaveOutfit,
  onUpdateAvatarConfig,
  initialMoodTarget,
  initialItems,
  lang,
}) => {
  const [selectedItems, setSelectedItems] = useState<ClosetItem[]>(initialItems || []);
  const [itemScales, setItemScales] = useState<Record<string, number>>({});
  const [activeCategory, setActiveCategory] = useState<ClothingCategory | 'all'>('all');
  const [outfitName, setOutfitName] = useState('');
  const [moodTarget, setMoodTarget] = useState(initialMoodTarget || 'Confident & Intentional');
  const [isPublicLookbook, setIsPublicLookbook] = useState(false);
  const [scheduledDates, setScheduledDates] = useState<string[]>([getLocalDateOffset(0)]);
  const [customDateInput, setCustomDateInput] = useState(getLocalDateOffset(0));
  const [isDragOver, setIsDragOver] = useState(false);
  const [isCustomizingAvatar, setIsCustomizingAvatar] = useState(false);
  const [isBaseCameraOpen, setIsBaseCameraOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(() => {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(TOOLTIP_SEEN_KEY) !== 'true';
  });

  const baseRollInputRef = useRef<HTMLInputElement>(null);
  const t = translations[lang] || translations.en;
  const av = user.avatarConfig;

  useEffect(() => {
    if (initialMoodTarget) setMoodTarget(initialMoodTarget);
  }, [initialMoodTarget]);

  useEffect(() => {
    if (initialItems && initialItems.length > 0) setSelectedItems(initialItems);
  }, [initialItems]);

  const dismissGuide = () => {
    setShowGuide(false);
    localStorage.setItem(TOOLTIP_SEEN_KEY, 'true');
  };

  const toggleItem = (item: ClosetItem) => {
    triggerHaptic('LIGHT');
    setSelectedItems((prev) => {
      const exists = prev.some((i) => i.itemId === item.itemId);
      if (exists) return prev.filter((i) => i.itemId !== item.itemId);
      const withoutSameSlot =
        item.category === 'accessories' ? prev : prev.filter((i) => i.category !== item.category);
      return [...withoutSameSlot, item];
    });
  };

  const adjustScale = (itemId: string, delta: number) => {
    setItemScales((prev) => {
      const curr = prev[itemId] || 1;
      return { ...prev, [itemId]: Math.max(0.7, Math.min(1.45, Number((curr + delta).toFixed(2)))) };
    });
  };

  const toggleDatePill = (dateStr: string) => {
    setScheduledDates((prev) =>
      prev.includes(dateStr) ? prev.filter((d) => d !== dateStr) : [...prev, dateStr].sort()
    );
  };

  const handleUploadBasePhoto = async (dataUrl: string, blob?: Blob) => {
    let finalUrl = dataUrl;
    if (blob) {
      const up = await uploadImageToStorage(
        blob,
        `users/${user.uid}/studio/base_canvas_${Date.now()}.webp`,
        dataUrl
      );
      finalUrl = up.downloadUrl;
    }
    onUpdateAvatarConfig({ ...av, customPhotoUrl: finalUrl });
  };

  const handleBaseRollChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageToWebP(file, 1200, 0.84);
    await handleUploadBasePhoto(compressed.dataUrl, compressed.blob);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedItems.length === 0) return;
    setIsSaving(true);

    try {
      const outfitId = `outfit_${Date.now()}`;
      const finalName = outfitName.trim() || `Styled Look • ${moodTarget.split(' ')[0] || 'Edit'}`;

      let previewImageUrl = selectedItems[0]?.imageUrl || null;
      let previewStoragePath: string | null = null;
      try {
        const snapshot = await generateOutfitSnapshotWebP({
          avatarUrl: av.customPhotoUrl,
          skinTone: av.skinToneHex,
          hairColor: av.hairColor,
          items: selectedItems,
          outfitName: finalName,
          moodTarget,
        });
        const uploaded = await uploadImageToStorage(
          snapshot.blob,
          `users/${user.uid}/outfits/${outfitId}.webp`,
          snapshot.dataUrl
        );
        previewImageUrl = uploaded.downloadUrl;
        previewStoragePath = uploaded.storagePath;
      } catch {
        // Fallback to garment thumbnail
      }

      const canvasState: Outfit['avatarCanvasState'] = {};
      const equippedOverrides: Outfit['equippedOverrides'] = {};
      selectedItems.forEach((item, idx) => {
        const scale = itemScales[item.itemId] || 1;
        canvasState[item.itemId] = {
          x: 50,
          y: parseFloat(ZONE_POSITIONS[item.category].top),
          zIndex: ZONE_POSITIONS[item.category].zIndex + idx,
          scale,
        };
        equippedOverrides[item.itemId] = {
          cut: item.garmentCut,
          fitMode: item.fitMode,
          scale,
        };
      });

      const now = new Date().toISOString();
      const newOutfit: Outfit = {
        outfitId,
        userId: user.uid,
        name: finalName,
        itemIds: selectedItems.map((i) => i.itemId),
        moodTarget: moodTarget.trim() || 'Confident & Intentional',
        scheduledDates: scheduledDates.length > 0 ? scheduledDates : [getLocalDateOffset(0)],
        isPublicLookbook,
        equippedOverrides,
        avatarCanvasState: canvasState,
        previewImageUrl,
        previewStoragePath,
        createdAt: now,
        updatedAt: now,
      };

      onSaveOutfit(newOutfit);
      triggerHaptic('MEDIUM');
      confetti({
        particleCount: 45,
        spread: 55,
        origin: { y: 0.6 },
        colors: ['#B84A34', '#C5A059', '#3C2F2F'],
      });

      setSaveToast(`Saved "${finalName}" and added to your Calendar.`);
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

  // Silhouette proportions
  const shoulderW =
    av.baseModelId === 'athletic_tall'
      ? 42
      : av.baseModelId === 'petite_tailored'
      ? 34
      : av.baseModelId === 'curvy_sculpted'
      ? 38
      : 37;
  const waistW =
    av.baseModelId === 'curvy_sculpted' ? 23 : av.baseModelId === 'athletic_tall' ? 29 : 25;
  const hipW =
    av.baseModelId === 'curvy_sculpted' ? 42 : av.baseModelId === 'petite_tailored' ? 33 : 37;

  return (
    <div className="space-y-6 fold-flex-studio">
      {saveToast && (
        <div className="p-3 rounded-2xl bg-[#3C2F2F] text-white text-xs font-semibold flex items-center gap-2 shadow-md">
          <Check className="w-4 h-4 text-[#C5A059]" />
          <span>{saveToast}</span>
        </div>
      )}

      {showGuide && (
        <div className="p-4 rounded-2xl bg-white border border-[#EAE2D8] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-2.5 text-xs text-[#3C2F2F]">
            <HelpCircle className="w-5 h-5 text-[#B84A34] shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Welcome to MEFE Outfit Studio</p>
              <p className="text-[#6B5E58] mt-0.5">
                Customize your editorial silhouette or upload your own base photo, tap or drag pieces from your ’90s Clueless Rail onto the canvas, and schedule the finished look to your Calendar.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={dismissGuide}
            className="px-4 py-2 rounded-xl bg-[#3C2F2F] text-white text-xs font-bold shrink-0 cursor-pointer"
          >
            Got It
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-[330px_minmax(0,1fr)] gap-5 items-start">
        {/* LEFT: Editorial Silhouette / Personal Photo Stage */}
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
          className={`min-w-0 rounded-3xl border-2 p-4 relative overflow-hidden transition-all shadow-sm ${
            isDragOver
              ? 'border-[#B84A34] bg-[#B84A34]/10 ring-4 ring-[#B84A34]/20'
              : 'border-[#EAE2D8] bg-white'
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#3C2F2F]">
              Outfit Canvas
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsCustomizingAvatar((v) => !v)}
                className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#3C2F2F] text-white text-[11px] font-bold hover:bg-[#261E1D] transition cursor-pointer"
              >
                <Palette className="w-3.5 h-3.5 text-[#C5A059]" />
                <span>{isCustomizingAvatar ? 'Done' : 'Customize'}</span>
              </button>
              {selectedItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedItems([])}
                  className="p-1.5 rounded-full bg-[#FAF7F2] border border-[#EAE2D8] text-rose-700 hover:bg-rose-50 cursor-pointer"
                  title={t.clearCanvas}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Inline Non-AI Silhouette & Base Photo Customizer */}
          {isCustomizingAvatar && (
            <div className="mb-3 p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#EAE2D8] space-y-3 text-xs">
              <div>
                <span className="font-bold text-[#3C2F2F] block mb-1.5">Silhouette</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {SILHOUETTES.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onUpdateAvatarConfig({ ...av, baseModelId: s.id, customPhotoUrl: null })}
                      className={`py-1.5 rounded-lg font-bold transition cursor-pointer ${
                        !av.customPhotoUrl && av.baseModelId === s.id
                          ? 'bg-[#B84A34] text-white'
                          : 'bg-white border border-[#D8CFC4] text-[#3C2F2F]'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="font-bold text-[#3C2F2F] block mb-1.5">Skin Tone</span>
                <div className="flex items-center gap-2 flex-wrap">
                  {SKIN_TONES.map((tone) => (
                    <button
                      key={tone.hex}
                      type="button"
                      title={tone.label}
                      onClick={() =>
                        onUpdateAvatarConfig({
                          ...av,
                          skinToneHex: tone.hex,
                          skinDepth: tone.depth,
                          customPhotoUrl: null,
                        })
                      }
                      className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                        av.skinToneHex === tone.hex ? 'border-[#B84A34] scale-110' : 'border-[#D8CFC4]'
                      }`}
                      style={{ backgroundColor: tone.hex }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <span className="font-bold text-[#3C2F2F] block mb-1.5">Hairstyle & Color</span>
                <div className="flex flex-wrap gap-1 mb-2">
                  {HAIRSTYLES.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() =>
                        onUpdateAvatarConfig({ ...av, hairStyleId: h.id, customPhotoUrl: null })
                      }
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                        av.hairStyleId === h.id
                          ? 'bg-[#3C2F2F] text-white'
                          : 'bg-white border border-[#D8CFC4] text-[#3C2F2F]'
                      }`}
                    >
                      {h.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  {HAIR_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => onUpdateAvatarConfig({ ...av, hairColor: hex })}
                      className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                        av.hairColor === hex ? 'border-[#B84A34] scale-110' : 'border-white'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-[#EAE2D8] space-y-2">
                <span className="font-bold text-[#3C2F2F] block">Or Use Your Own Base Photo</span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsBaseCameraOpen(true)}
                    className="flex items-center justify-center gap-1 py-2 rounded-xl bg-[#B84A34] text-white font-bold cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" /> Camera
                  </button>
                  <button
                    type="button"
                    onClick={() => baseRollInputRef.current?.click()}
                    className="flex items-center justify-center gap-1 py-2 rounded-xl bg-white border border-[#D8CFC4] text-[#3C2F2F] font-bold cursor-pointer"
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-[#B84A34]" /> Roll
                  </button>
                </div>
                <input
                  ref={baseRollInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleBaseRollChange}
                />
                {av.customPhotoUrl && (
                  <button
                    type="button"
                    onClick={() => onUpdateAvatarConfig({ ...av, customPhotoUrl: null })}
                    className="text-[11px] font-bold text-rose-700 hover:underline cursor-pointer"
                  >
                    Remove photo & return to editorial silhouette
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Tall 9:16 Editorial Stage */}
          <div className="relative mx-auto w-full max-w-[290px] aspect-[1/1.85] rounded-2xl bg-gradient-to-b from-[#FAF7F2] via-[#F5EFE6] to-[#EAE1D5] border border-[#EAE2D8] overflow-hidden shadow-inner">
            {av.customPhotoUrl ? (
              <img
                src={av.customPhotoUrl}
                alt="Base canvas"
                className="w-full h-full object-cover"
              />
            ) : (
              <svg viewBox="0 0 220 420" className="w-full h-full select-none">
                <defs>
                  <linearGradient id="studioShadow" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor={av.skinToneHex || '#E8C1A8'} />
                    <stop offset="100%" stopColor={av.skinToneHex || '#E8C1A8'} stopOpacity="0.88" />
                  </linearGradient>
                </defs>

                {/* Floor runway ellipse */}
                <ellipse cx="110" cy="400" rx="64" ry="10" fill="#DCD2C4" />

                {/* Hair behind head */}
                {av.hairStyleId === 'soft_waves' && (
                  <path
                    d="M84 44 C76 62 74 92 84 114 L136 114 C146 92 144 62 136 44 C128 24 92 24 84 44 Z"
                    fill={av.hairColor}
                  />
                )}
                {av.hairStyleId === 'curly_crown' && (
                  <circle cx="110" cy="52" r="34" fill={av.hairColor} />
                )}
                {av.hairStyleId === 'sleek_bun' && (
                  <>
                    <circle cx="110" cy="24" r="13" fill={av.hairColor} />
                    <ellipse cx="110" cy="52" rx="22" ry="24" fill={av.hairColor} />
                  </>
                )}
                {av.hairStyleId === 'cropped_chic' && (
                  <path
                    d="M84 46 C80 62 82 78 88 86 L132 86 C138 78 140 62 136 46 C128 24 92 24 84 46 Z"
                    fill={av.hairColor}
                  />
                )}
                {av.hairStyleId === 'short_fade' && (
                  <ellipse cx="110" cy="46" rx="20" ry="20" fill={av.hairColor} />
                )}

                {/* Head & subtle editorial features */}
                <ellipse cx="110" cy="58" rx="18" ry="22" fill="url(#studioShadow)" />
                <circle cx="104" cy="56" r="1.7" fill={av.eyeColor || '#3C2F2F'} />
                <circle cx="116" cy="56" r="1.7" fill={av.eyeColor || '#3C2F2F'} />
                <path
                  d="M105 67 Q110 70 115 67"
                  stroke="#7D4C3E"
                  strokeWidth="1.5"
                  fill="none"
                  strokeLinecap="round"
                />

                {/* Neck & collarbones */}
                <path d="M103 78 L117 78 L119 95 L101 95 Z" fill="url(#studioShadow)" />

                {/* Sculpted editorial arms */}
                <path
                  d={`M${110 - shoulderW} 102 C${110 - shoulderW - 14} 135 ${110 - shoulderW - 16} 175 ${110 - shoulderW - 8} 214`}
                  stroke="url(#studioShadow)"
                  strokeWidth="11"
                  strokeLinecap="round"
                  fill="none"
                />
                <path
                  d={`M${110 + shoulderW} 102 C${110 + shoulderW + 14} 135 ${110 + shoulderW + 16} 175 ${110 + shoulderW + 8} 214`}
                  stroke="url(#studioShadow)"
                  strokeWidth="11"
                  strokeLinecap="round"
                  fill="none"
                />

                {/* Tailored base bodysuit torso */}
                <path
                  d={`M${110 - shoulderW} 100 Q110 92 ${110 + shoulderW} 100 L${110 + waistW} 172 Q${110 + hipW} 200 ${110 + hipW - 4} 226 L${110 - hipW + 4} 226 Q${110 - hipW} 200 ${110 - waistW} 172 Z`}
                  fill="#F0E8DC"
                  stroke="#C5A059"
                  strokeWidth="1.5"
                />
                {/* Waistline guide */}
                <line
                  x1={110 - waistW}
                  y1="172"
                  x2={110 + waistW}
                  y2="172"
                  stroke="#C5A059"
                  strokeDasharray="3 3"
                />

                {/* Tapered legs */}
                <path
                  d={`M${110 - hipW + 10} 226 L${110 - 16} 388 L${110 - 6} 388 L${110 - 4} 226 Z`}
                  fill="url(#studioShadow)"
                />
                <path
                  d={`M${110 + 4} 226 L${110 + 6} 388 L${110 + 16} 388 L${110 + hipW - 10} 226 Z`}
                  fill="url(#studioShadow)"
                />
              </svg>
            )}

            {/* Slot hint badges when empty */}
            {selectedItems.length === 0 && (
              <div className="absolute inset-x-3 bottom-3 p-2.5 rounded-xl bg-white/90 border border-[#EAE2D8] text-center text-[11px] font-semibold text-[#3C2F2F]">
                Tap or drag garments from the Wardrobe Rail to layer your look
              </div>
            )}

            {/* Real-time 2D Garment Layering */}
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
                    className={`w-full aspect-square drop-shadow-lg ${
                      item.transparentPngUrl
                        ? 'object-contain'
                        : 'object-cover rounded-2xl border-2 border-white'
                    }`}
                  />
                  <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition absolute -top-2.5 right-0 flex items-center gap-0.5 bg-[#3C2F2F] text-white rounded-full px-1 py-0.5 shadow-md">
                    <button
                      type="button"
                      onClick={() => adjustScale(item.itemId, -0.1)}
                      className="p-0.5 hover:text-[#C5A059] cursor-pointer"
                      aria-label="Scale down"
                    >
                      <ZoomOut className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => adjustScale(item.itemId, 0.1)}
                      className="p-0.5 hover:text-[#C5A059] cursor-pointer"
                      aria-label="Scale up"
                    >
                      <ZoomIn className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleItem(item)}
                      className="p-0.5 hover:text-rose-400 cursor-pointer"
                      aria-label="Remove item"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT: '90s Clueless Wardrobe Rail + Save & Schedule */}
        <div className="min-w-0 space-y-5">
          <div className="p-4 sm:p-5 rounded-3xl bg-white border border-[#EAE2D8] shadow-xs space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h3 className="font-serif font-bold text-base text-[#3C2F2F]">
                  ’90s Clueless Wardrobe Rail
                </h3>
                <p className="text-xs text-[#6B5E58]">
                  Tap or drag pieces onto your silhouette, or cycle items with arrows.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => cycleCategoryItem(-1)}
                  className="w-9 h-9 rounded-xl border border-[#D8CFC4] hover:bg-[#FAF7F2] flex items-center justify-center text-[#3C2F2F] cursor-pointer"
                  aria-label="Previous piece"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => cycleCategoryItem(1)}
                  className="w-9 h-9 rounded-xl border border-[#D8CFC4] hover:bg-[#FAF7F2] flex items-center justify-center text-[#3C2F2F] cursor-pointer"
                  aria-label="Next piece"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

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
                      : 'bg-[#FAF7F2] text-[#3C2F2F] border border-[#D8CFC4] hover:border-[#3C2F2F]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {filteredCloset.length === 0 ? (
              <div className="py-10 px-4 text-center rounded-2xl bg-[#FAF7F2] border border-dashed border-[#D8CFC4] text-xs text-[#6B5E58]">
                No pieces in this category yet. Add items in My Closet to style them here.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-h-[320px] overflow-y-auto pr-1">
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
                          : 'border-[#EAE2D8] hover:border-[#3C2F2F] bg-[#FAF7F2]'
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
            )}
          </div>

          {/* Save & Schedule Outfit Form */}
          <form
            onSubmit={handleSave}
            className="p-5 rounded-3xl bg-white border border-[#EAE2D8] shadow-xs space-y-4"
          >
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="font-serif font-bold text-base text-[#3C2F2F]">
                Save & Schedule Outfit ({selectedItems.length} {selectedItems.length === 1 ? 'piece' : 'pieces'})
              </h3>
              <button
                type="button"
                onClick={() => setIsPublicLookbook((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
                  isPublicLookbook
                    ? 'bg-[#3C2F2F] text-white border-[#3C2F2F]'
                    : 'bg-[#FAF7F2] text-[#6B5E58] border-[#D8CFC4]'
                }`}
              >
                {isPublicLookbook ? <Globe className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                <span>{isPublicLookbook ? 'Pinned to Lookbook' : 'Private Outfit'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-[#3C2F2F] block mb-1">
                  {t.outfitName} *
                </label>
                <input
                  type="text"
                  required
                  value={outfitName}
                  onChange={(e) => setOutfitName(e.target.value)}
                  placeholder={t.outfitNamePlaceholder}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8] text-[#3C2F2F]"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-[#3C2F2F] block mb-1">
                  {t.moodTarget}
                </label>
                <input
                  type="text"
                  value={moodTarget}
                  onChange={(e) => setMoodTarget(e.target.value)}
                  placeholder={t.moodTargetPlaceholder}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8] text-[#3C2F2F]"
                />
              </div>
            </div>

            {/* Schedule Date(s) */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-[#3C2F2F] flex items-center gap-1.5">
                <CalIcon className="w-3.5 h-3.5 text-[#B84A34]" />
                Schedule on Calendar
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleDatePill(todayDate)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer min-h-[40px] ${
                    scheduledDates.includes(todayDate)
                      ? 'bg-[#3C2F2F] text-white'
                      : 'bg-[#FAF7F2] text-[#3C2F2F] border border-[#D8CFC4]'
                  }`}
                >
                  Today ({todayDate.slice(5)})
                </button>
                <button
                  type="button"
                  onClick={() => toggleDatePill(tomorrowDate)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer min-h-[40px] ${
                    scheduledDates.includes(tomorrowDate)
                      ? 'bg-[#3C2F2F] text-white'
                      : 'bg-[#FAF7F2] text-[#3C2F2F] border border-[#D8CFC4]'
                  }`}
                >
                  Tomorrow ({tomorrowDate.slice(5)})
                </button>
                <div className="flex items-center gap-1.5">
                  <input
                    type="date"
                    value={customDateInput}
                    onChange={(e) => setCustomDateInput(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8] text-xs font-semibold text-[#3C2F2F]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (customDateInput && !scheduledDates.includes(customDateInput)) {
                        setScheduledDates((prev) => [...prev, customDateInput].sort());
                      }
                    }}
                    className="px-3 py-2 rounded-xl bg-[#F3EDE3] hover:bg-[#EAE2D8] border border-[#D8CFC4] text-[#3C2F2F] text-xs font-bold cursor-pointer min-h-[40px]"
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

            <div className="flex justify-end pt-2 border-t border-[#EAE2D8]">
              <button
                type="submit"
                disabled={selectedItems.length === 0 || isSaving}
                className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold shadow-md transition cursor-pointer min-h-[44px] disabled:opacity-50"
              >
                {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                <span>{isSaving ? 'Saving...' : t.saveOutfit}</span>
              </button>
            </div>
          </form>
        </div>
      </div>

      <CameraCaptureModal
        isOpen={isBaseCameraOpen}
        onClose={() => setIsBaseCameraOpen(false)}
        onCapture={(dataUrl, blob) => {
          handleUploadBasePhoto(dataUrl, blob);
        }}
        title="Capture Full-Body Base Photo"
      />
    </div>
  );
};
