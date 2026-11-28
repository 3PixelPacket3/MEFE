import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Save,
  Trash2,
  Calendar,
  Check,
  User as UserIcon,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ArrowUp,
  ArrowDown,
  X,
  Globe,
  Lock,
  Sparkles,
  DoorOpen,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Move,
} from 'lucide-react';
import {
  AvatarConfig,
  ClosetItem,
  ClothingCategory,
  DEFAULT_FACE_TRANSFORM,
  Outfit,
  OutfitItemPlacement,
} from '../../types';
import {
  CATEGORY_ANCHORS,
  STARTER_WARDROBE_ITEMS,
  STUDIO_STAGE_BG_URL,
  resolveStudioModel,
} from '../../data/studioAnchors';
import { loadTransparentStudioAsset } from '../../utils/canvasCutout';
import { compositeOutfitToTransparentWebP } from '../../utils/studioComposite';
import { uploadImageToStorage } from '../../utils/imageUtils';
import { AvatarPersonalizeModal } from './AvatarPersonalizeModal';
import { translations, Language } from '../../i18n/translations';

interface Props {
  closetItems: ClosetItem[];
  avatarConfig: AvatarConfig;
  userId: string;
  onUpdateAvatarConfig: (config: AvatarConfig) => void;
  onSaveOutfit: (outfit: Outfit) => void;
  onReplayClosetDoors?: () => void;
  initialSelectedItems?: ClosetItem[];
  initialMoodTarget?: string;
  initialScheduleDate?: string | null;
  lang: Language;
}

