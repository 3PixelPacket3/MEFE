import { PatchNoteEntry } from '../types';

export const PATCH_NOTES: PatchNoteEntry[] = [
  {
    version: 'v2.1.0',
    date: '2026-11-28',
    title: 'Password-Protected Social Profiles, Full Settings, Dark Mode & Real Data Telemetry',
    tag: 'Major Release',
    highlights: [
      'Strict Password-Protected Account Gate: Every session starts behind a dedicated MEFE Sign In / Create Account screen with live 5-rule password strength checks, Forgot Password flow, Google & Apple sign-in, and a 3-step first-time Onboarding setup.',
      'Full Social Profiles (@username): Claim an atomic unique @handle, upload cropped 3:1 cover banners and 1:1 avatars, set pronouns, location, website, and style vibes, pin your favorite Daily MEFE Quote, and browse Looks, Lookbook, Saved, and Liked tabs.',
      'Followers, Private Accounts & Notifications Center: Follow public accounts or approve/decline pending follow requests on private accounts, receive real-time Likes, Comments, and Follow notifications, and search @people, posts, closet items, and outfits globally.',
      'Complete 5-Section Settings & Espresso Dark Mode: Manage Account & Security (Change Email/Password, Delete Account with re-authentication), Light/Espresso Dark/System themes, Reduced Motion, Currency, Privacy & Safety (Blocked & Muted lists), and Reminder preferences.',
      '100% Deterministic Wardrobe Data & Insights: Zero placeholder metrics—all wear counts, cost-per-wear, category charts, top mood color, and unworn 30+ day pieces compute directly from your real Closet and Mood Journal records.',
      'Refined Outfit Studio & Silent Live Sync: Customizable 2D editorial silhouette with 20 garment cuts, ’90s Clueless Wardrobe Rail, seamless background cloud sync without noisy badges, and hardened Admin Console confirmation dialogs.',
    ],
  },
  {
    version: 'v2.0.0',
    date: '2026-11-28',
    title: 'Cloud-First Architecture, Official Monogram & Store Readiness',
    tag: 'Major Release',
    highlights: [
      'Firebase Cloud Persistence: Real-time Firestore subscriptions with multi-tab IndexedDB offline caching, WebP Firebase Storage uploads, and strict Firestore/Storage Security Rules.',
      'Official MEFE Coat-Hanger Monogram integrated across header, PWA manifest, favicon, and 3D Walnut & Gold Opening Closet Doors animation.',
      'Visual Outfit Calendar: 7-column monthly grid showing dressed outfit thumbnails, Daily Intention Streak counter, Schedule Date(s) picker, and day inspector.',
      'Closet Editing & Camera Roll: Dedicated Take Photo and Camera Roll flows with aspect cropper, PNG background cutout, and brand/price tracking.',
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
      'Added English, French, and Spanish localization across navigation, Closet, Outfits, and Journal.',
    ],
  },
  {
    version: 'v1.0.0',
    date: '2026-10-01',
    title: 'MEFE Prototype Scaffold',
    tag: 'Improvement',
    highlights: [
      'Initial wardrobe catalog, outfit canvas, 1–10 mood journal slider, social feed, and Recharts category analytics.',
    ],
  },
];
