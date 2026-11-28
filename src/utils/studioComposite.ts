import { AvatarConfig, ClosetItem, DEFAULT_FACE_TRANSFORM, OutfitItemPlacement } from '../types';
import { CATEGORY_ANCHORS, resolveStudioModel } from '../data/studioAnchors';
import { loadImageElement, loadTransparentStudioAsset } from './canvasCutout';

export interface CompositeLayer {
  item: ClosetItem;
  resolvedImageUrl: string;
  placement: OutfitItemPlacement;
}

/**
 * Draws an image into a target box using object-cover semantics (matching CSS object-cover).
 */
function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;

  const scale = Math.max(dw / iw, dh / ih);
  const sw = dw / scale;
  const sh = dh / scale;
  const sx = (iw - sw) / 2;
  const sy = (ih - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

/**
 * Draws an image centered inside a target box using object-contain semantics.
 */
function drawImageContain(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;

  const scale = Math.min(dw / iw, dh / ih);
  const rw = iw * scale;
  const rh = ih * scale;
  const rx = dx + (dw - rw) / 2;
  const ry = dy + (dh - rh) / 2;
  ctx.drawImage(img, rx, ry, rw, rh);
}

/**
 * Composites the active base avatar (preset cutout or custom full-body transparent cutout),
 * optional feathered oval face overlay, and all equipped transparent garment layers onto a
 * crisp 360x720 TRANSPARENT HTML5 Canvas (without stage_bg.jpg so the dressed figure floats
 * cleanly on calendar cells just like Alta).
 */
export async function compositeOutfitToTransparentWebP(params: {
  avatarConfig: AvatarConfig;
  layers: CompositeLayer[];
  width?: number;
  height?: number;
}): Promise<{ dataUrl: string; blob: Blob | null }> {
  const W = params.width ?? 360;
  const H = params.height ?? 720;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: '', blob: null };
  }

  ctx.clearRect(0, 0, W, H);

  const { avatarConfig, layers } = params;
  const modelSpec = resolveStudioModel(avatarConfig.baseModelId);

  // 1. Base Avatar Layer (transparent background!)
  try {
    if (avatarConfig.mode === 'custom_fullbody' && avatarConfig.customBodyUrl) {
      const bodyImg = await loadImageElement(avatarConfig.customBodyUrl);
      drawImageContain(ctx, bodyImg, W * 0.04, H * 0.03, W * 0.92, H * 0.94);
    } else {
      const transparentModelUrl = await loadTransparentStudioAsset(modelSpec.imageUrl, {
        tolerance: 20,
        feather: 1,
        trim: false,
      });
      const bodyImg = await loadImageElement(transparentModelUrl);
      drawImageCover(ctx, bodyImg, 0, 0, W, H);
    }
  } catch {
    // Continue even if base image fails
  }

  // 2. Optional Feathered Oval Face Swap Layer (when preset_with_face)
  if (avatarConfig.mode === 'preset_with_face' && avatarConfig.faceOverlayUrl) {
    try {
      const faceImg = await loadImageElement(avatarConfig.faceOverlayUrl);
      const ft = { ...DEFAULT_FACE_TRANSFORM, ...(avatarConfig.faceTransform || {}) };
      const ha = modelSpec.headAnchor;

      const cx = ((ha.centerXPct + ft.x) / 100) * W;
      const cy = ((ha.centerYPct + ft.y) / 100) * H;
      const fw = (ha.widthPct / 100) * W * ft.scale;
      const fh = (ha.heightPct / 100) * H * ft.scale;

      // Render feathered oval onto mini offscreen canvas
      const faceCanvas = document.createElement('canvas');
      faceCanvas.width = Math.max(16, Math.round(fw * 1.4));
      faceCanvas.height = Math.max(16, Math.round(fh * 1.4));
      const fCtx = faceCanvas.getContext('2d');
      if (fCtx) {
        const fcw = faceCanvas.width;
        const fch = faceCanvas.height;
        fCtx.save();
        const sepia = ft.warmth > 0 ? ft.warmth / 100 : 0;
        const saturate = 1 + ft.warmth / 80;
        fCtx.filter = `brightness(${ft.brightness}) saturate(${Math.max(0.6, saturate)}) sepia(${sepia})`;
        drawImageCover(fCtx, faceImg, 0, 0, fcw, fch);
        fCtx.restore();

        // Radial oval alpha feather mask
        fCtx.save();
        fCtx.globalCompositeOperation = 'destination-in';
        fCtx.translate(fcw / 2, fch / 2);
        fCtx.scale(1, fch / fcw);
        const radius = fcw * 0.45;
        const grad = fCtx.createRadialGradient(0, 0, radius * 0.62, 0, 0, radius);
        grad.addColorStop(0, 'rgba(0,0,0,1)');
        grad.addColorStop(0.8, 'rgba(0,0,0,0.88)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        fCtx.fillStyle = grad;
        fCtx.beginPath();
        fCtx.arc(0, 0, radius, 0, Math.PI * 2);
        fCtx.fill();
        fCtx.restore();

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((ft.rotation * Math.PI) / 180);
        ctx.drawImage(faceCanvas, -fcw / 2, -fch / 2);
        ctx.restore();
      }
    } catch {
      // Ignore if face photo is CORS-blocked
    }
  }

  // 3. Equipped Transparent Garment Layers sorted by zIndex
  const sortedLayers = [...layers].sort((a, b) => a.placement.zIndex - b.placement.zIndex);

  for (const layer of sortedLayers) {
    try {
      const img = await loadImageElement(layer.resolvedImageUrl);
      const anchor = CATEGORY_ANCHORS[layer.item.category] || CATEGORY_ANCHORS.tops;

      const boxW = (anchor.widthPct / 100) * W * layer.placement.scale;
      const boxH = (anchor.heightPct / 100) * H * layer.placement.scale;
      const centerX = ((anchor.leftPct + anchor.widthPct / 2 + layer.placement.x) / 100) * W;
      const centerY = ((anchor.topPct + anchor.heightPct / 2 + layer.placement.y) / 100) * H;

      ctx.save();
      ctx.shadowColor = 'rgba(27, 22, 21, 0.14)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 4;
      drawImageContain(ctx, img, centerX - boxW / 2, centerY - boxH / 2, boxW, boxH);
      ctx.restore();
    } catch {
      // Skip layer if inaccessible
    }
  }

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/webp', 0.88)
  );

  if (blob) {
    const dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result));
      reader.readAsDataURL(blob);
    });
    return { dataUrl, blob };
  }

  return { dataUrl: canvas.toDataURL('image/png'), blob: null };
}