function getLocalDateStr(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export const OutfitBuilder: React.FC<Props> = ({
  closetItems,
  avatarConfig,
  userId,
  onUpdateAvatarConfig,
  onSaveOutfit,
  onReplayClosetDoors,
  initialSelectedItems,
  initialMoodTarget,
  initialScheduleDate,
  lang,
}) => {
  const t = translations[lang] || translations.en;
  const stageRef = useRef<HTMLDivElement | null>(null);

  // Equipped garments & per-item placements
  const [equippedIds, setEquippedIds] = useState<string[]>(() =>
    (initialSelectedItems || []).map((i) => i.itemId)
  );
  const [placements, setPlacements] = useState<Record<string, OutfitItemPlacement>>(() => {
    const map: Record<string, OutfitItemPlacement> = {};
    (initialSelectedItems || []).forEach((item) => {
      const anchor = CATEGORY_ANCHORS[item.category] || CATEGORY_ANCHORS.tops;
      map[item.itemId] = { x: 0, y: 0, zIndex: anchor.zIndex, scale: 1 };
    });
    return map;
  });
  const [activeLayerId, setActiveLayerId] = useState<string | null>(null);
  const [showZoneHints, setShowZoneHints] = useState(
    () => !initialSelectedItems || initialSelectedItems.length === 0
  );

  // Wardrobe Rail controls
  const [railCategory, setRailCategory] = useState<'all' | ClothingCategory>('all');
  const [useStarterPieces, setUseStarterPieces] = useState<boolean>(
    () => closetItems.length === 0
  );

  // Transparent cutout URL cache for base model & garments
  const [resolvedBaseModelUrl, setResolvedBaseModelUrl] = useState<string>('');
  const [resolvedGarmentUrls, setResolvedGarmentUrls] = useState<Record<string, string>>({});

  // Personalize modal
  const [isPersonalizeOpen, setIsPersonalizeOpen] = useState(false);

  // Save & Schedule Modal
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [outfitName, setOutfitName] = useState('');
  const [moodTarget, setMoodTarget] = useState(initialMoodTarget || '');
  const [isPublicLookbook, setIsPublicLookbook] = useState(false);
  const [scheduledDates, setScheduledDates] = useState<string[]>(() =>
    initialScheduleDate ? [initialScheduleDate] : []
  );
  const [pickerMonthDate, setPickerMonthDate] = useState<Date>(() =>
    initialScheduleDate ? new Date(`${initialScheduleDate}T00:00:00`) : new Date()
  );
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  // Dragging state for micro-nudging equipped garments
  const dragStateRef = useRef<{
    itemId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  // Sync external seeds
  useEffect(() => {
    if (initialMoodTarget) setMoodTarget(initialMoodTarget);
  }, [initialMoodTarget]);

  useEffect(() => {
    if (initialScheduleDate) {
      setScheduledDates((prev) =>
        prev.includes(initialScheduleDate) ? prev : [...prev, initialScheduleDate].sort()
      );
      setPickerMonthDate(new Date(`${initialScheduleDate}T00:00:00`));
    }
  }, [initialScheduleDate]);

  useEffect(() => {
    if (initialSelectedItems && initialSelectedItems.length > 0) {
      setEquippedIds(initialSelectedItems.map((i) => i.itemId));
      const map: Record<string, OutfitItemPlacement> = {};
      initialSelectedItems.forEach((item) => {
        const anchor = CATEGORY_ANCHORS[item.category] || CATEGORY_ANCHORS.tops;
        map[item.itemId] = { x: 0, y: 0, zIndex: anchor.zIndex, scale: 1 };
      });
      setPlacements(map);
      setShowZoneHints(false);
    }
  }, [initialSelectedItems]);

  // Combined item catalog (user's closet + optional non-destructive starter pieces)
  const railCatalog = useMemo(() => {
    return useStarterPieces ? [...closetItems, ...STARTER_WARDROBE_ITEMS] : closetItems;
  }, [closetItems, useStarterPieces]);

  const itemById = useMemo(() => {
    const map = new Map<string, ClosetItem>();
    [...closetItems, ...STARTER_WARDROBE_ITEMS].forEach((i) => map.set(i.itemId, i));
    return map;
  }, [closetItems]);

  const activeModel = resolveStudioModel(avatarConfig.baseModelId);

  // Load transparent base model cutout (or custom full-body photo)
  useEffect(() => {
    let active = true;
    if (avatarConfig.mode === 'custom_fullbody' && avatarConfig.customBodyUrl) {
      setResolvedBaseModelUrl(avatarConfig.customBodyUrl);
      return;
    }
    loadTransparentStudioAsset(activeModel.imageUrl, {
      tolerance: 20,
      feather: 1,
      trim: false,
      maxDimension: 1024,
    }).then((url) => {
      if (active) setResolvedBaseModelUrl(url);
    });
    return () => {
      active = false;
    };
  }, [avatarConfig.mode, avatarConfig.customBodyUrl, activeModel.imageUrl]);

  // Auto-remove white backdrops on starter garments & user garments lacking a saved transparentPngUrl
  useEffect(() => {
    let active = true;
    railCatalog.forEach((item) => {
      if (resolvedGarmentUrls[item.itemId]) return;
      if (item.transparentPngUrl) {
        setResolvedGarmentUrls((prev) => ({ ...prev, [item.itemId]: item.transparentPngUrl! }));
        return;
      }
      if (item.itemId.startsWith('starter_')) {
        const tol = item.itemId.includes('trousers_cream') ? 16 : 24;
        loadTransparentStudioAsset(item.imageUrl, {
          tolerance: tol,
          feather: 1,
          trim: true,
          maxDimension: 720,
        }).then((url) => {
          if (active) setResolvedGarmentUrls((prev) => ({ ...prev, [item.itemId]: url }));
        });
      }
    });
    return () => {
      active = false;
    };
  }, [railCatalog, resolvedGarmentUrls]);

  const equippedItems = useMemo(
    () => equippedIds.map((id) => itemById.get(id)).filter((i): i is ClosetItem => Boolean(i)),
    [equippedIds, itemById]
  );

  const toggleEquipItem = (item: ClosetItem) => {
    setShowZoneHints(false);
    if (equippedIds.includes(item.itemId)) {
      setEquippedIds((prev) => prev.filter((id) => id !== item.itemId));
      if (activeLayerId === item.itemId) setActiveLayerId(null);
      return;
    }

    setEquippedIds((prev) => {
      // Smart slot conflict resolution: dresses replace tops/bottoms and vice versa;
      // same category replaces prior piece in that slot (except accessories where multiple allowed)
      const filtered = prev.filter((id) => {
        const existing = itemById.get(id);
        if (!existing) return false;
        if (item.category === 'dresses' && (existing.category === 'tops' || existing.category === 'bottoms')) {
          return false;
        }
        if ((item.category === 'tops' || item.category === 'bottoms') && existing.category === 'dresses') {
          return false;
        }
        if (item.category !== 'accessories' && existing.category === item.category) {
          return false;
        }
        return true;
      });
      return [...filtered, item.itemId];
    });

    const anchor = CATEGORY_ANCHORS[item.category] || CATEGORY_ANCHORS.tops;
    setPlacements((prev) => ({
      ...prev,
      [item.itemId]: prev[item.itemId] || { x: 0, y: 0, zIndex: anchor.zIndex, scale: 1 },
    }));
    setActiveLayerId(item.itemId);
  };

  const updateLayerPlacement = (
    itemId: string,
    updater: (cur: OutfitItemPlacement) => OutfitItemPlacement
  ) => {
    setPlacements((prev) => {
      const item = itemById.get(itemId);
      const anchor = CATEGORY_ANCHORS[item?.category || 'tops'] || CATEGORY_ANCHORS.tops;
      const cur = prev[itemId] || { x: 0, y: 0, zIndex: anchor.zIndex, scale: 1 };
      return { ...prev, [itemId]: updater(cur) };
    });
  };

  // Pointer drag-to-nudge on equipped garment
  const handleGarmentPointerDown = (e: React.PointerEvent, itemId: string) => {
    e.stopPropagation();
    setActiveLayerId(itemId);
    const cur = placements[itemId] || { x: 0, y: 0, zIndex: 30, scale: 1 };
    dragStateRef.current = {
      itemId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: cur.x,
      origY: cur.y,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleGarmentPointerMove = (e: React.PointerEvent) => {
    const drag = dragStateRef.current;
    const stage = stageRef.current;
    if (!drag || !stage) return;
    const rect = stage.getBoundingClientRect();
    const dxPct = ((e.clientX - drag.startClientX) / rect.width) * 100;
    const dyPct = ((e.clientY - drag.startClientY) / rect.height) * 100;
    updateLayerPlacement(drag.itemId, (cur) => ({
      ...cur,
      x: Math.max(-40, Math.min(40, Math.round((drag.origX + dxPct) * 10) / 10)),
      y: Math.max(-40, Math.min(40, Math.round((drag.origY + dyPct) * 10) / 10)),
    }));
  };

  const handleGarmentPointerUp = () => {
    dragStateRef.current = null;
  };

  const handleClearStage = () => {
    setEquippedIds([]);
    setActiveLayerId(null);
  };

  const toggleScheduledDate = (dateStr: string) => {
    setScheduledDates((prev) =>
      prev.includes(dateStr) ? prev.filter((d) => d !== dateStr) : [...prev, dateStr].sort()
    );
  };

  const handleSaveOutfitConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!outfitName.trim()) return;
    setIsSaving(true);
    try {
      const outfitId = `outfit_${Date.now()}`;
      const layers = equippedItems.map((item) => {
        const anchor = CATEGORY_ANCHORS[item.category] || CATEGORY_ANCHORS.tops;
        return {
          item,
          resolvedImageUrl:
            resolvedGarmentUrls[item.itemId] || item.transparentPngUrl || item.imageUrl,
          placement: placements[item.itemId] || { x: 0, y: 0, zIndex: anchor.zIndex, scale: 1 },
        };
      });

      // Composite crisp 360x720 transparent WebP (no stage_bg.jpg)
      const composite = await compositeOutfitToTransparentWebP({
        avatarConfig,
        layers,
        width: 360,
        height: 720,
      });

      let previewImageUrl: string | null = composite.dataUrl || null;
      let previewStoragePath: string | null = null;
      if (composite.blob && composite.dataUrl) {
        const path = `users/${userId}/outfits/${outfitId}_preview.webp`;
        const up = await uploadImageToStorage(composite.blob, path, composite.dataUrl);
        previewImageUrl = up.downloadUrl;
        previewStoragePath = up.storagePath;
      }

      const now = new Date().toISOString();
      const outfit: Outfit = {
        outfitId,
        userId,
        name: outfitName.trim(),
        itemIds: equippedItems.map((i) => i.itemId),
        moodTarget: moodTarget.trim() || 'Grounded & Confident',
        scheduledDates,
        isPublicLookbook,
        avatarCanvasState: placements,
        previewImageUrl,
        previewStoragePath,
        createdAt: now,
        updatedAt: now,
      };

      onSaveOutfit(outfit);
      setIsSaveModalOpen(false);
      setOutfitName('');
      setSaveSuccess(`Saved "${outfit.name}"${scheduledDates.length ? ` (${scheduledDates.length} date${scheduledDates.length > 1 ? 's' : ''})` : ''}`);
      setTimeout(() => setSaveSuccess(null), 3500);
    } finally {
      setIsSaving(false);
    }
  };

  const filteredRailItems = railCatalog.filter(
    (item) => railCategory === 'all' || item.category === railCategory
  );

  const railCategories: Array<{ id: 'all' | ClothingCategory; label: string }> = [
    { id: 'all', label: t.filterAll },
    { id: 'tops', label: t.categoryTops },
    { id: 'outerwear', label: t.categoryOuterwear },
    { id: 'bottoms', label: t.categoryBottoms },
    { id: 'dresses', label: t.categoryDresses },
    { id: 'shoes', label: t.categoryShoes },
    { id: 'accessories', label: t.categoryAccessories },
  ];

  const ft = { ...DEFAULT_FACE_TRANSFORM, ...(avatarConfig.faceTransform || {}) };
  const activeLayerItem = activeLayerId ? itemById.get(activeLayerId) : null;
  const activeLayerPlacement = activeLayerId ? placements[activeLayerId] : null;

  // Mini month calendar grid inside Save & Schedule Modal
  const pYear = pickerMonthDate.getFullYear();
  const pMonth = pickerMonthDate.getMonth();
  const pFirstDay = new Date(pYear, pMonth, 1).getDay();
  const pDaysInMonth = new Date(pYear, pMonth + 1, 0).getDate();
  const todayStr = getLocalDateStr(0);
  const tomorrowStr = getLocalDateStr(1);

  return (
    <div className="space-y-4">
      {/* Studio Top Utility Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPersonalizeOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#3C2F2F] hover:bg-[#261E1D] text-[#F3DFB0] text-xs font-bold transition cursor-pointer min-h-[42px] shadow-xs"
          >
            <UserIcon className="w-3.5 h-3.5 text-[#C5A059]" />
            <span>{t.personalizeAvatarBtn}</span>
          </button>

          {onReplayClosetDoors && (
            <button
              type="button"
              onClick={onReplayClosetDoors}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-white border border-[#D8CFC4] hover:border-[#C5A059] text-[#3C2F2F] text-xs font-bold transition cursor-pointer min-h-[42px]"
            >
              <DoorOpen className="w-3.5 h-3.5 text-[#B84A34]" />
              <span className="hidden sm:inline">{t.replayClosetEntrance}</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {equippedItems.length > 0 && (
            <button
              type="button"
              onClick={handleClearStage}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-2xl bg-white border border-[#D8CFC4] hover:border-rose-400 text-[#6B5E58] hover:text-rose-700 text-xs font-bold transition cursor-pointer min-h-[42px]"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t.clearCanvas}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsSaveModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold shadow-md transition cursor-pointer min-h-[42px]"
          >
            <Save className="w-4 h-4" />
            <span>{t.saveAndScheduleOutfit}</span>
          </button>
        </div>
      </div>

      {saveSuccess && (
        <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{saveSuccess}</span>
        </div>
      )}

      {/* Main Editorial Studio Split: Left 1:2 Stage | Right '90s Clueless Wardrobe Rail */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(280px,360px)_minmax(0,1fr)] gap-5 items-start fold-split-container">
        {/* LEFT: Vertical 1:2 Editorial Lookbook Stage */}
        <div className="flex flex-col items-center gap-3 w-full">
          <div
            ref={stageRef}
            onClick={() => setActiveLayerId(null)}
            className="relative w-full max-w-[340px] aspect-[1/2] max-h-[70dvh] rounded-[28px] overflow-hidden border border-[#C5A059]/45 shadow-lg bg-[#F3EDE3] select-none touch-none"
            style={{
              backgroundImage: `url("${STUDIO_STAGE_BG_URL}")`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }}
          >
            {/* Active 2D Transparent Base Model (Preset or Custom Full-Body) */}
            {resolvedBaseModelUrl && (
              <img
                src={resolvedBaseModelUrl}
                alt={activeModel.label}
                draggable={false}
                className={`absolute inset-0 w-full h-full pointer-events-none select-none ${
                  avatarConfig.mode === 'custom_fullbody'
                    ? 'object-contain p-2'
                    : 'object-cover'
                }`}
                style={{ zIndex: 5 }}
              />
            )}

            {/* Optional Feathered Oval Face Overlay */}
            {avatarConfig.mode === 'preset_with_face' && avatarConfig.faceOverlayUrl && (
              <div
                className="absolute pointer-events-none"
                style={{
                  zIndex: 8,
                  left: `${activeModel.headAnchor.centerXPct + ft.x}%`,
                  top: `${activeModel.headAnchor.centerYPct + ft.y}%`,
                  width: `${activeModel.headAnchor.widthPct * ft.scale}%`,
                  height: `${activeModel.headAnchor.heightPct * ft.scale}%`,
                  transform: `translate(-50%, -50%) rotate(${ft.rotation}deg)`,
                  maskImage: 'radial-gradient(ellipse at center, black 62%, transparent 96%)',
                  WebkitMaskImage: 'radial-gradient(ellipse at center, black 62%, transparent 96%)',
                }}
              >
                <img
                  src={avatarConfig.faceOverlayUrl}
                  alt="Personal face"
                  draggable={false}
                  className="w-full h-full object-cover"
                  style={{
                    filter: `brightness(${ft.brightness}) saturate(${Math.max(
                      0.6,
                      1 + ft.warmth / 80
                    )}) sepia(${ft.warmth > 0 ? ft.warmth / 100 : 0})`,
                  }}
                />
              </div>
            )}

            {/* First-Visit Subtle Dashed Body-Zone Hints */}
            {showZoneHints && equippedItems.length === 0 && (
              <div className="absolute inset-0 pointer-events-none" style={{ zIndex: 12 }}>
                {(
                  [
                    { key: 'outerwear', label: t.zoneTopOuterwear },
                    { key: 'bottoms', label: t.zoneBottom },
                    { key: 'shoes', label: t.zoneShoes },
                    { key: 'accessories', label: t.zoneAccessories },
                  ] as Array<{ key: ClothingCategory; label: string }>
                ).map(({ key, label }) => {
                  const a = CATEGORY_ANCHORS[key];
                  return (
                    <div
                      key={key}
                      className="absolute rounded-2xl border border-dashed border-[#B84A34]/55 bg-[#FAF7F2]/25 flex items-center justify-center"
                      style={{
                        top: `${a.topPct}%`,
                        left: `${a.leftPct}%`,
                        width: `${a.widthPct}%`,
                        height: `${a.heightPct}%`,
                      }}
                    >
                      <span className="px-2 py-0.5 rounded-full bg-[#3C2F2F]/80 text-[#F3DFB0] text-[9px] font-bold tracking-wide">
                        {label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Equipped Transparent Garment Layers (Draggable + Micro-Adjustable) */}
            {equippedItems.map((item) => {
              const anchor = CATEGORY_ANCHORS[item.category] || CATEGORY_ANCHORS.tops;
              const p = placements[item.itemId] || { x: 0, y: 0, zIndex: anchor.zIndex, scale: 1 };
              const isSelected = activeLayerId === item.itemId;
              const src =
                resolvedGarmentUrls[item.itemId] || item.transparentPngUrl || item.imageUrl;

              return (
                <div
                  key={item.itemId}
                  onPointerDown={(e) => handleGarmentPointerDown(e, item.itemId)}
                  onPointerMove={handleGarmentPointerMove}
                  onPointerUp={handleGarmentPointerUp}
                  onPointerCancel={handleGarmentPointerUp}
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveLayerId(item.itemId);
                  }}
                  className={`absolute cursor-grab active:cursor-grabbing transition-shadow ${
                    isSelected
                      ? 'ring-2 ring-[#B84A34] ring-offset-1 rounded-2xl bg-[#B84A34]/5'
                      : 'hover:ring-1 hover:ring-[#C5A059]/70 rounded-2xl'
                  }`}
                  style={{
                    top: `${anchor.topPct + p.y}%`,
                    left: `${anchor.leftPct + p.x}%`,
                    width: `${anchor.widthPct}%`,
                    height: `${anchor.heightPct}%`,
                    zIndex: p.zIndex,
                    transform: `scale(${p.scale})`,
                    transformOrigin: 'center center',
                  }}
                >
                  <img
                    src={src}
                    alt={item.name}
                    draggable={false}
                    className="w-full h-full object-contain drop-shadow-md pointer-events-none select-none"
                  />
                </div>
              );
            })}

            {/* Subtle Model Badge */}
            <div className="absolute top-3 left-3 z-[55] px-2.5 py-1 rounded-full bg-[#3C2F2F]/80 text-[#F3DFB0] text-[10px] font-bold backdrop-blur-xs pointer-events-none">
              {avatarConfig.mode === 'custom_fullbody'
                ? t.myFullBodyBadge
                : activeModel.label}
            </div>
          </div>

          {/* Floating Micro-Adjustment Mini-Toolbar when an equipped garment is selected */}
          {activeLayerItem && activeLayerPlacement && (
            <div className="w-full max-w-[340px] p-3 rounded-2xl bg-white border border-[#C5A059]/60 shadow-md space-y-2 animate-in fade-in duration-150">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#3C2F2F] truncate flex items-center gap-1.5">
                  <Move className="w-3.5 h-3.5 text-[#B84A34] shrink-0" />
                  <span className="truncate">{activeLayerItem.name}</span>
                </p>
                <span className="text-[10px] font-bold text-[#6B5E58] shrink-0">
                  {Math.round(activeLayerPlacement.scale * 100)}% • z:{activeLayerPlacement.zIndex}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    updateLayerPlacement(activeLayerItem.itemId, (c) => ({
                      ...c,
                      scale: Math.max(0.55, Math.round((c.scale - 0.08) * 100) / 100),
                    }))
                  }
                  title="Scale down"
                  className="px-2.5 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#D8CFC4] text-[#3C2F2F] text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateLayerPlacement(activeLayerItem.itemId, (c) => ({
                      ...c,
                      scale: Math.min(1.75, Math.round((c.scale + 0.08) * 100) / 100),
                    }))
                  }
                  title="Scale up"
                  className="px-2.5 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#D8CFC4] text-[#3C2F2F] text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateLayerPlacement(activeLayerItem.itemId, (c) => ({
                      ...c,
                      zIndex: Math.min(58, c.zIndex + 5),
                    }))
                  }
                  title={t.bringForward}
                  className="px-2.5 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#D8CFC4] text-[#3C2F2F] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <ArrowUp className="w-3 h-3" />
                  <span>{t.bringForward}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateLayerPlacement(activeLayerItem.itemId, (c) => ({
                      ...c,
                      zIndex: Math.max(9, c.zIndex - 5),
                    }))
                  }
                  title={t.tuckBehind}
                  className="px-2.5 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#D8CFC4] text-[#3C2F2F] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <ArrowDown className="w-3 h-3" />
                  <span>{t.tuckBehind}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const anchor = CATEGORY_ANCHORS[activeLayerItem.category] || CATEGORY_ANCHORS.tops;
                    updateLayerPlacement(activeLayerItem.itemId, () => ({
                      x: 0,
                      y: 0,
                      zIndex: anchor.zIndex,
                      scale: 1,
                    }));
                  }}
                  title={t.resetPosition}
                  className="p-1.5 rounded-xl bg-[#FAF7F2] border border-[#D8CFC4] text-[#3C2F2F] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => toggleEquipItem(activeLayerItem)}
                  title={t.removePiece}
                  className="p-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT: '90s Clueless Digital Wardrobe Rail */}
        <div className="min-w-0 p-4 sm:p-5 rounded-3xl bg-white border border-[#D8CFC4] shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-serif font-bold text-lg text-[#3C2F2F]">{t.wardrobeRailTitle}</h3>
              <p className="text-xs text-[#6B5E58]">{t.selectFromCloset}</p>
            </div>

            {/* Non-destructive "Try Starter Pieces" toggle */}
            <button
              type="button"
              onClick={() => setUseStarterPieces((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
                useStarterPieces
                  ? 'bg-[#C5A059]/20 border-[#C5A059] text-[#3C2F2F]'
                  : 'bg-[#FAF7F2] border-[#D8CFC4] text-[#6B5E58]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-[#9A6F26]" />
              <span>{t.tryStarterPieces}</span>
              <span
                className={`w-2 h-2 rounded-full ${
                  useStarterPieces ? 'bg-emerald-600' : 'bg-[#D8CFC4]'
                }`}
              />
            </button>
          </div>

          {/* Category Filter Ribbon */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {railCategories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setRailCategory(c.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition shrink-0 cursor-pointer min-h-[38px] ${
                  railCategory === c.id
                    ? 'bg-[#3C2F2F] text-[#F3DFB0]'
                    : 'bg-[#FAF7F2] text-[#5C4D4D] border border-[#E6DDD0] hover:border-[#C5A059]'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          {/* Wardrobe Grid */}
          {filteredRailItems.length === 0 ? (
            <div className="p-8 rounded-2xl bg-[#FAF7F2] border border-dashed border-[#D8CFC4] text-center space-y-2">
              <p className="text-xs text-[#6B5E58]">{t.noItemsFound}</p>
              {!useStarterPieces && (
                <button
                  type="button"
                  onClick={() => setUseStarterPieces(true)}
                  className="px-4 py-2 rounded-xl bg-[#B84A34] text-white text-xs font-bold cursor-pointer"
                >
                  {t.tryStarterPieces}
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[540px] overflow-y-auto pr-1">
              {filteredRailItems.map((item) => {
                const isEquipped = equippedIds.includes(item.itemId);
                const thumbSrc =
                  resolvedGarmentUrls[item.itemId] || item.transparentPngUrl || item.imageUrl;
                const isStarter = item.itemId.startsWith('starter_');
                return (
                  <button
                    key={item.itemId}
                    type="button"
                    onClick={() => toggleEquipItem(item)}
                    className={`group p-2.5 rounded-2xl border text-left transition cursor-pointer flex flex-col ${
                      isEquipped
                        ? 'border-[#B84A34] ring-2 ring-[#B84A34] bg-[#B84A34]/6'
                        : 'border-[#E6DDD0] bg-[#FAF7F2] hover:border-[#C5A059]'
                    }`}
                  >
                    <div className="relative w-full aspect-[4/5] rounded-xl bg-white overflow-hidden flex items-center justify-center p-2 mb-2 border border-[#EAE2D8]">
                      <img
                        src={thumbSrc}
                        alt={item.name}
                        className="w-full h-full object-contain group-hover:scale-105 transition duration-200"
                      />
                      {isEquipped && (
                        <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#B84A34] text-white flex items-center justify-center shadow-xs">
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                      {isStarter && (
                        <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-[#3C2F2F]/85 text-[#F3DFB0] text-[9px] font-bold">
                          Starter
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-bold text-[#3C2F2F] truncate">{item.name}</p>
                    <p className="text-[10px] text-[#6B5E58] capitalize truncate">
                      {item.category} • {item.colors[0] || 'neutral'}
                    </p>
                  </button>
                );
              })}
            </div>
          )}

          {/* Equipped Summary Footer */}
          <div className="pt-3 border-t border-[#EAE2D8] flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B5E58]">
            <span>
              <strong className="text-[#3C2F2F]">{equippedItems.length}</strong>{' '}
              {t.piecesEquipped}
            </span>
            <span>{t.dragToNudgeHint}</span>
          </div>
        </div>
      </div>

      {/* Personalize Avatar Modal */}
      <AvatarPersonalizeModal
        isOpen={isPersonalizeOpen}
        userId={userId}
        avatarConfig={avatarConfig}
        lang={lang}
        onClose={() => setIsPersonalizeOpen(false)}
        onSave={onUpdateAvatarConfig}
      />

      {/* Save & Schedule Outfit Modal (with Today / Tomorrow / Mini Month Grid) */}
      {isSaveModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm safe-modal overflow-y-auto">
          <div className="w-full max-w-lg bg-[#FAF7F2] rounded-3xl shadow-2xl border border-[#C5A059]/40 overflow-hidden my-auto max-h-[92dvh] flex flex-col">
            <div className="px-5 py-4 bg-[#3C2F2F] text-white flex items-center justify-between shrink-0">
              <div>
                <h3 className="font-serif font-bold text-lg">{t.saveAndScheduleOutfit}</h3>
                <p className="text-[11px] text-[#F3DFB0]">{t.saveModalSubtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setIsSaveModalOpen(false)}
                className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white/80 hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSaveOutfitConfirm}
              className="p-5 space-y-4 overflow-y-auto flex-1"
            >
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
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8CFC4] bg-white"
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
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8CFC4] bg-white"
                  />
                </div>
              </div>

              {/* Public Lookbook Toggle */}
              <button
                type="button"
                onClick={() => setIsPublicLookbook((v) => !v)}
                className="w-full p-3 rounded-2xl bg-white border border-[#D8CFC4] flex items-center justify-between cursor-pointer"
              >
                <div className="flex items-center gap-2.5 text-left">
                  {isPublicLookbook ? (
                    <Globe className="w-4 h-4 text-[#B84A34]" />
                  ) : (
                    <Lock className="w-4 h-4 text-[#6B5E58]" />
                  )}
                  <div>
                    <p className="text-xs font-bold text-[#3C2F2F]">{t.showInPublicLookbook}</p>
                    <p className="text-[11px] text-[#6B5E58]">
                      {isPublicLookbook ? t.lookbookPublicDesc : t.lookbookPrivateDesc}
                    </p>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                    isPublicLookbook
                      ? 'bg-[#B84A34] text-white'
                      : 'bg-[#F3EDE3] text-[#6B5E58]'
                  }`}
                >
                  {isPublicLookbook ? 'Public' : 'Private'}
                </span>
              </button>

              {/* Schedule Date(s): Quick Pills + Interactive Mini Month Grid */}
              <div className="p-4 rounded-2xl bg-white border border-[#D8CFC4] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#3C2F2F] flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-[#B84A34]" />
                    <span>{t.scheduleDate}</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleScheduledDate(todayStr)}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold border transition cursor-pointer ${
                        scheduledDates.includes(todayStr)
                          ? 'bg-[#B84A34] text-white border-[#B84A34]'
                          : 'bg-[#FAF7F2] text-[#3C2F2F] border-[#D8CFC4]'
                      }`}
                    >
                      {t.todayLabel}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleScheduledDate(tomorrowStr)}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold border transition cursor-pointer ${
                        scheduledDates.includes(tomorrowStr)
                          ? 'bg-[#B84A34] text-white border-[#B84A34]'
                          : 'bg-[#FAF7F2] text-[#3C2F2F] border-[#D8CFC4]'
                      }`}
                    >
                      {t.tomorrowLabel}
                    </button>
                  </div>
                </div>

                {/* Mini Month Picker */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-[#3C2F2F]">
                    <button
                      type="button"
                      onClick={() => setPickerMonthDate(new Date(pYear, pMonth - 1, 1))}
                      className="w-8 h-8 rounded-lg border border-[#D8CFC4] flex items-center justify-center cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <span>
                      {pickerMonthDate.toLocaleDateString(lang, {
                        month: 'long',
                        year: 'numeric',
                      })}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPickerMonthDate(new Date(pYear, pMonth + 1, 1))}
                      className="w-8 h-8 rounded-lg border border-[#D8CFC4] flex items-center justify-center cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-[#6B5E58]">
                    {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, idx) => (
                      <span key={idx}>{d}</span>
                    ))}
                  </div>

                  <div className="grid grid-cols-7 gap-1">
                    {Array.from({ length: pFirstDay }).map((_, i) => (
                      <div key={`pad-${i}`} className="h-8" />
                    ))}
                    {Array.from({ length: pDaysInMonth }).map((_, i) => {
                      const day = i + 1;
                      const dStr = `${pYear}-${String(pMonth + 1).padStart(2, '0')}-${String(
                        day
                      ).padStart(2, '0')}`;
                      const picked = scheduledDates.includes(dStr);
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() => toggleScheduledDate(dStr)}
                          className={`h-8 rounded-lg text-xs font-bold transition cursor-pointer ${
                            picked
                              ? 'bg-[#B84A34] text-white shadow-xs'
                              : dStr === todayStr
                              ? 'border border-[#3C2F2F] text-[#3C2F2F] bg-[#FAF7F2]'
                              : 'hover:bg-[#F3EDE3] text-[#3C2F2F]'
                          }`}
                        >
                          {day}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {scheduledDates.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[#EAE2D8]">
                    {scheduledDates.map((d) => (
                      <span
                        key={d}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#3C2F2F] text-[#F3DFB0] text-[10px] font-bold"
                      >
                        {d}
                        <button
                          type="button"
                          onClick={() => toggleScheduledDate(d)}
                          className="hover:text-white cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsSaveModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#D8CFC4] text-xs font-bold text-[#3C2F2F] cursor-pointer min-h-[44px]"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2.5 rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer min-h-[44px] disabled:opacity-50"
                >
                  {isSaving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4" />
                  )}
                  <span>{t.saveOutfit}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
