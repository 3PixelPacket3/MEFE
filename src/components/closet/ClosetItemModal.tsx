import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Sparkles,
  Camera,
  Image as ImageIcon,
  Wand2,
  Scissors,
  Loader2,
  Check,
  Tag,
} from 'lucide-react';
import { ClothingCategory, ClosetItem } from '../../types';
import { translations, Language } from '../../i18n/translations';
import { CameraCaptureModal } from '../camera/CameraCaptureModal';
import {
  compressImageToWebP,
  removeImageBackgroundClient,
  uploadImageToStorage,
  deleteStorageFileByPath,
} from '../../utils/imageUtils';
import { autoTagClosetItem } from '../../services/geminiService';
import { isNativePlatform, pickNativePhoto } from '../../utils/platform';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSave: (item: ClosetItem, isEdit: boolean) => void;
  userId: string;
  lang: Language;
  initialItem?: ClosetItem | null;
}

const PRESET_PHOTOS: {
  name: string;
  category: ClothingCategory;
  url: string;
  colors: string[];
  tags: string[];
  useCases: string[];
  brand: string;
}[] = [
  {
    name: 'Cognac Leather Biker Jacket',
    category: 'outerwear',
    url: 'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=800&q=80',
    colors: ['cognac', 'brown'],
    tags: ['rebellious', 'bold', 'confident'],
    useCases: ['nightout', 'weekend'],
    brand: 'AllSaints',
  },
  {
    name: 'Sage Silk Midi Dress',
    category: 'dresses',
    url: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=800&q=80',
    colors: ['sage', 'green', 'olive'],
    tags: ['serene', 'radiant', 'harmonious'],
    useCases: ['dinner', 'event', 'brunch'],
    brand: 'Reformation',
  },
  {
    name: 'Crisp Cotton Poplin Shirt',
    category: 'tops',
    url: 'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?auto=format&fit=crop&w=800&q=80',
    colors: ['white', 'ivory'],
    tags: ['crisp', 'focused', 'sharp'],
    useCases: ['work', 'interview'],
    brand: 'COS',
  },
  {
    name: 'Structured Charcoal Tailored Shorts',
    category: 'bottoms',
    url: 'https://images.unsplash.com/photo-1582533561751-ef6f6ab93a2e?auto=format&fit=crop&w=800&q=80',
    colors: ['charcoal', 'black'],
    tags: ['modern', 'dynamic'],
    useCases: ['summer', 'city'],
    brand: 'Aritzia',
  },
  {
    name: 'Burgundy Suede Pointed Loafers',
    category: 'shoes',
    url: 'https://images.unsplash.com/photo-1533867617858-e7b97e060509?auto=format&fit=crop&w=800&q=80',
    colors: ['burgundy', 'wine'],
    tags: ['poised', 'grounded'],
    useCases: ['office', 'commute'],
    brand: 'M.Gemi',
  },
  {
    name: 'Amber Tortoise Sunglasses',
    category: 'accessories',
    url: 'https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=800&q=80',
    colors: ['amber', 'brown'],
    tags: ['mysterious', 'chic'],
    useCases: ['sunny', 'travel'],
    brand: 'Le Specs',
  },
];

