import {
  collection,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  getDocs,
  query,
  where,
  orderBy,
  onSnapshot,
  runTransaction,
  writeBatch,
  arrayUnion,
  Unsubscribe,
} from 'firebase/firestore';
import { db, auth, isFirebaseConfigured, callCloudFunction } from '../lib/firebase';
import { deleteStorageFileByPath } from '../utils/imageUtils';
import {
  User,
  StaffRole,
  ROOT_FOUNDER_EMAIL,
  isRootFounderIdentity,
  isStaffRoleAdmin,
  ClosetItem,
  Outfit,
  JournalEntry,
  Post,
  PostComment,
  Retailer,
  AdminAuditLog,
  ContentReport,
  FeedbackTicket,
  FeedbackStatus,
  FollowRecord,
  FollowRequestRecord,
  NotificationItem,
  BookmarkItem,
  SafetyUserEntry,
  DEFAULT_USER_SETTINGS,
  DEFAULT_AVATAR_CONFIG,
} from '../types';

export const USERNAME_REGEX = /^[a-z0-9_.]{3,24}$/;

export interface PasswordStrengthResult {
  minLength: boolean;
  hasUpper: boolean;
  hasLower: boolean;
  hasNumber: boolean;
  hasSymbol: boolean;
  hasSpecial: boolean;
  isValid: boolean;
}

export function validatePasswordStrength(password: string): PasswordStrengthResult {
  const minLength = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSymbol = /[^A-Za-z0-9]/.test(password);
  return {
    minLength,
    hasUpper,
    hasLower,
    hasNumber,
    hasSymbol,
    hasSpecial: hasSymbol,
    isValid: minLength && hasUpper && hasLower && hasNumber && hasSymbol,
  };
}

export interface RealtimeSubscriptions {
  onUserUpdated: (user: User) => void;
  onClosetItems: (items: ClosetItem[]) => void;
  onOutfits: (outfits: Outfit[]) => void;
  onJournals: (entries: JournalEntry[]) => void;
  onPosts: (posts: Post[]) => void;
  onNotifications: (items: NotificationItem[]) => void;
  onBookmarks: (items: BookmarkItem[]) => void;
  onFollowRequests: (items: FollowRequestRecord[]) => void;
  onRetailers: (retailers: Retailer[]) => void;
}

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
    name: 'ASOS',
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

