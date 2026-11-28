# MEFE — Complete Technical Architecture & Engineering Reference (v2.3 Production)

> **Document Classification:** Principal Full-Stack, Cloud Security & Native Mobile Systems Reference  
> **Application Version:** `2.3.0`  
> **Bundle Identifier:** `app.mefe.wardrobe`  
> **Primary Domains:** `https://mefe.app` (Production: `mefe-prod`), `https://mefe-dev.web.app` (Staging: `mefe-dev`)  
> **AI / LLM Footprint:** **Zero** (100% deterministic TypeScript, Cloud Functions Gen 2, and pure HTML5 2D Canvas algorithms)

---

## Table of Contents
1. [System Topology & Design Principles](#1-system-topology--design-principles)
2. [Multi-Environment Firebase Hosting, CSP & Edge Routing](#2-multi-environment-firebase-hosting-csp--edge-routing)
3. [Pure-Firestore Persistence Engine & Real-Time State Synchronization](#3-pure-firestore-persistence-engine--real-time-state-synchronization)
4. [Executive Governance, Custom Claims & Root Founder Invariants](#4-executive-governance-custom-claims--root-founder-invariants)
5. [Gen-2 Cloud Functions Specification (`functions/src/index.ts`)](#5-gen-2-cloud-functions-specification-functionssrcindexts)
6. [Firestore & Storage Security Rules + Composite Index Matrix](#6-firestore--storage-security-rules--composite-index-matrix)
7. [Zero-AI 2D Computer Vision & Anatomical Lookbook Studio Engine](#7-zero-ai-2d-computer-vision--anatomical-lookbook-studio-engine)
8. [Observability, Crash Reporting & Firebase App Check](#8-observability-crash-reporting--firebase-app-check)
9. [2026 Native Mobile Packaging (iOS 26 SDK & Android 16 API 36 / 16 KB)](#9-2026-native-mobile-packaging-ios-26-sdk--android-16-api-36--16-kb)
10. [Responsive & Foldable Viewport Engineering](#10-responsive--foldable-viewport-engineering)

---

## 1. System Topology & Design Principles

MEFE is engineered from a single TypeScript/React 19 codebase (`vite.config.ts`, `base: '/'`) that compiles into a static asset bundle (`dist/`) deployed simultaneously to **Firebase Hosting CDN** (Web / Installable PWA) and packaged inside **Ionic Capacitor** native shells for **Apple App Store (iOS 26 SDK)** and **Google Play Store (Android 16 API 36)**.

```mermaid
flowchart TD
    subgraph Clients["Client Surfaces (Single Codebase)"]
        WEB["Web / PWA (Firebase Hosting CDN)"]
        IOS["iOS 26 App (Capacitor WKWebView)"]
        AND["Android 16 App (Capacitor WebView, 16KB Aligned)"]
    end

    subgraph Security["Edge & Attestation"]
        AC["Firebase App Check (reCAPTCHA Enterprise / App Attest / Play Integrity)"]
        AUTH["Firebase Auth (Email+Pwd, Google, Sign in with Apple)"]
        SENTRY["Sentry + Native Crashlytics Bridge"]
    end

    subgraph Cloud["Firebase Cloud Backend (Zero-AI)"]
        FS["Cloud Firestore (Multi-Tab IndexedDB persistentLocalCache)"]
        ST["Firebase Storage (WebP <= 1400px, <= 10 MB)"]
        CF1["deleteUserAccount (Callable Gen 2)"]
        CF2["adminSetUserClaims & moderateContent (Callable Gen 2)"]
        CF3["onNotificationCreated (Firestore Trigger -> APNs/FCM)"]
        CF4["maintainCounters (Likes/Comments/Follows/Posts Clamped >= 0)"]
        CF5["ogPreview (HTTPS Rewrite for /p/:postId & /u/:username)"]
    end

    WEB --> AC
    IOS --> AC
    AND --> AC
    AC --> AUTH
    AUTH --> FS
    AUTH --> ST
    AUTH --> CF1
    AUTH --> CF2
    FS --> CF3
    FS --> CF4
    WEB --> CF5
    Clients --> SENTRY
```

### Core Architectural Invariants
1. **Zero `localStorage` App-Data Persistence:** All user profiles, closet items, outfits, mood journals, social posts, follows, notifications, blocks/mutes, and feedback tickets live exclusively in **Cloud Firestore** (backed offline by IndexedDB `persistentLocalCache({ tabManager: persistentMultipleTabManager() })`) with a volatile in-memory mirror inside `CloudStorageEngine` (`src/services/storageService.ts`). Only two non-sensitive UI preferences (`mefe_ui_lang` for pre-login language selection and `sessionStorage['mefe_closet_doors_shown_v22']` for once-per-tab door animation gating) touch web storage.
2. **Zero Client-Side Secret Exposure & Zero AI Dependencies:** Neither `package.json` nor `functions/package.json` contains any LLM, generative AI, or external ML SDKs. Garment background removal, avatar compositing, wardrobe insights, cost-per-wear, streak tracking, and retail search queries run via deterministic algorithms.
3. **Immutable Root Founder Protection:** `oharajoshua333@gmail.com` (`ROOT_FOUNDER_EMAIL`) is enforced across four independent layers (UI controls, client engine invariants, Gen-2 Cloud Functions, and `firestore.rules`) as an immutable `head_admin` + `ownerTag: true` + `role: 'admin'` account that cannot be demoted, muted, or banned by any staff member.
4. **Strict PII Isolation:** User email addresses, push notification preferences, and native APNs/FCM device tokens (`users/{uid}/devices/{deviceId}`) are isolated inside owner-only subcollections (`users/{uid}/private/account`) so public profile reads never leak private contact data.

---

## 2. Multi-Environment Firebase Hosting, CSP & Edge Routing

### Project Aliases (`.firebaserc`)
- `dev` → `mefe-dev` (Staging & QA verification)
- `prod` → `mefe-prod` (Live production environment)

### Hosting Rewrites (`firebase.json`)
Firebase Hosting evaluates rewrites in strict top-to-bottom order:
1. `source: "/p/**"` → `function: { functionId: "ogPreview", region: "us-central1" }`
2. `source: "/u/**"` → `function: { functionId: "ogPreview", region: "us-central1" }`
3. `source: "**"` → `destination: "/index.html"` (handles `/`, `/auth/action`, `/privacy`, `/terms`, `/community-guidelines`, `/delete-account`, and SPA client navigation)

### HTTP Security Headers & Caching Strategy
| Path Glob | Header / Policy | Engineering Purpose |
| --- | --- | --- |
| `**` | `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload` | Enforces HTTPS preload across all subdomains |
| `**` | `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` | Prevents MIME sniffing & clickjacking |
| `**` | `Content-Security-Policy` | Whitelists `'self'`, Google Fonts, Firebase Auth/Firestore/Storage/Functions, reCAPTCHA Enterprise, and Sentry ingest; blocks `object-src 'none'` and `frame-ancestors 'none'` |
| `/assets/**` | `Cache-Control: public, max-age=31536000, immutable` | 1-year edge caching for content-hashed Vite chunks and `studio2d` photography |
| `/index.html` | `Cache-Control: no-cache, no-store, must-revalidate` | Guarantees instant rollout of new app deployments without stale HTML shells |
| `/.well-known/**` | `Content-Type: application/json`, `Cache-Control: public, max-age=3600` | Serves `apple-app-site-association` (extensionless JSON) and `assetlinks.json` cleanly to Apple & Google verification servers |

### Firebase Storage CORS (`cors.json`)
Because the HTML5 2D Canvas cutout pipeline (`src/utils/canvasCutout.ts` and `src/utils/studioComposite.ts`) loads images with `img.crossOrigin = 'anonymous'` and calls `ctx.getImageData()`, Firebase Storage buckets must serve `Access-Control-Allow-Origin` for `https://mefe.app`, `https://www.mefe.app`, `https://mefe-prod.web.app`, `https://mefe-dev.web.app`, `capacitor://localhost`, `http://localhost`, and `http://localhost:5173`. Apply via:
```bash
gsutil cors set cors.json gs://<YOUR_STORAGE_BUCKET>
```

---

## 3. Pure-Firestore Persistence Engine & Real-Time State Synchronization

Located in `src/services/storageService.ts`, `CloudStorageEngine` coordinates all client reads, optimistic writes, batch imports, and real-time listeners:

1. **Initialization (`src/lib/firebase.ts`):**
   - Firestore is initialized via `initializeFirestore(firebaseApp, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })`.
   - Firebase Auth uses `browserLocalPersistence` so authenticated sessions survive tab closes and mobile WebView restarts without login flicker.
2. **Real-Time Listener Graph (`subscribeRealtime(uid, callbacks)`):**
   - Attaches live `onSnapshot` listeners to:
     - `users/{uid}` and `users/{uid}/private/account`
     - `closet_items` (`where('userId', '==', uid)`)
     - `outfits` (`where('userId', '==', uid)`)
     - `journal_entries` (`where('userId', '==', uid)`)
     - `posts` (public & followed authors, merged with `likes` and `comments`)
     - `users/{uid}/notifications`, `users/{uid}/bookmarks`, `users/{uid}/blocks`, `users/{uid}/mutes`
     - `follows` and `follow_requests` (`where('targetId', '==', uid)`)
     - `retailers` (`where('isActive', '==', true)`)
3. **Atomic `@username` Claiming (`claimOrChangeUsername`):**
   - Runs `runTransaction(db, ...)` reading `usernames/{newHandle}`:
     - Verifies regex `^[a-z0-9_.]{3,24}$` and checks that `usernames/{newHandle}` is unclaimed (or already owned by `uid`).
     - Deletes the prior `usernames/{oldHandle}` reservation if changing handles.
     - Atomically writes `usernames/{newHandle}` and updates `users/{uid}.username` + `usernameLower`.
4. **Batch Closet Import (`addClosetItemsBatch`):**
   - Uses Firestore `writeBatch(db)` to commit up to 10 compressed WebP garments and optional transparent WebP cutouts in a single atomic network round-trip.

---

## 4. Executive Governance, Custom Claims & Root Founder Invariants

### Role Hierarchy (`StaffRole` in `src/types/index.ts`)
| `staffRole` | Mirrored `role` | Capabilities | Can Assign Executive Roles? |
| --- | --- | --- | --- |
| `head_admin` | `'admin'` | Full platform governance, role & Owner Tag assignment, moderation, partner retailers, feedback triage, Explore curation | **Yes** |
| `co_owner` | `'admin'` | Executive governance, team role & Owner Tag assignment, full Admin Console access | **Yes** |
| `head_of_content` | `'admin'` | Explore feed `isEditorialFeatured` curation, partner retailer cards, moderation queue | No |
| `moderator` | `'admin'` | Community safety report resolution, temporary mutes, Feedback & Bugs inbox triage | No |
| `user` | `'user'` | Standard MEFE member capabilities | No |

### Independent `ownerTag` & `customRoleBadge`
- `ownerTag: boolean` renders the Champagne-Gold & Cocoa **`👑 Owner`** pill (`src/components/common/UserRoleBadges.tsx`) across **Profile Headers**, **Social Feed Post Cards**, **Comments Drawers**, **People Search Results**, **Menu Card**, and **Admin Users Table**.
- `customRoleBadge: string | null` (max 24 chars) renders a secondary executive pill (e.g., `Co-Owner`, `Head Admin`, `Head of Content`, `Moderator`) alongside `👑 Owner` without duplicating `"Owner"` if both are set.

### 4-Layer Root Founder Protection (`oharajoshua333@gmail.com`)
1. **Client Sign-In Bootstrap (`enforceRootFounderInvariants`):** Any account whose normalized email matches `oharajoshua333@gmail.com` is automatically hydrated with `role: 'admin'`, `staffRole: 'head_admin'`, `ownerTag: true`, `isPremium: true`, and `status.state: 'active'`.
2. **UI Lock (`RoleManagementSection.tsx` & `AdminDashboardModal.tsx`):** Role dropdowns, Owner Tag toggles, and Mute/Ban selectors disable destructive changes when inspecting `oharajoshua333@gmail.com`.
3. **Cloud Function Enforcement (`adminSetUserClaims` in `functions/src/index.ts`):** Looks up the target Firebase Auth record; if `targetRecord.email?.toLowerCase() === 'oharajoshua333@gmail.com'`, any attempt to set `role !== 'admin'`, `staffRole !== 'head_admin'`, `ownerTag === false`, or `status.state !== 'active'` throws `HttpsError('permission-denied', 'Root founder account is immutable.')`.
4. **Firestore Security Rules (`firestore.rules`):** `isRootFounder()` grants `oharajoshua333@gmail.com` immediate admin read/write authority even prior to token refresh, and blocks any document write that attempts to alter or ban the founder document.

---

## 5. Gen-2 Cloud Functions Specification (`functions/src/index.ts`)

Runtime: **Node.js 22**, `firebase-functions/v2`, Region `us-central1`.

| Function Name | Trigger Type | Responsibility & Safeguards |
| --- | --- | --- |
| `deleteUserAccount` | `onCall` (Auth required) | Purges all user documents across `closet_items`, `outfits`, `journal_entries`, `posts` (+ subcollections), `follows`, `follow_requests`, `usernames/{handle}`, `users/{uid}` subcollections (`private`, `bookmarks`, `blocks`, `mutes`, `notifications`, `devices`), recursively deletes Firebase Storage files under `users/{uid}/`, writes an anonymised audit log, and deletes the Firebase Auth user (`admin.auth().deleteUser(uid)`). |
| `adminSetUserClaims` | `onCall` (Admin / Founder) | Validates caller executive authority (`oharajoshua333@gmail.com`, `head_admin`, or `co_owner` for role/Owner Tag updates; any staff admin for mutes/bans/premium). Protects `oharajoshua333@gmail.com`. Calls `admin.auth().setCustomUserClaims(targetUid, { role, staffRole, ownerTag, isPremium, muted, banned })`, mirrors fields to `users/{targetUid}`, and appends to `admin_audit_logs`. |
| `moderateContent` | `onCall` (Staff Admin) | Marks `reports/{reportId}` as `'reviewed'`, `'action_taken'`, or `'dismissed'` and logs to `admin_audit_logs`. |
| `onNotificationCreated` | `onDocumentCreated` (`users/{uid}/notifications/{notifId}`) | Reads `users/{uid}/private/account` notification preferences; if the event category (`likes`, `comments`, `newFollowers`, `followRequests`, `mentions`) is enabled, fetches `users/{uid}/devices` tokens, dispatches APNs/FCM multicast push via `admin.messaging().sendEachForMulticast`, and automatically deletes stale tokens returning `messaging/registration-token-not-registered`. |
| `onPostLikeWritten`, `onPostCommentWritten`, `onFollowWritten`, `onPostWritten` | `onDocumentWritten` (`maintainCounters` group) | Runs atomic Firestore transactions computing exact deltas (`+1` on create, `-1` on delete) and clamping `Math.max(0, currentCount + delta)` on `posts.likeCount`, `posts.commentCount`, `users.followersCount`, `users.followingCount`, and `users.postsCount`. |
| `ogPreview` | `onRequest` (Hosting Rewrite) | Inspects `User-Agent` for social link crawlers (`facebookexternalhit`, `Twitterbot`, `Slackbot`, `WhatsApp`, `Discordbot`, `LinkedInBot`, `Applebot`, `TelegramBot`, `Pinterest`). For crawlers on `/p/:postId` (when `visibility == 'everyone'`) or `/u/:username`, returns server-rendered HTML with escaped `og:title`, `og:description`, `og:image`, and `twitter:card=summary_large_image`. For human browsers, serves the SPA entry / clean redirect so `/p/:postId` and `/u/:username` open instantaneously inside React. |

---

## 6. Firestore & Storage Security Rules + Composite Index Matrix

### Payload & Permission Validation (`firestore.rules`)
- **Profile (`users/{uid}`):** `displayName.size() <= 40`, `bio.size() <= 200`, `pronouns <= 25`, `location <= 50`, `websiteUrl <= 200`. Client updates cannot touch `role`, `staffRole`, `ownerTag`, `customRoleBadge`, `isPremium`, or `status`.
- **Posts (`posts/{postId}`):** Active (unmuted/unbanned) owner only; `caption.size() <= 500`; `isEditorialFeatured == true` allowed only if author is staff admin or `ownerTag == true`.
- **Comments (`posts/{postId}/comments/{commentId}`):** Active authenticated user; `text.size() >= 1 && text.size() <= 280`.
- **Feedback (`feedback/{ticketId}`):** Authenticated member create (`userId == request.auth.uid`, `message.size() >= 1 && message.size() <= 1000`, `status == 'open'`); staff admin read/update (`status` in `['open', 'in_progress', 'resolved']`, `adminNotes.size() <= 1000`).

### Storage Validation (`storage.rules`)
- Enforces `request.resource.size < 10 * 1024 * 1024` (10 MB max) and `request.resource.contentType.matches('image/(jpeg|png|webp)')` across:
  - `/users/{uid}/profile/{fileName}` (public read, owner write)
  - `/users/{uid}/avatar/{fileName}` (owner read/write)
  - `/users/{uid}/closet/{fileName}` (owner read/write)
  - `/users/{uid}/outfits/{fileName}` (authenticated read for shared lookbooks, owner write)
  - `/users/{uid}/feedback/{fileName}` (owner write, owner + admin read)
  - `/posts/{postId}/{fileName}` (public read, authenticated write)

---

## 7. Zero-AI 2D Computer Vision & Anatomical Lookbook Studio Engine

### 7.1 Scanline-Aware Cyclorama Cutout Pipeline (`src/utils/canvasCutout.ts`)
Real studio photographs exhibit vertical lighting falloff from ceiling softboxes (`RGB ~252` near top) to the floor sweep (`RGB ~235` near feet), while warm cream garments (`trousers_cream.jpg`: `RGB 245, 239, 221`) have high luminance that naive Euclidean RGB flood-fills mistakenly erase. MEFE solves this deterministically with zero AI:

1. **Per-Scanline Left/Right Border Estimation:** Samples the outermost 8px columns on every row `y` and smooths with a `±24px` box window to model the exact vertical cyclorama lighting curve `bgR[y], bgG[y], bgB[y]`.
2. **3.1× Warm-Chroma Distance Metric (`bgColorDiff`):** Computes Euclidean RGB deviation PLUS an asymmetric warmth penalty `(pxWarmth - bgWarmth) * 3.1` where `warmth = (R - B) + (G - B) * 0.45`. Neutral grey floor shadows pass as background, whereas cream wool (`warmth ≈ +32`) exceeds tolerance immediately and remains 100% opaque.
3. **3×3 Sobel Luminance Gradient Barrier:** Computes horizontal and vertical Sobel derivatives across `3×3` neighborhoods (`edgeGrad > 26`). Even subtle off-white seams on white/cream waistbands halt flood propagation cleanly.
4. **Iterative Typed-Array Flood Fill + Enclosed Aperture Knockout:** Uses pre-allocated `Int32Array` stacks (never recursion, preventing call-stack overflow on high-DPI photos) seeded from all 4 edges, followed by a strict pure-white (`luma >= 247`, `chroma <= 8`) interior component scan to clear enclosed gaps between arms and waist or between ankles.
5. **2px Anti-Aliased Alpha Feathering:** Applies separable distance-band alpha ramps (`alpha * 0.35` at 1px boundary, `alpha * 0.78` at 2px boundary) with background color decontamination so cutouts composite onto `#FAF7F2` or `#1B1615` with zero white halos.

### 7.2 Measured Per-Model Anatomical Anchors (`src/data/studioAnchors.ts`)
Each of the 5 studio editorial models (`fem_regular_medium`, `fem_curvy_deep`, `fem_petite_light`, `masc_regular_medium`, `masc_athletic_deep`) was scanned pixel-by-pixel to record exact normalized `(x, y, width)` coordinates for shoulders, bust, waist, hips, hem, and feet inside the strict `1:2` (`aspect-[1/2] h-[min(68dvh,640px)] w-auto`) stage frame:
- **Zero Head Clipping:** Both stage (`OutfitBuilder.tsx`) and offline exporter (`studioComposite.ts`) render base models with `object-contain` inside an exact `1:2` box so tall silhouettes (`fem_curvy_deep`, head top at `10.7%`) never crop.
- **Natural Garment Layering Order:** `shoes (z: 18)` → `bottoms (z: 24)` → `tops (z: 30)` → `dresses (z: 35)` → `outerwear (z: 42)` → `accessories (z: 50)`, ensuring wide-leg trousers drape naturally over penny loafers while jackets layer cleanly over tops and waistbands.
- **Independent Width (`scaleX`) & Scale (`scale`):** `getMappedAnchorForGarment` adapts anchor `y` and `widthPct` per `garmentCut` (e.g., `shorts`, `skirt`, `cropped`, `coat`, `boots`, `hat`, `sunglasses`), while users can dress models via **Tap**, **HTML5 Drag-and-Drop from Rail**, or **Direct Pointer Drag + Corner Resize + D-Pad Nudge + `W-/W+` Width Fit**.

---

## 8. Observability, Crash Reporting & Firebase App Check

- **Observability (`src/lib/monitoring.ts` & `src/main.tsx`):**
  - Initializes `@sentry/react` when `VITE_SENTRY_DSN` is present, attaching `platform` (`web | ios | android`), `appVersion`, and `environment`.
  - Wraps `<App />` in `<MonitoringErrorBoundary>` rendering a branded Warm Cream recovery card if an unexpected render exception ever occurs.
  - Bridges `window.onerror` and `window.onunhandledrejection` to both Sentry and Capacitor Firebase Crashlytics when running natively.
- **App Check (`src/lib/firebase.ts`):**
  - Activates `initializeAppCheck(firebaseApp, { provider: new ReCaptchaEnterpriseProvider(key), isTokenAutoRefreshEnabled: true })` automatically whenever `VITE_RECAPTCHA_ENTERPRISE_SITE_KEY` (or `VITE_FIREBASE_APPCHECK_KEY`) is configured.

---

## 9. 2026 Native Mobile Packaging (iOS 26 SDK & Android 16 API 36 / 16 KB)

- **Apple App Store (iOS 26 SDK / Xcode 16+):**
  - `ios/App/App/PrivacyInfo.xcprivacy`: Declares `NSPrivacyTracking = false`, non-tracking First-Party Data Collection (`EmailAddress`, `UserID`, `PhotosorVideos`, `CrashData`), and Required Reason API codes (`CA92.1`, `C617.1`, `35F9.1`, `E174.1`).
  - `ios/App/App/Info.plist.template`: Declares camera & photo library purpose strings, `ITSAppUsesNonExemptEncryption = false`, and `remote-notification` background mode.
  - **Guideline 3.1.1 Guard (`src/services/subscriptionService.ts`):** `canShowExternalUpgradeUi()` returns `false` on all native Capacitor platforms, preventing external web checkout links inside iOS/Android binaries while honoring Admin/Founder `isPremium` overrides and RevenueCat StoreKit 2 restoration when `VITE_NATIVE_IAP_ENABLED=true`.
- **Google Play Store (Android 16 / API Level 36):**
  - `android/variables.gradle`: Targets `compileSdkVersion = 36`, `targetSdkVersion = 36`, `minSdkVersion = 24`.
  - `android/app/build.gradle.16kb.template`: Configures `-DANDROID_SUPPORT_FLEXIBLE_PAGE_SIZES=ON`, `-Wl,-z,max-page-size=16384`, and `jniLibs.useLegacyPackaging = false` to satisfy Google Play's mandatory **16 KB memory page-size** requirement on ARM64 Android 15/16 devices.

---

## 10. Responsive & Foldable Viewport Engineering

Verified across 5 canonical hardware form factors:
1. **Samsung Galaxy Z Fold Outer Cover Screen (`344×882`):** Sub-360px `@media (max-width: 359px)` hides bottom tab text labels (`nav-label-responsive`) to preserve 44px touch targets with zero horizontal overflow.
2. **Standard Mobile (`390×844`):** `100dvh`, `viewport-fit=cover`, safe-area padding (`safe-pt`, `safe-pb`, `safe-modal`), and `font-size: 16px` on all inputs to prevent iOS Safari auto-zoom.
3. **Samsung Galaxy Z Fold Inner Unfolded (`884×1104`) & Dual-Screen Segments:** Supports `@media (horizontal-viewport-segments: 2)` and `@media (vertical-viewport-segments: 2)` alongside collapsible navigation rail and split-pane calendar/studio layouts.
4. **iPad Air / Tablet (`820×1180`):** Vertical navigation rail + 3-column Closet & Lookbook grids.
5. **Desktop (`1280×800+`):** Full left editorial sidebar + 4–5 column Closet grids and side-by-side Studio Stage + Digital Wardrobe Rail.
