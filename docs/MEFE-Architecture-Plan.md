# MEFE Architecture Plan (Updated for v2.2 Production Release)

## 1. Core Technology Stack
- **Frontend Framework:** React 19 + TypeScript + Vite 8 + Tailwind CSS v4 (builds into static HTML/CSS/JS bundles for GitHub Pages, Firebase Hosting, and native Capacitor WebViews).
- **Backend & Cloud Persistence:**
  - **Firebase Authentication:** Strict password-protected gate supporting Email/Password (with 5-rule strength enforcement and email verification), Google Sign-In, and Sign in with Apple using `browserLocalPersistence`.
  - **Cloud Firestore:** Silent, always-on real-time `onSnapshot` subscriptions scoped to `auth.currentUser.uid` with `persistentLocalCache({ tabManager: persistentMultipleTabManager() })` for seamless multi-tab and offline caching.
  - **Firebase Storage:** WebP-compressed uploads (max 1400px, 0.82 quality) under `users/{uid}/profile/...`, `users/{uid}/closet/...`, `users/{uid}/outfits/...`, and `posts/{postId}/...`. Base64 imagery is never stored in Firestore.
  - **Firebase Cloud Functions (Gen 2, Node 22, TypeScript):** Houses privileged backend operations (`deleteUserAccount`, `adminSetUserClaims`, `moderateContent`) protected by Firebase Auth ID tokens and App Check readiness. Zero AI dependencies.
- **Deterministic Computation:** All wardrobe telemetry, cost-per-wear, daily intention streaks, color/category mood correlations, and similar-product search queries are computed 100% deterministically from real user records with zero placeholder numbers.
- **Native Store & PWA Readiness:**
  - **PWA:** Installable manifest (`public/site.webmanifest`) using the official MEFE coat-hanger logo (`public/mefe-logo.jpg`), subtle offline banner when `navigator.onLine === false`, and IndexedDB persistence.
  - **Ionic Capacitor (`capacitor.config.ts` & `src/utils/platform.ts`):** Detects `Capacitor.isNativePlatform()` to hide web-only install banners/footers inside iOS/Android shells and invoke native Camera, Photo Library, and Haptics APIs.
  - **Entitlements (`src/services/subscriptionService.ts`):** Prepared for RevenueCat (StoreKit 2 & Google Play Billing) while preserving Admin `isPremium` override.
- **Localization (`i18next`):** Instant client-side switching across English (`en`), French (`fr`), and Spanish (`es`), including 48+ localized Daily MEFE Quotes.

---

## 2. UI/UX & Brand Design Architecture
- **Color Palette (WCAG 2.2 AA Compliant — Light & Espresso Dark Modes):**
  - **Warm Cream Light:** Background `#FAF7F2`, Soft Surface `#F3EDE3`, Input Border `#D8CFC4`, Cocoa Brown `#3C2F2F`, Muted Text `#6B5E58`
  - **Espresso Dark (`[data-theme="dark"]`):** Background `#1A1412`, Surface `#241C1A`, Elevated `#2E2421`, Border `#3E312C`, Text `#F4EFE6`, Muted Text `#B8ACA2`
  - **Brand Accents:** Champagne Gold `#C5A059`, Decorative Terracotta `#E2725B`, Interactive Primary Deep Terracotta `#B84A34` (hover `#9C3C29`, AA contrast with white text)
- **Brand Identity:** Official MEFE brushed-gold coat-hanger monogram (`public/mefe-logo.jpg` and `MefeSymbol.tsx`), paired with Playfair Display headings and Plus Jakarta Sans UI typography.
- **Adaptive Multi-Device Layout:**
  - **Mobile (`<768px`):** Sticky 5-icon bottom tab bar with Dynamic Island / Android 16 safe-area insets (`100dvh`, `viewport-fit=cover`, 44px minimum tap targets, `>=16px` inputs). Sub-360px screens hide bottom-nav text labels automatically.
  - **Tablet (`768px–1023px`):** Collapsible vertical Navigation Rail and split-pane Calendar/Journal views.
  - **Desktop (`>=1024px`):** Full left sidebar (hiding the Daily Alignment CTA when already on Mood Journal) with structured multi-column Closet grids.
  - **Foldables:** CSS Viewport Segments API (`horizontal-viewport-segments: 2` and `vertical-viewport-segments: 2`) for hinge-aware split layouts.

---

