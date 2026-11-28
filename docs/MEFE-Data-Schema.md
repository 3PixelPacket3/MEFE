# MEFE Data Schema & Security Rules Blueprint (v2.0)

This document defines the production Cloud Firestore collections, composite indexes, Firestore Security Rules (`firestore.rules`), and Firebase Storage Security Rules (`storage.rules`) deployed with MEFE v2.0.

---

## 1. `users` Collection
Document ID: `uid` (Matches Firebase Authentication UID)

| Field | Type | Description / Validation |
| --- | --- | --- |
| `uid` | `string` | Unique identifier from Firebase Auth |
| `email` | `string` | User email address |
| `displayName` | `string` | Public profile handle (3–30 characters) |
| `photoURL` | `string` | Profile image URL |
| `bio` | `string` | Short style philosophy bio (max 160 characters) |
| `role` | `string` | `'user' \| 'admin'` (Admin-only write; mirrored in Custom Claims) |
| `isPremium` | `boolean` | Premium entitlement override (Admin-only write) |
| `preferredLanguage` | `string` | `'en' \| 'fr' \| 'es'` |
| `status` | `map` | `{ state: 'active' \| 'muted' \| 'banned', until: string \| null, reason: string }` (Admin-only write) |
| `avatarConfig` | `map` | `{ baseModelId, skinTone, hairStyle, hairColor, canvasScale, customAvatarUrl, biometricConsentAt, deleteSourcePhotosImmediately, stylePreset }` |
| `acceptedGuidelinesAt` | `string \| null` | ISO timestamp of Community Guidelines / EULA acceptance |
| `followersCount` | `number` | Counter cache |
| `followingCount` | `number` | Counter cache |
| `createdAt` | `string` | ISO timestamp on creation |
| `updatedAt` | `string` | ISO timestamp on last modification |

---

## 2. `closet_items` Collection
Document ID: `itemId`

| Field | Type | Description / Validation |
| --- | --- | --- |
| `itemId` | `string` | Unique identifier |
| `userId` | `string` | Owner reference (`users.uid`) |
| `name` | `string` | Garment title (e.g., `"Vintage Terracotta Tailored Blazer"`) |
| `imageUrl` | `string` | Firebase Storage download URL (WebP, max 1400px, 0.82 quality) |
| `storagePath` | `string \| null` | Storage object path for cleanup on edit/delete (`users/{uid}/closet/...`) |
| `transparentPngUrl` | `string \| null` | Transparent PNG cutout URL for Avatar Studio layering |
| `transparentStoragePath` | `string \| null` | Storage path for cutout PNG cleanup |
| `category` | `string` | `'tops' \| 'bottoms' \| 'dresses' \| 'outerwear' \| 'shoes' \| 'accessories'` |
| `colors` | `array<string>` | Normalized lowercase colors |
| `useCases` | `array<string>` | Context tags (`['work', 'dinner', 'casual']`) |
| `emotionalTags` | `array<string>` | Feeling tags (`['confident', 'grounded', 'poised']`) |
| `brand` | `string?` | Optional garment brand |
| `purchasePrice` | `number \| null` | Optional purchase price for cost-per-wear tracking |
| `wearCount` | `number` | Incremented when logged in Mood Journal |
| `lastWornAt` | `string \| null` | ISO timestamp of last logged wear |
| `searchKeywords` | `array<string>` | Pre-tokenized search keywords |
| `createdAt` / `updatedAt` | `string` | ISO timestamps |

---

## 3. `outfits` Collection
Document ID: `outfitId`

| Field | Type | Description / Validation |
| --- | --- | --- |
| `outfitId` | `string` | Unique identifier |
| `userId` | `string` | Owner reference |
| `name` | `string` | Outfit name |
| `itemIds` | `array<string>` | Referenced `closet_items.itemId` values |
| `moodTarget` | `string` | Target feeling / emotional intention |
| `scheduledDates` | `array<string>` | Calendar dates formatted `YYYY-MM-DD` (indexed with `ARRAY_CONTAINS`) |
| `avatarCanvasState` | `map` | Per-item `{ x, y, zIndex, scale }` placement metadata |
| `previewImageUrl` | `string \| null` | Tall `360×720` WebP dressed-avatar snapshot URL |
| `previewStoragePath` | `string \| null` | Storage path (`users/{uid}/outfits/...`) |
| `aiTryOnUrl` | `string \| null` | Optional AI Try-On rendered full-body URL |
| `createdAt` / `updatedAt` | `string` | ISO timestamps |

