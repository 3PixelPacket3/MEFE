/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { storage } from './services/storageService';
import {
  auth,
  isFirebaseConfigured,
  onAuthStateChanged,
  signOutFirebase,
} from './lib/firebase';
import {
  User,
  ClosetItem,
  Outfit,
  JournalEntry,
  Insight,
  Post,
  CloudSyncState,
} from './types';
import { Language, translations } from './i18n/translations';
import { changeLanguage } from './i18n/index';
import { getDailyMefeQuote } from './data/mefeQuotes';
import { Navbar } from './components/Navbar';
import { Navigation, NavTab } from './components/Navigation';
import { Footer } from './components/Footer';
import { ClosetScreen } from './components/closet/ClosetScreen';
import { OutfitsScreen } from './components/outfits/OutfitsScreen';
import { MoodJournalScreen } from './components/journal/MoodJournalScreen';
import { InsightsScreen } from './components/insights/InsightsScreen';
import { SocialFeedScreen } from './components/social/SocialFeedScreen';
import { MenuScreen } from './components/menu/MenuScreen';
import { ShopSimilarDrawer } from './components/ShopSimilarDrawer';
import { AdminDashboardModal } from './components/admin/AdminDashboardModal';
import { UserProfileModal } from './components/profile/UserProfileModal';
import { AuthModal } from './components/auth/AuthModal';
import { FriendsModal } from './components/friends/FriendsModal';
import { LegalModal, LegalTab } from './components/legal/LegalModal';
import { PatchNotesModal } from './components/PatchNotesModal';
import {
  PublicCompliancePage,
  PublicRouteSlug,
} from './components/legal/PublicCompliancePage';
import { WifiOff, CheckCircle2, Sparkles, ArrowRight, X } from 'lucide-react';

function detectPublicRoute(): PublicRouteSlug | null {
  if (typeof window === 'undefined') return null;
  const raw = `${window.location.pathname} ${window.location.hash}`.toLowerCase();
  if (raw.includes('/privacy') || raw.includes('#/privacy')) return 'privacy';
  if (raw.includes('/terms') || raw.includes('#/terms')) return 'terms';
  if (raw.includes('/community-guidelines') || raw.includes('#/community-guidelines')) {
    return 'community-guidelines';
  }
  if (raw.includes('/delete-account') || raw.includes('#/delete-account')) {
    return 'delete-account';
  }
  return null;
}

