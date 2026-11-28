import { PatchNoteEntry } from '../types';

export const PATCH_NOTES: PatchNoteEntry[] = [
  {
    version: 'v2.3.1',
    date: '2026-11-28',
    title:
      'Live Cloud Deployment, Non-AI Editorial Iconography, Security Edge-Cases & Native Mobile UX Polish',
    tag: 'Improvement',
    highlights: [
      'Pure Editorial Iconography: Replaced all AI-style sparkle icons across Navigation, Wardrobe Rail ("Try Starter Pieces"), Cutout Editor, Batch Import, Explore Picks, and Patch Notes with bespoke fashion & mindfulness icons (Compass, Shirt, Scissors, Award, Bookmark).',
      'Security & Storage Hygiene Hardening: Added Firestore rules blocking comments/likes from blocked accounts, automatic Firebase Storage orphan file cleanup on closet/outfit/post/avatar/banner deletes or replacements, and Root Founder UID anchoring alongside oharajoshua333@gmail.com for Apple Hide-My-Email continuity.',
      'Mobile & Foldable Touch Polish: Added >=24px stage edge gutter + touch-action: none to prevent OS back-swipe conflicts in 2D Avatar Studio, interactive two-finger pinch-to-zoom & 2D touch drag framing in ImageCropModal, pull-to-refresh on Feed & Closet, unsaved work confirmation guards on Studio & Mood Journal, and a non-blocking offline sync pill.',
      'Production Build & Store Readiness: Added automatic post-build .map stripping for Firebase Hosting, expanded iOS PrivacyInfo.xcprivacy SDK disclosures (CrashData, PerformanceData, DeviceID), Universal Links paths (/p/*, /u/*, /auth/action), and one-click Explore Feed editorial seeding.',
    ],
  },
  {
    version: 'v2.3.0',
    date: '2026-11-28',
    title:
      'Production Launch Readiness: Pure-Firestore Cloud Architecture, Executive Role Hierarchy, Anatomically Mapped 2D Studio, Batch Import & 2026 Store Packaging',
    tag: 'Major Release',
    highlights: [
      '100% Cloud Firestore & Firebase Storage Architecture: Replaced all legacy localStorage app-data persistence with multi-tab IndexedDB persistentLocalCache, Firebase Hosting security/CSP headers, multi-environment (.firebaserc dev/prod) ops, App Check (ReCaptchaEnterpriseProvider), and Sentry + Crashlytics error observability.',
      'Executive Role Hierarchy & Verified Owner Badges: Root Founder protection for oharajoshua333@gmail.com alongside Head Admin, Co-Owner, Head of Content, and Moderator roles, Champagne-Gold & Cocoa "👑 Owner" badges across Profile, Feed, Comments, and Search, plus an in-app Team Roles & Owner Tags manager in Settings.',
      '5 Gen-2 Cloud Functions & Dynamic Link Previews: Server-side deleteUserAccount wipe, adminSetUserClaims, APNs/FCM push notifications (onNotificationCreated), atomic clamped social counters (maintainCounters), and dynamic Open Graph previews (ogPreview) for /p/:postId and /u/:username.',
      'Anatomically Mapped 2D Editorial Studio Upgrade: Scanline-aware cyclorama background cutout with 3.1× warm-chroma protection (preserving cream wool & beige garments 100% intact), zero-clipping 1:2 portrait framing across all 5 editorial models, drag-and-drop from rail, direct stage drag + corner resize + nudge D-pad + W-/W+ fit controls.',
      'Multi-Photo Closet Batch Import, Explore Feed, Bug Inbox & Branded /auth/action: Import up to 10 closet photos at once with one-tap Auto Clean Backdrop, browse cold-start Explore (with Editorial Picks) & Following tabs, submit diagnostic tickets to the Admin Feedback & Bugs inbox, and complete password resets/verifications inside MEFE’s Warm Cream UI.',
      '2026 Apple App Store (iOS 26 SDK) & Google Play (Android 16 API 36 / 16 KB Page Size) Packaging: Complete PrivacyInfo.xcprivacy, Universal Links & Android App Links (.well-known), Guideline 3.1.1 native IAP guard, and verified multi-viewport layouts from Samsung Z Fold cover (344px) to desktop.',
    ],
  },
  {
    version: 'v2.2.0',
    date: '2026-11-28',
    title: '2D Photorealistic Editorial Lookbook Studio, Zero-AI Cutout Editor & Full EN/FR/ES Localization',
    tag: 'Major Release',
    highlights: [
      '100% 2D Photorealistic Editorial Lookbook Studio: Real studio photography stage (stage_bg.jpg), 5 editorial models (Feminine Regular/Curvy/Petite & Masculine Regular/Athletic), and non-destructive Starter Wardrobe pieces (Terracotta Linen Blazer, Cream Wide-Leg Trousers, Espresso Penny Loafers) with instant layering, drag-to-nudge, scale, and z-index controls.',
      'Zero-AI Pure-Canvas Transparency Pipeline & Cutout Editor: Fast iterative stack-based perimeter flood-fill with 1–2px soft edge feathering auto-removes studio white backdrops in memory, paired with an interactive Cutout Editor (Auto Clean Backdrop, Magic Wand Tap, Soft Eraser, Restore Brush, and Undo/Redo history) for Closet items and Personal Avatars.',
      'MEFE Walnut & Gold 3D Opening Closet Doors: Real fluted walnut double doors with brushed-gold coat-hanger monogram split along the exact 50% vertical seam, swinging open in 3D CSS perspective on first Closet/Studio entry per session (with an on-demand Replay Closet Entrance button and full Reduced Motion support).',
      'Two Zero-AI Avatar Personalization Modes: Pick any MEFE Editorial Model with an optional feathered oval Face Swap (X/Y, scale, rotation, brightness, warmth sliders) OR upload your own Full-Body Photo guided by standing alignment lines and cleaned in the Cutout Editor.',
      'Alta-Style Visual Calendar & Transparent 360×720 Snapshot Export: Saving an outfit composites a crisp 360×720 transparent WebP figure (no backdrop box) that floats cleanly on tall calendar cells, paired with a Today/Tomorrow/mini-month schedule picker and real Daily Streak flame counter.',
      'Full Multi-Language Application Support (English, Français, Español): Complete localization across Auth, Navigation, Closet, Cutout Editor, Avatar Studio, Calendar, Journal, Insights, Profile, Settings, Notifications, Menu, and Footer, plus a clean header with zero "Synced" badge clutter and high-contrast quote icons.',
    ],
  },
  {
    version: 'v2.1.0',
    date: '2026-11-28',
    title: 'Password-Protected Social Profiles, Full Settings, Espresso Dark Mode & Real Data Telemetry',
    tag: 'Major Release',
    highlights: [
      'Strict Password-Protected Account Gate: Dedicated MEFE Sign In / Create Account screen with live 5-rule password strength checks, Forgot Password flow, Google & Apple sign-in, and 3-step first-time Onboarding setup (zero demo switchers).',
      'Full Social Profiles (@username): Atomic unique @handle registry, cropped 3:1 cover banners and 1:1 avatars, bio/pronouns/location/website/style vibes, pinned Daily MEFE Quote, and Looks, Lookbook, Saved, and Liked tabs.',
      'Followers, Private Accounts & Notifications Center: Follow public accounts or approve/decline follow requests on private accounts, real-time Likes/Comments/Follows notifications drawer, and global Search across @people, posts, closet, and outfits.',
      'Complete 5-Section Settings & Espresso Dark Mode: Account & Security (Change Email/Password, Re-Authenticated Account Deletion), Warm Cream Light / Espresso Dark / System themes, Reduced Motion, Currency, Privacy & Safety (Blocked & Muted lists), and JSON Data Export.',
      '100% Deterministic Wardrobe Data & Insights: Zero placeholder metrics—all wear counts, cost-per-wear, category charts, top mood color, and unworn 30+ day pieces compute directly from real Closet and Mood Journal records, alongside hardened Admin Console confirmation dialogs.',
    ],
  },
  {
    version: 'v2.0.0',
    date: '2026-11-28',
    title: 'Cloud-First Architecture, Official Monogram & Store Readiness',
    tag: 'Major Release',
    highlights: [
      'Firebase Cloud Persistence: Real-time Firestore subscriptions with multi-tab IndexedDB offline caching, WebP Firebase Storage uploads, and strict Firestore/Storage Security Rules.',
      'Official MEFE Coat-Hanger Monogram integrated across header, PWA manifest, and favicon.',
      'App Store, Play Store & Foldable Ready: Sign in with Apple, Report & Block UGC safety, JSON Data Export, Permanent Account Deletion, standalone compliance routes, and Capacitor native config.',
    ],
  },
  {
    version: 'v1.4.0',
    date: '2026-10-08',
    title: 'GitHub Pages Static Build & Multi-Language Foundation',
    tag: 'Feature',
    highlights: [
      'Configured GitHub Actions static deployment workflow for GitHub Pages.',
      'Added initial English, French, and Spanish localization foundations.',
    ],
  },
];
