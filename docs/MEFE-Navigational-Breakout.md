# MEFE Navigational Breakout & Screen Specification (v2.0)

## Global Shell (Always Visible on Web; Native-Optimized in Capacitor)
- **Top Bar (`Navbar.tsx`):**
  - Official MEFE coat-hanger gold monogram logo (`public/mefe-logo.jpg`) + brand title (*“Pick the Feeling First”*).
  - Global search bar filtering Closet items by title, brand, color, occasion, and emotional vibe.
  - Subtle **Cloud Sync Status Indicator** (`Synced`, `Syncing...`, `Offline`) driven by Firestore snapshot metadata (`hasPendingWrites`).
  - Language selector (`EN | FR | ES`), Admin Console badge (Admins only), PWA Install button (hidden automatically inside native Capacitor builds), Sign In / Account button, and Profile Avatar button.
- **Compact Daily Quote Strip (`App.tsx`):** Displays today’s deterministic localized MEFE quote with a one-tap *“Dress for this feeling →”* launcher into Avatar Studio (dismissible).
- **Adaptive Navigation (`Navigation.tsx`):**
  - **Mobile (`<768px`):** Sticky 5-icon bottom bar (Feed, Closet, Outfits, Mood Journal, Menu) with safe-area bottom insets and 48px tap targets. On sub-360px cover screens (Galaxy Z Fold), text labels hide cleanly to preserve spacing.
  - **Tablet (`768px–1023px`):** Collapsible left vertical **Navigation Rail**.
  - **Desktop (`>=1024px`):** Full left vertical sidebar with Daily Alignment quick card.
- **Unobtrusive Patch Notes & Compliance Footer (`Footer.tsx` & `PatchNotesModal.tsx`):**
  - Automatically hidden inside native Capacitor builds.
  - Provides subtle links to **Privacy**, **Terms**, **Guidelines**, **Delete Account**, and **Patch Notes (`v2.0.0`)** without interrupting core workflows.

---

## 1. My Closet Screen (`ClosetScreen.tsx` & `ClosetItemModal.tsx`)
- **Top Action:** Prominent Cocoa Brown **Add New Item** button.
- **Filter Ribbon:** Horizontally scrolling category pills (`All`, `Tops`, `Bottoms`, `Dresses`, `Outerwear`, `Shoes`, `Accessories`).
- **Responsive Multi-Column Grid:** Scales smoothly from 2 columns (mobile) → 3 (tablet) → 4–5 (desktop). Each card displays wear count, transparent cutout badge (when generated), emotional vibe tags, and a quick **Edit** pencil action.
- **Create / Edit Item Modal (`ClosetItemModal.tsx`):**
  - Separate **Take Photo** and **Choose from Camera Roll** buttons (no forced `capture` attribute).
  - Automatic WebP compression (max 1400px, 0.82 quality) & Firebase Storage upload (deleting replaced Storage assets on edit).
  - One-click **Remove Background** PNG cutout generator for Avatar Studio layering.
  - One-click **AI Auto-Tag Prefill** button (`autoTagClosetItem`).
  - Optional Brand & Purchase Price fields (showing cost-per-wear in the Detail overlay).
- **Item Detail Overlay:** High-res photo, Use For & Emotional Vibe tags, palette, last worn date, **Edit Item**, **Delete**, and **Shop Similar** CTA.

---

