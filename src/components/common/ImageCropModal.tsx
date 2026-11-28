import React, { useState, useRef } from 'react';
import {
  X,
  ZoomIn,
  ZoomOut,
  Check,
  Camera,
  Image as ImageIcon,
  Loader2,
  Move,
  RotateCcw,
} from 'lucide-react';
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

/**
 * Interactive 1:1 Avatar & 3:1 Cover Banner Cropper
 * Supports:
 *  - Direct touchscreen/mouse 2D drag framing (X & Y pan so portrait faces never clip)
 *  - Two-finger touchscreen pinch-to-zoom + desktop mouse-wheel zoom
 *  - Accessible synchronized Zoom + Horizontal + Vertical sliders
 */
export const ImageCropModal: React.FC<Props> = ({
  isOpen,
  onClose,
  title,
  aspect,
  onCropped,
}) => {
  const [sourceUrl, setSourceUrl] = useState<string>('');
  const [zoom, setZoom] = useState<number>(1);
  const [offsetX, setOffsetX] = useState<number>(0); // -100 .. 100
  const [offsetY, setOffsetY] = useState<number>(0); // -100 .. 100
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cropBoxRef = useRef<HTMLDivElement>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchBaseRef = useRef<{ dist: number; startZoom: number } | null>(null);
  const lastDragRef = useRef<{ x: number; y: number } | null>(null);

  if (!isOpen) return null;

  const resetFraming = () => {
    setZoom(1);
    setOffsetX(0);
    setOffsetY(0);
  };

  const handleOpenRoll = async () => {
    if (isNativePlatform()) {
      const uri = await pickNativePhoto('PHOTOS');
      if (uri) {
        setSourceUrl(uri);
        resetFraming();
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
        resetFraming();
      }
    };
    reader.readAsDataURL(file);
  };

  const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchBaseRef.current = { dist: Math.max(10, dist), startZoom: zoom };
      lastDragRef.current = null;
    } else if (pointersRef.current.size === 1) {
      lastDragRef.current = { x: e.clientX, y: e.clientY };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size >= 2 && pinchBaseRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const ratio = dist / pinchBaseRef.current.dist;
      setZoom(clamp(Number((pinchBaseRef.current.startZoom * ratio).toFixed(2)), 1, 2.8));
      return;
    }

    if (pointersRef.current.size === 1 && lastDragRef.current && cropBoxRef.current) {
      const rect = cropBoxRef.current.getBoundingClientRect();
      const dx = e.clientX - lastDragRef.current.x;
      const dy = e.clientY - lastDragRef.current.y;
      lastDragRef.current = { x: e.clientX, y: e.clientY };

      // Dragging image right moves source window left (negative offset), intuitive direct manipulation
      const deltaPctX = -(dx / Math.max(120, rect.width)) * 180;
      const deltaPctY = -(dy / Math.max(80, rect.height)) * 180;
      setOffsetX((prev) => clamp(Math.round(prev + deltaPctX), -100, 100));
      setOffsetY((prev) => clamp(Math.round(prev + deltaPctY), -100, 100));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchBaseRef.current = null;
    }
    if (pointersRef.current.size === 1) {
      const remaining = Array.from(pointersRef.current.values())[0];
      lastDragRef.current = { x: remaining.x, y: remaining.y };
    } else {
      lastDragRef.current = null;
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const step = e.deltaY < 0 ? 0.08 : -0.08;
    setZoom((z) => clamp(Number((z + step).toFixed(2)), 1, 2.8));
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
      const maxShiftX = Math.max(0, (img.width - cropW) / 2);
      const maxShiftY = Math.max(0, (img.height - cropH) / 2);

      const sx = clamp((img.width - cropW) / 2 + (offsetX / 100) * maxShiftX, 0, img.width - cropW);
      const sy = clamp((img.height - cropH) / 2 + (offsetY / 100) * maxShiftY, 0, img.height - cropH);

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
      <div className="w-full max-w-lg bg-[#FAF7F2] rounded-3xl shadow-2xl border border-[#EAE2D8] overflow-hidden flex flex-col max-h-[92dvh]">
        <div className="px-5 py-4 bg-[#3C2F2F] text-white flex items-center justify-between shrink-0">
          <h3 className="font-serif font-bold text-base">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-white/80 hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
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
            <div className="space-y-3.5">
              <div className="bg-[#26201E] rounded-2xl p-4 flex flex-col items-center justify-center gap-2 overflow-hidden">
                <div
                  ref={cropBoxRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  onWheel={handleWheel}
                  style={{ touchAction: 'none' }}
                  className={`relative overflow-hidden border-2 border-[#C5A059] shadow-lg cursor-grab active:cursor-grabbing select-none ${
                    aspect === '1:1' ? 'w-56 h-56 rounded-full' : 'w-full aspect-[3/1] rounded-xl'
                  }`}
                >
                  <img
                    src={sourceUrl}
                    alt="Interactive crop preview"
                    draggable={false}
                    className="w-full h-full object-cover pointer-events-none select-none"
                    style={{
                      transform: `scale(${zoom}) translate(${-offsetX * 0.28}%, ${-offsetY * 0.28}%)`,
                    }}
                  />
                </div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#E6DDD0]">
                  <Move className="w-3.5 h-3.5 text-[#C5A059]" />
                  Drag to frame • Pinch or scroll to zoom
                </span>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <ZoomOut className="w-4 h-4 text-[#6B5E58]" />
                  <input
                    type="range"
                    min="1"
                    max="2.8"
                    step="0.05"
                    value={zoom}
                    onChange={(e) => setZoom(Number(e.target.value))}
                    className="flex-1"
                    aria-label="Zoom image"
                  />
                  <ZoomIn className="w-4 h-4 text-[#6B5E58]" />
                  <button
                    type="button"
                    onClick={resetFraming}
                    title="Reset framing"
                    className="p-1.5 rounded-lg border border-[#D8CFC4] bg-white text-[#3C2F2F] hover:border-[#3C2F2F] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-[#6B5E58]">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold shrink-0 w-20">Vertical</span>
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
                  <div className="flex items-center gap-2">
                    <span className="font-semibold shrink-0 w-20">Horizontal</span>
                    <input
                      type="range"
                      min="-100"
                      max="100"
                      step="2"
                      value={offsetX}
                      onChange={(e) => setOffsetX(Number(e.target.value))}
                      className="flex-1"
                      aria-label="Horizontal framing"
                    />
                  </div>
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
          resetFraming();
        }}
        title={title}
      />
    </div>
  );
};
