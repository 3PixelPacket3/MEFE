# MEFE Data Schema & Security Rules Blueprint (v2.1)

This document defines the production Cloud Firestore collections, composite document IDs, composite indexes (`firestore.indexes.json`), Firestore Security Rules (`firestore.rules`), and Firebase Storage Security Rules (`storage.rules`) deployed with MEFE v2.1.

---

## 1. `users/{uid}` & Private/Social Subcollections

### Public Profile Document (`users/{uid}`)
Non-admin clients are strictly blocked by `firestore.rules` from modifying `role`, `isPremium`, or `status`.

| Field | Type | Description / Validation |
| --- | --- | --- |
| `uid` | `string` | Matches Firebase Auth UID |
| `username` | `string` | Unique handle displayed as `@handle` (3–24 chars, `[a-z0-9_.]`) |
| `usernameLower` | `string` | Lowercase mirror for exact/prefix search |
| `displayName` | `string` | Public display name (2–40 chars) |
| `displayNameLower` | `string` | Lowercase mirror for case-insensitive People search |
| `photoURL` | `string \| null` | Circular profile avatar (WebP in Firebase Storage) |
| `coverPhotoURL` | `string \| null` | 3:1 profile header banner image (WebP in Firebase Storage) |
| `bio` | `string` | Max 200 chars |
| `pronouns` | `string \| null` | Optional (max 25 chars) |
| `location` | `string \| null` | Optional city/region (max 50 chars) |
| `websiteUrl` | `string \| null` | Optional personal/social link (`https://`) |
| `styleVibes` | `array<string>` | Up to 6 tags (e.g., `['minimalist', 'earthy', 'vintage']`) |
| `pinnedQuoteId` | `string \| null` | Optional pinned MEFE welcome quote ID |
| `onboardingCompleted` | `boolean` | Gates the 3-step first-time setup flow |
| `role` | `string` | `'user' \| 'admin'` (Admin-only write; mirrored in Custom Claims) |
| `isPremium` | `boolean` | Admin / RevenueCat-only write |
| `status` | `map` | `{ state: 'active' \| 'muted' \| 'banned', until: timestamp \| null, reason: string }` (Admin-only write) |
| `avatarConfig` | `map` | `{ baseModelId, hairStyleId, hairColor, skinToneHex, skinDepth, eyeColor, poseId }` |
| `settings` | `map` | `{ appearance, privacy, notifications }` (`UserSettings`) |
| `postsCount` / `followersCount` / `followingCount` | `number` | Denormalized counters |
| `streakCount` / `lastCheckInDate` | `number` / `string \| null` | Deterministic streak counter & canonical `YYYY-MM-DD` |
| `createdAt` / `updatedAt` | `timestamp` | Timestamps |

### Owner-Only Subcollections under `users/{uid}`
- `users/{uid}/private/account`: Stores private `email` and notification preferences so other signed-in users can never read a member's email.
- `users/{uid}/bookmarks/{postId}`: Saved posts (`postId`, `postMediaUrl`, `authorId`, `authorUsername`, `captionPreview`, `savedAt`).
- `users/{uid}/blocks/{targetUid}`: Blocked accounts (atomically removes `follows` and `follow_requests` in both directions).
- `users/{uid}/mutes/{targetUid}`: Muted accounts filtered from the viewer's feed.
- `users/{uid}/notifications/{notificationId}`: Real-time likes, comments, follows, and follow request notifications (`isRead` toggleable by owner).

---

## 2. Social Graph & Uniqueness Collections
- **`usernames/{usernameLower}`:** Atomic handle uniqueness registry (`{ uid, createdAt }`) written inside a Firestore transaction alongside `users/{uid}`.
- **`follows/{followerId}_{followingId}`:** Composite doc ID preventing duplicate follows (`followerId`, `followingId`, denormalized snapshots, `createdAt`).
- **`follow_requests/{requesterId}_{targetId}`:** Pending follow approvals for private accounts (`requesterId`, `targetId`, `status: 'pending' | 'accepted' | 'declined'`, `createdAt`).

