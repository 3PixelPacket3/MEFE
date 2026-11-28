import React from 'react';
import {
  Search,
  Globe,
  Shield,
  Cloud,
  CloudOff,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { CloudSyncState, User } from '../types';
import { translations, Language } from '../i18n/translations';
import { PWAInstallButton } from './PWAInstallButton';
import { MefeSymbol } from './MefeSymbol';

interface Props {
  user: User;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  language: Language;
  onLanguageChange: (lang: Language) => void;
  onOpenProfile: () => void;
  onOpenAdmin: () => void;
  onOpenAuth?: () => void;
  onSyncCloud?: () => void;
  cloudSyncState: CloudSyncState;
  isSyncing?: boolean;
}

export const Navbar: React.FC<Props> = ({
  user,
  searchQuery,
  onSearchChange,
  language,
  onLanguageChange,
  onOpenProfile,
  onOpenAdmin,
  onOpenAuth,
  onSyncCloud,
  cloudSyncState,
  isSyncing = false,
}) => {
  const t = translations[language] || translations.en;
  const isDemoUser = user.isDemo || user.uid === 'user_camille';

  const effectiveState: CloudSyncState = isSyncing ? 'syncing' : cloudSyncState;

  const syncMeta =
    effectiveState === 'offline'
      ? { label: 'Offline', icon: CloudOff, cls: 'text-amber-700 bg-amber-50 border-amber-200' }
      : effectiveState === 'syncing'
      ? { label: 'Syncing...', icon: Loader2, cls: 'text-[#B84A34] bg-[#FAF7F2] border-[#C5A059]/50' }
      : effectiveState === 'synced'
      ? { label: 'Synced', icon: CheckCircle2, cls: 'text-emerald-800 bg-emerald-50 border-emerald-200' }
      : { label: 'Synced', icon: Cloud, cls: 'text-[#5C4D4D] bg-white border-[#D9CFC4]' };

  const SyncIcon = syncMeta.icon;

  return (
    <header className="sticky top-0 z-40 w-full safe-pt border-b border-[#E6DDD0] bg-[#FAF7F2]/92 backdrop-blur-md px-3 sm:px-6 py-2.5 transition-colors">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-3">
        {/* Official MEFE Coat-Hanger Logo & Brand */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-10 h-10 rounded-xl overflow-hidden border border-[#C5A059] shadow-sm bg-[#FAF7F2] shrink-0">
            <MefeSymbol className="w-full h-full" variant="logo" />
          </div>
          <div className="hidden sm:block">
            <h1 className="font-serif font-extrabold text-base tracking-tight text-[#3C2F2F] leading-none">
              MEFE
            </h1>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#B84A34]">
              Pick the Feeling First
            </span>
          </div>

          {isDemoUser && (
            <div
              className="hidden md:flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#C5A059]/20 border border-[#C5A059]/40 text-[#3C2F2F] text-[10px] font-bold"
              title="Exploring with Camille Laurent's sample wardrobe. Sign in to start your personal cloud closet."
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#C5A059]" />
              <span>Demo</span>
            </div>
          )}
        </div>

        {/* Global Search */}
        <div className="flex-1 max-w-md mx-1 sm:mx-2">
          <div className="relative">
            <Search className="w-4 h-4 text-[#8C7C7C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full pl-9 pr-3 py-2 rounded-full bg-white border border-[#D9CFC4] text-[#3C2F2F] placeholder-[#8C7C7C] focus:outline-none focus:border-[#B84A34] focus:ring-1 focus:ring-[#B84A34] transition shadow-2xs"
            />
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Subtle Cloud Sync Status Indicator */}
          {onSyncCloud && (
            <button
              type="button"
              onClick={onSyncCloud}
              disabled={isSyncing}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-xs font-semibold transition cursor-pointer min-h-[40px] ${syncMeta.cls}`}
              title={`Cloud status: ${syncMeta.label}`}
            >
              <SyncIcon
                className={`w-3.5 h-3.5 ${effectiveState === 'syncing' ? 'animate-spin' : ''}`}
              />
              <span className="hidden lg:inline text-[11px]">{syncMeta.label}</span>
            </button>
          )}

          {/* Language Switcher */}
          <div className="relative flex items-center">
            <Globe className="w-3.5 h-3.5 text-[#7A6A6A] absolute left-2.5 pointer-events-none" />
            <select
              value={language}
              onChange={(e) => onLanguageChange(e.target.value as Language)}
              aria-label="Language"
              className="pl-7 pr-2 py-1.5 rounded-full bg-white border border-[#D9CFC4] text-xs font-bold text-[#3C2F2F] focus:outline-none focus:border-[#B84A34] cursor-pointer min-h-[40px] appearance-none"
            >
              <option value="en">EN</option>
              <option value="fr">FR</option>
              <option value="es">ES</option>
            </select>
          </div>

          {/* Admin Console shortcut */}
          {user.role === 'admin' && (
            <button
              type="button"
              onClick={onOpenAdmin}
              title={t.navAdmin}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-[#3C2F2F] text-[#F3DFB0] hover:bg-[#261E1D] transition shadow-xs min-h-[40px] cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5 text-[#C5A059]" />
              <span className="hidden xl:inline">{t.navAdmin}</span>
            </button>
          )}

          <PWAInstallButton lang={language} />

          {/* Sign In / Account CTA */}
          {onOpenAuth && (
            <button
              type="button"
              onClick={onOpenAuth}
              className={`hidden sm:flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold transition cursor-pointer min-h-[40px] ${
                isDemoUser
                  ? 'bg-[#B84A34] text-white hover:bg-[#9C3C29] shadow-sm'
                  : 'bg-white border border-[#D9CFC4] hover:bg-[#F3EDE3] text-[#3C2F2F]'
              }`}
            >
              <span>{isDemoUser ? 'Sign In' : 'Account'}</span>
            </button>
          )}

          {/* Profile Avatar */}
          <button
            type="button"
            onClick={onOpenProfile}
            className="flex items-center justify-center p-1 rounded-full hover:ring-2 hover:ring-[#C5A059] transition relative cursor-pointer min-w-[44px] min-h-[44px]"
            title={`${user.displayName} • Profile & Daily Quote`}
          >
            <img
              src={user.photoURL}
              alt={`${user.displayName} profile`}
              className="w-9 h-9 rounded-full object-cover border-2 border-[#C5A059]"
            />
            <span className="absolute bottom-1 right-1 w-2.5 h-2.5 bg-emerald-500 border-2 border-white rounded-full" />
          </button>
        </div>
      </div>
    </header>
  );
};
