/**
 * Zero-AI Pure HTML5 Canvas Backdrop Removal & Studio Asset Transparency Cache.
 *
 * Engineered specifically for studio fashion photography & cyclorama backdrops:
 * 1. Row-aware per-scanline border color estimation (handles vertical cyclorama lighting falloff
 *    from bright ceiling white to soft floor shadow without misclassifying cream garments!).
 * 2. Chroma / Warmth protection (weights R-B warmth & HSV saturation 3.2x so ivory/cream wool,
 *    beige tank tops, and fair skin highlights are NEVER eroded into holes).
 * 3. Sobel 3x3 edge-gradient barrier so flood-fill halts cleanly at crisp garment seams/hems.
 * 4. Iterative Int32Array stack flood-fill (never recursive) + 1-2px anti-aliased edge feathering.
 */

export interface CutoutOptions {
  /** Chroma-weighted distance tolerance from scanline backdrop color (default 26, range 8..90) */
  tolerance?: number;
  /** Soft edge feathering radius in pixels (default 1, range 0..3) */
  feather?: number;
  /** Optional bounding-box trim for isolated garments */
  trim?: boolean;
  /** Also knock out enclosed pure-neutral white holes (e.g. between trouser legs) */
  knockoutEnclosedPureWhite?: boolean;
  /** Maximum canvas dimension for fast interactive processing (default 1024) */
  maxDimension?: number;
}

interface RowBackdropSample {
  leftR: number;
  leftG: number;
  leftB: number;
  rightR: number;
  rightG: number;
  rightB: number;
}

/**
 * Estimates per-scanline left and right cyclorama backdrop colors so vertical studio
 * lighting gradients are tracked accurately row-by-row.
 */
function buildRowBackdropProfile(
  data: Uint8ClampedArray,
  width: number,
  height: number
): RowBackdropSample[] {
  const cornerIdxTL = (Math.min(4, height - 1) * width + Math.min(4, width - 1)) * 4;
  const fallbackR = data[cornerIdxTL] || 250;
  const fallbackG = data[cornerIdxTL + 1] || 250;
  const fallbackB = data[cornerIdxTL + 2] || 248;

  const rows: RowBackdropSample[] = new Array(height);
  let prevLR = fallbackR;
  let prevLG = fallbackG;
  let prevLB = fallbackB;
  let prevRR = fallbackR;
  let prevRG = fallbackG;
  let prevRB = fallbackB;

  const margin = Math.min(6, Math.max(1, Math.floor(width * 0.015)));

  for (let y = 0; y < height; y++) {
    const pL = (y * width + margin) * 4;
    const pR = (y * width + (width - 1 - margin)) * 4;

    const lR = data[pL];
    const lG = data[pL + 1];
    const lB = data[pL + 2];
    const lChroma = Math.max(lR, lG, lB) - Math.min(lR, lG, lB);
    const lBright = (lR + lG + lB) / 3;

    // Only accept border sample as backdrop if it is low-chroma studio neutral/light
    if (lBright > 195 && lChroma < 18) {
      prevLR = Math.round(prevLR * 0.7 + lR * 0.3);
      prevLG = Math.round(prevLG * 0.7 + lG * 0.3);
      prevLB = Math.round(prevLB * 0.7 + lB * 0.3);
    }

    const rR = data[pR];
    const rG = data[pR + 1];
    const rB = data[pR + 2];
    const rChroma = Math.max(rR, rG, rB) - Math.min(rR, rG, rB);
    const rBright = (rR + rG + rB) / 3;

    if (rBright > 195 && rChroma < 18) {
      prevRR = Math.round(prevRR * 0.7 + rR * 0.3);
      prevRG = Math.round(prevRG * 0.7 + rG * 0.3);
      prevRB = Math.round(prevRB * 0.7 + rB * 0.3);
    }

    rows[y] = {
      leftR: prevLR,
      leftG: prevLG,
      leftB: prevLB,
      rightR: prevRR,
      rightG: prevRG,
      rightB: prevRB,
    };
  }

  return rows;
}

/**
 * Computes 3x3 Sobel gradient magnitude combining luma and R-B warmth so crisp garment
 * silhouettes act as natural barriers against flood-fill bleed.
 */
