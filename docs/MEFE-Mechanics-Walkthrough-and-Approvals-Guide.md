# MEFE — Complete Mechanics, Section Walkthrough & Approvals Guide (v2.3 Production)

> **Document Classification:** Product Mechanics, Executive Operations & Store Approvals Playbook  
> **Application Version:** `2.3.0`  
> **Primary Founder & Immutable Root Admin:** `oharajoshua333@gmail.com`

---

## Table of Contents
1. [Authentication, Custom `/auth/action` Links & 3-Step Onboarding](#1-authentication-custom-authaction-links--3-step-onboarding)
2. [Executive Role Hierarchy, Owner Badges & Team Role Assignment](#2-executive-role-hierarchy-owner-badges--team-role-assignment)
3. [Section-by-Section Functional Mechanics Walkthrough](#3-section-by-section-functional-mechanics-walkthrough)
   - [3.1 Social Feed (`Explore` & `Following`, Editorial Picks & Permalinks)](#31-social-feed-explore--following-editorial-picks--permalinks)
   - [3.2 My Closet (Single Capture, Batch Import up to 10 & Cutout Editor)](#32-my-closet-single-capture-batch-import-up-to-10--cutout-editor)
   - [3.3 2D Editorial Avatar Studio & Alta-Style Visual Calendar](#33-2d-editorial-avatar-studio--alta-style-visual-calendar)
   - [3.4 Mood Journal & Deterministic Wardrobe Insights](#34-mood-journal--deterministic-wardrobe-insights)
   - [3.5 Social Profiles (`/u/:username`), Private Accounts, Search & Notifications](#35-social-profiles-uusername-private-accounts-search--notifications)
   - [3.6 Settings (6 Sections, Espresso Dark Mode, EN/FR/ES & Bug Reporting)](#36-settings-6-sections-espresso-dark-mode-enfres--bug-reporting)
   - [3.7 Admin Console (Users, Team Roles, Feedback & Bugs Triage, Moderation & Retailers)](#37-admin-console-users-team-roles-feedback--bugs-triage-moderation--retailers)
4. [External Cloud Provisioning & Console Approvals Checklist](#4-external-cloud-provisioning--console-approvals-checklist)
5. [Apple App Store Review & Approval Guide (iOS 26 SDK)](#5-apple-app-store-review--approval-guide-ios-26-sdk)
6. [Google Play Store Review & Approval Guide (Android 16 API 36 / 16 KB)](#6-google-play-store-review--approval-guide-android-16-api-36--16-kb)

---

## 1. Authentication, Custom `/auth/action` Links & 3-Step Onboarding

### 1.1 Strict Unauthenticated Gate (`src/components/auth/AuthScreen.tsx`)
- Unauthenticated visitors never see placeholder data or demo switchers. They land on the branded Warm Cream MEFE **Sign In / Create Account** gate with:
  - **Language Selector (`EN / FR / ES`):** Switches UI copy prior to sign-in and carries the chosen language into the new user's profile.
  - **Email & Password:** Enforces a live 5-rule strength meter (8+ chars, uppercase, lowercase, digit, symbol).
  - **Federated OAuth:** **Continue with Google** and **Sign in with Apple** (mandatory for iOS App Store Guideline 4.8).
  - **Standalone Public Compliance Pages:** Direct footer links to `/privacy`, `/terms`, `/community-guidelines`, and `/delete-account` accessible without logging in.

### 1.2 Custom Branded `/auth/action` Security Handler (`src/components/auth/AuthActionScreen.tsx`)
When Firebase sends a password-reset or email-verification email configured with Action URL `https://mefe.app/auth/action`:
- **`mode=resetPassword&oobCode=...`:** Verifies the one-time code via `verifyPasswordResetCode`, displays the target account email, validates the new password against MEFE's 5-rule strength meter, calls `confirmPasswordReset`, and transitions directly back to MEFE Sign-In.
- **`mode=verifyEmail&oobCode=...`:** Applies the verification code via `applyActionCode`, marks the email verified, and provides a one-tap **Continue to MEFE** button.
- Expired or tampered codes display a clear Warm Cream recovery state rather than a generic Google error page.

### 1.3 First-Time 3-Step Onboarding (`src/components/onboarding/OnboardingFlow.tsx`)
 gated by `user.onboardingCompleted === false`:
1. **Step 1 — Identity & Style Vibes:** Claim a globally unique `@username` (`3–24` chars, `[a-z0-9_.]`, checked live against `usernames/{handle}`), confirm Display Name, optionally upload/crop a `1:1` avatar, and choose `3–6` Style Vibes (`#minimalist`, `#earthy`, `#tailored`, etc.).
2. **Step 2 — First Wardrobe Piece (Optional):** Snap or upload a first garment (or click **Skip for now**).
3. **Step 3 — Privacy & Daily Intention Ritual:** Choose **Public** vs. **Private Account** (requires follow approval) and set the **Daily Mood Check-In Reminder** time.

---

## 2. Executive Role Hierarchy, Owner Badges & Team Role Assignment

### 2.1 Automatic Founder Bootstrap (`oharajoshua333@gmail.com`)
The moment `oharajoshua333@gmail.com` creates an account or signs in via Email, Google, or Apple:
- MEFE automatically assigns:
  - `staffRole: 'head_admin'`
  - `role: 'admin'`
  - `ownerTag: true`
  - `isPremium: true`
- No manual database edit or CLI script is required to bootstrap the founder account.
- No other administrator can ever demote, remove the Owner Tag from, mute, or ban `oharajoshua333@gmail.com`.

### 2.2 How to Assign Co-Owner, Head Admin, Head of Content, Moderator & Owner Tags
 Authorized actors: **`oharajoshua333@gmail.com`**, any **`Head Admin`**, or any **`Co-Owner`**.
1. Open **Settings** (via Avatar menu or **Menu → Settings**) and select the **Team Roles & Owner Tags** tab (or open **Menu → Admin Console → Team & Owner Tags**).
2. Search for the team member by `@username`, display name, or email address and click their card.
3. Select their **Executive Role**:
   - **Head Admin:** Full platform governance + can manage team roles & Owner Tags.
   - **Co-Owner:** Executive governance + can manage team roles & Owner Tags.
   - **Head of Content:** Can pin `Feature on Explore` editorial posts, manage partner stores, and moderate reports.
   - **Moderator:** Can resolve community reports, mute accounts, and triage Feedback & Bugs tickets.
   - **Standard User:** Removes staff privileges.
4. Toggle **Verified Owner Badge (`👑 Owner`)** ON or OFF (independent of staff role—for example, a Co-Owner can display both `👑 Owner` and `Co-Owner`).
5. Optionally enter or click a **Custom Role Pill** preset (`Owner`, `Co-Owner`, `Head Admin`, `Head of Content`, `Moderator`, up to 24 chars).
6. Click **Save Role & Claims** → Invokes `adminSetUserClaims` (syncing Firebase Auth Custom Claims + `users/{uid}` + `admin_audit_logs`) and updates badges across the entire app immediately.

---

## 3. Section-by-Section Functional Mechanics Walkthrough

### 3.1 Social Feed (`Explore` & `Following`, Editorial Picks & Permalinks)
- **Sticky Segmented Feed Bar:**
  - **`Explore` (Default on Cold Start):** Displays public community looks (`visibility === 'everyone'`). Posts marked `isEditorialFeatured === true` appear pinned at the top with a dark-cocoa & gold **`✨ MEFE Editorial Pick`** banner so brand-new users with zero follows immediately experience a rich editorial feed.
  - **`Following`:** Filters strictly to accounts the signed-in user follows (plus their own posts).
- **Sharing a Look (`+ Share Look`):**
  - First-time posters accept the **MEFE Community Guidelines** modal (`acceptedGuidelinesAt` saved to profile).
  - Choose **Take Photo**, **Camera Roll**, or **Saved Outfit** (auto-attaching tagged closet piece snapshots), pick visibility (`Everyone`, `Followers`, `Only Me`), and write a caption (`<= 500` chars).
  - Staff (`Owner`, `Head Admin`, `Co-Owner`, `Head of Content`) see a **`Feature on Explore`** toggle when visibility is `Everyone`.
- **Dynamic Link Sharing (`/p/:postId`):**
  - Opening `••• → Share / Copy Link` invokes the native OS Share Sheet (on iOS/Android/mobile browsers) or copies `https://mefe.app/p/{postId}`. When pasted into iMessage, WhatsApp, Instagram DMs, Slack, Discord, or X, the `ogPreview` Cloud Function serves the look's photo, caption, and `@username` preview card.

### 3.2 My Closet (Single Capture, Batch Import up to 10 & Cutout Editor)
- **`+ Add New Item`:** Single-garment studio modal with Camera / Camera Roll, interactive **Cutout Editor** (`Auto Clean Backdrop`, `Magic Wand Tap`, `Soft Eraser`, `Restore Brush`, `Undo/Redo`), 6 categories, 20 `garmentCut` silhouettes, brand, purchase price & currency, color tags, use-cases, and emotional vibe tags.
- **`Batch Import (Up to 10)` (`src/components/closet/BatchImportModal.tsx`):**
  - Select up to **10 garment photos** at once from native multi-photo picker (`Camera.pickImages`) or desktop/mobile multi-file selector.
  - Set **Bulk Defaults** (Season/Occasion & Emotional Vibe) applied across the queue, or tap each thumbnail card to set its exact Name, Category, Silhouette Cut, and Primary Color chip.
  - Click **Auto Clean All Backdrops** (or clean per item) to generate crisp transparent cutouts using MEFE's warm-chroma-protected pure-canvas remover.
  - Click **Import All X Pieces** to compress, upload to Firebase Storage, and commit all items atomically via Firestore `writeBatch` with a live progress bar.

### 3.3 2D Editorial Avatar Studio & Alta-Style Visual Calendar
- **3D Opening Walnut & Gold Closet Doors (`ClosetDoorsIntro.tsx`):**
  - Splits `public/assets/studio2d/closet_doors.jpg` down the exact 50% vertical seam and swings open in 3D perspective (`rotateY(±105deg)`) once per session (skipped automatically when **Reduced Motion** is enabled; replayable anytime via the **Doors** button in the Studio header).
- **Avatar Personalization (`Personalize` button):**
  - **Mode A — MEFE Editorial Models:** Switch instantly among 5 real studio bodies (`Feminine Regular`, `Feminine Curvy`, `Feminine Petite`, `Masculine Regular`, `Masculine Athletic`), with an optional Zero-AI feathered oval **Face Swap** (`X`, `Y`, `Scale`, `Rotation`, `Brightness`, `Warmth`).
  - **Mode B — My Full-Body Photo:** Upload a standing photo with head/waist/feet alignment guides and remove the background in the Cutout Editor.
- **3 Ways to Dress & Fit Garments on the `1:2` Stage:**
  1. **Tap / Click** any Closet card (or toggle **Try Starter Pieces** to test the Terracotta Linen Blazer, 100% opaque Cream Wide-Leg Trousers, and Espresso Penny Loafers).
  2. **Drag-and-Drop** any garment card directly from the Digital Wardrobe Rail onto the model stage.
  3. **Fine-Tune Fit on Stage:** Drag garments directly with finger/mouse, drag the **bottom-right corner resize handle**, or use the **Precision Fit Bar** (directional nudge D-pad, `W- / W+` horizontal width fit, Zoom `+/-`, `Forward / Behind` z-index layering, `Snap` anatomical reset, and `Remove`).
- **Save & Schedule (`OutfitCalendar.tsx`):**
  - Composites a crisp `360×720` transparent WebP figure (without the plaster stage backdrop) so the dressed silhouette floats cleanly inside tall `aspect-[1/2.1]` Alta-style monthly calendar cells, updating the user's **Daily Streak** counter.

### 3.4 Mood Journal & Deterministic Wardrobe Insights
- **Mood Journal (`MoodJournalScreen.tsx`):** Log a `1–10` mood score, select emotional tags, auto-link today's scheduled outfit (incrementing `wearCount` and `lastWornAt` on every worn piece), and record reflection notes.
- **Wardrobe Insights (`InsightsScreen.tsx`):**
  - Displays a clean **`X / 3 Check-Ins`** calibration progress bar until 3 journal entries exist (preventing misleading single-day percentages).
  - Once unlocked, computes 100% real telemetry: Total Logged Wears, High-Alignment Days (`>= 7/10`), Average Cost-Per-Wear (`purchasePrice / wearCount`), Unworn 30+ Day Closet Pieces, Top Mood-Boosting Outfit, Recharts Category Alignment Bar Chart, and Color Palette Mood Breakdown.

### 3.5 Social Profiles (`/u/:username`), Private Accounts, Search & Notifications
- **Profile Header (`ProfileScreen.tsx`):** `3:1` cropped cover banner, `1:1` cropped avatar, Display Name + **`👑 Owner` / Executive Role Badges**, `@username` + **Share Profile** (`/u/:username`), Pronouns, Bio (`<= 200`), Location, HTTPS Website, Style Vibes, and live Posts / Followers / Following counters.
- **Daily MEFE Philosophy Card:** Own profile displays a localized inspirational fashion quote with **Shuffle**, **Pin**, and **Dress for this feeling →** (launching Outfit Studio pre-seeded with that intention).
- **Private Accounts & Follow Requests:** If `Private Account` is enabled, non-followers see a locked state; tapping **Follow** creates a pending `follow_requests/{requesterId}_{targetId}` record that the owner can **Accept** or **Decline** inline inside the **Notifications Bell Drawer**.

### 3.6 Settings (6 Sections, Espresso Dark Mode, EN/FR/ES & Bug Reporting)
1. **Account & Security:** Email verification status + Resend button, linked providers, re-authenticated **Change Email** & **Change Password**, **Sign Out**, and re-authenticated **Permanent Account Deletion** (typing `DELETE` → triggers `deleteUserAccount` Cloud Function).
2. **Team Roles & Owner Tags:** Visible strictly to `oharajoshua333@gmail.com`, `Head Admin`, and `Co-Owner`.
3. **Profile & Appearance:** Theme switcher (**Warm Cream Light**, **Espresso Dark**, **System**), Language (**English**, **Français**, **Español**), Default Currency (`USD`, `EUR`, `GBP`, `CAD`), and **Reduced Motion**.
4. **Privacy & Safety:** Private Account toggle, Default Post Visibility, Comment Permissions, Discoverable by `@username`, Show Daily Streak, and **Blocked / Muted Accounts** management.
5. **Notifications & Reminders:** Daily Mood & Night-Before Outfit reminder times + granular APNs/FCM push toggles (`Likes`, `Comments`, `New Followers`, `Follow Requests`, `@Mentions`).
6. **Data, Membership & Legal:** Membership status (with App Store Guideline 3.1.1 native guard & Restore Purchases hook), **Export My Data (JSON)**, **Help & Report a Bug** (`FeedbackModal` capturing category, message, optional screenshot, platform, appVersion, viewport, and route), **Patch Notes (`v2.3.0`)**, and Legal policies.

### 3.7 Admin Console (Users, Team Roles, Feedback & Bugs Triage, Moderation & Retailers)
Accessible from **Menu → Admin Console** for staff roles (`head_admin`, `co_owner`, `head_of_content`, `moderator`):
- **Users:** Search accounts, inspect `👑 Owner` & staff badges, grant/revoke Admin or Premium Override, trigger password-reset emails, or Mute (7d) / Ban accounts (with confirmation dialog and Root Founder lock).
- **Team & Owner Tags:** Embedded executive role & Owner Tag manager (for Founder / Head Admin / Co-Owner).
- **Feedback & Bugs:** Filter member tickets (`All`, `Open`, `In Progress`, `Resolved`), inspect diagnostic metadata (`platform`, `appVersion`, `viewport`, `route`) and attached WebP screenshots, save internal `adminNotes`, and transition ticket status cleanly.
- **Moderation:** Review user-submitted content/account reports (`Action Taken`, `Reviewed`, `Dismiss`).
- **Partner Stores:** Add/remove HTTPS-validated affiliate search templates powering the **Shop Similar** drawer.
- **Audit Logs:** Immutable chronological ledger of all administrative actions.

---

## 4. External Cloud Provisioning & Console Approvals Checklist

Before switching `.env` to `mefe-prod`, complete these one-time console approvals:
1. **Firebase Project Upgrade:** Set `mefe-prod` to the **Blaze (Pay-as-you-go)** plan (required by Firebase Cloud Functions Gen 2 / Cloud Build / Artifact Registry).
2. **Firebase Authentication → Sign-in Methods:**
   - Enable **Email/Password**.
   - Enable **Google** (configure Support Email and authorized domains `mefe.app`, `mefe-prod.web.app`).
   - Enable **Apple** (enter Apple Services ID, Apple Team ID, Key ID, and `.p8` private key; register `https://mefe-prod.firebaseapp.com/__/auth/handler` in Apple Developer Portal).
   - Under **Templates → Action URL**, set custom URL to `https://mefe.app/auth/action` so password-reset and verification emails open MEFE's branded `AuthActionScreen`.
3. **Firebase App Check:**
   - Register **Web** with **reCAPTCHA Enterprise** (copy site key to `VITE_RECAPTCHA_ENTERPRISE_SITE_KEY`).
   - Register **iOS** with **App Attest** (plus DeviceCheck fallback).
   - Register **Android** with **Play Integrity**.
4. **Firebase Cloud Messaging (Push Notifications):**
   - Upload your Apple **APNs Authentication Key (`.p8`)** under *Project Settings → Cloud Messaging → Apple app configuration* so `onNotificationCreated` delivers native iOS push notifications.

---

## 5. Apple App Store Review & Approval Guide (iOS 26 SDK)

MEFE v2.3 satisfies every high-scrutiny Apple App Review guideline out of the box:
- **Guideline 4.8 (Sign in with Apple):** Offered with equal visual prominence alongside Google Sign-In on `AuthScreen.tsx`.
- **Guideline 5.1.1(v) (Account Deletion):** In-app permanent deletion (`Settings → Account & Security → Delete Account`) invokes `deleteUserAccount` to erase Auth, Firestore, and Storage records immediately without requiring email/support contact.
- **Guideline 1.2 (User-Generated Content Safety):** First-post Community Guidelines acceptance gate, Report button on every post/comment/profile, instant Block & Mute (immediately hiding blocked users' content), and 24-hour staff moderation queue in Admin Console.
- **Guideline 3.1.1 (In-App Purchase):** `subscriptionService.canShowExternalUpgradeUi()` suppresses any external web upgrade links inside the iOS Capacitor binary. Keep `VITE_NATIVE_IAP_ENABLED=false` until RevenueCat StoreKit 2 products are approved in App Store Connect.
- **Privacy Manifest (`PrivacyInfo.xcprivacy`):** Included at `ios/App/App/PrivacyInfo.xcprivacy` with exact Required Reason API declarations (`CA92.1`, `C617.1`, `35F9.1`, `E174.1`).
- **App Review Notes Recommendation:** Provide Apple Review with a dedicated test account (e.g., `reviewer@mefe.app` + strong password) and note where Closet Batch Import, 2D Avatar Studio, Social Report/Block, and Settings → Delete Account are located.

---

## 6. Google Play Store Review & Approval Guide (Android 16 API 36 / 16 KB)

- **Target API Level 36 (Android 16):** Configured in `android/variables.gradle` (`compileSdkVersion = 36`, `targetSdkVersion = 36`).
- **Mandatory 16 KB Page Size Alignment:** Configured in `android/app/build.gradle.16kb.template` (`-Wl,-z,max-page-size=16384` and `jniLibs.useLegacyPackaging = false`). Verify the release `.aab` with Android Studio's APK Analyzer (`zipalign -c -P 16 -v 4`).
- **Web + In-App Account Deletion Policy:** Play Console requires both an in-app deletion path (`Settings → Account & Security → Delete Account`) AND a public web deletion URL (`https://mefe.app/delete-account` — implemented in `PublicCompliancePage.tsx`).
- **Digital Asset Links (`public/.well-known/assetlinks.json`):** Replace `REPLACE_WITH_PLAY_APP_SIGNING_SHA256_FINGERPRINT` with the SHA-256 certificate fingerprint from *Play Console → Setup → App signing* before deploying Hosting so `/p/*` and `/u/*` links open natively on Android.


---

## 7. Final Production Launch & Store Review Audit Matrix (v2.3.1)

| Checklist Area | Item | Implementation Status | Details / Operational Action |
| --- | --- | --- | --- |
| **1. Deployment & Deep Links** | Apple Universal Links (`apple-app-site-association`) | **Implemented in Repo & Live Hosting** | `public/.well-known/apple-app-site-association` includes `APPLE_TEAM_ID.app.mefe.wardrobe` and paths `["/p/*", "/u/*", "/auth/action", "/auth/action/*"]` served with `Content-Type: application/json` via `firebase.json`. Replace `APPLE_TEAM_ID` with your 10-char Apple Developer Team ID prior to App Store Connect submission. |
| **1. Deployment & Deep Links** | Custom SMTP / Email Sender (`noreply@mefe.app`) | **Code Ready + Console DNS Action** | `src/lib/firebase.ts` passes `ActionCodeSettings` (`url: "${origin}/auth/action"`) automatically on verification & reset emails. In **Firebase Console → Authentication → Templates → SMTP Settings**, configure custom SMTP (`noreply@mefe.app`) with verified `SPF`, `DKIM`, and `DMARC` DNS TXT records so emails bypass spam filters. |
| **1. Deployment & Deep Links** | Production Source Maps & GCP Budget Alerts | **Implemented in Build & Hosting** | `vite.config.ts` emits `'hidden'` sourcemaps only when `SENTRY_AUTH_TOKEN` is set; `scripts/finalizeBuild.mjs` strips all `.map` files from `dist/` post-build AND `firebase.json` ignores `**/*.map`. Set billing alert via `gcloud billing budgets create` in Google Cloud Console. |
| **2. Store Review Traps** | Apple Age Rating (`13+` / `16+`, NOT `4+`) | **Documented Requirement** | Because `SocialFeedScreen` supports user-generated outfit photos and comments, select **`13+` or `16+`** (declaring Infrequent/Mild UGC & Social Networking) in App Store Connect — never `4+` (which triggers automatic Guideline 1.2 rejection). |
| **2. Store Review Traps** | SDK Privacy Disclosures (Sentry, Crashlytics & App Check) | **Implemented in `PrivacyInfo.xcprivacy`** | `ios/App/App/PrivacyInfo.xcprivacy` explicitly declares `CrashData`, `PerformanceData`, and `DeviceID` (non-tracking, `AppFunctionality`) alongside `EmailAddress`, `UserID`, and `PhotosorVideos`. Mirror these exact disclosures in **App Store Connect → App Privacy** and **Google Play Console → Data Safety**. |
| **2. Store Review Traps** | Android 16 KB Native Library Check | **Configured in Gradle Template** | `android/app/build.gradle.16kb.template` sets `-Wl,-z,max-page-size=16384` and `jniLibs.useLegacyPackaging = false`. Verify release bundle before upload: `zipalign -c -P 16 -v 4 app-release.aab`. |
| **2. Store Review Traps** | Google Play 14-Day Closed Test & EU DSA Trader Status | **Documented Operational Gate** | Personal Google Play Developer accounts created after Nov 2023 must run a **14-day closed test with >=12 opted-in testers** before Production unlocks. Complete **EU Digital Services Act (DSA) Trader** verification in both App Store Connect & Play Console for EU distribution. |
| **3. Security & Storage Hygiene** | Prevent Blocked Users from Commenting/Liking | **Implemented in `firestore.rules` & Client** | `firestore.rules` (`posts/{postId}/comments` & `likes`) enforces `!exists(/databases/$(database)/documents/users/$(get(...posts/$(postId)).data.authorId)/blocks/$(request.auth.uid))`, mirrored in `storageService.ts`. |
| **3. Security & Storage Hygiene** | Orphaned Storage File Cleanup on Delete / Replace | **Implemented Across All Collections** | `deleteStorageFileByPath` (`src/utils/imageUtils.ts`) deletes Storage blobs on `deleteClosetItem`, `deleteOutfit`, `deletePost`, `ProfileScreen` avatar/cover replacement, and `AvatarPersonalizeModal` face/body replacement. |
| **3. Security & Storage Hygiene** | Root Founder UID Anchor (`VITE_ROOT_FOUNDER_UID`) | **Implemented in Client & Cloud Functions** | `isRootFounderIdentity(email, uid)` (`src/types/index.ts` & `functions/src/index.ts`) anchors Founder immutability by both `oharajoshua333@gmail.com` AND `ROOT_FOUNDER_UID` so Apple *"Hide My Email"* relay logins remain protected. |
| **4. Mobile & Foldable QoL** | Studio Drag vs. OS Edge-Swipe Conflict | **Implemented in `OutfitBuilder.tsx`** | Added `px-6 sm:px-0` (`>= 24px` mobile edge gutter) around the `1:2` stage + `touch-action: none` on stage and garment layers. |
| **4. Mobile & Foldable QoL** | Interactive Pan/Zoom Crop on Profile & Cover | **Implemented in `ImageCropModal.tsx`** | Full touchscreen two-finger pinch-to-zoom, 2D horizontal/vertical drag framing, mouse-wheel zoom, and synchronized sliders. |
| **4. Mobile & Foldable QoL** | Unsaved Work Guard, Pull-to-Refresh & Offline Pill | **Implemented Across App** | Branded *Discard unsaved work?* guard modal in `App.tsx` for `OutfitBuilder` & `MoodJournalScreen` + `beforeunload`; touch `<PullToRefresh />` on `SocialFeedScreen` & `ClosetScreen`; non-blocking pill `"Offline — changes will sync automatically when reconnected"`. |
| **5. Pre-Submission Seeding** | `@mefe` Explore Seeding & Reviewer Demo Account | **One-Click Admin Seeder Ready** | Open **Menu → Admin Console → Team & Owner Tags → Seed Explore Picks** (`storage.seedOfficialEditorialPosts`) to publish curated `isEditorialFeatured` capsules, and create `reviewer@mefe.app` with 8+ closet items, 3 scheduled outfits, 1 post, and 3+ mood check-ins for store reviewers. |
