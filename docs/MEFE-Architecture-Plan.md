# MEFE Architecture Plan (Updated for v2.0 Production Release)

## 1. Core Technology Stack
- **Frontend Framework:** React 19 + TypeScript + Vite 8 + Tailwind CSS v4 (builds into static HTML/CSS/JS bundles for GitHub Pages, Firebase Hosting, and native Capacitor WebViews).
- **Backend & Cloud Persistence:**
  - **Firebase Authentication:** Sign in with Apple, Google Sign-In, and Email/Password using `browserLocalPersistence`.
  - **Cloud Firestore:** Real-time `onSnapshot` subscriptions scoped to `auth.currentUser.uid` with `persistentLocalCache({ tabManager: persistentMultipleTabManager() })` for seamless multi-tab and offline caching.
  - **Firebase Storage:** WebP-compressed uploads (max 1400px, 0.82 quality) under `users/{uid}/closet/...`, `users/{uid}/outfits/...`, `users/{uid}/avatars/...`, and `posts/{postId}/...`. Base64 imagery is never stored in Firestore.
  - **Firebase Cloud Functions (Gen 2, Node 22, TypeScript):** Houses all privileged and AI operations (`aiProxy`, `generateInsights`, `generateStylistDialogue`, `autoTagClosetItem`, `findSimilarProducts`, `generateUserAvatar`, `renderAvatarTryOn`, `deleteUserAccount`, `adminSetUserClaims`, `moderateContent`) protected by Firebase Auth ID tokens, per-user rate limiting, and App Check readiness.
- **AI Engine:** Google Gemini (`@google/genai`) invoked strictly server-side from Firebase Cloud Functions with zero client-side API key exposure.
- **Native Store & PWA Readiness:**
  - **PWA:** Installable manifest (`public/site.webmanifest`) using the official MEFE coat-hanger logo (`public/mefe-logo.jpg`), offline fallback banner, and IndexedDB persistence.
  - **Ionic Capacitor (`capacitor.config.ts` & `src/utils/platform.ts`):** Detects `Capacitor.isNativePlatform()` to hide web-only install banners/footers inside iOS/Android shells and invoke native Camera, Photo Library, and Haptics APIs.
  - **Entitlements (`src/services/subscriptionService.ts`):** Prepared for RevenueCat (StoreKit 2 & Google Play Billing) while preserving Admin `isPremium` override.
- **Localization (`i18next`):** Instant client-side switching across English (`en`), French (`fr`), and Spanish (`es`), including 48+ localized daily MEFE quotes.

---

## 2. UI/UX & Brand Design Architecture
- **Color Palette (WCAG 2.2 AA Compliant):**
  - Warm Cream Background: `#FAF7F2`
  - Soft Surface: `#F3EDE3` / Border: `#E6DDD0`
  - Cocoa Brown: `#3C2F2F`
  - Champagne Gold Accent: `#C5A059`
  - Decorative Terracotta: `#E2725B`
  - Interactive Primary Deep Terracotta (AA contrast with white text): `#B84A34` (hover `#9C3C29`)
- **Brand Identity:** Official MEFE brushed-gold coat-hanger monogram (`public/mefe-logo.jpg` and `MefeSymbol.tsx`), paired with Playfair Display headings and Plus Jakarta Sans UI typography.
- **Adaptive Multi-Device Layout:**
  - **Mobile (`<768px`):** Sticky 5-icon bottom tab bar with Dynamic Island / Android 16 safe-area insets (`100dvh`, `viewport-fit=cover`, 44px minimum tap targets, `>=16px` inputs). Sub-360px screens (e.g., Galaxy Z Fold cover display) hide bottom-nav text labels automatically.
  - **Tablet (`768px–1023px`):** Collapsible vertical Navigation Rail and split-pane Calendar/Journal views.
  - **Desktop (`>=1024px`):** Full left sidebar with structured multi-column Closet grids (up to 5 columns) and split-pane Calendar inspector.
  - **Foldables:** CSS Viewport Segments API (`horizontal-viewport-segments: 2` and `vertical-viewport-segments: 2`) for hinge-aware split layouts and Flex Mode in Avatar Studio.

---

