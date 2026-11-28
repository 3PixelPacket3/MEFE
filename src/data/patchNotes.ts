import { PatchNoteEntry } from '../types';

export const PATCH_NOTES: PatchNoteEntry[] = [
  {
    version: 'v2.0.0',
    date: '2026-11-28',
    title: 'Cloud-First Production Architecture, Avatar Studio & Store Readiness',
    tag: 'Major Release',
    highlights: [
      'Firebase Cloud Sync: Real-time Firestore subscriptions with multi-tab IndexedDB offline caching, WebP Firebase Storage uploads, legacy localStorage migration, and live header Sync status badge.',
      'Zero Client-Side Secret Exposure: Moved all Gemini AI Insights, Vision Auto-Tagging, Stylist Dialogue, Similar Product Search, Avatar Try-On, Account Deletion, and Admin Claims into Firebase Cloud Functions (Gen 2).',
      'Official MEFE Coat-Hanger Monogram integrated across header, PWA manifest, favicon, and 900ms 3D Walnut & Gold Opening Closet Doors animation.',
      'Personalized Avatar Studio: Guided Face + Full-Body setup with explicit biometric privacy consent, instant 2D garment layering with background-removal cutout, Clueless wardrobe rail with spoken AI stylist feedback, and AI Try-On Preview.',
      'Visual Outfit Calendar: 7-column monthly grid showing full-body dressed avatar thumbnails, Daily Intention Streak flame counter, Schedule Date(s) picker on save, and split-pane/bottom-sheet day inspector.',
      'Profile Welcome Quotes: 48+ original EN/FR/ES quotes deterministic by local date with shuffle and "Dress for this feeling" quick-launch.',
      'Camera Roll & Closet Editing: Clear Take Photo, Camera Roll (no forced camera capture), and Share Saved Outfit flows with aspect cropper; full Create/Edit mode for Closet items with AI Auto-Tag and Background Removal.',
      'Shop Similar 2.0: Live similar product cards with skeleton loading, AI-refined garment search queries, Admin-managed retailer chips, and FTC affiliate disclosure.',
      'App Store, Play Store & Foldable Ready: Sign in with Apple, Report & Block UGC safety, Community Guidelines acceptance, Export My Data (JSON), permanent Delete Account, standalone legal routes, Capacitor native config, safe-area insets, tablet nav rail, and dual-screen viewport segments.',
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
      'Introduced Demo Profile (Camille Laurent) and Admin Console role preview.',
    ],
  },
  {
    version: 'v1.0.0',
    date: '2026-10-01',
    title: 'MEFE Prototype Scaffold',
    tag: 'Improvement',
    highlights: [
      'Initial wardrobe catalog, drag-and-drop outfit canvas, 1–10 mood journal slider, social feed, and Recharts category analytics.',
    ],
  },
];
