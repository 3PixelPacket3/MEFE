import { ClothingCategory, ClosetItem, GarmentCut, StudioModelId } from '../types';

export interface HeadAnchor {
  centerXPct: number;
  centerYPct: number;
  widthPct: number;
  heightPct: number;
}

export interface CategoryAnchor {
  topPct: number;
  leftPct: number;
  widthPct: number;
  heightPct: number;
  zIndex: number;
  hintLabel: string;
}

export interface StudioModelSpec {
  id: StudioModelId;
  label: string;
  subtitle: string;
  imageUrl: string;
  headAnchor: HeadAnchor;
  /** Per-model anatomically mapped body zones inside the 1:2 (object-contain) stage */
  zones: Record<ClothingCategory, CategoryAnchor>;
}

const BASE = import.meta.env.BASE_URL || '/';

export const STUDIO_STAGE_BG_URL = `${BASE}assets/studio2d/stage_bg.jpg`;
export const STUDIO_CLOSET_DOORS_URL = `${BASE}assets/studio2d/closet_doors.jpg`;

/**
 * Helper that builds anatomically calibrated zones for each 1530x2720 studio model
 * rendered with object-contain inside the 1:2 stage (where the 9:16 photo spans
 * top: 5.55% .. bottom: 94.45%, height = 88.89% of stage).
 *
 * Notice zIndex ordering:
 * - shoes: 18 (sized precisely to the model's two feet, covering toes cleanly)
 * - bottoms: 24 (drapes naturally over the top tongue of shoes, waist-to-ankle)
 * - tops: 30 (shoulder-to-hip)
 * - dresses: 35 (shoulder-to-calf)
 * - outerwear: 42 (tailored shoulder-to-upper-thigh layered cleanly over tops & waistbands)
 * - accessories: 50 (bag/hat/sunglasses)
 */
function buildModelZones(params: {
  neckStageY: number;
  waistStageY: number;
  ankleStageY: number;
  feetTopStageY: number;
  torsoWidth: number;
  outerwearWidth: number;
  hipLegWidth: number;
  feetWidth: number;
}): Record<ClothingCategory, CategoryAnchor> {
  const {
    neckStageY,
    waistStageY,
    ankleStageY,
    feetTopStageY,
    torsoWidth,
    outerwearWidth,
    hipLegWidth,
    feetWidth,
  } = params;

  const trouserHeight = Math.max(30, ankleStageY - waistStageY + 2.5);
  const topHeight = Math.max(18, waistStageY - neckStageY + 5.5);
  const blazerHeight = Math.max(24, waistStageY - neckStageY + 10.5);
  const dressHeight = Math.max(40, ankleStageY - neckStageY - 6);

  return {
    shoes: {
      topPct: feetTopStageY,
      leftPct: 50 - feetWidth / 2,
      widthPct: feetWidth,
      heightPct: 7.4,
      zIndex: 18,
      hintLabel: 'Shoes',
    },
    bottoms: {
      topPct: waistStageY,
      leftPct: 50 - hipLegWidth / 2,
      widthPct: hipLegWidth,
      heightPct: trouserHeight,
      zIndex: 24,
      hintLabel: 'Bottom',
    },
    tops: {
      topPct: neckStageY,
      leftPct: 50 - torsoWidth / 2,
      widthPct: torsoWidth,
      heightPct: topHeight,
      zIndex: 30,
      hintLabel: 'Top / Outerwear',
    },
    dresses: {
      topPct: neckStageY,
      leftPct: 50 - (hipLegWidth + 4) / 2,
      widthPct: hipLegWidth + 4,
      heightPct: dressHeight,
      zIndex: 35,
      hintLabel: 'Dress',
    },
    outerwear: {
      topPct: neckStageY - 1.2,
      leftPct: 50 - outerwearWidth / 2,
      widthPct: outerwearWidth,
      heightPct: blazerHeight,
      zIndex: 42,
      hintLabel: 'Top / Outerwear',
    },
    accessories: {
      topPct: waistStageY + 2,
      leftPct: 63,
      widthPct: 22,
      heightPct: 16,
      zIndex: 50,
      hintLabel: 'Accessories',
    },
  };
}

