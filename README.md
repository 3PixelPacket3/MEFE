# MEFE — Mindful Wardrobe, 2D Editorial Lookbook Studio & Social Style Platform

> **“Pick the feeling first. Then dress for it.”**

![MEFE Monogram Logo](./public/mefe-logo.jpg)

**MEFE (`v2.3.0`)** is a production-grade, password-protected, 100% cloud-first wardrobe curation, 2D Photorealistic Editorial Lookbook Studio, Alta-style visual calendar, mood journal, and social style community engineered for **Web (Firebase Hosting PWA)**, **Apple App Store (iOS 26 SDK via Capacitor)**, and **Google Play Store (Android 16 API 36 / 16 KB Page Size via Capacitor)** — built with **zero AI/LLM dependencies**.

---

## Production Highlights (v2.3.0)

- **100% Cloud Firestore & Firebase Storage Architecture:**
  - Multi-tab IndexedDB offline persistence (`persistentLocalCache`), WebP media compression (`< 10 MB`), strict HTTP security & CSP headers (`firebase.json`), `.firebaserc` (`mefe-dev` / `mefe-prod`), Firebase App Check (`ReCaptchaEnterpriseProvider`), and `@sentry/react` + native Crashlytics error observability (`MonitoringErrorBoundary`).
  - Zero `localStorage` app-data persistence and zero demo switchers.
- **Executive Role Hierarchy, Immutable Founder Protection & Verified Owner Badges:**
  - `oharajoshua333@gmail.com` is automatically bootstrapped and protected across UI, Cloud Functions, and `firestore.rules` as immutable `Head Admin` + `👑 Owner`.
  - Full executive role tiers (`Head Admin`, `Co-Owner`, `Head of Content`, `Moderator`, `Standard User`) and independent `👑 Owner` + custom role badges (`UserRoleBadges.tsx`) across Profile, Social Feed, Comments, Search, Menu, and Admin Console, managed in **Settings → Team Roles & Owner Tags**.
- **5 Gen-2 Cloud Functions (`functions/src/index.ts`):**
  - `deleteUserAccount` (complete Auth, Firestore, Storage & `@username` purge), `adminSetUserClaims` (+ `moderateContent`), `onNotificationCreated` (APNs/FCM push notifications + stale token pruning), `maintainCounters` (atomic clamped `>= 0` likes/comments/follows/posts counters), and `ogPreview` (dynamic Open Graph social cards for `/p/:postId` and `/u/:username`).
- **Anatomically Mapped, Zero-AI 2D Editorial Lookbook Studio & Alta Calendar:**
  - Scanline-aware cyclorama background cutout (`src/utils/canvasCutout.ts`) with `3.1×` warm-chroma protection and 3×3 Sobel edge barriers — preserving cream wool trousers and beige tops 100% opaque with zero background bleed.
  - Strict `1:2` `object-contain` portrait stage across 5 editorial models (zero head clipping), natural trouser-over-shoe z-ordering (`studioAnchors.ts`), 3 dressing workflows (Tap, Drag-and-Drop from Rail, Direct Stage Drag + Corner Resize + D-Pad + `W-/W+` Fit), Walnut & Gold 3D Opening Closet Doors (`closet_doors.jpg`), and crisp `360×720` transparent WebP calendar composites.
- **Multi-Photo Batch Import, Cold-Start `Explore` Feed, Bug Triage & Branded `/auth/action`:**
  - **Batch Import (Up to 10)** closet photos at once (`BatchImportModal.tsx`) with bulk tags and one-tap Auto Clean Backdrop.
  - Sticky **`Explore`** (pinned `✨ MEFE Editorial Pick` posts) and **`Following`** feed tabs.
  - Structured **Help & Report a Bug** modal (`FeedbackModal.tsx`) writing to `feedback/{ticketId}` with Admin Console **Feedback & Bugs** triage (`Open → In Progress → Resolved`).
  - Custom Warm Cream **`/auth/action`** screen (`AuthActionScreen.tsx`) for Firebase password resets and email verifications.
- **Full Localization (`EN / FR / ES`) & Espresso Dark Mode:** Instant English, Français, and Español switching + WCAG 2.2 AA Warm Cream Light & Espresso Dark themes.
- **2026 Store Packaging:** iOS 26 `PrivacyInfo.xcprivacy` + `Info.plist.template`, Universal Links & Android App Links (`.well-known/`), Android 16 (`targetSdkVersion = 36`) + 16 KB page-size JNI alignment, and App Store Guideline 3.1.1 native IAP guard.

---

## Complete Documentation Suite (`docs/`)

1. [**Complete Technical Architecture & Engineering Reference**](./docs/MEFE-Technical-Architecture-and-Engineering-Reference.md) — Principal-grade deep dive into Pure-Firestore sync, CSP/Hosting rewrites, Gen-2 Cloud Functions, Root Founder security invariants, Zero-AI scanline cutout math, anatomical studio anchors, Sentry/App Check, and 2026 iOS/Android packaging.
2. [**Complete Mechanics, Section Walkthrough & Approvals Guide**](./docs/MEFE-Mechanics-Walkthrough-and-Approvals-Guide.md) — Step-by-step operational guide to every screen, Team Role & Owner Tag assignment, Batch Import, Feedback Triage, Firebase Console setup, and Apple App Store / Google Play review approvals.
3. [**MEFE Architecture Plan**](./docs/MEFE-Architecture-Plan.md) — Executive summary of stack, themes, and system modules.
4. [**MEFE Data Schema & Security Rules**](./docs/MEFE-Data-Schema.md) — Complete Firestore collection schemas, 14 composite indexes, and `firestore.rules` / `storage.rules` specifications.
5. [**MEFE Navigational Breakout**](./docs/MEFE-Navigational-Breakout.md) — Screen-by-screen responsive & foldable navigation blueprint.

---

## Local Development & Verification

```bash
# 1. Install web + Capacitor dependencies
npm install --legacy-peer-deps
cp .env.example .env

# 2. Typecheck & build production bundle
npm run lint
npm run build

# 3. Typecheck & build Gen-2 Cloud Functions
cd functions
npm install
npm run lint
npm run build
```

---

## Production Deployment (Firebase Hosting, Rules, Indexes, Storage & Functions)

```bash
# Apply CORS to Firebase Storage bucket (required for 2D Canvas cutouts)
gsutil cors set cors.json gs://<YOUR_FIREBASE_STORAGE_BUCKET>

# Deploy to Staging (mefe-dev)
firebase use dev
firebase deploy --only firestore:rules,firestore:indexes,storage,functions,hosting

# Deploy to Production (mefe-prod)
firebase use prod
firebase deploy --only firestore:rules,firestore:indexes,storage,functions,hosting
```

---

## Native iOS 26 & Android 16 Store Builds (Ionic Capacitor)

```bash
npm run build
npx cap add ios
npx cap add android
npx cap sync

# Merge ios/App/App/PrivacyInfo.xcprivacy & ios/App/App/Info.plist.template in Xcode:
npx cap open ios

# Merge android/variables.gradle (API 36) & android/app/build.gradle.16kb.template in Android Studio:
npx cap open android
```
