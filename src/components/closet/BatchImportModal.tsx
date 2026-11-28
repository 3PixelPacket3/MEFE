import React, { useState, useRef } from 'react';
import {
  X,
  Images,
  Sparkles,
  Check,
  Loader2,
  Trash2,
  Plus,
} from 'lucide-react';
import {
  ClosetItem,
  ClothingCategory,
  CurrencyCode,
  GarmentCut,
} from '../../types';
import { compressImageToWebP, uploadImageToStorage } from '../../utils/imageUtils';
import { loadImageElement, removeSolidBackground } from '../../utils/canvasCutout';
import { isNativePlatform, pickMultipleNativePhotos } from '../../utils/platform';
import { translations, Language } from '../../i18n/translations';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSaveBatch: (items: ClosetItem[]) => Promise<void>;
  userId: string;
  currency: CurrencyCode;
  lang: Language;
}

interface DraftImportItem {
  id: string;
  name: string;
  category: ClothingCategory;
  garmentCut: GarmentCut;
  color: string;
  rawDataUrl: string;
  rawBlob: Blob;
  cutoutDataUrl: string | null;
  cutoutBlob: Blob | null;
  autoCleaned: boolean;
}

const CUTS_BY_CATEGORY: Record<ClothingCategory, GarmentCut[]> = {
  tops: ['t-shirt', 'long-sleeve', 'tank', 'cropped', 'hoodie'],
  outerwear: ['blazer', 'jacket', 'coat'],
  bottoms: ['pants', 'shorts', 'skirt'],
  dresses: ['midi-dress', 'mini-dress', 'maxi-dress'],
  shoes: ['boots', 'sneakers', 'heels'],
  accessories: ['bag', 'hat', 'sunglasses'],
};

const QUICK_COLORS = [
  'cream',
  'black',
  'terracotta',
  'cocoa',
  'camel',
  'white',
  'navy',
  'sage',
  'denim',
];

async function buildCleanCutoutBlob(dataUrl: string): Promise<{ dataUrl: string; blob: Blob } | null> {
  try {
    const img = await loadImageElement(dataUrl);
    const scale = Math.min(1, 800 / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, w, h);

    const cleaned = removeSolidBackground(canvas, {
      tolerance: 26,
      feather: 1,
      trim: true,
      knockoutEnclosedPureWhite: true,
    });

    const blob = await new Promise<Blob | null>((resolve) =>
      cleaned.toBlob((b) => resolve(b), 'image/webp', 0.9)
    );
    if (!blob) return null;
    const outUrl = await new Promise<string>((resolve) => {
      const r = new FileReader();
      r.onloadend = () => resolve(String(r.result));
      r.readAsDataURL(blob);
    });
    return { dataUrl: outUrl, blob };
  } catch {
    return null;
  }
}

