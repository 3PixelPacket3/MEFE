import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { storageBucket, auth } from '../lib/firebase';

export interface CompressedImageResult {
  blob: Blob;
  dataUrl: string;
  width: number;
  height: number;
  mimeType: string;
}

export interface UploadedImageResult {
  downloadUrl: string;
  storagePath: string | null;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function fileToDataUrl(file: File | Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return fileToDataUrl(blob);
}

/**
 * Compresses an image File, Blob, or data URL to WebP (max 1400px, quality 0.82).
 * Falls back to JPEG if browser lacks WebP encoding support.
 */
export async function compressImageToWebP(
  input: File | Blob | string,
  maxDimension = 1400,
  quality = 0.82
): Promise<CompressedImageResult> {
  const src = typeof input === 'string' ? input : await fileToDataUrl(input);
  const img = await loadImageElement(src);

  let { width, height } = img;
  if (width > maxDimension || height > maxDimension) {
    if (width >= height) {
      height = Math.round((height * maxDimension) / width);
      width = maxDimension;
    } else {
      width = Math.round((width * maxDimension) / height);
      height = maxDimension;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else {
          canvas.toBlob(
            (fallback) => (fallback ? resolve(fallback) : reject(new Error('Image compression failed'))),
            'image/jpeg',
            quality
          );
        }
      },
      'image/webp',
      quality
    );
  });

  const dataUrl = await blobToDataUrl(blob);
  return {
    blob,
    dataUrl,
    width: canvas.width,
    height: canvas.height,
    mimeType: blob.type || 'image/webp',
  };
}

/**
 * Client-side background removal for Avatar Studio garment layering.
 * Samples border pixels and performs edge-connected color-distance transparency
 * flood-fill with soft feathering to produce a clean transparent PNG.
 */
export async function removeImageBackgroundClient(
  input: File | Blob | string,
  tolerance = 46
): Promise<CompressedImageResult> {
  const src = typeof input === 'string' ? input : await fileToDataUrl(input);
  const img = await loadImageElement(src);

  const maxDim = 900;
  let { width, height } = img;
  if (width > maxDim || height > maxDim) {
    if (width >= height) {
      height = Math.round((height * maxDim) / width);
      width = maxDim;
    } else {
      width = Math.round((width * maxDim) / height);
      height = maxDim;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  ctx.drawImage(img, 0, 0, width, height);

  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;

  // Sample average background color from the 4 corners
  const corners = [
    0,
    (width - 1) * 4,
    (height - 1) * width * 4,
    ((height - 1) * width + (width - 1)) * 4,
  ];
  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  for (const idx of corners) {
    bgR += data[idx];
    bgG += data[idx + 1];
    bgB += data[idx + 2];
  }
  bgR /= corners.length;
  bgG /= corners.length;
  bgB /= corners.length;

  const visited = new Uint8Array(width * height);
  const queue: number[] = [];

  const colorDist = (pixelIdx: number) => {
    const i = pixelIdx * 4;
    const dr = data[i] - bgR;
    const dg = data[i + 1] - bgG;
    const db = data[i + 2] - bgB;
    return Math.sqrt(dr * dr + dg * dg + db * db);
  };

  // Seed flood-fill from image edges
  for (let x = 0; x < width; x++) {
    queue.push(x, (height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    queue.push(y * width, y * width + (width - 1));
  }

  while (queue.length > 0) {
    const p = queue.pop()!;
    if (visited[p]) continue;
    visited[p] = 1;

    const dist = colorDist(p);
    if (dist <= tolerance) {
      data[p * 4 + 3] = 0;
      const x = p % width;
      const y = Math.floor(p / width);
      if (x > 0 && !visited[p - 1]) queue.push(p - 1);
      if (x < width - 1 && !visited[p + 1]) queue.push(p + 1);
      if (y > 0 && !visited[p - width]) queue.push(p - width);
      if (y < height - 1 && !visited[p + width]) queue.push(p + width);
    } else if (dist <= tolerance * 1.45) {
      // Soft edge feather
      const alphaFactor = (dist - tolerance) / (tolerance * 0.45);
      data[p * 4 + 3] = Math.round(data[p * 4 + 3] * alphaFactor);
    }
  }

  ctx.putImageData(imgData, 0, 0);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('PNG export failed'))),
      'image/png'
    );
  });

  const dataUrl = await blobToDataUrl(blob);
  return {
    blob,
    dataUrl,
    width,
    height,
    mimeType: 'image/png',
  };
}