---

## 4. `journal_entries` Collection
Document ID: `${userId}_${YYYY-MM-DD}`

| Field | Type | Description |
| --- | --- | --- |
| `journalId` | `string` | Composite daily identifier |
| `userId` | `string` | Owner reference |
| `date` | `string` | Canonical local date (`YYYY-MM-DD`) |
| `moodScore` | `number` | Integer `1` to `10` |
| `emotionsLogged` | `array<string>` | Selected feeling chips |
| `outfitId` | `string \| null` | Auto-suggested or user-chosen outfit reference |
| `wornItemIds` | `array<string>` | Copied item IDs for fast telemetry aggregation |
| `entryText` | `string` | Reflective journal notes |
| `sentimentScore` | `number \| null` | Normalized `-1.0` to `1.0` score from Cloud Functions |
| `aiProcessed` | `boolean` | Processing flag |
| `createdAt` / `updatedAt` | `string` | ISO timestamps |

---

## 5. `insights` Collection
Document ID: `insightId` (Owner read-only; written solely by `generateInsights` Cloud Function)

Fields: `insightId`, `userId`, `period`, `startDate`, `endDate`, `powerColor`, `topOutfitId`, `categoryCorrelations`, `aiNarrativeSummary`, `actionableTip`, `generatedAt`.

---

## 6. `posts` Collection & Subcollections
Document ID: `postId`
- Fields: `postId`, `authorId`, `authorDisplayName`, `authorPhotoURL`, `mediaUrl`, `mediaStoragePath`, `caption` (max 500 chars), `outfitId`, `taggedItemCount`, `likeCount`, `commentCount`, `createdAt`.
- Subcollection `posts/{postId}/likes/{userId}`: `{ userId, createdAt }`.
- Subcollection `posts/{postId}/comments/{commentId}`: `{ commentId, authorId, authorDisplayName, authorPhotoURL, text (max 280 chars), createdAt }`.

---

## 7. `retailers`, `reports`, `blocks`, `similar_product_cache`, and `admin_audit_logs`
- **`retailers/{retailerId}`:** Structured JSON partner store configs (`name`, `logoUrl`, `searchUrlTemplate`, `affiliateId`, `isActive`, `priorityOrder`, `updatedAt`). Public read for authenticated users; Admin write only.
- **`reports/{reportId}`:** UGC and AI output safety reports (`reporterId`, `targetType`: `'post' | 'comment' | 'ai_output'`, `targetId`, `reason`, `status`, `createdAt`). Authenticated users can create; Admins review/update.
- **`blocks/{blockerId_blockedUserId}`:** Owner-scoped blocked user pairs for instant Social Feed filtering.
- **`similar_product_cache/{cacheKey}`:** 24-hour cached retail search results written exclusively by `findSimilarProducts` Cloud Function.
- **`admin_audit_logs/{logId}`:** Immutable audit records written only by Admin Cloud Functions; Admin read-only.

---

## 8. Composite Indexes (`firestore.indexes.json`)
- `closet_items`: `(userId ASC, category ASC, createdAt DESC)` and `(userId ASC, createdAt DESC)`
- `outfits`: `(userId ASC, scheduledDates ARRAY_CONTAINS)` and `(userId ASC, createdAt DESC)`
- `journal_entries`: `(userId ASC, date DESC)`
- `insights`: `(userId ASC, generatedAt DESC)`
- `posts`: `(createdAt DESC)`
- `reports`: `(status ASC, createdAt DESC)`
- `blocks`: `(blockerId ASC, createdAt DESC)`

---

## 9. Security Rules Summary
- **`firestore.rules`:** Enforces authentication, owner isolation, non-banned/non-muted checks, strict caption/comment length validation, and blocks non-admin clients from altering `role`, `isPremium`, `status`, or `permissions` on `users/{userId}`.
- **`storage.rules`:** Enforces owner-only reads/writes under `users/{uid}/**`, authenticated uploads under `posts/{postId}/**`, MIME restriction `image/(jpeg|png|webp)`, and 10 MB maximum file size.
