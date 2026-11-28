import * as admin from 'firebase-admin';
import { onCall, HttpsError, CallableRequest } from 'firebase-functions/v2/https';

admin.initializeApp();
const db = admin.firestore();
const bucket = admin.storage().bucket();

const CALLABLE_OPTIONS = {
  region: 'us-central1',
  enforceAppCheck: false,
  cors: true,
};

function requireAuth(request: CallableRequest): string {
  if (!request.auth?.uid) {
    throw new HttpsError('unauthenticated', 'Authentication required.');
  }
  if (request.auth.token?.status === 'banned') {
    throw new HttpsError('permission-denied', 'Account is suspended.');
  }
  return request.auth.uid;
}

function requireAdmin(request: CallableRequest): string {
  const uid = requireAuth(request);
  const isAdmin = request.auth?.token?.role === 'admin' || request.auth?.token?.admin === true;
  if (!isAdmin) {
    throw new HttpsError('permission-denied', 'Administrator privileges required.');
  }
  return uid;
}

// 1. Permanent Account Deletion (Apple 5.1.1(v) & Google Play Compliance)
export const deleteUserAccount = onCall(CALLABLE_OPTIONS, async (request) => {
  const uid = requireAuth(request);
  const { confirm } = request.data || {};
  if (!confirm) {
    throw new HttpsError('invalid-argument', 'Explicit confirmation is required to delete account.');
  }

  // Delete username reservation if present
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
  ];

  for (const col of collectionsToClean) {
    const snap = await db.collection(col.name).where(col.field, '==', uid).get();
    if (!snap.empty) {
      const batch = db.batch();
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  }

  // Delete user's posts and subcollections
  const postsSnap = await db.collection('posts').where('authorId', '==', uid).get();
  for (const postDoc of postsSnap.docs) {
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

  // Delete user document & Storage files
  await db.collection('users').doc(uid).delete().catch(() => {});
  await bucket.deleteFiles({ prefix: `users/${uid}/` }).catch(() => {});

  // Delete Firebase Auth account
  await admin.auth().deleteUser(uid);

  return { deleted: true, uid, deletedAt: new Date().toISOString() };
});

// 2. Admin Custom Claims & User Governance
export const adminSetUserClaims = onCall(CALLABLE_OPTIONS, async (request) => {
  const adminUid = requireAdmin(request);
  const { targetUid, role, isPremium, status, reason = 'Admin action' } = request.data || {};

  if (!targetUid || typeof targetUid !== 'string') {
    throw new HttpsError('invalid-argument', 'targetUid is required.');
  }

  // Prevent self-demote or self-ban
  if (targetUid === adminUid && (role === 'user' || status?.state === 'banned')) {
    throw new HttpsError('failed-precondition', 'Administrators cannot demote or ban themselves.');
  }

  const targetUser = await admin.auth().getUser(targetUid);
  if (targetUser.email?.toLowerCase() === 'oharajoshua333@gmail.com' && role === 'user') {
    throw new HttpsError('failed-precondition', 'Primary root admin cannot be demoted.');
  }

  const nextClaims: Record<string, unknown> = {
    ...(targetUser.customClaims || {}),
  };
  if (role === 'admin' || role === 'user') {
    nextClaims.role = role;
    nextClaims.admin = role === 'admin';
  }
  if (status?.state) {
    nextClaims.status = status.state;
  }

  await admin.auth().setCustomUserClaims(targetUid, nextClaims);

  const profilePatch: Record<string, unknown> = {
    updatedAt: new Date().toISOString(),
  };
  if (role) profilePatch.role = role;
  if (typeof isPremium === 'boolean') profilePatch.isPremium = isPremium;
  if (status) profilePatch.status = status;

  await db.collection('users').doc(targetUid).set(profilePatch, { merge: true });

  const logId = `log_${Date.now()}`;
  await db.collection('admin_audit_logs').doc(logId).set({
    logId,
    adminId: adminUid,
    targetUserId: targetUid,
    actionType:
      status?.state === 'banned'
        ? 'BAN_USER'
        : status?.state === 'muted'
        ? 'MUTE_USER'
        : role === 'admin'
        ? 'SET_ADMIN'
        : role === 'user'
        ? 'REMOVE_ADMIN'
        : 'SET_PREMIUM',
    details: { reason, role, isPremium, status },
    timestamp: new Date().toISOString(),
  });

  return { success: true, targetUid, claims: nextClaims };
});

// 3. Admin Moderation Queue Resolution (Deterministic, Zero AI)
export const moderateContent = onCall(CALLABLE_OPTIONS, async (request) => {
  const adminUid = requireAdmin(request);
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