## 3. Feature Mapping & Technical Logic
- **Strict Auth Gate & 3-Step Onboarding (`AuthScreen.tsx`, `OnboardingFlow.tsx`):** Zero demo users or local role switchers. New accounts complete a 3-step onboarding flow to claim an atomic unique `@username`, pick 3–6 style vibes, optionally add their first garment, and choose account privacy & daily reminder time.
- **My Closet (`ClosetScreen.tsx` & `ClosetItemModal.tsx`):** Create and edit items with Camera, Camera Roll (no forced `capture` attribute), WebP compression, one-click client-side transparent PNG background removal, 20 garment cuts, `fitMode` (`photo_pin` | `3d_shell`), brand, and purchase price (powering real cost-per-wear).
- **3D Opening Closet Doors (`ClosetDoorsIntro.tsx`):** Uses `public/assets/studio2d/closet_doors.jpg` split cleanly down the exact 50% vertical seam into two full-height panels swinging outward in 3D CSS perspective (`1400px`, `rotateY(±105deg)`, 900ms cubic-bezier easing) on first Closet or Avatar Studio entry per session, automatically skipped when Reduced Motion is enabled, with an on-demand *Replay Closet Entrance* button.
- **2D Photorealistic Editorial Lookbook Studio & Alta-Style Visual Calendar (`OutfitBuilder.tsx`, `AvatarPersonalizeModal.tsx`, `PhotoCutoutModal.tsx`, `OutfitCalendar.tsx`, `src/utils/canvasCutout.ts`, `src/utils/studioComposite.ts`):**
  - Renders `public/assets/studio2d/stage_bg.jpg` inside a crisp `1:2` vertical frame with 5 studio editorial models (`bodies/*.jpg`) and 3 non-destructive starter pieces (`starter/*.jpg`) cleaned automatically via an iterative stack-based pure-canvas white-backdrop flood-fill with 1–2px soft edge feathering (zero AI/ML).
  - Interactive `PhotoCutoutModal` (Auto Clean Backdrop, Magic Wand Tap, Soft Eraser, Restore Brush, Undo/Redo) powers both Closet garment cutouts and Full-Body personal avatar uploads.
  - Supports two Zero-AI Avatar Personalization modes: MEFE Editorial Model (+ optional feathered oval Face Swap with X/Y/scale/rotation/brightness/warmth sliders) or custom Full-Body Photo upload (`users/{uid}/avatar/custom_fullbody.webp`).
  - Smart category body-zone snapping (`studioAnchors.ts`), direct pointer drag-to-nudge, scale, and z-index layering controls.
  - On save, composites a crisp `360×720` transparent WebP (no `stage_bg.jpg`) so dressed figures float cleanly inside tall `aspect-[1/2.1]` calendar cells, with Today/Tomorrow/mini-month scheduling and a real Daily Streak flame counter.
- **Mood Journal & Deterministic Insights (`MoodJournalScreen.tsx` & `InsightsScreen.tsx`):** Fast 1–10 slider check-in (`"Save Check-In"`) that auto-suggests today’s scheduled outfit and increments real garment wear counts. Insights displays a clean progress empty state until 3+ check-ins exist, then computes real wear counts, average cost-per-wear, top mood color, category mood chart, and unworn 30+ day pieces.
- **Social Feed, Profiles, Search & Notifications (`SocialFeedScreen.tsx`, `ProfileScreen.tsx`, `SearchScreen.tsx`, `NotificationsDrawer.tsx`):** Full `@username` profiles with 3:1 cover banners, 1:1 cropped avatars, pinned Daily MEFE Quote, Public/Private Follow Requests, Bookmarks, Liked & Lookbook tabs, tagged wardrobe pieces drawer with deterministic Shop Similar links, global search (`People / Posts / Closet / Outfits`), and a real-time Notifications Drawer.
- **5-Section Settings (`SettingsScreen.tsx`):** Account & Security (Change Email/Password, Email Verification, Re-Authenticated Delete Account), Profile & Appearance (Theme Light/Dark/System, Language, Currency, Reduced Motion), Privacy & Safety (Private Account, Default Post Visibility, Comment Permissions, Discoverable, Show Streak, Blocked/Muted lists), Notifications & Reminders, and Data/Membership/JSON Export.

---

## 4. Security, Compliance & Admin Control
- **Strict Privacy Isolation:** User email addresses and notification preferences live in owner-only `users/{uid}/private/account` documents rather than public profile documents.
- **Firebase Custom Claims (`adminSetUserClaims`):** Admin roles, premium overrides, and mute/ban statuses are enforced through Custom Claims and Cloud Functions, with explicit confirmation dialogs and self-demote/self-ban protection in `AdminDashboardModal.tsx`.
- **App Store & Play Store Compliance:** Sign in with Apple alongside Google and Email/Password, standalone public pages (`#/privacy`, `#/terms`, `#/community-guidelines`, `#/delete-account`), JSON data export, and permanent `deleteUserAccount` Cloud Function purging Auth, Firestore collections/subcollections, usernames, follows, and Storage.
