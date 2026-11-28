# MEFE Navigational Breakout & Screen Specification (v2.3 Production)

> See also [MEFE Mechanics, Section Walkthrough & Approvals Guide](./MEFE-Mechanics-Walkthrough-and-Approvals-Guide.md) for full workflow mechanics.

## Unauthenticated Gate, `/auth/action` & First-Time Onboarding
- **Branded Splash (`App.tsx`):** Displays the MEFE brushed-gold coat-hanger monogram while Firebase Auth resolves persisted sessions with zero login flicker.
- **Custom Branded Security Action Route (`/auth/action` → `AuthActionScreen.tsx`):** Handles Firebase `resetPassword` and `verifyEmail` `oobCode` links directly inside MEFE's Warm Cream & Champagne Gold UI.
- **Auth Gate (`AuthScreen.tsx`):** Sign In / Create Account / Forgot Password + Google & Sign in with Apple + `EN / FR / ES` switcher + standalone compliance links (`/privacy`, `/terms`, `/community-guidelines`, `/delete-account`). Zero demo switchers.
- **3-Step Onboarding (`OnboardingFlow.tsx`):**
  1. Claim atomic unique `@username`, confirm Display Name, crop `1:1` avatar, and pick `3–6` Style Vibes.
  2. Optional first Closet item capture/upload (or skip).
  3. Account Privacy (`Public` vs. `Private`) & Daily Mood Check-In reminder time.

---

## Global Shell & Deep-Link Permalinks
- **Deep Links & Crawler Previews (`App.tsx` + `ogPreview`):**
  - `/p/:postId` opens and highlights the target post in Social Feed (while serving rich Open Graph cards to iMessage, WhatsApp, Instagram, Slack, Discord, and X crawlers).
  - `/u/:username` opens the target creator's `ProfileScreen` directly (and resolves iOS Universal Links / Android App Links via `listenNativeAppUrlOpen`).
- **Top Bar (`Navbar.tsx`):** Official MEFE monogram, Global Search launcher, web-only `PWAInstallButton` (hidden in native Capacitor shells), Notifications Bell with unread count badge, and Single Profile Avatar Dropdown. Zero noisy sync badges.
- **Adaptive Navigation (`Navigation.tsx`):**
  - **Z Fold Cover (`<360px`):** 5-icon bottom bar with auto-hidden text labels (`44px` tap targets, zero horizontal overflow).
  - **Mobile (`360px–767px`):** Sticky 5-tab bottom bar (`Feed`, `Closet`, `Outfits`, `Journal`, `Menu`) with Dynamic Island / Android 16 edge-to-edge safe areas.
  - **Tablet & Foldable Inner (`768px–1023px`):** Collapsible vertical Navigation Rail + split-pane views.
  - **Desktop (`>=1024px`):** Full left editorial sidebar + multi-column grids.

---

## Core Screens (v2.3)
1. **Social Feed (`SocialFeedScreen.tsx`):**
   - Sticky segmented **`Explore`** (cold-start default with pinned `✨ MEFE Editorial Pick` posts) and **`Following`** tabs.
   - Champagne-Gold & Cocoa **`👑 Owner`** and Executive Role pills (`UserRoleBadges.tsx`) on post headers and comments.
   - Share Look modal with Camera, Camera Roll, Saved Outfit, Visibility picker, and Staff **`Feature on Explore`** toggle.
2. **My Closet (`ClosetScreen.tsx`, `ClosetItemModal.tsx`, `BatchImportModal.tsx`):**
   - **`+ Add New Item`** + **`Batch Import (Up to 10)`** multi-photo queue with bulk defaults, quick category/cut/color chips, one-tap Auto Clean Backdrop, and atomic batch upload.
3. **2D Photorealistic Editorial Avatar Studio & Alta Visual Calendar (`OutfitsScreen.tsx`, `OutfitBuilder.tsx`, `OutfitCalendar.tsx`):**
   - Walnut & Gold 3D Opening Closet Doors (`closet_doors.jpg`), strict `1:2` `object-contain` stage across 5 editorial models (zero head clipping), 100% opaque warm-cream garment preservation, 3 dressing modes (Tap, Drag-and-Drop from Rail, Direct Stage Drag + Corner Resize + D-Pad + `W-/W+` Fit), and `360×720` transparent WebP calendar figures.
4. **Mood Journal & Deterministic Insights (`MoodJournalScreen.tsx`, `InsightsScreen.tsx`):**
   - `1–10` daily alignment check-in incrementing real garment wear counts, unlocking deterministic cost-per-wear, category, and color mood charts after 3 check-ins.
5. **Social Profile (`ProfileScreen.tsx`) & Global Search (`SearchScreen.tsx`):**
   - `3:1` banner, `1:1` avatar, `👑 Owner` & executive role badges, Share Profile (`/u/:username`), Daily MEFE Philosophy shuffle/pin, and `Looks / Lookbook / Saved / Liked` tabs.
6. **Settings (`SettingsScreen.tsx` — 6 Sections):**
   - Account & Security, **Team Roles & Owner Tags** (Founder / Head Admin / Co-Owner), Profile & Appearance (Warm Cream / Espresso Dark / System, `EN / FR / ES`, Currency, Reduced Motion), Privacy & Safety, Notifications & Reminders, and Data / Membership / JSON Export / **Help & Report a Bug** (`FeedbackModal.tsx`).
7. **Admin Console (`AdminDashboardModal.tsx` — 6 Tabs):**
   - `Users` (with Root Founder lock), `Team & Owner Tags`, `Feedback & Bugs` (`Open / In Progress / Resolved` + `adminNotes` + screenshots), `Moderation`, `Partner Stores`, and `Audit Logs`.
