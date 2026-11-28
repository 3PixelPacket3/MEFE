# MEFE — Mindful Wardrobe, Outfit Studio & Social Style Journal

> **“Pick the feeling first. Then dress for it.”**

![MEFE Monogram Logo](./public/mefe-logo.jpg)

**MEFE** is a password-protected, cloud-first wardrobe curation, Outfit Studio, visual calendar, mood journal, and social style community built for **Web (PWA)**, **Apple App Store (iOS via Capacitor)**, and **Google Play Store (Android via Capacitor)**.

---

## Key Features (v2.1)

- **Strict Password-Protected Account Gate & 3-Step Onboarding:** Unauthenticated visitors see a dedicated MEFE Sign In / Create Account experience (Email/Password with 5-rule strength validation, Forgot Password, Google, and Apple Sign-In), followed by a 3-step first-time setup to claim a unique `@username`, choose style vibes, optionally add a first garment, and configure privacy/reminders.
- **Silent Always-On Cloud Sync & Offline Cache:** Real-time Firestore (`onSnapshot`) subscriptions with multi-tab IndexedDB persistence and WebP-compressed Firebase Storage uploads run silently in the background with zero noisy sync chrome—displaying only a subtle offline notice when network connectivity drops.
- **Full Social Profiles (`@username`), Follow System & Notifications:** Customizable 3:1 cover banners and 1:1 avatars with zoom/pan cropping, bio, pronouns, location, website, style vibes, pinned Daily MEFE Welcome Quote (EN/FR/ES), Public/Private account toggle with Follow Request approval, Bookmarks, and a real-time Notifications Drawer.
- **Global Search & Explore:** Search across `@people`, community posts, your personal closet, and saved outfits from the top bar.
- **100% Deterministic Wardrobe Data & Insights:** Zero hardcoded metrics or AI dependencies—every wear count, cost-per-wear average, high-mood percentage, top mood color, category bar chart, and 30+ day unworn list computes strictly from your real Closet and Mood Journal records.
- **Outfit Studio & Visual Calendar:** Customizable 2D editorial silhouette (body silhouette, skin tone, hairstyle, hair color, optional local base photo), 20 garment cuts, ’90s Clueless Wardrobe Rail, optional Public Lookbook toggle, and a 7-column monthly visual calendar with a Daily Intention Streak counter.
- **Complete 5-Section Settings & Espresso Dark Mode:** Account & Security (Change Email/Password, Email Verification, Re-Authenticated Account Deletion), Light / Espresso Dark / System themes, Reduced Motion, Currency, Privacy & Safety (Private Account, Comment Permissions, Blocked & Muted management), Notifications, and JSON Data Export.
- **Hardened Admin & Moderation Console:** Strictly hidden for non-admin accounts, featuring confirmation dialogs for role/mute/ban actions, self-demote/self-ban protection, password reset triggers, structured HTTPS retailer partner cards, and a community moderation queue.
- **Patch Notes:** Unobtrusively accessible from the Footer, Menu, and Settings (`Patch Notes (v2.1.0)`).

---

## Documentation (`docs/`)

All platform blueprints are versioned alongside the codebase and updated for v2.1:

1. [MEFE Architecture Plan](./docs/MEFE-Architecture-Plan.md) — Technology stack, WCAG 2.2 AA Light & Espresso Dark design system, deterministic feature logic, and cloud security architecture.
2. [MEFE Data Schema & Security Rules](./docs/MEFE-Data-Schema.md) — Complete Firestore collection schemas, composite doc IDs, composite indexes, and Firestore/Storage rules.
3. [MEFE Navigational Breakout](./docs/MEFE-Navigational-Breakout.md) — Adaptive screen-by-screen UI/UX specification across mobile, foldable, tablet, and desktop viewports.

---

## Local Development

### Prerequisites
- Node.js 22+
- Firebase CLI (`npm install -g firebase-tools`) for deploying rules, indexes, and Gen 2 Cloud Functions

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

## Environment Variables & Firebase Console Setup

### Client (`.env` / GitHub Actions Repository Secrets)
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_FIREBASE_APPCHECK_KEY` (reCAPTCHA v3 site key)
- `VITE_FIREBASE_FUNCTIONS_REGION` (default `us-central1`)

### Required Firebase Console Auth Settings
1. **Authentication → Sign-in method:** Enable **Email/Password**, **Google**, and **Apple** (Services ID, Team ID, Key ID, private key).
2. **Authentication → Settings → Password policy:** Enforce min 8 chars, uppercase, lowercase, numeric, and non-alphanumeric symbol.
3. **Authentication → Settings → User actions:** Enable **Email Enumeration Protection**.
4. **App Check:** Enforce reCAPTCHA v3 (Web), App Attest (iOS), and Play Integrity (Android) prior to public launch.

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