## 3. Feature Mapping & Technical Logic
- **My Closet (`ClosetScreen.tsx` & `ClosetItemModal.tsx`):** Create and edit items with Camera, Camera Roll (no forced `capture` attribute), WebP compression, one-click client-side transparent PNG background removal, optional brand & purchase price (with cost-per-wear), and Gemini Vision AI Auto-Tag prefill.
- **3D Opening Closet Doors (`ClosetDoorsIntro.tsx`):** 900ms walnut and brushed-gold 3D swing animation displaying the MEFE monogram once per session (`sessionStorage`), automatically bypassed when `prefers-reduced-motion: reduce` is enabled.
- **Personalized Avatar Studio (`OutfitBuilder.tsx` & `AvatarSetupModal.tsx`):** Always renders either the user’s personalized avatar or an intentional couture mannequin with a clear setup CTA. Guided Face + Full-Body upload enforces explicit biometric privacy consent and supports immediate source-photo deletion. Supports instant 2D garment layering with body-zone snapping + scale controls, a ’90s *Clueless* tabbed wardrobe rail, AI Stylist Web Speech feedback, and AI Try-On Preview.
- **Visual Outfit Calendar (`OutfitCalendar.tsx`):** On save, Outfit Builder renders and uploads a tall `360×720` WebP dressed-avatar snapshot and schedules one or more dates (`Today`, `Tomorrow`, or custom dates). The 7-column calendar renders vertical dressed-avatar thumbnails in scheduled cells, mood dots from the Journal, and a Daily Intention Streak counter (`🔥 N`).
- **Mood Journal & Insights (`MoodJournalScreen.tsx` & `InsightsScreen.tsx`):** Fast 1–10 slider check-in that auto-suggests today’s Calendar outfit, supports editing/deleting past entries, computes mood correlations via Recharts and Cloud Functions, and includes non-medical wellness disclaimers and AI output reporting.
- **Shop Similar 2.0 (`ShopSimilarDrawer.tsx`):** Invokes `findSimilarProducts` Cloud Function (with 24-hour Firestore cache in `similar_product_cache`), renders a 2-column grid of product cards with skeleton loaders, displays Admin-managed retailer quick-search chips populated with the AI-refined query, and shows a conspicuous FTC affiliate disclosure banner.
- **Social Feed & Safety (`SocialFeedScreen.tsx`):** Share looks via **Take Photo**, **Camera Roll**, or **Share Saved Outfit** with aspect cropper. Enforces first-post Community Guidelines EULA acceptance, Report Post / Report Comment, and instant Block User feed filtering.

---

## 4. Database Blueprint (Firestore Collections)
| Collection | Purpose |
| --- | --- |
| `users` | Profile info, language, premium flag (admin-protected), avatarConfig, biometric consent, moderation status |
| `closet_items` | Garment WebP URLs, transparent PNG cutouts, brand/price, colors, occasions, emotional tags, wear count |
| `outfits` | Grouped Closet IDs, target mood, `scheduledDates`, `avatarCanvasState`, `360×720` snapshot URL, AI Try-On URL |
| `journal_entries` | Daily mood scores (1–10), emotions, linked outfit, reflection text, AI sentiment score |
| `insights` | Weekly/monthly AI narratives, power color, category correlations (Cloud Functions write-only) |
| `posts` | Public social feed posts + `likes` and `comments` subcollections |
| `retailers` | Admin-managed structured JSON partner stores (strict HTTPS URLs; no raw HTML injection) |
| `reports` | UGC & AI output safety reports reviewed by admins |
| `blocks` | Owner-scoped user blocks for immediate feed filtering |
| `similar_product_cache` | 24-hour cached retail matching results |
| `admin_audit_logs` | Immutable administrative intervention log (backend write-only) |

---

## 5. Security, Compliance & Admin Control
- **Firebase Custom Claims (`adminSetUserClaims`):** Admin roles, premium overrides, and mute/ban statuses are enforced through Firebase Custom Claims and Cloud Functions—non-admin clients are blocked by `firestore.rules` from modifying `role`, `isPremium`, `status`, or `permissions`.
- **No Unsafe Raw HTML Injection:** The legacy raw single-line HTML popup generator has been removed from `AdminDashboardModal.tsx`; all partner retailer cards render strictly from structured Firestore JSON.
- **App Store & Play Store Compliance:** Sign in with Apple alongside Google, standalone public pages (`#/privacy`, `#/terms`, `#/community-guidelines`, `#/delete-account`), JSON data export, and permanent `deleteUserAccount` Cloud Function purging Auth, Firestore, and Storage.