export const BatchImportModal: React.FC<Props> = ({
  isOpen,
  onClose,
  onSaveBatch,
  userId,
  currency,
  lang,
}) => {
  const t = translations[lang] || translations.en;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [queue, setQueue] = useState<DraftImportItem[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [bulkOccasion, setBulkOccasion] = useState('everyday');
  const [bulkEmotion, setBulkEmotion] = useState('confident');
  const [bulkBrand, setBulkBrand] = useState('');

  const [isCleaning, setIsCleaning] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  if (!isOpen) return null;

  const activeDraft = queue[activeIdx] || null;

  const ingestDataUrls = async (sources: Array<{ nameHint: string; src: string | File }>) => {
    const remainingSlots = Math.max(0, 10 - queue.length);
    const slice = sources.slice(0, remainingSlots);
    const additions: DraftImportItem[] = [];

    for (let i = 0; i < slice.length; i++) {
      const entry = slice[i];
      const compressed = await compressImageToWebP(entry.src, 1400, 0.82);
      const cleanTitle = entry.nameHint
        .replace(/\.[^.]+$/, '')
        .replace(/[-_]+/g, ' ')
        .trim();

      additions.push({
        id: `draft_${Date.now()}_${i}`,
        name: cleanTitle ? cleanTitle.slice(0, 60) : `Wardrobe Piece ${queue.length + i + 1}`,
        category: 'tops',
        garmentCut: 't-shirt',
        color: 'cream',
        rawDataUrl: compressed.dataUrl,
        rawBlob: compressed.blob,
        cutoutDataUrl: null,
        cutoutBlob: null,
        autoCleaned: false,
      });
    }

    if (additions.length > 0) {
      setQueue((prev) => [...prev, ...additions]);
    }
  };

  const handleSelectPhotos = async () => {
    if (isNativePlatform()) {
      const nativePhotos = await pickMultipleNativePhotos(10 - queue.length);
      if (nativePhotos.length > 0) {
        await ingestDataUrls(
          nativePhotos.map((src, idx) => ({ nameHint: `Piece ${idx + 1}`, src }))
        );
        return;
      }
    }
    fileInputRef.current?.click();
  };

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = e.target.files ? Array.from(e.target.files) : [];
    if (files.length === 0) return;
    await ingestDataUrls(files.map((file) => ({ nameHint: file.name, src: file })));
    e.target.value = '';
  };

  const updateActiveDraft = (patch: Partial<DraftImportItem>) => {
    setQueue((prev) =>
      prev.map((item, idx) => (idx === activeIdx ? { ...item, ...patch } : item))
    );
  };

  const handleAutoCleanCurrent = async () => {
    if (!activeDraft) return;
    setIsCleaning(true);
    try {
      const res = await buildCleanCutoutBlob(activeDraft.rawDataUrl);
      if (res) {
        updateActiveDraft({
          cutoutDataUrl: res.dataUrl,
          cutoutBlob: res.blob,
          autoCleaned: true,
        });
      }
    } finally {
      setIsCleaning(false);
    }
  };

  const handleAutoCleanAll = async () => {
    if (queue.length === 0) return;
    setIsCleaning(true);
    try {
      const nextQueue = [...queue];
      for (let i = 0; i < nextQueue.length; i++) {
        if (!nextQueue[i].autoCleaned) {
          const res = await buildCleanCutoutBlob(nextQueue[i].rawDataUrl);
          if (res) {
            nextQueue[i] = {
              ...nextQueue[i],
              cutoutDataUrl: res.dataUrl,
              cutoutBlob: res.blob,
              autoCleaned: true,
            };
          }
        }
      }
      setQueue(nextQueue);
    } finally {
      setIsCleaning(false);
    }
  };

  const removeDraftAt = (idx: number) => {
    setQueue((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      if (activeIdx >= next.length) {
        setActiveIdx(Math.max(0, next.length - 1));
      }
      return next;
    });
  };

  const handleSaveAll = async () => {
    if (queue.length === 0) return;
    setIsUploading(true);
    setUploadProgress(5);

    try {
      const savedItems: ClosetItem[] = [];
      const now = new Date().toISOString();

      for (let i = 0; i < queue.length; i++) {
        const d = queue[i];
        const itemId = `item_${Date.now()}_${i}`;

        const rawPath = `users/${userId}/closet/${itemId}.webp`;
        const upRaw = await uploadImageToStorage(d.rawBlob, rawPath, d.rawDataUrl);

        let finalCutoutUrl: string | null = d.cutoutDataUrl;
        let finalCutoutPath: string | null = null;
        if (d.cutoutBlob && d.cutoutDataUrl) {
          const cutPath = `users/${userId}/closet/${itemId}_cutout.webp`;
          const upCut = await uploadImageToStorage(d.cutoutBlob, cutPath, d.cutoutDataUrl);
          finalCutoutUrl = upCut.downloadUrl;
          finalCutoutPath = upCut.storagePath;
        }

        const occasions = bulkOccasion
          .split(',')
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean);
        const emotions = bulkEmotion
          .split(',')
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean);

        savedItems.push({
          itemId,
          userId,
          name: d.name.trim() || `Piece ${i + 1}`,
          imageUrl: upRaw.downloadUrl,
          storagePath: upRaw.storagePath,
          transparentPngUrl: finalCutoutUrl,
          transparentStoragePath: finalCutoutPath,
          category: d.category,
          garmentCut: d.garmentCut,
          fitMode: 'photo_pin',
          colors: [d.color],
          useCases: occasions.length > 0 ? occasions : ['everyday'],
          emotionalTags: emotions.length > 0 ? emotions : ['confident'],
          brand: bulkBrand.trim() || null,
          purchasePrice: null,
          currency,
          wearCount: 0,
          lastWornAt: null,
          searchKeywords: [
            d.name.toLowerCase(),
            d.category,
            d.garmentCut,
            d.color,
            bulkBrand.toLowerCase(),
            ...occasions,
            ...emotions,
          ].filter(Boolean),
          createdAt: now,
          updatedAt: now,
        });

        setUploadProgress(Math.round(((i + 1) / queue.length) * 100));
      }

      await onSaveBatch(savedItems);
      setQueue([]);
      setActiveIdx(0);
      onClose();
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Batch Multi-Photo Closet Import"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm safe-modal overflow-y-auto"
    >
      <div className="w-full max-w-3xl bg-[#FAF7F2] rounded-3xl shadow-2xl border border-[#C5A059]/40 overflow-hidden my-auto max-h-[92dvh] flex flex-col">
        {/* Header */}
        <div className="p-4 sm:p-5 bg-[#3C2F2F] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#C5A059] text-[#3C2F2F] flex items-center justify-center">
              <Images className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-serif font-bold text-base sm:text-lg">
                Batch Import (Up to 10 Pieces)
              </h2>
              <p className="text-[11px] text-[#F3DFB0]">
                Select multiple photos, auto-clean studio backdrops, and save in one tap.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white/80 hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={handleFilesSelected}
          />

          {/* Bulk Defaults Strip */}
          <div className="p-4 rounded-2xl bg-white border border-[#EAE2D8] grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#6B5E58] block mb-1">
                Bulk Default Occasion
              </label>
              <input
                type="text"
                value={bulkOccasion}
                onChange={(e) => setBulkOccasion(e.target.value)}
                placeholder="everyday, work, weekend"
                className="w-full px-3 py-2 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8]"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#6B5E58] block mb-1">
                Bulk Feeling Tag
              </label>
              <input
                type="text"
                value={bulkEmotion}
                onChange={(e) => setBulkEmotion(e.target.value)}
                placeholder="confident, grounded"
                className="w-full px-3 py-2 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8]"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#6B5E58] block mb-1">
                Shared Brand (Optional)
              </label>
              <input
                type="text"
                value={bulkBrand}
                onChange={(e) => setBulkBrand(e.target.value)}
                placeholder="e.g. COS, Sézane"
                className="w-full px-3 py-2 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8]"
              />
            </div>
          </div>

          {queue.length === 0 ? (
            <div className="p-10 rounded-3xl bg-white border-2 border-dashed border-[#C5A059]/60 text-center space-y-3">
              <Images className="w-10 h-10 mx-auto text-[#B84A34]" />
              <h3 className="font-serif font-bold text-lg text-[#3C2F2F]">
                Select Up to 10 Garment Photos
              </h3>
              <p className="text-xs text-[#6B5E58] max-w-md mx-auto">
                Import an entire capsule haul at once from your Camera Roll, apply transparent
                studio cutouts, and tag categories quickly.
              </p>
              <button
                type="button"
                onClick={handleSelectPhotos}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold shadow-md cursor-pointer min-h-[44px]"
              >
                <Plus className="w-4 h-4" />
                <span>Choose Photos (Max 10)</span>
              </button>
            </div>
          ) : (
            <>
              {/* Stepped Queue Thumbnail Strip */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-bold text-[#3C2F2F]">
                    Queue ({queue.length} / 10 pieces)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isCleaning}
                      onClick={handleAutoCleanAll}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#3C2F2F] text-[#F3DFB0] text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {isCleaning ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5 text-[#C5A059]" />
                      )}
                      <span>Auto-Clean All Backdrops</span>
                    </button>
                    {queue.length < 10 && (
                      <button
                        type="button"
                        onClick={handleSelectPhotos}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-[#D8CFC4] text-xs font-bold text-[#3C2F2F] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add More
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {queue.map((item, idx) => (
                    <div key={item.id} className="relative shrink-0">
                      <button
                        type="button"
                        onClick={() => setActiveIdx(idx)}
                        className={`w-16 h-20 rounded-2xl border overflow-hidden p-1 bg-white flex items-center justify-center cursor-pointer ${
                          idx === activeIdx
                            ? 'border-[#B84A34] ring-2 ring-[#B84A34]'
                            : 'border-[#D8CFC4]'
                        }`}
                      >
                        <img
                          src={item.cutoutDataUrl || item.rawDataUrl}
                          alt={item.name}
                          className="w-full h-full object-contain"
                        />
                      </button>
                      {item.autoCleaned && (
                        <span className="absolute bottom-1 left-1 w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center">
                          <Check className="w-2.5 h-2.5" />
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => removeDraftAt(idx)}
                        aria-label="Remove queued photo"
                        className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-700 text-white flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Per-Item Quick Editor */}
              {activeDraft && (
                <div className="p-4 rounded-3xl bg-white border border-[#EAE2D8] grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-4 items-start">
                  <div className="space-y-2">
                    <div className="w-full aspect-[4/5] rounded-2xl bg-[#F3EDE3]/60 border border-[#D8CFC4] p-2 flex items-center justify-center overflow-hidden">
                      <img
                        src={activeDraft.cutoutDataUrl || activeDraft.rawDataUrl}
                        alt={activeDraft.name}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={isCleaning}
                      onClick={handleAutoCleanCurrent}
                      className="w-full py-2 rounded-xl bg-[#FAF7F2] border border-[#D8CFC4] hover:border-[#3C2F2F] text-xs font-bold text-[#3C2F2F] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#B84A34]" />
                      <span>
                        {activeDraft.autoCleaned ? 'Backdrop Cleaned ✓' : t.autoCleanBackdrop}
                      </span>
                    </button>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="text-xs font-bold text-[#3C2F2F] block mb-1">
                        Piece Name ({activeIdx + 1} of {queue.length})
                      </label>
                      <input
                        type="text"
                        value={activeDraft.name}
                        onChange={(e) => updateActiveDraft({ name: e.target.value })}
                        className="w-full px-3.5 py-2 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8]"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-bold text-[#3C2F2F] block mb-1">
                          Category
                        </label>
                        <select
                          value={activeDraft.category}
                          onChange={(e) => {
                            const nextCat = e.target.value as ClothingCategory;
                            updateActiveDraft({
                              category: nextCat,
                              garmentCut: CUTS_BY_CATEGORY[nextCat][0],
                            });
                          }}
                          className="w-full px-3 py-2 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8]"
                        >
                          <option value="tops">{t.categoryTops}</option>
                          <option value="outerwear">{t.categoryOuterwear}</option>
                          <option value="bottoms">{t.categoryBottoms}</option>
                          <option value="dresses">{t.categoryDresses}</option>
                          <option value="shoes">{t.categoryShoes}</option>
                          <option value="accessories">{t.categoryAccessories}</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-xs font-bold text-[#3C2F2F] block mb-1">
                          Garment Cut
                        </label>
                        <select
                          value={activeDraft.garmentCut}
                          onChange={(e) =>
                            updateActiveDraft({ garmentCut: e.target.value as GarmentCut })
                          }
                          className="w-full px-3 py-2 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8] capitalize"
                        >
                          {CUTS_BY_CATEGORY[activeDraft.category].map((cut) => (
                            <option key={cut} value={cut}>
                              {cut.replace('-', ' ')}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-[#3C2F2F] block mb-1.5">
                        Primary Color Chip
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {QUICK_COLORS.map((col) => (
                          <button
                            key={col}
                            type="button"
                            onClick={() => updateActiveDraft({ color: col })}
                            className={`px-3 py-1 rounded-full text-xs font-bold capitalize border transition cursor-pointer ${
                              activeDraft.color === col
                                ? 'bg-[#B84A34] text-white border-[#B84A34]'
                                : 'bg-[#FAF7F2] text-[#3C2F2F] border-[#D8CFC4]'
                            }`}
                          >
                            {col}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={() => removeDraftAt(activeIdx)}
                        className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove from batch
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {/* Upload Progress Bar */}
          {isUploading && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-bold text-[#3C2F2F]">
                <span>Uploading compressed WebP wardrobe assets…</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-[#E6DDD0] overflow-hidden">
                <div
                  className="h-full bg-[#B84A34] transition-all duration-200"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-white border-t border-[#EAE2D8] flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            disabled={isUploading}
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-[#D8CFC4] text-xs font-bold text-[#3C2F2F] cursor-pointer min-h-[44px]"
          >
            {t.cancel}
          </button>
          <button
            type="button"
            disabled={queue.length === 0 || isUploading}
            onClick={handleSaveAll}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold shadow-md cursor-pointer min-h-[44px] disabled:opacity-50"
          >
            {isUploading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Check className="w-4 h-4" />
            )}
            <span>
              Save All {queue.length} Piece{queue.length === 1 ? '' : 's'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