## 2. Avatar Studio & Visual Calendar Screen (`OutfitsScreen.tsx`)
- **Opening Animation (`ClosetDoorsIntro.tsx`):** 900ms 3D warm walnut & brushed-gold double doors with the MEFE coat-hanger crest swinging open once per session (skips on `prefers-reduced-motion`).
- **Header Controls:** **Setup / My Avatar** CTA + `[Studio] | [Calendar Plan]` toggle.
- **Avatar Studio View (`OutfitBuilder.tsx`):**
  - Never displays an ambiguous blank box—always shows the user’s personalized avatar or an intentional couture mannequin with a clear **Personalize Your Avatar** CTA.
  - First-visit interactive guide bar (dismissible).
  - **Avatar Setup Modal (`AvatarSetupModal.tsx`):** Mandatory biometric/photo privacy consent checkbox, immediate source-photo deletion toggle, and guided Face + Full-Body uploaders (Camera & Camera Roll).
  - **Instant 2D Layering + Scale Controls:** Tap or drag items from the ’90s *Clueless* tabbed wardrobe rail to snap garments onto smart body zones (`tops`, `outerwear`, `dresses`, `bottoms`, `shoes`, `accessories`).
  - **AI Stylist Voice & AI Try-On Preview:** Spoken stylist feedback via Web Speech API + realistic full-body try-on trigger + Report AI Output safety control.
  - **Save & Schedule Bar:** Multi-date Schedule picker (`Today`, `Tomorrow`, `+ Add Date`) that generates and uploads a `360×720` WebP dressed-avatar snapshot.
- **Visual Calendar View (`OutfitCalendar.tsx`):**
  - Header with **Daily Intention Streak** flame counter (`🔥 N`).
  - 7-column monthly grid displaying vertical full-body dressed-avatar thumbnails in scheduled cells, mood dots on journaled days, and subtle `+` buttons on empty days.
  - Mobile bottom sheet & tablet/desktop split-pane inspector with quick actions: **Edit Look**, **Log Mood**, **Share**, and **Schedule/Assign**.

---

## 3. Mood Journal Screen (`MoodJournalScreen.tsx`)
- **Daily Check-In Card:** Date selector, 1–10 mood slider, **What did you wear?** selector that **auto-suggests** the day’s scheduled Calendar outfit, emotion chips, reflection textarea, and AI sentiment analysis.
- **History Feed:** Reverse-chronological entries with inline **Edit** and **Delete** controls.
- **Wellness Notice:** Clear non-medical personal reflection disclaimer.

---

## 4. Data & Insights Screen (`InsightsScreen.tsx`)
- 4 summary telemetry cards, **Power Color** and **Top Mood-Boosting Outfit** hero banners, interactive Recharts bar chart (Mean Mood vs. Wear Frequency), Color Palette Telemetry table, AI Narrative Synthesis (via `generateInsights` Cloud Function) with **Report AI Output**, and non-medical wellness disclaimer.

---

## 5. Social Feed Screen (`SocialFeedScreen.tsx`)
- **Feed Filter:** `Friends & Admin` (default) vs. `All Community`.
- **Share Your Look Modal:** Three clear media options: **(1) Take Photo**, **(2) Camera Roll**, **(3) Share Saved Outfit**, with integrated aspect cropper (`4:5`, `1:1`, `Original`) and WebP compression.
- **UGC Safety:** First-post Community Guidelines / EULA acceptance modal, **Report Post**, **Report Comment**, and instant **Block User** filtering.

---

## 6. Profile, Daily Quote & Store Compliance (`UserProfileModal.tsx`, `AuthModal.tsx`, `PublicCompliancePage.tsx`)
- **Profile Welcome Quote Card:** Warm Cream & Champagne Gold quote card deterministic by local date (EN/FR/ES), Shuffle button, and *“Dress for this feeling →”* CTA.
- **Authentication:** Sign in with Apple, Sign in with Google, and Email/Password.
- **Portability & Deletion:** One-tap **Export JSON**, self-service **Reset Data**, and permanent **Delete Account** (`deleteUserAccount` Cloud Function), plus standalone public routes (`#/privacy`, `#/terms`, `#/community-guidelines`, `#/delete-account`).

---

## 7. Admin Console (`AdminDashboardModal.tsx`)
- Visible strictly to verified Admins (`role === 'admin'`).
- **User Management:** Search users, manage Admin claims, toggle Premium override, send Password Reset, and Mute/Ban via `adminSetUserClaims`.
- **Structured Retailer Manager:** Strictly structured Firestore JSON partner cards with HTTPS validation (raw HTML injection removed).
- **Moderation Queue & Audit Trail:** Review and resolve user/AI safety reports alongside immutable `admin_audit_logs`.
