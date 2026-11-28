/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { storage } from './services/storageService';
import {
  auth,
  isFirebaseConfigured,
  onAuthStateChanged,
  signOutFirebase,
  resendVerificationEmailFirebase,
} from './lib/firebase';
import { setMonitoringUser } from './lib/monitoring';
import {
  listenNativeAppUrlOpen,
  registerNativePushNotifications,
  syncNativeStatusBar,
} from './utils/platform';
import {
  User,
  ClosetItem,
  Outfit,
  JournalEntry,
  Post,
  NotificationItem,
  BookmarkItem,
  FollowRequestRecord,
  AvatarConfig,
  TaggedClosetSnapshot,
} from './types';
import { Language, translations } from './i18n/translations';
import { changeLanguage } from './i18n/index';
import { Navbar } from './components/Navbar';
import { Navigation, NavTab } from './components/Navigation';
import { Footer } from './components/Footer';
import { AuthScreen } from './components/auth/AuthScreen';
import { AuthActionScreen, AuthActionParams } from './components/auth/AuthActionScreen';
import { OnboardingFlow } from './components/onboarding/OnboardingFlow';
import { ClosetScreen } from './components/closet/ClosetScreen';
import { OutfitsScreen } from './components/outfits/OutfitsScreen';
import { MoodJournalScreen } from './components/journal/MoodJournalScreen';
import { InsightsScreen } from './components/insights/InsightsScreen';
import { SocialFeedScreen } from './components/social/SocialFeedScreen';
import { MenuScreen } from './components/menu/MenuScreen';
import { ProfileScreen } from './components/profile/ProfileScreen';
import { SettingsScreen } from './components/settings/SettingsScreen';
import { SearchScreen } from './components/search/SearchScreen';
import { NotificationsDrawer } from './components/notifications/NotificationsDrawer';
import { ShopSimilarDrawer } from './components/ShopSimilarDrawer';
import { AdminDashboardModal } from './components/admin/AdminDashboardModal';
import { LegalModal, LegalTab } from './components/legal/LegalModal';
import { PatchNotesModal } from './components/PatchNotesModal';
import {
  PublicCompliancePage,
  PublicRouteSlug,
} from './components/legal/PublicCompliancePage';
import { MefeSymbol } from './components/MefeSymbol';
import { WifiOff, CheckCircle2, Mail, X, AlertTriangle } from 'lucide-react';

function detectAuthActionParams(): AuthActionParams | null {
  if (typeof window === 'undefined') return null;

  const pathname = window.location.pathname.toLowerCase();
  const hash = window.location.hash;

  if (pathname.startsWith('/auth/action')) {
    const sp = new URLSearchParams(window.location.search);
    const mode = sp.get('mode') || '';
    const oobCode = sp.get('oobCode') || '';
    if (mode) return { mode, oobCode };
  }

  if (hash.toLowerCase().startsWith('#/auth/action')) {
    const qIdx = hash.indexOf('?');
    const sp = new URLSearchParams(qIdx >= 0 ? hash.slice(qIdx + 1) : '');
    const mode = sp.get('mode') || '';
    const oobCode = sp.get('oobCode') || '';
    if (mode) return { mode, oobCode };
  }

  return null;
}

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