export const ClosetItemModal: React.FC<Props> = ({
  isOpen,
  onClose,
  onSave,
  userId,
  lang,
  initialItem = null,
}) => {
  const isEditMode = Boolean(initialItem);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<ClothingCategory>('tops');
  const [imageUrl, setImageUrl] = useState('');
  const [transparentPngUrl, setTransparentPngUrl] = useState<string | null>(null);
  const [pendingBlob, setPendingBlob] = useState<Blob | null>(null);
  const [pendingTransparentBlob, setPendingTransparentBlob] = useState<Blob | null>(null);
  const [colorsInput, setColorsInput] = useState('');
  const [useCasesInput, setUseCasesInput] = useState('');
  const [emotionalTagsInput, setEmotionalTagsInput] = useState('');
  const [brand, setBrand] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');

  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isAutoTagging, setIsAutoTagging] = useState(false);
  const [isRemovingBg, setIsRemovingBg] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const t = translations[lang] || translations.en;

  useEffect(() => {
    if (!isOpen) return;
    if (initialItem) {
      setName(initialItem.name);
      setCategory(initialItem.category);
      setImageUrl(initialItem.imageUrl);
      setTransparentPngUrl(initialItem.transparentPngUrl || null);
      setColorsInput(initialItem.colors.join(', '));
      setUseCasesInput(initialItem.useCases.join(', '));
      setEmotionalTagsInput(initialItem.emotionalTags.join(', '));
      setBrand(initialItem.brand || '');
      setPurchasePrice(
        typeof initialItem.purchasePrice === 'number' ? String(initialItem.purchasePrice) : ''
      );
    } else {
      setName('');
      setCategory('tops');
      setImageUrl('');
      setTransparentPngUrl(null);
      setColorsInput('');
      setUseCasesInput('');
      setEmotionalTagsInput('');
      setBrand('');
      setPurchasePrice('');
    }
    setPendingBlob(null);
    setPendingTransparentBlob(null);
    setStatusNote(null);
  }, [isOpen, initialItem]);

  if (!isOpen) return null;

  const handleChooseFromCameraRoll = async () => {
    if (isNativePlatform()) {
      const nativeImg = await pickNativePhoto('PHOTOS');
      if (nativeImg) {
        const compressed = await compressImageToWebP(nativeImg, 1400, 0.82);
        setImageUrl(compressed.dataUrl);
        setPendingBlob(compressed.blob);
        setTransparentPngUrl(null);
        setStatusNote('Photo optimized to WebP.');
        return;
      }
    }
    fileInputRef.current?.click();
  };

  const handleDeviceFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToWebP(file, 1400, 0.82);
      setImageUrl(compressed.dataUrl);
      setPendingBlob(compressed.blob);
      setTransparentPngUrl(null);
      setStatusNote(`Compressed to WebP (${compressed.width}×${compressed.height})`);
    } catch {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const res = ev.target?.result as string;
        if (res) setImageUrl(res);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveBackground = async () => {
    if (!imageUrl) return;
    setIsRemovingBg(true);
    setStatusNote(null);
    try {
      const cutout = await removeImageBackgroundClient(imageUrl);
      setTransparentPngUrl(cutout.dataUrl);
      setPendingTransparentBlob(cutout.blob);
      setStatusNote('Transparent PNG cutout ready for Avatar Studio layering!');
    } catch {
      setStatusNote('Background removal unavailable for cross-origin URL. Upload from Camera Roll to generate a cutout.');
    } finally {
      setIsRemovingBg(false);
    }
  };

  const handleAiAutoTag = async () => {
    if (!imageUrl && !name) {
      setStatusNote('Add a photo or title first so MEFE AI can auto-tag it.');
      return;
    }
    setIsAutoTagging(true);
    setStatusNote(null);
    try {
      const result = await autoTagClosetItem(imageUrl, name);
      if (!name.trim()) setName(result.name);
      setCategory(result.category);
      setColorsInput(result.colors.join(', '));
      setUseCasesInput(result.useCases.join(', '));
      setEmotionalTagsInput(result.emotionalTags.join(', '));
      setStatusNote('AI Auto-Tag suggestions applied! Feel free to customize.');
    } finally {
      setIsAutoTagging(false);
    }
  };

  const selectPreset = (p: (typeof PRESET_PHOTOS)[0]) => {
    setName(p.name);
    setCategory(p.category);
    setImageUrl(p.url);
    setPendingBlob(null);
    setTransparentPngUrl(null);
    setColorsInput(p.colors.join(', '));
    setEmotionalTagsInput(p.tags.join(', '));
    setUseCasesInput(p.useCases.join(', '));
    setBrand(p.brand);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setIsSaving(true);

    try {
      const itemId = initialItem?.itemId || `item_${Date.now()}`;
      let finalImageUrl =
        imageUrl.trim() ||
        'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=800&q=80';
      let finalStoragePath = initialItem?.storagePath || null;

      // Upload newly captured/replaced WebP image to Firebase Storage
      if (pendingBlob) {
        const storagePath = `users/${userId}/closet/${itemId}_${Date.now()}.webp`;
        const uploaded = await uploadImageToStorage(pendingBlob, storagePath, finalImageUrl);
        if (initialItem?.storagePath && uploaded.storagePath && initialItem.storagePath !== uploaded.storagePath) {
          await deleteStorageFileByPath(initialItem.storagePath);
        }
        finalImageUrl = uploaded.downloadUrl;
        finalStoragePath = uploaded.storagePath;
      }

      let finalTransparentUrl = transparentPngUrl;
      let finalTransparentPath = initialItem?.transparentStoragePath || null;
      if (pendingTransparentBlob && transparentPngUrl) {
        const pngPath = `users/${userId}/closet/${itemId}_cutout_${Date.now()}.png`;
        const uploadedPng = await uploadImageToStorage(
          pendingTransparentBlob,
          pngPath,
          transparentPngUrl
        );
        if (
          initialItem?.transparentStoragePath &&
          uploadedPng.storagePath &&
          initialItem.transparentStoragePath !== uploadedPng.storagePath
        ) {
          await deleteStorageFileByPath(initialItem.transparentStoragePath);
        }
        finalTransparentUrl = uploadedPng.downloadUrl;
        finalTransparentPath = uploadedPng.storagePath;
      }

      const colors = colorsInput
        .split(',')
        .map((c) => c.trim().toLowerCase())
        .filter(Boolean);
      const useCases = useCasesInput
        .split(',')
        .map((u) => u.trim().toLowerCase())
        .filter(Boolean);
      const emotionalTags = emotionalTagsInput
        .split(',')
        .map((tag) => tag.trim().toLowerCase())
        .filter(Boolean);
      const parsedPrice = purchasePrice.trim() ? Number(purchasePrice) : null;

      const savedItem: ClosetItem = {
        itemId,
        userId,
        name: name.trim(),
        imageUrl: finalImageUrl,
        storagePath: finalStoragePath,
        transparentPngUrl: finalTransparentUrl,
        transparentStoragePath: finalTransparentPath,
        category,
        colors: colors.length > 0 ? colors : ['terracotta'],
        useCases: useCases.length > 0 ? useCases : ['casual', 'work'],
        emotionalTags: emotionalTags.length > 0 ? emotionalTags : ['confident'],
        brand: brand.trim() || undefined,
        purchasePrice: parsedPrice !== null && !Number.isNaN(parsedPrice) ? parsedPrice : null,
        wearCount: initialItem?.wearCount ?? 0,
        lastWornAt: initialItem?.lastWornAt ?? null,
        searchKeywords: [
          name.toLowerCase(),
          category,
          brand.toLowerCase(),
          ...colors,
          ...emotionalTags,
        ].filter(Boolean),
        createdAt: initialItem?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      onSave(savedItem, isEditMode);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm safe-modal overflow-y-auto">
      <div className="w-full max-w-xl bg-[#FAF7F2] rounded-3xl shadow-2xl border border-[#C5A059]/30 overflow-hidden my-auto max-h-[92dvh] flex flex-col animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="p-4 sm:p-5 bg-[#3C2F2F] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-[#B84A34] flex items-center justify-center text-white">
              <Sparkles className="w-4 h-4 text-[#F3DFB0]" />
            </span>
            <div>
              <h2 className="font-serif font-bold text-lg leading-tight">
                {isEditMode ? 'Edit Wardrobe Piece' : t.addNewItem}
              </h2>
              <p className="text-[11px] text-[#E6DDD0]">
                {isEditMode
                  ? 'Update photo, tags, background cutout, or details'
                  : 'WebP-optimized upload with AI Auto-Tag & Avatar cutout'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white/75 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
          {/* Quick Presets (Create Mode only) */}
          {!isEditMode && (
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-[#5C4D4D] block mb-2">
                Quick Atelier Presets (or upload your own below)
              </label>
              <div className="grid grid-cols-3 gap-2">
                {PRESET_PHOTOS.map((p, idx) => (
                  <button
                    type="button"
                    key={idx}
                    onClick={() => selectPreset(p)}
                    className={`group relative rounded-xl overflow-hidden aspect-video border transition text-left cursor-pointer ${
                      imageUrl === p.url
                        ? 'border-[#B84A34] ring-2 ring-[#B84A34]'
                        : 'border-[#E6DDD0] hover:border-[#C5A059]'
                    }`}
                  >
                    <img
                      src={p.url}
                      alt={p.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition"
                    />
                    <span className="absolute inset-0 bg-black/45 flex items-end p-1.5 text-[10px] text-white font-semibold truncate">
                      {p.name}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Photo Controls + Cutout + AI Auto-Tag */}
          <div className="p-4 rounded-2xl bg-white border border-[#E6DDD0] space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label className="text-xs font-bold uppercase tracking-wider text-[#3C2F2F]">
                Garment Photo
              </label>
              <button
                type="button"
                onClick={handleAiAutoTag}
                disabled={isAutoTagging}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#C5A059]/20 hover:bg-[#C5A059]/30 text-[#3C2F2F] text-xs font-bold transition cursor-pointer min-h-[36px]"
              >
                {isAutoTagging ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#B84A34]" />
                ) : (
                  <Wand2 className="w-3.5 h-3.5 text-[#B84A34]" />
                )}
                <span>{isAutoTagging ? 'Analyzing...' : 'AI Auto-Tag Prefill'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setIsCameraOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#B84A34] text-white hover:bg-[#9C3C29] text-xs font-bold transition shadow-xs cursor-pointer min-h-[44px]"
              >
                <Camera className="w-4 h-4" />
                <span>Take Photo</span>
              </button>

              <button
                type="button"
                onClick={handleChooseFromCameraRoll}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#D9CFC4] hover:border-[#C5A059] text-[#3C2F2F] text-xs font-bold transition cursor-pointer min-h-[44px]"
              >
                <ImageIcon className="w-4 h-4 text-[#B84A34]" />
                <span>Choose from Camera Roll</span>
              </button>

              {imageUrl && (
                <button
                  type="button"
                  onClick={handleRemoveBackground}
                  disabled={isRemovingBg}
                  className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#3C2F2F] text-[#F3DFB0] hover:bg-[#261E1D] text-xs font-bold transition cursor-pointer min-h-[44px] disabled:opacity-60"
                >
                  {isRemovingBg ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Scissors className="w-3.5 h-3.5" />
                  )}
                  <span>{transparentPngUrl ? 'Re-Cut Background' : 'Remove Background'}</span>
                </button>
              )}

              {/* No capture attribute so iOS/Android open Camera Roll gallery */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleDeviceFileUpload}
              />
            </div>

            <input
              type="url"
              value={imageUrl.startsWith('data:') ? '' : imageUrl}
              onChange={(e) => {
                setImageUrl(e.target.value);
                setPendingBlob(null);
              }}
              placeholder="Or paste an image URL (https://...)"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D9CFC4] bg-[#FAF7F2] text-sm text-[#3C2F2F] focus:border-[#B84A34] focus:outline-none"
            />

            {(imageUrl || transparentPngUrl) && (
              <div className="flex items-center gap-3 p-2.5 bg-[#FAF7F2] rounded-xl border border-[#E6DDD0]">
                <img
                  src={imageUrl}
                  alt="Garment preview"
                  className="w-16 h-16 rounded-xl object-cover border border-[#C5A059]/40"
                />
                {transparentPngUrl && (
                  <div className="relative">
                    <img
                      src={transparentPngUrl}
                      alt="Transparent cutout preview"
                      className="w-16 h-16 rounded-xl object-contain border border-[#C5A059] bg-[repeating-conic-gradient(#e5e0d8_0%_25%,#ffffff_0%_50%)] bg-[length:12px_12px]"
                    />
                    <span className="absolute -top-1.5 -right-1.5 px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-bold">
                      PNG
                    </span>
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-[#3C2F2F] flex items-center gap-1">
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    {transparentPngUrl ? 'Photo + Transparent Cutout Ready' : 'Photo Ready'}
                  </p>
                  <p className="text-[11px] text-[#7A6A6A] truncate">
                    {pendingBlob ? 'WebP optimized for Cloud Storage' : 'Linked image asset'}
                  </p>
                </div>
              </div>
            )}

            {statusNote && (
              <p className="text-xs font-semibold text-[#3C2F2F] bg-[#C5A059]/15 px-3 py-2 rounded-xl border border-[#C5A059]/30">
                {statusNote}
              </p>
            )}
          </div>

          {/* Item Name */}
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-[#5C4D4D] block mb-1">
              Item Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Terracotta Linen Double-Breasted Blazer"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D9CFC4] bg-white text-[#3C2F2F] focus:border-[#B84A34] focus:outline-none"
            />
          </div>

          {/* Category, Brand & Price */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-[#5C4D4D] block mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ClothingCategory)}
                className="w-full px-3 py-2.5 rounded-xl border border-[#D9CFC4] bg-white text-[#3C2F2F] focus:border-[#B84A34] focus:outline-none"
              >
                <option value="tops">{t.categoryTops}</option>
                <option value="bottoms">{t.categoryBottoms}</option>
                <option value="dresses">{t.categoryDresses}</option>
                <option value="outerwear">{t.categoryOuterwear}</option>
                <option value="shoes">{t.categoryShoes}</option>
                <option value="accessories">{t.categoryAccessories}</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-[#5C4D4D] block mb-1">
                Brand (Optional)
              </label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g., Sézane, COS"
                className="w-full px-3 py-2.5 rounded-xl border border-[#D9CFC4] bg-white text-[#3C2F2F] focus:border-[#B84A34] focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-[#5C4D4D] block mb-1">
                Price USD (Optional)
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={purchasePrice}
                onChange={(e) => setPurchasePrice(e.target.value)}
                placeholder="e.g., 185"
                className="w-full px-3 py-2.5 rounded-xl border border-[#D9CFC4] bg-white text-[#3C2F2F] focus:border-[#B84A34] focus:outline-none"
              />
            </div>
          </div>

          {/* Colors */}
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-[#5C4D4D] block mb-1">
              Colors (comma separated)
            </label>
            <input
              type="text"
              value={colorsInput}
              onChange={(e) => setColorsInput(e.target.value)}
              placeholder="terracotta, rust, cocoa"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D9CFC4] bg-white text-[#3C2F2F] focus:border-[#B84A34] focus:outline-none"
            />
          </div>

          {/* Occasions & Emotional Vibe */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-[#5C4D4D] block mb-1">
                Occasions / Use Cases
              </label>
              <input
                type="text"
                value={useCasesInput}
                onChange={(e) => setUseCasesInput(e.target.value)}
                placeholder="work, keynote, dinner"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D9CFC4] bg-white text-[#3C2F2F] focus:border-[#B84A34] focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-[#5C4D4D] block mb-1 flex items-center gap-1">
                <Tag className="w-3 h-3 text-[#E2725B]" /> Emotional Feelings
              </label>
              <input
                type="text"
                value={emotionalTagsInput}
                onChange={(e) => setEmotionalTagsInput(e.target.value)}
                placeholder="confident, grounded, poised"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D9CFC4] bg-white text-[#3C2F2F] focus:border-[#B84A34] focus:outline-none"
              />
            </div>
          </div>

          {/* Submit */}
          <div className="pt-4 border-t border-[#E6DDD0] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-[#5C4D4D] hover:bg-[#E6DDD0] transition min-h-[44px] cursor-pointer"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-6 py-2.5 rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-sm font-bold transition shadow-md min-h-[44px] cursor-pointer disabled:opacity-60 flex items-center gap-2"
            >
              {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{isEditMode ? 'Save Updates' : 'Save to My Closet'}</span>
            </button>
          </div>
        </form>
      </div>

      <CameraCaptureModal
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        onCapture={(imgData, blob) => {
          setImageUrl(imgData);
          if (blob) setPendingBlob(blob);
          setTransparentPngUrl(null);
        }}
        title="Snap Closet Piece"
      />
    </div>
  );
};
