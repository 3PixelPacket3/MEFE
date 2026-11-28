import React, { useState, useEffect } from 'react';
import { X, ShieldCheck, FileText, Lock, Cookie, CheckCircle2, Users } from 'lucide-react';
import { Language } from '../../i18n/translations';

export type LegalTab = 'privacy' | 'terms' | 'guidelines' | 'security' | 'cookies';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: LegalTab;
  lang: Language;
}

export const LegalModal: React.FC<Props> = ({
  isOpen,
  onClose,
  initialTab = 'privacy',
}) => {
  const [activeTab, setActiveTab] = useState<LegalTab>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center safe-modal bg-black/65 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-3xl max-h-[90dvh] bg-white text-[#3C2F2F] rounded-3xl overflow-hidden shadow-2xl flex flex-col border border-[#E6DDD0]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E6DDD0] bg-[#FAF7F2] shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#B84A34]/15 text-[#B84A34] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-serif font-bold text-lg text-[#3C2F2F]">
                Legal, Privacy & Store Compliance
              </h2>
              <p className="text-[11px] text-[#7A6A6A]">MEFE Platform Policies • Version 2.0 (2026)</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center hover:bg-[#F3EDE3] text-[#7A6A6A] hover:text-[#3C2F2F] transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex border-b border-[#E6DDD0] bg-[#F3EDE3] px-4 pt-2 gap-1 overflow-x-auto no-scrollbar text-xs font-semibold shrink-0">
          {(
            [
              { id: 'privacy', label: 'Privacy Policy', icon: ShieldCheck },
              { id: 'terms', label: 'Terms of Service', icon: FileText },
              { id: 'guidelines', label: 'Community Guidelines', icon: Users },
              { id: 'security', label: 'Cloud Security', icon: Lock },
              { id: 'cookies', label: 'Offline Storage', icon: Cookie },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-t-xl transition shrink-0 cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-white text-[#B84A34] border-t-2 border-[#B84A34]'
                    : 'text-[#6C5D5D] hover:text-[#3C2F2F]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto p-6 text-xs sm:text-sm text-[#4A3E3E] space-y-5 leading-relaxed">
          {activeTab === 'privacy' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#C5A059]/40">
                <h3 className="font-bold text-sm text-[#B84A34] mb-1 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> Privacy-First Architecture
                </h3>
                <p className="text-xs text-[#5C4D4D]">
                  Your closet items, personalized avatar photos, and daily mood journal belong strictly to you. We never sell personal wardrobe data or use private photos to train external AI models.
                </p>
              </div>
              <p>
                <strong>Data Deletion & Portability:</strong> Export all data as JSON or permanently delete your Firebase Auth account, Firestore documents, and Storage assets anytime from Profile & Settings or at <code>#/delete-account</code>.
              </p>
              <p>
                <strong>Biometric & Avatar Consent:</strong> Personalized Avatar generation requires explicit opt-in consent and defaults to immediate source-photo deletion after avatar creation.
              </p>
            </div>
          )}

          {activeTab === 'terms' && (
            <div className="space-y-4">
              <p>
                By using MEFE, you retain intellectual property ownership of your uploaded garment photos and journal reflections.
              </p>
              <p>
                <strong>Non-Medical Wellness Disclaimer:</strong> MEFE provides personal style and mood reflection tools for lifestyle self-expression only—not medical or mental-health diagnosis or treatment.
              </p>
              <p>
                <strong>FTC Affiliate Disclosure:</strong> Shop Similar links may include affiliate tags where MEFE earns a modest referral fee at no additional cost to you.
              </p>
            </div>
          )}

          {activeTab === 'guidelines' && (
            <div className="space-y-4">
              <h4 className="font-bold text-[#3C2F2F]">Community Standards & EULA</h4>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>Be respectful and empowering—zero tolerance for harassment, hate speech, or abuse.</li>
                <li>No explicit NSFW, violent, or nonconsensual imagery.</li>
                <li>Members can report any post, comment, or AI output and immediately block users to filter them from the feed.</li>
              </ul>
            </div>
          )}

          {activeTab === 'security' && (
            <div className="space-y-4">
              <p>
                <strong>Zero Client-Side Secrets:</strong> All Gemini AI, visual search, and administrative operations run exclusively in authenticated Firebase Cloud Functions (Gen 2) protected by Firebase Auth ID tokens and App Check.
              </p>
              <p>
                <strong>Strict Firestore & Storage Rules:</strong> Every private collection (`closet_items`, `outfits`, `journal_entries`, `insights`) and Storage bucket path (`users/{'{uid}'}/**`) enforces owner-only access and forbids client-side escalation of `role`, `isPremium`, or `status`.
              </p>
            </div>
          )}

          {activeTab === 'cookies' && (
            <div className="space-y-4">
              <p>
                MEFE uses Firestore IndexedDB persistent multi-tab caching, `localStorage` for UI preferences, and `sessionStorage` for the once-per-session 3D Closet Doors animation. We do not use third-party advertising trackers.
              </p>
            </div>
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-[#E6DDD0] bg-[#FAF7F2] flex items-center justify-between shrink-0">
          <span className="text-[11px] text-[#7A6A6A]">Contact: legal@mefe.app</span>
          <button
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-[#3C2F2F] hover:bg-[#261E1D] text-white text-xs font-bold transition cursor-pointer min-h-[44px]"
          >
            Acknowledge & Close
          </button>
        </div>
      </div>
    </div>
  );
};