export const STUDIO_MODELS: StudioModelSpec[] = [
  {
    // Measured: TopY=19.8%, BotY=99.5%, ShldrX=35.0%-65.1%
    id: 'fem_regular_medium',
    label: 'Feminine Regular',
    subtitle: 'Medium Warm',
    imageUrl: `${BASE}assets/studio2d/bodies/fem_regular_medium.jpg`,
    headAnchor: { centerXPct: 50, centerYPct: 27.5, widthPct: 11.5, heightPct: 7.8 },
    zones: buildModelZones({
      neckStageY: 32.0,
      waistStageY: 48.2,
      ankleStageY: 85.2,
      feetTopStageY: 83.8,
      torsoWidth: 34,
      outerwearWidth: 43,
      hipLegWidth: 33,
      feetWidth: 21.5,
    }),
  },
  {
    // Measured: TopY=10.7%, BotY=94.0%, ShldrX=29.3%-70.8%
    id: 'fem_curvy_deep',
    label: 'Feminine Curvy',
    subtitle: 'Rich Deep Brown',
    imageUrl: `${BASE}assets/studio2d/bodies/fem_curvy_deep.jpg`,
    headAnchor: { centerXPct: 50, centerYPct: 20.5, widthPct: 12.2, heightPct: 8.4 },
    zones: buildModelZones({
      neckStageY: 25.8,
      waistStageY: 45.2,
      ankleStageY: 84.0,
      feetTopStageY: 82.4,
      torsoWidth: 42,
      outerwearWidth: 51,
      hipLegWidth: 41,
      feetWidth: 23.5,
    }),
  },
  {
    // Measured: TopY=11.2%, BotY=98.5%, ShldrX=31.9%-68.2%
    id: 'fem_petite_light',
    label: 'Feminine Petite',
    subtitle: 'Fair Ivory',
    imageUrl: `${BASE}assets/studio2d/bodies/fem_petite_light.jpg`,
    headAnchor: { centerXPct: 50, centerYPct: 21.2, widthPct: 11.6, heightPct: 8.1 },
    zones: buildModelZones({
      neckStageY: 26.6,
      waistStageY: 46.2,
      ankleStageY: 86.2,
      feetTopStageY: 84.6,
      torsoWidth: 37,
      outerwearWidth: 46,
      hipLegWidth: 36,
      feetWidth: 22.0,
    }),
  },
  {
    // Measured: TopY=12.7%, BotY=99.5%, ShldrX=30.3%-69.8%
    id: 'masc_regular_medium',
    label: 'Masculine Regular',
    subtitle: 'Medium Olive',
    imageUrl: `${BASE}assets/studio2d/bodies/masc_regular_medium.jpg`,
    headAnchor: { centerXPct: 50, centerYPct: 22.0, widthPct: 12.4, heightPct: 8.4 },
    zones: buildModelZones({
      neckStageY: 27.4,
      waistStageY: 48.5,
      ankleStageY: 86.5,
      feetTopStageY: 84.8,
      torsoWidth: 41,
      outerwearWidth: 50,
      hipLegWidth: 37,
      feetWidth: 25.0,
    }),
  },
  {
    // Measured: TopY=11.5%, BotY=96.5%, ShldrX=28.5%-71.5%
    id: 'masc_athletic_deep',
    label: 'Masculine Athletic',
    subtitle: 'Rich Deep Brown',
    imageUrl: `${BASE}assets/studio2d/bodies/masc_athletic_deep.jpg`,
    headAnchor: { centerXPct: 50, centerYPct: 21.0, widthPct: 12.6, heightPct: 8.5 },
    zones: buildModelZones({
      neckStageY: 26.6,
      waistStageY: 47.8,
      ankleStageY: 85.8,
      feetTopStageY: 84.2,
      torsoWidth: 43,
      outerwearWidth: 53,
      hipLegWidth: 38,
      feetWidth: 25.5,
    }),
  },
];

export function resolveStudioModel(modelId?: string | null): StudioModelSpec {
  return STUDIO_MODELS.find((m) => m.id === modelId) || STUDIO_MODELS[0];
}

