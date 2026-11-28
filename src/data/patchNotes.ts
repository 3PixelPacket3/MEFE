import { PatchNoteEntry } from '../types';

export const PATCH_NOTES: PatchNoteEntry[] = [
  {
    version: 'v2.3.1',
    date: '2026-11-28',
    title: 'Live Cloud Launch, Cleaner Icons, Safer Controls & Smoother Phone Gestures',
    techTitle:
      'Live Firebase Hosting & Firestore Deployment, Non-AI Iconography, Security Edge-Cases & Mobile Touch Hardening',
    summary:
      'MEFE is now live on the web with real cloud syncing, smoother touch controls on phones and foldables, accidental-exit protection, and cleaner editorial icons throughout.',
    tag: 'Improvement',
    highlights: [
      'Live Website & Real Cloud Database: MEFE is officially live online with real-time cloud accounts, profiles, closets, outfits, mood check-ins, and seeded Explore editorial picks ready from the moment you sign in.',
      'Cleaner Editorial Icons (No Generic AI Sparkles): Replaced every AI-style sparkle icon across the sidebar, Try Starter Pieces, Cutout Editor, Batch Import, Explore Picks, and Patch Notes with tailored fashion and mindfulness icons (Compass, Shirt, Scissors, Award Ribbon, and Bookmark).',
      'Safer Blocking & Privacy Protection: If you block someone, they can no longer like or comment on any of your posts—even if they have a direct link. Replacing or deleting profile photos, covers, garments, outfits, or posts also cleans up the old image files automatically.',
      'Touch-Friendly Photo Cropping: Framing your profile photo or 3:1 cover banner now supports two-finger pinch-to-zoom and dragging in any direction on touchscreens so faces never get awkwardly cut off.',
      'Smoother Phone & Foldable Controls: Dragging clothes near the edge of your phone screen in the Avatar Studio no longer accidentally triggers your phone’s "Back" swipe. Added pull-down-to-refresh on both the Social Feed and My Closet.',
      'Unsaved Work Protection & Offline Notice: Trying to leave the Avatar Studio or Mood Journal with unsaved changes now asks before discarding your work. If your internet drops, a subtle pill confirms your edits are saved and will sync automatically when you reconnect.',
      'Founder Protection Under Apple Hide-My-Email: Founder privileges stay safely locked to your account even when signing in through Apple’s private relay email.',
    ],
    techHighlights: [
      'Live Firebase Deployment (`mefe-88be4`): Deployed production SPA bundle (`dist/`) to both `https://mefe.web.app` and `https://mefe-88be4.web.app`, released `firestore.rules` + 14 composite indexes (`firestore.indexes.json`) to Firestore Native database `mefe`, and seeded 3 `isEditorialFeatured` Explore capsule posts.',
      'Zero-Sparkles Codebase Audit: Replaced all 9 `lucide-react` `Sparkles` imports (`Navigation.tsx`, `OutfitBuilder.tsx`, `BatchImportModal.tsx`, `PhotoCutoutModal.tsx`, `AvatarPersonalizeModal.tsx`, `OutfitCalendar.tsx`, `RoleManagementSection.tsx`, `SocialFeedScreen.tsx`, `PatchNotesModal.tsx`) and removed the star path in `MefeSymbol.tsx` (`0` remaining occurrences).',
      'Security & Orphaned Storage Cleanup: Added cross-document block checks (`!exists(.../users/$(postAuthorId)/blocks/$(request.auth.uid))`) on `posts/{postId}/comments` and `likes` in `firestore.rules` + `storageService.ts`; upgraded `deleteStorageFileByPath` (`src/utils/imageUtils.ts`) to purge old Storage paths/URLs on closet/outfit/post deletes and avatar/cover/studio replacements; added `ROOT_FOUNDER_UID` (`VITE_ROOT_FOUNDER_UID` / `process.env.ROOT_FOUNDER_UID`) alongside `oharajoshua333@gmail.com`.',
      'Mobile Touch & Gesture Engineering: Added `px-6 sm:px-0` (`>=24px` mobile edge gutter) + `touch-action: none` in `OutfitBuilder.tsx`, multi-pointer two-finger pinch-to-zoom + 2D X/Y pan + mouse-wheel zoom in `ImageCropModal.tsx`, touch `<PullToRefresh />` (`src/components/common/PullToRefresh.tsx`) on `SocialFeedScreen` & `ClosetScreen`, `hasUnsavedWork` modal + `beforeunload` guard in `App.tsx`, and non-blocking offline pill.',
      'Production Build & Store Hardening: Configured `vite.config.ts` hidden sourcemaps (`SENTRY_AUTH_TOKEN`), added `scripts/finalizeBuild.mjs` + `firebase.json` `**/*.map` ignore (`0` public `.map` files), passed `/auth/action` `ActionCodeSettings` on Auth emails, expanded `ios/App/App/PrivacyInfo.xcprivacy` (`CrashData`, `PerformanceData`, `DeviceID`), and added one-click `Seed Explore Picks` in `AdminDashboardModal.tsx`.',
    ],
  },
  {
    version: 'v2.3.0',
    date: '2026-11-28',
    title: 'Team Roles & Owner Badges, Bug Ticket System, Batch Closet Import, Explore Feed & Upgraded 2D Studio',
    techTitle:
      'Production Launch Readiness: Pure-Firestore Engine, Executive Roles, 5 Gen-2 Cloud Functions, Mapped 2D Studio & 2026 Store Packaging',
    summary:
      'A massive production launch upgrade adding team role management, verified Owner badges, in-app bug reporting & triage, 10-photo batch closet uploads, an Explore feed, branded password resets, and a major accuracy upgrade to the 2D Avatar Studio.',
    tag: 'Major Release',
    highlights: [
      'Team Roles & Verified Owner Badges: Leaders can now assign Head Admin, Co-Owner, Head of Content, and Moderator roles—plus toggle the gold "Owner" badge and custom role pills—directly inside Settings. Badges show automatically on Profiles, Feed posts, Comments, and Search, while the primary Founder account is permanently protected from demotion or bans.',
      'Built-In Bug Reporting & Support Tickets: Anyone can report a bug, suggest a feature, or ask for help right from Settings ("Help & Report a Bug"), with an optional screenshot. Every ticket automatically includes device and screen details and goes straight into the Admin Console’s new Feedback & Bugs inbox, where staff can track tickets from Open → In Progress → Resolved with internal notes.',
      'Upload Up to 10 Closet Items at Once (Batch Import): Instead of adding garments one by one, select up to 10 wardrobe photos in one go, apply shared occasion/mood defaults, clean backgrounds with one tap, and import your whole haul at once.',
      'New Explore & Following Feed Tabs: New members now land on a curated Explore feed featuring official MEFE Editorial Picks at the top so nobody ever sees an empty feed, with an easy switch to Following.',
      'Major 2D Avatar Studio Accuracy Upgrade: Fixed background-cutout bleed so light cream trousers and beige tops stay 100% solid and sharp, fixed top-of-head cropping across all 5 studio models, layered wide-leg trousers naturally over shoes, and added drag-and-drop from the wardrobe rail plus corner resize, width adjustments (W-/W+), and precision nudge arrows.',
      'Branded Password Reset & Email Verification Pages: Clicking a password-reset or email-verification link now opens a Warm Cream MEFE screen instead of a generic third-party web page.',
      'Rich Link Previews & App Store Readiness: Sharing a post or profile link shows the actual outfit photo and creator name in text messages and DMs, and the app is packaged for both Apple App Store (iOS 26) and Google Play Store (Android 16) compliance.',
    ],
    techHighlights: [
      '100% Cloud Firestore & Firebase Storage Architecture: Removed legacy `.github/workflows/deploy.yml` and all `localStorage` app-data persistence in `src/services/storageService.ts` in favor of Firestore multi-tab IndexedDB `persistentLocalCache`, `.firebaserc`, `cors.json`, HSTS + CSP headers (`firebase.json`), Firebase App Check (`ReCaptchaEnterpriseProvider`), and `@sentry/react` + Crashlytics (`src/lib/monitoring.ts`, `MonitoringErrorBoundary`).',
      'Executive Governance & Root Protection: Added `staffRole` (`head_admin | co_owner | head_of_content | moderator | user`), `ownerTag`, and `customRoleBadge` to `users/{uid}`, `src/components/common/UserRoleBadges.tsx`, `src/components/settings/RoleManagementSection.tsx`, and 4-layer Root Founder protection (`oharajoshua333@gmail.com`) across UI, `storageService.ts`, `functions/src/index.ts`, and `firestore.rules`.',
      '5 Gen-2 Non-AI Cloud Functions (`functions/src/index.ts`, Node 22): Implemented `deleteUserAccount` (full Auth/Firestore/Storage/handle purge), `adminSetUserClaims` (+ `moderateContent`), `onNotificationCreated` (APNs/FCM push fan-out & stale token pruning), `maintainCounters` (atomic clamped `>= 0` likes/comments/follows/posts triggers), and `ogPreview` (crawler-detected Open Graph HTML for `/p/:postId` & `/u/:username`).',
      'Scanline-Aware Cutout & Anatomical Studio Mapping: Rebuilt `src/utils/canvasCutout.ts` with per-scanline cyclorama border tracking, 3.1× warm-chroma (`R-B`) protection preserving cream wool & beige tank tops, and 3×3 Sobel edge-gradient barriers; mapped exact per-model body anchors & natural z-ordering (`shoes: 18`, `bottoms: 24`, `tops: 30`, `outerwear: 42`) in `src/data/studioAnchors.ts` and `src/utils/studioComposite.ts`.',
      'Batch Import, Feedback Inbox, Explore & `/auth/action`: Built `BatchImportModal.tsx` (10-item `writeBatch`), `FeedbackModal.tsx` + `AdminDashboardModal.tsx` Feedback & Bugs tab (`feedback/{ticketId}`), `Explore`/`Following` feed queries (`isEditorialFeatured`), and `AuthActionScreen.tsx` (`resetPassword` / `verifyEmail` oobCode handler).',
      '2026 Store Packaging & Payload Limits: Configured `capacitor.config.ts`, `src/utils/platform.ts` (Camera, Multi-Photo Picker, Push, Share, Universal/App Links, StatusBar, Haptics), `ios/App/App/PrivacyInfo.xcprivacy`, `Info.plist.template`, `android/variables.gradle` (`targetSdkVersion = 36`), `build.gradle.16kb.template`, Guideline 3.1.1 guard (`subscriptionService.ts`), and `firestore.rules` length caps (`bio <= 200`, `caption <= 500`, `comment <= 280`, `feedback <= 1000`, images `< 10 MB`).',
    ],
  },
  {
    version: 'v2.2.0',
    date: '2026-11-28',
    title: '2D Editorial Lookbook Studio, Opening Closet Doors, Background Cutout Editor & 3 Languages',
    techTitle:
      '2D Photorealistic Lookbook Studio, Pure-Canvas Cutout Editor, Visual Outfit Calendar & EN/FR/ES Localization',
    summary:
      'Introduced the real-photo 2D dressing room inspired by classic digital closets, complete with swinging walnut closet doors, background removal tools, personal avatar options, a visual outfit calendar, and English, French, and Spanish support.',
    tag: 'Major Release',
    highlights: [
      'Real-Photo 2D Dressing Studio: Style outfits on 5 realistic editorial models (Feminine Regular/Curvy/Petite and Masculine Regular/Athletic) inside a warm studio room, plus 3 starter pieces you can try on immediately even before uploading your own closet.',
      'Swinging Walnut & Gold Closet Doors: Opening My Closet or the Avatar Studio welcomes you with MEFE’s walnut double doors swinging open (with a Replay button and automatic skip if you prefer Reduced Motion).',
      'Interactive Photo Cutout Editor (Zero AI): Clean plain backgrounds off your clothing photos with one click, tap areas with the Magic Wand, or touch up edges with the Soft Eraser, Restore Brush, and Undo/Redo.',
      'Personalize Your Model Two Ways: Keep a studio model and optionally blend your own face onto it with simple sliders, OR upload a full-body photo of yourself with alignment guides.',
      'Visual Monthly Outfit Calendar & Streak Counter: Saved outfits float cleanly onto your monthly calendar with Today/Tomorrow/date picking and an automatic Daily Streak flame counter.',
      'Full Multi-Language Support (English, Français, Español): Switch the entire app—including daily fashion quotes—between English, French, and Spanish from the Sign-In screen, Menu, or Settings, with a cleaner header.',
    ],
    techHighlights: [
      '2D Studio Asset Pipeline (`public/assets/studio2d/`): Integrated 10 curated studio assets (`closet_doors.jpg`, `stage_bg.jpg`, 5 `bodies/*.jpg`, 3 `starter/*.jpg`) with strict zero-AI/ML architecture.',
      'Iterative Pure-Canvas Background Cutout (`src/utils/canvasCutout.ts` & `PhotoCutoutModal.tsx`): Implemented non-recursive typed-array flood-fill with soft alpha edge feathering, cached `OffscreenCanvas`/blob URLs, Magic Wand, Eraser, Restore Brush, and 20-step `ImageData` Undo/Redo stack.',
      '3D CSS Perspective Entrance (`ClosetDoorsIntro.tsx`): Exact 50% vertical seam split (`rotateY(±105deg)`, `perspective: 1400px`) gated once per session via `sessionStorage` and respecting `prefers-reduced-motion` + user Reduced Motion setting.',
      'Avatar Personalization & Transparent Calendar Export (`AvatarPersonalizeModal.tsx`, `OutfitCalendar.tsx`, `studioComposite.ts`): Added feathered radial-ellipse face overlay (`x`, `y`, `scale`, `rotation`, `brightness`, `warmth`), full-body upload flow, and `360×720` transparent WebP composite export for `aspect-[1/2.1]` calendar cells.',
      'Complete `i18next` Localization (`src/i18n/translations.ts` & `src/data/mefeQuotes.ts`): Translated all screens, modals, navigation, and 48+ daily quotes across `en`, `fr`, and `es`; removed header "Synced" badge clutter.',
    ],
  },
  {
    version: 'v2.1.0',
    date: '2026-11-28',
    title: 'Real Password-Protected Accounts, Full Social Profiles, Espresso Dark Mode & Honest Wardrobe Insights',
    techTitle:
      'Strict Auth Gate, Atomic @username Profiles, Social Graph, 5-Section Settings, Espresso Dark Theme & Deterministic Telemetry',
    summary:
      'Transformed MEFE into a true multi-user social wardrobe platform with private password-protected accounts, customizable profiles, followers, notifications, Espresso Dark Mode, and 100% real wardrobe stats.',
    tag: 'Major Release',
    highlights: [
      'Private Password-Protected Accounts & Guided Setup: Sign up or log in with Email & Password (with live strength checks), Google, or Apple—with zero demo shortcuts—followed by a quick 3-step onboarding to claim your unique @username and style vibes.',
      'Customizable Social Profiles (@username): Add a 3:1 cover banner, circular profile photo, bio, pronouns, location, website, style vibe tags, and a pinned Daily MEFE Philosophy quote, plus Looks, Lookbook, Saved, and Liked tabs.',
      'Followers, Private Accounts, Search & Notifications: Make your account Public or Private (with approve/decline follow requests), search across People, Posts, Closet, and Outfits, and track likes, comments, and follows in the Notifications drawer.',
      'Complete Settings & Espresso Dark Mode: Switch between Warm Cream Light, Espresso Dark, and System themes, manage Blocked/Muted accounts, set daily mood and outfit reminder times, export all your data as JSON, or permanently delete your account anytime.',
      '100% Real Wardrobe Insights (Zero Fake Numbers): Track genuine wear counts, cost-per-wear, top mood-boosting colors and categories, and pieces you haven’t worn in 30+ days—computed strictly from your real Closet and Mood Journal check-ins.',
    ],
    techHighlights: [
      'Strict Auth & 3-Step Onboarding (`AuthScreen.tsx`, `OnboardingFlow.tsx`): Enforced 5-rule password policy, anti-enumeration login errors, atomic Firestore transaction handle registry (`usernames/{usernameLower}`), and `onboardingCompleted` gate.',
      'Social Graph & Safety (`ProfileScreen.tsx`, `SearchScreen.tsx`, `NotificationsDrawer.tsx`): Implemented composite doc IDs (`follows/{followerId}_{followingId}`, `follow_requests/{requesterId}_{targetId}`), owner-only `bookmarks`, `blocks`, `mutes`, `notifications`, and `users/{uid}/private/account` PII isolation.',
      'Settings, Theme & Deterministic Analytics (`SettingsScreen.tsx`, `InsightsScreen.tsx`, `MoodJournalScreen.tsx`): Added `[data-theme="dark"]` Espresso CSS token system (`src/index.css`), `0/3` check-in calibration gate, Recharts category alignment charts, real cost-per-wear calculations, and Admin confirmation dialogs (`AdminDashboardModal.tsx`).',
    ],
  },
  {
    version: 'v2.0.0',
    date: '2026-11-28',
    title: 'Official MEFE Coat-Hanger Logo, Cloud Foundation & Store Compliance Pages',
    techTitle:
      'Cloud-First Foundation, Official Brand Monogram, Legal Compliance Routes & Adaptive Multi-Device Layout',
    summary:
      'Launched MEFE’s official brushed-gold coat-hanger logo, cloud foundation, public privacy/terms/account-deletion compliance pages, and responsive layouts from small phones to desktops.',
    tag: 'Major Release',
    highlights: [
      'Official MEFE Coat-Hanger Monogram: Integrated MEFE’s brushed-gold coat-hanger logo across the header, app icon, favicon, and sign-in experience.',
      'Privacy, Safety & Legal Transparency: Added dedicated Privacy Policy, Terms of Service, Community Guidelines, and Account Deletion pages accessible anytime—even before signing in.',
      'Built for Every Screen Size: Smooth adaptive navigation across phones, foldables, tablets, and desktop monitors, plus Shop Similar partner store cards.',
    ],
    techHighlights: [
      'Brand & PWA Assets (`public/mefe-logo.jpg`, `public/site.webmanifest`, `MefeSymbol.tsx`): Replaced placeholder icons with official MEFE monogram and installable PWA manifest.',
      'Store Compliance Routes (`PublicCompliancePage.tsx`, `LegalModal.tsx`, `ShopSimilarDrawer.tsx`): Added unauthenticated `/privacy`, `/terms`, `/community-guidelines`, and `/delete-account` pages plus HTTPS-validated affiliate partner store cards.',
      'Adaptive Layout & Foldable CSS (`src/index.css`, `Navigation.tsx`): Implemented `100dvh`, `viewport-fit=cover`, safe-area insets, 44px touch targets, `>=16px` inputs, and CSS Viewport Segments API rules for dual-screen foldables.',
    ],
  },
  {
    version: 'v1.4.0',
    date: '2026-10-08',
    title: 'Early Prototype Hosting & Initial Language Setup',
    techTitle: 'Initial Static Build & Early Localization Scaffolding',
    summary: 'Early static deployment setup and foundational multi-language strings.',
    tag: 'Feature',
    highlights: [
      'Set up the initial static web build for early testing.',
      'Added the first English, French, and Spanish wording foundations.',
    ],
    techHighlights: [
      'Configured initial static Vite bundle and early `en`/`fr`/`es` translation keys (later superseded by Firebase Hosting CDN and full `i18next` coverage in v2.2–v2.3).',
    ],
  },
];