function computeEdgeMagnitude(
  data: Uint8ClampedArray,
  width: number,
  height: number
): Uint16Array {
  const total = width * height;
  const signal = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    const p = i * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    // Combine luminance + amplified warm chroma (R - B) so cream-on-white edges stand out sharply
    signal[i] = 0.299 * r + 0.587 * g + 0.114 * b + Math.abs(r - b) * 1.8;
  }

  const edges = new Uint16Array(total);
  for (let y = 1; y < height - 1; y++) {
    const rowOff = y * width;
    for (let x = 1; x < width - 1; x++) {
      const i = rowOff + x;
      const tl = signal[i - width - 1];
      const tc = signal[i - width];
      const tr = signal[i - width + 1];
      const ml = signal[i - 1];
      const mr = signal[i + 1];
      const bl = signal[i + width - 1];
      const bc = signal[i + width];
      const br = signal[i + width + 1];

      const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
      const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
      edges[i] = Math.min(65535, Math.round(Math.hypot(gx, gy)));
    }
  }
  return edges;
}

/**
 * Chroma-protected perceptual distance between pixel RGB and expected backdrop RGB.
 * Warm cream wool, ivory silk, beige rib-knit, and fair skin carry distinct R-B warmth
 * and saturation that separates them cleanly from neutral studio white/grey cycloramas.
 */
function chromaProtectedDistSq(
  r: number,
  g: number,
  b: number,
  bgR: number,
  bgG: number,
  bgB: number
): number {
  const dr = r - bgR;
  const dg = g - bgG;
  const db = b - bgB;

  const pixWarmth = r - b;
  const bgWarmth = bgR - bgB;
  const dWarmth = (pixWarmth - bgWarmth) * 3.1;

  const pixSat = Math.max(r, g, b) - Math.min(r, g, b);
  const bgSat = Math.max(bgR, bgG, bgB) - Math.min(bgR, bgG, bgB);
  const dSat = Math.max(0, pixSat - bgSat) * 2.4;

  return dr * dr + dg * dg + db * db + dWarmth * dWarmth + dSat * dSat;
}

function featherCutoutBoundary(
  data: Uint8ClampedArray,
  removedMask: Uint8Array,
  width: number,
  height: number,
  featherRadius: number
): void {
  if (featherRadius <= 0) return;

  const total = width * height;
  const dist = new Uint8Array(total);
  dist.fill(255);

  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  for (let i = 0; i < total; i++) {
    if (removedMask[i] === 1) {
      dist[i] = 0;
    } else if (data[i * 4 + 3] > 0) {
      const x = i % width;
      const y = (i - x) / width;
      if (
        (x > 0 && removedMask[i - 1] === 1) ||
        (x < width - 1 && removedMask[i + 1] === 1) ||
        (y > 0 && removedMask[i - width] === 1) ||
        (y < height - 1 && removedMask[i + width] === 1)
      ) {
        dist[i] = 1;
        queue[tail++] = i;
      }
    }
  }

  while (head < tail) {
    const idx = queue[head++];
    const d = dist[idx];
    if (d >= featherRadius) continue;

    const x = idx % width;
    const y = (idx - x) / width;
    const nextD = d + 1;

    if (x > 0 && dist[idx - 1] > nextD) {
      dist[idx - 1] = nextD;
      queue[tail++] = idx - 1;
    }
    if (x > 0 && x < width - 1 && dist[idx + 1] > nextD) {
      dist[idx + 1] = nextD;
      queue[tail++] = idx + 1;
    }
    if (y > 0 && dist[idx - width] > nextD) {
      dist[idx - width] = nextD;
      queue[tail++] = idx - width;
    }
    if (y < height - 1 && dist[idx + width] > nextD) {
      dist[idx + width] = nextD;
      queue[tail++] = idx + width;
    }
  }

  for (let i = 0; i < total; i++) {
    const d = dist[i];
    if (d >= 1 && d <= featherRadius) {
      const p = i * 4;
      const curA = data[p + 3];
      if (curA === 0) continue;
      const alphaFactor = Math.min(1, (d + 0.35) / (featherRadius + 0.65));
      data[p + 3] = Math.round(curA * alphaFactor);
    }
  }
}

/**
 * Iterative stack-based flood-fill starting from the 4 corners and perimeter pixels,
 * using row-aware cyclorama background tracking, chroma protection, and Sobel edge barriers.
 */
