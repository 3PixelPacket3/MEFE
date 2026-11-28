# MEFE Data Schema & Security Rules Blueprint (v2.3 Production)

This document defines the production Cloud Firestore collections, executive role & Owner Tag fields, feedback triage schema, composite indexes (`firestore.indexes.json`), Firestore Security Rules (`firestore.rules`), and Firebase Storage Security Rules (`storage.rules`) deployed with MEFE v2.3.

---

## 1. `users/{uid}` & Owner-Only Subcollections

### Public Profile Document (`users/{uid}`)
Non-admin clients are strictly blocked by `firestore.rules` from modifying `role`, `staffRole`, `ownerTag`, `customRoleBadge`, `isPremium`, or `status`. Root Founder `oharajoshua333@gmail.com` is immutable across client, Cloud Functions, and Security Rules.

| Field | Type | Description / Validation |
| --- | --- | --- |
| `uid` | `string` | Matches Firebase Auth UID |
| `username` / `usernameLower` | `string` | Unique `@handle` (`3–24` chars, `[a-z0-9_.]`) reserved atomically in `usernames/{usernameLower}` |
| `displayName` / `displayNameLower` | `string` | Public display name (`2–40` chars) & lowercase search mirror |
| `photoURL` / `coverPhotoURL` | `string \| null` | `1:1` avatar & `3:1` banner WebP URLs in Firebase Storage |
| `bio` | `string` | Max `200` chars (enforced in UI & `firestore.rules`) |
| `pronouns` / `location` / `websiteUrl` | `string \| null` | Max `25` / `50` / `200` (`https://`) chars |
| `styleVibes` | `array<string>` | Up to 6 style tags |
| `pinnedQuoteId` | `string \| null` | Optional pinned Daily MEFE Philosophy quote ID |
| `onboardingCompleted` | `boolean` | Gates the 3-step first-time setup flow |
| `role` | `'user' \| 'admin'` | Mirrored from `staffRole` & Firebase Custom Claims (Admin-only write) |
| `staffRole` | `'head_admin' \| 'co_owner' \| 'head_of_content' \| 'moderator' \| 'user'` | Granular executive role tier (Executive-only write via `adminSetUserClaims`) |
| `ownerTag` | `boolean` | Renders Verified `👑 Owner` badge across Profile, Feed, Comments & Search |
| `customRoleBadge` | `string \| null` | Optional display title pill (`<= 24` chars, e.g., `'Co-Owner'`, `'Head of Content'`) |
| `isPremium` | `boolean` | Admin / Founder / RevenueCat entitlement flag |
| `status` | `map` | `{ state: 'active' \| 'muted' \| 'banned', until: string \| null, reason: string }` |
| `avatarConfig` | `map` | Studio 2D model ID (`studioModelId`), optional `faceSwap` config, or `customAvatarUrl` |
| `settings` | `map` | `{ appearance, privacy, notifications }` |
| `postsCount` / `followersCount` / `followingCount` | `number` | Maintained atomically & clamped `>= 0` by `maintainCounters` Gen-2 triggers |
| `streakCount` / `lastCheckInDate` | `number` / `string \| null` | Deterministic streak counter & `YYYY-MM-DD` date |

### Subcollections under `users/{uid}`
- `users/{uid}/private/account`: Owner-only PII (`email`, notification toggles).
- `users/{uid}/devices/{deviceId}`: Owner-only APNs/FCM push tokens (`token`, `platform`, `appVersion`, `updatedAt`) consumed by `onNotificationCreated`.
- `users/{uid}/bookmarks/{postId}`: Saved posts.
- `users/{uid}/blocks/{targetUid}` & `users/{uid}/mutes/{targetUid}`: Safety filters.
- `users/{uid}/notifications/{notificationId}`: Real-time activity items triggering `onNotificationCreated`.

---

## 2. Core Wardrobe, Studio, Social & Governance Collections

