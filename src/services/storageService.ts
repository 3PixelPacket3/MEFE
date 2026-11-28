import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  getDocs,
  query,
  where,
  orderBy,
  onSnapshot,
  writeBatch,
  Unsubscribe,
} from 'firebase/firestore';
import { db, auth, isFirebaseConfigured, callCloudFunction } from '../lib/firebase';
import {
  compressImageToWebP,
  uploadImageToStorage,
  deleteStorageFileByPath,
} from '../utils/imageUtils';
import {
  User,
  ClosetItem,
  Outfit,
  JournalEntry,
  Insight,
  Post,
  PostComment,
  Retailer,
  AdminAuditLog,
  ContentReport,
  CloudSyncState,
} from '../types';

const STORAGE_KEYS = {
  USERS: 'mefe_users_v1',
  CURRENT_USER_ID: 'mefe_current_user_id_v1',
  CLOSET: 'mefe_closet_v1',
  OUTFITS: 'mefe_outfits_v1',
  JOURNALS: 'mefe_journals_v1',
  INSIGHTS: 'mefe_insights_v1',
  POSTS: 'mefe_posts_v1',
  RETAILERS: 'mefe_retailers_v1',
  LOGS: 'mefe_audit_logs_v1',
  FRIENDS: 'mefe_friends_v1',
  REPORTS: 'mefe_reports_v1',
  RESET_USERS: 'mefe_reset_users_v1',
  MIGRATED_PREFIX: 'mefe_cloud_migrated_',
};

export const DEFAULT_USER_PERMISSIONS = [
  'wardrobe:read',
  'wardrobe:write',
  'outfits:read',
  'outfits:write',
  'journal:read',
  'journal:write',
  'insights:read',
  'social:read',
  'social:post',
];

export const ADMIN_PERMISSIONS = [
  ...DEFAULT_USER_PERMISSIONS,
  'admin:manage_users',
  'admin:manage_roles',
  'admin:audit_logs',
];

const DEFAULT_USERS: User[] = [
  {
    uid: 'user_camille',
    email: 'camille@cosmostyle.com',
    displayName: 'Camille Laurent',
    photoURL:
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
    bio: 'Architectural stylist & minimalist curator. Choosing the feeling first, then dressing for it.',
    role: 'user',
    permissions: DEFAULT_USER_PERMISSIONS,
    isDemo: true,
    isPremium: true,
    preferredLanguage: 'en',
    status: { state: 'active', until: null, reason: 'Demo account with sample collection' },
    avatarConfig: {
      baseModelId: 'atelier_classic',
      skinTone: '#F1C6B1',
      hairStyle: 'long_wavy',
      hairColor: '#4A2E18',
      canvasScale: 1.0,
      stylePreset: 'editorial',
    },
    followersCount: 1420,
    followingCount: 388,
    acceptedGuidelinesAt: '2026-08-01T10:00:00Z',
    createdAt: '2026-08-01T10:00:00Z',
    updatedAt: '2026-10-01T12:00:00Z',
  },
  {
    uid: 'admin_joshua',
    email: 'oharajoshua333@gmail.com',
    displayName: "Joshua O'Hara (Admin)",
    photoURL:
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
    bio: 'Platform Lead & Systems Architect.',
    role: 'admin',
    permissions: ADMIN_PERMISSIONS,
    isDemo: false,
    isPremium: true,
    preferredLanguage: 'en',
    status: { state: 'active', until: null, reason: 'Super administrator privilege' },
    avatarConfig: {
      baseModelId: 'atelier_classic',
      skinTone: '#E0AC69',
      hairStyle: 'sleek_bob',
      hairColor: '#1A1110',
      canvasScale: 1.0,
      stylePreset: 'minimal',
    },
    followersCount: 3450,
    followingCount: 180,
    acceptedGuidelinesAt: '2026-07-15T08:00:00Z',
    createdAt: '2026-07-15T08:00:00Z',
    updatedAt: '2026-10-02T15:30:00Z',
  },
  {
    uid: 'user_maya',
    email: 'maya.lin@mefe.app',
    displayName: 'Maya Lin',
    photoURL:
      'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=400&q=80',
    bio: 'Eco-conscious textile designer & vintage hunter based in Paris.',
    role: 'user',
    permissions: DEFAULT_USER_PERMISSIONS,
    isDemo: false,
    isPremium: true,
    preferredLanguage: 'en',
    status: { state: 'active', until: null, reason: 'Active creator' },
    avatarConfig: {
      baseModelId: 'atelier_classic',
      skinTone: '#EAC0A2',
      hairStyle: 'curly_high',
      hairColor: '#2B1B17',
      canvasScale: 1.0,
      stylePreset: 'clueless',
    },
    followersCount: 890,
    followingCount: 215,
    acceptedGuidelinesAt: '2026-08-15T09:00:00Z',
    createdAt: '2026-08-15T09:00:00Z',
    updatedAt: '2026-10-02T11:00:00Z',
  },
];

const DEFAULT_FRIENDS = [
  {
    relationshipId: 'rel_1',
    userId: 'user_camille',
    targetUserId: 'admin_joshua',
    status: 'friend' as const,
    createdAt: '2026-08-01T10:00:00Z',
  },
  {
    relationshipId: 'rel_2',
    userId: 'user_camille',
    targetUserId: 'user_maya',
    status: 'friend' as const,
    createdAt: '2026-08-02T10:00:00Z',
  },
];