export default function App() {
  const [publicRoute, setPublicRoute] = useState<PublicRouteSlug | null>(() =>
    detectPublicRoute()
  );
  const [currentUser, setCurrentUser] = useState<User>(() => storage.getCurrentUser());
  const [language, setLanguage] = useState<Language>(currentUser.preferredLanguage || 'en');
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [searchQuery, setSearchQuery] = useState('');

  // Studio & Journal deep-link state
  const [studioFeelingSeed, setStudioFeelingSeed] = useState<string | undefined>(undefined);
  const [journalDateSeed, setJournalDateSeed] = useState<string | null>(null);
  const [journalOutfitSeed, setJournalOutfitSeed] = useState<string | null>(null);
  const [showGreetingStrip, setShowGreetingStrip] = useState(true);

  // Modals & Drawers
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isFriendsOpen, setIsFriendsOpen] = useState(false);
  const [isShopSimilarOpen, setIsShopSimilarOpen] = useState(false);
  const [shopSimilarQuery, setShopSimilarQuery] = useState('');
  const [shopSimilarItem, setShopSimilarItem] = useState<ClosetItem | null>(null);
  const [isLegalOpen, setIsLegalOpen] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalTab>('privacy');
  const [isPatchNotesOpen, setIsPatchNotesOpen] = useState(false);

  // Cloud Sync & Toasts
  const [cloudSyncState, setCloudSyncState] = useState<CloudSyncState>(
    typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'local'
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncToast, setSyncToast] = useState<string | null>(null);

  // Collections
  const [closetItems, setClosetItems] = useState<ClosetItem[]>(() =>
    storage.getClosetItems(storage.getCurrentUser().uid)
  );
  const [outfits, setOutfits] = useState<Outfit[]>(() =>
    storage.getOutfits(storage.getCurrentUser().uid)
  );
  const [journals, setJournals] = useState<JournalEntry[]>(() =>
    storage.getJournals(storage.getCurrentUser().uid)
  );
  const [insights, setInsights] = useState<Insight[]>(() =>
    storage.getInsights(storage.getCurrentUser().uid)
  );
  const [posts, setPosts] = useState<Post[]>(() =>
    storage.getPostsForUser(storage.getCurrentUser().uid)
  );

  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const showToast = (msg: string) => {
    setSyncToast(msg);
    setTimeout(() => setSyncToast(null), 3500);
  };

  // Listen to online/offline & hash navigation
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setCloudSyncState(isFirebaseConfigured() && auth?.currentUser ? 'synced' : 'local');
    };
    const handleOffline = () => {
      setIsOnline(false);
      setCloudSyncState('offline');
    };
    const handleHashChange = () => setPublicRoute(detectPublicRoute());

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('hashchange', handleHashChange);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, []);

  // Firebase Auth listener + one-time legacy localStorage migration
  useEffect(() => {
    if (!isFirebaseConfigured() || !auth) return;
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        const mapped = storage.signInUserByEmail(
          fbUser.email || `${fbUser.uid}@mefe.app`,
          fbUser.displayName || undefined,
          fbUser.photoURL || undefined,
          fbUser.uid
        );
        setCurrentUser(mapped);
        const migrated = await storage.migrateLegacyLocalDataToCloud(fbUser.uid);
        if (migrated.migratedCount > 0) {
          showToast(`Migrated ${migrated.migratedCount} local items safely to Firebase Cloud.`);
        }
      }
    });
    return () => unsub();
  }, []);

  // Real-time Firestore onSnapshot subscriptions for authenticated cloud users
  useEffect(() => {
    const unsub = storage.subscribeToCloudCollections(currentUser.uid, {
      onClosetItems: (items) => setClosetItems(items),
      onOutfits: (list) => setOutfits(list),
      onJournals: (entries) => setJournals(entries),
      onInsights: (list) => setInsights(list),
      onPosts: (list) => {
        const blocked = new Set(storage.getBlockedUserIds(currentUser.uid));
        setPosts(list.filter((p) => !blocked.has(p.authorId)));
      },
      onRetailers: () => {},
      onSyncStateChange: (state) => setCloudSyncState(state),
    });
    return () => unsub();
  }, [currentUser.uid]);

  const reloadLocalCollections = (uid: string) => {
    setClosetItems(storage.getClosetItems(uid));
    setOutfits(storage.getOutfits(uid));
    setJournals(storage.getJournals(uid));
    setInsights(storage.getInsights(uid));
    setPosts(storage.getPostsForUser(uid));
  };

  const handleSwitchUser = (uid: string) => {
    const nextUser = storage.switchUser(uid);
    setCurrentUser(nextUser);
    const userLang = nextUser.preferredLanguage || 'en';
    setLanguage(userLang);
    changeLanguage(userLang);
    reloadLocalCollections(nextUser.uid);
  };

  const handleUpdateUser = (updated: User) => {
    storage.updateUser(updated);
    setCurrentUser(updated);
  };

  const handleLanguageChange = (lang: Language) => {
    setLanguage(lang);
    changeLanguage(lang);
    const updated = { ...currentUser, preferredLanguage: lang };
    storage.updateUser(updated);
    setCurrentUser(updated);
  };

  const handleLogout = async () => {
    await signOutFirebase().catch(() => {});
    const demoUser = storage.logout();
    setCurrentUser(demoUser);
    const userLang = demoUser.preferredLanguage || 'en';
    setLanguage(userLang);
    changeLanguage(userLang);
    reloadLocalCollections(demoUser.uid);
    setIsAuthOpen(false);
    setIsProfileOpen(false);
    showToast('Signed out. Exploring with Demo Profile.');
  };

  const handleCloudSync = async () => {
    setIsSyncing(true);
    try {
      const res = await storage.syncToCloud(currentUser.uid);
      showToast(res.message);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleAddItem = (item: ClosetItem) => {
    storage.addClosetItem(item);
    setClosetItems(storage.getClosetItems(currentUser.uid));
  };

  const handleUpdateItem = (item: ClosetItem) => {
    storage.updateClosetItem(item);
    setClosetItems(storage.getClosetItems(currentUser.uid));
    showToast(`Updated "${item.name}"`);
  };

  const handleDeleteItem = (itemId: string) => {
    storage.deleteClosetItem(itemId);
    setClosetItems(storage.getClosetItems(currentUser.uid));
  };

  const handleSaveOutfit = (outfit: Outfit) => {
    storage.addOutfit(outfit);
    setOutfits(storage.getOutfits(currentUser.uid));
  };

  const handleScheduleOutfit = (outfitId: string, dateStr: string) => {
    const target = outfits.find((o) => o.outfitId === outfitId);
    if (!target) return;
    const existingDates = target.scheduledDates || [];
    const updatedDates = existingDates.includes(dateStr)
      ? existingDates.filter((d) => d !== dateStr)
      : [...existingDates, dateStr].sort();

    const updated = {
      ...target,
      scheduledDates: updatedDates,
      updatedAt: new Date().toISOString(),
    };
    storage.updateOutfit(updated);
    setOutfits(storage.getOutfits(currentUser.uid));
  };

  const handleSaveJournalEntry = (entry: JournalEntry) => {
    storage.saveJournalEntry(entry);
    setJournals(storage.getJournals(currentUser.uid));
    setClosetItems(storage.getClosetItems(currentUser.uid));
  };

  const handleDeleteJournalEntry = (journalId: string) => {
    storage.deleteJournalEntry(journalId);
    setJournals(storage.getJournals(currentUser.uid));
    showToast('Journal entry deleted.');
  };

  const handleNewInsight = (insight: Insight) => {
    storage.saveInsight(insight);
    setInsights(storage.getInsights(currentUser.uid));
  };

  const handleToggleLike = (postId: string) => {
    storage.toggleLike(postId, currentUser.uid);
    setPosts(storage.getPostsForUser(currentUser.uid));
  };

  const handleAddComment = (postId: string, text: string) => {
    storage.addComment(postId, {
      commentId: `c_${Date.now()}`,
      authorId: currentUser.uid,
      authorDisplayName: currentUser.displayName,
      authorPhotoURL: currentUser.photoURL,
      text,
      createdAt: new Date().toISOString(),
    });
    setPosts(storage.getPostsForUser(currentUser.uid));
  };

  const handleAddPost = (post: Post) => {
    storage.addPost(post);
    setPosts(storage.getPostsForUser(currentUser.uid));
  };

  const handleOpenShopSimilar = (query: string, item?: ClosetItem) => {
    setShopSimilarQuery(query);
    setShopSimilarItem(item || null);
    setIsShopSimilarOpen(true);
  };

  const handleResetAccountData = () => {
    storage.resetUserAccountData(currentUser.uid);
    reloadLocalCollections(currentUser.uid);
  };

  const handleDeleteAccount = async () => {
    const res = await storage.deleteUserAccountPermanent(currentUser.uid);
    await signOutFirebase().catch(() => {});
    const demoUser = storage.getCurrentUser();
    setCurrentUser(demoUser);
    reloadLocalCollections(demoUser.uid);
    showToast(res.message);
  };

  const handleDressForFeeling = (feeling: string) => {
    setStudioFeelingSeed(feeling);
    setActiveTab('outfits');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenPublicRoute = (slug: PublicRouteSlug) => {
    window.location.hash = `#/${slug}`;
    setPublicRoute(slug);
  };

  // Standalone public routes (/privacy, /terms, /community-guidelines, /delete-account)
  if (publicRoute) {
    return (
      <PublicCompliancePage
        slug={publicRoute}
        onBackToApp={() => {
          window.location.hash = '';
          setPublicRoute(null);
        }}
        onDeleteAccount={handleDeleteAccount}
      />
    );
  }

  const t = translations[language] || translations.en;
  const dailyQuote = getDailyMefeQuote(language);

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#FAF7F2] text-[#3C2F2F] antialiased">
      {/* Dedicated Offline Fallback Notice */}
      {!isOnline && (
        <div className="bg-amber-700 text-white text-xs font-semibold px-4 py-2 flex items-center justify-center gap-2 sticky top-0 z-50">
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span>{t.offlineBadge} — IndexedDB cache active; edits sync automatically when reconnected.</span>
        </div>
      )}

      {/* Floating Toast */}
      {syncToast && (
        <div className="fixed top-20 right-4 z-50 bg-[#3C2F2F] text-white text-xs font-medium px-4 py-2.5 rounded-2xl shadow-xl flex items-center gap-2 border border-[#C5A059]/40 animate-in fade-in slide-in-from-top-2 duration-200 max-w-xs">
          <CheckCircle2 className="w-4 h-4 text-[#C5A059] shrink-0" />
          <span>{syncToast}</span>
        </div>
      )}

      {/* Global Shell Header */}
      <Navbar
        user={currentUser}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        language={language}
        onLanguageChange={handleLanguageChange}
        onOpenProfile={() => setIsProfileOpen(true)}
        onOpenAdmin={() => setIsAdminOpen(true)}
        onOpenAuth={() => setIsAuthOpen(true)}
        onSyncCloud={handleCloudSync}
        cloudSyncState={cloudSyncState}
        isSyncing={isSyncing}
      />

      {/* Main Adaptive Layout: Mobile Bottom Bar / Tablet Rail / Desktop Sidebar */}
      <div className="flex-1 max-w-7xl w-full mx-auto flex">
        <Navigation
          activeTab={activeTab}
          onTabChange={(tab) => {
            setActiveTab(tab);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          language={language}
          userRole={currentUser.role}
          onOpenAdmin={() => setIsAdminOpen(true)}
        />

        <main className="flex-1 min-w-0 w-full p-4 sm:p-6 md:p-8 max-w-5xl mx-auto pb-24 md:pb-10">
          {/* Compact Daily MEFE Welcome Quote Strip */}
          {showGreetingStrip && (
            <div className="mb-5 px-4 py-3 rounded-2xl bg-gradient-to-r from-[#FAF7F2] via-[#F4ECE0] to-[#FAF7F2] border border-[#C5A059]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-2xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <Sparkles className="w-4 h-4 text-[#C5A059] shrink-0" />
                <p className="font-serif italic text-xs sm:text-sm text-[#3C2F2F] truncate">
                  “{dailyQuote.text}”
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleDressForFeeling(dailyQuote.quote.feeling)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-[11px] font-bold transition cursor-pointer"
                >
                  <span>Dress for this feeling</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowGreetingStrip(false)}
                  className="p-1 text-[#8C7C7C] hover:text-[#3C2F2F] cursor-pointer"
                  aria-label="Dismiss daily quote strip"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {activeTab === 'home' && (
            <SocialFeedScreen
              posts={posts}
              currentUser={currentUser}
              outfits={outfits}
              closetItems={closetItems}
              onToggleLike={handleToggleLike}
              onAddComment={handleAddComment}
              onAddPost={handleAddPost}
              onUpdateUser={handleUpdateUser}
              onShopSimilar={(q) => handleOpenShopSimilar(q)}
              lang={language}
            />
          )}

          {activeTab === 'closet' && (
            <ClosetScreen
              items={closetItems}
              searchQuery={searchQuery}
              onAddItem={handleAddItem}
              onUpdateItem={handleUpdateItem}
              onDeleteItem={handleDeleteItem}
              onShopSimilar={handleOpenShopSimilar}
              userId={currentUser.uid}
              lang={language}
            />
          )}

          {activeTab === 'outfits' && (
            <OutfitsScreen
              outfits={outfits}
              closetItems={closetItems}
              journals={journals}
              user={currentUser}
              onSaveOutfit={handleSaveOutfit}
              onScheduleOutfit={handleScheduleOutfit}
              onUpdateUser={handleUpdateUser}
              onLogMoodForDate={(dateStr, outfitId) => {
                setJournalDateSeed(dateStr);
                setJournalOutfitSeed(outfitId || null);
                setActiveTab('journal');
              }}
              onShareOutfit={(outfit) => {
                handleAddPost({
                  postId: `post_${Date.now()}`,
                  authorId: currentUser.uid,
                  authorDisplayName: currentUser.displayName,
                  authorPhotoURL: currentUser.photoURL,
                  mediaUrl: outfit.aiTryOnUrl || outfit.previewImageUrl || null,
                  caption: `Scheduled "${outfit.name}" for ${outfit.moodTarget} ✨ #MEFE`,
                  outfitId: outfit.outfitId,
                  taggedItemCount: outfit.itemIds.length,
                  likeCount: 0,
                  commentCount: 0,
                  likedByMe: false,
                  comments: [],
                  createdAt: new Date().toISOString(),
                });
                setActiveTab('home');
                showToast(`Shared "${outfit.name}" to your Feed!`);
              }}
              initialMoodTarget={studioFeelingSeed}
              lang={language}
            />
          )}

          {activeTab === 'journal' && (
            <MoodJournalScreen
              entries={journals}
              outfits={outfits}
              closetItems={closetItems}
              onSaveEntry={handleSaveJournalEntry}
              onDeleteEntry={handleDeleteJournalEntry}
              initialDate={journalDateSeed}
              initialOutfitId={journalOutfitSeed}
              userId={currentUser.uid}
              lang={language}
            />
          )}

          {activeTab === 'insights' && (
            <InsightsScreen
              insights={insights}
              journals={journals}
              closetItems={closetItems}
              outfits={outfits}
              onNewInsight={handleNewInsight}
              userId={currentUser.uid}
              lang={language}
            />
          )}

          {activeTab === 'menu' && (
            <MenuScreen
              user={currentUser}
              insights={insights}
              onNavigateToInsights={() => setActiveTab('insights')}
              onOpenShopSimilar={() => handleOpenShopSimilar('terracotta linen blazer')}
              onOpenAdmin={() => setIsAdminOpen(true)}
              onOpenProfile={() => setIsProfileOpen(true)}
              onSwitchUserRole={() => {
                const all = storage.getAllUsers();
                const target = all.find((u) => u.uid !== currentUser.uid) || all[0];
                handleSwitchUser(target.uid);
              }}
              language={language}
              onLanguageChange={handleLanguageChange}
              onOpenFriends={() => setIsFriendsOpen(true)}
              onOpenAuth={() => setIsAuthOpen(true)}
              onOpenLegal={(tab) => {
                setLegalTab(tab);
                setIsLegalOpen(true);
              }}
              onOpenPatchNotes={() => setIsPatchNotesOpen(true)}
            />
          )}
        </main>
      </div>

      {/* Drawers & Modals */}
      <ShopSimilarDrawer
        isOpen={isShopSimilarOpen}
        onClose={() => setIsShopSimilarOpen(false)}
        initialQuery={shopSimilarQuery}
        selectedItem={shopSimilarItem}
        lang={language}
      />

      <AdminDashboardModal
        isOpen={isAdminOpen}
        onClose={() => setIsAdminOpen(false)}
        currentUser={currentUser}
        onUpdateUser={handleUpdateUser}
        lang={language}
      />

      <UserProfileModal
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        user={currentUser}
        onUpdateUser={handleUpdateUser}
        onSwitchUser={handleSwitchUser}
        allUsers={storage.getAllUsers()}
        lang={language}
        onLanguageChange={handleLanguageChange}
        onOpenAuth={() => setIsAuthOpen(true)}
        onLogout={handleLogout}
        onResetAccountData={handleResetAccountData}
        onDeleteAccount={handleDeleteAccount}
        onDressForFeeling={handleDressForFeeling}
        onSyncCloud={handleCloudSync}
        isSyncing={isSyncing}
      />

      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        currentUser={currentUser}
        onAuthSuccess={(authedUser: User) => {
          setCurrentUser(authedUser);
          const userLang = authedUser.preferredLanguage || 'en';
          setLanguage(userLang);
          changeLanguage(userLang);
          storage.syncFromCloud(authedUser.uid).finally(() => {
            reloadLocalCollections(authedUser.uid);
          });
          reloadLocalCollections(authedUser.uid);
          setIsAuthOpen(false);
          showToast(`Signed in as ${authedUser.displayName}`);
        }}
        onLogout={handleLogout}
        lang={language}
        onOpenLegal={(tab) => {
          setLegalTab(tab);
          setIsLegalOpen(true);
        }}
      />

      <FriendsModal
        isOpen={isFriendsOpen}
        onClose={() => setIsFriendsOpen(false)}
        currentUser={currentUser}
        onFriendshipUpdated={() => setPosts(storage.getPostsForUser(currentUser.uid))}
        lang={language}
      />

      <LegalModal
        isOpen={isLegalOpen}
        onClose={() => setIsLegalOpen(false)}
        initialTab={legalTab}
        lang={language}
      />

      <PatchNotesModal
        isOpen={isPatchNotesOpen}
        onClose={() => setIsPatchNotesOpen(false)}
      />

      <Footer
        lang={language}
        onOpenLegal={(tab) => {
          setLegalTab(tab);
          setIsLegalOpen(true);
        }}
        onOpenPatchNotes={() => setIsPatchNotesOpen(true)}
        onOpenPublicRoute={handleOpenPublicRoute}
      />
    </div>
  );
}