---

## 3. Core Wardrobe, Outfit, Journal & Feed Collections
- **`closet_items/{itemId}`:** Owner-only (`userId`), `name`, `imageUrl`, `storagePath`, `transparentPngUrl`, `category`, `garmentCut` (20 cuts), `fitMode` (`'3d_shell' | 'photo_pin'`), `brand`, `purchasePrice`, `currency`, `colors`, `useCases`, `emotionalTags`, `wearCount`, `lastWornAt`, `createdAt`, `updatedAt`.
- **`outfits/{outfitId}`:** Owner read/write (plus public read when `isPublicLookbook == true`), `name`, `itemIds`, `moodTarget`, `scheduledDates`, `isPublicLookbook`, `avatarCanvasState`, `equippedOverrides`, `previewImageUrl`, `createdAt`, `updatedAt`.
- **`journal_entries/{userId}_{YYYY-MM-DD}`:** Owner-only daily check-in (`moodScore`, `emotionsLogged`, `outfitId`, `wornItemIds`, `entryText`, `createdAt`, `updatedAt`). Zero AI fields.
- **`posts/{postId}`:** `authorId`, `authorUsername`, `authorDisplayName`, `authorPhotoURL`, `mediaUrl`, `caption` (max 500 chars), `visibility` (`'everyone' | 'followers' | 'only_me'`), `outfitId`, `taggedItemCount`, `taggedItems` (lightweight public snapshots), `likeCount`, `commentCount`, `bookmarkCount`, `createdAt`, `editedAt`.
  - Subcollection `posts/{postId}/likes/{userId}`
  - Subcollection `posts/{postId}/comments/{commentId}`
- **`reports/{reportId}`:** Community safety reports (`targetType: 'post' | 'comment' | 'user'`, `reason`, `details`, `status: 'open' | 'reviewed' | 'action_taken' | 'dismissed'`).
- **`retailers/{retailerId}`:** Admin-managed structured HTTPS partner store cards.
- **`admin_audit_logs/{logId}`:** Immutable audit records written only by Admin Cloud Functions.

*(Note: The legacy `insights` collection is deprecated and never written—all Wardrobe Data & Telemetry is computed deterministically on the client from the user's cached `closet_items`, `outfits`, and `journal_entries`.)*

---

## 4. Composite Indexes (`firestore.indexes.json`)
All 12 production composite indexes:
1. `closet_items`: `(userId ASC, category ASC, createdAt DESC)`
2. `closet_items`: `(userId ASC, createdAt DESC)`
3. `outfits`: `(userId ASC, scheduledDates ARRAY_CONTAINS)`
4. `outfits`: `(userId ASC, isPublicLookbook ASC, createdAt DESC)`
5. `journal_entries`: `(userId ASC, date DESC)`
6. `posts`: `(visibility ASC, createdAt DESC)`
7. `posts`: `(authorId ASC, createdAt DESC)`
8. `posts`: `(authorId ASC, visibility ASC, createdAt DESC)`
9. `follows`: `(followingId ASC, createdAt DESC)`
10. `follows`: `(followerId ASC, createdAt DESC)`
11. `follow_requests`: `(targetId ASC, status ASC, createdAt DESC)`
12. `reports`: `(status ASC, createdAt DESC)`

---

## 5. Security Rules Summary
- **`firestore.rules`:** Enforces authentication, owner isolation, private account subcollection isolation, atomic `@username` regex validation, post visibility rules, mute/ban checks, and strict protection of `role`, `isPremium`, and `status`.
- **`storage.rules`:** Public read for `users/{uid}/profile/{fileName}` (avatars & banners), owner-only read/write for private `users/{uid}/**`, authenticated uploads under `posts/{postId}/{fileName}`, MIME restriction `image/(jpeg|png|webp)`, and 10 MB maximum file size.
