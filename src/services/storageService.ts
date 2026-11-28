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
  Unsubscribe,
} from 'firebase/firestore';
import { db, auth, isFirebaseConfigured, callCloudFunction } from '../lib/firebase';
import { deleteStorageFileByPath } from '../utils/imageUtils';
import {
  User,
  ClosetItem,
  Outfit,
  JournalEntry,
  Post,
  PostComment,
  Retailer,
  AdminAuditLog,
  ContentReport,
  FollowRecord,
  FollowRequestRecord,
  NotificationItem,
  BookmarkItem,
  SafetyUserEntry,
  DEFAULT_USER_SETTINGS,
  DEFAULT_AVATAR_CONFIG,
} from '../types';

const KEYS = {
  USERS: 'mefe_v21_users',
  SESSION_UID: 'mefe_v21_session_uid',
  CREDENTIALS: 'mefe_v21_credentials',
  USERNAMES: 'mefe_v21_usernames',
  CLOSET: 'mefe_v21_closet',
  OUTFITS: 'mefe_v21_outfits',
  JOURNALS: 'mefe_v21_journals',
  POSTS: 'mefe_v21_posts',
  FOLLOWS: 'mefe_v21_follows',
  FOLLOW_REQUESTS: 'mefe_v21_follow_requests',
  NOTIFICATIONS: 'mefe_v21_notifications',
  BOOKMARKS: 'mefe_v21_bookmarks',
  BLOCKS: 'mefe_v21_blocks',
  MUTES: 'mefe_v21_mutes',
  REPORTS: 'mefe_v21_reports',
  RETAILERS: 'mefe_v21_retailers',
  LOGS: 'mefe_v21_audit_logs',
};

export const USERNAME_REGEX = /^[a-z0-9_.]{3,24}$/;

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

async function hashSecret(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic hash if SubtleCrypto unavailable
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `h_${(h >>> 0).toString(16)}`;
}

export function validatePasswordStrength(password: string) {
  return {
    minLength: password.length >= 8,
    hasUpper: /[A-Z]/.test(password),
    hasLower: /[a-z]/.test(password),
    hasNumber: /\d/.test(password),
    hasSpecial: /[^A-Za-z0-9]/.test(password),
    get isValid() {
      return this.minLength && this.hasUpper && this.hasLower && this.hasNumber && this.hasSpecial;
    },
  };
}

function getLocalDateKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export interface RealtimeSubscriptions {
  onUserUpdated: (user: User) => void;
  onClosetItems: (items: ClosetItem[]) => void;
  onOutfits: (outfits: Outfit[]) => void;
  onJournals: (entries: JournalEntry[]) => void;
  onPosts: (posts: Post[]) => void;
  onNotifications: (items: NotificationItem[]) => void;
  onBookmarks: (items: BookmarkItem[]) => void;
  onFollowRequests: (reqs: FollowRequestRecord[]) => void;
  onRetailers: (retailers: Retailer[]) => void;
}

class CloudStorageEngine {
  private get<T>(key: string, fallback: T): T {
    try {
      if (typeof localStorage === 'undefined') return fallback;
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }

  private set<T>(key: string, value: T): void {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota warnings
    }
  }

  private isCloudActive(uid?: string): boolean {
    return Boolean(
      isFirebaseConfigured() &&
        db &&
        auth?.currentUser &&
        (!uid || auth.currentUser.uid === uid)
    );
  }

  public init(): void {
    if (typeof localStorage === 'undefined') return;
    if (!localStorage.getItem(KEYS.RETAILERS)) {
      this.set(KEYS.RETAILERS, DEFAULT_RETAILERS);
    }
  }

  // Build canonical User object adhering strictly to users/{uid} schema
  private buildNewUser(params: {
    uid: string;
    email: string;
    displayName?: string;
    photoURL?: string | null;
    emailVerified?: boolean;
    provider: 'password' | 'google.com' | 'apple.com';
  }): User {
    const cleanEmail = params.email.trim().toLowerCase();
    const isRootAdmin = cleanEmail === 'oharajoshua333@gmail.com';
    const name = (params.displayName?.trim() || cleanEmail.split('@')[0] || 'Member').slice(0, 40);
    const now = new Date().toISOString();

    return {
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
      role: isRootAdmin ? 'admin' : 'user',
      isPremium: isRootAdmin,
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
    };
  }

  // Session Management (Strict Auth Gate — returns null if unauthenticated)
  public getSessionUser(): User | null {
    const uid = this.get<string | null>(KEYS.SESSION_UID, null);
    if (!uid) return null;
    const users = this.get<User[]>(KEYS.USERS, []);
    return users.find((u) => u.uid === uid) || null;
  }

  public setSessionUid(uid: string | null): void {
    if (!uid) {
      localStorage.removeItem(KEYS.SESSION_UID);
    } else {
      this.set(KEYS.SESSION_UID, uid);
    }
  }

