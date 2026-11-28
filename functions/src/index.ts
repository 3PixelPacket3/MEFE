import * as admin from 'firebase-admin';
import {
  onCall,
  onRequest,
  HttpsError,
  CallableRequest,
} from 'firebase-functions/v2/https';
import {
  onDocumentCreated,
  onDocumentWritten,
} from 'firebase-functions/v2/firestore';

import { getFirestore } from 'firebase-admin/firestore';

admin.initializeApp();
const FIRESTORE_DATABASE_ID = process.env.FIRESTORE_DATABASE_ID || 'mefe';
const db =
  FIRESTORE_DATABASE_ID === '(default)'
    ? getFirestore()
    : getFirestore(FIRESTORE_DATABASE_ID);
const bucket = admin.storage().bucket();

const REGION = 'us-central1';
const ROOT_FOUNDER_EMAIL = 'oharajoshua333@gmail.com';
const ROOT_FOUNDER_UID = (process.env.ROOT_FOUNDER_UID || '').trim();

const CALLABLE_OPTIONS = {
  region: REGION,
  enforceAppCheck: false, // Toggle to true in Firebase Console / production after registering App Check tokens
  cors: true,
};

type StaffRole = 'head_admin' | 'co_owner' | 'head_of_content' | 'moderator' | 'user';

function isStaffAdminRole(role?: string | null): boolean {
  return (
    role === 'head_admin' ||
    role === 'co_owner' ||
    role === 'head_of_content' ||
    role === 'moderator'
  );
}

function isCallerRootFounder(request: CallableRequest): boolean {
  const email = String(request.auth?.token?.email || '').trim().toLowerCase();
  const uid = String(request.auth?.uid || '').trim();
  if (email === ROOT_FOUNDER_EMAIL) return true;
  if (ROOT_FOUNDER_UID && uid === ROOT_FOUNDER_UID) return true;
  return false;
}

function requireAuth(request: CallableRequest): string {
  if (!request.auth?.uid) {
    throw new HttpsError('unauthenticated', 'Authentication required.');
  }
  if (request.auth.token?.status === 'banned' && !isCallerRootFounder(request)) {
    throw new HttpsError('permission-denied', 'Account is suspended.');
  }
  return request.auth.uid;
}

function requireAdminOrStaff(request: CallableRequest): string {
  const uid = requireAuth(request);
  if (isCallerRootFounder(request)) return uid;
  const token: Record<string, unknown> = request.auth?.token || {};
  const isStaff =
    token.role === 'admin' ||
    token.admin === true ||
    isStaffAdminRole(String(token.staffRole || ''));
  if (!isStaff) {
    throw new HttpsError('permission-denied', 'Administrator privileges required.');
  }
  return uid;
}