function getLocalDateKey(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`;
}

async function hashSecret(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return input;
}

/**
 * Enforces immutable Root Founder privileges for oharajoshua333@gmail.com
 * on every user hydration and profile write.
 */
function enforceRootFounderInvariants(user: User): User {
  if (isRootFounderIdentity(user.email, user.uid)) {
    return {
      ...user,
      role: 'admin',
      staffRole: 'head_admin',
      ownerTag: true,
      customRoleBadge: user.customRoleBadge || 'Head Admin',
      isPremium: true,
      status: { state: 'active', until: null, reason: '' },
    };
  }
  const normalizedStaff: StaffRole =
    user.staffRole || (user.role === 'admin' ? 'moderator' : 'user');
  return {
    ...user,
    staffRole: normalizedStaff,
    role: isStaffRoleAdmin(normalizedStaff) ? 'admin' : 'user',
    ownerTag: Boolean(user.ownerTag),
    customRoleBadge: user.customRoleBadge ?? null,
  };
}

/**
 * Cloud-First Persistence Engine.
 * Zero localStorage data persistence — 100% of production persistence runs through
 * Cloud Firestore (with persistentLocalCache multi-tab IndexedDB) & Firebase Storage.
 * Keeps a lightweight volatile in-memory state mirror for instant synchronous UI selectors
 * (and unconfigured CI/preview testing when VITE_FIREBASE_API_KEY is unset).
 */
class CloudStorageEngine {
  private sessionUid: string | null = null;
  private users: User[] = [];
  private credentials: Record<string, { uid: string; hash: string }> = {};
  private usernames: Record<string, string> = {};
  private closet: ClosetItem[] = [];
  private outfits: Outfit[] = [];
  private journals: JournalEntry[] = [];
  private posts: Post[] = [];
  private follows: FollowRecord[] = [];
  private followRequests: FollowRequestRecord[] = [];
  private notifications: NotificationItem[] = [];
  private bookmarks: Record<string, BookmarkItem[]> = {};
  private blocks: Record<string, SafetyUserEntry[]> = {};
  private mutes: Record<string, SafetyUserEntry[]> = {};
  private reports: ContentReport[] = [];
  private feedbackTickets: FeedbackTicket[] = [];
  private retailers: Retailer[] = [...DEFAULT_RETAILERS];
  private logs: AdminAuditLog[] = [];

  private isCloudActive(uid?: string): boolean {
    return Boolean(
      isFirebaseConfigured() &&
        db &&
        auth?.currentUser &&
        (!uid || auth.currentUser.uid === uid)
    );
  }

  public init(): void {
    // Purge any legacy localStorage persistence keys from earlier prototypes
    if (typeof localStorage !== 'undefined') {
      try {
        const legacyPrefixes = ['mefe_v21_', 'mefe_v2_', 'mefe_users', 'mefe_closet', 'mefe_posts'];
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const k = localStorage.key(i);
          if (k && legacyPrefixes.some((p) => k.startsWith(p))) {
            localStorage.removeItem(k);
          }
        }
      } catch {
        // Ignore restricted storage contexts
      }
    }
  }

  private buildNewUser(params: {
    uid: string;
    email: string;
    displayName?: string;
    photoURL?: string | null;
    emailVerified?: boolean;
    provider: 'password' | 'google.com' | 'apple.com';
  }): User {
    const cleanEmail = params.email.trim().toLowerCase();
    const isRootFounder = cleanEmail === ROOT_FOUNDER_EMAIL;
    const name = (params.displayName?.trim() || cleanEmail.split('@')[0] || 'Member').slice(0, 40);
    const now = new Date().toISOString();

    return enforceRootFounderInvariants({
      uid: params.uid,
      email: cleanEmail,
      username: '',
      usernameLower: '',
      displayName: name,
      displayNameLower: name.toLowerCase(),
      photoURL: params.photoURL || null,
      coverPhotoURL: null,
      bio: '',
      pronouns: null,
      location: null,
      websiteUrl: null,
      styleVibes: [],
      pinnedQuoteId: null,
      onboardingCompleted: false,
      emailVerified: params.emailVerified ?? params.provider !== 'password',
      authProviders: [params.provider],
      role: isRootFounder ? 'admin' : 'user',
      staffRole: isRootFounder ? 'head_admin' : 'user',
      ownerTag: isRootFounder,
      customRoleBadge: isRootFounder ? 'Head Admin' : null,
      isPremium: isRootFounder,
      status: { state: 'active', until: null, reason: '' },
      avatarConfig: { ...DEFAULT_AVATAR_CONFIG },
      settings: structuredClone(DEFAULT_USER_SETTINGS),
      postsCount: 0,
      followersCount: 0,
      followingCount: 0,
      streakCount: 0,
      lastCheckInDate: null,
      acceptedGuidelinesAt: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  public getSessionUser(): User | null {
    if (!this.sessionUid) return null;
    return this.users.find((u) => u.uid === this.sessionUid) || null;
  }

  public setSessionUid(uid: string | null): void {
    this.sessionUid = uid;
  }

  // Volatile in-memory auth fallback used ONLY when VITE_FIREBASE_API_KEY is unconfigured in dev/QA
  public async registerWithPasswordLocal(
    email: string,
    password: string,
    displayName: string
  ): Promise<User> {
    const cleanEmail = email.trim().toLowerCase();
    if (this.credentials[cleanEmail]) {
      throw new Error('An account with this email already exists. Please sign in instead.');
    }
    const uid = `u_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const hash = await hashSecret(`${cleanEmail}:${password}`);
    this.credentials[cleanEmail] = { uid, hash };

    const user = this.buildNewUser({
      uid,
      email: cleanEmail,
      displayName,
      emailVerified: false,
      provider: 'password',
    });
    this.persistUserMemory(user);
    this.setSessionUid(uid);
    return user;
  }

  public async signInWithPasswordLocal(email: string, password: string): Promise<User> {
    const cleanEmail = email.trim().toLowerCase();
    const record = this.credentials[cleanEmail];
    if (!record) throw new Error('Incorrect email or password');
    const hash = await hashSecret(`${cleanEmail}:${password}`);
    if (hash !== record.hash) throw new Error('Incorrect email or password');
    const user = this.users.find((u) => u.uid === record.uid);
    if (!user) throw new Error('Incorrect email or password');
    if (user.status.state === 'banned') {
      throw new Error('This account has been suspended.');
    }
    this.setSessionUid(user.uid);
    return user;
  }

  public async verifyPasswordLocal(email: string, password: string): Promise<boolean> {
    const cleanEmail = email.trim().toLowerCase();
    const record = this.credentials[cleanEmail];
    if (!record) return true;
    const hash = await hashSecret(`${cleanEmail}:${password}`);
    return hash === record.hash;
  }

  public async updatePasswordLocal(
    email: string,
    currentPassword: string,
    newPassword: string
  ): Promise<void> {
    const cleanEmail = email.trim().toLowerCase();
    const record = this.credentials[cleanEmail];
    if (!record) throw new Error('Password change is available for email/password accounts.');
    const currHash = await hashSecret(`${cleanEmail}:${currentPassword}`);
    if (currHash !== record.hash) throw new Error('Current password is incorrect.');
    this.credentials[cleanEmail] = {
      uid: record.uid,
      hash: await hashSecret(`${cleanEmail}:${newPassword}`),
    };
  }

  public async upsertAuthenticatedUser(profile: {
    uid: string;
    email: string;
    displayName?: string;
    photoURL?: string | null;
    emailVerified?: boolean;
    provider: 'password' | 'google.com' | 'apple.com';
  }): Promise<User> {
    let user: User | null = null;
    const isRootFounder = profile.email.trim().toLowerCase() === ROOT_FOUNDER_EMAIL;

    if (this.isCloudActive(profile.uid) && db) {
      try {
        const snap = await getDoc(doc(db, 'users', profile.uid));
        const privSnap = await getDoc(doc(db, 'users', profile.uid, 'private', 'account'));
        if (snap.exists()) {
          const pubData = snap.data() as Partial<User>;
          const privData = privSnap.exists() ? (privSnap.data() as { email?: string }) : {};
          user = enforceRootFounderInvariants({
            ...this.buildNewUser(profile),
            ...pubData,
            email: privData.email || profile.email,
            emailVerified: profile.emailVerified ?? pubData.emailVerified,
            settings: {
              appearance: {
                ...DEFAULT_USER_SETTINGS.appearance,
                ...(pubData.settings?.appearance || {}),
              },
              privacy: {
                ...DEFAULT_USER_SETTINGS.privacy,
                ...(pubData.settings?.privacy || {}),
              },
              notifications: {
                ...DEFAULT_USER_SETTINGS.notifications,
                ...(pubData.settings?.notifications || {}),
              },
            },
            avatarConfig: {
              ...DEFAULT_AVATAR_CONFIG,
              ...(pubData.avatarConfig || {}),
            },
          });
        }
      } catch {
        // Firestore offline cache will hydrate via onSnapshot
      }
    }

    if (!user) {
      user =
        this.users.find((u) => u.uid === profile.uid) ||
        this.users.find((u) => u.email.toLowerCase() === profile.email.toLowerCase()) ||
        this.buildNewUser(profile);
    }

    if (profile.emailVerified) {
      user.emailVerified = true;
    }
    user = enforceRootFounderInvariants(user);

    this.persistUserMemory(user);
    this.setSessionUid(user.uid);

    if (this.isCloudActive(user.uid) && db) {
      const {
        email,
        role: _r,
        staffRole: _sr,
        ownerTag: _ot,
        customRoleBadge: _cb,
        isPremium: _p,
        status: _s,
        ...safePublicDoc
      } = user;

      // Root founder bootstrap:firestore.rules explicitly permits oharajoshua333@gmail.com
      // to bootstrap Head Admin + Owner Tag on own profile document, and we also sync Custom Claims.
      const docPayload = isRootFounder
        ? {
            ...safePublicDoc,
            role: 'admin',
            staffRole: 'head_admin',
            ownerTag: true,
            customRoleBadge: user.customRoleBadge || 'Head Admin',
            isPremium: true,
            status: { state: 'active', until: null, reason: '' },
          }
        : safePublicDoc;

      setDoc(doc(db, 'users', user.uid), docPayload, { merge: true }).catch(() => {});
      setDoc(
        doc(db, 'users', user.uid, 'private', 'account'),
        { email, notifications: user.settings.notifications, updatedAt: new Date().toISOString() },
        { merge: true }
      ).catch(() => {});

      if (isRootFounder) {
        callCloudFunction('adminSetUserClaims', {
          targetUid: user.uid,
          staffRole: 'head_admin',
          role: 'admin',
          ownerTag: true,
          customRoleBadge: user.customRoleBadge || 'Head Admin',
          isPremium: true,
          reason: 'Root Founder automatic bootstrap',
        }).catch(() => {});
      }
    }

    return user;
  }

  public async registerDeviceFcmToken(uid: string, token: string): Promise<void> {
    if (!token || !this.isCloudActive(uid) || !db) return;
    await setDoc(
      doc(db, 'users', uid, 'private', 'account'),
      {
        fcmTokens: arrayUnion(token),
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    ).catch(() => {});
  }

  public signOutLocal(): void {
    this.setSessionUid(null);
  }

  // Real-time Firestore Subscriptions
  public subscribeRealtime(uid: string, cb: RealtimeSubscriptions): Unsubscribe {
    if (!this.isCloudActive(uid) || !db) {
      return () => {};
    }

    const firestore = db;
    const unsubs: Unsubscribe[] = [];

    try {
      // User profile
      unsubs.push(
        onSnapshot(
          doc(firestore, 'users', uid),
          (snap) => {
            if (snap.exists()) {
              const current = this.getUserByUid(uid);
              const merged = enforceRootFounderInvariants({
                ...(current || {}),
                ...(snap.data() as Partial<User>),
              } as User);
              this.persistUserMemory(merged);
              cb.onUserUpdated(merged);
            }
          },
          () => {}
        )
      );

      // Blocks & Mutes subcollections so feed filtering stays live across devices
      unsubs.push(
        onSnapshot(
          collection(firestore, 'users', uid, 'blocks'),
          (snap) => {
            this.blocks[uid] = snap.docs.map((d) => d.data() as SafetyUserEntry);
            cb.onPosts(this.getVisibleFeedPosts(uid));
          },
          () => {}
        )
      );
      unsubs.push(
        onSnapshot(
          collection(firestore, 'users', uid, 'mutes'),
          (snap) => {
            this.mutes[uid] = snap.docs.map((d) => d.data() as SafetyUserEntry);
            cb.onPosts(this.getVisibleFeedPosts(uid));
          },
          () => {}
        )
      );

      // Follows involving current user
      unsubs.push(
        onSnapshot(
          query(collection(firestore, 'follows'), where('followerId', '==', uid)),
          (snap) => {
            const outgoing = snap.docs.map((d) => d.data() as FollowRecord);
            const others = this.follows.filter((f) => f.followerId !== uid);
            this.follows = [...outgoing, ...others];
            cb.onPosts(this.getVisibleFeedPosts(uid));
          },
          () => {}
        )
      );

      // Closet items
      unsubs.push(
        onSnapshot(
          query(
            collection(firestore, 'closet_items'),
            where('userId', '==', uid),
            orderBy('createdAt', 'desc')
          ),
          (snap) => {
            const list = snap.docs.map((d) => d.data() as ClosetItem);
            this.closet = [...list, ...this.closet.filter((c) => c.userId !== uid)];
            cb.onClosetItems(list);
          },
          () => {}
        )
      );

      // Outfits
      unsubs.push(
        onSnapshot(
          query(
            collection(firestore, 'outfits'),
            where('userId', '==', uid),
            orderBy('createdAt', 'desc')
          ),
          (snap) => {
            const list = snap.docs.map((d) => d.data() as Outfit);
            this.outfits = [...list, ...this.outfits.filter((o) => o.userId !== uid)];
            cb.onOutfits(list);
          },
          () => {}
        )
      );

      // Journal entries
      unsubs.push(
        onSnapshot(
          query(
            collection(firestore, 'journal_entries'),
            where('userId', '==', uid),
            orderBy('date', 'desc')
          ),
          (snap) => {
            const list = snap.docs.map((d) => d.data() as JournalEntry);
            this.journals = [...list, ...this.journals.filter((j) => j.userId !== uid)];
            cb.onJournals(list);
          },
          () => {}
        )
      );

      // Public social feed posts
      unsubs.push(
        onSnapshot(
          query(
            collection(firestore, 'posts'),
            where('visibility', '==', 'everyone'),
            orderBy('createdAt', 'desc')
          ),
          (snap) => {
            const publicPosts = snap.docs.map((d) => d.data() as Post);
            const byId = new Map<string, Post>();
            this.posts.forEach((p) => byId.set(p.postId, p));
            publicPosts.forEach((p) => byId.set(p.postId, p));
            this.posts = Array.from(byId.values());
            cb.onPosts(this.getVisibleFeedPosts(uid));
          },
          () => {}
        )
      );

      // Own posts (including followers-only & only_me)
      unsubs.push(
        onSnapshot(
          query(
            collection(firestore, 'posts'),
            where('authorId', '==', uid),
            orderBy('createdAt', 'desc')
          ),
          (snap) => {
            const ownPosts = snap.docs.map((d) => d.data() as Post);
            const byId = new Map<string, Post>();
            this.posts.filter((p) => p.authorId !== uid).forEach((p) => byId.set(p.postId, p));
            ownPosts.forEach((p) => byId.set(p.postId, p));
            this.posts = Array.from(byId.values());
            cb.onPosts(this.getVisibleFeedPosts(uid));
          },
          () => {}
        )
      );

      // Notifications subcollection
      unsubs.push(
        onSnapshot(
          query(
            collection(firestore, 'users', uid, 'notifications'),
            orderBy('createdAt', 'desc')
          ),
          (snap) => {
            const list = snap.docs.map((d) => d.data() as NotificationItem);
            this.notifications = [
              ...list,
              ...this.notifications.filter((n) => n.recipientId !== uid),
            ];
            cb.onNotifications(list);
          },
          () => {}
        )
      );

      // Bookmarks subcollection
      unsubs.push(
        onSnapshot(
          collection(firestore, 'users', uid, 'bookmarks'),
          (snap) => {
            const list = snap.docs.map((d) => d.data() as BookmarkItem);
            this.bookmarks[uid] = list;
            cb.onBookmarks(list);
          },
          () => {}
        )
      );

      // Pending Follow Requests
      unsubs.push(
        onSnapshot(
          query(
            collection(firestore, 'follow_requests'),
            where('targetId', '==', uid),
            where('status', '==', 'pending'),
            orderBy('createdAt', 'desc')
          ),
          (snap) => {
            const list = snap.docs.map((d) => d.data() as FollowRequestRecord);
            this.followRequests = [
              ...list,
              ...this.followRequests.filter((r) => r.targetId !== uid),
            ];
            cb.onFollowRequests(list);
          },
          () => {}
        )
      );

      // Retailers
      unsubs.push(
        onSnapshot(
          collection(firestore, 'retailers'),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as Retailer)
              .sort((a, b) => a.priorityOrder - b.priorityOrder);
            if (list.length > 0) {
              this.retailers = list;
              cb.onRetailers(list);
            }
          },
          () => {}
        )
      );
    } catch {
      // Offline cache handles seamless fallback
    }

    return () => unsubs.forEach((u) => u());
  }

  private persistUserMemory(user: User): void {
    const clean = enforceRootFounderInvariants(user);
    const exists = this.users.some((u) => u.uid === clean.uid);
    this.users = exists
      ? this.users.map((u) => (u.uid === clean.uid ? clean : u))
      : [...this.users, clean];
  }

  // Users & Atomic Unique @username Registry
  public getAllUsers(): User[] {
    return this.users;
  }

  public getUserByUid(uid: string): User | null {
    return this.users.find((u) => u.uid === uid) || null;
  }

  public getUserByUsername(username: string): User | null {
    const clean = username.trim().toLowerCase().replace(/^@/, '');
    return this.users.find((u) => u.usernameLower === clean) || null;
  }

  public async fetchUserByUsernameCloud(username: string): Promise<User | null> {
    const clean = username.trim().toLowerCase().replace(/^@/, '');
    const cached = this.getUserByUsername(clean);
    if (cached) return cached;
    if (this.isCloudActive() && db) {
      try {
        const q = query(collection(db, 'users'), where('usernameLower', '==', clean));
        const snap = await getDocs(q);
        if (!snap.empty) {
          const u = enforceRootFounderInvariants(snap.docs[0].data() as User);
          this.persistUserMemory(u);
          return u;
        }
      } catch {
        // ignore
      }
    }
    return null;
  }

  public async isUsernameAvailable(handle: string, currentUid?: string): Promise<boolean> {
    const lower = handle.trim().toLowerCase().replace(/^@/, '');
    if (!USERNAME_REGEX.test(lower)) return false;

    if (this.isCloudActive() && db) {
      try {
        const snap = await getDoc(doc(db, 'usernames', lower));
        if (snap.exists()) {
          return snap.data()?.uid === currentUid;
        }
        return true;
      } catch {
        // Fallback to session cache
      }
    }

    const owner = this.usernames[lower];
    return !owner || owner === currentUid;
  }

  public async claimOrChangeUsername(user: User, rawHandle: string): Promise<User> {
    const clean = rawHandle.trim().replace(/^@/, '');
    const lower = clean.toLowerCase();
    if (!USERNAME_REGEX.test(lower)) {
      throw new Error(
        'Username must be 3–24 characters using letters, numbers, underscores, or periods.'
      );
    }

    const oldLower = user.usernameLower;

    if (this.isCloudActive(user.uid) && db) {
      const firestore = db;
      await runTransaction(firestore, async (tx) => {
        const newRef = doc(firestore, 'usernames', lower);
        const newSnap = await tx.get(newRef);
        if (newSnap.exists() && newSnap.data()?.uid !== user.uid) {
          throw new Error(`@${lower} is already taken.`);
        }
        tx.set(newRef, { uid: user.uid, createdAt: new Date().toISOString() });
        if (oldLower && oldLower !== lower) {
          tx.delete(doc(firestore, 'usernames', oldLower));
        }
        tx.set(
          doc(firestore, 'users', user.uid),
          { username: clean, usernameLower: lower, updatedAt: new Date().toISOString() },
          { merge: true }
        );
      });
    } else {
      if (this.usernames[lower] && this.usernames[lower] !== user.uid) {
        throw new Error(`@${lower} is already taken.`);
      }
      if (oldLower && oldLower !== lower) {
        delete this.usernames[oldLower];
      }
      this.usernames[lower] = user.uid;
    }

    const updated = enforceRootFounderInvariants({
      ...user,
      username: clean,
      usernameLower: lower,
      updatedAt: new Date().toISOString(),
    });
    this.persistUserMemory(updated);
    return updated;
  }

  public updateUserProfile(user: User): User {
    const updated = enforceRootFounderInvariants({
      ...user,
      displayName: user.displayName.trim().slice(0, 40),
      displayNameLower: user.displayName.trim().slice(0, 40).toLowerCase(),
      bio: (user.bio || '').slice(0, 200),
      pronouns: user.pronouns ? user.pronouns.trim().slice(0, 25) : null,
      location: user.location ? user.location.trim().slice(0, 50) : null,
      styleVibes: (user.styleVibes || []).slice(0, 6),
      updatedAt: new Date().toISOString(),
    });
    this.persistUserMemory(updated);

    if (this.isCloudActive(updated.uid) && db) {
      const {
        email,
        role: _r,
        staffRole: _sr,
        ownerTag: _ot,
        customRoleBadge: _cb,
        isPremium: _p,
        status: _s,
        ...safePublicFields
      } = updated;
      setDoc(doc(db, 'users', updated.uid), safePublicFields, { merge: true }).catch(() => {});
      setDoc(
        doc(db, 'users', updated.uid, 'private', 'account'),
        { email, notifications: updated.settings.notifications, updatedAt: updated.updatedAt },
        { merge: true }
      ).catch(() => {});
    }
    return updated;
  }

  public updateUserAsAdmin(target: User): void {
    this.persistUserMemory({ ...target, updatedAt: new Date().toISOString() });
  }

  public async searchAllAccountsForAdmin(searchTerm: string): Promise<User[]> {
    const q = searchTerm.trim().toLowerCase().replace(/^@/, '');
    if (this.isCloudActive() && db) {
      try {
        const snap = await getDocs(collection(db, 'users'));
        snap.docs.forEach((d) => {
          const u = d.data() as User;
          const existing = this.getUserByUid(u.uid);
          this.persistUserMemory({ ...(existing || {}), ...u } as User);
        });
      } catch {
        // Use memory mirror
      }
    }
    return this.users.filter((u) => {
      if (!q) return true;
      return (
        (u.usernameLower || '').includes(q) ||
        (u.displayNameLower || u.displayName.toLowerCase()).includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
      );
    });
  }

  public async updateExecutiveRole(
    actor: User,
    targetUid: string,
    patch: {
      staffRole: StaffRole;
      ownerTag: boolean;
      customRoleBadge: string | null;
    }
  ): Promise<User> {
    const target = this.getUserByUid(targetUid);
    if (!target) {
      throw new Error('Target member profile not found.');
    }

    const isTargetRoot = isRootFounderIdentity(target.email, target.uid);
    if (isTargetRoot && (patch.staffRole !== 'head_admin' || !patch.ownerTag)) {
      throw new Error(`Primary Founder (${ROOT_FOUNDER_EMAIL}) cannot be demoted.`);
    }

    const effectiveStaffRole: StaffRole = isTargetRoot ? 'head_admin' : patch.staffRole;
    const effectiveRole = isStaffRoleAdmin(effectiveStaffRole) ? 'admin' : 'user';
    const effectiveOwnerTag = isTargetRoot ? true : patch.ownerTag;
    const effectiveBadge = patch.customRoleBadge?.trim().slice(0, 24) || null;

    if (this.isCloudActive(actor.uid)) {
      await callCloudFunction('adminSetUserClaims', {
        targetUid,
        role: effectiveRole,
        staffRole: effectiveStaffRole,
        ownerTag: effectiveOwnerTag,
        customRoleBadge: effectiveBadge,
        reason: `Executive role set to ${effectiveStaffRole} (ownerTag=${effectiveOwnerTag}) by ${actor.email}`,
      });
    }

    const updated = enforceRootFounderInvariants({
      ...target,
      role: effectiveRole,
      staffRole: effectiveStaffRole,
      ownerTag: effectiveOwnerTag,
      customRoleBadge: effectiveBadge,
      updatedAt: new Date().toISOString(),
    });

    this.persistUserMemory(updated);

    this.addLog({
      logId: `log_${Date.now()}`,
      adminId: actor.uid,
      targetUserId: targetUid,
      actionType: 'SET_STAFF_ROLE',
      details: {
        reason: `Role=${effectiveStaffRole}, OwnerTag=${effectiveOwnerTag}, Badge=${effectiveBadge || 'default'}`,
        staffRole: effectiveStaffRole,
        ownerTag: effectiveOwnerTag,
        customRoleBadge: effectiveBadge,
      },
      timestamp: new Date().toISOString(),
    });

    return updated;
  }

  // Deterministic Streak Calculator
  private recalculateStreak(uid: string): { streakCount: number; lastCheckInDate: string | null } {
    const journals = this.getJournals(uid);
    const outfits = this.getOutfits(uid);
    const activeDates = new Set<string>();
    journals.forEach((j) => activeDates.add(j.date));
    outfits.forEach((o) => (o.scheduledDates || []).forEach((d) => activeDates.add(d)));

    const sortedDates = Array.from(activeDates).sort((a, b) => (a > b ? -1 : 1));
    const lastCheckInDate = sortedDates[0] || null;

    let streak = 0;
    const cursor = new Date();
    for (let i = 0; i < 365; i++) {
      const key = getLocalDateKey(cursor);
      if (activeDates.has(key)) {
        streak++;
        cursor.setDate(cursor.getDate() - 1);
      } else if (i === 0) {
        cursor.setDate(cursor.getDate() - 1);
      } else {
        break;
      }
    }

    const user = this.getUserByUid(uid);
    if (user) {
      this.updateUserProfile({ ...user, streakCount: streak, lastCheckInDate });
    }
    return { streakCount: streak, lastCheckInDate };
  }

  // Closet Items & Batch Import
  public getClosetItems(userId: string): ClosetItem[] {
    return this.closet.filter((i) => i.userId === userId);
  }

  public addClosetItem(item: ClosetItem): void {
    this.closet = [item, ...this.closet.filter((i) => i.itemId !== item.itemId)];
    if (this.isCloudActive(item.userId) && db) {
      setDoc(doc(db, 'closet_items', item.itemId), item).catch(() => {});
    }
  }

  public async addClosetItemsBatch(items: ClosetItem[]): Promise<void> {
    if (items.length === 0) return;
    const ids = new Set(items.map((i) => i.itemId));
    this.closet = [...items, ...this.closet.filter((i) => !ids.has(i.itemId))];

    const ownerUid = items[0].userId;
    if (this.isCloudActive(ownerUid) && db) {
      const firestore = db;
      const batch = writeBatch(firestore);
      items.forEach((item) => {
        batch.set(doc(firestore, 'closet_items', item.itemId), item);
      });
      await batch.commit();
    }
  }

  public updateClosetItem(item: ClosetItem): void {
    this.closet = this.closet.map((i) => (i.itemId === item.itemId ? item : i));
    if (this.isCloudActive(item.userId) && db) {
      setDoc(doc(db, 'closet_items', item.itemId), item, { merge: true }).catch(() => {});
    }
  }

  public deleteClosetItem(itemId: string): void {
    const target = this.closet.find((i) => i.itemId === itemId);
    this.closet = this.closet.filter((i) => i.itemId !== itemId);
    if (target) {
      deleteStorageFileByPath(target.storagePath || target.imageUrl);
      deleteStorageFileByPath(target.transparentStoragePath || target.transparentPngUrl);
    }
    if (this.isCloudActive(target?.userId) && db) {
      deleteDoc(doc(db, 'closet_items', itemId)).catch(() => {});
    }
  }

  // Outfits
  public getOutfits(userId: string): Outfit[] {
    return this.outfits.filter((o) => o.userId === userId);
  }

  public getPublicLookbookOutfits(userId: string): Outfit[] {
    return this.getOutfits(userId).filter((o) => o.isPublicLookbook);
  }

  public addOutfit(outfit: Outfit): void {
    this.outfits = [outfit, ...this.outfits.filter((o) => o.outfitId !== outfit.outfitId)];
    if (this.isCloudActive(outfit.userId) && db) {
      setDoc(doc(db, 'outfits', outfit.outfitId), outfit).catch(() => {});
    }
    this.recalculateStreak(outfit.userId);
  }

  public updateOutfit(outfit: Outfit): void {
    this.outfits = this.outfits.map((o) => (o.outfitId === outfit.outfitId ? outfit : o));
    if (this.isCloudActive(outfit.userId) && db) {
      setDoc(doc(db, 'outfits', outfit.outfitId), outfit, { merge: true }).catch(() => {});
    }
    this.recalculateStreak(outfit.userId);
  }

  public deleteOutfit(outfitId: string): void {
    const target = this.outfits.find((o) => o.outfitId === outfitId);
    this.outfits = this.outfits.filter((o) => o.outfitId !== outfitId);
    if (target) {
      deleteStorageFileByPath(target.previewStoragePath || target.previewImageUrl);
    }
    if (this.isCloudActive(target?.userId) && db) {
      deleteDoc(doc(db, 'outfits', outfitId)).catch(() => {});
    }
  }

  // Mood Journal Entries
  public getJournals(userId: string): JournalEntry[] {
    return this.journals
      .filter((j) => j.userId === userId)
      .sort((a, b) => (a.date > b.date ? -1 : 1));
  }

  public saveJournalEntry(entry: JournalEntry): void {
    const idx = this.journals.findIndex(
      (j) =>
        j.journalId === entry.journalId || (j.userId === entry.userId && j.date === entry.date)
    );
    const isNew = idx < 0;
    const cleanEntry: JournalEntry = {
      ...entry,
      entryText: (entry.entryText || '').slice(0, 2000),
      updatedAt: new Date().toISOString(),
    };

    if (idx >= 0) {
      this.journals[idx] = cleanEntry;
    } else {
      this.journals = [cleanEntry, ...this.journals];
    }

    if (this.isCloudActive(entry.userId) && db) {
      setDoc(doc(db, 'journal_entries', cleanEntry.journalId), cleanEntry, { merge: true }).catch(
        () => {}
      );
    }

    if (isNew && entry.wornItemIds.length > 0) {
      this.closet = this.closet.map((item) => {
        if (item.userId === entry.userId && entry.wornItemIds.includes(item.itemId)) {
          const next = {
            ...item,
            wearCount: item.wearCount + 1,
            lastWornAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          if (this.isCloudActive(item.userId) && db) {
            setDoc(doc(db, 'closet_items', item.itemId), next, { merge: true }).catch(() => {});
          }
          return next;
        }
        return item;
      });
    }

    this.recalculateStreak(entry.userId);
  }

  public deleteJournalEntry(journalId: string): void {
    const target = this.journals.find((j) => j.journalId === journalId);
    this.journals = this.journals.filter((j) => j.journalId !== journalId);
    if (this.isCloudActive(target?.userId) && db) {
      deleteDoc(doc(db, 'journal_entries', journalId)).catch(() => {});
    }
    if (target) this.recalculateStreak(target.userId);
  }

  // Posts, Explore & Following Feeds, Permalinks, Likes, Comments, Bookmarks
  public getAllPosts(): Post[] {
    return [...this.posts].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  public getVisibleFeedPosts(viewerUid: string): Post[] {
    const blocked = new Set(this.getBlockedUsers(viewerUid).map((b) => b.targetUid));
    const muted = new Set(this.getMutedUsers(viewerUid).map((m) => m.targetUid));
    const following = new Set(this.getFollowing(viewerUid).map((f) => f.followingId));
    const bookmarks = new Set(this.getBookmarks(viewerUid).map((b) => b.postId));

    return this.getAllPosts()
      .filter((p) => {
        if (blocked.has(p.authorId) || muted.has(p.authorId)) return false;
        if (p.authorId === viewerUid) return true;
        if (p.visibility === 'everyone') return true;
        if (p.visibility === 'followers' && following.has(p.authorId)) return true;
        return false;
      })
      .map((p) => ({
        ...p,
        likedByMe: (p.likes || []).some((l) => l.userId === viewerUid),
        bookmarkedByMe: bookmarks.has(p.postId),
      }));
  }

  public getExploreFeedPosts(viewerUid: string): Post[] {
    return this.getVisibleFeedPosts(viewerUid)
      .filter((p) => p.visibility === 'everyone' || p.authorId === viewerUid)
      .sort((a, b) => {
        const featA = a.isEditorialFeatured ? 1 : 0;
        const featB = b.isEditorialFeatured ? 1 : 0;
        if (featA !== featB) return featB - featA;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }

  public getFollowingFeedPosts(viewerUid: string): Post[] {
    const following = new Set(this.getFollowing(viewerUid).map((f) => f.followingId));
    return this.getVisibleFeedPosts(viewerUid).filter(
      (p) => p.authorId === viewerUid || following.has(p.authorId)
    );
  }

  public async fetchPostByIdCloud(postId: string, viewerUid?: string): Promise<Post | null> {
    const local = this.posts.find((p) => p.postId === postId);
    if (local) return local;
    if (isFirebaseConfigured() && db) {
      try {
        const snap = await getDoc(doc(db, 'posts', postId));
        if (snap.exists()) {
          const p = snap.data() as Post;
          this.posts = [p, ...this.posts.filter((x) => x.postId !== postId)];
          if (viewerUid) {
            return (
              this.getVisibleFeedPosts(viewerUid).find((x) => x.postId === postId) || p
            );
          }
          return p;
        }
      } catch {
        // ignore
      }
    }
    return null;
  }

  public getUserProfilePosts(targetUid: string, viewerUid: string): Post[] {
    const following = new Set(this.getFollowing(viewerUid).map((f) => f.followingId));
    const bookmarks = new Set(this.getBookmarks(viewerUid).map((b) => b.postId));
    return this.getAllPosts()
      .filter((p) => {
        if (p.authorId !== targetUid) return false;
        if (targetUid === viewerUid) return true;
        if (p.visibility === 'everyone') return true;
        if (p.visibility === 'followers' && following.has(targetUid)) return true;
        return false;
      })
      .map((p) => ({
        ...p,
        likedByMe: (p.likes || []).some((l) => l.userId === viewerUid),
        bookmarkedByMe: bookmarks.has(p.postId),
      }));
  }

  public addPost(post: Post): void {
    const author = this.getUserByUid(post.authorId);
    const enriched: Post = {
      ...post,
      caption: (post.caption || '').trim().slice(0, 500),
      authorOwnerTag: post.authorOwnerTag ?? author?.ownerTag ?? false,
      authorRoleBadge:
        post.authorRoleBadge ??
        author?.customRoleBadge ??
        (author?.staffRole && author.staffRole !== 'user' ? author.staffRole : null),
    };
    this.posts = [enriched, ...this.posts.filter((p) => p.postId !== enriched.postId)];

    if (author && !this.isCloudActive(post.authorId)) {
      this.persistUserMemory({ ...author, postsCount: author.postsCount + 1 });
    }

    if (this.isCloudActive(post.authorId) && db) {
      setDoc(doc(db, 'posts', enriched.postId), enriched).catch(() => {});
    }
  }

  public editPostCaption(postId: string, caption: string): void {
    const now = new Date().toISOString();
    const clean = caption.trim().slice(0, 500);
    this.posts = this.posts.map((p) =>
      p.postId === postId ? { ...p, caption: clean, editedAt: now } : p
    );
    const updated = this.posts.find((p) => p.postId === postId);
    if (updated && this.isCloudActive(updated.authorId) && db) {
      setDoc(doc(db, 'posts', postId), { caption: clean, editedAt: now }, { merge: true }).catch(
        () => {}
      );
    }
  }

  public deletePost(postId: string): void {
    const target = this.posts.find((p) => p.postId === postId);
    this.posts = this.posts.filter((p) => p.postId !== postId);
    if (target) {
      deleteStorageFileByPath(target.mediaStoragePath || target.mediaUrl);
      const author = this.getUserByUid(target.authorId);
      if (author && !this.isCloudActive(target.authorId)) {
        this.persistUserMemory({ ...author, postsCount: Math.max(0, author.postsCount - 1) });
      }
      if (this.isCloudActive(target.authorId) && db) {
        deleteDoc(doc(db, 'posts', postId)).catch(() => {});
      }
    }
  }

  public toggleLike(postId: string, actor: User): void {
    const post = this.posts.find((p) => p.postId === postId);
    if (!post) return;
    // Prevent blocked users from liking blocker's posts
    if (this.getBlockedUsers(post.authorId).some((b) => b.targetUid === actor.uid)) return;
    if (!post.likes) post.likes = [];
    const idx = post.likes.findIndex((l) => l.userId === actor.uid);
    const likedNow = idx < 0;

    if (likedNow) {
      post.likes.push({ userId: actor.uid, createdAt: new Date().toISOString() });
    } else {
      post.likes.splice(idx, 1);
    }
    post.likeCount = post.likes.length;

    if (this.isCloudActive(actor.uid) && db) {
      const likeRef = doc(db, 'posts', postId, 'likes', actor.uid);
      if (likedNow) {
        setDoc(likeRef, { userId: actor.uid, createdAt: new Date().toISOString() }).catch(() => {});
      } else {
        deleteDoc(likeRef).catch(() => {});
      }
    }

    if (likedNow && post.authorId !== actor.uid) {
      this.createNotification({
        recipientId: post.authorId,
        type: 'like',
        actor,
        targetPostId: post.postId,
        targetPostThumbUrl: post.mediaUrl || null,
        commentPreview: null,
      });
    }
  }

  public addComment(postId: string, actor: User, text: string): void {
    const post = this.posts.find((p) => p.postId === postId);
    if (!post) return;
    // Prevent blocked users from commenting on blocker's posts
    if (this.getBlockedUsers(post.authorId).some((b) => b.targetUid === actor.uid)) return;
    if (!post.comments) post.comments = [];

    const comment: PostComment = {
      commentId: `c_${Date.now()}`,
      authorId: actor.uid,
      authorDisplayName: actor.displayName,
      authorUsername: actor.username || actor.displayNameLower,
      authorPhotoURL: actor.photoURL,
      authorOwnerTag: actor.ownerTag,
      authorRoleBadge: actor.customRoleBadge,
      text: text.trim().slice(0, 280),
      createdAt: new Date().toISOString(),
    };
    post.comments.push(comment);
    post.commentCount = post.comments.length;

    if (this.isCloudActive(actor.uid) && db) {
      setDoc(doc(db, 'posts', postId, 'comments', comment.commentId), comment).catch(() => {});
    }

    if (post.authorId !== actor.uid) {
      this.createNotification({
        recipientId: post.authorId,
        type: 'comment',
        actor,
        targetPostId: post.postId,
        targetPostThumbUrl: post.mediaUrl || null,
        commentPreview: comment.text.slice(0, 80),
      });
    }
  }

  public deleteComment(postId: string, commentId: string): void {
    const post = this.posts.find((p) => p.postId === postId);
    if (!post || !post.comments) return;
    post.comments = post.comments.filter((c) => c.commentId !== commentId);
    post.commentCount = post.comments.length;

    if (this.isCloudActive() && db) {
      deleteDoc(doc(db, 'posts', postId, 'comments', commentId)).catch(() => {});
    }
  }

  // Bookmarks
  public getBookmarks(uid: string): BookmarkItem[] {
    return this.bookmarks[uid] || [];
  }

  public toggleBookmark(uid: string, post: Post): boolean {
    const list = this.bookmarks[uid] || [];
    const exists = list.some((b) => b.postId === post.postId);

    if (exists) {
      this.bookmarks[uid] = list.filter((b) => b.postId !== post.postId);
    } else {
      const entry: BookmarkItem = {
        postId: post.postId,
        postMediaUrl: post.mediaUrl || '',
        authorId: post.authorId,
        authorUsername: post.authorUsername,
        captionPreview: post.caption.slice(0, 90),
        savedAt: new Date().toISOString(),
      };
      this.bookmarks[uid] = [entry, ...list];
    }

    this.posts = this.posts.map((p) =>
      p.postId === post.postId
        ? { ...p, bookmarkCount: Math.max(0, (p.bookmarkCount || 0) + (exists ? -1 : 1)) }
        : p
    );

    if (this.isCloudActive(uid) && db) {
      const ref = doc(db, 'users', uid, 'bookmarks', post.postId);
      if (exists) {
        deleteDoc(ref).catch(() => {});
      } else {
        setDoc(ref, this.bookmarks[uid][0]).catch(() => {});
      }
    }
    return !exists;
  }

  // Follows & Follow Requests
  public getAllFollows(): FollowRecord[] {
    return this.follows;
  }

  public getFollowers(uid: string): FollowRecord[] {
    return this.follows.filter((f) => f.followingId === uid);
  }

  public getFollowing(uid: string): FollowRecord[] {
    return this.follows.filter((f) => f.followerId === uid);
  }

  public getPendingFollowRequestsForTarget(targetUid: string): FollowRequestRecord[] {
    return this.followRequests.filter(
      (r) => r.targetId === targetUid && r.status === 'pending'
    );
  }

  public getFollowRelation(
    meUid: string,
    targetUid: string
  ): 'self' | 'following' | 'requested' | 'none' {
    if (meUid === targetUid) return 'self';
    const followId = `${meUid}_${targetUid}`;
    if (this.follows.some((f) => f.id === followId)) return 'following';
    if (this.followRequests.some((r) => r.id === followId && r.status === 'pending')) {
      return 'requested';
    }
    return 'none';
  }

  public followOrRequestUser(actor: User, target: User): 'following' | 'requested' {
    if (actor.uid === target.uid) return 'following';
    const compositeId = `${actor.uid}_${target.uid}`;
    const now = new Date().toISOString();

    if (target.settings.privacy.isPrivateAccount) {
      const req: FollowRequestRecord = {
        id: compositeId,
        requesterId: actor.uid,
        targetId: target.uid,
        requesterDisplayName: actor.displayName,
        requesterUsername: actor.username || actor.displayNameLower,
        requesterPhotoURL: actor.photoURL,
        status: 'pending',
        createdAt: now,
      };
      this.followRequests = [req, ...this.followRequests.filter((r) => r.id !== compositeId)];

      if (this.isCloudActive(actor.uid) && db) {
        setDoc(doc(db, 'follow_requests', compositeId), req).catch(() => {});
      }

      this.createNotification({
        recipientId: target.uid,
        type: 'follow_request',
        actor,
        targetPostId: null,
        targetPostThumbUrl: null,
        commentPreview: null,
      });
      return 'requested';
    }

    const follow: FollowRecord = {
      id: compositeId,
      followerId: actor.uid,
      followingId: target.uid,
      followerDisplayName: actor.displayName,
      followerUsername: actor.username || actor.displayNameLower,
      followerPhotoURL: actor.photoURL,
      followingDisplayName: target.displayName,
      followingUsername: target.username || target.displayNameLower,
      followingPhotoURL: target.photoURL,
      createdAt: now,
    };

    this.follows = [follow, ...this.follows.filter((f) => f.id !== compositeId)];
    if (!this.isCloudActive(actor.uid)) {
      this.syncFollowCountsMemory(actor.uid, target.uid);
    }

    if (this.isCloudActive(actor.uid) && db) {
      setDoc(doc(db, 'follows', compositeId), follow).catch(() => {});
    }

    this.createNotification({
      recipientId: target.uid,
      type: 'follow',
      actor,
      targetPostId: null,
      targetPostThumbUrl: null,
      commentPreview: null,
    });
    return 'following';
  }

  public unfollowOrCancelRequest(meUid: string, targetUid: string): void {
    const compositeId = `${meUid}_${targetUid}`;
    this.follows = this.follows.filter((f) => f.id !== compositeId);
    this.followRequests = this.followRequests.filter((r) => r.id !== compositeId);
    if (!this.isCloudActive(meUid)) {
      this.syncFollowCountsMemory(meUid, targetUid);
    }

    if (this.isCloudActive(meUid) && db) {
      deleteDoc(doc(db, 'follows', compositeId)).catch(() => {});
      deleteDoc(doc(db, 'follow_requests', compositeId)).catch(() => {});
    }
  }

  public removeFollower(meUid: string, followerUid: string): void {
    const compositeId = `${followerUid}_${meUid}`;
    this.follows = this.follows.filter((f) => f.id !== compositeId);
    if (!this.isCloudActive(meUid)) {
      this.syncFollowCountsMemory(followerUid, meUid);
    }
    if (this.isCloudActive(meUid) && db) {
      deleteDoc(doc(db, 'follows', compositeId)).catch(() => {});
    }
  }

  public acceptFollowRequest(me: User, req: FollowRequestRecord): void {
    const compositeId = `${req.requesterId}_${me.uid}`;
    const follow: FollowRecord = {
      id: compositeId,
      followerId: req.requesterId,
      followingId: me.uid,
      followerDisplayName: req.requesterDisplayName,
      followerUsername: req.requesterUsername,
      followerPhotoURL: req.requesterPhotoURL,
      followingDisplayName: me.displayName,
      followingUsername: me.username || me.displayNameLower,
      followingPhotoURL: me.photoURL,
      createdAt: new Date().toISOString(),
    };

    this.followRequests = this.followRequests.filter((r) => r.id !== req.id);
    this.follows = [follow, ...this.follows.filter((f) => f.id !== compositeId)];
    if (!this.isCloudActive(me.uid)) {
      this.syncFollowCountsMemory(req.requesterId, me.uid);
    }

    if (this.isCloudActive(me.uid) && db) {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'follow_requests', req.id));
      batch.set(doc(db, 'follows', compositeId), follow);
      batch.commit().catch(() => {});
    }

    this.createNotification({
      recipientId: req.requesterId,
      type: 'follow_accepted',
      actor: me,
      targetPostId: null,
      targetPostThumbUrl: null,
      commentPreview: null,
    });
  }

  public declineFollowRequest(reqId: string): void {
    this.followRequests = this.followRequests.filter((r) => r.id !== reqId);
    if (this.isCloudActive() && db) {
      deleteDoc(doc(db, 'follow_requests', reqId)).catch(() => {});
    }
  }

  private syncFollowCountsMemory(uidA: string, uidB: string): void {
    for (const uid of [uidA, uidB]) {
      const u = this.getUserByUid(uid);
      if (u) {
        const followersCount = this.getFollowers(uid).length;
        const followingCount = this.getFollowing(uid).length;
        this.persistUserMemory({ ...u, followersCount, followingCount });
      }
    }
  }

  // Notifications
  public getNotifications(uid: string): NotificationItem[] {
    return this.notifications
      .filter((n) => n.recipientId === uid)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  private createNotification(params: {
    recipientId: string;
    type: NotificationItem['type'];
    actor: User;
    targetPostId: string | null;
    targetPostThumbUrl: string | null;
    commentPreview: string | null;
  }): void {
    const notif: NotificationItem = {
      notificationId: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      recipientId: params.recipientId,
      type: params.type,
      actorId: params.actor.uid,
      actorDisplayName: params.actor.displayName,
      actorUsername: params.actor.username || params.actor.displayNameLower,
      actorPhotoURL: params.actor.photoURL,
      targetPostId: params.targetPostId,
      targetPostThumbUrl: params.targetPostThumbUrl,
      commentPreview: params.commentPreview,
      isRead: false,
      createdAt: new Date().toISOString(),
    };
    this.notifications = [notif, ...this.notifications];

    if (this.isCloudActive(params.actor.uid) && db) {
      setDoc(
        doc(db, 'users', params.recipientId, 'notifications', notif.notificationId),
        notif
      ).catch(() => {});
    }
  }

  public markNotificationRead(uid: string, notificationId: string): void {
    this.notifications = this.notifications.map((n) =>
      n.notificationId === notificationId ? { ...n, isRead: true } : n
    );
    if (this.isCloudActive(uid) && db) {
      setDoc(
        doc(db, 'users', uid, 'notifications', notificationId),
        { isRead: true },
        { merge: true }
      ).catch(() => {});
    }
  }

  public markAllNotificationsRead(uid: string): void {
    const unread = this.notifications.filter((n) => n.recipientId === uid && !n.isRead);
    this.notifications = this.notifications.map((n) =>
      n.recipientId === uid ? { ...n, isRead: true } : n
    );
    if (this.isCloudActive(uid) && db && unread.length > 0) {
      const firestore = db;
      const batch = writeBatch(firestore);
      unread.forEach((n) =>
        batch.set(
          doc(firestore, 'users', uid, 'notifications', n.notificationId),
          { isRead: true },
          { merge: true }
        )
      );
      batch.commit().catch(() => {});
    }
  }

  // Blocks & Mutes
  public getBlockedUsers(uid: string): SafetyUserEntry[] {
    return this.blocks[uid] || [];
  }

  public getMutedUsers(uid: string): SafetyUserEntry[] {
    return this.mutes[uid] || [];
  }

  public blockUser(
    meUid: string,
    target: { uid: string; displayName: string; username: string; photoURL: string | null }
  ): void {
    if (meUid === target.uid) return;
    const entry: SafetyUserEntry = {
      targetUid: target.uid,
      targetDisplayName: target.displayName,
      targetUsername: target.username,
      targetPhotoURL: target.photoURL,
      createdAt: new Date().toISOString(),
    };
    this.blocks[meUid] = [
      entry,
      ...(this.blocks[meUid] || []).filter((b) => b.targetUid !== target.uid),
    ];

    const pairA = `${meUid}_${target.uid}`;
    const pairB = `${target.uid}_${meUid}`;
    this.follows = this.follows.filter((f) => f.id !== pairA && f.id !== pairB);
    this.followRequests = this.followRequests.filter((r) => r.id !== pairA && r.id !== pairB);
    if (!this.isCloudActive(meUid)) {
      this.syncFollowCountsMemory(meUid, target.uid);
    }

    if (this.isCloudActive(meUid) && db) {
      const batch = writeBatch(db);
      batch.set(doc(db, 'users', meUid, 'blocks', target.uid), entry);
      batch.delete(doc(db, 'follows', pairA));
      batch.delete(doc(db, 'follows', pairB));
      batch.delete(doc(db, 'follow_requests', pairA));
      batch.delete(doc(db, 'follow_requests', pairB));
      batch.commit().catch(() => {});
    }
  }

  public unblockUser(meUid: string, targetUid: string): void {
    this.blocks[meUid] = (this.blocks[meUid] || []).filter((b) => b.targetUid !== targetUid);
    if (this.isCloudActive(meUid) && db) {
      deleteDoc(doc(db, 'users', meUid, 'blocks', targetUid)).catch(() => {});
    }
  }

  public muteUser(
    meUid: string,
    target: { uid: string; displayName: string; username: string; photoURL: string | null }
  ): void {
    if (meUid === target.uid) return;
    const entry: SafetyUserEntry = {
      targetUid: target.uid,
      targetDisplayName: target.displayName,
      targetUsername: target.username,
      targetPhotoURL: target.photoURL,
      createdAt: new Date().toISOString(),
    };
    this.mutes[meUid] = [
      entry,
      ...(this.mutes[meUid] || []).filter((m) => m.targetUid !== target.uid),
    ];
    if (this.isCloudActive(meUid) && db) {
      setDoc(doc(db, 'users', meUid, 'mutes', target.uid), entry).catch(() => {});
    }
  }

  public unmuteUser(meUid: string, targetUid: string): void {
    this.mutes[meUid] = (this.mutes[meUid] || []).filter((m) => m.targetUid !== targetUid);
    if (this.isCloudActive(meUid) && db) {
      deleteDoc(doc(db, 'users', meUid, 'mutes', targetUid)).catch(() => {});
    }
  }

  // Reports (Moderation Queue)
  public getReports(): ContentReport[] {
    return this.reports;
  }

  public async fetchReportsCloud(): Promise<ContentReport[]> {
    if (this.isCloudActive() && db) {
      try {
        const snap = await getDocs(query(collection(db, 'reports'), orderBy('createdAt', 'desc')));
        this.reports = snap.docs.map((d) => d.data() as ContentReport);
      } catch {
        // use cached
      }
    }
    return this.reports;
  }

  public submitReport(
    input: Omit<ContentReport, 'reportId' | 'status' | 'reviewedBy' | 'createdAt' | 'resolvedAt'>
  ): ContentReport {
    const full: ContentReport = {
      ...input,
      details: (input.details || '').slice(0, 500),
      reportId: `rep_${Date.now()}`,
      status: 'open',
      reviewedBy: null,
      createdAt: new Date().toISOString(),
      resolvedAt: null,
    };
    this.reports = [full, ...this.reports];
    if (this.isCloudActive(input.reporterId) && db) {
      setDoc(doc(db, 'reports', full.reportId), full).catch(() => {});
    }
    return full;
  }

  public resolveReportLocal(
    reportId: string,
    status: 'reviewed' | 'action_taken' | 'dismissed',
    adminUid: string
  ): void {
    this.reports = this.reports.map((r) =>
      r.reportId === reportId
        ? { ...r, status, reviewedBy: adminUid, resolvedAt: new Date().toISOString() }
        : r
    );
  }

  // Feedback & Bugs Inbox (feedback/{ticketId})
  public getFeedbackTickets(): FeedbackTicket[] {
    return this.feedbackTickets;
  }

  public async fetchFeedbackTicketsCloud(): Promise<FeedbackTicket[]> {
    if (this.isCloudActive() && db) {
      try {
        const snap = await getDocs(
          query(collection(db, 'feedback'), orderBy('createdAt', 'desc'))
        );
        this.feedbackTickets = snap.docs.map((d) => d.data() as FeedbackTicket);
      } catch {
        // use memory mirror
      }
    }
    return this.feedbackTickets;
  }

  public async submitFeedbackTicket(
    input: Omit<FeedbackTicket, 'ticketId' | 'status' | 'createdAt' | 'updatedAt'>
  ): Promise<FeedbackTicket> {
    const now = new Date().toISOString();
    const ticket: FeedbackTicket = {
      ...input,
      message: input.message.trim().slice(0, 1000),
      ticketId: `fb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      status: 'open',
      adminNotes: '',
      reviewedBy: null,
      createdAt: now,
      updatedAt: now,
    };
    this.feedbackTickets = [ticket, ...this.feedbackTickets];

    if (this.isCloudActive(input.userId) && db) {
      await setDoc(doc(db, 'feedback', ticket.ticketId), ticket);
    }
    return ticket;
  }

  public async updateFeedbackTicketStatus(
    ticketId: string,
    status: FeedbackStatus,
    adminNotes: string,
    adminUid: string
  ): Promise<void> {
    const now = new Date().toISOString();
    this.feedbackTickets = this.feedbackTickets.map((t) =>
      t.ticketId === ticketId
        ? { ...t, status, adminNotes: adminNotes.slice(0, 1000), reviewedBy: adminUid, updatedAt: now }
        : t
    );
    if (this.isCloudActive(adminUid) && db) {
      await setDoc(
        doc(db, 'feedback', ticketId),
        {
          status,
          adminNotes: adminNotes.slice(0, 1000),
          reviewedBy: adminUid,
          updatedAt: now,
        },
        { merge: true }
      );
    }
    this.addLog({
      logId: `log_${Date.now()}`,
      adminId: adminUid,
      targetUserId: ticketId,
      actionType: 'FEEDBACK_TRIAGE',
      details: { reason: `Feedback ticket set to ${status}` },
      timestamp: now,
    });
  }

  // Retailers & Audit Logs
  public getRetailers(): Retailer[] {
    return [...this.retailers].sort((a, b) => a.priorityOrder - b.priorityOrder);
  }

  public saveRetailer(retailer: Retailer): void {
    const idx = this.retailers.findIndex((r) => r.retailerId === retailer.retailerId);
    if (idx >= 0) this.retailers[idx] = retailer;
    else this.retailers.push(retailer);
    if (this.isCloudActive() && db) {
      setDoc(doc(db, 'retailers', retailer.retailerId), retailer, { merge: true }).catch(() => {});
    }
  }

  public deleteRetailer(retailerId: string): void {
    this.retailers = this.retailers.filter((r) => r.retailerId !== retailerId);
    if (this.isCloudActive() && db) {
      deleteDoc(doc(db, 'retailers', retailerId)).catch(() => {});
    }
  }

  public getLogs(): AdminAuditLog[] {
    return this.logs;
  }

  public async fetchLogsCloud(): Promise<AdminAuditLog[]> {
    if (this.isCloudActive() && db) {
      try {
        const snap = await getDocs(
          query(collection(db, 'admin_audit_logs'), orderBy('timestamp', 'desc'))
        );
        this.logs = snap.docs.map((d) => d.data() as AdminAuditLog);
      } catch {
        // use memory mirror
      }
    }
    return this.logs;
  }

  public addLog(log: AdminAuditLog): void {
    this.logs = [log, ...this.logs];
  }

  /**
   * Executive Cold-Start Explore Feed Seeder:
   * Publishes curated @mefe / Founder editorial lookbook posts (`isEditorialFeatured: true`)
   * so brand-new sign-ups landing on Explore immediately experience a vibrant curated feed.
   */
  public async seedOfficialEditorialPosts(actor: User): Promise<number> {
    const seeds: Array<{ id: string; mediaUrl: string; caption: string }> = [
      {
        id: 'mefe_editorial_seed_1',
        mediaUrl: '/assets/studio2d/starter/blazer_terracotta.jpg',
        caption:
          'Pick the feeling first, then dress for it. Structured terracotta linen for grounded, calm authority. #MEFE #EditorialCapsule',
      },
      {
        id: 'mefe_editorial_seed_2',
        mediaUrl: '/assets/studio2d/starter/trousers_cream.jpg',
        caption:
          'Pleated warm cream wool trousers — effortless movement and luminous daytime poise. #MEFE #MinimalistTailoring',
      },
      {
        id: 'mefe_editorial_seed_3',
        mediaUrl: '/assets/studio2d/starter/loafers_espresso.jpg',
        caption:
          'Dark cocoa penny loafers anchoring transitional autumn silhouettes from studio to evening. #MEFE #WardrobeFoundations',
      },
    ];

    let created = 0;
    const now = Date.now();
    for (let i = 0; i < seeds.length; i++) {
      const s = seeds[i];
      if (this.posts.some((p) => p.postId === s.id)) continue;
      const post: Post = {
        postId: s.id,
        authorId: actor.uid,
        authorDisplayName: actor.displayName || 'MEFE Editorial',
        authorUsername: actor.username || 'mefe',
        authorPhotoURL: actor.photoURL || '/mefe-logo.jpg',
        authorOwnerTag: actor.ownerTag,
        authorRoleBadge: actor.customRoleBadge || 'Head Admin',
        isEditorialFeatured: true,
        visibility: 'everyone',
        mediaUrl: s.mediaUrl,
        mediaStoragePath: null,
        caption: s.caption,
        outfitId: null,
        taggedItems: [],
        taggedItemCount: 0,
        likeCount: 0,
        commentCount: 0,
        bookmarkCount: 0,
        likedByMe: false,
        bookmarkedByMe: false,
        comments: [],
        likes: [],
        editedAt: null,
        createdAt: new Date(now - i * 60000).toISOString(),
      };
      this.addPost(post);
      created++;
    }
    return created;
  }

  // People Search
  public async searchPeople(searchTerm: string, viewerUid: string): Promise<User[]> {
    const q = searchTerm.trim().toLowerCase().replace(/^@/, '');
    const blocked = new Set(this.getBlockedUsers(viewerUid).map((b) => b.targetUid));

    let pool = [...this.users];
    if (this.isCloudActive() && db) {
      try {
        const snap = await getDocs(collection(db, 'users'));
        const byUid = new Map<string, User>();
        pool.forEach((u) => byUid.set(u.uid, u));
        snap.docs.forEach((d) => {
          const u = d.data() as User;
          byUid.set(u.uid, enforceRootFounderInvariants({ ...(byUid.get(u.uid) || {}), ...u } as User));
        });
        pool = Array.from(byUid.values());
        pool.forEach((u) => this.persistUserMemory(u));
      } catch {
        // Use memory pool
      }
    }

    return pool.filter((u) => {
      if (blocked.has(u.uid)) return false;
      if (u.uid !== viewerUid && u.settings?.privacy?.discoverableByUsername === false) {
        return false;
      }
      if (!q) return true;
      return (
        (u.usernameLower || '').includes(q) ||
        (u.displayNameLower || u.displayName.toLowerCase()).includes(q) ||
        (u.styleVibes || []).some((v) => v.toLowerCase().includes(q))
      );
    });
  }

  // Data Export & Permanent Account Deletion
  public exportUserDataJson(userId: string): string {
    const payload = {
      exportedAt: new Date().toISOString(),
      platform: 'MEFE',
      schemaVersion: '2.3',
      profile: this.getUserByUid(userId),
      closetItems: this.getClosetItems(userId),
      outfits: this.getOutfits(userId),
      journalEntries: this.getJournals(userId),
      posts: this.getAllPosts().filter((p) => p.authorId === userId),
      bookmarks: this.getBookmarks(userId),
      followers: this.getFollowers(userId),
      following: this.getFollowing(userId),
    };
    return JSON.stringify(payload, null, 2);
  }

  public async deleteUserAccountPermanent(
    userId: string
  ): Promise<{ success: boolean; message: string }> {
    try {
      if (this.isCloudActive(userId)) {
        await callCloudFunction<{ confirm: boolean }, { deleted: boolean }>('deleteUserAccount', {
          confirm: true,
        });
      }

      const user = this.getUserByUid(userId);
      if (user?.usernameLower) {
        delete this.usernames[user.usernameLower];
      }
      if (user?.email) {
        delete this.credentials[user.email.toLowerCase()];
      }

      this.closet = this.closet.filter((i) => i.userId !== userId);
      this.outfits = this.outfits.filter((o) => o.userId !== userId);
      this.journals = this.journals.filter((j) => j.userId !== userId);
      this.posts = this.posts.filter((p) => p.authorId !== userId);
      this.follows = this.follows.filter((f) => f.followerId !== userId && f.followingId !== userId);
      this.users = this.users.filter((u) => u.uid !== userId);
      this.setSessionUid(null);

      return {
        success: true,
        message: 'Your MEFE account and all associated records have been permanently deleted.',
      };
    } catch (err: unknown) {
      return {
        success: false,
        message: err instanceof Error ? err.message : 'Account deletion failed.',
      };
    }
  }
}

export const storage = new CloudStorageEngine();
storage.init();
