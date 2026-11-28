import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Camera,
  Image as ImageIcon,
  Scissors,
  Loader2,
  Check,
  Tag,
} from 'lucide-react';
import { ClothingCategory, ClosetItem, CurrencyCode, FitMode, GarmentCut } from '../../types';
import { translations, Language } from '../../i18n/translations';
import { CameraCaptureModal } from '../camera/CameraCaptureModal';
import {
  compressImageToWebP,
  removeImageBackgroundClient,
  uploadImageToStorage,
  deleteStorageFileByPath,
} from '../../utils/imageUtils';
import { isNativePlatform, pickNativePhoto } from '../../utils/platform';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSave: (item: ClosetItem, isEdit: boolean) => void;
  userId: string;
  currency: CurrencyCode;
  lang: Language;
  initialItem?: ClosetItem | null;
}

const CUTS_BY_CATEGORY: Record<ClothingCategory, GarmentCut[]> = {
  tops: ['t-shirt', 'long-sleeve', 'tank', 'cropped', 'hoodie'],
  outerwear: ['jacket', 'blazer', 'coat'],
  bottoms: ['pants', 'shorts', 'skirt'],
  dresses: ['mini-dress', 'midi-dress', 'maxi-dress'],
  shoes: ['sneakers', 'boots', 'heels'],
  accessories: ['hat', 'sunglasses', 'bag'],
};