const DEFAULT_CLOSET: ClosetItem[] = [
  {
    itemId: 'item_1',
    userId: 'user_camille',
    name: 'Vintage Terracotta Tailored Blazer',
    imageUrl:
      'https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=800&q=80',
    transparentPngUrl: null,
    category: 'outerwear',
    colors: ['terracotta', 'rust', 'cocoa'],
    useCases: ['work', 'keynote', 'evening'],
    emotionalTags: ['confident', 'powerful', 'grounded'],
    brand: 'Sézane',
    purchasePrice: 245,
    wearCount: 14,
    lastWornAt: '2026-11-26T09:00:00Z',
    searchKeywords: ['blazer', 'terracotta', 'jacket', 'tailored', 'work'],
    createdAt: '2026-08-10T12:00:00Z',
  },
  {
    itemId: 'item_2',
    userId: 'user_camille',
    name: 'Ivory Silk Cowl Blouse',
    imageUrl:
      'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=800&q=80',
    transparentPngUrl: null,
    category: 'tops',
    colors: ['ivory', 'cream', 'white'],
    useCases: ['work', 'dinner', 'casual'],
    emotionalTags: ['serene', 'poised', 'chic'],
    brand: 'Theory',
    purchasePrice: 185,
    wearCount: 19,
    lastWornAt: '2026-11-27T11:00:00Z',
    searchKeywords: ['silk', 'blouse', 'ivory', 'tops', 'cowl'],
    createdAt: '2026-08-12T14:00:00Z',
  },
  {
    itemId: 'item_3',
    userId: 'user_camille',
    name: 'Pleated Cocoa Wide-Leg Trousers',
    imageUrl:
      'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=800&q=80',
    transparentPngUrl: null,
    category: 'bottoms',
    colors: ['cocoa', 'espresso', 'brown'],
    useCases: ['work', 'gallery', 'everyday'],
    emotionalTags: ['empowered', 'comfortable', 'focused'],
    brand: 'COS',
    purchasePrice: 135,
    wearCount: 22,
    lastWornAt: '2026-11-27T11:00:00Z',
    searchKeywords: ['trousers', 'pants', 'brown', 'pleated', 'tailored'],
    createdAt: '2026-08-15T09:00:00Z',
  },
  {
    itemId: 'item_4',
    userId: 'user_camille',
    name: 'Saffron Cable Cashmere Sweater',
    imageUrl:
      'https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=800&q=80',
    transparentPngUrl: null,
    category: 'tops',
    colors: ['yellow', 'saffron', 'gold'],
    useCases: ['weekend', 'creative', 'casual'],
    emotionalTags: ['energized', 'joyful', 'vibrant'],
    brand: 'Naadam',
    purchasePrice: 165,
    wearCount: 11,
    lastWornAt: '2026-11-24T14:00:00Z',
    searchKeywords: ['sweater', 'cashmere', 'knit', 'yellow', 'saffron'],
    createdAt: '2026-08-20T10:00:00Z',
  },
  {
    itemId: 'item_5',
    userId: 'user_camille',
    name: 'Italian Leather Almond Toe Boots',
    imageUrl:
      'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?auto=format&fit=crop&w=800&q=80',
    transparentPngUrl: null,
    category: 'shoes',
    colors: ['black', 'espresso'],
    useCases: ['daily', 'commute', 'dinner'],
    emotionalTags: ['unstoppable', 'grounded'],
    brand: 'M.Gemi',
    purchasePrice: 320,
    wearCount: 27,
    lastWornAt: '2026-11-26T09:00:00Z',
    searchKeywords: ['boots', 'shoes', 'leather', 'black', 'ankle'],
    createdAt: '2026-08-05T08:00:00Z',
  },
  {
    itemId: 'item_6',
    userId: 'user_camille',
    name: 'Sculptural Minimalist Leather Tote',
    imageUrl:
      'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=800&q=80',
    transparentPngUrl: null,
    category: 'accessories',
    colors: ['caramel', 'terracotta'],
    useCases: ['work', 'travel', 'meetings'],
    emotionalTags: ['organized', 'composed'],
    brand: 'Polène',
    purchasePrice: 410,
    wearCount: 30,
    lastWornAt: '2026-11-27T09:00:00Z',
    searchKeywords: ['bag', 'tote', 'leather', 'handbag', 'accessories'],
    createdAt: '2026-08-02T10:00:00Z',
  },
  {
    itemId: 'item_7',
    userId: 'user_camille',
    name: 'Pleated Camel Wool Trench',
    imageUrl:
      'https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&w=800&q=80',
    transparentPngUrl: null,
    category: 'outerwear',
    colors: ['camel', 'beige', 'sand'],
    useCases: ['travel', 'rainy', 'city'],
    emotionalTags: ['sophisticated', 'protected'],
    brand: 'Massimo Dutti',
    purchasePrice: 290,
    wearCount: 8,
    lastWornAt: '2026-11-20T08:00:00Z',
    searchKeywords: ['trench', 'coat', 'outerwear', 'camel', 'wool'],
    createdAt: '2026-09-01T11:00:00Z',
  },
  {
    itemId: 'item_8',
    userId: 'user_camille',
    name: 'Burgundy Asymmetric Slip Dress',
    imageUrl:
      'https://images.unsplash.com/photo-1496747611176-843222e1e57c?auto=format&fit=crop&w=800&q=80',
    transparentPngUrl: null,
    category: 'dresses',
    colors: ['burgundy', 'wine', 'red'],
    useCases: ['dinner', 'cocktail', 'date'],
    emotionalTags: ['radiant', 'alluring', 'confident'],
    brand: 'Reformation',
    purchasePrice: 248,
    wearCount: 6,
    lastWornAt: '2026-11-18T20:00:00Z',
    searchKeywords: ['dress', 'slip', 'silk', 'burgundy', 'evening'],
    createdAt: '2026-09-10T16:00:00Z',
  },
];

