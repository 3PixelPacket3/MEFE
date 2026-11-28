import React, { useState, useRef } from 'react';
import { X, ZoomIn, ZoomOut, Check, Camera, Image as ImageIcon, Loader2 } from 'lucide-react';
import { compressImageToWebP } from '../../utils/imageUtils';
import { CameraCaptureModal } from '../camera/CameraCaptureModal';
import { isNativePlatform, pickNativePhoto } from '../../utils/platform';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  aspect: '1:1' | '3:1';
  onCropped: (dataUrl: string, blob: Blob) => void;
}

export const ImageCropModal: React.FC<Props> = ({
  isOpen,
  onClose,
  title,
  aspect,
  onCropped,
}) => {
  const [sourceUrl, setSourceUrl] = useState<string>('');
  const [zoom, setZoom] = useState<number>(1);
  const [offsetY, setOffsetY] = useState<number>(0);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleOpenRoll = async () => {
    if (isNativePlatform()) {
      const uri = await pickNativePhoto('PHOTOS');
      if (uri) {
        setSourceUrl(uri);
        return;
      }
    }
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (ev.target?.result) {
        setSourceUrl(String(ev.target.result));
        setZoom(1);
        setOffsetY(0);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleApplyCrop = async () => {
    if (!sourceUrl) return;
    setIsExporting(true);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.crossOrigin = 'anonymous';
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = sourceUrl;
      });

      const targetW = aspect === '3:1' ? 1200 : 600;
      const targetH = aspect === '3:1' ? 400 : 600;
      const targetRatio = targetW / targetH;
      const srcRatio = img.width / img.height;

      let baseW = img.width;
      let baseH = img.height;
      if (srcRatio > targetRatio) {
        baseW = img.height * targetRatio;
      } else {
        baseH = img.width / targetRatio;
      }

      const cropW = baseW / zoom;
      const cropH = baseH / zoom;
      const sx = (img.width - cropW) / 2;
      const maxShiftY = Math.max(0, (img.height - cropH) / 2);
      const sy = Math.max(0, Math.min(img.height - cropH, (img.height - cropH) / 2 + (offsetY / 100) * maxShiftY));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');
      ctx.drawImage(img, sx, sy, cropW, cropH, 0, 0, targetW, targetH);

      const compressed = await compressImageToWebP(canvas.toDataURL('image/png'), 1400, 0.84);
      onCropped(compressed.dataUrl, compressed.blob);
      setSourceUrl('');
      onClose();
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm safe-modal">
      <div className="w-full max-w-lg bg-[#FAF7F2] rounded-3xl shadow-2xl border border-[#EAE2D8] overflow-hidden flex flex-col">
        <div className="px-5 py-4 bg-[#3C2F2F] text-white flex items-center justify-between">
          <h3 className="font-serif font-bold text-base">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-white/80 hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setIsCameraOpen(true)}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold cursor-pointer min-h-[44px]"
            >
              <Camera className="w-4 h-4" /> Take Photo
            </button>
            <button
              type="button"
              onClick={handleOpenRoll}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-white border border-[#D8CFC4] hover:border-[#3C2F2F] text-[#3C2F2F] text-xs font-bold cursor-pointer min-h-[44px]"
            >
              <ImageIcon className="w-4 h-4 text-[#B84A34]" /> Camera Roll
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />
          </div>

          {sourceUrl ? (
            <div className="space-y-4">
              <div className="bg-[#26201E] rounded-2xl p-4 flex items-center justify-center overflow-hidden">
                <div
                  className={`relative overflow-hidden border-2 border-[#C5A059] shadow-lg ${
                    aspect === '1:1' ? 'w-56 h-56 rounded-full' : 'w-full aspect-[3/1] rounded-xl'
                  }`}
                >
                  <img
                    src={sourceUrl}
                    alt="Crop preview"
                    className="w-full h-full object-cover transition-transform"
                    style={{
                      transform: `scale(${zoom}) translateY(${-offsetY * 0.25}%)`,
                    }}
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center gap-3">
                  <ZoomOut className="w-4 h-4 text-[#6B5E58]" />
                  <input
                    type="range"
                    min="1"
                    max="2.4"
                    step="0.05"
                    value={zoom}
                    onChange={(e) => setZoom(Number(e.target.value))}
                    className="flex-1"
                    aria-label="Zoom image"
                  />
                  <ZoomIn className="w-4 h-4 text-[#6B5E58]" />
                </div>
                <div className="flex items-center justify-between gap-3 text-xs text-[#6B5E58]">
                  <span className="font-semibold shrink-0">Vertical Position</span>
                  <input
                    type="range"
                    min="-100"
                    max="100"
                    step="2"
                    value={offsetY}
                    onChange={(e) => setOffsetY(Number(e.target.value))}
                    className="flex-1"
                    aria-label="Vertical framing"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="py-12 px-4 rounded-2xl bg-white border-2 border-dashed border-[#D8CFC4] text-center text-xs text-[#6B5E58]">
              Choose a photo from your Camera or Camera Roll to crop and frame.
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-[#EAE2D8]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-[#6B5E58] hover:bg-[#EAE2D8] cursor-pointer min-h-[44px]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!sourceUrl || isExporting}
              onClick={handleApplyCrop}
              className="px-5 py-2.5 rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold cursor-pointer min-h-[44px] disabled:opacity-50 flex items-center gap-1.5"
            >
              {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              <span>Save Photo</span>
            </button>
          </div>
        </div>
      </div>

      <CameraCaptureModal
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        onCapture={(dataUrl) => {
          setSourceUrl(dataUrl);
          setZoom(1);
          setOffsetY(0);
        }}
        title={title}
      />
    </div>
  );
};