/**
 * Generates a tall 360x720 WebP composite snapshot of the dressed avatar for visual calendar cells.
 */
export async function generateOutfitSnapshotWebP(options: {
  avatarUrl?: string | null;
  skinTone?: string;
  hairColor?: string;
  items: Array<{
    imageUrl: string;
    transparentPngUrl?: string | null;
    category: string;
    name: string;
  }>;
  outfitName: string;
  moodTarget: string;
}): Promise<CompressedImageResult> {
  const W = 360;
  const H = 720;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas context unavailable');

  // Warm Cream studio gradient background
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#FAF7F2');
  grad.addColorStop(0.65, '#F3EDE3');
  grad.addColorStop(1, '#E7DDD0');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle champagne gold atelier frame
  ctx.strokeStyle = 'rgba(197, 160, 89, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, W - 20, H - 20);

  // Draw personalized avatar photo or styled mannequin silhouette
  let drewAvatar = false;
  if (options.avatarUrl) {
    try {
      const avImg = await loadImageElement(options.avatarUrl);
      const scale = Math.min((W - 48) / avImg.width, (H - 150) / avImg.height);
      const dw = avImg.width * scale;
      const dh = avImg.height * scale;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect((W - dw) / 2, 46, dw, dh, 18);
      ctx.clip();
      ctx.drawImage(avImg, (W - dw) / 2, 46, dw, dh);
      ctx.restore();
      drewAvatar = true;
    } catch {
      drewAvatar = false;
    }
  }

  if (!drewAvatar) {
    // Elegant stylized couture mannequin
    const skin = options.skinTone || '#E5BFA8';
    const hair = options.hairColor || '#3C2F2F';

    // Hair halo
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.ellipse(W / 2, 92, 34, 42, 0, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.ellipse(W / 2, 94, 24, 30, 0, 0, Math.PI * 2);
    ctx.fill();

    // Neck & torso silhouette
    ctx.fillStyle = skin;
    ctx.fillRect(W / 2 - 8, 122, 16, 22);

    ctx.fillStyle = '#E5DDD3';
    ctx.beginPath();
    ctx.moveTo(W / 2 - 48, 148);
    ctx.lineTo(W / 2 + 48, 148);
    ctx.lineTo(W / 2 + 34, 315);
    ctx.lineTo(W / 2 - 34, 315);
    ctx.closePath();
    ctx.fill();

    // Legs
    ctx.fillStyle = skin;
    ctx.fillRect(W / 2 - 30, 315, 22, 235);
    ctx.fillRect(W / 2 + 8, 315, 22, 235);
  }

  // Body zone coordinates for layered garments
  const zoneMap: Record<string, { x: number; y: number; w: number; h: number }> = {
    tops: { x: 88, y: 152, w: 184, h: 165 },
    outerwear: { x: 76, y: 146, w: 208, h: 195 },
    dresses: { x: 82, y: 154, w: 196, h: 315 },
    bottoms: { x: 96, y: 318, w: 168, h: 215 },
    shoes: { x: 112, y: 538, w: 136, h: 86 },
    accessories: { x: 240, y: 245, w: 94, h: 112 },
  };

  // Layer order: bottoms -> tops -> dresses -> outerwear -> shoes -> accessories
  const order = ['bottoms', 'tops', 'dresses', 'outerwear', 'shoes', 'accessories'];
  const sortedItems = [...options.items].sort(
    (a, b) => order.indexOf(a.category) - order.indexOf(b.category)
  );

  for (const item of sortedItems) {
    const zone = zoneMap[item.category] || { x: 96, y: 200, w: 168, h: 168 };
    const src = item.transparentPngUrl || item.imageUrl;
    try {
      const gImg = await loadImageElement(src);
      ctx.save();
      ctx.shadowColor = 'rgba(60, 47, 47, 0.22)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 6;
      ctx.beginPath();
      ctx.roundRect(zone.x, zone.y, zone.w, zone.h, 16);
      ctx.clip();
      ctx.drawImage(gImg, zone.x, zone.y, zone.w, zone.h);
      ctx.restore();
    } catch {
      // Fallback swatch card if CORS blocks canvas read
      ctx.fillStyle = 'rgba(184, 74, 52, 0.85)';
      ctx.beginPath();
      ctx.roundRect(zone.x, zone.y, zone.w, zone.h, 14);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(item.name.slice(0, 18), zone.x + zone.w / 2, zone.y + zone.h / 2);
    }
  }

  // Footer nameplate
  ctx.fillStyle = 'rgba(60, 47, 47, 0.92)';
  ctx.beginPath();
  ctx.roundRect(18, H - 82, W - 36, 62, 14);
  ctx.fill();

  ctx.fillStyle = '#FAF7F2';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(options.outfitName.slice(0, 28), W / 2, H - 54);

  ctx.fillStyle = '#C5A059';
  ctx.font = '600 11px sans-serif';
  ctx.fillText(options.moodTarget.slice(0, 34), W / 2, H - 34);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else {
          canvas.toBlob(
            (fb) => (fb ? resolve(fb) : reject(new Error('Snapshot export failed'))),
            'image/jpeg',
            0.84
          );
        }
      },
      'image/webp',
      0.84
    );
  });

  const dataUrl = await blobToDataUrl(blob);
  return { blob, dataUrl, width: W, height: H, mimeType: blob.type || 'image/webp' };
}

