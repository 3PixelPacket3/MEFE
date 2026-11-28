import React, { useState, useRef } from 'react';
import {
  X,
  Camera,
  Image as ImageIcon,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  Loader2,
  Check,
  Lock,
} from 'lucide-react';
import { User } from '../../types';
import { compressImageToWebP, uploadImageToStorage } from '../../utils/imageUtils';
import { generateUserAvatar } from '../../services/geminiService';
import { CameraCaptureModal } from '../camera/CameraCaptureModal';
import { isNativePlatform, pickNativePhoto } from '../../utils/platform';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  user: User;
  onAvatarUpdated: (updatedUser: User) => void;
}

export const AvatarSetupModal: React.FC<Props> = ({
  isOpen,
  onClose,
  user,
  onAvatarUpdated,
}) => {
  const [consentChecked, setConsentChecked] = useState(
    Boolean(user.avatarConfig.biometricConsentAt)
  );
  const [deleteSourcesImmediately, setDeleteSourcesImmediately] = useState(
    user.avatarConfig.deleteSourcePhotosImmediately ?? true
  );
  const [stylePreset, setStylePreset] = useState<'editorial' | 'minimal' | 'clueless'>(
    user.avatarConfig.stylePreset || 'editorial'
  );

  const [facePreview, setFacePreview] = useState<string>(user.avatarConfig.facePhotoUrl || '');
  const [faceBlob, setFaceBlob] = useState<Blob | null>(null);
  const [bodyPreview, setBodyPreview] = useState<string>(
    user.avatarConfig.bodyPhotoUrl || user.avatarConfig.customAvatarUrl || ''
  );
  const [bodyBlob, setBodyBlob] = useState<Blob | null>(null);

  const [cameraTarget, setCameraTarget] = useState<'face' | 'body' | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const faceInputRef = useRef<HTMLInputElement>(null);
  const bodyInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileSelect = async (
    target: 'face' | 'body',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToWebP(file, 1200, 0.84);
      if (target === 'face') {
        setFacePreview(compressed.dataUrl);
        setFaceBlob(compressed.blob);
      } else {
        setBodyPreview(compressed.dataUrl);
        setBodyBlob(compressed.blob);
      }
      setError(null);
    } catch {
      setError('Could not process that image. Please try another photo.');
    }
  };

  const handleCameraRollPick = async (target: 'face' | 'body') => {
    if (isNativePlatform()) {
      const uri = await pickNativePhoto('PHOTOS');
      if (uri) {
        const compressed = await compressImageToWebP(uri, 1200, 0.84);
        if (target === 'face') {
          setFacePreview(compressed.dataUrl);
          setFaceBlob(compressed.blob);
        } else {
          setBodyPreview(compressed.dataUrl);
          setBodyBlob(compressed.blob);
        }
        return;
      }
    }
    if (target === 'face') faceInputRef.current?.click();
    else bodyInputRef.current?.click();
  };

  const handleGenerateAvatar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consentChecked) {
      setError('Please confirm the biometric & photo privacy consent checkbox to proceed.');
      return;
    }
    if (!facePreview || !bodyPreview) {
      setError('Please provide both a Face Photo and a Full-Body Photo for accurate proportions.');
      return;
    }

    setIsGenerating(true);
    setError(null);

    try {
      let faceUrl = facePreview;
      let bodyUrl = bodyPreview;

      if (faceBlob) {
        const up = await uploadImageToStorage(
          faceBlob,
          `users/${user.uid}/avatars/source_face_${Date.now()}.webp`,
          facePreview
        );
        faceUrl = up.downloadUrl;
      }
      if (bodyBlob) {
        const up = await uploadImageToStorage(
          bodyBlob,
          `users/${user.uid}/avatars/base_avatar_${Date.now()}.webp`,
          bodyPreview
        );
        bodyUrl = up.downloadUrl;
      }

      const result = await generateUserAvatar({
        facePhotoUrl: faceUrl,
        bodyPhotoUrl: bodyUrl,
        deleteSourcePhotosImmediately: deleteSourcesImmediately,
        stylePreset,
      });

      const updatedUser: User = {
        ...user,
        avatarConfig: {
          ...user.avatarConfig,
          customAvatarUrl: result.avatarUrl,
          facePhotoUrl: deleteSourcesImmediately ? null : faceUrl,
          bodyPhotoUrl: deleteSourcesImmediately ? null : bodyUrl,
          biometricConsentAt: new Date().toISOString(),
          deleteSourcePhotosImmediately: deleteSourcesImmediately,
          stylePreset,
        },
        updatedAt: new Date().toISOString(),
      };

      onAvatarUpdated(updatedUser);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Avatar generation failed.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm safe-modal overflow-y-auto">
      <div className="w-full max-w-2xl bg-[#FAF7F2] rounded-3xl shadow-2xl border border-[#C5A059]/40 overflow-hidden my-auto max-h-[92dvh] flex flex-col animate-in zoom-in-95">
        {/* Header */}
        <div className="p-5 bg-[#3C2F2F] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#B84A34] flex items-center justify-center text-[#F3DFB0]">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-serif font-bold text-lg text-white leading-tight">
                Personalize Your MEFE Avatar
              </h2>
              <p className="text-[11px] text-[#E6DDD0]">
                Neutral-pose private avatar for instant 2D layering & AI Try-On
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white/75 hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleGenerateAvatar} className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
              {error}
            </div>
          )}

          {/* Mandatory Biometric & Photo Privacy Consent */}
          <div className="p-4 rounded-2xl bg-white border border-[#C5A059]/50 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#3C2F2F]">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              <span>Private Photo & Biometric Consent (Required)</span>
            </div>
            <label className="flex items-start gap-2.5 cursor-pointer text-xs text-[#5C4D4D] leading-relaxed">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                className="mt-1 w-4 h-4 accent-[#B84A34] shrink-0"
              />
              <span>
                I consent to MEFE processing my uploaded face and full-body photos solely to generate my private virtual styling avatar. My photos are <strong>never used to train external AI models</strong> and remain private to my account.
              </span>
            </label>

            <label className="flex items-center gap-2.5 cursor-pointer text-xs text-[#3C2F2F] font-semibold pt-1 border-t border-[#F3EDE3]">
              <input
                type="checkbox"
                checked={deleteSourcesImmediately}
                onChange={(e) => setDeleteSourcesImmediately(e.target.checked)}
                className="w-4 h-4 accent-[#B84A34] shrink-0"
              />
              <Lock className="w-3.5 h-3.5 text-[#C5A059] shrink-0" />
              <span>Delete source photos immediately after avatar creation (Recommended)</span>
            </label>
          </div>

          {/* Guided Face + Full-Body Uploaders */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Step 1: Face Photo */}
            <div className="p-4 rounded-2xl bg-white border border-[#E6DDD0] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#3C2F2F]">1. Face Photo</span>
                {facePreview && <Check className="w-4 h-4 text-emerald-600" />}
              </div>
              <div className="relative aspect-[3/4] rounded-2xl bg-[#FAF7F2] border-2 border-dashed border-[#C5A059]/60 overflow-hidden flex items-center justify-center">
                {facePreview ? (
                  <img src={facePreview} alt="Face guide" className="w-full h-full object-cover" />
                ) : (
                  <div className="text-center p-4 space-y-2">
                    <div className="w-20 h-24 mx-auto rounded-full border-2 border-dashed border-[#C5A059] flex items-center justify-center">
                      <UserIcon className="w-8 h-8 text-[#C5A059]" />
                    </div>
                    <p className="text-[11px] text-[#6E5E5E]">
                      Center face inside oval in even natural lighting
                    </p>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCameraTarget('face')}
                  className="flex items-center justify-center gap-1 py-2 rounded-xl bg-[#B84A34] text-white text-xs font-bold cursor-pointer min-h-[40px]"
                >
                  <Camera className="w-3.5 h-3.5" /> Camera
                </button>
                <button
                  type="button"
                  onClick={() => handleCameraRollPick('face')}
                  className="flex items-center justify-center gap-1 py-2 rounded-xl border border-[#D9CFC4] bg-[#FAF7F2] text-[#3C2F2F] text-xs font-bold cursor-pointer min-h-[40px]"
                >
                  <ImageIcon className="w-3.5 h-3.5 text-[#B84A34]" /> Roll
                </button>
              </div>
              <input
                ref={faceInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFileSelect('face', e)}
              />
            </div>

            {/* Step 2: Full-Body Photo */}
            <div className="p-4 rounded-2xl bg-white border border-[#E6DDD0] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#3C2F2F]">2. Full-Body Photo</span>
                {bodyPreview && <Check className="w-4 h-4 text-emerald-600" />}
              </div>
              <div className="relative aspect-[3/4] rounded-2xl bg-[#FAF7F2] border-2 border-dashed border-[#C5A059]/60 overflow-hidden flex items-center justify-center">
                {bodyPreview ? (
                  <img
                    src={bodyPreview}
                    alt="Full-body guide"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="text-center p-4 space-y-2">
                    <div className="w-20 h-36 mx-auto rounded-2xl border-2 border-dashed border-[#C5A059] flex items-center justify-center">
                      <span className="text-[10px] font-bold uppercase text-[#C5A059] text-center px-1">
                        Head to Toe Neutral Pose
                      </span>
                    </div>
                    <p className="text-[11px] text-[#6E5E5E]">
                      Stand straight, arms relaxed at sides, plain background
                    </p>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCameraTarget('body')}
                  className="flex items-center justify-center gap-1 py-2 rounded-xl bg-[#B84A34] text-white text-xs font-bold cursor-pointer min-h-[40px]"
                >
                  <Camera className="w-3.5 h-3.5" /> Camera
                </button>
                <button
                  type="button"
                  onClick={() => handleCameraRollPick('body')}
                  className="flex items-center justify-center gap-1 py-2 rounded-xl border border-[#D9CFC4] bg-[#FAF7F2] text-[#3C2F2F] text-xs font-bold cursor-pointer min-h-[40px]"
                >
                  <ImageIcon className="w-3.5 h-3.5 text-[#B84A34]" /> Roll
                </button>
              </div>
              <input
                ref={bodyInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFileSelect('body', e)}
              />
            </div>
          </div>

          {/* Studio Aesthetic Preset */}
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-[#5C4D4D] block mb-2">
              Avatar Studio Lighting Style
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'editorial', label: 'Warm Editorial' },
                  { id: 'minimal', label: 'Clean Atelier' },
                  { id: 'clueless', label: '’90s Clueless' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setStylePreset(p.id)}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition cursor-pointer min-h-[44px] ${
                    stylePreset === p.id
                      ? 'bg-[#3C2F2F] text-[#F3DFB0] border-[#3C2F2F]'
                      : 'bg-white text-[#5C4D4D] border-[#D9CFC4] hover:border-[#C5A059]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-[#E6DDD0] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-[#5C4D4D] hover:bg-[#E6DDD0] min-h-[44px] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isGenerating || !consentChecked}
              className="px-6 py-2.5 rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold shadow-md transition cursor-pointer min-h-[44px] disabled:opacity-50 flex items-center gap-2"
            >
              {isGenerating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4 text-[#F3DFB0]" />
              )}
              <span>{isGenerating ? 'Building Base Avatar...' : 'Generate My Avatar'}</span>
            </button>
          </div>
        </form>
      </div>

      <CameraCaptureModal
        isOpen={cameraTarget !== null}
        onClose={() => setCameraTarget(null)}
        onCapture={(dataUrl, blob) => {
          if (cameraTarget === 'face') {
            setFacePreview(dataUrl);
            if (blob) setFaceBlob(blob);
          } else if (cameraTarget === 'body') {
            setBodyPreview(dataUrl);
            if (blob) setBodyBlob(blob);
          }
          setCameraTarget(null);
        }}
        title={cameraTarget === 'face' ? 'Capture Face Photo' : 'Capture Full-Body Photo'}
      />
    </div>
  );
};
