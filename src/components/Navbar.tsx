import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  Bell,
  User as UserIcon,
  Settings,
  LogOut,
  ChevronDown,
} from 'lucide-react';
import { User } from '../types';
import { translations, Language } from '../i18n/translations';
import { PWAInstallButton } from './PWAInstallButton';
import { MefeSymbol } from './MefeSymbol';

interface Props {
  user: User;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onOpenSearch: () => void;
  language: Language;
  unreadNotificationsCount: number;
  onOpenNotifications: () => void;
  onOpenMyProfile: () => void;
  onOpenSettings: () => void;
  onSignOut: () => void;
  onGoHome: () => void;
}

export const Navbar: React.FC<Props> = ({
  user,
  searchQuery,
  onSearchChange,
  onOpenSearch,
  language,
  unreadNotificationsCount,
  onOpenNotifications,
  onOpenMyProfile,
  onOpenSettings,
  onSignOut,
  onGoHome,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const t = translations[language] || translations.en;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onOpenSearch();
  };

  return (
    <header className="sticky top-0 z-40 w-full safe-pt border-b border-[#E6DDD0] bg-[#FAF7F2]/95 backdrop-blur-md px-3 sm:px-6 py-2.5 transition-colors">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-4">
        {/* Official MEFE Brand */}
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-2.5 shrink-0 text-left cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl overflow-hidden border border-[#C5A059] shadow-xs bg-[#FAF7F2] shrink-0">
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
        </button>

        {/* Global Search Bar */}
        <form onSubmit={handleSearchSubmit} className="flex-1 max-w-md mx-1 sm:mx-2">
          <div className="relative">
            <Search className="w-4 h-4 text-[#6B5E58] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onFocus={onOpenSearch}
              onChange={(e) => {
                onSearchChange(e.target.value);
                onOpenSearch();
              }}
              placeholder={t.searchPlaceholder}
              aria-label={t.searchPlaceholder}
              className="w-full pl-10 pr-3.5 py-2 rounded-full bg-white border border-[#D8CFC4] text-sm text-[#3C2F2F] placeholder-[#6B5E58] focus:outline-none focus:border-[#3C2F2F] focus:ring-2 focus:ring-[#C5A059]/30 transition shadow-2xs"
            />
          </div>
        </form>

        {/* Right Controls: PWA Install (web only) + Notifications Bell + Profile Avatar Dropdown */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <PWAInstallButton lang={language} />

          {/* Notifications Bell */}
          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label="Notifications"
            title="Notifications"
            className="relative min-w-[44px] min-h-[44px] rounded-full bg-white border border-[#D8CFC4] hover:border-[#C5A059] flex items-center justify-center text-[#3C2F2F] transition cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            {unreadNotificationsCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#B84A34] text-white text-[10px] font-extrabold flex items-center justify-center border-2 border-[#FAF7F2]">
                {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
              </span>
            )}
          </button>

          {/* Single Profile Avatar Dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              title={`${user.displayName}${user.username ? ` (@${user.username})` : ''}`}
              className="flex items-center gap-1.5 p-1 pr-2 rounded-full bg-white border border-[#D8CFC4] hover:border-[#C5A059] transition cursor-pointer min-h-[44px]"
            >
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName}
                  className="w-8 h-8 rounded-full object-cover border border-[#C5A059]"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#3C2F2F] text-[#F3DFB0] flex items-center justify-center text-xs font-bold">
                  {user.displayName.slice(0, 1).toUpperCase()}
                </div>
              )}
              <ChevronDown className="w-3.5 h-3.5 text-[#6B5E58] hidden sm:block" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-56 rounded-2xl bg-white border border-[#D8CFC4] shadow-xl py-2 z-50 animate-in fade-in zoom-in-95 duration-150"
              >
                <div className="px-4 py-2.5 border-b border-[#E6DDD0]">
                  <p className="text-xs font-extrabold text-[#3C2F2F] truncate">
                    {user.displayName}
                  </p>
                  <p className="text-[11px] text-[#6B5E58] truncate">
                    @{user.username || user.displayNameLower}
                  </p>
                </div>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenMyProfile();
                  }}
                  className="w-full px-4 py-2.5 text-left text-xs font-bold text-[#3C2F2F] hover:bg-[#FAF7F2] flex items-center gap-2.5 cursor-pointer"
                >
                  <UserIcon className="w-4 h-4 text-[#B84A34]" />
                  <span>View Profile</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenSettings();
                  }}
                  className="w-full px-4 py-2.5 text-left text-xs font-bold text-[#3C2F2F] hover:bg-[#FAF7F2] flex items-center gap-2.5 cursor-pointer"
                >
                  <Settings className="w-4 h-4 text-[#6B5E58]" />
                  <span>Settings</span>
                </button>

                <div className="my-1 border-t border-[#E6DDD0]" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onSignOut();
                  }}
                  className="w-full px-4 py-2.5 text-left text-xs font-bold text-rose-700 hover:bg-rose-50 flex items-center gap-2.5 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
