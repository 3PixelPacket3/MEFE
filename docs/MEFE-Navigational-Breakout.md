# MEFE Navigational Breakout & Screen Specification (v2.2)

## Unauthenticated Gate & First-Time Onboarding
- **Branded Splash (`App.tsx`):** Displays the MEFE monogram while Firebase Auth resolves persisted sessions (preventing login flicker).
- **Auth Gate (`AuthScreen.tsx`):** Unauthenticated visitors see ONLY the full-screen branded MEFE Sign In / Create Account / Forgot Password screen with Google & Apple Sign-In and public legal links (`#/privacy`, `#/terms`, `#/community-guidelines`, `#/delete-account`). Zero demo accounts or local profile switchers.
- **3-Step Onboarding (`OnboardingFlow.tsx`):**
  1. Claim unique `@username` (live availability check), confirm Display Name, upload/crop 1:1 profile photo, and pick 3–6 Style Vibes.
  2. Optional first Closet item upload (or skip).
  3. Account Privacy (`Public` vs. `Private`) & Daily Mood Reminder time.

---

## Global Shell (Authenticated App)
- **Top Bar (`Navbar.tsx`):**
  - Official MEFE coat-hanger monogram logo + brand title.
  - Global Search input opening `SearchScreen` (`People / Posts / Closet / Outfits`).
  - Right controls ONLY: `PWAInstallButton` (web-only), **Notifications Bell Icon** with unread count badge (`NotificationsDrawer`), and **Single Profile Avatar Dropdown** (`View Profile`, `Settings`, `Sign Out`).
  - Zero sync badges, zero demo pills, zero Admin Console clutter.
- **Adaptive Navigation (`Navigation.tsx`):**
  - **Mobile (`<768px`):** Sticky 5-icon bottom bar (Feed, Closet, Outfits, Mood Journal, Menu).
  - **Tablet (`768px–1023px`):** Collapsible vertical Navigation Rail.
  - **Desktop (`>=1024px`):** Full left vertical sidebar with Daily Alignment CTA card (automatically hidden when `activeTab === 'journal'`). Admin Console button removed from sidebar.
- **Silent Offline Banner & Footer (`App.tsx`, `Footer.tsx`):**
  - Subtle offline banner appears only when `navigator.onLine === false`.
  - Footer (web-only) provides unobtrusive links to Privacy, Terms, Guidelines, Delete Account, and **Patch Notes (`v2.1.0`)**.

---

## 1. Social Feed (`SocialFeedScreen.tsx`)
- Clickable author headers navigate directly to the author's `ProfileScreen` (`#/u/:username`).
- Clickable `X tagged closet items` pill opens a **Tagged Wardrobe Pieces Drawer** with direct **Shop** links.
- Post `•••` menu: Edit Caption & Delete Post (own posts), Save/Bookmark, Copy Link, Mute User, Block User, Report Post.
- Full Comments Drawer with clickable authors, Delete Own Comment, and Report Comment.
- Share Look modal supports Take Photo, Camera Roll, or Share Saved Outfit with visibility selector (`Everyone`, `Followers Only`, `Only Me`) and first-post Community Guidelines acceptance.

---

## 2. Social Profile (`ProfileScreen.tsx`)
- Supports both own profile and viewing other users (`#/u/:username`).
- 3:1 Cover Banner & 1:1 Profile Avatar (with zoom/pan `ImageCropModal`), Display Name, `@username`, Pronouns, Location, Website, Bio, Style Vibe chips, and clickable Followers / Following modal lists.
- Own profile displays the **Daily MEFE Welcome Quote** card with **Shuffle**, **Pin Favorite**, and *“Dress for this feeling →”* launcher.
- Other profiles show Follow / Requested / Following button, `•••` safety menu (Mute, Block, Report), and a Private Account lock state when unapproved.
- Profile Tabs: `Looks`, `Lookbook` (public outfits), plus `Saved` (Bookmarks) and `Liked` on own profile.

---

## 3. My Closet (`ClosetScreen.tsx` & `ClosetItemModal.tsx`)
- Category filter ribbon (`All`, `Tops`, `Bottoms`, `Dresses`, `Outerwear`, `Shoes`, `Accessories`) and responsive multi-column grid.
- Create/Edit modal with Take Photo & Camera Roll, WebP compression, PNG background cutout, 20 `garmentCut` options, `fitMode` (`photo_pin` | `3d_shell`), Brand, Purchase Price & Currency (powering real Cost-Per-Wear), and Shop Similar launch.

---

## 4. 2D Editorial Avatar Studio & Alta-Style Visual Calendar (`OutfitsScreen.tsx`, `OutfitBuilder.tsx`, `AvatarPersonalizeModal.tsx`, `OutfitCalendar.tsx`)
- **Walnut & Gold 3D Opening Closet Doors (`ClosetDoorsIntro.tsx`):** Splits `public/assets/studio2d/closet_doors.jpg` down the exact 50% vertical seam on first Closet or Avatar Studio visit per session (skipped when Reduced Motion is enabled; replayable anytime via *Replay Closet Entrance*).
- **2D Photorealistic Lookbook Studio:** Vertical `1:2` stage (`stage_bg.jpg`) with auto-transparent full-body models (`bodies/*.jpg`), optional feathered oval Face Swap or personal Full-Body Photo cutout, first-visit body-zone hints, `'90s Clueless` Digital Wardrobe Rail with non-destructive *Try Starter Pieces* toggle (`starter/*.jpg`), and a floating mini-toolbar for drag-to-nudge, scale, z-index, reset, and remove.
- **Alta-Style Visual Calendar (`OutfitCalendar.tsx`):** Centered Daily Streak flame counter + `< Month Year >`, 7-column tall cells (`aspect-[1/2.1]`) floating transparent `360×720` WebP dressed figures cleanly on white cards, `+` links on empty dates jumping directly into Avatar Studio pre-selected for that date, and a mobile bottom sheet / desktop split-pane inspector.

---

## 5. Mood Journal & Deterministic Insights (`MoodJournalScreen.tsx`, `InsightsScreen.tsx`)
- Daily 1–10 mood check-in (`"Save Check-In"`) auto-suggesting today's scheduled outfit and incrementing real garment wear counts.
- Insights renders a clean `0 / 3` progress empty state until at least 3 check-ins are logged, then displays 100% deterministic real metrics: Logged Wears, High Mood %, Closet Pieces, Outfits, Avg Cost/Wear, Unworn 30+ Days, Top Mood Color, Top Mood-Boosting Outfit, Recharts Category Bar Chart, and Color Palette Performance.

---

## 6. Settings, Search, Notifications & Admin (`SettingsScreen.tsx`, `SearchScreen.tsx`, `NotificationsDrawer.tsx`, `AdminDashboardModal.tsx`)
- **Settings (5 Sections):** Account & Security, Profile & Appearance (Light / Espresso Dark / System theme, Language, Currency, Reduced Motion), Privacy & Safety (Private Account, Default Visibility, Comment Permissions, Discoverable, Show Streak, Blocked/Muted lists), Notifications & Reminders, and Data/Membership/JSON Export/Legal/Patch Notes.
- **Global Search:** Tabbed `People`, `Posts`, `My Closet`, and `My Outfits` search with inline Follow/Requested/Following actions.
- **Notifications Drawer:** Real-time Likes, Comments, Follows, Pending Follow Requests (inline Accept/Decline), and `"Mark all read"`.
- **Admin Console:** Accessible strictly inside `MenuScreen` for `role === 'admin'`, with confirmation dialogs, self-demote/self-ban protection, password reset triggers, structured retailer partner management, moderation queue resolution, and audit logs.
