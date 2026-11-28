import React from 'react';
import { Heart, ShieldCheck, FileText, Users, History, Trash2 } from 'lucide-react';
import { Language, translations } from '../i18n/translations';
import { MefeSymbol } from './MefeSymbol';
import { LegalTab } from './legal/LegalModal';
import { isNativePlatform } from '../utils/platform';
import { PATCH_NOTES } from '../data/patchNotes';

interface Props {
  lang: Language;
  onOpenLegal?: (tab: LegalTab) => void;
  onOpenPatchNotes?: () => void;
  onOpenPublicRoute?: (slug: 'privacy' | 'terms' | 'community-guidelines' | 'delete-account') => void;
}

export const Footer: React.FC<Props> = ({
  lang,
  onOpenLegal,
  onOpenPatchNotes,
  onOpenPublicRoute,
}) => {
  // Hide web footer automatically inside native Capacitor iOS / Android builds
  if (isNativePlatform()) return null;

  const t = translations[lang] || translations.en;
  const currentYear = new Date().getFullYear();

  return (
    <footer className="mt-auto border-t border-[#E6DDD0] bg-[#F3EDE3] text-[#5C4D4D] text-xs pt-7 pb-24 md:pb-8 px-4 transition-colors">
      <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex flex-col items-center md:items-start gap-1.5 text-center md:text-left">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-lg overflow-hidden border border-[#C5A059] flex items-center justify-center bg-[#FAF7F2]">
              <MefeSymbol className="w-full h-full" variant="logo" />
            </span>
            <span className="font-serif font-bold text-sm tracking-wide text-[#3C2F2F]">
              MEFE
            </span>
            <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#C5A059]/20 text-[#3C2F2F] font-bold">
              {t.tagline}
            </span>
          </div>
          <p className="text-[11px] text-[#6B5E58] max-w-sm leading-relaxed">
            {t.footerDesc}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center md:justify-end gap-x-5 gap-y-2 font-semibold text-xs">
          <button
            type="button"
            onClick={() => (onOpenLegal ? onOpenLegal('privacy') : onOpenPublicRoute?.('privacy'))}
            className="flex items-center gap-1 hover:text-[#B84A34] transition py-1 cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#B84A34]" />
            <span>{t.privacyLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => (onOpenLegal ? onOpenLegal('terms') : onOpenPublicRoute?.('terms'))}
            className="flex items-center gap-1 hover:text-[#B84A34] transition py-1 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-[#6B5E58]" />
            <span>{t.termsLabel}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              onOpenLegal
                ? onOpenLegal('guidelines')
                : onOpenPublicRoute?.('community-guidelines')
            }
            className="flex items-center gap-1 hover:text-[#B84A34] transition py-1 cursor-pointer"
          >
            <Users className="w-3.5 h-3.5 text-[#6B5E58]" />
            <span>{t.guidelinesLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenPublicRoute?.('delete-account')}
            className="flex items-center gap-1 hover:text-rose-700 transition py-1 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5 text-[#6B5E58]" />
            <span>{t.deleteAccountLabel}</span>
          </button>

          {/* Unobtrusive Patch Notes Trigger */}
          {onOpenPatchNotes && (
            <button
              type="button"
              onClick={onOpenPatchNotes}
              className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/80 hover:bg-white border border-[#C5A059]/40 text-[#3C2F2F] hover:text-[#B84A34] transition cursor-pointer"
              title={t.patchNotesTitle}
            >
              <History className="w-3 h-3 text-[#9A6F26]" />
              <span>{t.patchNotesShort} ({PATCH_NOTES[0]?.version})</span>
            </button>
          )}
        </div>
      </div>

      <div className="max-w-6xl mx-auto mt-5 pt-4 border-t border-[#E6DDD0] flex flex-col sm:flex-row items-center justify-between text-[11px] text-[#6B5E58] gap-2">
        <p>© {currentYear} MEFE. {t.footerRights}</p>
        <p className="flex items-center gap-1.5">
          <Heart className="w-3 h-3 text-[#B84A34] fill-[#B84A34] shrink-0" />
          <span>{t.footerCrafted}</span>
        </p>
      </div>
    </footer>
  );
};
