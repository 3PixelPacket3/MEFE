import { ClothingCategory, ClosetItem, StudioModelId } from '../types';

export interface HeadAnchor {
  /** Head center X as % of 1:2 stage width */
  centerXPct: number;
  /** Head center Y as % of 1:2 stage height */
  centerYPct: number;
  /** Face oval width as % of stage width */
  widthPct: number;
  /** Face oval height as % of stage height */
  heightPct: number;
}

export interface StudioModelSpec {
  id: StudioModelId;
  label: string;
  subtitle: string;
  imageUrl: string;
  headAnchor: HeadAnchor;
}

export interface CategoryAnchor {
  topPct: number;
  leftPct: number;
  widthPct: number;
  heightPct: number;
  zIndex: number;
  hintLabel: string;
}

const BASE = import.meta.env.BASE_URL || '/';

export const STUDIO_STAGE_BG_URL = `${BASE}assets/studio2d/stage_bg.jpg`;
export const STUDIO_CLOSET_DOORS_URL = `${BASE}assets/studio2d/closet_doors.jpg`;

export const STUDIO_MODELS: StudioModelSpec[] = [
  {
    id: 'fem_regular_medium',
    label: 'Feminine Regular',
    subtitle: 'Medium Warm',
    imageUrl: `${BASE}assets/studio2d/bodies/fem_regular_medium.jpg`,
    headAnchor: { centerXPct: 50, centerYPct: 24.8, widthPct: 12.2, heightPct: 8.6 },
  },
  {
    id: 'fem_curvy_deep',
    label: 'Feminine Curvy',
    subtitle: 'Rich Deep Brown',
    imageUrl: `${BASE}assets/studio2d/bodies/fem_curvy_deep.jpg`,
    headAnchor: { centerXPct: 50, centerYPct: 24.6, widthPct: 12.4, heightPct: 8.8 },
  },
  {
    id: 'fem_petite_light',
    label: 'Feminine Petite',
    subtitle: 'Fair Ivory',
    imageUrl: `${BASE}assets/studio2d/bodies/fem_petite_light.jpg`,
    headAnchor: { centerXPct: 50, centerYPct: 25.4, widthPct: 11.8, heightPct: 8.4 },
  },
  {
    id: 'masc_regular_medium',
    label: 'Masculine Regular',
    subtitle: 'Medium Olive',
    imageUrl: `${BASE}assets/studio2d/bodies/masc_regular_medium.jpg`,
    headAnchor: { centerXPct: 50, centerYPct: 23.8, widthPct: 12.6, heightPct: 8.8 },
  },
  {
    id: 'masc_athletic_deep',
    label: 'Masculine Athletic',
    subtitle: 'Rich Deep Brown',
    imageUrl: `${BASE}assets/studio2d/bodies/masc_athletic_deep.jpg`,
    headAnchor: { centerXPct: 50, centerYPct: 23.6, widthPct: 12.8, heightPct: 8.8 },
  },
];

export function resolveStudioModel(modelId?: string | null): StudioModelSpec {
  return STUDIO_MODELS.find((m) => m.id === modelId) || STUDIO_MODELS[0];
}

/**
 * Normalized percentage anchor rectangles calibrated to the 1:2 editorial studio frame
 * and the 1530x2720 full-body studio models (drawn with object-cover).
 */
export const CATEGORY_ANCHORS: Record<ClothingCategory, CategoryAnchor> = {
  shoes: {
    topPct: 81.5,
    leftPct: 33,
    widthPct: 34,
    heightPct: 11.5,
    zIndex: 10,
    hintLabel: 'Shoes',
  },
  bottoms: {
    topPct: 48.5,
    leftPct: 29,
    widthPct: 42,
    heightPct: 39,
    zIndex: 20,
    hintLabel: 'Bottom',
  },
  tops: {
    topPct: 29.5,
    leftPct: 29,
    widthPct: 42,
    heightPct: 25,
    zIndex: 30,
    hintLabel: 'Top / Outerwear',
  },
  dresses: {
    topPct: 29.5,
    leftPct: 26,
    widthPct: 48,
    heightPct: 49,
    zIndex: 35,
    hintLabel: 'Dress',
  },
  outerwear: {
    topPct: 28,
    leftPct: 24,
    widthPct: 52,
    heightPct: 32,
    zIndex: 40,
    hintLabel: 'Top / Outerwear',
  },
  accessories: {
    topPct: 46,
    leftPct: 62,
    widthPct: 24,
    heightPct: 18,
    zIndex: 50,
    hintLabel: 'Accessories',
  },
};

/**
 * Non-destructive starter wardrobe pieces from public/assets/studio2d/starter/
 * so brand-new members with 0 closet items can immediately experience layering.
 */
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