- **`usernames/{usernameLower}`:** `{ uid, createdAt }` atomic handle registry.
- **`closet_items/{itemId}`:** Owner-only (`userId`), single or batch-imported (`writeBatch`), storing WebP `imageUrl`, `storagePath`, `transparentPngUrl`, `transparentStoragePath`, `category`, `garmentCut` (20 cuts), `brand`, `purchasePrice`, `currency`, `colors`, `useCases`, `emotionalTags`, `wearCount`, `lastWornAt`.
- **`outfits/{outfitId}`:** Owner read/write (plus public read when `isPublicLookbook == true`), `itemIds`, `moodTarget`, `scheduledDates`, `studioPlacements` (`x`, `y`, `scale`, `scaleX`, `scaleY`, `zIndex`), and `360×720` transparent WebP `previewImageUrl`.
- **`journal_entries/{userId}_{YYYY-MM-DD}`:** Owner-only daily mood score (`1–10`), `emotionsLogged`, `outfitId`, `wornItemIds`, `entryText` (`<= 2000` chars).
- **`posts/{postId}`:** `authorId`, `authorUsername`, `authorDisplayName`, `authorPhotoURL`, `authorOwnerTag`, `authorRoleBadge`, `isEditorialFeatured` (admin/staff-curated Explore pin), `visibility` (`'everyone' | 'followers' | 'only_me'`), `mediaUrl`, `caption` (`<= 500` chars), `taggedItems`, `likeCount`, `commentCount`, `bookmarkCount`, plus `likes/{userId}` and `comments/{commentId}` (`text <= 280` chars).
- **`follows/{followerId}_{followingId}`** & **`follow_requests/{requesterId}_{targetId}`:** Composite social graph documents.
- **`feedback/{ticketId}`:** Member bug reports & support tickets (`userId`, `userEmail`, `username`, `category: 'bug' | 'feature' | 'account_help'`, `message <= 1000`, `screenshotUrl`, `platform`, `appVersion`, `viewport`, `route`, `status: 'open' | 'in_progress' | 'resolved'`, `adminNotes`, `reviewedBy`, `createdAt`, `updatedAt`).
- **`reports/{reportId}`:** UGC moderation queue (`targetType`, `targetId`, `reason`, `details <= 500`, `status`).
- **`retailers/{retailerId}`:** HTTPS-validated affiliate partner store templates.
- **`admin_audit_logs/{logId}`:** Immutable server-side audit trail written by Gen-2 Cloud Functions.

---

## 3. Composite Indexes (`firestore.indexes.json`)
All **14** production composite indexes:
1. `closet_items`: `(userId ASC, category ASC, createdAt DESC)`
2. `closet_items`: `(userId ASC, createdAt DESC)`
3. `outfits`: `(userId ASC, scheduledDates ARRAY_CONTAINS)`
4. `outfits`: `(userId ASC, isPublicLookbook ASC, createdAt DESC)`
5. `journal_entries`: `(userId ASC, date DESC)`
6. `posts`: `(visibility ASC, createdAt DESC)`
7. `posts`: `(visibility ASC, isEditorialFeatured DESC, createdAt DESC)` *(Explore Feed pinned editorial query)*
8. `posts`: `(authorId ASC, createdAt DESC)`
9. `posts`: `(authorId ASC, visibility ASC, createdAt DESC)`
10. `follows`: `(followingId ASC, createdAt DESC)`
11. `follows`: `(followerId ASC, createdAt DESC)`
12. `follow_requests`: `(targetId ASC, status ASC, createdAt DESC)`
13. `reports`: `(status ASC, createdAt DESC)`
14. `feedback`: `(status ASC, createdAt DESC)` *(Admin Feedback & Bugs inbox filter)*

---

## 4. Security Rules & Payload Limits Summary
- **`firestore.rules`:** Enforces App Auth, Root Founder immutability (`oharajoshua333@gmail.com`), executive claim checks, PII subcollection isolation, and strict string length caps (`bio <= 200`, `caption <= 500`, `comment <= 280`, `feedback.message <= 1000`).
- **`storage.rules`:** Enforces `request.resource.size < 10 * 1024 * 1024` (`10 MB`) and `image/(jpeg|png|webp)` across `/users/{uid}/profile/*`, `/avatar/*`, `/closet/*`, `/outfits/*`, `/feedback/*`, and `/posts/{postId}/*`.
