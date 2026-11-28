import React, { useState, useEffect, useRef } from 'react';
import {
  Check,
  ArrowRight,
  ArrowLeft,
  Camera,
  Image as ImageIcon,
  Lock,
  Globe,
  Bell,
  Loader2,
  User as UserIcon,
  Shirt,
} from 'lucide-react';
import { User, ClosetItem, ClothingCategory } from '../../types';
import { storage, USERNAME_REGEX } from '../../services/storageService';
import { compressImageToWebP, uploadImageToStorage } from '../../utils/imageUtils';
import { ImageCropModal } from '../common/ImageCropModal';
import { CameraCaptureModal } from '../camera/CameraCaptureModal';
import { MefeSymbol } from '../MefeSymbol';

interface Props {
  user: User;
  onComplete: (updatedUser: User, firstItem?: ClosetItem) => void;
}

const STYLE_VIBE_OPTIONS = [
  'minimalist',
  'earthy',
  'tailored',
  'vintage',
  'editorial',
  'streetwear',
  'romantic',
  'cozy',
  'monochrome',
  'bold-color',
  'classic',
  'bohemian',
];

export const OnboardingFlow: React.FC<Props> = ({ user, onComplete }) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: Handle, Display Name, Photo, Style Vibes
  const [username, setUsername] = useState(
    user.username ||
      user.email
        .split('@')[0]
        .toLowerCase()
        .replace(/[^a-z0-9_.]/g, '')
        .slice(0, 20)
  );
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'taken' | 'invalid'>('idle');
  const [displayName, setDisplayName] = useState(user.displayName);
  const [photoPreview, setPhotoPreview] = useState<string | null>(user.photoURL);
  const [photoBlob, setPhotoBlob] = useState<Blob | null>(null);
  const [styleVibes, setStyleVibes] = useState<string[]>(user.styleVibes || []);
  const [isCropOpen, setIsCropOpen] = useState(false);

  // Step 2: Optional First Closet Item
  const [itemName, setItemName] = useState('');
  const [itemCategory, setItemCategory] = useState<ClothingCategory>('tops');
  const [itemPhoto, setItemPhoto] = useState('');
  const [itemBlob, setItemBlob] = useState<Blob | null>(null);
  const [isItemCameraOpen, setIsItemCameraOpen] = useState(false);
  const itemRollRef = useRef<HTMLInputElement>(null);

  // Step 3: Privacy & Daily Mood Reminder
  const [isPrivateAccount, setIsPrivateAccount] = useState(user.settings.privacy.isPrivateAccount);
  const [dailyReminderEnabled, setDailyReminderEnabled] = useState(
    user.settings.notifications.dailyMoodReminderEnabled
  );
  const [dailyReminderTime, setDailyReminderTime] = useState(
    user.settings.notifications.dailyMoodReminderTime || '20:00'
  );

  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const lower = username.trim().toLowerCase().replace(/^@/, '');
    if (!USERNAME_REGEX.test(lower)) {
      setUsernameStatus('invalid');
      return;
    }
    setUsernameStatus('checking');
    const timer = setTimeout(async () => {
      const ok = await storage.isUsernameAvailable(lower, user.uid);
      setUsernameStatus(ok ? 'available' : 'taken');
    }, 250);
    return () => clearTimeout(timer);
  }, [username, user.uid]);

  const toggleVibe = (vibe: string) => {
    setStyleVibes((prev) =>
      prev.includes(vibe)
        ? prev.filter((v) => v !== vibe)
        : prev.length < 6
        ? [...prev, vibe]
        : prev
    );
  };

  const handleStep1Next = () => {
    setError(null);
    if (usernameStatus !== 'available') {
      setError('Please choose an available @username (3–24 chars, letters, numbers, _ or .).');
      return;
    }
    if (displayName.trim().length < 2) {
      setError('Display name must be at least 2 characters.');
      return;
    }
    if (styleVibes.length < 3) {
      setError('Select at least 3 style vibes to personalize your profile.');
      return;
    }
    setStep(2);
  };

  const handleItemRollUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageToWebP(file, 1400, 0.82);
    setItemPhoto(compressed.dataUrl);
    setItemBlob(compressed.blob);
  };

  const handleFinishOnboarding = async () => {
    setIsSaving(true);
    setError(null);
    try {
      let finalPhotoUrl = photoPreview;
      if (photoBlob && photoPreview) {
        const up = await uploadImageToStorage(
          photoBlob,
          `users/${user.uid}/profile/avatar_${Date.now()}.webp`,
          photoPreview
        );
        finalPhotoUrl = up.downloadUrl;
      }

      const claimedUser = await storage.claimOrChangeUsername(user, username);
      const updatedUser = storage.updateUserProfile({
        ...claimedUser,
        displayName: displayName.trim(),
        photoURL: finalPhotoUrl,
        styleVibes,
        onboardingCompleted: true,
        settings: {
          ...claimedUser.settings,
          privacy: {
            ...claimedUser.settings.privacy,
            isPrivateAccount,
            defaultPostVisibility: isPrivateAccount ? 'followers' : 'everyone',
          },
          notifications: {
            ...claimedUser.settings.notifications,
            dailyMoodReminderEnabled: dailyReminderEnabled,
            dailyMoodReminderTime: dailyReminderTime,
          },
        },
      });

      let firstItem: ClosetItem | undefined;
      if (itemName.trim() && itemPhoto) {
        const itemId = `item_${Date.now()}`;
        let itemUrl = itemPhoto;
        let storagePath: string | null = null;
        if (itemBlob) {
          const up = await uploadImageToStorage(
            itemBlob,
            `users/${user.uid}/closet/${itemId}.webp`,
            itemPhoto
          );
          itemUrl = up.downloadUrl;
          storagePath = up.storagePath;
        }
        const now = new Date().toISOString();
        firstItem = {
          itemId,
          userId: user.uid,
          name: itemName.trim(),
          imageUrl: itemUrl,
          storagePath,
          transparentPngUrl: null,
          category: itemCategory,
          garmentCut: itemCategory === 'bottoms' ? 'pants' : itemCategory === 'shoes' ? 'boots' : 't-shirt',
          fitMode: 'photo_pin',
          colors: ['neutral'],
          useCases: ['everyday'],
          emotionalTags: styleVibes.slice(0, 2),
          brand: null,
          purchasePrice: null,
          currency: updatedUser.settings.appearance.currency,
          wearCount: 0,
          lastWornAt: null,
          searchKeywords: [itemName.trim().toLowerCase(), itemCategory],
          createdAt: now,
          updatedAt: now,
        };
        storage.addClosetItem(firstItem);
      }

      onComplete(updatedUser, firstItem);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not complete setup.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#FAF7F2] text-[#3C2F2F] flex flex-col items-center justify-center p-4 sm:p-8 safe-pt safe-pb">
      <div className="w-full max-w-xl bg-white rounded-3xl border border-[#EAE2D8] shadow-xl overflow-hidden">
        {/* Top Progress Header */}
        <div className="p-6 bg-[#3C2F2F] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl overflow-hidden border border-[#C5A059] bg-[#FAF7F2]">
              <MefeSymbol className="w-full h-full" variant="logo" />
            </div>
            <div>
              <h1 className="font-serif font-bold text-lg leading-tight">Welcome to MEFE</h1>
              <p className="text-xs text-[#E6DDD0]">Step {step} of 3 — Personalize your space</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {[1, 2, 3].map((s) => (
              <span
                key={s}
                className={`h-2 rounded-full transition-all ${
                  s === step ? 'w-7 bg-[#C5A059]' : s < step ? 'w-2.5 bg-emerald-400' : 'w-2.5 bg-white/30'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="p-6 space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 text-xs font-semibold">
              {error}
            </div>
          )}

          {/* STEP 1: Handle, Display Name, Profile Photo, Style Vibes */}
          {step === 1 && (
            <div className="space-y-5">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => setIsCropOpen(true)}
                  className="relative w-20 h-20 rounded-full bg-[#F3EDE3] border-2 border-[#C5A059] overflow-hidden flex items-center justify-center shrink-0 cursor-pointer group"
                >
                  {photoPreview ? (
                    <img src={photoPreview} alt="Avatar" className="w-full h-full object-cover" />
                  ) : (
                    <UserIcon className="w-8 h-8 text-[#6B5E58]" />
                  )}
                  <span className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-[10px] font-bold transition">
                    Upload
                  </span>
                </button>
                <div>
                  <h2 className="font-serif font-bold text-base text-[#3C2F2F]">Profile Identity</h2>
                  <p className="text-xs text-[#6B5E58] mb-2">
                    Claim your unique @handle and optional profile photo.
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsCropOpen(true)}
                    className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#D8CFC4] hover:border-[#3C2F2F] text-xs font-bold text-[#3C2F2F] cursor-pointer"
                  >
                    {photoPreview ? 'Change Photo' : 'Upload & Crop Photo'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-[#3C2F2F] mb-1">
                    Username (@handle) *
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-[#6B5E58]">
                      @
                    </span>
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value.replace(/\s+/g, ''))}
                      placeholder="your_handle"
                      className="w-full pl-8 pr-3 py-2.5 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8] text-[#3C2F2F]"
                    />
                  </div>
                  <p className="mt-1 text-[11px] font-semibold">
                    {usernameStatus === 'available' && (
                      <span className="text-emerald-700">✓ @{username.toLowerCase()} is available</span>
                    )}
                    {usernameStatus === 'taken' && (
                      <span className="text-rose-700">This handle is already taken</span>
                    )}
                    {usernameStatus === 'invalid' && (
                      <span className="text-[#6B5E58]">3–24 chars: letters, numbers, _ or .</span>
                    )}
                    {usernameStatus === 'checking' && (
                      <span className="text-[#6B5E58]">Checking availability...</span>
                    )}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#3C2F2F] mb-1">
                    Display Name *
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your Name"
                    maxLength={40}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8] text-[#3C2F2F]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#3C2F2F] mb-2">
                  Pick 3–6 Style Vibes ({styleVibes.length} selected)
                </label>
                <div className="flex flex-wrap gap-2">
                  {STYLE_VIBE_OPTIONS.map((vibe) => {
                    const active = styleVibes.includes(vibe);
                    return (
                      <button
                        key={vibe}
                        type="button"
                        onClick={() => toggleVibe(vibe)}
                        className={`px-3.5 py-2 rounded-full text-xs font-bold capitalize transition cursor-pointer min-h-[38px] ${
                          active
                            ? 'bg-[#B84A34] text-white shadow-xs'
                            : 'bg-[#FAF7F2] text-[#3C2F2F] border border-[#D8CFC4] hover:border-[#3C2F2F]'
                        }`}
                      >
                        {vibe.replace('-', ' ')}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end pt-2 border-t border-[#EAE2D8]">
                <button
                  type="button"
                  onClick={handleStep1Next}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold cursor-pointer min-h-[46px]"
                >
                  <span>Continue</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: Optional Quick-Add First Closet Item */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2.5">
                <Shirt className="w-5 h-5 text-[#B84A34]" />
                <div>
                  <h2 className="font-serif font-bold text-base text-[#3C2F2F]">
                    Add Your First Closet Piece (Optional)
                  </h2>
                  <p className="text-xs text-[#6B5E58]">
                    Snap a favorite garment now, or skip and build your wardrobe anytime.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsItemCameraOpen(true)}
                  className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold cursor-pointer min-h-[44px]"
                >
                  <Camera className="w-4 h-4" /> Take Photo
                </button>
                <button
                  type="button"
                  onClick={() => itemRollRef.current?.click()}
                  className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-white border border-[#D8CFC4] hover:border-[#3C2F2F] text-[#3C2F2F] text-xs font-bold cursor-pointer min-h-[44px]"
                >
                  <ImageIcon className="w-4 h-4 text-[#B84A34]" /> Camera Roll
                </button>
                <input
                  ref={itemRollRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleItemRollUpload}
                />
              </div>

              {itemPhoto && (
                <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#FAF7F2] border border-[#EAE2D8]">
                  <img src={itemPhoto} alt="First garment" className="w-16 h-20 rounded-xl object-cover" />
                  <div className="flex-1 space-y-2">
                    <input
                      type="text"
                      value={itemName}
                      onChange={(e) => setItemName(e.target.value)}
                      placeholder="Garment name (e.g., Camel Wool Coat)"
                      className="w-full px-3 py-2 rounded-xl border border-[#D8CFC4] bg-white text-sm"
                    />
                    <select
                      value={itemCategory}
                      onChange={(e) => setItemCategory(e.target.value as ClothingCategory)}
                      className="w-full px-3 py-2 rounded-xl border border-[#D8CFC4] bg-white text-sm"
                    >
                      <option value="tops">Tops</option>
                      <option value="bottoms">Bottoms</option>
                      <option value="dresses">Dresses</option>
                      <option value="outerwear">Outerwear</option>
                      <option value="shoes">Shoes</option>
                      <option value="accessories">Accessories</option>
                    </select>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-3 border-t border-[#EAE2D8]">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-[#6B5E58] hover:bg-[#F3EDE3] cursor-pointer min-h-[44px]"
                >
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setItemName('');
                      setItemPhoto('');
                      setStep(3);
                    }}
                    className="px-4 py-2.5 rounded-xl border border-[#D8CFC4] text-xs font-bold text-[#3C2F2F] hover:bg-[#FAF7F2] cursor-pointer min-h-[44px]"
                  >
                    Skip for now
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold cursor-pointer min-h-[44px]"
                  >
                    <span>Next</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Privacy & Daily Mood Reminder */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="font-serif font-bold text-base text-[#3C2F2F]">
                  Privacy & Daily Ritual
                </h2>
                <p className="text-xs text-[#6B5E58]">
                  You can adjust these anytime in Settings.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setIsPrivateAccount(false)}
                  className={`p-4 rounded-2xl border text-left space-y-1.5 transition cursor-pointer ${
                    !isPrivateAccount
                      ? 'border-[#B84A34] bg-[#B84A34]/8 ring-2 ring-[#B84A34]/20'
                      : 'border-[#D8CFC4] bg-white hover:border-[#3C2F2F]'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-sm text-[#3C2F2F]">
                    <Globe className="w-4 h-4 text-[#B84A34]" /> Public Profile
                  </div>
                  <p className="text-xs text-[#6B5E58]">
                    Anyone on MEFE can follow you and discover your public looks.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setIsPrivateAccount(true)}
                  className={`p-4 rounded-2xl border text-left space-y-1.5 transition cursor-pointer ${
                    isPrivateAccount
                      ? 'border-[#B84A34] bg-[#B84A34]/8 ring-2 ring-[#B84A34]/20'
                      : 'border-[#D8CFC4] bg-white hover:border-[#3C2F2F]'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-sm text-[#3C2F2F]">
                    <Lock className="w-4 h-4 text-[#B84A34]" /> Private Account
                  </div>
                  <p className="text-xs text-[#6B5E58]">
                    Approve Follow Requests before others can view your posts.
                  </p>
                </button>
              </div>

              <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#EAE2D8] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-[#B84A34]" />
                    <span className="text-xs font-bold text-[#3C2F2F]">
                      Daily Mood Check-In Reminder
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={dailyReminderEnabled}
                    onChange={(e) => setDailyReminderEnabled(e.target.checked)}
                    className="w-5 h-5 accent-[#B84A34] cursor-pointer"
                  />
                </div>
                {dailyReminderEnabled && (
                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#EAE2D8]">
                    <span className="text-xs text-[#6B5E58]">Preferred evening time</span>
                    <input
                      type="time"
                      value={dailyReminderTime}
                      onChange={(e) => setDailyReminderTime(e.target.value)}
                      className="px-3 py-1.5 rounded-xl border border-[#D8CFC4] bg-white text-sm font-semibold"
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[#EAE2D8]">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-[#6B5E58] hover:bg-[#F3EDE3] cursor-pointer min-h-[44px]"
                >
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleFinishOnboarding}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold shadow-md cursor-pointer min-h-[46px] disabled:opacity-60"
                >
                  {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  <span>Enter MEFE</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <ImageCropModal
        isOpen={isCropOpen}
        onClose={() => setIsCropOpen(false)}
        title="Crop Profile Photo"
        aspect="1:1"
        onCropped={(dataUrl, blob) => {
          setPhotoPreview(dataUrl);
          setPhotoBlob(blob);
        }}
      />

      <CameraCaptureModal
        isOpen={isItemCameraOpen}
        onClose={() => setIsItemCameraOpen(false)}
        onCapture={(dataUrl, blob) => {
          setItemPhoto(dataUrl);
          if (blob) setItemBlob(blob);
        }}
        title="Snap Your First Closet Piece"
      />
    </div>
  );
};