  public async registerWithPasswordLocal(
    email: string,
    password: string,
    displayName: string
  ): Promise<User> {
    const cleanEmail = email.trim().toLowerCase();
    const creds = this.get<Record<string, { uid: string; hash: string }>>(KEYS.CREDENTIALS, {});
    if (creds[cleanEmail]) {
      throw new Error('An account with this email already exists. Please sign in instead.');
    }
    const uid = `u_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const hash = await hashSecret(`${cleanEmail}:${password}`);
    creds[cleanEmail] = { uid, hash };
    this.set(KEYS.CREDENTIALS, creds);

    const user = this.buildNewUser({
      uid,
      email: cleanEmail,
      displayName,
      emailVerified: false,
      provider: 'password',
    });
    const users = this.get<User[]>(KEYS.USERS, []);
    this.set(KEYS.USERS, [...users, user]);
    this.setSessionUid(uid);
    return user;
  }

  public async signInWithPasswordLocal(email: string, password: string): Promise<User> {
    const cleanEmail = email.trim().toLowerCase();
    const creds = this.get<Record<string, { uid: string; hash: string }>>(KEYS.CREDENTIALS, {});
    const record = creds[cleanEmail];
    if (!record) {
      throw new Error('Incorrect email or password');
    }
    const hash = await hashSecret(`${cleanEmail}:${password}`);
    if (hash !== record.hash) {
      throw new Error('Incorrect email or password');
    }
    const users = this.get<User[]>(KEYS.USERS, []);
    const user = users.find((u) => u.uid === record.uid);
    if (!user) {
      throw new Error('Incorrect email or password');
    }
    if (user.status.state === 'banned') {
      throw new Error('This account has been suspended.');
    }
    this.setSessionUid(user.uid);
    return user;
  }

  public async verifyPasswordLocal(email: string, password: string): Promise<boolean> {
    const cleanEmail = email.trim().toLowerCase();
    const creds = this.get<Record<string, { uid: string; hash: string }>>(KEYS.CREDENTIALS, {});
    const record = creds[cleanEmail];
    if (!record) return true; // OAuth accounts don't have local password
    const hash = await hashSecret(`${cleanEmail}:${password}`);
    return hash === record.hash;
  }

  public async updatePasswordLocal(
    email: string,
    currentPassword: string,
    newPassword: string
  ): Promise<void> {
    const cleanEmail = email.trim().toLowerCase();
    const creds = this.get<Record<string, { uid: string; hash: string }>>(KEYS.CREDENTIALS, {});
    const record = creds[cleanEmail];
    if (!record) {
      throw new Error('Password change is available for email/password accounts.');
    }
    const currHash = await hashSecret(`${cleanEmail}:${currentPassword}`);
    if (currHash !== record.hash) {
      throw new Error('Current password is incorrect.');
    }
    creds[cleanEmail] = { uid: record.uid, hash: await hashSecret(`${cleanEmail}:${newPassword}`) };
    this.set(KEYS.CREDENTIALS, creds);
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

    // Fetch from Firestore first when cloud is active
    if (this.isCloudActive(profile.uid) && db) {
      try {
        const snap = await getDoc(doc(db, 'users', profile.uid));
        const privSnap = await getDoc(doc(db, 'users', profile.uid, 'private', 'account'));
        if (snap.exists()) {
          const pubData = snap.data() as Partial<User>;
          const privData = privSnap.exists() ? (privSnap.data() as { email?: string }) : {};
          user = {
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
          };
        }
      } catch {
        // Fallback to local cache
      }
    }

    const users = this.get<User[]>(KEYS.USERS, []);
    if (!user) {
      user =
        users.find((u) => u.uid === profile.uid) ||
        users.find((u) => u.email.toLowerCase() === profile.email.toLowerCase()) ||
        this.buildNewUser(profile);
    }

    if (profile.emailVerified) {
      user.emailVerified = true;
    }

    const exists = users.some((u) => u.uid === user!.uid);
    this.set(
      KEYS.USERS,
      exists ? users.map((u) => (u.uid === user!.uid ? user! : u)) : [...users, user]
    );
    this.setSessionUid(user.uid);

    // Ensure user doc + private account doc exist in Firestore
    if (this.isCloudActive(user.uid) && db) {
      const { email, ...publicDoc } = user;
      setDoc(doc(db, 'users', user.uid), publicDoc, { merge: true }).catch(() => {});
      setDoc(
        doc(db, 'users', user.uid, 'private', 'account'),
        { email, updatedAt: new Date().toISOString() },
        { merge: true }
      ).catch(() => {});
    }

    return user;
  }

  public signOutLocal(): void {
    this.setSessionUid(null);
  }

  // Silent Always-On Real-Time Firestore Subscriptions
  public subscribeRealtime(uid: string, cb: RealtimeSubscriptions): Unsubscribe {
    if (!this.isCloudActive(uid) || !db) {
      return () => {};
    }

    const unsubs: Unsubscribe[] = [];

    try {
      // User profile
      unsubs.push(
        onSnapshot(doc(db, 'users', uid), (snap) => {
          if (snap.exists()) {
            const current = this.getUserByUid(uid);
            const merged = { ...(current || {}), ...(snap.data() as Partial<User>) } as User;
            this.persistUserLocal(merged);
            cb.onUserUpdated(merged);
          }
        })
      );

      // Closet items
      unsubs.push(
        onSnapshot(
          query(collection(db, 'closet_items'), where('userId', '==', uid), orderBy('createdAt', 'desc')),
          (snap) => {
            const list = snap.docs.map((d) => d.data() as ClosetItem);
            this.replaceUserScopedLocal(KEYS.CLOSET, uid, 'userId', list);
            cb.onClosetItems(list);
          },
          () => {}
        )
      );

      // Outfits
      unsubs.push(
        onSnapshot(
          query(collection(db, 'outfits'), where('userId', '==', uid), orderBy('createdAt', 'desc')),
          (snap) => {
            const list = snap.docs.map((d) => d.data() as Outfit);
            this.replaceUserScopedLocal(KEYS.OUTFITS, uid, 'userId', list);
            cb.onOutfits(list);
          },
          () => {}
        )
      );

      // Journal entries
      unsubs.push(
        onSnapshot(
          query(collection(db, 'journal_entries'), where('userId', '==', uid), orderBy('date', 'desc')),
          (snap) => {
            const list = snap.docs.map((d) => d.data() as JournalEntry);
            this.replaceUserScopedLocal(KEYS.JOURNALS, uid, 'userId', list);
            cb.onJournals(list);
          },
          () => {}
        )
      );

      // Public social feed posts
      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'posts'),
            where('visibility', '==', 'everyone'),
            orderBy('createdAt', 'desc')
          ),
          (snap) => {
            const list = snap.docs.map((d) => d.data() as Post);
            if (list.length > 0) {
              this.set(KEYS.POSTS, list);
              cb.onPosts(this.getVisibleFeedPosts(uid));
            }
          },
          () => {}
        )
      );

      // Notifications subcollection
      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'users', uid, 'notifications'),
            orderBy('createdAt', 'desc')
          ),
          (snap) => {
            const list = snap.docs.map((d) => d.data() as NotificationItem);
            this.replaceUserScopedLocal(KEYS.NOTIFICATIONS, uid, 'recipientId', list);
            cb.onNotifications(list);
          },
          () => {}
        )
      );

      // Bookmarks subcollection
      unsubs.push(
        onSnapshot(
          collection(db, 'users', uid, 'bookmarks'),
          (snap) => {
            const list = snap.docs.map((d) => d.data() as BookmarkItem);
            const map = this.get<Record<string, BookmarkItem[]>>(KEYS.BOOKMARKS, {});
            map[uid] = list;
            this.set(KEYS.BOOKMARKS, map);
            cb.onBookmarks(list);
          },
          () => {}
        )
      );

      // Pending Follow Requests
      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'follow_requests'),
            where('targetId', '==', uid),
            where('status', '==', 'pending'),
            orderBy('createdAt', 'desc')
          ),
          (snap) => {
            const list = snap.docs.map((d) => d.data() as FollowRequestRecord);
            cb.onFollowRequests(list);
          },
          () => {}
        )
      );

      // Retailers
      unsubs.push(
        onSnapshot(
          collection(db, 'retailers'),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as Retailer)
              .sort((a, b) => a.priorityOrder - b.priorityOrder);
            if (list.length > 0) {
              this.set(KEYS.RETAILERS, list);
              cb.onRetailers(list);
            }
          },
          () => {}
        )
      );
    } catch {
      // Silent fallback
    }

    return () => unsubs.forEach((u) => u());
  }

  private replaceUserScopedLocal<T extends object>(
    key: string,
    uid: string,
    ownerField: keyof T,
    nextUserDocs: T[]
  ) {
    const all = this.get<T[]>(key, []);
    const others = all.filter((d) => String(d[ownerField]) !== uid);
    this.set(key, [...nextUserDocs, ...others]);
  }

  private persistUserLocal(user: User): void {
    const users = this.get<User[]>(KEYS.USERS, []);
    const exists = users.some((u) => u.uid === user.uid);
    this.set(KEYS.USERS, exists ? users.map((u) => (u.uid === user.uid ? user : u)) : [...users, user]);
  }

  // Users & Atomic Unique @username Registry
  public getAllUsers(): User[] {
    return this.get<User[]>(KEYS.USERS, []);
  }

  public getUserByUid(uid: string): User | null {
    return this.getAllUsers().find((u) => u.uid === uid) || null;
  }

  public getUserByUsername(username: string): User | null {
    const clean = username.trim().toLowerCase().replace(/^@/, '');
    return this.getAllUsers().find((u) => u.usernameLower === clean) || null;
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
        // Fallback to local registry
      }
    }

    const registry = this.get<Record<string, string>>(KEYS.USERNAMES, {});
    const owner = registry[lower];
    return !owner || owner === currentUid;
  }

  public async claimOrChangeUsername(user: User, rawHandle: string): Promise<User> {
    const clean = rawHandle.trim().replace(/^@/, '');
    const lower = clean.toLowerCase();
    if (!USERNAME_REGEX.test(lower)) {
      throw new Error('Username must be 3–24 characters using letters, numbers, underscores, or periods.');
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
      const registry = this.get<Record<string, string>>(KEYS.USERNAMES, {});
      if (registry[lower] && registry[lower] !== user.uid) {
        throw new Error(`@${lower} is already taken.`);
      }
      if (oldLower && oldLower !== lower) {
        delete registry[oldLower];
      }
      registry[lower] = user.uid;
      this.set(KEYS.USERNAMES, registry);
    }

    const updated: User = {
      ...user,
      username: clean,
      usernameLower: lower,
      updatedAt: new Date().toISOString(),
    };
    this.persistUserLocal(updated);
    return updated;
  }

  public updateUserProfile(user: User): User {
    const updated: User = {
      ...user,
      displayName: user.displayName.trim().slice(0, 40),
      displayNameLower: user.displayName.trim().toLowerCase(),
      bio: (user.bio || '').slice(0, 200),
      pronouns: user.pronouns ? user.pronouns.trim().slice(0, 25) : null,
      location: user.location ? user.location.trim().slice(0, 50) : null,
      styleVibes: (user.styleVibes || []).slice(0, 6),
      updatedAt: new Date().toISOString(),
    };
    this.persistUserLocal(updated);

    if (this.isCloudActive(updated.uid) && db) {
      const {
        email,
        role: _r,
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

  // Admin-only user mutation (local cache mirror; cloud enforces via adminSetUserClaims)
  public updateUserAsAdmin(target: User): void {
    this.persistUserLocal({ ...target, updatedAt: new Date().toISOString() });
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

  // Closet Items
  public getClosetItems(userId: string): ClosetItem[] {
    return this.get<ClosetItem[]>(KEYS.CLOSET, []).filter((i) => i.userId === userId);
  }

  public addClosetItem(item: ClosetItem): void {
    const all = this.get<ClosetItem[]>(KEYS.CLOSET, []);
    this.set(KEYS.CLOSET, [item, ...all]);
    if (this.isCloudActive(item.userId) && db) {
      setDoc(doc(db, 'closet_items', item.itemId), item).catch(() => {});
    }
  }

  public updateClosetItem(item: ClosetItem): void {
    const all = this.get<ClosetItem[]>(KEYS.CLOSET, []).map((i) =>
      i.itemId === item.itemId ? item : i
    );
    this.set(KEYS.CLOSET, all);
    if (this.isCloudActive(item.userId) && db) {
      setDoc(doc(db, 'closet_items', item.itemId), item, { merge: true }).catch(() => {});
    }
  }

  public deleteClosetItem(itemId: string): void {
    const all = this.get<ClosetItem[]>(KEYS.CLOSET, []);
    const target = all.find((i) => i.itemId === itemId);
    this.set(
      KEYS.CLOSET,
      all.filter((i) => i.itemId !== itemId)
    );
    if (target?.storagePath) deleteStorageFileByPath(target.storagePath);
    if (target?.transparentStoragePath) deleteStorageFileByPath(target.transparentStoragePath);
    if (this.isCloudActive(target?.userId) && db) {
      deleteDoc(doc(db, 'closet_items', itemId)).catch(() => {});
    }
  }

  // Outfits
  public getOutfits(userId: string): Outfit[] {
    return this.get<Outfit[]>(KEYS.OUTFITS, []).filter((o) => o.userId === userId);
  }

  public getPublicLookbookOutfits(userId: string): Outfit[] {
    return this.getOutfits(userId).filter((o) => o.isPublicLookbook);
  }

  public addOutfit(outfit: Outfit): void {
    const all = this.get<Outfit[]>(KEYS.OUTFITS, []);
    this.set(KEYS.OUTFITS, [outfit, ...all]);
    if (this.isCloudActive(outfit.userId) && db) {
      setDoc(doc(db, 'outfits', outfit.outfitId), outfit).catch(() => {});
    }
    this.recalculateStreak(outfit.userId);
  }

  public updateOutfit(outfit: Outfit): void {
    const all = this.get<Outfit[]>(KEYS.OUTFITS, []).map((o) =>
      o.outfitId === outfit.outfitId ? outfit : o
    );
    this.set(KEYS.OUTFITS, all);
    if (this.isCloudActive(outfit.userId) && db) {
      setDoc(doc(db, 'outfits', outfit.outfitId), outfit, { merge: true }).catch(() => {});
    }
    this.recalculateStreak(outfit.userId);
  }

  public deleteOutfit(outfitId: string): void {
    const all = this.get<Outfit[]>(KEYS.OUTFITS, []);
    const target = all.find((o) => o.outfitId === outfitId);
    this.set(
      KEYS.OUTFITS,
      all.filter((o) => o.outfitId !== outfitId)
    );
    if (target?.previewStoragePath) deleteStorageFileByPath(target.previewStoragePath);
    if (this.isCloudActive(target?.userId) && db) {
      deleteDoc(doc(db, 'outfits', outfitId)).catch(() => {});
    }
  }

  // Mood Journal Entries (Zero AI fields)
  public getJournals(userId: string): JournalEntry[] {
    return this.get<JournalEntry[]>(KEYS.JOURNALS, [])
      .filter((j) => j.userId === userId)
      .sort((a, b) => (a.date > b.date ? -1 : 1));
  }

  public saveJournalEntry(entry: JournalEntry): void {
    const all = this.get<JournalEntry[]>(KEYS.JOURNALS, []);
    const idx = all.findIndex(
      (j) => j.journalId === entry.journalId || (j.userId === entry.userId && j.date === entry.date)
    );
    const isNew = idx < 0;
    const cleanEntry: JournalEntry = {
      ...entry,
      updatedAt: new Date().toISOString(),
    };

    if (idx >= 0) {
      all[idx] = cleanEntry;
      this.set(KEYS.JOURNALS, all);
    } else {
      this.set(KEYS.JOURNALS, [cleanEntry, ...all]);
    }

    if (this.isCloudActive(entry.userId) && db) {
      setDoc(doc(db, 'journal_entries', cleanEntry.journalId), cleanEntry, { merge: true }).catch(
        () => {}
      );
    }

    // Increment real wear counts on newly logged worn items
    if (isNew && entry.wornItemIds.length > 0) {
      const closet = this.get<ClosetItem[]>(KEYS.CLOSET, []);
      const updatedCloset = closet.map((item) => {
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
      this.set(KEYS.CLOSET, updatedCloset);
    }

    this.recalculateStreak(entry.userId);
  }

  public deleteJournalEntry(journalId: string): void {
    const all = this.get<JournalEntry[]>(KEYS.JOURNALS, []);
    const target = all.find((j) => j.journalId === journalId);
    this.set(
      KEYS.JOURNALS,
      all.filter((j) => j.journalId !== journalId)
    );
    if (this.isCloudActive(target?.userId) && db) {
      deleteDoc(doc(db, 'journal_entries', journalId)).catch(() => {});
    }
    if (target) this.recalculateStreak(target.userId);
  }

  // Posts, Likes, Comments, Bookmarks
  public getAllPosts(): Post[] {
    return this.get<Post[]>(KEYS.POSTS, []).sort(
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
    const all = this.getAllPosts();
    this.set(KEYS.POSTS, [post, ...all]);

    const author = this.getUserByUid(post.authorId);
    if (author) {
      this.updateUserProfile({ ...author, postsCount: author.postsCount + 1 });
    }

    if (this.isCloudActive(post.authorId) && db) {
      setDoc(doc(db, 'posts', post.postId), post).catch(() => {});
    }
  }

  public editPostCaption(postId: string, caption: string): void {
    const now = new Date().toISOString();
    const all = this.getAllPosts().map((p) =>
      p.postId === postId ? { ...p, caption: caption.trim().slice(0, 500), editedAt: now } : p
    );
    this.set(KEYS.POSTS, all);
    const updated = all.find((p) => p.postId === postId);
    if (updated && this.isCloudActive(updated.authorId) && db) {
      setDoc(
        doc(db, 'posts', postId),
        { caption: updated.caption, editedAt: now },
        { merge: true }
      ).catch(() => {});
    }
  }

  public deletePost(postId: string): void {
    const all = this.getAllPosts();
    const target = all.find((p) => p.postId === postId);
    this.set(
      KEYS.POSTS,
      all.filter((p) => p.postId !== postId)
    );
    if (target?.mediaStoragePath) deleteStorageFileByPath(target.mediaStoragePath);
    if (target) {
      const author = this.getUserByUid(target.authorId);
      if (author) {
        this.updateUserProfile({ ...author, postsCount: Math.max(0, author.postsCount - 1) });
      }
      if (this.isCloudActive(target.authorId) && db) {
        deleteDoc(doc(db, 'posts', postId)).catch(() => {});
      }
    }
  }

  public toggleLike(postId: string, actor: User): void {
    const all = this.getAllPosts();
    const post = all.find((p) => p.postId === postId);
    if (!post) return;
    if (!post.likes) post.likes = [];
    const idx = post.likes.findIndex((l) => l.userId === actor.uid);
    const likedNow = idx < 0;

    if (likedNow) {
      post.likes.push({ userId: actor.uid, createdAt: new Date().toISOString() });
    } else {
      post.likes.splice(idx, 1);
    }
    post.likeCount = post.likes.length;
    this.set(KEYS.POSTS, all);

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
    const all = this.getAllPosts();
    const post = all.find((p) => p.postId === postId);
    if (!post) return;
    if (!post.comments) post.comments = [];

    const comment: PostComment = {
      commentId: `c_${Date.now()}`,
      authorId: actor.uid,
      authorDisplayName: actor.displayName,
      authorUsername: actor.username || actor.displayNameLower,
      authorPhotoURL: actor.photoURL,
      text: text.trim().slice(0, 280),
      createdAt: new Date().toISOString(),
    };
    post.comments.push(comment);
    post.commentCount = post.comments.length;
    this.set(KEYS.POSTS, all);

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
    const all = this.getAllPosts();
    const post = all.find((p) => p.postId === postId);
    if (!post || !post.comments) return;
    post.comments = post.comments.filter((c) => c.commentId !== commentId);
    post.commentCount = post.comments.length;
    this.set(KEYS.POSTS, all);

    if (this.isCloudActive() && db) {
      deleteDoc(doc(db, 'posts', postId, 'comments', commentId)).catch(() => {});
    }
  }

  // Bookmarks (users/{uid}/bookmarks/{postId})
  public getBookmarks(uid: string): BookmarkItem[] {
    const map = this.get<Record<string, BookmarkItem[]>>(KEYS.BOOKMARKS, {});
    return map[uid] || [];
  }

  public toggleBookmark(uid: string, post: Post): boolean {
    const map = this.get<Record<string, BookmarkItem[]>>(KEYS.BOOKMARKS, {});
    const list = map[uid] || [];
    const exists = list.some((b) => b.postId === post.postId);

    if (exists) {
      map[uid] = list.filter((b) => b.postId !== post.postId);
    } else {
      const entry: BookmarkItem = {
        postId: post.postId,
        postMediaUrl: post.mediaUrl || '',
        authorId: post.authorId,
        authorUsername: post.authorUsername,
        captionPreview: post.caption.slice(0, 90),
        savedAt: new Date().toISOString(),
      };
      map[uid] = [entry, ...list];
    }
    this.set(KEYS.BOOKMARKS, map);

    // Update bookmark count on post
    const posts = this.getAllPosts().map((p) =>
      p.postId === post.postId
        ? { ...p, bookmarkCount: Math.max(0, (p.bookmarkCount || 0) + (exists ? -1 : 1)) }
        : p
    );
    this.set(KEYS.POSTS, posts);

    if (this.isCloudActive(uid) && db) {
      const ref = doc(db, 'users', uid, 'bookmarks', post.postId);
      if (exists) {
        deleteDoc(ref).catch(() => {});
      } else {
        setDoc(ref, map[uid][0]).catch(() => {});
      }
    }
    return !exists;
  }

  // Follows & Follow Requests (Composite Doc IDs)
  public getAllFollows(): FollowRecord[] {
    return this.get<FollowRecord[]>(KEYS.FOLLOWS, []);
  }

  public getFollowers(uid: string): FollowRecord[] {
    return this.getAllFollows().filter((f) => f.followingId === uid);
  }

  public getFollowing(uid: string): FollowRecord[] {
    return this.getAllFollows().filter((f) => f.followerId === uid);
  }

  public getPendingFollowRequestsForTarget(targetUid: string): FollowRequestRecord[] {
    return this.get<FollowRequestRecord[]>(KEYS.FOLLOW_REQUESTS, []).filter(
      (r) => r.targetId === targetUid && r.status === 'pending'
    );
  }

  public getFollowRelation(
    meUid: string,
    targetUid: string
  ): 'self' | 'following' | 'requested' | 'none' {
    if (meUid === targetUid) return 'self';
    const followId = `${meUid}_${targetUid}`;
    if (this.getAllFollows().some((f) => f.id === followId)) return 'following';
    if (
      this.get<FollowRequestRecord[]>(KEYS.FOLLOW_REQUESTS, []).some(
        (r) => r.id === followId && r.status === 'pending'
      )
    ) {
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
      const existing = this.get<FollowRequestRecord[]>(KEYS.FOLLOW_REQUESTS, []).filter(
        (r) => r.id !== compositeId
      );
      this.set(KEYS.FOLLOW_REQUESTS, [req, ...existing]);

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

    const existing = this.getAllFollows().filter((f) => f.id !== compositeId);
    this.set(KEYS.FOLLOWS, [follow, ...existing]);
    this.syncFollowCounts(actor.uid, target.uid);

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
    this.set(
      KEYS.FOLLOWS,
      this.getAllFollows().filter((f) => f.id !== compositeId)
    );
    this.set(
      KEYS.FOLLOW_REQUESTS,
      this.get<FollowRequestRecord[]>(KEYS.FOLLOW_REQUESTS, []).filter((r) => r.id !== compositeId)
    );
    this.syncFollowCounts(meUid, targetUid);

    if (this.isCloudActive(meUid) && db) {
      deleteDoc(doc(db, 'follows', compositeId)).catch(() => {});
      deleteDoc(doc(db, 'follow_requests', compositeId)).catch(() => {});
    }
  }

  public removeFollower(meUid: string, followerUid: string): void {
    const compositeId = `${followerUid}_${meUid}`;
    this.set(
      KEYS.FOLLOWS,
      this.getAllFollows().filter((f) => f.id !== compositeId)
    );
    this.syncFollowCounts(followerUid, meUid);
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

    this.set(
      KEYS.FOLLOW_REQUESTS,
      this.get<FollowRequestRecord[]>(KEYS.FOLLOW_REQUESTS, []).filter((r) => r.id !== req.id)
    );
    this.set(KEYS.FOLLOWS, [follow, ...this.getAllFollows().filter((f) => f.id !== compositeId)]);
    this.syncFollowCounts(req.requesterId, me.uid);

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
    this.set(
      KEYS.FOLLOW_REQUESTS,
      this.get<FollowRequestRecord[]>(KEYS.FOLLOW_REQUESTS, []).filter((r) => r.id !== reqId)
    );
    if (this.isCloudActive() && db) {
      deleteDoc(doc(db, 'follow_requests', reqId)).catch(() => {});
    }
  }

  private syncFollowCounts(uidA: string, uidB: string): void {
    for (const uid of [uidA, uidB]) {
      const u = this.getUserByUid(uid);
      if (u) {
        const followersCount = this.getFollowers(uid).length;
        const followingCount = this.getFollowing(uid).length;
        this.persistUserLocal({ ...u, followersCount, followingCount });
      }
    }
  }

  // Notifications (users/{uid}/notifications/{id})
  public getNotifications(uid: string): NotificationItem[] {
    return this.get<NotificationItem[]>(KEYS.NOTIFICATIONS, [])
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
    const all = this.get<NotificationItem[]>(KEYS.NOTIFICATIONS, []);
    this.set(KEYS.NOTIFICATIONS, [notif, ...all]);

    if (this.isCloudActive(params.actor.uid) && db) {
      setDoc(
        doc(db, 'users', params.recipientId, 'notifications', notif.notificationId),
        notif
      ).catch(() => {});
    }
  }

  public markNotificationRead(uid: string, notificationId: string): void {
    const all = this.get<NotificationItem[]>(KEYS.NOTIFICATIONS, []).map((n) =>
      n.notificationId === notificationId ? { ...n, isRead: true } : n
    );
    this.set(KEYS.NOTIFICATIONS, all);
    if (this.isCloudActive(uid) && db) {
      setDoc(
        doc(db, 'users', uid, 'notifications', notificationId),
        { isRead: true },
        { merge: true }
      ).catch(() => {});
    }
  }

  public markAllNotificationsRead(uid: string): void {
    const all = this.get<NotificationItem[]>(KEYS.NOTIFICATIONS, []);
    const unread = all.filter((n) => n.recipientId === uid && !n.isRead);
    this.set(
      KEYS.NOTIFICATIONS,
      all.map((n) => (n.recipientId === uid ? { ...n, isRead: true } : n))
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

  // Blocks & Mutes (users/{uid}/blocks/{targetUid}, users/{uid}/mutes/{targetUid})
  public getBlockedUsers(uid: string): SafetyUserEntry[] {
    const map = this.get<Record<string, SafetyUserEntry[]>>(KEYS.BLOCKS, {});
    return map[uid] || [];
  }

  public getMutedUsers(uid: string): SafetyUserEntry[] {
    const map = this.get<Record<string, SafetyUserEntry[]>>(KEYS.MUTES, {});
    return map[uid] || [];
  }

  public blockUser(meUid: string, target: { uid: string; displayName: string; username: string; photoURL: string | null }): void {
    if (meUid === target.uid) return;
    const entry: SafetyUserEntry = {
      targetUid: target.uid,
      targetDisplayName: target.displayName,
      targetUsername: target.username,
      targetPhotoURL: target.photoURL,
      createdAt: new Date().toISOString(),
    };
    const map = this.get<Record<string, SafetyUserEntry[]>>(KEYS.BLOCKS, {});
    map[meUid] = [entry, ...(map[meUid] || []).filter((b) => b.targetUid !== target.uid)];
    this.set(KEYS.BLOCKS, map);

    // Atomically remove follows & follow_requests in both directions
    const pairA = `${meUid}_${target.uid}`;
    const pairB = `${target.uid}_${meUid}`;
    this.set(
      KEYS.FOLLOWS,
      this.getAllFollows().filter((f) => f.id !== pairA && f.id !== pairB)
    );
    this.set(
      KEYS.FOLLOW_REQUESTS,
      this.get<FollowRequestRecord[]>(KEYS.FOLLOW_REQUESTS, []).filter(
        (r) => r.id !== pairA && r.id !== pairB
      )
    );
    this.syncFollowCounts(meUid, target.uid);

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
    const map = this.get<Record<string, SafetyUserEntry[]>>(KEYS.BLOCKS, {});
    map[meUid] = (map[meUid] || []).filter((b) => b.targetUid !== targetUid);
    this.set(KEYS.BLOCKS, map);
    if (this.isCloudActive(meUid) && db) {
      deleteDoc(doc(db, 'users', meUid, 'blocks', targetUid)).catch(() => {});
    }
  }

  public muteUser(meUid: string, target: { uid: string; displayName: string; username: string; photoURL: string | null }): void {
    if (meUid === target.uid) return;
    const entry: SafetyUserEntry = {
      targetUid: target.uid,
      targetDisplayName: target.displayName,
      targetUsername: target.username,
      targetPhotoURL: target.photoURL,
      createdAt: new Date().toISOString(),
    };
    const map = this.get<Record<string, SafetyUserEntry[]>>(KEYS.MUTES, {});
    map[meUid] = [entry, ...(map[meUid] || []).filter((m) => m.targetUid !== target.uid)];
    this.set(KEYS.MUTES, map);
    if (this.isCloudActive(meUid) && db) {
      setDoc(doc(db, 'users', meUid, 'mutes', target.uid), entry).catch(() => {});
    }
  }

  public unmuteUser(meUid: string, targetUid: string): void {
    const map = this.get<Record<string, SafetyUserEntry[]>>(KEYS.MUTES, {});
    map[meUid] = (map[meUid] || []).filter((m) => m.targetUid !== targetUid);
    this.set(KEYS.MUTES, map);
    if (this.isCloudActive(meUid) && db) {
      deleteDoc(doc(db, 'users', meUid, 'mutes', targetUid)).catch(() => {});
    }
  }

  // Reports (Moderation Queue)
  public getReports(): ContentReport[] {
    return this.get<ContentReport[]>(KEYS.REPORTS, []);
  }

  public submitReport(
    input: Omit<ContentReport, 'reportId' | 'status' | 'reviewedBy' | 'createdAt' | 'resolvedAt'>
  ): ContentReport {
    const full: ContentReport = {
      ...input,
      reportId: `rep_${Date.now()}`,
      status: 'open',
      reviewedBy: null,
      createdAt: new Date().toISOString(),
      resolvedAt: null,
    };
    this.set(KEYS.REPORTS, [full, ...this.getReports()]);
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
    const updated = this.getReports().map((r) =>
      r.reportId === reportId
        ? { ...r, status, reviewedBy: adminUid, resolvedAt: new Date().toISOString() }
        : r
    );
    this.set(KEYS.REPORTS, updated);
  }

  // Retailers & Audit Logs
  public getRetailers(): Retailer[] {
    return this.get<Retailer[]>(KEYS.RETAILERS, DEFAULT_RETAILERS).sort(
      (a, b) => a.priorityOrder - b.priorityOrder
    );
  }

  public saveRetailer(retailer: Retailer): void {
    const list = this.getRetailers();
    const idx = list.findIndex((r) => r.retailerId === retailer.retailerId);
    if (idx >= 0) list[idx] = retailer;
    else list.push(retailer);
    this.set(KEYS.RETAILERS, list);
    if (this.isCloudActive() && db) {
      setDoc(doc(db, 'retailers', retailer.retailerId), retailer, { merge: true }).catch(() => {});
    }
  }

  public deleteRetailer(retailerId: string): void {
    this.set(
      KEYS.RETAILERS,
      this.getRetailers().filter((r) => r.retailerId !== retailerId)
    );
    if (this.isCloudActive() && db) {
      deleteDoc(doc(db, 'retailers', retailerId)).catch(() => {});
    }
  }

  public getLogs(): AdminAuditLog[] {
    return this.get<AdminAuditLog[]>(KEYS.LOGS, []);
  }

  public addLog(log: AdminAuditLog): void {
    this.set(KEYS.LOGS, [log, ...this.getLogs()]);
  }

  // People Search
  public async searchPeople(searchTerm: string, viewerUid: string): Promise<User[]> {
    const q = searchTerm.trim().toLowerCase().replace(/^@/, '');
    const blocked = new Set(this.getBlockedUsers(viewerUid).map((b) => b.targetUid));

    let pool = this.getAllUsers();
    if (this.isCloudActive() && db && q.length >= 2) {
      try {
        const snap = await getDocs(collection(db, 'users'));
        const cloudUsers = snap.docs.map((d) => d.data() as User);
        const byUid = new Map<string, User>();
        pool.forEach((u) => byUid.set(u.uid, u));
        cloudUsers.forEach((u) => byUid.set(u.uid, { ...(byUid.get(u.uid) || {}), ...u } as User));
        pool = Array.from(byUid.values());
      } catch {
        // Use local pool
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
      schemaVersion: '2.1',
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
        const reg = this.get<Record<string, string>>(KEYS.USERNAMES, {});
        delete reg[user.usernameLower];
        this.set(KEYS.USERNAMES, reg);
      }
      if (user?.email) {
        const creds = this.get<Record<string, { uid: string; hash: string }>>(KEYS.CREDENTIALS, {});
        delete creds[user.email.toLowerCase()];
        this.set(KEYS.CREDENTIALS, creds);
      }

      this.set(
        KEYS.CLOSET,
        this.get<ClosetItem[]>(KEYS.CLOSET, []).filter((i) => i.userId !== userId)
      );
      this.set(
        KEYS.OUTFITS,
        this.get<Outfit[]>(KEYS.OUTFITS, []).filter((o) => o.userId !== userId)
      );
      this.set(
        KEYS.JOURNALS,
        this.get<JournalEntry[]>(KEYS.JOURNALS, []).filter((j) => j.userId !== userId)
      );
      this.set(
        KEYS.POSTS,
        this.getAllPosts().filter((p) => p.authorId !== userId)
      );
      this.set(
        KEYS.FOLLOWS,
        this.getAllFollows().filter((f) => f.followerId !== userId && f.followingId !== userId)
      );
      this.set(
        KEYS.USERS,
        this.getAllUsers().filter((u) => u.uid !== userId)
      );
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
