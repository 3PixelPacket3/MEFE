/**
 * Zero-AI Pure HTML5 Canvas Backdrop Removal & Studio Asset Transparency Cache.
 * Uses an iterative Int32Array stack flood-fill (never recursive) from perimeter
 * pixels with 1-2px anti-aliased edge feathering and white-halo defringing.
 */

export interface CutoutOptions {
  /** Euclidean RGB tolerance from sampled backdrop color (default 36, range 8..90) */
  tolerance?: number;
  /** Soft edge feathering radius in pixels (default 2, range 0..3) */
  feather?: number;
  /** Optional bounding-box trim for isolated garments */
  trim?: boolean;
  /** Maximum canvas dimension for fast interactive processing (default 1024) */
  maxDimension?: number;
}

/**
 * Computes average backdrop RGB from the 4 corners + evenly sampled perimeter pixels.
 */
function samplePerimeterColor(
  data: Uint8ClampedArray,
  width: number,
  height: number
): [number, number, number] {
  const samples: Array<[number, number, number]> = [];
  const pushPixel = (x: number, y: number) => {
    const idx = (y * width + x) * 4;
    if (data[idx + 3] < 20) return;
    samples.push([data[idx], data[idx + 1], data[idx + 2]]);
  };

  // Corners (weighted heavier)
  const inset = Math.min(4, Math.floor(Math.min(width, height) / 20));
  for (let i = 0; i < 3; i++) {
    pushPixel(inset, inset);
    pushPixel(width - 1 - inset, inset);
    pushPixel(inset, height - 1 - inset);
    pushPixel(width - 1 - inset, height - 1 - inset);
  }

  // Perimeter samples
  const stepX = Math.max(1, Math.floor(width / 24));
  const stepY = Math.max(1, Math.floor(height / 24));
  for (let x = 0; x < width; x += stepX) {
    pushPixel(x, 0);
    pushPixel(x, height - 1);
  }
  for (let y = 0; y < height; y += stepY) {
    pushPixel(0, y);
    pushPixel(width - 1, y);
  }

  if (samples.length === 0) return [255, 255, 255];

  // Use median-ish bright cluster (studio backgrounds are typically uniform near-white/cream)
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  for (const [r, g, b] of samples) {
    rSum += r;
    gSum += g;
    bSum += b;
  }
  return [
    Math.round(rSum / samples.length),
    Math.round(gSum / samples.length),
    Math.round(bSum / samples.length),
  ];
}

function colorDistSq(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return dr * dr + dg * dg + db * db;
}

/**
 * Applies soft 1-2px edge feathering and subtle fringe darkening along the newly cut boundary
 * so studio subjects sit crisply on cream or espresso dark surfaces with zero harsh white halo.
 */