/**
 * Resolves the exact mapped anchor box for a garment on the active model,
 * adjusting height/position intelligently for specific garment cuts (e.g. shorts vs pants,
 * cropped tops, coats, hats, sunglasses).
 */
export function getMappedAnchorForGarment(
  modelId: string | null | undefined,
  category: ClothingCategory,
  garmentCut?: GarmentCut
): CategoryAnchor {
  const model = resolveStudioModel(modelId);
  const base = { ...(model.zones[category] || model.zones.tops) };

  if (category === 'bottoms') {
    if (garmentCut === 'shorts') {
      base.heightPct = Math.round(base.heightPct * 0.44);
    } else if (garmentCut === 'skirt') {
      base.heightPct = Math.round(base.heightPct * 0.58);
    }
  } else if (category === 'tops' && garmentCut === 'cropped') {
    base.heightPct = Math.round(base.heightPct * 0.72);
  } else if (category === 'outerwear' && garmentCut === 'coat') {
    base.heightPct = Math.round(base.heightPct * 1.38);
  } else if (category === 'dresses') {
    if (garmentCut === 'mini-dress') base.heightPct = Math.round(base.heightPct * 0.72);
    if (garmentCut === 'maxi-dress') base.heightPct = Math.round(base.heightPct * 1.18);
  } else if (category === 'accessories') {
    if (garmentCut === 'hat') {
      base.topPct = Math.max(6, model.headAnchor.centerYPct - 7.5);
      base.leftPct = 50 - 9;
      base.widthPct = 18;
      base.heightPct = 9;
    } else if (garmentCut === 'sunglasses') {
      base.topPct = model.headAnchor.centerYPct - 1.4;
      base.leftPct = 50 - 6.5;
      base.widthPct = 13;
      base.heightPct = 4;
    }
  }

  return base;
}

export const CATEGORY_ANCHORS: Record<ClothingCategory, CategoryAnchor> =
  STUDIO_MODELS[0].zones;

export const STARTER_WARDROBE_ITEMS: ClosetItem[] = [
  {
    itemId: 'starter_blazer_terracotta',
    userId: 'starter',
    name: 'Terracotta Linen Blazer',
    imageUrl: `${BASE}assets/studio2d/starter/blazer_terracotta.jpg`,
    category: 'outerwear',
    garmentCut: 'blazer',
    fitMode: 'photo_pin',
    colors: ['terracotta', 'rust'],
    useCases: ['work', 'dinner', 'editorial'],
    emotionalTags: ['confident', 'grounded'],
    brand: 'MEFE Starter',
    purchasePrice: null,
    currency: 'USD',
    wearCount: 0,
    lastWornAt: null,
    searchKeywords: ['terracotta', 'linen', 'blazer', 'outerwear'],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    itemId: 'starter_trousers_cream',
    userId: 'starter',
    name: 'Cream Wide-Leg Trousers',
    imageUrl: `${BASE}assets/studio2d/starter/trousers_cream.jpg`,
    category: 'bottoms',
    garmentCut: 'pants',
    fitMode: 'photo_pin',
    colors: ['cream', 'ivory'],
    useCases: ['work', 'everyday', 'brunch'],
    emotionalTags: ['poised', 'serene'],
    brand: 'MEFE Starter',
    purchasePrice: null,
    currency: 'USD',
    wearCount: 0,
    lastWornAt: null,
    searchKeywords: ['cream', 'wide-leg', 'trousers', 'bottoms'],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    itemId: 'starter_loafers_espresso',
    userId: 'starter',
    name: 'Espresso Penny Loafers',
    imageUrl: `${BASE}assets/studio2d/starter/loafers_espresso.jpg`,
    category: 'shoes',
    garmentCut: 'boots',
    fitMode: 'photo_pin',
    colors: ['espresso', 'cocoa'],
    useCases: ['work', 'everyday'],
    emotionalTags: ['grounded', 'composed'],
    brand: 'MEFE Starter',
    purchasePrice: null,
    currency: 'USD',
    wearCount: 0,
    lastWornAt: null,
    searchKeywords: ['espresso', 'penny', 'loafers', 'shoes'],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];