export const ClosetItemModal: React.FC<Props> = ({
  isOpen,
  onClose,
  onSave,
  userId,
  currency,
  lang,
  initialItem = null,
}) => {
  const isEditMode = Boolean(initialItem);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<ClothingCategory>('tops');
  const [garmentCut, setGarmentCut] = useState<GarmentCut>('t-shirt');
  const [fitMode, setFitMode] = useState<FitMode>('photo_pin');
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
      setGarmentCut(initialItem.garmentCut || CUTS_BY_CATEGORY[initialItem.category][0]);
      setFitMode(initialItem.fitMode || 'photo_pin');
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
      setGarmentCut('t-shirt');
      setFitMode('photo_pin');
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

  const handleCategoryChange = (nextCat: ClothingCategory) => {
    setCategory(nextCat);
    if (!CUTS_BY_CATEGORY[nextCat].includes(garmentCut)) {
      setGarmentCut(CUTS_BY_CATEGORY[nextCat][0]);
    }
  };

  const handleChooseFromCameraRoll = async () => {
    if (isNativePlatform()) {
      const nativeImg = await pickNativePhoto('PHOTOS');
      if (nativeImg) {
        const compressed = await compressImageToWebP(nativeImg, 1400, 0.82);
        setImageUrl(compressed.dataUrl);
        setPendingBlob(compressed.blob);
        setTransparentPngUrl(null);
        setStatusNote('Photo optimized and ready.');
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
      setStatusNote('Photo ready.');
    } catch {
      const reader = new FileReader();
      reader.onload = (ev) => {
        if (ev.target?.result) setImageUrl(String(ev.target.result));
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
      setStatusNote('Transparent cutout ready for Outfit Studio layering.');
    } catch {
      setStatusNote('Cutout works best on photos uploaded from Camera or Camera Roll.');
    } finally {
      setIsRemovingBg(false);
    }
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

      if (pendingBlob) {
        const storagePath = `users/${userId}/closet/${itemId}_${Date.now()}.webp`;
        const uploaded = await uploadImageToStorage(pendingBlob, storagePath, finalImageUrl);
        if (
          initialItem?.storagePath &&
          uploaded.storagePath &&
          initialItem.storagePath !== uploaded.storagePath
        ) {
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
      const now = new Date().toISOString();

      const savedItem: ClosetItem = {
        itemId,
        userId,
        name: name.trim(),
        imageUrl: finalImageUrl,
        storagePath: finalStoragePath,
        transparentPngUrl: finalTransparentUrl,
        transparentStoragePath: finalTransparentPath,
        category,
        garmentCut,
        fitMode,
        colors: colors.length > 0 ? colors : ['neutral'],
        useCases: useCases.length > 0 ? useCases : ['everyday'],
        emotionalTags: emotionalTags.length > 0 ? emotionalTags : ['confident'],
        brand: brand.trim() || null,
        purchasePrice: parsedPrice !== null && !Number.isNaN(parsedPrice) ? parsedPrice : null,
        currency: initialItem?.currency || currency,
        wearCount: initialItem?.wearCount ?? 0,
        lastWornAt: initialItem?.lastWornAt ?? null,
        searchKeywords: [
          name.toLowerCase(),
          category,
          garmentCut,
          brand.toLowerCase(),
          ...colors,
          ...emotionalTags,
        ].filter(Boolean),
        createdAt: initialItem?.createdAt || now,
        updatedAt: now,
      };

      onSave(savedItem, isEditMode);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm safe-modal overflow-y-auto">
      <div className="w-full max-w-xl bg-[#FAF7F2] rounded-3xl shadow-2xl border border-[#EAE2D8] overflow-hidden my-auto max-h-[92dvh] flex flex-col">
        <div className="p-4 sm:p-5 bg-[#3C2F2F] text-white flex items-center justify-between shrink-0">
          <div>
            <h2 className="font-serif font-bold text-lg leading-tight">
              {isEditMode ? 'Edit Wardrobe Piece' : t.addNewItem}
            </h2>
            <p className="text-xs text-[#E6DDD0]">
              Add photo, garment cut, colors, occasions, and cost-per-wear details
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
          {/* Photo Controls */}
          <div className="p-4 rounded-2xl bg-white border border-[#EAE2D8] space-y-3">
            <label className="text-xs font-bold uppercase tracking-wider text-[#3C2F2F] block">
              Garment Photo
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setIsCameraOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#B84A34] text-white hover:bg-[#9C3C29] text-xs font-bold transition cursor-pointer min-h-[44px]"
              >
                <Camera className="w-4 h-4" />
                <span>Take Photo</span>
              </button>

              <button
                type="button"
                onClick={handleChooseFromCameraRoll}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#D8CFC4] hover:border-[#3C2F2F] text-[#3C2F2F] text-xs font-bold transition cursor-pointer min-h-[44px]"
              >
                <ImageIcon className="w-4 h-4 text-[#B84A34]" />
                <span>Choose from Camera Roll</span>
              </button>

              {imageUrl && (
                <button
                  type="button"
                  onClick={handleRemoveBackground}
                  disabled={isRemovingBg}
                  className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#3C2F2F] text-white hover:bg-[#261E1D] text-xs font-bold transition cursor-pointer min-h-[44px] disabled:opacity-60"
                >
                  {isRemovingBg ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Scissors className="w-3.5 h-3.5" />
                  )}
                  <span>{transparentPngUrl ? 'Re-Cut Background' : 'Remove Background'}</span>
                </button>
              )}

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
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8] text-[#3C2F2F]"
            />

            {(imageUrl || transparentPngUrl) && (
              <div className="flex items-center gap-3 p-2.5 bg-[#FAF7F2] rounded-xl border border-[#EAE2D8]">
                <img
                  src={imageUrl}
                  alt="Garment preview"
                  className="w-16 h-16 rounded-xl object-cover border border-[#EAE2D8]"
                />
                {transparentPngUrl && (
                  <img
                    src={transparentPngUrl}
                    alt="Transparent cutout"
                    className="w-16 h-16 rounded-xl object-contain border border-[#C5A059] bg-white"
                  />
                )}
                <p className="text-xs font-bold text-[#3C2F2F] flex items-center gap-1">
                  <Check className="w-4 h-4 text-emerald-700" />
                  {transparentPngUrl ? 'Photo & Cutout Ready' : 'Photo Ready'}
                </p>
              </div>
            )}

            {statusNote && (
              <p className="text-xs font-semibold text-[#3C2F2F] bg-[#FAF7F2] px-3 py-2 rounded-xl border border-[#EAE2D8]">
                {statusNote}
              </p>
            )}
          </div>

          <div>
            <label className="text-xs font-bold text-[#3C2F2F] block mb-1">Item Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Terracotta Linen Tailored Blazer"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8] text-[#3C2F2F]"
            />
          </div>

          {/* Category, Garment Cut, Fit Mode */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-bold text-[#3C2F2F] block mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value as ClothingCategory)}
                className="w-full px-3 py-2.5 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8] text-[#3C2F2F]"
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
              <label className="text-xs font-bold text-[#3C2F2F] block mb-1">Garment Cut</label>
              <select
                value={garmentCut}
                onChange={(e) => setGarmentCut(e.target.value as GarmentCut)}
                className="w-full px-3 py-2.5 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8] text-[#3C2F2F] capitalize"
              >
                {CUTS_BY_CATEGORY[category].map((cut) => (
                  <option key={cut} value={cut}>
                    {cut.replace('-', ' ')}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-[#3C2F2F] block mb-1">Studio Fit Mode</label>
              <select
                value={fitMode}
                onChange={(e) => setFitMode(e.target.value as FitMode)}
                className="w-full px-3 py-2.5 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8] text-[#3C2F2F]"
              >
                <option value="photo_pin">Photo Layer</option>
                <option value="3d_shell">Silhouette Shell</option>
              </select>
            </div>
          </div>

          {/* Brand & Purchase Price */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-[#3C2F2F] block mb-1">Brand (Optional)</label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g., Sézane, COS"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8] text-[#3C2F2F]"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-[#3C2F2F] block mb-1">
                Purchase Price ({currency}, Optional)
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={purchasePrice}
                onChange={(e) => setPurchasePrice(e.target.value)}
                placeholder="Powers Cost-Per-Wear"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8] text-[#3C2F2F]"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-[#3C2F2F] block mb-1">
              Colors (comma separated)
            </label>
            <input
              type="text"
              value={colorsInput}
              onChange={(e) => setColorsInput(e.target.value)}
              placeholder="terracotta, rust, cocoa"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8] text-[#3C2F2F]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-[#3C2F2F] block mb-1">Occasions</label>
              <input
                type="text"
                value={useCasesInput}
                onChange={(e) => setUseCasesInput(e.target.value)}
                placeholder="work, dinner, weekend"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8] text-[#3C2F2F]"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-[#3C2F2F] block mb-1 flex items-center gap-1">
                <Tag className="w-3 h-3 text-[#B84A34]" /> How It Makes You Feel
              </label>
              <input
                type="text"
                value={emotionalTagsInput}
                onChange={(e) => setEmotionalTagsInput(e.target.value)}
                placeholder="confident, grounded, cozy"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8] text-[#3C2F2F]"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-[#EAE2D8] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-[#6B5E58] hover:bg-[#EAE2D8] transition min-h-[44px] cursor-pointer"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-6 py-2.5 rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold transition shadow-md min-h-[44px] cursor-pointer disabled:opacity-60 flex items-center gap-2"
            >
              {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{isEditMode ? 'Save Changes' : 'Save to Closet'}</span>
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
