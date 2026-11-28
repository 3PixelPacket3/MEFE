import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Camera,
  Image as ImageIcon,
  Check,
  User as UserIcon,
  Scissors,
  RotateCcw,
  Trash2,
  Loader2,
} from 'lucide-react';
import {
  AvatarConfig,
  AvatarMode,
  DEFAULT_FACE_TRANSFORM,
  FaceTransform,
  StudioModelId,
} from '../../types';
import { STUDIO_MODELS, resolveStudioModel } from '../../data/studioAnchors';
import { loadTransparentStudioAsset } from '../../utils/canvasCutout';
import { compressImageToWebP, uploadImageToStorage, deleteStorageFileByPath } from '../../utils/imageUtils';
import { isNativePlatform, pickNativePhoto } from '../../utils/platform';
import { CameraCaptureModal } from '../camera/CameraCaptureModal';
import { PhotoCutoutModal } from '../closet/PhotoCutoutModal';
import { translations, Language } from '../../i18n/translations';

interface Props {
  isOpen: boolean;
  userId: string;
  avatarConfig: AvatarConfig;
  lang: Language;
  onClose: () => void;
  onSave: (nextConfig: AvatarConfig) => void;
}

export const AvatarPersonalizeModal: React.FC<Props> = ({
  isOpen,
  userId,
  avatarConfig,
  lang,
  onClose,
  onSave,
}) => {
  const t = translations[lang] || translations.en;

  const [tab, setTab] = useState<'preset' | 'custom_fullbody'>(
    avatarConfig.mode === 'custom_fullbody' ? 'custom_fullbody' : 'preset'
  );
  const [selectedModelId, setSelectedModelId] = useState<StudioModelId>(
    resolveStudioModel(avatarConfig.baseModelId).id
  );
  const [faceOverlayUrl, setFaceOverlayUrl] = useState<string | null>(
    avatarConfig.faceOverlayUrl || null
  );
  const [pendingFaceBlob, setPendingFaceBlob] = useState<Blob | null>(null);
  const [faceTransform, setFaceTransform] = useState<FaceTransform>({
    ...DEFAULT_FACE_TRANSFORM,
    ...(avatarConfig.faceTransform || {}),
  });

  const [customBodyRawUrl, setCustomBodyRawUrl] = useState<string | null>(null);
  const [customBodyUrl, setCustomBodyUrl] = useState<string | null>(
    avatarConfig.customBodyUrl || null
  );
  const [pendingBodyBlob, setPendingBodyBlob] = useState<Blob | null>(null);

  const [cutoutOpen, setCutoutOpen] = useState(false);
  const [cameraTarget, setCameraTarget] = useState<'face' | 'fullbody' | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Transparent thumbnails for all 5 studio models
  const [modelThumbs, setModelThumbs] = useState<Record<string, string>>({});

  const faceInputRef = useRef<HTMLInputElement | null>(null);
  const bodyInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    STUDIO_MODELS.forEach((m) => {
      loadTransparentStudioAsset(m.imageUrl, { tolerance: 20, feather: 1, maxDimension: 600 }).then(
        (url) => {
          if (active) setModelThumbs((prev) => ({ ...prev, [m.id]: url }));
        }
      );
    });
    return () => {
      active = false;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const activeModel = resolveStudioModel(selectedModelId);

  const handlePickFace = async () => {
    if (isNativePlatform()) {
      const nativeImg = await pickNativePhoto('PHOTOS');
      if (nativeImg) {
        const comp = await compressImageToWebP(nativeImg, 720, 0.85);
        setFaceOverlayUrl(comp.dataUrl);
        setPendingFaceBlob(comp.blob);
        return;
      }
    }
    faceInputRef.current?.click();
  };

  const handleFaceFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const comp = await compressImageToWebP(file, 720, 0.85);
    setFaceOverlayUrl(comp.dataUrl);
    setPendingFaceBlob(comp.blob);
    e.target.value = '';
  };

  const handlePickFullBody = async () => {
    if (isNativePlatform()) {
      const nativeImg = await pickNativePhoto('PHOTOS');
      if (nativeImg) {
        const comp = await compressImageToWebP(nativeImg, 1200, 0.85);
        setCustomBodyRawUrl(comp.dataUrl);
        setCutoutOpen(true);
        return;
      }
    }
    bodyInputRef.current?.click();
  };

  const handleBodyFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const comp = await compressImageToWebP(file, 1200, 0.85);
    setCustomBodyRawUrl(comp.dataUrl);
    setCutoutOpen(true);
    e.target.value = '';
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      let finalFaceUrl = faceOverlayUrl;
      let finalFacePath = avatarConfig.faceStoragePath || null;
      if (!faceOverlayUrl && (avatarConfig.faceStoragePath || avatarConfig.faceOverlayUrl)) {
        deleteStorageFileByPath(avatarConfig.faceStoragePath || avatarConfig.faceOverlayUrl).catch(
          () => {}
        );
        finalFacePath = null;
      } else if (pendingFaceBlob && faceOverlayUrl) {
        const oldFace = avatarConfig.faceStoragePath || avatarConfig.faceOverlayUrl;
        const path = `users/${userId}/avatar/face_overlay_${Date.now()}.webp`;
        const up = await uploadImageToStorage(pendingFaceBlob, path, faceOverlayUrl);
        if (oldFace && oldFace !== up.downloadUrl) {
          deleteStorageFileByPath(oldFace).catch(() => {});
        }
        finalFaceUrl = up.downloadUrl;
        finalFacePath = up.storagePath;
      }

      let finalBodyUrl = customBodyUrl;
      let finalBodyPath = avatarConfig.customBodyStoragePath || null;
      if (pendingBodyBlob && customBodyUrl) {
        const path = `users/${userId}/avatar/custom_fullbody_${Date.now()}.webp`;
        const up = await uploadImageToStorage(pendingBodyBlob, path, customBodyUrl);
        if (avatarConfig.customBodyStoragePath && avatarConfig.customBodyStoragePath !== up.storagePath) {
          deleteStorageFileByPath(avatarConfig.customBodyStoragePath).catch(() => {});
        }
        finalBodyUrl = up.downloadUrl;
        finalBodyPath = up.storagePath;
      }

      const mode: AvatarMode =
        tab === 'custom_fullbody' && finalBodyUrl
          ? 'custom_fullbody'
          : finalFaceUrl
          ? 'preset_with_face'
          : 'preset';

      onSave({
        ...avatarConfig,
        mode,
        baseModelId: selectedModelId,
        faceOverlayUrl: finalFaceUrl,
        faceStoragePath: finalFacePath,
        faceTransform,
        customBodyUrl: finalBodyUrl,
        customBodyStoragePath: finalBodyPath,
      });
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 backdrop-blur-sm safe-modal overflow-y-auto">
      <div className="w-full max-w-3xl bg-[#FAF7F2] rounded-3xl shadow-2xl border border-[#C5A059]/40 overflow-hidden my-auto max-h-[92dvh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 bg-[#3C2F2F] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#C5A059] text-[#3C2F2F] flex items-center justify-center">
              <UserIcon className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-serif font-bold text-base sm:text-lg leading-tight">
                {t.personalizeAvatarTitle}
              </h2>
              <p className="text-[11px] text-[#F3DFB0]">{t.personalizeAvatarSubtitle}</p>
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

        {/* Mode Tabs */}
        <div className="p-3 bg-[#F3EDE3] border-b border-[#E6DDD0] grid grid-cols-2 gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setTab('preset')}
            className={`py-2.5 px-3 rounded-2xl text-xs font-bold transition cursor-pointer min-h-[44px] ${
              tab === 'preset'
                ? 'bg-[#B84A34] text-white shadow-sm'
                : 'bg-white text-[#3C2F2F] border border-[#D8CFC4]'
            }`}
          >
            {t.optionAEditorialModel}
          </button>
          <button
            type="button"
            onClick={() => setTab('custom_fullbody')}
            className={`py-2.5 px-3 rounded-2xl text-xs font-bold transition cursor-pointer min-h-[44px] ${
              tab === 'custom_fullbody'
                ? 'bg-[#B84A34] text-white shadow-sm'
                : 'bg-white text-[#3C2F2F] border border-[#D8CFC4]'
            }`}
          >
            {t.optionBFullBodyPhoto}
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {tab === 'preset' && (
            <>
              {/* 5 Editorial Models */}
              <div className="space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#6B5E58]">
                  {t.chooseEditorialModel}
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {STUDIO_MODELS.map((m) => {
                    const selected = selectedModelId === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSelectedModelId(m.id)}
                        className={`p-2 rounded-2xl border text-center transition cursor-pointer flex flex-col items-center ${
                          selected
                            ? 'border-[#B84A34] ring-2 ring-[#B84A34] bg-[#B84A34]/8'
                            : 'border-[#D8CFC4] bg-white hover:border-[#C5A059]'
                        }`}
                      >
                        <div className="w-full aspect-[1/1.7] rounded-xl bg-[#F3EDE3] overflow-hidden flex items-center justify-center mb-1.5">
                          <img
                            src={modelThumbs[m.id] || m.imageUrl}
                            alt={m.label}
                            className="w-full h-full object-cover object-top"
                          />
                        </div>
                        <p className="text-[11px] font-bold text-[#3C2F2F] leading-tight">
                          {m.label}
                        </p>
                        <p className="text-[10px] text-[#6B5E58]">{m.subtitle}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Optional Face Swap */}
              <div className="p-4 rounded-3xl bg-white border border-[#D8CFC4] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-serif font-bold text-sm text-[#3C2F2F] flex items-center gap-1.5">
                      <Camera className="w-4 h-4 text-[#B84A34]" />
                      <span>{t.addMyFaceTitle}</span>
                    </h3>
                    <p className="text-[11px] text-[#6B5E58]">{t.addMyFaceSubtitle}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setCameraTarget('face')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#B84A34] text-white text-xs font-bold cursor-pointer min-h-[40px]"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>{t.takePhoto}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handlePickFace}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#D8CFC4] text-[#3C2F2F] text-xs font-bold cursor-pointer min-h-[40px]"
                    >
                      <ImageIcon className="w-3.5 h-3.5 text-[#B84A34]" />
                      <span>{t.cameraRoll}</span>
                    </button>
                    {faceOverlayUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setFaceOverlayUrl(null);
                          setPendingFaceBlob(null);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-rose-200 text-rose-700 text-xs font-bold cursor-pointer min-h-[40px]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{t.removeFace}</span>
                      </button>
                    )}
                  </div>
                  <input
                    ref={faceInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleFaceFileChange}
                  />
                </div>

                {faceOverlayUrl && (
                  <div className="grid grid-cols-1 sm:grid-cols-[190px_1fr] gap-4 items-center pt-2 border-t border-[#EAE2D8]">
                    {/* Zoomed Head Alignment Preview */}
                    <div className="relative mx-auto w-[180px] h-[220px] rounded-2xl overflow-hidden bg-[#F3EDE3] border border-[#C5A059]/50">
                      <div
                        className="relative w-[360px] h-[720px]"
                        style={{
                          transform: 'translate(-90px, -110px) scale(1)',
                          transformOrigin: 'top left',
                        }}
                      >
                        <img
                          src={modelThumbs[activeModel.id] || activeModel.imageUrl}
                          alt={activeModel.label}
                          className="w-full h-full object-cover"
                        />
                        <div
                          className="absolute pointer-events-none"
                          style={{
                            left: `${activeModel.headAnchor.centerXPct + faceTransform.x}%`,
                            top: `${activeModel.headAnchor.centerYPct + faceTransform.y}%`,
                            width: `${activeModel.headAnchor.widthPct * faceTransform.scale}%`,
                            height: `${activeModel.headAnchor.heightPct * faceTransform.scale}%`,
                            transform: `translate(-50%, -50%) rotate(${faceTransform.rotation}deg)`,
                            maskImage:
                              'radial-gradient(ellipse at center, black 62%, transparent 96%)',
                            WebkitMaskImage:
                              'radial-gradient(ellipse at center, black 62%, transparent 96%)',
                          }}
                        >
                          <img
                            src={faceOverlayUrl}
                            alt="Face preview"
                            className="w-full h-full object-cover"
                            style={{
                              filter: `brightness(${faceTransform.brightness}) saturate(${Math.max(
                                0.6,
                                1 + faceTransform.warmth / 80
                              )}) sepia(${faceTransform.warmth > 0 ? faceTransform.warmth / 100 : 0})`,
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Face Transform Sliders */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <label className="space-y-1">
                        <span className="font-bold text-[#3C2F2F] flex justify-between">
                          <span>Horizontal (X)</span>
                          <span className="text-[#B84A34]">{faceTransform.x.toFixed(1)}%</span>
                        </span>
                        <input
                          type="range"
                          min={-15}
                          max={15}
                          step={0.5}
                          value={faceTransform.x}
                          onChange={(e) =>
                            setFaceTransform((f) => ({ ...f, x: Number(e.target.value) }))
                          }
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="font-bold text-[#3C2F2F] flex justify-between">
                          <span>Vertical (Y)</span>
                          <span className="text-[#B84A34]">{faceTransform.y.toFixed(1)}%</span>
                        </span>
                        <input
                          type="range"
                          min={-15}
                          max={15}
                          step={0.5}
                          value={faceTransform.y}
                          onChange={(e) =>
                            setFaceTransform((f) => ({ ...f, y: Number(e.target.value) }))
                          }
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="font-bold text-[#3C2F2F] flex justify-between">
                          <span>Scale</span>
                          <span className="text-[#B84A34]">{Math.round(faceTransform.scale * 100)}%</span>
                        </span>
                        <input
                          type="range"
                          min={0.65}
                          max={1.55}
                          step={0.05}
                          value={faceTransform.scale}
                          onChange={(e) =>
                            setFaceTransform((f) => ({ ...f, scale: Number(e.target.value) }))
                          }
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="font-bold text-[#3C2F2F] flex justify-between">
                          <span>Tilt / Rotation</span>
                          <span className="text-[#B84A34]">{faceTransform.rotation}°</span>
                        </span>
                        <input
                          type="range"
                          min={-25}
                          max={25}
                          step={1}
                          value={faceTransform.rotation}
                          onChange={(e) =>
                            setFaceTransform((f) => ({ ...f, rotation: Number(e.target.value) }))
                          }
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="font-bold text-[#3C2F2F] flex justify-between">
                          <span>Brightness</span>
                          <span className="text-[#B84A34]">{Math.round(faceTransform.brightness * 100)}%</span>
                        </span>
                        <input
                          type="range"
                          min={0.75}
                          max={1.3}
                          step={0.05}
                          value={faceTransform.brightness}
                          onChange={(e) =>
                            setFaceTransform((f) => ({ ...f, brightness: Number(e.target.value) }))
                          }
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="font-bold text-[#3C2F2F] flex justify-between">
                          <span>Warmth Match</span>
                          <span className="text-[#B84A34]">{faceTransform.warmth}</span>
                        </span>
                        <input
                          type="range"
                          min={-20}
                          max={20}
                          step={1}
                          value={faceTransform.warmth}
                          onChange={(e) =>
                            setFaceTransform((f) => ({ ...f, warmth: Number(e.target.value) }))
                          }
                        />
                      </label>
                      <div className="sm:col-span-2 flex justify-end">
                        <button
                          type="button"
                          onClick={() => setFaceTransform({ ...DEFAULT_FACE_TRANSFORM })}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#6B5E58] hover:text-[#3C2F2F] cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" /> Reset alignment
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {tab === 'custom_fullbody' && (
            <div className="grid grid-cols-1 sm:grid-cols-[210px_1fr] gap-5 items-start">
              {/* Standing Silhouette Alignment Guide */}
              <div className="mx-auto w-[200px] aspect-[1/2] rounded-3xl bg-[#F3EDE3] border-2 border-dashed border-[#C5A059] relative overflow-hidden flex items-center justify-center">
                {customBodyUrl ? (
                  <img
                    src={customBodyUrl}
                    alt="Personal full-body cutout"
                    className="w-full h-full object-contain p-2"
                  />
                ) : (
                  <div className="w-full h-full relative flex flex-col justify-between py-6 px-3 text-[9px] font-bold uppercase tracking-wider text-[#8E6B32]">
                    <div className="border-t border-dashed border-[#B84A34]/60 pt-0.5 text-right">
                      Head Top
                    </div>
                    <div className="border-t border-dashed border-[#C5A059]/70 pt-0.5 text-right">
                      Shoulders
                    </div>
                    <div className="border-t border-dashed border-[#C5A059]/70 pt-0.5 text-right">
                      Waist
                    </div>
                    <div className="border-t border-dashed border-[#B84A34]/60 pt-0.5 text-right">
                      Ankles
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-white border border-[#D8CFC4] space-y-2">
                  <h3 className="font-serif font-bold text-base text-[#3C2F2F]">
                    {t.fullBodyGuideTitle}
                  </h3>
                  <p className="text-xs text-[#6B5E58] leading-relaxed">
                    {t.fullBodyGuideDesc}
                  </p>
                  <ul className="text-xs text-[#5C4D4D] list-disc pl-4 space-y-1">
                    <li>Stand facing forward against a plain wall in fitted clothes.</li>
                    <li>Keep your head-to-feet centered within the alignment guide.</li>
                    <li>Refine transparency cleanly in the built-in Cutout Editor.</li>
                  </ul>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setCameraTarget('fullbody')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold cursor-pointer min-h-[44px]"
                  >
                    <Camera className="w-4 h-4" />
                    <span>{t.takePhoto}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handlePickFullBody}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-[#D8CFC4] hover:border-[#3C2F2F] text-[#3C2F2F] text-xs font-bold cursor-pointer min-h-[44px]"
                  >
                    <ImageIcon className="w-4 h-4 text-[#B84A34]" />
                    <span>{t.cameraRoll}</span>
                  </button>
                  {(customBodyRawUrl || customBodyUrl) && (
                    <button
                      type="button"
                      onClick={() => setCutoutOpen(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#3C2F2F] text-[#F3DFB0] text-xs font-bold cursor-pointer min-h-[44px]"
                    >
                      <Scissors className="w-4 h-4" />
                      <span>{t.editCutout}</span>
                    </button>
                  )}
                  <input
                    ref={bodyInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleBodyFileChange}
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-white border-t border-[#E6DDD0] flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-[#D8CFC4] text-xs font-bold text-[#3C2F2F] cursor-pointer min-h-[44px]"
          >
            {t.cancel}
          </button>
          <button
            type="button"
            disabled={isSaving || (tab === 'custom_fullbody' && !customBodyUrl)}
            onClick={handleSave}
            className="px-5 py-2.5 rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer min-h-[44px] disabled:opacity-50"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            <span>{t.saveAvatar}</span>
          </button>
        </div>
      </div>

      <CameraCaptureModal
        isOpen={cameraTarget !== null}
        onClose={() => setCameraTarget(null)}
        onCapture={(dataUrl, blob) => {
          if (cameraTarget === 'face') {
            setFaceOverlayUrl(dataUrl);
            if (blob) setPendingFaceBlob(blob);
          } else if (cameraTarget === 'fullbody') {
            setCustomBodyRawUrl(dataUrl);
            setCutoutOpen(true);
          }
          setCameraTarget(null);
        }}
        title={cameraTarget === 'face' ? t.addMyFaceTitle : t.optionBFullBodyPhoto}
      />

      <PhotoCutoutModal
        isOpen={cutoutOpen}
        sourceUrl={customBodyRawUrl || customBodyUrl || ''}
        title={t.cutoutEditorTitle}
        trimOutput={true}
        autoCleanOnOpen={true}
        lang={lang}
        onClose={() => setCutoutOpen(false)}
        onSave={({ dataUrl, blob }) => {
          setCustomBodyUrl(dataUrl);
          setPendingBodyBlob(blob);
        }}
      />
    </div>
  );
};
