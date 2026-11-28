# MEFE Architecture Plan (Updated for v2.3 Production Launch)

> For the exhaustive Principal-level deep dive, see [MEFE Technical Architecture & Engineering Reference](./MEFE-Technical-Architecture-and-Engineering-Reference.md) and [MEFE Mechanics, Section Walkthrough & Approvals Guide](./MEFE-Mechanics-Walkthrough-and-Approvals-Guide.md).

## 1. Core Technology Stack
- **Frontend Framework:** React 19 + TypeScript + Vite 8 + Tailwind CSS v4 (`base: '/'` for Firebase Hosting CDN and native Ionic Capacitor iOS/Android shells).
- **100% Cloud-First Firebase Architecture (Zero `localStorage` App-Data Persistence):**
  - **Firebase Authentication:** Strict password-protected gate supporting Email/Password (5-rule strength enforcement + email verification), Google Sign-In, Sign in with Apple, and a custom branded `/auth/action` security screen (`AuthActionScreen.tsx`).
  - **Cloud Firestore:** Multi-tab IndexedDB offline persistence (`persistentLocalCache({ tabManager: persistentMultipleTabManager() })`) paired with real-time `onSnapshot` subscriptions and a volatile in-memory state mirror in `src/services/storageService.ts`.
  - **Firebase Storage:** WebP-compressed uploads (`<= 1400px`, `< 10 MB`) with `cors.json` configured for cross-origin HTML5 Canvas pixel cutouts.
  - **5 Gen-2 Cloud Functions (`functions/src/index.ts`, Node 22, Zero-AI):**
    1. `deleteUserAccount` — Complete Auth + Firestore + Storage + `@username` erasure.
    2. `adminSetUserClaims` (+ `moderateContent`) — Executive role & Owner Tag claims sync with Root Founder protection.
    3. `onNotificationCreated` — APNs/FCM push fan-out respecting user notification settings + stale token pruning.
    4. `maintainCounters` (`onPostLikeWritten`, `onPostCommentWritten`, `onFollowWritten`, `onPostWritten`) — Atomic clamped (`>= 0`) social counters.
    5. `ogPreview` — Dynamic Open Graph link previews for `/p/:postId` and `/u/:username` via Firebase Hosting rewrites.
- **Observability & Attestation:** `@sentry/react` + native Crashlytics bridge (`src/lib/monitoring.ts`, `MonitoringErrorBoundary`) and Firebase App Check (`ReCaptchaEnterpriseProvider` in `src/lib/firebase.ts`).
- **Zero-AI Deterministic Engine:** Zero LLM/ML SDKs anywhere in client or backend. All background cutouts, anatomical garment mapping, wardrobe telemetry, cost-per-wear, daily streaks, and retail search links run deterministically.

---

## 2. Executive Governance & Brand Design System
- **Executive Role Hierarchy & Verified Owner Badges:**
  - `oharajoshua333@gmail.com` is automatically bootstrapped and protected across UI, Cloud Functions, and `firestore.rules` as immutable `head_admin` + `ownerTag: true`.
  - Supports `head_admin`, `co_owner`, `head_of_content`, `moderator`, and `user`, plus independent `ownerTag` (`👑 Owner`) and `customRoleBadge` pills (`UserRoleBadges.tsx`) rendered across Profile, Social Feed, Comments, Search, Menu, and Admin Console, managed in **Settings → Team Roles & Owner Tags** (`RoleManagementSection.tsx`).
- **WCAG 2.2 AA Light & Espresso Dark Themes:**
  - **Warm Cream Light:** `#FAF7F2` canvas, `#FFFFFF` cards, `#F3EDE3` surfaces, `#3C2F2F` cocoa text, `#B84A34` primary terracotta, `#C5A059` champagne gold.
  - **Espresso Dark (`[data-theme="dark"]`):** `#1B1615` canvas, `#26201E` cards, `#312926` surfaces, `#F7F2EB` text, `#C85740` terracotta, `#D4B06A` gold.
- **Full Localization (`EN / FR / ES`):** Instant switching across English, Français, and Español from Auth Gate, Menu, or Settings.

---

## 3. Core Product Modules (v2.3)
- **Explore & Following Social Feed (`SocialFeedScreen.tsx`):** Cold-start `Explore` tab with pinned `✨ MEFE Editorial Pick` posts (`isEditorialFeatured`), `Following` tab, `/p/:postId` shareable permalinks, Tagged Wardrobe Pieces drawer, and UGC Report/Mute/Block controls.
- **My Closet & Multi-Photo Batch Import (`ClosetScreen.tsx`, `BatchImportModal.tsx`):** Single-item studio editor plus **Batch Import (Up to 10)** with bulk defaults, quick category/cut/color chips, one-tap Auto Clean Backdrop, and atomic `writeBatch` cloud upload.
- **Anatomically Mapped 2D Editorial Avatar Studio & Alta Calendar (`OutfitBuilder.tsx`, `OutfitCalendar.tsx`, `canvasCutout.ts`, `studioAnchors.ts`):**
  - Scanline-aware cyclorama cutout with `3.1×` warm-chroma protection (preserving cream wool & beige garments 100% opaque) + 3×3 Sobel edge barriers.
  - Strict `1:2` `object-contain` framing across all 5 studio models (zero head clipping), natural trouser-over-shoe z-index layering, drag-and-drop from rail, direct stage drag + corner resize + nudge D-pad + `W-/W+` width fit, and `360×720` transparent WebP export onto tall monthly calendar cells.
- **In-App Bug & Feedback Triage (`FeedbackModal.tsx`, `AdminDashboardModal.tsx`):** Members submit diagnostic tickets (`feedback/{ticketId}`) from Settings; staff triage `Open → In Progress → Resolved` inside Admin Console's **Feedback & Bugs** tab.
- **2026 Store Packaging:** Capacitor 6+ native bridges (`src/utils/platform.ts`), iOS 26 `PrivacyInfo.xcprivacy` & Universal Links, Android 16 (`targetSdkVersion = 36`) & 16 KB page-size JNI alignment, and App Store Guideline 3.1.1 native IAP guard (`subscriptionService.ts`).
