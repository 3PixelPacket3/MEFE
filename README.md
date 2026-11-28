# MEFE — Mindful Wardrobe, Avatar Studio & Style Intelligence

> **“Pick the feeling first. Then dress for it.”**

![MEFE Monogram Logo](./public/mefe-logo.jpg)

**MEFE** is a cloud-first, cross-device wardrobe curation, personalized Avatar Studio, visual outfit calendar, and daily mood journal application built for **Web (PWA)**, **Apple App Store (iOS via Capacitor)**, and **Google Play Store (Android via Capacitor)**.

---

## Key Features (v2.0)

- **Real-Time Firebase Cloud Sync & Offline Cache:** Cloud Firestore (`onSnapshot`) with multi-tab IndexedDB persistence, WebP-compressed Firebase Storage uploads (max 1400px, 0.82 quality), automatic one-time legacy `localStorage` migration, and a live header Sync indicator (`Synced` / `Syncing...` / `Offline`).
- **Zero Client-Side Secrets (Firebase Cloud Functions Gen 2):** All Gemini AI analysis, vision auto-tagging, visual similar-product matching, avatar generation, content moderation, admin claims, and permanent account deletion execute exclusively in authenticated Cloud Functions (`functions/src/index.ts`).
- **3D Opening Closet Doors Intro:** Warm walnut and brushed champagne-gold double doors featuring the MEFE coat-hanger monogram open once per session (and automatically respect `prefers-reduced-motion`).
- **Personalized Avatar Studio & ’90s Clueless Rail:** Face + Full-Body guided uploader with mandatory biometric privacy consent and instant source-photo deletion option; instant 2D garment layering with client-side background-removal cutouts, AI Try-On Preview, and spoken AI Stylist feedback via Web Speech API.
- **Visual Outfit Calendar & Daily Intention Streak:** 7-column monthly grid rendering tall `360×720` WebP dressed-avatar thumbnails directly inside day cells, a Daily Intention Streak counter (`🔥 N`), mood dots synced from the Journal, and a tablet/desktop split-pane inspector.
- **Closet Create/Edit & Camera Roll:** Create or edit garments with separate **Take Photo** and **Camera Roll** buttons (without forced `capture` attribute), aspect cropper, WebP compression, PNG background cutout, optional brand/price tracking, and AI Auto-Tag prefill.
- **Daily MEFE Welcome Quotes (EN / FR / ES):** 48+ original quotes deterministic by local date across devices, with shuffle and a *“Dress for this feeling →”* launch into Avatar Studio.
- **Shop Similar 2.0:** Visual product matching cards with skeleton loading, 24-hour Firestore query cache, Admin-managed retailer partner chips, and a conspicuous FTC affiliate disclosure banner.
- **App Store, Play Store & Foldable Ready:** Sign in with Apple + Google + Email, Report & Block UGC safety, first-post Community Guidelines EULA, in-app JSON Data Export & Permanent Account Deletion, standalone compliance routes (`#/privacy`, `#/terms`, `#/community-guidelines`, `#/delete-account`), Capacitor config (`capacitor.config.ts`), safe-area insets, tablet Navigation Rail, and foldable Viewport Segments support.
- **Patch Notes:** Unobtrusively accessible from the Footer and Menu (`Patch Notes (v2.0.0)`).

---

## Documentation (`docs/`)

All platform blueprints are versioned alongside the codebase and updated for v2.0:

1. [MEFE Architecture Plan](./docs/MEFE-Architecture-Plan.md) — Technology stack, WCAG 2.2 AA design system, feature logic, and cloud security architecture.
2. [MEFE Data Schema & Security Rules](./docs/MEFE-Data-Schema.md) — Complete Firestore collection schemas, composite indexes, and Firestore/Storage rules.
3. [MEFE Navigational Breakout](./docs/MEFE-Navigational-Breakout.md) — Adaptive screen-by-screen UI/UX specification across mobile, foldable, tablet, and desktop viewports.

---

## Local Development

### Prerequisites
- Node.js 22+
- Firebase CLI (`npm install -g firebase-tools`) for deploying rules and Gen 2 Cloud Functions

### Install & Run Web App
```bash
npm install --legacy-peer-deps
cp .env.example .env
npm run dev
```

### Typecheck & Build
```bash
# Web application
npm run lint
npm run build

# Firebase Cloud Functions (Gen 2)
cd functions
npm install
npm run lint
npm run build
```

---

## Environment Variables & Secrets

### Client (`.env` / GitHub Actions Repository Secrets)
Never place `GEMINI_API_KEY` or server credentials in `VITE_*` variables.
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_FIREBASE_APPCHECK_KEY` (reCAPTCHA v3 site key)
- `VITE_FIREBASE_FUNCTIONS_REGION` (default `us-central1`)

### Backend Secrets (Firebase Cloud Functions Gen 2)
```bash
firebase functions:secrets:set GEMINI_API_KEY
firebase functions:secrets:set PRODUCT_SEARCH_API_KEY
```

### Firebase Auth Console Setup
- Enable **Google**, **Apple** (configure Apple Services ID, Team ID, Key ID, and private key), and **Email/Password** providers under **Authentication → Sign-in method**.
- Enforce **App Check** (reCAPTCHA v3 for Web, App Attest for iOS, Play Integrity for Android) prior to production store launch.

---

## Deployment

### GitHub Pages (Automated)
Pushing to `main` triggers `.github/workflows/deploy.yml` and publishes the static bundle to GitHub Pages.

### Firebase Rules, Indexes & Cloud Functions
```bash
firebase deploy --only firestore:rules,firestore:indexes,storage,functions
```

### Native iOS & Android Builds (Capacitor)
```bash
npm install @capacitor/core @capacitor/cli @capacitor/ios @capacitor/android @capacitor/camera @capacitor/haptics
npm run build
npx cap add ios
npx cap add android
npx cap sync
npx cap open ios      # Build & archive in Xcode
npx cap open android  # Build AAB in Android Studio
```