function detectDeepLinkTarget(rawInput?: string): {
  profileHandle: string | null;
  postId: string | null;
} {
  if (typeof window === 'undefined') return { profileHandle: null, postId: null };

  let combined = rawInput || '';
  if (!combined) {
    const sp = new URLSearchParams(window.location.search);
    const deepParam = sp.get('deepLink') || '';
    combined = `${deepParam} ${window.location.pathname} ${window.location.hash}`;
  }

  const profileMatch = combined.match(/(?:^|[\s#])\/u\/([a-z0-9_.]{3,24})(?:$|[\s/?#])/i);
  const postMatch =
    combined.match(/(?:^|[\s#])\/p\/([a-zA-Z0-9_-]{3,80})(?:$|[\s/?#])/) ||
    combined.match(/#post=([a-zA-Z0-9_-]{3,80})/);

  return {
    profileHandle: profileMatch ? profileMatch[1].toLowerCase() : null,
    postId: postMatch ? postMatch[1] : null,
  };
}

export default function App() {
  const [authActionParams, setAuthActionParams] = useState<AuthActionParams | null>(() =>
    detectAuthActionParams()
  );
  const [publicRoute, setPublicRoute] = useState<PublicRouteSlug | null>(() =>
    detectPublicRoute()
  );

  // Strict Auth Gate state — starts unauthenticated until session / Firebase Auth resolves
  const [isAuthReady, setIsAuthReady] = useState<boolean>(() => !isFirebaseConfigured());
  const [currentUser, setCurrentUser] = useState<User | null>(() =>
    isFirebaseConfigured() ? null : storage.getSessionUser()
  );
  const [guestLanguage, setGuestLanguage] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem('mefe_ui_lang');
      if (saved === 'en' || saved === 'fr' || saved === 'es') return saved;
    } catch {
      // ignore
    }
    return 'en';
  });

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [viewingProfileUser, setViewingProfileUser] = useState<User | null>(null);
  const [highlightedPostId, setHighlightedPostId] = useState<string | null>(() =>
    detectDeepLinkTarget().postId
  );
  const [searchQuery, setSearchQuery] = useState('');

  // Deep-link seeds
  const [studioFeelingSeed, setStudioFeelingSeed] = useState<string | undefined>(undefined);
  const [journalDateSeed, setJournalDateSeed] = useState<string | null>(null);
  const [journalOutfitSeed, setJournalOutfitSeed] = useState<string | null>(null);
  const [dismissedVerifyBanner, setDismissedVerifyBanner] = useState(false);

  // Modals & Drawers
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isShopSimilarOpen, setIsShopSimilarOpen] = useState(false);
  const [shopSimilarQuery, setShopSimilarQuery] = useState('');
  const [shopSimilarItem, setShopSimilarItem] = useState<
    ClosetItem | TaggedClosetSnapshot | null
  >(null);
  const [isLegalOpen, setIsLegalOpen] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalTab>('privacy');
  const [isPatchNotesOpen, setIsPatchNotesOpen] = useState(false);

  // User Toast, Unsaved Work Guard & Network status
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [hasUnsavedWork, setHasUnsavedWork] = useState(false);
  const [pendingNavAction, setPendingNavAction] = useState<(() => void) | null>(null);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Real user-scoped collections
  const [closetItems, setClosetItems] = useState<ClosetItem[]>([]);
  const [outfits, setOutfits] = useState<Outfit[]>([]);
  const [journals, setJournals] = useState<JournalEntry[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [followRequests, setFollowRequests] = useState<FollowRequestRecord[]>([]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  }, []);

  const guardNavigation = useCallback(
    (action: () => void) => {
      if (hasUnsavedWork) {
        setPendingNavAction(() => action);
        return;
      }
      action();
    },
    [hasUnsavedWork]
  );

  useEffect(() => {
    if (!hasUnsavedWork) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedWork]);

  const hydrateLocalCollections = useCallback((uid: string) => {
    setClosetItems(storage.getClosetItems(uid));
    setOutfits(storage.getOutfits(uid));
    setJournals(storage.getJournals(uid));
    setPosts(storage.getVisibleFeedPosts(uid));
    setNotifications(storage.getNotifications(uid));
    setBookmarks(storage.getBookmarks(uid));
    setFollowRequests(storage.getPendingFollowRequestsForTarget(uid));
  }, []);

  const applyDeepLinkNavigation = useCallback(
    async (rawRoute?: string, viewerUid?: string) => {
      const { profileHandle, postId } = detectDeepLinkTarget(rawRoute);
      if (profileHandle) {
        const found = await storage.fetchUserByUsernameCloud(profileHandle);
        if (found) {
          setViewingProfileUser(found);
          setActiveTab('profile');
        }
      } else if (postId) {
        await storage.fetchPostByIdCloud(postId, viewerUid);
        if (viewerUid) setPosts(storage.getVisibleFeedPosts(viewerUid));
        setHighlightedPostId(postId);
        setActiveTab('home');
      }
    },
    []
  );

  // Online/offline, popstate/hashchange & Capacitor Universal/App Links listeners
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    const handleRouteSync = () => {
      setAuthActionParams(detectAuthActionParams());
      setPublicRoute(detectPublicRoute());
      applyDeepLinkNavigation(undefined, currentUser?.uid);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('hashchange', handleRouteSync);
    window.addEventListener('popstate', handleRouteSync);

    let removeAppUrlListener: (() => void) | null = null;
    listenNativeAppUrlOpen((routePath) => {
      if (routePath.toLowerCase().startsWith('/auth/action')) {
        const qIdx = routePath.indexOf('?');
        const sp = new URLSearchParams(qIdx >= 0 ? routePath.slice(qIdx + 1) : '');
        const mode = sp.get('mode') || '';
        const oobCode = sp.get('oobCode') || '';
        if (mode) setAuthActionParams({ mode, oobCode });
        return;
      }
      applyDeepLinkNavigation(routePath, currentUser?.uid);
    }).then((cleanup) => {
      removeAppUrlListener = cleanup;
    });

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('hashchange', handleRouteSync);
      window.removeEventListener('popstate', handleRouteSync);
      if (removeAppUrlListener) removeAppUrlListener();
    };
  }, [applyDeepLinkNavigation, currentUser?.uid]);

  // Apply Theme (Light / Espresso Dark / System), Native StatusBar & Reduced Motion
  useEffect(() => {
    const appearance = currentUser?.settings?.appearance;
    const pref = appearance?.theme || 'light';
    const reduced = appearance?.reducedMotion || false;

    const applyTheme = () => {
      const resolved: 'light' | 'dark' =
        pref === 'system'
          ? window.matchMedia?.('(prefers-color-scheme: dark)').matches
            ? 'dark'
            : 'light'
          : pref;
      document.documentElement.dataset.theme = resolved;
      syncNativeStatusBar(resolved).catch(() => {});
    };

    applyTheme();
    document.documentElement.dataset.reducedMotion = reduced ? 'true' : 'false';

    if (appearance?.language) {
      changeLanguage(appearance.language);
    }

    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (pref === 'system' && mq) {
      mq.addEventListener('change', applyTheme);
      return () => mq.removeEventListener('change', applyTheme);
    }
  }, [currentUser?.settings?.appearance]);

  // Observability user context + Native APNs/FCM Push Token registration
  useEffect(() => {
    setMonitoringUser(currentUser?.uid || null, currentUser?.username);
    if (!currentUser) return;

    applyDeepLinkNavigation(undefined, currentUser.uid);

    let cleanupPush: (() => void) | null = null;
    registerNativePushNotifications((token) => {
      storage.registerDeviceFcmToken(currentUser.uid, token).catch(() => {});
    }).then((fn) => {
      cleanupPush = fn;
    });

    return () => {
      if (cleanupPush) cleanupPush();
    };
  }, [currentUser?.uid, currentUser?.username, applyDeepLinkNavigation]);

  // Firebase Auth listener (resolves persisted session silently on app launch)
  useEffect(() => {
    if (!isFirebaseConfigured() || !auth) {
      setIsAuthReady(true);
      return;
    }

    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        const providerId = fbUser.providerData[0]?.providerId;
        const provider: 'password' | 'google.com' | 'apple.com' =
          providerId === 'google.com'
            ? 'google.com'
            : providerId === 'apple.com'
            ? 'apple.com'
            : 'password';
        const user = await storage.upsertAuthenticatedUser({
          uid: fbUser.uid,
          email: fbUser.email || `${fbUser.uid}@mefe.app`,
          displayName: fbUser.displayName || undefined,
          photoURL: fbUser.photoURL || null,
          emailVerified: fbUser.emailVerified,
          provider,
        });
        setCurrentUser(user);
        hydrateLocalCollections(user.uid);
      } else {
        storage.signOutLocal();
        setCurrentUser(null);
      }
      setIsAuthReady(true);
    });

    return () => unsub();
  }, [hydrateLocalCollections]);

  // Silent Always-On Real-Time Cloud Sync for signed-in users
  useEffect(() => {
    if (!currentUser) return;
    hydrateLocalCollections(currentUser.uid);

    const unsub = storage.subscribeRealtime(currentUser.uid, {
      onUserUpdated: (updated) => {
        setCurrentUser(updated);
      },
      onClosetItems: (items) => setClosetItems(items),
      onOutfits: (list) => setOutfits(list),
      onJournals: (entries) => setJournals(entries),
      onPosts: (list) => setPosts(list),
      onNotifications: (list) => setNotifications(list),
      onBookmarks: (list) => setBookmarks(list),
      onFollowRequests: (list) => setFollowRequests(list),
      onRetailers: () => {},
    });

    return () => unsub();
  }, [currentUser?.uid, hydrateLocalCollections]);

  // Handlers
  const handleUpdateUser = (updated: User) => {
    const saved = storage.updateUserProfile(updated);
    setCurrentUser(saved);
    if (viewingProfileUser?.uid === saved.uid) {
      setViewingProfileUser(saved);
    }
  };

  const handleUpdateAvatarConfig = (avatarConfig: AvatarConfig) => {
    if (!currentUser) return;
    handleUpdateUser({ ...currentUser, avatarConfig });
  };

  const handleSignOut = async () => {
    await signOutFirebase().catch(() => {});
    storage.signOutLocal();
    setCurrentUser(null);
    setViewingProfileUser(null);
    setActiveTab('home');
    setIsAdminOpen(false);
    setIsNotificationsOpen(false);
  };

  const handleDeleteAccount = async () => {
    if (!currentUser) return;
    const res = await storage.deleteUserAccountPermanent(currentUser.uid);
    await signOutFirebase().catch(() => {});
    setCurrentUser(null);
    setViewingProfileUser(null);
    setActiveTab('home');
    showToast(res.message);
  };

  const handleOpenUserProfile = (target: User) => {
    const fresh = storage.getUserByUid(target.uid) || target;
    setViewingProfileUser(fresh);
    setActiveTab('profile');
    if (fresh.username) {
      window.history.replaceState(null, '', `/u/${fresh.username.toLowerCase()}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenMyProfile = () => {
    if (!currentUser) return;
    handleOpenUserProfile(currentUser);
  };

  const handleSocialUpdated = () => {
    if (!currentUser) return;
    const freshMe = storage.getUserByUid(currentUser.uid);
    if (freshMe) setCurrentUser(freshMe);
    if (viewingProfileUser) {
      const freshViewing = storage.getUserByUid(viewingProfileUser.uid);
      if (freshViewing) setViewingProfileUser(freshViewing);
    }
    hydrateLocalCollections(currentUser.uid);
  };

  const handleDressForFeeling = (feeling: string) => {
    setStudioFeelingSeed(feeling);
    setActiveTab('outfits');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenShopSimilar = (query: string, item?: ClosetItem | TaggedClosetSnapshot) => {
    setShopSimilarQuery(query);
    setShopSimilarItem(item || null);
    setIsShopSimilarOpen(true);
  };

  const handleOpenPublicRoute = (slug: PublicRouteSlug) => {
    window.history.replaceState(null, '', `/${slug}`);
    setPublicRoute(slug);
  };

  // 0. Custom Branded Firebase Auth Action Route (/auth/action?mode=resetPassword|verifyEmail&oobCode=...)
  if (authActionParams) {
    return (
      <AuthActionScreen
        params={authActionParams}
        onContinueToApp={() => {
          window.history.replaceState(null, '', '/');
          setAuthActionParams(null);
        }}
      />
    );
  }

  // 1. Standalone Public Compliance Routes (accessible unauthenticated)
  if (publicRoute) {
    return (
      <PublicCompliancePage
        slug={publicRoute}
        onBackToApp={() => {
          window.history.replaceState(null, '', '/');
          setPublicRoute(null);
        }}
        onDeleteAccount={currentUser ? handleDeleteAccount : undefined}
      />
    );
  }

  // 2. Branded Loading Splash while Auth persistence resolves (zero login flicker)
  if (!isAuthReady) {
    return (
      <div className="min-h-[100dvh] bg-[#FAF7F2] flex flex-col items-center justify-center p-6">
        <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-[#C5A059] shadow-lg bg-[#FAF7F2] animate-pulse">
          <MefeSymbol className="w-full h-full" variant="logo" />
        </div>
        <p className="font-serif font-extrabold text-xl text-[#3C2F2F] mt-4">MEFE</p>
        <p className="text-xs text-[#6B5E58] mt-1">Preparing your wardrobe…</p>
      </div>
    );
  }

  // 3. Strict Unauthenticated Auth Gate (zero demo switchers, zero app preview)
  if (!currentUser) {
    return (
      <AuthScreen
        language={guestLanguage}
        onLanguageChange={(nextLang) => {
          setGuestLanguage(nextLang);
          changeLanguage(nextLang);
          try {
            localStorage.setItem('mefe_ui_lang', nextLang);
          } catch {
            // ignore
          }
        }}
        onAuthenticated={(authedUser) => {
          const syncedUser =
            guestLanguage !== authedUser.settings.appearance.language &&
            !authedUser.onboardingCompleted
              ? storage.updateUserProfile({
                  ...authedUser,
                  settings: {
                    ...authedUser.settings,
                    appearance: {
                      ...authedUser.settings.appearance,
                      language: guestLanguage,
                    },
                  },
                })
              : authedUser;
          setCurrentUser(syncedUser);
          hydrateLocalCollections(syncedUser.uid);
        }}
        onOpenPublicRoute={handleOpenPublicRoute}
      />
    );
  }

  // 4. First-Time 3-Step Onboarding Flow (claim unique @username, optional first piece, privacy/reminder)
  if (!currentUser.onboardingCompleted) {
    return (
      <OnboardingFlow
        user={currentUser}
        onComplete={(updatedUser, firstItem) => {
          const savedUser = storage.updateUserProfile(updatedUser);
          if (firstItem) {
            storage.addClosetItem(firstItem);
          }
          setCurrentUser(savedUser);
          hydrateLocalCollections(savedUser.uid);
          showToast(`Welcome to MEFE, @${savedUser.username}!`);
        }}
      />
    );
  }

  const language: Language = currentUser.settings?.appearance?.language || 'en';
  const currency = currentUser.settings?.appearance?.currency || 'USD';
  const t = translations[language] || translations.en;

  const unreadNotificationsCount =
    notifications.filter((n) => !n.isRead).length + followRequests.length;

  const showEmailVerificationBanner =
    !dismissedVerifyBanner &&
    !currentUser.emailVerified &&
    currentUser.authProviders?.includes('password');

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#FAF7F2] text-[#3C2F2F] antialiased">
      {/* Subtle Non-Blocking Offline Write-Queue Pill when network connectivity drops */}
      {!isOnline && (
        <div className="fixed bottom-20 md:bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#3C2F2F]/95 text-[#FAF7F2] border border-[#C5A059]/60 shadow-xl text-xs font-semibold flex items-center gap-2 pointer-events-none whitespace-nowrap">
          <WifiOff className="w-3.5 h-3.5 text-[#C5A059] shrink-0" />
          <span>Offline — changes will sync automatically when reconnected</span>
        </div>
      )}

      {/* Unsaved Outfit / Mood Reflection Guard Modal */}
      {pendingNavAction && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center bg-black/65 backdrop-blur-xs safe-modal">
          <div className="w-full max-w-sm rounded-3xl bg-[#FAF7F2] border border-[#C5A059]/50 p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-serif font-bold text-base text-[#3C2F2F]">
                  Discard unsaved work?
                </h3>
                <p className="text-xs text-[#6B5E58] mt-1 leading-relaxed">
                  You have unsaved edits in your Studio or Mood Journal. Would you like to keep
                  editing or discard them?
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPendingNavAction(null)}
                className="px-4 py-2.5 rounded-xl bg-white border border-[#D8CFC4] text-xs font-bold text-[#3C2F2F] cursor-pointer min-h-[42px]"
              >
                Keep Editing
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = pendingNavAction;
                  setPendingNavAction(null);
                  setHasUnsavedWork(false);
                  next();
                }}
                className="px-4 py-2.5 rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold cursor-pointer min-h-[42px]"
              >
                Discard & Leave
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Email Verification Banner for unverified email/password accounts */}
      {showEmailVerificationBanner && (
        <div className="bg-[#3C2F2F] text-[#FAF7F2] text-xs px-4 py-2.5 flex items-center justify-between gap-3 border-b border-[#C5A059]/30">
          <div className="flex items-center gap-2 min-w-0">
            <Mail className="w-4 h-4 text-[#C5A059] shrink-0" />
            <span className="truncate">
              {t.verifyEmailPrefix} <strong>{currentUser.email}</strong> {t.verifyEmailSuffix}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={async () => {
                try {
                  await resendVerificationEmailFirebase();
                  showToast(`Verification link sent to ${currentUser.email}.`);
                } catch {
                  showToast('Verification email queued for your account.');
                }
              }}
              className="px-3 py-1 rounded-lg bg-[#B84A34] hover:bg-[#9C3C29] text-white text-[11px] font-bold cursor-pointer"
            >
              {t.resendEmailBtn}
            </button>
            <button
              type="button"
              onClick={() => setDismissedVerifyBanner(true)}
              aria-label="Dismiss verification notice"
              className="p-1 text-white/70 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Subtle Action Toast */}
      {toastMsg && (
        <div className="fixed top-20 right-4 z-50 bg-[#3C2F2F] text-white text-xs font-medium px-4 py-2.5 rounded-2xl shadow-xl flex items-center gap-2 border border-[#C5A059]/40 animate-in fade-in slide-in-from-top-2 duration-200 max-w-xs">
          <CheckCircle2 className="w-4 h-4 text-[#C5A059] shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Clean Minimal Navbar */}
      <Navbar
        user={currentUser}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onOpenSearch={() => guardNavigation(() => setActiveTab('search'))}
        language={language}
        unreadNotificationsCount={unreadNotificationsCount}
        onOpenNotifications={() => setIsNotificationsOpen(true)}
        onOpenMyProfile={() => guardNavigation(handleOpenMyProfile)}
        onOpenSettings={() =>
          guardNavigation(() => {
            setActiveTab('settings');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          })
        }
        onSignOut={handleSignOut}
        onGoHome={() =>
          guardNavigation(() => {
            setActiveTab('home');
            setHighlightedPostId(null);
            window.history.replaceState(null, '', '/');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          })
        }
      />

      {/* Adaptive Layout Shell */}
      <div className="flex-1 max-w-7xl w-full mx-auto flex">
        <Navigation
          activeTab={activeTab}
          onTabChange={(tab) => {
            if (tab === activeTab) return;
            guardNavigation(() => {
              setActiveTab(tab);
              if (tab !== 'profile') {
                setHighlightedPostId(null);
                window.history.replaceState(null, '', '/');
              }
              window.scrollTo({ top: 0, behavior: 'smooth' });
            });
          }}
          language={language}
        />

        <main className="flex-1 min-w-0 w-full p-4 sm:p-6 md:p-8 max-w-5xl mx-auto pb-24 md:pb-10">
          {activeTab === 'home' && (
            <SocialFeedScreen
              posts={posts}
              currentUser={currentUser}
              outfits={outfits}
              closetItems={closetItems}
              highlightedPostId={highlightedPostId}
              onToggleLike={(postId) => {
                storage.toggleLike(postId, currentUser);
                setPosts(storage.getVisibleFeedPosts(currentUser.uid));
              }}
              onToggleBookmark={(post) => {
                const savedNow = storage.toggleBookmark(currentUser.uid, post);
                setBookmarks(storage.getBookmarks(currentUser.uid));
                setPosts(storage.getVisibleFeedPosts(currentUser.uid));
                showToast(savedNow ? 'Saved to your Profile.' : 'Removed from Saved.');
              }}
              onAddComment={(postId, text) => {
                storage.addComment(postId, currentUser, text);
                setPosts(storage.getVisibleFeedPosts(currentUser.uid));
              }}
              onDeleteComment={(postId, commentId) => {
                storage.deleteComment(postId, commentId);
                setPosts(storage.getVisibleFeedPosts(currentUser.uid));
              }}
              onAddPost={(post) => {
                storage.addPost(post);
                handleSocialUpdated();
                showToast('Look shared to your feed.');
              }}
              onEditPostCaption={(postId, caption) => {
                storage.editPostCaption(postId, caption);
                setPosts(storage.getVisibleFeedPosts(currentUser.uid));
                showToast('Caption updated.');
              }}
              onDeletePost={(postId) => {
                storage.deletePost(postId);
                handleSocialUpdated();
                showToast('Post deleted.');
              }}
              onUpdateUser={handleUpdateUser}
              onOpenUserProfile={handleOpenUserProfile}
              onShopSimilar={(q, item) => handleOpenShopSimilar(q, item)}
              onSocialUpdated={handleSocialUpdated}
              lang={language}
            />
          )}

          {activeTab === 'closet' && (
            <ClosetScreen
              items={closetItems}
              searchQuery={searchQuery}
              onAddItem={(item) => {
                storage.addClosetItem(item);
                setClosetItems(storage.getClosetItems(currentUser.uid));
                showToast(`Added "${item.name}" to Closet.`);
              }}
              onAddItemsBatch={async (batchItems) => {
                await storage.addClosetItemsBatch(batchItems);
                setClosetItems(storage.getClosetItems(currentUser.uid));
                showToast(`Imported ${batchItems.length} wardrobe piece${batchItems.length === 1 ? '' : 's'} to Closet.`);
              }}
              onUpdateItem={(item) => {
                storage.updateClosetItem(item);
                setClosetItems(storage.getClosetItems(currentUser.uid));
                showToast(`Updated "${item.name}".`);
              }}
              onDeleteItem={(itemId) => {
                storage.deleteClosetItem(itemId);
                setClosetItems(storage.getClosetItems(currentUser.uid));
                showToast('Removed piece from Closet.');
              }}
              onShopSimilar={(q, item) => handleOpenShopSimilar(q, item)}
              onRefresh={() => setClosetItems(storage.getClosetItems(currentUser.uid))}
              userId={currentUser.uid}
              currency={currency}
              reducedMotion={currentUser.settings.appearance.reducedMotion}
              lang={language}
            />
          )}

          {activeTab === 'outfits' && (
            <OutfitsScreen
              outfits={outfits}
              closetItems={closetItems}
              journals={journals}
              user={currentUser}
              onSaveOutfit={(outfit) => {
                storage.addOutfit(outfit);
                setOutfits(storage.getOutfits(currentUser.uid));
                const fresh = storage.getUserByUid(currentUser.uid);
                if (fresh) setCurrentUser(fresh);
                showToast(`Saved "${outfit.name}".`);
              }}
              onScheduleOutfit={(outfitId, dateStr) => {
                const target = outfits.find((o) => o.outfitId === outfitId);
                if (!target) return;
                const existing = target.scheduledDates || [];
                const updatedDates = existing.includes(dateStr)
                  ? existing.filter((d) => d !== dateStr)
                  : [...existing, dateStr].sort();
                storage.updateOutfit({
                  ...target,
                  scheduledDates: updatedDates,
                  updatedAt: new Date().toISOString(),
                });
                setOutfits(storage.getOutfits(currentUser.uid));
                const fresh = storage.getUserByUid(currentUser.uid);
                if (fresh) setCurrentUser(fresh);
              }}
              onUpdateAvatarConfig={handleUpdateAvatarConfig}
              onLogMoodForDate={(dateStr, outfitId) => {
                setJournalDateSeed(dateStr);
                setJournalOutfitSeed(outfitId || null);
                setActiveTab('journal');
              }}
              onShareOutfit={(outfit) => {
                const taggedItems: TaggedClosetSnapshot[] = closetItems
                  .filter((c) => outfit.itemIds.includes(c.itemId))
                  .map((c) => ({
                    itemId: c.itemId,
                    name: c.name,
                    category: c.category,
                    colors: c.colors,
                    imageUrl: c.imageUrl,
                  }));

                storage.addPost({
                  postId: `post_${Date.now()}`,
                  authorId: currentUser.uid,
                  authorDisplayName: currentUser.displayName,
                  authorUsername: currentUser.username || currentUser.displayNameLower,
                  authorPhotoURL: currentUser.photoURL,
                  authorOwnerTag: currentUser.ownerTag,
                  authorRoleBadge: currentUser.customRoleBadge,
                  mediaUrl: outfit.previewImageUrl || null,
                  caption: `Dressed for "${outfit.moodTarget}" — ${outfit.name} #MEFE`,
                  visibility: currentUser.settings.privacy.defaultPostVisibility,
                  outfitId: outfit.outfitId,
                  taggedItemCount: taggedItems.length,
                  taggedItems,
                  likeCount: 0,
                  commentCount: 0,
                  bookmarkCount: 0,
                  likedByMe: false,
                  bookmarkedByMe: false,
                  comments: [],
                  createdAt: new Date().toISOString(),
                  editedAt: null,
                });
                handleSocialUpdated();
                setActiveTab('home');
                showToast(`Shared "${outfit.name}" to Feed.`);
              }}
              onDirtyChange={setHasUnsavedWork}
              initialMoodTarget={studioFeelingSeed}
              lang={language}
            />
          )}

          {activeTab === 'journal' && (
            <MoodJournalScreen
              entries={journals}
              outfits={outfits}
              closetItems={closetItems}
              onSaveEntry={(entry) => {
                storage.saveJournalEntry(entry);
                setJournals(storage.getJournals(currentUser.uid));
                setClosetItems(storage.getClosetItems(currentUser.uid));
                const fresh = storage.getUserByUid(currentUser.uid);
                if (fresh) setCurrentUser(fresh);
                showToast('Daily check-in saved.');
              }}
              onDeleteEntry={(journalId) => {
                storage.deleteJournalEntry(journalId);
                setJournals(storage.getJournals(currentUser.uid));
                const fresh = storage.getUserByUid(currentUser.uid);
                if (fresh) setCurrentUser(fresh);
                showToast('Check-in deleted.');
              }}
              onDirtyChange={setHasUnsavedWork}
              initialDate={journalDateSeed}
              initialOutfitId={journalOutfitSeed}
              userId={currentUser.uid}
              lang={language}
            />
          )}

          {activeTab === 'insights' && (
            <InsightsScreen
              journals={journals}
              closetItems={closetItems}
              outfits={outfits}
              currency={currency}
              onNavigateToJournal={() => setActiveTab('journal')}
              onNavigateToCloset={() => setActiveTab('closet')}
              lang={language}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileScreen
              profileUser={viewingProfileUser || currentUser}
              currentUser={currentUser}
              allPosts={storage.getAllPosts()}
              bookmarks={bookmarks}
              onUpdateUser={handleUpdateUser}
              onOpenSettings={() => setActiveTab('settings')}
              onDressForFeeling={handleDressForFeeling}
              onViewProfile={handleOpenUserProfile}
              onBack={
                viewingProfileUser && viewingProfileUser.uid !== currentUser.uid
                  ? () => {
                      setViewingProfileUser(null);
                      setActiveTab('home');
                      window.history.replaceState(null, '', '/');
                    }
                  : undefined
              }
              onSocialUpdated={handleSocialUpdated}
              lang={language}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsScreen
              user={currentUser}
              onUpdateUser={handleUpdateUser}
              onOpenProfile={handleOpenMyProfile}
              onSignOut={handleSignOut}
              onDeleteAccount={handleDeleteAccount}
              onOpenLegal={(tab) => {
                setLegalTab(tab);
                setIsLegalOpen(true);
              }}
              onOpenPatchNotes={() => setIsPatchNotesOpen(true)}
              onBack={() => setActiveTab('menu')}
            />
          )}

          {activeTab === 'search' && (
            <SearchScreen
              query={searchQuery}
              onQueryChange={setSearchQuery}
              currentUser={currentUser}
              posts={posts}
              closetItems={closetItems}
              outfits={outfits}
              onOpenUserProfile={handleOpenUserProfile}
              onSocialUpdated={handleSocialUpdated}
              onClose={() => setActiveTab('home')}
            />
          )}

          {activeTab === 'menu' && (
            <MenuScreen
              user={currentUser}
              loggedCheckInsCount={journals.length}
              closetCount={closetItems.length}
              onNavigateToInsights={() => setActiveTab('insights')}
              onOpenShopSimilar={() => handleOpenShopSimilar('tailored blazer')}
              onOpenAdmin={() => setIsAdminOpen(true)}
              onOpenProfile={handleOpenMyProfile}
              onOpenSettings={() => setActiveTab('settings')}
              onSignOut={handleSignOut}
              language={language}
              onLanguageChange={(nextLang) => {
                setGuestLanguage(nextLang);
                changeLanguage(nextLang);
                try {
                  localStorage.setItem('mefe_ui_lang', nextLang);
                } catch {
                  // ignore
                }
                handleUpdateUser({
                  ...currentUser,
                  settings: {
                    ...currentUser.settings,
                    appearance: {
                      ...currentUser.settings.appearance,
                      language: nextLang,
                    },
                  },
                });
              }}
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
      <NotificationsDrawer
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        currentUser={currentUser}
        notifications={notifications}
        followRequests={followRequests}
        lang={language}
        onMarkAllRead={() => {
          storage.markAllNotificationsRead(currentUser.uid);
          setNotifications(storage.getNotifications(currentUser.uid));
        }}
        onMarkOneRead={(id) => {
          storage.markNotificationRead(currentUser.uid, id);
          setNotifications(storage.getNotifications(currentUser.uid));
        }}
        onAcceptRequest={(req) => {
          storage.acceptFollowRequest(currentUser, req);
          handleSocialUpdated();
          showToast(`Accepted @${req.requesterUsername}'s follow request.`);
        }}
        onDeclineRequest={(reqId) => {
          storage.declineFollowRequest(reqId);
          handleSocialUpdated();
        }}
        onOpenUserProfile={handleOpenUserProfile}
      />

      <ShopSimilarDrawer
        isOpen={isShopSimilarOpen}
        onClose={() => setIsShopSimilarOpen(false)}
        initialQuery={shopSimilarQuery}
        selectedItem={shopSimilarItem}
        lang={language}
      />

      {currentUser.role === 'admin' && (
        <AdminDashboardModal
          isOpen={isAdminOpen}
          onClose={() => setIsAdminOpen(false)}
          currentUser={currentUser}
          onUpdateUser={handleUpdateUser}
          lang={language}
        />
      )}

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