function getLocalDateStr(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const todayStr = getLocalDateStr(0);
const yesterday = getLocalDateStr(-1);
const twoDaysAgo = getLocalDateStr(-2);
const tomorrowStr = getLocalDateStr(1);

const DEFAULT_OUTFITS: Outfit[] = [
  {
    outfitId: 'outfit_power_thu',
    userId: 'user_camille',
    name: 'Executive Power Thursday',
    itemIds: ['item_1', 'item_2', 'item_3', 'item_5', 'item_6'],
    moodTarget: 'High Confidence & Executive Presence',
    scheduledDates: [todayStr, twoDaysAgo],
    previewImageUrl:
      'https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=600&q=80',
    createdAt: '2026-09-20T10:00:00Z',
    updatedAt: '2026-11-26T15:00:00Z',
  },
  {
    outfitId: 'outfit_creative_weekend',
    userId: 'user_camille',
    name: 'Warm Saffron Cafe & Studio',
    itemIds: ['item_4', 'item_3', 'item_6'],
    moodTarget: 'Creative, Open & Grounded',
    scheduledDates: [yesterday],
    previewImageUrl:
      'https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=600&q=80',
    createdAt: '2026-09-25T11:30:00Z',
    updatedAt: '2026-11-27T09:00:00Z',
  },
  {
    outfitId: 'outfit_gallery_evening',
    userId: 'user_camille',
    name: 'Burgundy Silk & Trench Ensemble',
    itemIds: ['item_8', 'item_7', 'item_5'],
    moodTarget: 'Radiant Sophistication',
    scheduledDates: [tomorrowStr],
    previewImageUrl:
      'https://images.unsplash.com/photo-1496747611176-843222e1e57c?auto=format&fit=crop&w=600&q=80',
    createdAt: '2026-09-27T16:00:00Z',
    updatedAt: '2026-11-28T08:00:00Z',
  },
];

const DEFAULT_JOURNALS: JournalEntry[] = [
  {
    journalId: `user_camille_${todayStr}`,
    userId: 'user_camille',
    date: todayStr,
    moodScore: 9,
    emotionsLogged: ['confident', 'powerful', 'grounded'],
    outfitId: 'outfit_power_thu',
    wornItemIds: ['item_1', 'item_2', 'item_3', 'item_5'],
    entryText:
      'Wore the terracotta blazer for our design pitch. Felt completely in my element, authoritative yet warm. Got two spontaneous compliments.',
    sentimentScore: 0.92,
    aiProcessed: true,
    createdAt: new Date().toISOString(),
  },
  {
    journalId: `user_camille_${yesterday}`,
    userId: 'user_camille',
    date: yesterday,
    moodScore: 8,
    emotionsLogged: ['focused', 'serene'],
    outfitId: 'outfit_creative_weekend',
    wornItemIds: ['item_4', 'item_3', 'item_6'],
    entryText:
      'Yellow knit day. The brightness kept my energy buoyant through a 4-hour drafting session.',
    sentimentScore: 0.81,
    aiProcessed: true,
    createdAt: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    journalId: `user_camille_${twoDaysAgo}`,
    userId: 'user_camille',
    date: twoDaysAgo,
    moodScore: 7,
    emotionsLogged: ['composed', 'grounded'],
    outfitId: null,
    wornItemIds: ['item_2', 'item_3'],
    entryText:
      'Low-key studio day. Minimalist cream blouse and wide-leg trousers kept me relaxed.',
    sentimentScore: 0.65,
    aiProcessed: true,
    createdAt: new Date(Date.now() - 172800000).toISOString(),
  },
];

const DEFAULT_INSIGHT: Insight = {
  insightId: 'insight_weekly_1',
  userId: 'user_camille',
  period: 'weekly',
  startDate: twoDaysAgo,
  endDate: todayStr,
  powerColor: 'Terracotta',
  topOutfitId: 'outfit_power_thu',
  categoryCorrelations: {
    outerwear: { blazer: 9.1, trench: 7.8 },
    tops: { silk_blouse: 8.5, knit: 8.0 },
    bottoms: { trousers: 8.6 },
    dresses: { slip: 8.8 },
  },
  aiNarrativeSummary:
    'MEFE noticed your confidence statistically peaks (+28%) when wearing warm earth tones like Terracotta and Cocoa Brown. Structured outerwear acts as psychological armor during high-stakes presentations, correlating with an average mood score of 9.1 out of 10.',
  actionableTip:
    'Schedule your Terracotta Blazer for upcoming Tuesday client reviews to reinforce executive composure.',
  generatedAt: new Date().toISOString(),
};

const DEFAULT_POSTS: Post[] = [
  {
    postId: 'post_101',
    authorId: 'user_camille',
    authorDisplayName: 'Camille Laurent',
    authorPhotoURL:
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
    mediaUrl:
      'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1000&q=80',
    caption:
      'Executive Power Thursday. Terracotta + wide-leg trousers has been my anchor for high-clarity mornings. ✨ #MEFE #PickTheFeelingFirst',
    outfitId: 'outfit_power_thu',
    taggedItemCount: 4,
    likeCount: 48,
    commentCount: 2,
    likedByMe: false,
    likes: [{ userId: 'admin_joshua', createdAt: '2026-11-25T07:35:00Z' }],
    comments: [
      {
        commentId: 'c1',
        authorId: 'admin_joshua',
        authorDisplayName: "Joshua O'Hara",
        authorPhotoURL:
          'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
        text: 'The color harmony on that blazer is impeccable!',
        createdAt: '2026-11-25T08:15:00Z',
      },
      {
        commentId: 'c2',
        authorId: 'user_maya',
        authorDisplayName: 'Maya Lin',
        authorPhotoURL:
          'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=400&q=80',
        text: 'Obsessed with this silhouette. Adding a similar piece to my wishlist right now.',
        createdAt: '2026-11-25T08:45:00Z',
      },
    ],
    createdAt: '2026-11-25T07:30:00Z',
  },
  {
    postId: 'post_102',
    authorId: 'user_maya',
    authorDisplayName: 'Maya Lin',
    authorPhotoURL:
      'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=400&q=80',
    mediaUrl:
      'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=1000&q=80',
    caption:
      'Autumn tones in Paris. Discovering that dressing in cocoa neutrals brings a calming mental cadence.',
    outfitId: null,
    taggedItemCount: 3,
    likeCount: 92,
    commentCount: 1,
    likedByMe: true,
    likes: [{ userId: 'user_camille', createdAt: '2026-11-24T18:05:00Z' }],
    comments: [
      {
        commentId: 'c3',
        authorId: 'user_camille',
        authorDisplayName: 'Camille Laurent',
        authorPhotoURL:
          'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
        text: 'Cocoa neutrals are supreme this season! Gorgeous vibe.',
        createdAt: '2026-11-24T19:20:00Z',
      },
    ],
    createdAt: '2026-11-24T18:00:00Z',
  },
];

const DEFAULT_RETAILERS: Retailer[] = [
  {
    retailerId: 'ret_nordstrom',
    name: 'Nordstrom',
    logoUrl:
      'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=120&q=80',
    searchUrlTemplate:
      'https://www.nordstrom.com/sr?origin=keywordsearch&keyword={query}&affid={affiliateId}',
    affiliateId: 'mefe_nord',
    isActive: true,
    priorityOrder: 1,
    updatedAt: '2026-10-01T12:00:00Z',
  },
  {
    retailerId: 'ret_asos',
    name: 'ASOS Design',
    logoUrl:
      'https://images.unsplash.com/photo-1472851294608-062f824d29cc?auto=format&fit=crop&w=120&q=80',
    searchUrlTemplate: 'https://www.asos.com/search/?q={query}&affid={affiliateId}',
    affiliateId: 'mefe_asos',
    isActive: true,
    priorityOrder: 2,
    updatedAt: '2026-10-01T12:00:00Z',
  },
  {
    retailerId: 'ret_revolve',
    name: 'REVOLVE',
    logoUrl:
      'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=120&q=80',
    searchUrlTemplate: 'https://www.revolve.com/r/Search.jsp?search={query}&affid={affiliateId}',
    affiliateId: 'mefe_rvlv',
    isActive: true,
    priorityOrder: 3,
    updatedAt: '2026-10-01T12:00:00Z',
  },
  {
    retailerId: 'ret_zara',
    name: 'ZARA',
    logoUrl:
      'https://images.unsplash.com/photo-1445205170230-053b83016050?auto=format&fit=crop&w=120&q=80',
    searchUrlTemplate: 'https://www.zara.com/us/en/search?searchTerm={query}',
    affiliateId: 'mefe_zara',
    isActive: true,
    priorityOrder: 4,
    updatedAt: '2026-10-01T12:00:00Z',
  },
  {
    retailerId: 'ret_farfetch',
    name: 'FARFETCH',
    logoUrl:
      'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=120&q=80',
    searchUrlTemplate: 'https://www.farfetch.com/shopping/women/search/items.aspx?q={query}',
    affiliateId: 'mefe_farfetch',
    isActive: true,
    priorityOrder: 5,
    updatedAt: '2026-10-01T12:00:00Z',
  },
];

const DEFAULT_LOGS: AdminAuditLog[] = [
  {
    logId: 'log_01',
    adminId: 'admin_joshua',
    targetUserId: 'user_camille',
    actionType: 'SET_PREMIUM',
    details: { reason: 'Annual Cognitive VIP Entitlement', priorStatus: 'Free' },
    timestamp: '2026-10-01T10:00:00Z',
  },
  {
    logId: 'log_02',
    adminId: 'admin_joshua',
    targetUserId: 'retailers_global',
    actionType: 'RETAILER_UPDATE',
    details: { reason: 'Optimized search templates for Nordstrom & ASOS' },
    timestamp: '2026-10-02T14:20:00Z',
  },
];

export interface RealtimeCloudCallbacks {
  onClosetItems: (items: ClosetItem[]) => void;
  onOutfits: (outfits: Outfit[]) => void;
  onJournals: (entries: JournalEntry[]) => void;
  onInsights: (insights: Insight[]) => void;
  onPosts: (posts: Post[]) => void;
  onRetailers: (retailers: Retailer[]) => void;
  onSyncStateChange: (state: CloudSyncState) => void;
}

class StorageEngine {
  private get<T>(key: string, defaultValue: T): T {
    try {
      const item = localStorage.getItem(key);
      if (!item) return defaultValue;
      return JSON.parse(item);
    } catch {
      return defaultValue;
    }
  }

  private set<T>(key: string, value: T): void {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.warn('Local cache save warning (quota or restricted storage):', e);
    }
  }

  private isCloudActiveForUser(userId?: string): boolean {
    return Boolean(
      isFirebaseConfigured() &&
        db &&
        auth?.currentUser &&
        (!userId || auth.currentUser.uid === userId)
    );
  }

  public init(): void {
    if (typeof localStorage === 'undefined') return;
    if (!localStorage.getItem(STORAGE_KEYS.USERS)) {
      this.set(STORAGE_KEYS.USERS, DEFAULT_USERS);
    }
    if (!localStorage.getItem(STORAGE_KEYS.CURRENT_USER_ID)) {
      this.set(STORAGE_KEYS.CURRENT_USER_ID, 'user_camille');
    }
    if (!localStorage.getItem(STORAGE_KEYS.CLOSET)) {
      this.set(STORAGE_KEYS.CLOSET, DEFAULT_CLOSET);
    }
    if (!localStorage.getItem(STORAGE_KEYS.OUTFITS)) {
      this.set(STORAGE_KEYS.OUTFITS, DEFAULT_OUTFITS);
    }
    if (!localStorage.getItem(STORAGE_KEYS.JOURNALS)) {
      this.set(STORAGE_KEYS.JOURNALS, DEFAULT_JOURNALS);
    }
    if (!localStorage.getItem(STORAGE_KEYS.INSIGHTS)) {
      this.set(STORAGE_KEYS.INSIGHTS, [DEFAULT_INSIGHT]);
    }
    if (!localStorage.getItem(STORAGE_KEYS.POSTS)) {
      this.set(STORAGE_KEYS.POSTS, DEFAULT_POSTS);
    }
    if (!localStorage.getItem(STORAGE_KEYS.RETAILERS)) {
      this.set(STORAGE_KEYS.RETAILERS, DEFAULT_RETAILERS);
    }
    if (!localStorage.getItem(STORAGE_KEYS.LOGS)) {
      this.set(STORAGE_KEYS.LOGS, DEFAULT_LOGS);
    }
    if (!localStorage.getItem(STORAGE_KEYS.FRIENDS)) {
      this.set(STORAGE_KEYS.FRIENDS, DEFAULT_FRIENDS);
    }
    if (!localStorage.getItem(STORAGE_KEYS.REPORTS)) {
      this.set(STORAGE_KEYS.REPORTS, []);
    }
  }

  /**
   * Real-time Firestore subscriptions scoped to the authenticated user's UID.
   * Uses `snapshot.metadata.hasPendingWrites` to drive header sync indicator.
   */
  public subscribeToCloudCollections(
    uid: string,
    callbacks: RealtimeCloudCallbacks
  ): Unsubscribe {
    if (!this.isCloudActiveForUser(uid) || !db) {
      callbacks.onSyncStateChange(navigator.onLine ? 'local' : 'offline');
      return () => {};
    }

    const unsubs: Unsubscribe[] = [];
    const pendingMap = new Map<string, boolean>();

    const updateSyncIndicator = (key: string, hasPending: boolean, fromCache: boolean) => {
      pendingMap.set(key, hasPending);
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        callbacks.onSyncStateChange('offline');
        return;
      }
      const anyPending = Array.from(pendingMap.values()).some(Boolean);
      callbacks.onSyncStateChange(anyPending ? 'syncing' : fromCache ? 'synced' : 'synced');
    };

    try {
      // 1. Closet items
      const closetQ = query(
        collection(db, 'closet_items'),
        where('userId', '==', uid),
        orderBy('createdAt', 'desc')
      );
      unsubs.push(
        onSnapshot(
          closetQ,
          { includeMetadataChanges: true },
          (snap) => {
            const list = snap.docs.map((d) => d.data() as ClosetItem);
            callbacks.onClosetItems(list);
            updateSyncIndicator('closet', snap.metadata.hasPendingWrites, snap.metadata.fromCache);
          },
          (err) => console.warn('Closet snapshot notice:', err)
        )
      );

      // 2. Outfits
      const outfitsQ = query(
        collection(db, 'outfits'),
        where('userId', '==', uid),
        orderBy('createdAt', 'desc')
      );
      unsubs.push(
        onSnapshot(
          outfitsQ,
          { includeMetadataChanges: true },
          (snap) => {
            const list = snap.docs.map((d) => d.data() as Outfit);
            callbacks.onOutfits(list);
            updateSyncIndicator('outfits', snap.metadata.hasPendingWrites, snap.metadata.fromCache);
          },
          (err) => console.warn('Outfits snapshot notice:', err)
        )
      );

      // 3. Journal entries
      const journalsQ = query(
        collection(db, 'journal_entries'),
        where('userId', '==', uid),
        orderBy('date', 'desc')
      );
      unsubs.push(
        onSnapshot(
          journalsQ,
          { includeMetadataChanges: true },
          (snap) => {
            const list = snap.docs.map((d) => d.data() as JournalEntry);
            callbacks.onJournals(list);
            updateSyncIndicator('journals', snap.metadata.hasPendingWrites, snap.metadata.fromCache);
          },
          (err) => console.warn('Journals snapshot notice:', err)
        )
      );

      // 4. Insights
      const insightsQ = query(
        collection(db, 'insights'),
        where('userId', '==', uid),
        orderBy('generatedAt', 'desc')
      );
      unsubs.push(
        onSnapshot(
          insightsQ,
          { includeMetadataChanges: true },
          (snap) => {
            const list = snap.docs.map((d) => d.data() as Insight);
            callbacks.onInsights(list);
            updateSyncIndicator('insights', snap.metadata.hasPendingWrites, snap.metadata.fromCache);
          },
          (err) => console.warn('Insights snapshot notice:', err)
        )
      );

      // 5. Public social feed posts
      const postsQ = query(collection(db, 'posts'), orderBy('createdAt', 'desc'));
      unsubs.push(
        onSnapshot(
          postsQ,
          { includeMetadataChanges: true },
          (snap) => {
            const list = snap.docs.map((d) => d.data() as Post);
            callbacks.onPosts(list);
            updateSyncIndicator('posts', snap.metadata.hasPendingWrites, snap.metadata.fromCache);
          },
          (err) => console.warn('Posts snapshot notice:', err)
        )
      );

      // 6. Retailers
      const retailersQ = query(collection(db, 'retailers'));
      unsubs.push(
        onSnapshot(
          retailersQ,
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as Retailer)
              .sort((a, b) => a.priorityOrder - b.priorityOrder);
            if (list.length > 0) {
              this.set(STORAGE_KEYS.RETAILERS, list);
              callbacks.onRetailers(list);
            }
          },
          (err) => console.warn('Retailers snapshot notice:', err)
        )
      );
    } catch (err) {
      console.warn('Cloud subscription init error:', err);
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }

  /**
   * One-time safe migration helper: detects legacy localStorage MEFE data when a user
   * signs in to Firebase, uploads images as WebP to Storage, writes docs to Firestore,
   * and clears legacy user keys ONLY after cloud confirmation.
   */
  public async migrateLegacyLocalDataToCloud(uid: string): Promise<{ migratedCount: number }> {
    if (!this.isCloudActiveForUser(uid) || !db) return { migratedCount: 0 };
    const flagKey = `${STORAGE_KEYS.MIGRATED_PREFIX}${uid}`;
    if (localStorage.getItem(flagKey) === 'true') return { migratedCount: 0 };

    const localCloset = this.get<ClosetItem[]>(STORAGE_KEYS.CLOSET, []).filter(
      (i) => i.userId === uid
    );
    const localOutfits = this.get<Outfit[]>(STORAGE_KEYS.OUTFITS, []).filter(
      (o) => o.userId === uid
    );
    const localJournals = this.get<JournalEntry[]>(STORAGE_KEYS.JOURNALS, []).filter(
      (j) => j.userId === uid
    );

    if (localCloset.length === 0 && localOutfits.length === 0 && localJournals.length === 0) {
      localStorage.setItem(flagKey, 'true');
      return { migratedCount: 0 };
    }

    let migratedCount = 0;
    const batch = writeBatch(db);

    for (const item of localCloset) {
      let imageUrl = item.imageUrl;
      let storagePath = item.storagePath || null;
      if (imageUrl && imageUrl.startsWith('data:image/')) {
        try {
          const compressed = await compressImageToWebP(imageUrl, 1400, 0.82);
          const uploaded = await uploadImageToStorage(
            compressed.blob,
            `users/${uid}/closet/${item.itemId}.webp`,
            compressed.dataUrl
          );
          imageUrl = uploaded.downloadUrl;
          storagePath = uploaded.storagePath;
        } catch {
          // Keep original URL if compression fails
        }
      }
      batch.set(doc(db, 'closet_items', item.itemId), {
        ...item,
        imageUrl,
        storagePath,
      });
      migratedCount++;
    }

    for (const outfit of localOutfits) {
      batch.set(doc(db, 'outfits', outfit.outfitId), outfit);
      migratedCount++;
    }

    for (const journal of localJournals) {
      batch.set(doc(db, 'journal_entries', journal.journalId), journal);
      migratedCount++;
    }

    await batch.commit();

    // Clear migrated user's legacy localStorage entries ONLY after cloud commit succeeded
    this.set(
      STORAGE_KEYS.CLOSET,
      this.get<ClosetItem[]>(STORAGE_KEYS.CLOSET, DEFAULT_CLOSET).filter((i) => i.userId !== uid)
    );
    this.set(
      STORAGE_KEYS.OUTFITS,
      this.get<Outfit[]>(STORAGE_KEYS.OUTFITS, DEFAULT_OUTFITS).filter((o) => o.userId !== uid)
    );
    this.set(
      STORAGE_KEYS.JOURNALS,
      this.get<JournalEntry[]>(STORAGE_KEYS.JOURNALS, DEFAULT_JOURNALS).filter(
        (j) => j.userId !== uid
      )
    );
    localStorage.setItem(flagKey, 'true');

    return { migratedCount };
  }

  // User management
  public getCurrentUser(): User {
    const users = this.get<User[]>(STORAGE_KEYS.USERS, DEFAULT_USERS);
    const currentId = this.get<string>(STORAGE_KEYS.CURRENT_USER_ID, 'user_camille');
    const user = users.find((u) => u.uid === currentId);
    return user || users[0] || DEFAULT_USERS[0];
  }

  public switchUser(uid: string): User {
    this.set(STORAGE_KEYS.CURRENT_USER_ID, uid);
    return this.getCurrentUser();
  }

  public getAllUsers(): User[] {
    return this.get<User[]>(STORAGE_KEYS.USERS, DEFAULT_USERS);
  }

  public updateUser(user: User): void {
    const existing = this.getAllUsers();
    const exists = existing.some((u) => u.uid === user.uid);
    const users = exists
      ? existing.map((u) => (u.uid === user.uid ? user : u))
      : [...existing, user];
    this.set(STORAGE_KEYS.USERS, users);

    if (this.isCloudActiveForUser(user.uid) && db) {
      // Exclude admin-protected fields when a regular user updates their own profile
      const { role: _r, isPremium: _p, status: _s, permissions: _perm, ...safeProfile } = user;
      setDoc(
        doc(db, 'users', user.uid),
        { ...safeProfile, updatedAt: new Date().toISOString() },
        { merge: true }
      ).catch((err) => console.warn('Firestore user profile sync notice:', err));
    }
  }

  // Closet
  public getClosetItems(userId?: string): ClosetItem[] {
    const all = this.get<ClosetItem[]>(STORAGE_KEYS.CLOSET, DEFAULT_CLOSET);
    if (!userId) return all;
    if (userId === 'user_camille') {
      const demoItems = all.filter((item) => item.userId === 'user_camille');
      return demoItems.length > 0 ? demoItems : DEFAULT_CLOSET;
    }
    return all.filter((item) => item.userId === userId);
  }

  public addClosetItem(item: ClosetItem): void {
    const items = this.get<ClosetItem[]>(STORAGE_KEYS.CLOSET, DEFAULT_CLOSET);
    this.set(STORAGE_KEYS.CLOSET, [item, ...items]);

    if (this.isCloudActiveForUser(item.userId) && db) {
      setDoc(doc(db, 'closet_items', item.itemId), item).catch((err) =>
        console.warn('Firestore addClosetItem notice:', err)
      );
    }
  }

  public updateClosetItem(item: ClosetItem): void {
    const items = this.get<ClosetItem[]>(STORAGE_KEYS.CLOSET, DEFAULT_CLOSET).map((i) =>
      i.itemId === item.itemId ? item : i
    );
    this.set(STORAGE_KEYS.CLOSET, items);

    if (this.isCloudActiveForUser(item.userId) && db) {
      setDoc(doc(db, 'closet_items', item.itemId), item, { merge: true }).catch((err) =>
        console.warn('Firestore updateClosetItem notice:', err)
      );
    }
  }

  public deleteClosetItem(itemId: string): void {
    const all = this.get<ClosetItem[]>(STORAGE_KEYS.CLOSET, DEFAULT_CLOSET);
    const target = all.find((i) => i.itemId === itemId);
    this.set(
      STORAGE_KEYS.CLOSET,
      all.filter((i) => i.itemId !== itemId)
    );

    if (target?.storagePath) {
      deleteStorageFileByPath(target.storagePath);
    }
    if (target?.transparentStoragePath) {
      deleteStorageFileByPath(target.transparentStoragePath);
    }

    if (this.isCloudActiveForUser(target?.userId) && db) {
      deleteDoc(doc(db, 'closet_items', itemId)).catch((err) =>
        console.warn('Firestore deleteClosetItem notice:', err)
      );
    }
  }

  // Outfits
  public getOutfits(userId?: string): Outfit[] {
    const all = this.get<Outfit[]>(STORAGE_KEYS.OUTFITS, DEFAULT_OUTFITS);
    if (!userId) return all;
    if (userId === 'user_camille') {
      const demoOutfits = all.filter((o) => o.userId === 'user_camille');
      return demoOutfits.length > 0 ? demoOutfits : DEFAULT_OUTFITS;
    }
    return all.filter((o) => o.userId === userId);
  }

  public addOutfit(outfit: Outfit): void {
    const outfits = this.get<Outfit[]>(STORAGE_KEYS.OUTFITS, DEFAULT_OUTFITS);
    this.set(STORAGE_KEYS.OUTFITS, [outfit, ...outfits]);

    if (this.isCloudActiveForUser(outfit.userId) && db) {
      setDoc(doc(db, 'outfits', outfit.outfitId), outfit).catch((err) =>
        console.warn('Firestore addOutfit notice:', err)
      );
    }
  }

  public updateOutfit(outfit: Outfit): void {
    const outfits = this.get<Outfit[]>(STORAGE_KEYS.OUTFITS, DEFAULT_OUTFITS).map((o) =>
      o.outfitId === outfit.outfitId ? outfit : o
    );
    this.set(STORAGE_KEYS.OUTFITS, outfits);

    if (this.isCloudActiveForUser(outfit.userId) && db) {
      setDoc(doc(db, 'outfits', outfit.outfitId), outfit, { merge: true }).catch((err) =>
        console.warn('Firestore updateOutfit notice:', err)
      );
    }
  }

  public deleteOutfit(outfitId: string): void {
    const all = this.get<Outfit[]>(STORAGE_KEYS.OUTFITS, DEFAULT_OUTFITS);
    const target = all.find((o) => o.outfitId === outfitId);
    this.set(
      STORAGE_KEYS.OUTFITS,
      all.filter((o) => o.outfitId !== outfitId)
    );

    if (target?.previewStoragePath) {
      deleteStorageFileByPath(target.previewStoragePath);
    }

    if (this.isCloudActiveForUser(target?.userId) && db) {
      deleteDoc(doc(db, 'outfits', outfitId)).catch((err) =>
        console.warn('Firestore deleteOutfit notice:', err)
      );
    }
  }

  // Journals
  public getJournals(userId?: string): JournalEntry[] {
    const all = this.get<JournalEntry[]>(STORAGE_KEYS.JOURNALS, DEFAULT_JOURNALS);
    const sorted = [...all].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
    if (!userId) return sorted;
    return sorted.filter((j) => j.userId === userId);
  }

  public saveJournalEntry(entry: JournalEntry): void {
    const journals = this.get<JournalEntry[]>(STORAGE_KEYS.JOURNALS, DEFAULT_JOURNALS);
    const existingIndex = journals.findIndex(
      (j) =>
        j.journalId === entry.journalId ||
        (j.userId === entry.userId && j.date === entry.date)
    );
    const isNew = existingIndex < 0;

    if (existingIndex >= 0) {
      journals[existingIndex] = { ...entry, updatedAt: new Date().toISOString() };
      this.set(STORAGE_KEYS.JOURNALS, journals);
    } else {
      this.set(STORAGE_KEYS.JOURNALS, [entry, ...journals]);
    }

    if (this.isCloudActiveForUser(entry.userId) && db) {
      setDoc(doc(db, 'journal_entries', entry.journalId), entry, { merge: true }).catch((err) =>
        console.warn('Firestore saveJournal notice:', err)
      );
    }

    // Increment wear counts on newly logged worn items
    if (isNew && entry.wornItemIds && entry.wornItemIds.length > 0) {
      const closet = this.get<ClosetItem[]>(STORAGE_KEYS.CLOSET, DEFAULT_CLOSET);
      const updatedCloset = closet.map((item) => {
        if (entry.wornItemIds.includes(item.itemId)) {
          const next = {
            ...item,
            wearCount: item.wearCount + 1,
            lastWornAt: new Date().toISOString(),
          };
          if (this.isCloudActiveForUser(item.userId) && db) {
            setDoc(doc(db, 'closet_items', item.itemId), next, { merge: true }).catch(() => {});
          }
          return next;
        }
        return item;
      });
      this.set(STORAGE_KEYS.CLOSET, updatedCloset);
    }
  }

  public deleteJournalEntry(journalId: string): void {
    const all = this.get<JournalEntry[]>(STORAGE_KEYS.JOURNALS, DEFAULT_JOURNALS);
    const target = all.find((j) => j.journalId === journalId);
    this.set(
      STORAGE_KEYS.JOURNALS,
      all.filter((j) => j.journalId !== journalId)
    );

    if (this.isCloudActiveForUser(target?.userId) && db) {
      deleteDoc(doc(db, 'journal_entries', journalId)).catch((err) =>
        console.warn('Firestore deleteJournal notice:', err)
      );
    }
  }

  // Insights
  public getInsights(userId?: string): Insight[] {
    const all = this.get<Insight[]>(STORAGE_KEYS.INSIGHTS, [DEFAULT_INSIGHT]);
    if (!userId) return all;
    if (userId === 'user_camille') {
      const demoInsights = all.filter((i) => i.userId === 'user_camille');
      return demoInsights.length > 0 ? demoInsights : [DEFAULT_INSIGHT];
    }
    return all.filter((i) => i.userId === userId);
  }

  public saveInsight(insight: Insight): void {
    const insights = this.get<Insight[]>(STORAGE_KEYS.INSIGHTS, [DEFAULT_INSIGHT]);
    this.set(STORAGE_KEYS.INSIGHTS, [insight, ...insights]);
  }

  // Social Posts
  public getPosts(): Post[] {
    return this.get<Post[]>(STORAGE_KEYS.POSTS, DEFAULT_POSTS);
  }

  public addPost(post: Post): void {
    const posts = this.getPosts();
    this.set(STORAGE_KEYS.POSTS, [post, ...posts]);

    if (this.isCloudActiveForUser(post.authorId) && db) {
      setDoc(doc(db, 'posts', post.postId), post).catch((err) =>
        console.warn('Firestore addPost notice:', err)
      );
    }
  }

  public toggleLike(postId: string, userId: string): Post | null {
    const posts = this.getPosts();
    const post = posts.find((p) => p.postId === postId);
    if (!post) return null;

    if (!post.likes) post.likes = [];
    const existingIndex = post.likes.findIndex((l) => l.userId === userId);
    const likedNow = existingIndex < 0;

    if (existingIndex >= 0) {
      post.likes.splice(existingIndex, 1);
      post.likedByMe = false;
    } else {
      post.likes.push({ userId, createdAt: new Date().toISOString() });
      post.likedByMe = true;
    }
    post.likeCount = post.likes.length;
    this.set(STORAGE_KEYS.POSTS, posts);

    if (this.isCloudActiveForUser(userId) && db) {
      const likeRef = doc(db, 'posts', postId, 'likes', userId);
      if (likedNow) {
        setDoc(likeRef, { userId, createdAt: new Date().toISOString() }).catch(() => {});
      } else {
        deleteDoc(likeRef).catch(() => {});
      }
    }
    return post;
  }

  public addComment(postId: string, comment: PostComment): Post | null {
    const posts = this.getPosts();
    const post = posts.find((p) => p.postId === postId);
    if (!post) return null;

    if (!post.comments) post.comments = [];
    const sanitizedText = String(comment.text || '').slice(0, 280);
    const fullComment: PostComment = {
      commentId: comment.commentId || `c_${Date.now()}`,
      authorId: comment.authorId,
      authorDisplayName: comment.authorDisplayName,
      authorPhotoURL: comment.authorPhotoURL,
      text: sanitizedText,
      createdAt: comment.createdAt || new Date().toISOString(),
    };
    post.comments.push(fullComment);
    post.commentCount = post.comments.length;
    this.set(STORAGE_KEYS.POSTS, posts);

    if (this.isCloudActiveForUser(comment.authorId) && db) {
      setDoc(doc(db, 'posts', postId, 'comments', fullComment.commentId), fullComment).catch(
        () => {}
      );
    }
    return post;
  }

  // Reports (UGC & AI output compliance)
  public getReports(): ContentReport[] {
    return this.get<ContentReport[]>(STORAGE_KEYS.REPORTS, []);
  }

  public submitReport(report: Omit<ContentReport, 'reportId' | 'status' | 'createdAt'>): ContentReport {
    const full: ContentReport = {
      ...report,
      reportId: `rep_${Date.now()}`,
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    const all = this.getReports();
    this.set(STORAGE_KEYS.REPORTS, [full, ...all]);

    if (this.isCloudActiveForUser(report.reporterId) && db) {
      setDoc(doc(db, 'reports', full.reportId), full).catch((err) =>
        console.warn('Firestore submitReport notice:', err)
      );
    }
    return full;
  }

  // Retailers
  public getRetailers(): Retailer[] {
    return this.get<Retailer[]>(STORAGE_KEYS.RETAILERS, DEFAULT_RETAILERS).sort(
      (a, b) => a.priorityOrder - b.priorityOrder
    );
  }

  public saveRetailer(retailer: Retailer): void {
    const retailers = this.getRetailers();
    const idx = retailers.findIndex((r) => r.retailerId === retailer.retailerId);
    if (idx >= 0) {
      retailers[idx] = retailer;
    } else {
      retailers.push(retailer);
    }
    this.set(STORAGE_KEYS.RETAILERS, retailers);

    if (this.isCloudActiveForUser() && db) {
      setDoc(doc(db, 'retailers', retailer.retailerId), retailer, { merge: true }).catch(() => {});
    }
  }

  public deleteRetailer(retailerId: string): void {
    const retailers = this.getRetailers().filter((r) => r.retailerId !== retailerId);
    this.set(STORAGE_KEYS.RETAILERS, retailers);

    if (this.isCloudActiveForUser() && db) {
      deleteDoc(doc(db, 'retailers', retailerId)).catch(() => {});
    }
  }

  // Audit Logs
  public getLogs(): AdminAuditLog[] {
    return this.get<AdminAuditLog[]>(STORAGE_KEYS.LOGS, DEFAULT_LOGS);
  }

  public addLog(log: AdminAuditLog): void {
    const logs = this.getLogs();
    this.set(STORAGE_KEYS.LOGS, [log, ...logs]);
  }

  // Friends & Blocks
  public getRelationships(): Array<{
    relationshipId: string;
    userId: string;
    targetUserId: string;
    status: 'friend' | 'blocked';
    createdAt: string;
  }> {
    return this.get(STORAGE_KEYS.FRIENDS, DEFAULT_FRIENDS);
  }

  public getFriends(userId: string): User[] {
    const rels = this.getRelationships();
    const users = this.getAllUsers();
    const friendIds = new Set<string>();
    rels.forEach((r) => {
      if (r.userId === userId && r.status === 'friend') {
        friendIds.add(r.targetUserId);
      } else if (r.targetUserId === userId && r.status === 'friend') {
        friendIds.add(r.userId);
      }
    });
    return users.filter((u) => friendIds.has(u.uid));
  }

  public getBlockedUserIds(userId: string): string[] {
    const rels = this.getRelationships();
    return rels
      .filter((r) => r.userId === userId && r.status === 'blocked')
      .map((r) => r.targetUserId);
  }

  public addFriend(userId: string, targetUserId: string): void {
    if (userId === targetUserId) return;
    const rels = this.getRelationships();
    const filtered = rels.filter(
      (r) =>
        !(r.userId === userId && r.targetUserId === targetUserId) &&
        !(r.userId === targetUserId && r.targetUserId === userId)
    );
    filtered.push({
      relationshipId: `rel_${Date.now()}`,
      userId,
      targetUserId,
      status: 'friend',
      createdAt: new Date().toISOString(),
    });
    this.set(STORAGE_KEYS.FRIENDS, filtered);
  }

  public removeFriend(userId: string, targetUserId: string): void {
    const rels = this.getRelationships();
    const filtered = rels.filter(
      (r) =>
        !(r.userId === userId && r.targetUserId === targetUserId) &&
        !(r.userId === targetUserId && r.targetUserId === userId)
    );
    this.set(STORAGE_KEYS.FRIENDS, filtered);
  }

  public blockUser(userId: string, targetUserId: string): void {
    if (userId === targetUserId) return;
    const rels = this.getRelationships();
    const filtered = rels.filter(
      (r) =>
        !(r.userId === userId && r.targetUserId === targetUserId) &&
        !(r.userId === targetUserId && r.targetUserId === userId)
    );
    const blockId = `${userId}_${targetUserId}`;
    filtered.push({
      relationshipId: blockId,
      userId,
      targetUserId,
      status: 'blocked',
      createdAt: new Date().toISOString(),
    });
    this.set(STORAGE_KEYS.FRIENDS, filtered);

    if (this.isCloudActiveForUser(userId) && db) {
      setDoc(doc(db, 'blocks', blockId), {
        blockId,
        blockerId: userId,
        blockedUserId: targetUserId,
        createdAt: new Date().toISOString(),
      }).catch(() => {});
    }
  }

  public unblockUser(userId: string, targetUserId: string): void {
    const rels = this.getRelationships();
    const filtered = rels.filter(
      (r) => !(r.userId === userId && r.targetUserId === targetUserId && r.status === 'blocked')
    );
    this.set(STORAGE_KEYS.FRIENDS, filtered);

    if (this.isCloudActiveForUser(userId) && db) {
      deleteDoc(doc(db, 'blocks', `${userId}_${targetUserId}`)).catch(() => {});
    }
  }

  public getPostsForUser(currentUserId: string): Post[] {
    const allPosts = this.getPosts();
    const blockedIds = new Set(this.getBlockedUserIds(currentUserId));
    return allPosts.filter((p) => !blockedIds.has(p.authorId));
  }

  // Export User Data JSON (GDPR / CCPA / Store Compliance)
  public exportUserDataJson(userId: string): string {
    const payload = {
      exportedAt: new Date().toISOString(),
      platform: 'MEFE',
      schemaVersion: '2.0',
      profile: this.getAllUsers().find((u) => u.uid === userId) || null,
      closetItems: this.getClosetItems(userId),
      outfits: this.getOutfits(userId),
      journalEntries: this.getJournals(userId),
      insights: this.getInsights(userId),
      posts: this.getPosts().filter((p) => p.authorId === userId),
    };
    return JSON.stringify(payload, null, 2);
  }

  // Self-service reset
  public resetUserAccountData(userId: string): void {
    this.set(
      STORAGE_KEYS.CLOSET,
      this.get<ClosetItem[]>(STORAGE_KEYS.CLOSET, DEFAULT_CLOSET).filter((i) => i.userId !== userId)
    );
    this.set(
      STORAGE_KEYS.OUTFITS,
      this.get<Outfit[]>(STORAGE_KEYS.OUTFITS, DEFAULT_OUTFITS).filter((o) => o.userId !== userId)
    );
    this.set(
      STORAGE_KEYS.JOURNALS,
      this.get<JournalEntry[]>(STORAGE_KEYS.JOURNALS, DEFAULT_JOURNALS).filter(
        (j) => j.userId !== userId
      )
    );
    this.set(
      STORAGE_KEYS.INSIGHTS,
      this.get<Insight[]>(STORAGE_KEYS.INSIGHTS, [DEFAULT_INSIGHT]).filter(
        (ins) => ins.userId !== userId
      )
    );
    this.set(
      STORAGE_KEYS.POSTS,
      this.get<Post[]>(STORAGE_KEYS.POSTS, DEFAULT_POSTS).filter((p) => p.authorId !== userId)
    );

    this.addLog({
      logId: `log_${Date.now()}`,
      adminId: userId,
      targetUserId: userId,
      actionType: 'RESET_DATA',
      details: { reason: 'User executed self-service reset of wardrobe data' },
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Permanent Account Deletion (Apple 5.1.1(v) & Google Play Compliance).
   * Invokes `deleteUserAccount` Cloud Function when authenticated in Firebase,
   * and clears all local cached records.
   */
  public async deleteUserAccountPermanent(userId: string): Promise<{ success: boolean; message: string }> {
    try {
      if (this.isCloudActiveForUser(userId)) {
        await callCloudFunction<{ confirm: boolean }, { deleted: boolean }>('deleteUserAccount', {
          confirm: true,
        });
      }
      this.resetUserAccountData(userId);
      if (userId !== 'user_camille') {
        const remainingUsers = this.getAllUsers().filter((u) => u.uid !== userId);
        this.set(STORAGE_KEYS.USERS, remainingUsers);
      }
      this.set(STORAGE_KEYS.CURRENT_USER_ID, 'user_camille');
      return {
        success: true,
        message: 'Your MEFE account and all associated cloud and local records have been permanently deleted.',
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Account deletion encountered an error.';
      return { success: false, message: msg };
    }
  }

  // Authentication Helpers (bridge Firebase Auth or local Demo profile)
  public signInUserByEmail(
    email: string,
    displayName?: string,
    photoURL?: string,
    explicitUid?: string
  ): User {
    const users = this.getAllUsers();
    const cleanEmail = email.trim().toLowerCase();
    let user =
      (explicitUid && users.find((u) => u.uid === explicitUid)) ||
      users.find((u) => u.email.toLowerCase() === cleanEmail);
    const isDefaultAdmin = cleanEmail === 'oharajoshua333@gmail.com';

    if (!user) {
      const name = displayName?.trim() || cleanEmail.split('@')[0];
      user = {
        uid: explicitUid || (isDefaultAdmin ? 'admin_joshua' : `user_${Date.now()}`),
        email: cleanEmail,
        displayName: name,
        photoURL:
          photoURL ||
          (isDefaultAdmin
            ? 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80'
            : 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80'),
        bio: isDefaultAdmin
          ? 'Platform Lead & Systems Architect.'
          : 'Picking the feeling first, then dressing for it.',
        role: isDefaultAdmin ? 'admin' : 'user',
        permissions: isDefaultAdmin ? ADMIN_PERMISSIONS : DEFAULT_USER_PERMISSIONS,
        isDemo: false,
        isPremium: isDefaultAdmin,
        preferredLanguage: 'en',
        status: { state: 'active', until: null, reason: 'Active account' },
        avatarConfig: {
          baseModelId: 'atelier_classic',
          skinTone: '#F1C6B1',
          hairStyle: 'long_wavy',
          hairColor: '#4A2E18',
          canvasScale: 1.0,
          stylePreset: 'editorial',
        },
        followersCount: isDefaultAdmin ? 3450 : 0,
        followingCount: isDefaultAdmin ? 180 : 0,
        acceptedGuidelinesAt: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      this.set(STORAGE_KEYS.USERS, [...users, user]);
    } else if (isDefaultAdmin && user.role !== 'admin') {
      user.role = 'admin';
      user.permissions = ADMIN_PERMISSIONS;
      this.updateUser(user);
    }

    this.set(STORAGE_KEYS.CURRENT_USER_ID, user.uid);
    return user;
  }

  public signInWithGoogle(googleProfile?: {
    uid?: string;
    email: string;
    displayName: string;
    photoURL: string;
  }): User {
    const email = googleProfile?.email || 'oharajoshua333@gmail.com';
    const name =
      googleProfile?.displayName ||
      (email === 'oharajoshua333@gmail.com' ? "Joshua O'Hara (Admin)" : 'Google Member');
    const photo =
      googleProfile?.photoURL ||
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80';
    return this.signInUserByEmail(email, name, photo, googleProfile?.uid);
  }

  public signInWithApple(appleProfile?: {
    uid?: string;
    email: string;
    displayName: string;
    photoURL?: string;
  }): User {
    const email = appleProfile?.email || `member_${Date.now()}@privaterelay.appleid.com`;
    const name = appleProfile?.displayName || 'Apple Style Member';
    const photo =
      appleProfile?.photoURL ||
      'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80';
    return this.signInUserByEmail(email, name, photo, appleProfile?.uid);
  }

  public logout(): User {
    this.set(STORAGE_KEYS.CURRENT_USER_ID, 'user_camille');
    return this.getCurrentUser();
  }

  // Cloud manual sync & verification
  public async syncToCloud(
    userId: string
  ): Promise<{ success: boolean; lastSyncedAt: string; message: string }> {
    const now = new Date().toISOString();
    if (!this.isCloudActiveForUser(userId) || !db) {
      return {
        success: true,
        lastSyncedAt: now,
        message: isFirebaseConfigured()
          ? 'Sign in with Google, Apple, or Email to enable live Firebase Cloud Sync.'
          : 'Saved locally in offline-ready cache (configure Firebase keys for multi-device sync).',
      };
    }

    try {
      const migrated = await this.migrateLegacyLocalDataToCloud(userId);
      const user = this.getAllUsers().find((u) => u.uid === userId);
      if (user) {
        const { role: _r, isPremium: _p, status: _s, permissions: _perm, ...safeProfile } = user;
        await setDoc(doc(db, 'users', userId), { ...safeProfile, updatedAt: now }, { merge: true });
      }
      localStorage.setItem(`mefe_last_sync_${userId}`, now);
      return {
        success: true,
        lastSyncedAt: now,
        message:
          migrated.migratedCount > 0
            ? `Cloud synced & migrated ${migrated.migratedCount} local items to Firebase.`
            : 'Real-time Firebase Cloud Sync active across all your devices.',
      };
    } catch (err: unknown) {
      return {
        success: false,
        lastSyncedAt: now,
        message: err instanceof Error ? err.message : 'Offline — changes queued in IndexedDB cache.',
      };
    }
  }

  public async syncFromCloud(userId: string): Promise<boolean> {
    if (!this.isCloudActiveForUser(userId) || !db) return false;
    try {
      await this.migrateLegacyLocalDataToCloud(userId);
      const snap = await getDocs(
        query(collection(db, 'closet_items'), where('userId', '==', userId))
      );
      return !snap.empty;
    } catch {
      return false;
    }
  }
}

export const storage = new StorageEngine();
storage.init();
