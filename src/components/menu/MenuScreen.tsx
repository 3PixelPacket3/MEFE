import React from 'react';
import {
  BarChart3,
  Shield,
  Sparkles,
  ShoppingBag,
  UserCheck,
  Globe,
  ChevronRight,
  Palette,
  Users,
  History,
  FileText,
} from 'lucide-react';
import { User, Insight } from '../../types';
import { translations, Language } from '../../i18n/translations';
import { LegalTab } from '../legal/LegalModal';
import { PATCH_NOTES } from '../../data/patchNotes';

interface Props {
  user: User;
  insights: Insight[];
  onNavigateToInsights: () => void;
  onOpenShopSimilar: () => void;
  onOpenAdmin: () => void;
  onOpenProfile: () => void;
  onSwitchUserRole: () => void;
  language: Language;
  onLanguageChange: (lang: Language) => void;
  onOpenFriends?: () => void;
  onOpenAuth?: () => void;
  onOpenLegal?: (tab: LegalTab) => void;
  onOpenPatchNotes?: () => void;
}

export const MenuScreen: React.FC<Props> = ({
  user,
  insights,
  onNavigateToInsights,
  onOpenShopSimilar,
  onOpenAdmin,
  onOpenProfile,
  onSwitchUserRole,
  language,
  onLanguageChange,
  onOpenFriends,
  onOpenAuth,
  onOpenLegal,
  onOpenPatchNotes,
}) => {
  const currentInsight = insights[0];
  const t = translations[language] || translations.en;

  return (
    <div className="space-y-4 max-w-xl mx-auto pb-12 animate-in fade-in-50 duration-200">
      <div>
        <h2 className="font-serif font-extrabold text-2xl sm:text-3xl text-[#3C2F2F] tracking-tight">
          {t.navMenu}
        </h2>
        <p className="text-xs sm:text-sm text-[#6E5E5E]">
          Insights, profile settings, privacy controls, and release history.
        </p>
      </div>

      {/* User Card */}
      <button
        type="button"
        onClick={onOpenProfile}
        className="w-full text-left p-4 rounded-3xl bg-white border border-[#E6DDD0] hover:border-[#C5A059] shadow-xs flex items-center justify-between cursor-pointer group transition"
      >
        <div className="flex items-center gap-3.5">
          <img
            src={user.photoURL}
            alt={user.displayName}
            className="w-14 h-14 rounded-2xl object-cover border-2 border-[#C5A059]"
          />
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-base text-[#3C2F2F] group-hover:text-[#B84A34] transition">
                {user.displayName}
              </h3>
              {user.role === 'admin' && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#3C2F2F] text-[#F3DFB0]">
                  Admin
                </span>
              )}
            </div>
            <p className="text-xs text-[#7A6A6A]">{user.email}</p>
            <p className="text-[11px] font-bold text-[#B84A34] mt-0.5">
              Daily Quote • Data Export • Account Settings
            </p>
          </div>
        </div>
        <ChevronRight className="w-5 h-5 text-[#8C7C7C] group-hover:translate-x-1 transition" />
      </button>

      {/* Insights Hero Card */}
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
                Wardrobe Telemetry
              </span>
              <h3 className="font-serif font-extrabold text-lg text-white">{t.navInsights}</h3>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-white/80 group-hover:translate-x-1 transition" />
        </div>
        <div className="mt-3 pt-3 border-t border-white/20 flex items-center justify-between text-xs">
          <span className="flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5 text-[#F3DFB0]" />
            Power Color: <strong>{currentInsight?.powerColor || 'Terracotta'}</strong>
          </span>
          <span className="font-bold underline text-[#F3DFB0]">Open →</span>
        </div>
      </button>

      {/* Shop Similar + Friends */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onOpenShopSimilar}
          className="p-4 rounded-3xl bg-white border border-[#E6DDD0] hover:border-[#C5A059] text-left flex items-center justify-between cursor-pointer group transition"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#FAF7F2] flex items-center justify-center text-[#B84A34]">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-[#3C2F2F]">Shop Similar</h3>
              <p className="text-[11px] text-[#7A6A6A]">Visual product finder</p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#8C7C7C]" />
        </button>

        <button
          type="button"
          onClick={onOpenFriends}
          className="p-4 rounded-3xl bg-white border border-[#E6DDD0] hover:border-[#C5A059] text-left flex items-center justify-between cursor-pointer group transition"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#FAF7F2] flex items-center justify-center text-[#B84A34]">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-[#3C2F2F]">Friends & Blocks</h3>
              <p className="text-[11px] text-[#7A6A6A]">Style circle safety</p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#8C7C7C]" />
        </button>
      </div>

      {/* Unobtrusive Patch Notes & Legal Row */}
      <div className="p-4 rounded-3xl bg-white border border-[#E6DDD0] space-y-2.5">
        {onOpenPatchNotes && (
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
                <p className="text-xs font-bold text-[#3C2F2F]">
                  Patch Notes & Release History
                </p>
                <p className="text-[11px] text-[#7A6A6A]">
                  Current release: {PATCH_NOTES[0]?.version} ({PATCH_NOTES[0]?.date})
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#8C7C7C]" />
          </button>
        )}

        {onOpenLegal && (
          <button
            type="button"
            onClick={() => onOpenLegal('privacy')}
            className="w-full flex items-center justify-between p-2.5 rounded-2xl hover:bg-[#FAF7F2] transition cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#FAF7F2] flex items-center justify-center text-[#5C4D4D]">
                <FileText className="w-4 h-4" />
              </div>
              <div className="text-left">
                <p className="text-xs font-bold text-[#3C2F2F]">
                  Privacy, Terms & Community Guidelines
                </p>
                <p className="text-[11px] text-[#7A6A6A]">
                  Biometric consent, data security & compliance
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#8C7C7C]" />
          </button>
        )}
      </div>

      {/* Admin Console (Visible only to Admin role) */}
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
                Custom Claims, structured retailer cards & moderation queue.
              </p>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-[#3C2F2F]" />
        </button>
      )}

      {/* Auth, Language & Role Preview */}
      <div className="p-4 rounded-3xl bg-white border border-[#E6DDD0] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[#3C2F2F]">
            <Sparkles className="w-4 h-4 text-[#C5A059]" />
            <span>Sign In / Switch Account</span>
          </div>
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-3.5 py-2 rounded-xl bg-[#3C2F2F] text-white text-xs font-bold cursor-pointer min-h-[38px]"
          >
            Apple / Google / Email
          </button>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-[#F3EDE3]">
          <span className="text-xs text-[#5C4D4D] flex items-center gap-1.5 font-medium">
            <Globe className="w-4 h-4 text-[#8C7C7C]" /> Language (i18n):
          </span>
          <div className="flex items-center gap-1 bg-[#FAF7F2] p-1 rounded-xl border border-[#D9CFC4]">
            {(['en', 'fr', 'es'] as Language[]).map((l) => (
              <button
                key={l}
                onClick={() => onLanguageChange(l)}
                className={`px-3 py-1 rounded-lg text-xs font-bold uppercase transition cursor-pointer ${
                  language === l ? 'bg-[#B84A34] text-white' : 'text-[#5C4D4D] hover:bg-[#E6DDD0]'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-[#F3EDE3]">
          <span className="text-xs text-[#5C4D4D] font-medium">Demo Role Preview:</span>
          <button
            type="button"
            onClick={onSwitchUserRole}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-[#FAF7F2] border border-[#D9CFC4] text-[#3C2F2F] hover:border-[#C5A059] transition cursor-pointer"
          >
            <UserCheck className="w-3.5 h-3.5 text-[#B84A34]" />
            <span>Switch to {user.role === 'admin' ? 'Camille (User)' : 'Joshua (Admin)'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
