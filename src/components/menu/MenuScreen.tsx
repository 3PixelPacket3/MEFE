import React from 'react';
import {
  BarChart3,
  Shield,
  ShoppingBag,
  Settings,
  ChevronRight,
  History,
  FileText,
  Flame,
  LogOut,
  Globe,
} from 'lucide-react';
import { User } from '../../types';
import { translations, Language } from '../../i18n/translations';
import { LegalTab } from '../legal/LegalModal';
import { PATCH_NOTES } from '../../data/patchNotes';
import { UserRoleBadges } from '../common/UserRoleBadges';

interface Props {
  user: User;
  loggedCheckInsCount: number;
  closetCount: number;
  onNavigateToInsights: () => void;
  onOpenShopSimilar: () => void;
  onOpenAdmin: () => void;
  onOpenProfile: () => void;
  onOpenSettings: () => void;
  onSignOut: () => void;
  language: Language;
  onLanguageChange: (lang: Language) => void;
  onOpenLegal: (tab: LegalTab) => void;
  onOpenPatchNotes: () => void;
}

export const MenuScreen: React.FC<Props> = ({
  user,
  loggedCheckInsCount,
  closetCount,
  onNavigateToInsights,
  onOpenShopSimilar,
  onOpenAdmin,
  onOpenProfile,
  onOpenSettings,
  onSignOut,
  language,
  onLanguageChange,
  onOpenLegal,
  onOpenPatchNotes,
}) => {
  const t = translations[language] || translations.en;

  return (
    <div className="space-y-4 max-w-xl mx-auto pb-12 animate-in fade-in-50 duration-200">
      <div>
        <h2 className="font-serif font-extrabold text-2xl sm:text-3xl text-[#3C2F2F] tracking-tight">
          {t.navMenu}
        </h2>
        <p className="text-xs sm:text-sm text-[#6B5E58]">{t.menuSubtitle}</p>
      </div>

      {/* Own Social Profile Card */}
      <button
        type="button"
        onClick={onOpenProfile}
        className="w-full text-left p-4 rounded-3xl bg-white border border-[#D8CFC4] hover:border-[#C5A059] shadow-xs flex items-center justify-between cursor-pointer group transition"
      >
        <div className="flex items-center gap-3.5 min-w-0">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName}
              className="w-14 h-14 rounded-2xl object-cover border-2 border-[#C5A059] shrink-0"
            />
          ) : (
            <div className="w-14 h-14 rounded-2xl bg-[#3C2F2F] text-[#F3DFB0] flex items-center justify-center font-serif font-extrabold text-xl border-2 border-[#C5A059] shrink-0">
              {user.displayName.slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-bold text-base text-[#3C2F2F] group-hover:text-[#B84A34] transition truncate">
                {user.displayName}
              </h3>
              <UserRoleBadges
                ownerTag={user.ownerTag}
                staffRole={user.staffRole}
                customRoleBadge={user.customRoleBadge}
              />
              {user.role === 'admin' && !user.ownerTag && user.staffRole === 'user' && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#3C2F2F] text-[#F3DFB0] shrink-0">
                  Admin
                </span>
              )}
            </div>
            <p className="text-xs text-[#6B5E58] truncate">
              @{user.username || user.displayNameLower}
            </p>
            <p className="text-[11px] font-bold text-[#B84A34] mt-0.5">
              {user.followersCount} {t.followersLabel} • {user.followingCount} {t.followingLabel} • {t.viewProfile}
            </p>
          </div>
        </div>
        <ChevronRight className="w-5 h-5 text-[#6B5E58] group-hover:translate-x-1 transition shrink-0" />
      </button>

      {/* Real-Data Insights Card */}
      <button
        type="button"
        onClick={onNavigateToInsights}
        className="w-full text-left p-5 rounded-3xl bg-gradient-to-br from-[#B84A34] to-[#8A3220] text-white shadow-lg hover:shadow-xl cursor-pointer group transition"
      >
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-white/15 flex items-center justify-center text-[#F3DFB0]">
              <BarChart3 className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold tracking-widest text-[#F3DFB0]">
                MEFE
              </span>
              <h3 className="font-serif font-extrabold text-lg text-white">{t.navInsights}</h3>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-white/80 group-hover:translate-x-1 transition" />
        </div>
        <div className="mt-3 pt-3 border-t border-white/20 flex items-center justify-between text-xs">
          <span className="flex items-center gap-2">
            <span>
              <strong>{closetCount}</strong> {t.navCloset}
            </span>
            <span>•</span>
            <span>
              <strong>{loggedCheckInsCount}</strong> {t.navJournal}
            </span>
            {user.settings.privacy.showDailyStreak && user.streakCount > 0 && (
              <>
                <span>•</span>
                <span className="inline-flex items-center gap-0.5">
                  <Flame className="w-3.5 h-3.5 text-[#F3DFB0]" />
                  {user.streakCount}d
                </span>
              </>
            )}
          </span>
          <span className="font-bold underline text-[#F3DFB0]">→</span>
        </div>
      </button>

      {/* Settings & Shop Similar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onOpenSettings}
          className="p-4 rounded-3xl bg-white border border-[#D8CFC4] hover:border-[#C5A059] text-left flex items-center justify-between cursor-pointer group transition"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#FAF7F2] border border-[#E6DDD0] flex items-center justify-center text-[#3C2F2F]">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-[#3C2F2F]">{t.settings}</h3>
              <p className="text-[11px] text-[#6B5E58]">{t.settingsSubtitle}</p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#6B5E58]" />
        </button>

        <button
          type="button"
          onClick={onOpenShopSimilar}
          className="p-4 rounded-3xl bg-white border border-[#D8CFC4] hover:border-[#C5A059] text-left flex items-center justify-between cursor-pointer group transition"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#FAF7F2] border border-[#E6DDD0] flex items-center justify-center text-[#B84A34]">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-[#3C2F2F]">{t.shopSimilar}</h3>
              <p className="text-[11px] text-[#6B5E58]">{t.shopSimilarSubtitle}</p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#6B5E58]" />
        </button>
      </div>

      {/* Quick Multi-Language Switcher + Patch Notes & Legal */}
      <div className="p-4 rounded-3xl bg-white border border-[#D8CFC4] space-y-2.5">
        <div className="flex items-center justify-between p-2.5 rounded-2xl bg-[#FAF7F2] border border-[#EAE2D8]">
          <span className="text-xs font-bold text-[#3C2F2F] flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#B84A34]" />
            <span>{t.languageLabel}</span>
          </span>
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'en', label: 'EN' },
                { id: 'fr', label: 'FR' },
                { id: 'es', label: 'ES' },
              ] as Array<{ id: Language; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onLanguageChange(opt.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  language === opt.id
                    ? 'bg-[#B84A34] text-white shadow-xs'
                    : 'bg-white text-[#3C2F2F] border border-[#D8CFC4] hover:border-[#C5A059]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenPatchNotes}
          className="w-full flex items-center justify-between p-2.5 rounded-2xl hover:bg-[#FAF7F2] transition cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#C5A059]/20 flex items-center justify-center text-[#8E6B32]">
              <History className="w-4 h-4" />
            </div>
            <div className="text-left">
              <p className="text-xs font-bold text-[#3C2F2F]">{t.patchNotesTitle}</p>
              <p className="text-[11px] text-[#6B5E58]">
                {PATCH_NOTES[0]?.version} ({PATCH_NOTES[0]?.date})
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#6B5E58]" />
        </button>

        <button
          type="button"
          onClick={() => onOpenLegal('privacy')}
          className="w-full flex items-center justify-between p-2.5 rounded-2xl hover:bg-[#FAF7F2] transition cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] flex items-center justify-center text-[#5C4D4D]">
              <FileText className="w-4 h-4" />
            </div>
            <div className="text-left">
              <p className="text-xs font-bold text-[#3C2F2F]">{t.legalTitle}</p>
              <p className="text-[11px] text-[#6B5E58]">{t.legalSubtitle}</p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#6B5E58]" />
        </button>
      </div>

      {/* Admin Console (Strictly visible only to Admin role) */}
      {user.role === 'admin' && (
        <button
          type="button"
          onClick={onOpenAdmin}
          className="w-full text-left p-5 rounded-3xl bg-gradient-to-r from-[#C5A059]/20 via-[#FAF7F2] to-white border-2 border-[#C5A059]/50 shadow-xs cursor-pointer group transition flex items-center justify-between"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-[#3C2F2F] flex items-center justify-center text-[#C5A059] shadow-md">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-base text-[#3C2F2F]">{t.adminTitle}</h3>
              <p className="text-xs text-[#5C4D4D]">
                User claims, structured retailer cards & moderation queue.
              </p>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-[#3C2F2F]" />
        </button>
      )}

      {/* Sign Out */}
      <button
        type="button"
        onClick={onSignOut}
        className="w-full py-3.5 rounded-2xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer min-h-[44px]"
      >
        <LogOut className="w-4 h-4" />
        <span>{t.signOut}</span>
      </button>
    </div>
  );
};