function featherCutoutBoundary(
  data: Uint8ClampedArray,
  removedMask: Uint8Array,
  width: number,
  height: number,
  featherRadius: number,
  bgColor: [number, number, number]
): void {
  if (featherRadius <= 0) return;

  const total = width * height;
  // Distance map: 0 = removed background, 1..featherRadius = edge band, 255 = deep foreground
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
      // Check if 4-connected to a removed background pixel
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

  // Multi-source BFS up to featherRadius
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
    if (x < width - 1 && dist[idx + 1] > nextD) {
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

  const [bgR, bgG, bgB] = bgColor;
  for (let i = 0; i < total; i++) {
    const d = dist[i];
    if (d >= 1 && d <= featherRadius) {
      const p = i * 4;
      const curA = data[p + 3];
      if (curA === 0) continue;

      const factor = d / (featherRadius + 0.65);
      // Reduce opacity more strongly on pixels that are still close in color to the backdrop
      const cDist = Math.sqrt(colorDistSq(data[p], data[p + 1], data[p + 2], bgR, bgG, bgB));
      const colorBias = Math.min(1, cDist / 90);
      const nextAlpha = Math.round(curA * (0.35 * factor + 0.65 * Math.min(1, factor + colorBias * 0.45)));
      data[p + 3] = Math.max(0, Math.min(255, nextAlpha));
    }
  }
}

/**
 * Iterative stack-based flood-fill starting from the 4 corners and perimeter pixels.
 * Removes contiguous solid studio white/near-white backdrops deterministically with zero AI.
 */
export function removeSolidBackground(
  canvas: HTMLCanvasElement,
  options: CutoutOptions = {}
): HTMLCanvasElement {
  const tolerance = options.tolerance ?? 22;
  const feather = options.feather ?? 1;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return canvas;

  const { width, height } = canvas;
  if (width === 0 || height === 0) return canvas;

  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;
  const total = width * height;

  const [bgR, bgG, bgB] = samplePerimeterColor(data, width, height);
  const tolSq = tolerance * tolerance * 3;
  // Tight local neighbor similarity prevents bleeding into cream fabrics or skin highlights
  const localTolSq = Math.pow(Math.max(10, tolerance * 0.55), 2) * 3;

  const visited = new Uint8Array(total);
  const removed = new Uint8Array(total);
  const stack = new Int32Array(total);
  let sp = 0;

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
    const dSq = colorDistSq(data[p], data[p + 1], data[p + 2], bgR, bgG, bgB);
    const isNearWhite = data[p] > 244 && data[p + 1] > 243 && data[p + 2] > 240;
    if (dSq <= tolSq * 1.1 || isNearWhite) {
      visited[idx] = 1;
      stack[sp++] = idx;
    }
  };

  // Seed 4 corners & entire perimeter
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
    const curR = data[p];
    const curG = data[p + 1];
    const curB = data[p + 2];

    data[p + 3] = 0;
    removed[idx] = 1;

    const x = idx % width;
    const y = (idx - x) / width;

    const tryPush = (nIdx: number) => {
      if (visited[nIdx]) return;
      const np = nIdx * 4;
      if (data[np + 3] < 15) {
        visited[nIdx] = 1;
        stack[sp++] = nIdx;
        return;
      }
      const dBg = colorDistSq(data[np], data[np + 1], data[np + 2], bgR, bgG, bgB);
      if (dBg <= tolSq) {
        visited[nIdx] = 1;
        stack[sp++] = nIdx;
        return;
      }
      // Subtle lighting gradient allowance without eroding cream garments or fair skin highlights
      const dLocal = colorDistSq(data[np], data[np + 1], data[np + 2], curR, curG, curB);
      if (dBg <= tolSq * 1.35 && dLocal <= localTolSq) {
        visited[nIdx] = 1;
        stack[sp++] = nIdx;
      }
    };

    if (x > 0) tryPush(idx - 1);
    if (x < width - 1) tryPush(idx + 1);
    if (y > 0) tryPush(idx - width);
    if (y < height - 1) tryPush(idx + width);
  }

  featherCutoutBoundary(data, removed, width, height, feather, [bgR, bgG, bgB]);
  ctx.putImageData(imgData, 0, 0);

  if (options.trim) {
    return trimTransparentCanvas(canvas, 6);
  }
  return canvas;
}

/**
 * Iterative Magic Wand flood-fill starting from an arbitrary canvas pixel coordinate (x, y).
 * Knocks out contiguous pixels matching the tapped pixel's color.
 */
export function removeRegionAtPoint(
  canvas: HTMLCanvasElement,
  startX: number,
  startY: number,
  options: CutoutOptions = {}
): HTMLCanvasElement {
  const tolerance = options.tolerance ?? 32;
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
  const tolSq = tolerance * tolerance * 3;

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
      const dSq = colorDistSq(data[np], data[np + 1], data[np + 2], targetR, targetG, targetB);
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

  featherCutoutBoundary(data, removed, width, height, feather, [targetR, targetG, targetB]);
  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

/**
 * Crops excess transparent padding around a cutout canvas so garments snap tightly onto anchors.
 */
export function trimTransparentCanvas(
  source: HTMLCanvasElement,
  padding = 6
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
      if (data[(y * width + x) * 4 + 3] > 20) {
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

// In-memory blob URL cache for studio2d models & starter garments
const transparentAssetCache = new Map<string, Promise<string>>();

/**
 * Loads a studio image (e.g. bodies/*.jpg or starter/*.jpg), runs pure-canvas white backdrop
 * removal, and caches the resulting transparent blob URL in memory for instant reuse.
 */
export function loadTransparentStudioAsset(
  url: string,
  options: CutoutOptions = {}
): Promise<string> {
  const cacheKey = `${url}::t=${options.tolerance ?? 36}::f=${options.feather ?? 2}::trim=${Boolean(
    options.trim
  )}::max=${options.maxDimension ?? 960}`;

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
        tolerance: options.tolerance ?? 36,
        feather: options.feather ?? 2,
        trim: options.trim ?? false,
      });

      const blob = await new Promise<Blob | null>((resolve) =>
        processed.toBlob((b) => resolve(b), 'image/webp', 0.9)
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
