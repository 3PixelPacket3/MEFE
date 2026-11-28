import React, { useState, useRef, useEffect } from 'react';
import {
  Camera,
  X,
  RefreshCw,
  Check,
  AlertCircle,
  Image as ImageIcon,
  Crop,
  Loader2,
} from 'lucide-react';
import { compressImageToWebP } from '../../utils/imageUtils';
import { isNativePlatform, pickNativePhoto } from '../../utils/platform';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (imageDataUrl: string, blob?: Blob) => void;
  title?: string;
  initialMode?: 'camera' | 'gallery';
}

type AspectPreset = 'original' | '4:5' | '1:1';

export const CameraCaptureModal: React.FC<Props> = ({
  isOpen,
  onClose,
  onCapture,
  title = 'Capture or Choose Photo',
  initialMode = 'camera',
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const [stream, setStream] = useState<MediaStream | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [aspectPreset, setAspectPreset] = useState<AspectPreset>('4:5');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isStartingCamera, setIsStartingCamera] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      return;
    }
    setCapturedImage(null);
    setErrorMsg(null);

    if (initialMode === 'gallery') {
      handleOpenCameraRoll();
    } else if (isNativePlatform()) {
      pickNativePhoto('CAMERA').then((uri) => {
        if (uri) setCapturedImage(uri);
        else startCamera(facingMode);
      });
    } else {
      startCamera(facingMode);
    }

    return () => {
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, facingMode, initialMode]);

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      setStream(null);
    }
  };

  const startCamera = async (mode: 'environment' | 'user') => {
    stopCamera();
    setErrorMsg(null);
    setIsStartingCamera(true);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera API is unavailable in this browser context.');
      }
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: mode },
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      });
      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        await videoRef.current.play().catch(() => {});
      }
    } catch {
      setErrorMsg('Camera unavailable or permission declined. Choose a photo from your Camera Roll instead.');
    } finally {
      setIsStartingCamera(false);
    }
  };

  const handleOpenCameraRoll = async () => {
    if (isNativePlatform()) {
      const nativeUri = await pickNativePhoto('PHOTOS');
      if (nativeUri) {
        stopCamera();
        setCapturedImage(nativeUri);
        return;
      }
    }
    galleryInputRef.current?.click();
  };

  const handleTakePhoto = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current || document.createElement('canvas');
    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (facingMode === 'user') {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, width, height);
    setCapturedImage(canvas.toDataURL('image/jpeg', 0.9));
    stopCamera();
  };

  const handleGalleryFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = ev.target?.result as string;
      if (result) {
        setCapturedImage(result);
        stopCamera();
      }
    };
    reader.readAsDataURL(file);
  };

  const cropAndCompress = async (dataUrl: string, preset: AspectPreset) => {
    if (preset === 'original') {
      return compressImageToWebP(dataUrl, 1400, 0.82);
    }
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = dataUrl;
    });

    const targetRatio = preset === '1:1' ? 1 : 4 / 5;
    const srcRatio = img.width / img.height;
    let sx = 0;
    let sy = 0;
    let sw = img.width;
    let sh = img.height;

    if (srcRatio > targetRatio) {
      sw = Math.round(img.height * targetRatio);
      sx = Math.round((img.width - sw) / 2);
    } else {
      sh = Math.round(img.width / targetRatio);
      sy = Math.round((img.height - sh) / 2);
    }

    const canvas = document.createElement('canvas');
    canvas.width = Math.min(sw, 1400);
    canvas.height = Math.round(canvas.width / targetRatio);
    const ctx = canvas.getContext('2d');
    if (!ctx) return compressImageToWebP(dataUrl, 1400, 0.82);
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

    return compressImageToWebP(canvas.toDataURL('image/png'), 1400, 0.82);
  };

  const handleConfirm = async () => {
    if (!capturedImage) return;
    setIsProcessing(true);
    try {
      const compressed = await cropAndCompress(capturedImage, aspectPreset);
      onCapture(compressed.dataUrl, compressed.blob);
      handleClose();
    } catch {
      onCapture(capturedImage);
      handleClose();
    } finally {
      setIsProcessing(false);
    }
  };

  const handleClose = () => {
    stopCamera();
    setCapturedImage(null);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center safe-modal bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg bg-[#2A2121] text-white rounded-3xl overflow-hidden shadow-2xl flex flex-col border border-[#C5A059]/30">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-[#B84A34] flex items-center justify-center text-white">
              <Camera className="w-4 h-4" />
            </div>
            <h3 className="font-serif font-bold text-base text-white tracking-tight">{title}</h3>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center hover:bg-white/10 text-white/75 hover:text-white transition cursor-pointer"
            aria-label="Close camera"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Hidden Camera Roll input — deliberately NO capture attribute so mobile opens Photo Library */}
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleGalleryFileChange}
        />

        {/* Viewport / Crop Preview */}
        <div className="relative aspect-[4/3] bg-black flex items-center justify-center overflow-hidden">
          {capturedImage ? (
            <div className="relative w-full h-full flex items-center justify-center bg-[#181313] p-3">
              <div
                className={`overflow-hidden rounded-2xl border-2 border-[#C5A059] shadow-xl max-h-full transition-all ${
                  aspectPreset === '1:1'
                    ? 'aspect-square h-full'
                    : aspectPreset === '4:5'
                    ? 'aspect-[4/5] h-full'
                    : 'w-full h-full'
                }`}
              >
                <img
                  src={capturedImage}
                  alt="Preview before upload"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          ) : (
            <>
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className={`w-full h-full object-cover ${facingMode === 'user' ? 'scale-x-[-1]' : ''}`}
              />
              {isStartingCamera && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/65 text-white gap-2">
                  <RefreshCw className="w-6 h-6 animate-spin text-[#C5A059]" />
                  <span className="text-xs">Initializing camera...</span>
                </div>
              )}
              {errorMsg && (
                <div className="absolute inset-0 p-6 flex flex-col items-center justify-center bg-black/85 text-center text-white">
                  <AlertCircle className="w-10 h-10 text-[#C5A059] mb-2" />
                  <p className="text-xs sm:text-sm text-[#FAF7F2]/90 mb-4 max-w-xs">{errorMsg}</p>
                  <button
                    type="button"
                    onClick={handleOpenCameraRoll}
                    className="flex items-center gap-2 px-5 py-3 rounded-xl bg-[#B84A34] text-white text-xs font-bold hover:bg-[#9C3C29] transition cursor-pointer min-h-[44px]"
                  >
                    <ImageIcon className="w-4 h-4" />
                    <span>Choose from Camera Roll</span>
                  </button>
                </div>
              )}
            </>
          )}
          <canvas ref={canvasRef} className="hidden" />
        </div>

        {/* Crop Ratio Controls when captured */}
        {capturedImage && (
          <div className="px-5 py-3 bg-[#1E1717] border-t border-white/10 flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[#C5A059] flex items-center gap-1.5">
              <Crop className="w-3.5 h-3.5" /> Crop Frame
            </span>
            <div className="flex items-center gap-1.5">
              {(['4:5', '1:1', 'original'] as AspectPreset[]).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAspectPreset(preset)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    aspectPreset === preset
                      ? 'bg-[#B84A34] text-white'
                      : 'bg-white/10 text-white/75 hover:bg-white/20'
                  }`}
                >
                  {preset === 'original' ? 'Original' : preset}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Footer Controls */}
        <div className="p-4 sm:p-5 bg-[#231B1B] border-t border-white/10 flex items-center justify-between gap-3">
          {capturedImage ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setCapturedImage(null);
                  startCamera(facingMode);
                }}
                className="flex-1 py-3 rounded-xl border border-white/20 text-white text-xs font-semibold hover:bg-white/10 transition flex items-center justify-center gap-1.5 cursor-pointer min-h-[44px]"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retake</span>
              </button>
              <button
                type="button"
                onClick={handleOpenCameraRoll}
                className="px-4 py-3 rounded-xl border border-white/20 text-white text-xs font-semibold hover:bg-white/10 transition flex items-center justify-center gap-1.5 cursor-pointer min-h-[44px]"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Roll</span>
              </button>
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleConfirm}
                className="flex-1 py-3 rounded-xl bg-[#B84A34] text-white text-xs font-bold hover:bg-[#9C3C29] transition flex items-center justify-center gap-1.5 shadow-md cursor-pointer min-h-[44px] disabled:opacity-60"
              >
                {isProcessing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                <span>{isProcessing ? 'Optimizing...' : 'Use Photo'}</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
                disabled={Boolean(errorMsg)}
                className="min-w-[44px] min-h-[44px] rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition disabled:opacity-30 cursor-pointer"
                title="Switch Camera"
              >
                <RefreshCw className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={handleTakePhoto}
                disabled={Boolean(errorMsg) || isStartingCamera}
                className="w-16 h-16 rounded-full border-4 border-white flex items-center justify-center hover:scale-105 active:scale-95 transition disabled:opacity-40 cursor-pointer shadow-lg"
                title="Take Photo"
              >
                <div className="w-12 h-12 rounded-full bg-[#B84A34]" />
              </button>

              <button
                type="button"
                onClick={handleOpenCameraRoll}
                className="px-3.5 min-h-[44px] rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center gap-1.5 text-xs font-bold transition cursor-pointer"
                title="Choose from Camera Roll"
              >
                <ImageIcon className="w-4 h-4 text-[#C5A059]" />
                <span>Roll</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