/**
 * Uploads a compressed image Blob to Firebase Storage when authenticated and configured,
 * or returns the compressed WebP DataURL for local/demo mode.
 */
let storageBucketUnavailable = false;

export async function uploadImageToStorage(
  blob: Blob,
  storagePath: string,
  fallbackDataUrl: string,
  customMetadata?: Record<string, string>
): Promise<UploadedImageResult> {
  if (
    import.meta.env.VITE_STORAGE_ENABLED !== 'true' ||
    storageBucketUnavailable ||
    !storageBucket ||
    !auth?.currentUser
  ) {
    return { downloadUrl: fallbackDataUrl, storagePath: null };
  }
  try {
    storageBucket.maxUploadRetryTime = 4000;
    const fileRef = ref(storageBucket, storagePath);
    const snapshot = await uploadBytes(fileRef, blob, {
      contentType: blob.type || 'image/webp',
      customMetadata: {
        authorId: auth.currentUser.uid,
        ...(customMetadata || {}),
      },
    });
    const downloadUrl = await getDownloadURL(snapshot.ref);
    return { downloadUrl, storagePath };
  } catch {
    storageBucketUnavailable = true;
    return { downloadUrl: fallbackDataUrl, storagePath: null };
  }
}

/**
 * Deletes an orphaned Firebase Storage object by either its canonical storagePath
 * (`users/{uid}/closet/item.webp`) OR its `https://firebasestorage.googleapis.com/...` URL.
 * Safely ignores bundled `/assets/...`, `data:`, and `blob:` URLs.
 */
export async function deleteStorageFileByPath(pathOrUrl?: string | null): Promise<void> {
  if (
    import.meta.env.VITE_STORAGE_ENABLED !== 'true' ||
    storageBucketUnavailable ||
    !pathOrUrl ||
    !storageBucket ||
    !auth?.currentUser
  ) {
    return;
  }
  const trimmed = pathOrUrl.trim();
  if (
    !trimmed ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('./assets/') ||
    (trimmed.startsWith('http') &&
      !trimmed.includes('firebasestorage.googleapis.com') &&
      !trimmed.includes('.firebasestorage.app'))
  ) {
    return;
  }
  try {
    const fileRef = ref(storageBucket, trimmed);
    await deleteObject(fileRef);
  } catch (err) {
    console.warn('Storage file cleanup notice:', err);
  }
}