export function removeSolidBackground(
  canvas: HTMLCanvasElement,
  options: CutoutOptions = {}
): HTMLCanvasElement {
  const tolerance = options.tolerance ?? 26;
  const feather = options.feather ?? 1;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return canvas;

  const { width, height } = canvas;
  if (width === 0 || height === 0) return canvas;

  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;
  const total = width * height;

  const rowBg = buildRowBackdropProfile(data, width, height);
  const edges = computeEdgeMagnitude(data, width, height);

  // Scale tolerance squared for our chroma-expanded metric
  const tolSq = tolerance * tolerance * 3.2;
  const edgeBarrier = Math.max(42, Math.round(tolerance * 2.1));

  const visited = new Uint8Array(total);
  const removed = new Uint8Array(total);
  const stack = new Int32Array(total);
  let sp = 0;

  const getExpectedBg = (x: number, y: number): [number, number, number] => {
    const row = rowBg[y];
    const t = width > 1 ? x / (width - 1) : 0;
    return [
      Math.round(row.leftR * (1 - t) + row.rightR * t),
      Math.round(row.leftG * (1 - t) + row.rightG * t),
      Math.round(row.leftB * (1 - t) + row.rightB * t),
    ];
  };

  const seedIfMatches = (x: number, y: number) => {
    const idx = y * width + x;
    if (visited[idx]) return;
    const p = idx * 4;
    if (data[p + 3] < 15) {
      visited[idx] = 1;
      removed[idx] = 1;
      stack[sp++] = idx;
      return;
    }
    const [bgR, bgG, bgB] = getExpectedBg(x, y);
    const dSq = chromaProtectedDistSq(data[p], data[p + 1], data[p + 2], bgR, bgG, bgB);
    const isPureNeutralWhite =
      data[p] >= 249 &&
      data[p + 1] >= 249 &&
      data[p + 2] >= 247 &&
      Math.max(data[p], data[p + 1], data[p + 2]) - Math.min(data[p], data[p + 1], data[p + 2]) <= 5;

    if (dSq <= tolSq * 1.15 || isPureNeutralWhite) {
      visited[idx] = 1;
      stack[sp++] = idx;
    }
  };

  for (let x = 0; x < width; x++) {
    seedIfMatches(x, 0);
    seedIfMatches(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    seedIfMatches(0, y);
    seedIfMatches(width - 1, y);
  }

  while (sp > 0) {
    const idx = stack[--sp];
    const p = idx * 4;
    data[p + 3] = 0;
    removed[idx] = 1;

    const x = idx % width;
    const y = (idx - x) / width;

    const tryPush = (nIdx: number, nx: number, ny: number) => {
      if (visited[nIdx]) return;
      const np = nIdx * 4;
      if (data[np + 3] < 15) {
        visited[nIdx] = 1;
        stack[sp++] = nIdx;
        return;
      }

      const nr = data[np];
      const ng = data[np + 1];
      const nb = data[np + 2];
      const [bgR, bgG, bgB] = getExpectedBg(nx, ny);
      const dBg = chromaProtectedDistSq(nr, ng, nb, bgR, bgG, bgB);

      // Pure flat white always passes; otherwise halt at sharp Sobel garment edges
      if (dBg <= 36 || (dBg <= tolSq && edges[nIdx] <= edgeBarrier)) {
        visited[nIdx] = 1;
        stack[sp++] = nIdx;
      }
    };

    if (x > 0) tryPush(idx - 1, x - 1, y);
    if (x < width - 1) tryPush(idx + 1, x + 1, y);
    if (y > 0) tryPush(idx - width, x, y - 1);
    if (y < height - 1) tryPush(idx + width, x, y + 1);
  }

  // Knock out enclosed pure neutral studio-white pockets (e.g. between sleeve & torso or legs)
  // while strictly preserving warm cream/ivory fabrics (which have R - B >= 10).
  if (options.knockoutEnclosedPureWhite) {
    for (let i = 0; i < total; i++) {
      if (removed[i]) continue;
      const p = i * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      if (r >= 251 && g >= 251 && b >= 250 && sat <= 3 && edges[i] < 28) {
        data[p + 3] = 0;
        removed[i] = 1;
      }
    }
  }

  featherCutoutBoundary(data, removed, width, height, feather);
  ctx.putImageData(imgData, 0, 0);

  if (options.trim) {
    return trimTransparentCanvas(canvas, 4);
  }
  return canvas;
}

/**
 * Iterative Magic Wand flood-fill starting from an arbitrary canvas pixel coordinate (x, y).
 */
export function removeRegionAtPoint(
  canvas: HTMLCanvasElement,
  startX: number,
  startY: number,
  options: CutoutOptions = {}
): HTMLCanvasElement {
  const tolerance = options.tolerance ?? 28;
  const feather = options.feather ?? 1;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return canvas;

  const { width, height } = canvas;
  const sx = Math.max(0, Math.min(width - 1, Math.round(startX)));
  const sy = Math.max(0, Math.min(height - 1, Math.round(startY)));

  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;
  const total = width * height;

  const startIdx = sy * width + sx;
  const sp0 = startIdx * 4;
  if (data[sp0 + 3] < 10) return canvas;

  const targetR = data[sp0];
  const targetG = data[sp0 + 1];
  const targetB = data[sp0 + 2];
  const tolSq = tolerance * tolerance * 3.2;

  const visited = new Uint8Array(total);
  const removed = new Uint8Array(total);
  const stack = new Int32Array(total);
  let sp = 0;

  visited[startIdx] = 1;
  stack[sp++] = startIdx;

  while (sp > 0) {
    const idx = stack[--sp];
    const p = idx * 4;
    data[p + 3] = 0;
    removed[idx] = 1;

    const x = idx % width;
    const y = (idx - x) / width;

    const tryPush = (nIdx: number) => {
      if (visited[nIdx]) return;
      const np = nIdx * 4;
      if (data[np + 3] < 10) return;
      const dSq = chromaProtectedDistSq(
        data[np],
        data[np + 1],
        data[np + 2],
        targetR,
        targetG,
        targetB
      );
      if (dSq <= tolSq) {
        visited[nIdx] = 1;
        stack[sp++] = nIdx;
      }
    };

    if (x > 0) tryPush(idx - 1);
    if (x < width - 1) tryPush(idx + 1);
    if (y > 0) tryPush(idx - width);
    if (y < height - 1) tryPush(idx + width);
  }

  featherCutoutBoundary(data, removed, width, height, feather);
  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

/**
 * Crops excess transparent padding around a cutout canvas so garments map tightly onto body landmarks.
 */
export function trimTransparentCanvas(
  source: HTMLCanvasElement,
  padding = 4
): HTMLCanvasElement {
  const ctx = source.getContext('2d', { willReadFrequently: true });
  if (!ctx) return source;
  const { width, height } = source;
  const data = ctx.getImageData(0, 0, width, height).data;

  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;
  let found = false;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 24) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
        found = true;
      }
    }
  }

  if (!found) return source;

  const cropX = Math.max(0, minX - padding);
  const cropY = Math.max(0, minY - padding);
  const cropW = Math.min(width - cropX, maxX - minX + 1 + padding * 2);
  const cropH = Math.min(height - cropY, maxY - minY + 1 + padding * 2);

  const out = document.createElement('canvas');
  out.width = cropW;
  out.height = cropH;
  const outCtx = out.getContext('2d');
  if (outCtx) {
    outCtx.drawImage(source, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
  }
  return out;
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

// Versioned in-memory blob URL cache for studio2d models & starter garments
const transparentAssetCache = new Map<string, Promise<string>>();

export function loadTransparentStudioAsset(
  url: string,
  options: CutoutOptions = {}
): Promise<string> {
  const cacheKey = `v3::${url}::t=${options.tolerance ?? 26}::f=${options.feather ?? 1}::trim=${Boolean(
    options.trim
  )}::enc=${Boolean(options.knockoutEnclosedPureWhite)}::max=${options.maxDimension ?? 960}`;

  const existing = transparentAssetCache.get(cacheKey);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const img = await loadImageElement(url);
      const maxDim = options.maxDimension ?? 960;
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return url;
      ctx.drawImage(img, 0, 0, w, h);

      const processed = removeSolidBackground(canvas, {
        tolerance: options.tolerance ?? 26,
        feather: options.feather ?? 1,
        trim: options.trim ?? false,
        knockoutEnclosedPureWhite: options.knockoutEnclosedPureWhite ?? false,
      });

      const blob = await new Promise<Blob | null>((resolve) =>
        processed.toBlob((b) => resolve(b), 'image/webp', 0.92)
      );
      if (blob) {
        return URL.createObjectURL(blob);
      }
      return processed.toDataURL('image/png');
    } catch {
      return url;
    }
  })();

  transparentAssetCache.set(cacheKey, promise);
  return promise;
}
