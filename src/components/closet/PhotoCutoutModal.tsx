import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  X,
  Wand2,
  Eraser,
  Paintbrush,
  Undo2,
  Redo2,
  RotateCcw,
  Sparkles,
  Check,
  Loader2,
} from 'lucide-react';
import {
  loadImageElement,
  removeSolidBackground,
  removeRegionAtPoint,
  trimTransparentCanvas,
} from '../../utils/canvasCutout';
import { translations, Language } from '../../i18n/translations';

type CutoutTool = 'wand' | 'eraser' | 'restore';

interface Props {
  isOpen: boolean;
  sourceUrl: string;
  title?: string;
  trimOutput?: boolean;
  autoCleanOnOpen?: boolean;
  lang?: Language;
  onClose: () => void;
  onSave: (result: { dataUrl: string; blob: Blob }) => void;
}

const MAX_UNDO_STEPS = 20;

export const PhotoCutoutModal: React.FC<Props> = ({
  isOpen,
  sourceUrl,
  title,
  trimOutput = true,
  autoCleanOnOpen = true,
  lang = 'en',
  onClose,
  onSave,
}) => {
  const t = translations[lang] || translations.en;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const originalCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [tool, setTool] = useState<CutoutTool>('wand');
  const [tolerance, setTolerance] = useState(34);
  const [feather, setFeather] = useState(2);
  const [brushSize, setBrushSize] = useState(28);
  const [isLoading, setIsLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const undoStackRef = useRef<ImageData[]>([]);
  const redoStackRef = useRef<ImageData[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);

  const syncHistoryFlags = useCallback(() => {
    setCanUndo(undoStackRef.current.length > 1);
    setCanRedo(redoStackRef.current.length > 0);
  }, []);

  const pushSnapshot = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!canvas || !ctx) return;
    const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
    undoStackRef.current.push(snap);
    if (undoStackRef.current.length > MAX_UNDO_STEPS) {
      undoStackRef.current.shift();
    }
    redoStackRef.current = [];
    syncHistoryFlags();
  }, [syncHistoryFlags]);

  // Load source image into working & original canvases
  useEffect(() => {
    if (!isOpen || !sourceUrl) return;
    let cancelled = false;
    setIsLoading(true);
    setErrorMsg(null);
    undoStackRef.current = [];
    redoStackRef.current = [];

    loadImageElement(sourceUrl)
      .then((img) => {
        if (cancelled) return;
        const maxDim = 900;
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));

        const orig = document.createElement('canvas');
        orig.width = w;
        orig.height = h;
        const origCtx = orig.getContext('2d', { willReadFrequently: true });
        origCtx?.drawImage(img, 0, 0, w, h);
        originalCanvasRef.current = orig;

        const work = canvasRef.current;
        if (work) {
          work.width = w;
          work.height = h;
          const workCtx = work.getContext('2d', { willReadFrequently: true });
          if (workCtx) {
            workCtx.clearRect(0, 0, w, h);
            workCtx.drawImage(orig, 0, 0);
            if (autoCleanOnOpen) {
              removeSolidBackground(work, { tolerance: 34, feather: 2, trim: false });
            }
            pushSnapshot();
          }
        }
      })
      .catch(() => {
        if (!cancelled) {
          setErrorMsg(
            'Could not read pixels from this image URL (CORS restricted). Upload from Camera or Camera Roll for full cutout editing.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, sourceUrl, autoCleanOnOpen, pushSnapshot]);

  if (!isOpen) return null;

  const handleAutoClean = () => {
    const work = canvasRef.current;
    const orig = originalCanvasRef.current;
    if (!work || !orig) return;
    const ctx = work.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.clearRect(0, 0, work.width, work.height);
    ctx.drawImage(orig, 0, 0);
    removeSolidBackground(work, { tolerance, feather, trim: false });
    pushSnapshot();
  };

  const handleResetOriginal = () => {
    const work = canvasRef.current;
    const orig = originalCanvasRef.current;
    if (!work || !orig) return;
    const ctx = work.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.clearRect(0, 0, work.width, work.height);
    ctx.drawImage(orig, 0, 0);
    pushSnapshot();
  };

  const handleUndo = () => {
    if (undoStackRef.current.length <= 1) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!canvas || !ctx) return;
    const current = undoStackRef.current.pop()!;
    redoStackRef.current.push(current);
    const prev = undoStackRef.current[undoStackRef.current.length - 1];
    ctx.putImageData(prev, 0, 0);
    syncHistoryFlags();
  };

  const handleRedo = () => {
    if (redoStackRef.current.length === 0) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!canvas || !ctx) return;
    const next = redoStackRef.current.pop()!;
    undoStackRef.current.push(next);
    ctx.putImageData(next, 0, 0);
    syncHistoryFlags();
  };

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const paintBrushStroke = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const work = canvasRef.current;
    const orig = originalCanvasRef.current;
    if (!work || !orig) return;
    const ctx = work.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const steps = Math.ceil(dist / Math.max(2, brushSize * 0.2));

    for (let i = 0; i <= steps; i++) {
      const px = from.x + (dx * i) / steps;
      const py = from.y + (dy * i) / steps;

      if (tool === 'eraser') {
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        const grad = ctx.createRadialGradient(px, py, brushSize * 0.35, px, py, brushSize * 0.5);
        grad.addColorStop(0, 'rgba(0,0,0,1)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, brushSize * 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (tool === 'restore') {
        ctx.save();
        ctx.beginPath();
        ctx.arc(px, py, brushSize * 0.5, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(orig, 0, 0);
        ctx.restore();
      }
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current || isLoading) return;
    const pt = getCanvasPoint(e);

    if (tool === 'wand') {
      removeRegionAtPoint(canvasRef.current, pt.x, pt.y, { tolerance, feather });
      pushSnapshot();
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    lastPointRef.current = pt;
    paintBrushStroke(pt, pt);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !lastPointRef.current || tool === 'wand') return;
    const pt = getCanvasPoint(e);
    paintBrushStroke(lastPointRef.current, pt);
    lastPointRef.current = pt;
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    pushSnapshot();
  };

  const handleExport = async () => {
    const work = canvasRef.current;
    if (!work) return;
    setIsExporting(true);
    try {
      const finalCanvas = trimOutput ? trimTransparentCanvas(work, 8) : work;
      const blob = await new Promise<Blob | null>((resolve) =>
        finalCanvas.toBlob((b) => resolve(b), 'image/webp', 0.92)
      );
      if (blob) {
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(String(reader.result));
          reader.readAsDataURL(blob);
        });
        onSave({ dataUrl, blob });
      } else {
        const pngDataUrl = finalCanvas.toDataURL('image/png');
        const fallbackBlob = await (await fetch(pngDataUrl)).blob();
        onSave({ dataUrl: pngDataUrl, blob: fallbackBlob });
      }
      onClose();
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[65] flex items-center justify-center bg-black/75 backdrop-blur-sm safe-modal overflow-y-auto">
      <div className="w-full max-w-2xl bg-[#FAF7F2] rounded-3xl shadow-2xl border border-[#C5A059]/40 overflow-hidden my-auto max-h-[94dvh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 bg-[#3C2F2F] text-white flex items-center justify-between shrink-0">
          <div>
            <h3 className="font-serif font-bold text-base sm:text-lg leading-tight">
              {title || t.cutoutEditorTitle}
            </h3>
            <p className="text-[11px] text-[#E6DDD0]">{t.cutoutEditorSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white/80 hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="px-4 py-3 bg-white border-b border-[#E6DDD0] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleAutoClean}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold cursor-pointer min-h-[40px]"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t.autoCleanBackdrop}</span>
            </button>

            <button
              type="button"
              onClick={() => setTool('wand')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer min-h-[40px] ${
                tool === 'wand'
                  ? 'bg-[#3C2F2F] text-[#F3DFB0] border-[#3C2F2F]'
                  : 'bg-[#FAF7F2] text-[#3C2F2F] border-[#D8CFC4]'
              }`}
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>{t.magicWandTool}</span>
            </button>

            <button
              type="button"
              onClick={() => setTool('eraser')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer min-h-[40px] ${
                tool === 'eraser'
                  ? 'bg-[#3C2F2F] text-[#F3DFB0] border-[#3C2F2F]'
                  : 'bg-[#FAF7F2] text-[#3C2F2F] border-[#D8CFC4]'
              }`}
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>{t.eraserTool}</span>
            </button>

            <button
              type="button"
              onClick={() => setTool('restore')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer min-h-[40px] ${
                tool === 'restore'
                  ? 'bg-[#3C2F2F] text-[#F3DFB0] border-[#3C2F2F]'
                  : 'bg-[#FAF7F2] text-[#3C2F2F] border-[#D8CFC4]'
              }`}
            >
              <Paintbrush className="w-3.5 h-3.5" />
              <span>{t.restoreTool}</span>
            </button>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleUndo}
              disabled={!canUndo}
              title="Undo"
              className="w-9 h-9 rounded-xl border border-[#D8CFC4] bg-[#FAF7F2] flex items-center justify-center text-[#3C2F2F] disabled:opacity-35 cursor-pointer"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={!canRedo}
              title="Redo"
              className="w-9 h-9 rounded-xl border border-[#D8CFC4] bg-[#FAF7F2] flex items-center justify-center text-[#3C2F2F] disabled:opacity-35 cursor-pointer"
            >
              <Redo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleResetOriginal}
              title="Reset original"
              className="w-9 h-9 rounded-xl border border-[#D8CFC4] bg-[#FAF7F2] flex items-center justify-center text-[#3C2F2F] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sliders */}
        <div className="px-5 py-2.5 bg-[#F3EDE3] border-b border-[#E6DDD0] grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs shrink-0">
          <label className="flex flex-col gap-1">
            <span className="font-bold text-[#3C2F2F] flex justify-between">
              <span>{t.toleranceLabel}</span>
              <span className="text-[#B84A34]">{tolerance}</span>
            </span>
            <input
              type="range"
              min={8}
              max={85}
              value={tolerance}
              onChange={(e) => setTolerance(Number(e.target.value))}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-bold text-[#3C2F2F] flex justify-between">
              <span>{t.edgeFeatherLabel}</span>
              <span className="text-[#B84A34]">{feather}px</span>
            </span>
            <input
              type="range"
              min={0}
              max={3}
              value={feather}
              onChange={(e) => setFeather(Number(e.target.value))}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-bold text-[#3C2F2F] flex justify-between">
              <span>{t.brushSizeLabel}</span>
              <span className="text-[#B84A34]">{brushSize}px</span>
            </span>
            <input
              type="range"
              min={8}
              max={64}
              value={brushSize}
              onChange={(e) => setBrushSize(Number(e.target.value))}
            />
          </label>
        </div>

        {/* Canvas Workspace with Checkerboard Transparency Grid */}
        <div className="flex-1 p-4 flex items-center justify-center overflow-auto min-h-[280px]">
          {errorMsg ? (
            <div className="p-5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs max-w-md text-center">
              {errorMsg}
            </div>
          ) : (
            <div
              className="relative rounded-2xl overflow-hidden border border-[#C5A059]/50 shadow-inner flex items-center justify-center"
              style={{
                backgroundImage:
                  'linear-gradient(45deg, #e5dfd5 25%, transparent 25%), linear-gradient(-45deg, #e5dfd5 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e5dfd5 75%), linear-gradient(-45deg, transparent 75%, #e5dfd5 75%)',
                backgroundSize: '18px 18px',
                backgroundPosition: '0 0, 0 9px, 9px -9px, -9px 0px',
                backgroundColor: '#faf7f2',
              }}
            >
              {isLoading && (
                <div className="absolute inset-0 z-10 bg-[#FAF7F2]/80 flex items-center justify-center">
                  <Loader2 className="w-7 h-7 animate-spin text-[#B84A34]" />
                </div>
              )}
              <canvas
                ref={canvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className="max-h-[46dvh] max-w-full w-auto h-auto touch-none select-none"
                style={{
                  cursor: tool === 'wand' ? 'crosshair' : 'cell',
                }}
              />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-white border-t border-[#E6DDD0] flex items-center justify-between gap-3 shrink-0">
          <p className="text-[11px] text-[#6B5E58] hidden sm:block">
            {tool === 'wand'
              ? t.wandHint
              : tool === 'eraser'
              ? t.eraserHint
              : t.restoreHint}
          </p>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-[#D8CFC4] text-xs font-bold text-[#3C2F2F] hover:bg-[#FAF7F2] cursor-pointer min-h-[44px]"
            >
              {t.cancel}
            </button>
            <button
              type="button"
              disabled={isExporting || Boolean(errorMsg)}
              onClick={handleExport}
              className="px-5 py-2.5 rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer min-h-[44px] disabled:opacity-50"
            >
              {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              <span>{t.applyCutout}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