function requireExecutiveRoleAuthority(request: CallableRequest): string {
  const uid = requireAuth(request);
  if (isCallerRootFounder(request)) return uid;
  const staffRole = String(request.auth?.token?.staffRole || '');
  if (staffRole !== 'head_admin' && staffRole !== 'co_owner') {
    throw new HttpsError(
      'permission-denied',
      'Head Admin or Co-Owner privileges are required to assign staff roles or Owner tags.'
    );
  }
  return uid;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ============================================================================
// 1. deleteUserAccount (Callable HTTPS — Apple 5.1.1(v) & Google Play Compliance)
// ============================================================================
export const deleteUserAccount = onCall(CALLABLE_OPTIONS, async (request) => {
  const uid = requireAuth(request);
  const { confirm } = request.data || {};
  if (!confirm) {
    throw new HttpsError('invalid-argument', 'Explicit confirmation is required to delete account.');
  }

  // Delete username reservation
  const userDoc = await db.collection('users').doc(uid).get();
  const usernameLower = userDoc.data()?.usernameLower as string | undefined;
  if (usernameLower) {
    await db.collection('usernames').doc(usernameLower).delete().catch(() => {});
  }

  // Delete top-level user-owned documents
  const collectionsToClean = [
    { name: 'closet_items', field: 'userId' },
    { name: 'outfits', field: 'userId' },
    { name: 'journal_entries', field: 'userId' },
    { name: 'follows', field: 'followerId' },
    { name: 'follows', field: 'followingId' },
    { name: 'follow_requests', field: 'requesterId' },
    { name: 'follow_requests', field: 'targetId' },
    { name: 'feedback', field: 'userId' },
  ];

  for (const col of collectionsToClean) {
    const snap = await db.collection(col.name).where(col.field, '==', uid).get();
    if (!snap.empty) {
      const batch = db.batch();
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  }

  // Delete user's posts, post subcollections, and post media in Storage
  const postsSnap = await db.collection('posts').where('authorId', '==', uid).get();
  for (const postDoc of postsSnap.docs) {
    const postId = postDoc.id;
    await bucket.deleteFiles({ prefix: `posts/${postId}/` }).catch(() => {});
    const likesSnap = await postDoc.ref.collection('likes').get();
    const commentsSnap = await postDoc.ref.collection('comments').get();
    const batch = db.batch();
    likesSnap.docs.forEach((l) => batch.delete(l.ref));
    commentsSnap.docs.forEach((c) => batch.delete(c.ref));
    batch.delete(postDoc.ref);
    await batch.commit();
  }

  // Delete user subcollections (private, bookmarks, blocks, mutes, notifications)
  const subcollections = ['private', 'bookmarks', 'blocks', 'mutes', 'notifications'];
  for (const sub of subcollections) {
    const subSnap = await db.collection('users').doc(uid).collection(sub).get();
    if (!subSnap.empty) {
      const batch = db.batch();
      subSnap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  }

  // Delete user document & recursive Storage files under users/{uid}/
  await db.collection('users').doc(uid).delete().catch(() => {});
  await bucket.deleteFiles({ prefix: `users/${uid}/` }).catch(() => {});

  // Delete Firebase Auth record
  await admin.auth().deleteUser(uid);

  return { deleted: true, uid, deletedAt: new Date().toISOString() };
});

// ============================================================================
// 2. adminSetUserClaims (Callable HTTPS — Executive Roles, Owner Tag & Moderation)
// ============================================================================
export const adminSetUserClaims = onCall(CALLABLE_OPTIONS, async (request) => {
  const {
    targetUid,
    role,
    staffRole,
    ownerTag,
    customRoleBadge,
    isPremium,
    status,
    reason = 'Admin governance update',
  } = request.data || {};

  if (!targetUid || typeof targetUid !== 'string') {
    throw new HttpsError('invalid-argument', 'targetUid is required.');
  }

  const isMutatingExecutiveFields =
    staffRole !== undefined ||
    role !== undefined ||
    ownerTag !== undefined ||
    customRoleBadge !== undefined;

  const callerUid = isMutatingExecutiveFields
    ? requireExecutiveRoleAuthority(request)
    : requireAdminOrStaff(request);

  // Prevent self-demote or self-ban (except Root Founder bootstrapping own claims)
  if (
    targetUid === callerUid &&
    !isCallerRootFounder(request) &&
    (role === 'user' || staffRole === 'user' || status?.state === 'banned')
  ) {
    throw new HttpsError('failed-precondition', 'Administrators cannot demote or ban themselves.');
  }

  const targetAuthUser = await admin.auth().getUser(targetUid);
  const isTargetRootFounder =
    (targetAuthUser.email || '').trim().toLowerCase() === ROOT_FOUNDER_EMAIL;

  // Root Founder privilege protection: cannot be demoted, muted, banned, or stripped of Owner Tag
  if (isTargetRootFounder) {
    if (
      role === 'user' ||
      (staffRole !== undefined && staffRole !== 'head_admin') ||
      ownerTag === false ||
      (status?.state && status.state !== 'active')
    ) {
      throw new HttpsError(
        'failed-precondition',
        `Root Founder (${ROOT_FOUNDER_EMAIL}) is permanently protected and cannot be demoted or suspended.`
      );
    }
  }

  const existingClaims = (targetAuthUser.customClaims || {}) as Record<string, unknown>;
  const resolvedStaffRole: StaffRole = isTargetRootFounder
    ? 'head_admin'
    : (staffRole as StaffRole | undefined) ||
      (role === 'admin'
        ? ((existingClaims.staffRole as StaffRole) && existingClaims.staffRole !== 'user'
            ? (existingClaims.staffRole as StaffRole)
            : 'moderator')
        : role === 'user'
        ? 'user'
        : ((existingClaims.staffRole as StaffRole) || 'user'));

  const resolvedRole: 'admin' | 'user' = isTargetRootFounder
    ? 'admin'
    : isStaffAdminRole(resolvedStaffRole)
    ? 'admin'
    : 'user';

  const resolvedOwnerTag: boolean = isTargetRootFounder
    ? true
    : typeof ownerTag === 'boolean'
    ? ownerTag
    : Boolean(existingClaims.ownerTag);

  const nextClaims: Record<string, unknown> = {
    ...existingClaims,
    role: resolvedRole,
    admin: resolvedRole === 'admin',
    staffRole: resolvedStaffRole,
    ownerTag: resolvedOwnerTag,
  };

  if (status?.state) {
    nextClaims.status = isTargetRootFounder ? 'active' : status.state;
  }

  await admin.auth().setCustomUserClaims(targetUid, nextClaims);

  // Immediately revoke refresh tokens if account is banned
  if (status?.state === 'banned' && !isTargetRootFounder) {
    await admin.auth().revokeRefreshTokens(targetUid);
  }

  const profilePatch: Record<string, unknown> = {
    role: resolvedRole,
    staffRole: resolvedStaffRole,
    ownerTag: resolvedOwnerTag,
    updatedAt: new Date().toISOString(),
  };

  if (customRoleBadge !== undefined) {
    profilePatch.customRoleBadge =
      typeof customRoleBadge === 'string' && customRoleBadge.trim()
        ? customRoleBadge.trim().slice(0, 24)
        : isTargetRootFounder
        ? 'Head Admin'
        : null;
  }
  if (typeof isPremium === 'boolean' || isTargetRootFounder) {
    profilePatch.isPremium = isTargetRootFounder ? true : Boolean(isPremium);
  }
  if (status && !isTargetRootFounder) {
    profilePatch.status = status;
  }

  await db.collection('users').doc(targetUid).set(profilePatch, { merge: true });

  const logId = `log_${Date.now()}`;
  await db.collection('admin_audit_logs').doc(logId).set({
    logId,
    adminId: callerUid,
    targetUserId: targetUid,
    actionType:
      status?.state === 'banned'
        ? 'BAN_USER'
        : status?.state === 'muted'
        ? 'MUTE_USER'
        : staffRole !== undefined
        ? 'SET_STAFF_ROLE'
        : ownerTag !== undefined
        ? 'SET_OWNER_TAG'
        : role === 'admin'
        ? 'SET_ADMIN'
        : role === 'user'
        ? 'REMOVE_ADMIN'
        : 'SET_PREMIUM',
    details: {
      reason,
      staffRole: resolvedStaffRole,
      ownerTag: resolvedOwnerTag,
      customRoleBadge: profilePatch.customRoleBadge ?? null,
      status: status?.state,
    },
    timestamp: new Date().toISOString(),
  });

  return { success: true, targetUid, claims: nextClaims };
});

// Moderation Queue helper callable
export const moderateContent = onCall(CALLABLE_OPTIONS, async (request) => {
  const adminUid = requireAdminOrStaff(request);
  const { reportId, resolution } = request.data || {};

  if (!reportId || !['reviewed', 'action_taken', 'dismissed'].includes(resolution)) {
    throw new HttpsError('invalid-argument', 'Valid reportId and resolution are required.');
  }

  await db.collection('reports').doc(reportId).set(
    {
      status: resolution,
      reviewedBy: adminUid,
      resolvedAt: new Date().toISOString(),
    },
    { merge: true }
  );

  return { success: true, reportId, status: resolution };
});

// ============================================================================
// 3. onNotificationCreated (Firestore Trigger -> APNs / FCM Push Dispatch)
// ============================================================================
export const onNotificationCreated = onDocumentCreated(
  {
    document: 'users/{uid}/notifications/{notifId}',
    region: REGION,
  },
  async (event) => {
    const uid = event.params.uid;
    const notif = event.data?.data();
    if (!notif) return;

    const [userSnap, privSnap] = await Promise.all([
      db.collection('users').doc(uid).get(),
      db.collection('users').doc(uid).collection('private').doc('account').get(),
    ]);

    if (!userSnap.exists || !privSnap.exists) return;

    const prefs = userSnap.data()?.settings?.notifications || {};
    const tokens = (privSnap.data()?.fcmTokens || []) as string[];
    if (!Array.isArray(tokens) || tokens.length === 0) return;

    const type = String(notif.type || '');
    const categoryAllowed =
      (type === 'like' && prefs.likes !== false) ||
      (type === 'comment' && prefs.comments !== false) ||
      ((type === 'follow' || type === 'follow_accepted') && prefs.newFollowers !== false) ||
      (type === 'follow_request' && prefs.followRequests !== false) ||
      (type === 'mention' && prefs.mentions !== false);

    if (!categoryAllowed) return;

    const actorName = String(notif.actorDisplayName || 'Someone');
    const bodyText =
      type === 'like'
        ? `${actorName} liked your look.`
        : type === 'comment'
        ? `${actorName} commented: "${String(notif.commentPreview || '').slice(0, 60)}"`
        : type === 'follow_request'
        ? `${actorName} requested to follow you.`
        : type === 'follow_accepted'
        ? `${actorName} accepted your follow request.`
        : `${actorName} started following you.`;

    const response = await admin.messaging().sendEachForMulticast({
      tokens,
      notification: {
        title: 'MEFE',
        body: bodyText,
      },
      data: {
        type,
        targetPostId: String(notif.targetPostId || ''),
        actorUsername: String(notif.actorUsername || ''),
      },
    });

    // Prune stale/invalid FCM registration tokens
    const invalidTokens: string[] = [];
    response.responses.forEach((res, idx) => {
      if (!res.success && res.error) {
        const code = res.error.code;
        if (
          code === 'messaging/invalid-registration-token' ||
          code === 'messaging/registration-token-not-registered'
        ) {
          invalidTokens.push(tokens[idx]);
        }
      }
    });

    if (invalidTokens.length > 0) {
      const remaining = tokens.filter((t) => !invalidTokens.includes(t));
      await db
        .collection('users')
        .doc(uid)
        .collection('private')
        .doc('account')
        .set({ fcmTokens: remaining }, { merge: true });
    }
  }
);

// ============================================================================
// 4. maintainCounters (Atomic Clamped >= 0 Firestore Triggers)
// ============================================================================
async function adjustClampedCounter(
  docRef: FirebaseFirestore.DocumentReference,
  field: string,
  delta: number
): Promise<void> {
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(docRef);
    if (!snap.exists) return;
    const current = Number(snap.data()?.[field] || 0);
    const next = Math.max(0, current + delta);
    tx.update(docRef, { [field]: next });
  });
}

export const onPostLikeWritten = onDocumentWritten(
  { document: 'posts/{postId}/likes/{uid}', region: REGION },
  async (event) => {
    const existedBefore = event.data?.before.exists ?? false;
    const existsAfter = event.data?.after.exists ?? false;
    if (existedBefore === existsAfter) return;
    const delta = existsAfter ? 1 : -1;
    await adjustClampedCounter(db.collection('posts').doc(event.params.postId), 'likeCount', delta);
  }
);

export const onPostCommentWritten = onDocumentWritten(
  { document: 'posts/{postId}/comments/{commentId}', region: REGION },
  async (event) => {
    const existedBefore = event.data?.before.exists ?? false;
    const existsAfter = event.data?.after.exists ?? false;
    if (existedBefore === existsAfter) return;
    const delta = existsAfter ? 1 : -1;
    await adjustClampedCounter(
      db.collection('posts').doc(event.params.postId),
      'commentCount',
      delta
    );
  }
);

export const onFollowWritten = onDocumentWritten(
  { document: 'follows/{followId}', region: REGION },
  async (event) => {
    const existedBefore = event.data?.before.exists ?? false;
    const existsAfter = event.data?.after.exists ?? false;
    if (existedBefore === existsAfter) return;

    const data = (existsAfter ? event.data?.after.data() : event.data?.before.data()) || {};
    const followerId = String(data.followerId || '');
    const followingId = String(data.followingId || '');
    const delta = existsAfter ? 1 : -1;

    await Promise.all([
      followerId
        ? adjustClampedCounter(db.collection('users').doc(followerId), 'followingCount', delta)
        : Promise.resolve(),
      followingId
        ? adjustClampedCounter(db.collection('users').doc(followingId), 'followersCount', delta)
        : Promise.resolve(),
    ]);
  }
);

export const onPostWritten = onDocumentWritten(
  { document: 'posts/{postId}', region: REGION },
  async (event) => {
    const existedBefore = event.data?.before.exists ?? false;
    const existsAfter = event.data?.after.exists ?? false;
    if (existedBefore === existsAfter) return;

    const data = (existsAfter ? event.data?.after.data() : event.data?.before.data()) || {};
    const authorId = String(data.authorId || '');
    if (!authorId) return;
    const delta = existsAfter ? 1 : -1;
    await adjustClampedCounter(db.collection('users').doc(authorId), 'postsCount', delta);
  }
);

export const maintainCounters = {
  likes: onPostLikeWritten,
  comments: onPostCommentWritten,
  follows: onFollowWritten,
  posts: onPostWritten,
};

// ============================================================================
// 5. ogPreview (HTTPS Request Function for /p/:postId and /u/:username)
// ============================================================================
const CRAWLER_UA_REGEX =
  /facebookexternalhit|Facebot|Twitterbot|WhatsApp|LinkedInBot|Slackbot|Discordbot|Applebot|TelegramBot|Pinterest|Snapchat|Embedly/i;

function renderSpaShellHtml(meta: {
  title: string;
  description: string;
  imageUrl: string;
  canonicalUrl: string;
  isCrawler: boolean;
}): string {
  const safeTitle = escapeHtml(meta.title);
  const safeDesc = escapeHtml(meta.description);
  const safeImg = escapeHtml(meta.imageUrl);
  const safeUrl = escapeHtml(meta.canonicalUrl);

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <title>${safeTitle}</title>
    <meta name="description" content="${safeDesc}" />
    <link rel="canonical" href="${safeUrl}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="MEFE" />
    <meta property="og:title" content="${safeTitle}" />
    <meta property="og:description" content="${safeDesc}" />
    <meta property="og:image" content="${safeImg}" />
    <meta property="og:url" content="${safeUrl}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${safeTitle}" />
    <meta name="twitter:description" content="${safeDesc}" />
    <meta name="twitter:image" content="${safeImg}" />
    ${
      meta.isCrawler
        ? ''
        : `<script>window.location.replace("/?deepLink=" + encodeURIComponent(window.location.pathname + window.location.search));</script>`
    }
  </head>
  <body style="background:#FAF7F2;color:#3C2F2F;font-family:Georgia,serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;">
    <p>${safeTitle}</p>
  </body>
</html>`;
}

export const ogPreview = onRequest({ region: REGION, cors: true }, async (req, res) => {
  const ua = String(req.headers['user-agent'] || '');
  const isCrawler = CRAWLER_UA_REGEX.test(ua);
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'mefe.app');
  const proto = String(req.headers['x-forwarded-proto'] || 'https');
  const origin = `${proto}://${host}`;
  const pathStr = req.path || '/';

  let title = 'MEFE — Pick the Feeling First';
  let description =
    'Mindful personal wardrobe, 2D Editorial Avatar Studio, visual calendar, and social style lookbooks.';
  let imageUrl = `${origin}/mefe-logo.jpg`;
  const canonicalUrl = `${origin}${pathStr}`;

  try {
    const postMatch = pathStr.match(/^\/p\/([A-Za-z0-9_-]+)/);
    const userMatch = pathStr.match(/^\/u\/([a-zA-Z0-9_.]{3,24})/);

    if (postMatch) {
      const postId = postMatch[1];
      const postSnap = await db.collection('posts').doc(postId).get();
      if (postSnap.exists) {
        const post = postSnap.data() || {};
        if (post.visibility === 'everyone') {
          const authorHandle = post.authorUsername ? `@${post.authorUsername}` : post.authorDisplayName || 'MEFE';
          title = `${post.authorDisplayName || 'Look'} (${authorHandle}) on MEFE`;
          description = String(post.caption || 'Shared look on MEFE').slice(0, 200);
          if (post.mediaUrl) imageUrl = String(post.mediaUrl);
        }
      }
    } else if (userMatch) {
      const handle = userMatch[1].toLowerCase();
      const userQuery = await db
        .collection('users')
        .where('usernameLower', '==', handle)
        .limit(1)
        .get();
      if (!userQuery.empty) {
        const u = userQuery.docs[0].data() || {};
        title = `${u.displayName || handle} (@${u.username || handle}) • MEFE`;
        description = u.settings?.privacy?.isPrivateAccount
          ? `Follow @${u.username || handle} on MEFE.`
          : String(u.bio || `Explore @${u.username || handle}'s style lookbook on MEFE.`).slice(
              0,
              200
            );
        if (u.photoURL) imageUrl = String(u.photoURL);
      }
    }
  } catch {
    // Fall back to default MEFE brand Open Graph metadata
  }

  res.set('Cache-Control', isCrawler ? 'public, max-age=300, s-maxage=600' : 'no-cache');
  res
    .status(200)
    .type('html')
    .send(
      renderSpaShellHtml({
        title,
        description,
        imageUrl,
        canonicalUrl,
        isCrawler,
      })
    );
});
