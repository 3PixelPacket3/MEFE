export type UserRole = 'user' | 'admin';

export type StaffRole =
  | 'head_admin'
  | 'co_owner'
  | 'head_of_content'
  | 'moderator'
  | 'user';

export const ROOT_FOUNDER_EMAIL = 'oharajoshua333@gmail.com';
export const ROOT_FOUNDER_UID = (import.meta.env.VITE_ROOT_FOUNDER_UID || '').trim();

export function isRootFounderIdentity(
  email?: string | null,
  uid?: string | null
): boolean {
  if ((email || '').trim().toLowerCase() === ROOT_FOUNDER_EMAIL) return true;
  if (ROOT_FOUNDER_UID && uid && uid.trim() === ROOT_FOUNDER_UID) return true;
  return false;
}

export function isStaffRoleAdmin(staffRole?: StaffRole | null): boolean {
  return (
    staffRole === 'head_admin' ||
    staffRole === 'co_owner' ||
    staffRole === 'head_of_content' ||
    staffRole === 'moderator'
  );
}

export function canManageExecutiveTeam(user?: {
  uid?: string;
  email?: string;
  staffRole?: StaffRole;
} | null): boolean {
  if (!user) return false;
  if (isRootFounderIdentity(user.email, user.uid)) return true;
  return user.staffRole === 'head_admin' || user.staffRole === 'co_owner';
}

export type ThemePreference = 'light' | 'dark' | 'system';
export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'CAD';
export type PostVisibility = 'everyone' | 'followers' | 'only_me';
export type CommentPermission = 'everyone' | 'following' | 'off';

export type UserStatus = {
  state: 'active' | 'muted' | 'banned';
  until?: string | null;
  reason: string;
};

export interface UserSettings {
  appearance: {
    theme: ThemePreference;
    language: 'en' | 'fr' | 'es';
    reducedMotion: boolean;
    currency: CurrencyCode;
  };
  privacy: {
    isPrivateAccount: boolean;
    defaultPostVisibility: PostVisibility;
    commentPermissions: CommentPermission;
    discoverableByUsername: boolean;
    showDailyStreak: boolean;
  };
  notifications: {
    dailyMoodReminderEnabled: boolean;
    dailyMoodReminderTime: string;
    outfitPlanReminderEnabled: boolean;
    outfitPlanReminderTime: string;
    likes: boolean;
    comments: boolean;
    newFollowers: boolean;
    followRequests: boolean;
    mentions: boolean;
  };
}

export type StudioModelId =
  | 'fem_regular_medium'
  | 'fem_curvy_deep'
  | 'fem_petite_light'
  | 'masc_regular_medium'
  | 'masc_athletic_deep';

export type AvatarMode = 'preset' | 'preset_with_face' | 'custom_fullbody';

export interface FaceTransform {
  x: number;
  y: number;
  scale: number;
  rotation: number;
  brightness: number;
  warmth: number;
}

export interface AvatarConfig {
  mode: AvatarMode;
  baseModelId: StudioModelId | string;
  faceOverlayUrl?: string | null;
  faceStoragePath?: string | null;
  faceTransform?: FaceTransform;
  customBodyUrl?: string | null;
  customBodyStoragePath?: string | null;
  hairStyleId?: string | null;
  hairColor?: string;
  skinToneHex?: string;
  skinDepth?: number;
  eyeColor?: string;
  poseId?: 'neutral' | 'runway' | 'relaxed';
  customPhotoUrl?: string | null;
}

export interface User {
  uid: string;
  email: string; // Stored privately in users/{uid}/private/account in Firestore
  username: string; // 3-24 chars [a-z0-9_.]
  usernameLower: string;
  displayName: string; // 2-40 chars
  displayNameLower: string;
  photoURL: string | null;
  photoStoragePath?: string | null;
  coverPhotoURL: string | null;
  coverStoragePath?: string | null;
  bio: string; // max 200 chars
  pronouns: string | null; // max 25 chars
  location: string | null; // max 50 chars
  websiteUrl: string | null; // validated https://
  styleVibes: string[]; // up to 6 tags
  pinnedQuoteId: string | null;
  onboardingCompleted: boolean;
  emailVerified?: boolean;
  authProviders?: Array<'password' | 'google.com' | 'apple.com'>;
  role: UserRole; // 'admin' whenever staffRole is head_admin | co_owner | head_of_content | moderator
  staffRole: StaffRole;
  ownerTag: boolean;
  customRoleBadge: string | null;
  isPremium: boolean;
  status: UserStatus;
  avatarConfig: AvatarConfig;
  settings: UserSettings;
  postsCount: number;
  followersCount: number;
  followingCount: number;
  streakCount: number;
  lastCheckInDate: string | null;
  acceptedGuidelinesAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ClothingCategory =
  | 'tops'
  | 'bottoms'
  | 'dresses'
  | 'outerwear'
  | 'shoes'
  | 'accessories';

export type GarmentCut =
  | 't-shirt'
  | 'long-sleeve'
  | 'tank'
  | 'cropped'
  | 'hoodie'
  | 'jacket'
  | 'blazer'
  | 'coat'
  | 'pants'
  | 'shorts'
  | 'skirt'
  | 'mini-dress'
  | 'midi-dress'
  | 'maxi-dress'
  | 'sneakers'
  | 'boots'
  | 'heels'
  | 'hat'
  | 'sunglasses'
  | 'bag';

export type FitMode = '3d_shell' | 'photo_pin';

export interface ClosetItem {
  itemId: string;
  userId: string;
  name: string;
  imageUrl: string;
  storagePath?: string | null;
  transparentPngUrl?: string | null;
  transparentStoragePath?: string | null;
  category: ClothingCategory;
  garmentCut: GarmentCut;
  fitMode: FitMode;
  colors: string[];
  useCases: string[];
  emotionalTags: string[];
  brand: string | null;
  purchasePrice: number | null;
  currency: CurrencyCode;
  wearCount: number;
  lastWornAt: string | null;
  searchKeywords: string[];
  createdAt: string;
  updatedAt: string;
}

export interface EquippedOverride {
  cut?: GarmentCut;
  fitMode?: FitMode;
  scale?: number;
  offsetY?: number;
}

export interface OutfitItemPlacement {
  x: number; // % offset relative to stage width
  y: number; // % offset relative to stage height
  zIndex: number;
  scale: number;
  scaleX?: number;
  scaleY?: number;
  rotation?: number;
}

export interface Outfit {
  outfitId: string;
  userId: string;
  name: string;
  itemIds: string[];
  moodTarget: string;
  scheduledDates: string[];
  isPublicLookbook: boolean;
  equippedOverrides?: Record<string, EquippedOverride>;
  avatarCanvasState?: Record<string, OutfitItemPlacement>;
  previewImageUrl?: string | null;
  previewStoragePath?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface JournalEntry {
  journalId: string;
  userId: string;
  date: string;
  moodScore: number;
  emotionsLogged: string[];
  outfitId: string | null;
  wornItemIds: string[];
  entryText: string;
  createdAt: string;
  updatedAt: string;
}

export interface TaggedClosetSnapshot {
  itemId: string;
  name: string;
  category: ClothingCategory;
  colors: string[];
  imageUrl: string;
}

export interface PostLike {
  userId: string;
  createdAt: string;
}

export interface PostComment {
  commentId: string;
  authorId: string;
  authorDisplayName: string;
  authorUsername: string;
  authorPhotoURL: string | null;
  authorOwnerTag?: boolean;
  authorRoleBadge?: string | null;
  text: string;
  createdAt: string;
}

export interface Post {
  postId: string;
  authorId: string;
  authorDisplayName: string;
  authorUsername: string;
  authorPhotoURL: string | null;
  authorOwnerTag?: boolean;
  authorRoleBadge?: string | null;
  visibility: PostVisibility;
  isEditorialFeatured?: boolean;
  mediaUrl?: string | null;
  mediaStoragePath?: string | null;
  caption: string;
  outfitId: string | null;
  taggedItems: TaggedClosetSnapshot[];
  taggedItemCount: number;
  likeCount: number;
  commentCount: number;
  bookmarkCount: number;
  likedByMe?: boolean;
  bookmarkedByMe?: boolean;
  comments?: PostComment[];
  likes?: PostLike[];
  editedAt?: string | null;
  createdAt: string;
}

export interface FollowRecord {
  id: string;
  followerId: string;
  followingId: string;
  followerDisplayName: string;
  followerUsername: string;
  followerPhotoURL: string | null;
  followingDisplayName: string;
  followingUsername: string;
  followingPhotoURL: string | null;
  createdAt: string;
}

export interface FollowRequestRecord {
  id: string;
  requesterId: string;
  targetId: string;
  requesterDisplayName: string;
  requesterUsername: string;
  requesterPhotoURL: string | null;
  status: 'pending';
  createdAt: string;
}

export type NotificationType =
  | 'like'
  | 'comment'
  | 'follow'
  | 'follow_request'
  | 'follow_accepted'
  | 'mention';

export interface NotificationItem {
  notificationId: string;
  recipientId: string;
  type: NotificationType;
  actorId: string;
  actorDisplayName: string;
  actorUsername: string;
  actorPhotoURL: string | null;
  targetPostId: string | null;
  targetPostThumbUrl: string | null;
  commentPreview: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface BookmarkItem {
  postId: string;
  postMediaUrl: string;
  authorId: string;
  authorUsername: string;
  captionPreview?: string;
  savedAt: string;
}

export interface SafetyUserEntry {
  targetUid: string;
  targetDisplayName: string;
  targetUsername: string;
  targetPhotoURL: string | null;
  createdAt: string;
}

export type ReportReason =
  | 'spam'
  | 'harassment'
  | 'nudity'
  | 'impersonation'
  | 'hate_speech'
  | 'other';

export interface ContentReport {
  reportId: string;
  reporterId: string;
  targetType: 'post' | 'comment' | 'user';
  targetId: string;
  targetOwnerId: string;
  reason: ReportReason;
  details: string;
  status: 'open' | 'reviewed' | 'action_taken' | 'dismissed';
  reviewedBy: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

export type FeedbackCategory = 'bug' | 'feature_request' | 'account' | 'other';
export type FeedbackStatus = 'open' | 'in_progress' | 'resolved';

export interface FeedbackTicket {
  ticketId: string;
  userId: string;
  username: string;
  userEmail?: string;
  category: FeedbackCategory;
  message: string; // max 1000 chars
  screenshotUrl: string | null;
  screenshotStoragePath?: string | null;
  appVersion: string;
  platform: 'web' | 'ios' | 'android';
  viewport: string;
  currentRoute: string;
  status: FeedbackStatus;
  adminNotes?: string;
  reviewedBy?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Retailer {
  retailerId: string;
  name: string;
  logoUrl: string;
  searchUrlTemplate: string;
  affiliateId: string;
  isActive: boolean;
  priorityOrder: number;
  updatedAt: string;
}

export interface AdminAuditLog {
  logId: string;
  adminId: string;
  targetUserId: string;
  actionType:
    | 'SET_PREMIUM'
    | 'MUTE_USER'
    | 'BAN_USER'
    | 'UNBAN_USER'
    | 'RETAILER_UPDATE'
    | 'SET_ADMIN'
    | 'REMOVE_ADMIN'
    | 'SET_STAFF_ROLE'
    | 'SET_OWNER_TAG'
    | 'RESET_DATA'
    | 'MODERATE_CONTENT'
    | 'FEEDBACK_TRIAGE'
    | 'DELETE_ACCOUNT'
    | 'PASSWORD_RESET';
  details: {
    durationDays?: number;
    reason: string;
    priorStatus?: string;
    staffRole?: StaffRole;
    ownerTag?: boolean;
    customRoleBadge?: string | null;
  };
  timestamp: string;
}

export interface PatchNoteEntry {
  version: string;
  date: string;
  title: string;
  techTitle?: string;
  summary?: string;
  tag: 'Major Release' | 'Feature' | 'Security' | 'Improvement';
  highlights: string[];
  techHighlights: string[];
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  appearance: {
    theme: 'light',
    language: 'en',
    reducedMotion: false,
    currency: 'USD',
  },
  privacy: {
    isPrivateAccount: false,
    defaultPostVisibility: 'everyone',
    commentPermissions: 'everyone',
    discoverableByUsername: true,
    showDailyStreak: true,
  },
  notifications: {
    dailyMoodReminderEnabled: true,
    dailyMoodReminderTime: '20:00',
    outfitPlanReminderEnabled: false,
    outfitPlanReminderTime: '21:00',
    likes: true,
    comments: true,
    newFollowers: true,
    followRequests: true,
    mentions: true,
  },
};

export const DEFAULT_FACE_TRANSFORM: FaceTransform = {
  x: 0,
  y: 0,
  scale: 1,
  rotation: 0,
  brightness: 1,
  warmth: 0,
};

export const DEFAULT_AVATAR_CONFIG: AvatarConfig = {
  mode: 'preset',
  baseModelId: 'fem_regular_medium',
  faceOverlayUrl: null,
  faceStoragePath: null,
  faceTransform: { ...DEFAULT_FACE_TRANSFORM },
  customBodyUrl: null,
  customBodyStoragePath: null,
};
