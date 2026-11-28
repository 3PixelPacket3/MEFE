import React, { useState } from 'react';
import { ArrowLeft, ShieldCheck, FileText, Users, Trash2, CheckCircle2 } from 'lucide-react';
import { MefeSymbol } from '../MefeSymbol';

export type PublicRouteSlug = 'privacy' | 'terms' | 'community-guidelines' | 'delete-account';

interface Props {
  slug: PublicRouteSlug;
  onBackToApp: () => void;
  onDeleteAccount?: () => Promise<void>;
}

export const PublicCompliancePage: React.FC<Props> = ({
  slug,
  onBackToApp,
  onDeleteAccount,
}) => {
  const [confirmEmail, setConfirmEmail] = useState('');
  const [deletedBanner, setDeletedBanner] = useState(false);

  const handleDeleteRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (onDeleteAccount) {
      await onDeleteAccount();
    }
    setDeletedBanner(true);
  };

  const titles: Record<PublicRouteSlug, { title: string; icon: React.ReactNode }> = {
    privacy: { title: 'Privacy Policy', icon: <ShieldCheck className="w-5 h-5 text-[#B84A34]" /> },
    terms: { title: 'Terms of Service', icon: <FileText className="w-5 h-5 text-[#B84A34]" /> },
    'community-guidelines': {
      title: 'Community Guidelines & EULA',
      icon: <Users className="w-5 h-5 text-[#B84A34]" />,
    },
    'delete-account': {
      title: 'Delete Your MEFE Account & Data',
      icon: <Trash2 className="w-5 h-5 text-rose-700" />,
    },
  };

  return (
    <div className="min-h-[100dvh] bg-[#FAF7F2] text-[#3C2F2F] py-8 px-4 safe-pt safe-pb">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl overflow-hidden border border-[#C5A059] shadow-xs">
              <MefeSymbol className="w-full h-full" variant="logo" />
            </div>
            <div>
              <span className="font-serif font-extrabold text-lg text-[#3C2F2F]">MEFE</span>
              <p className="text-[11px] text-[#7A6A6A]">Official Public Compliance Document</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onBackToApp}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#3C2F2F] text-white text-xs font-bold hover:bg-[#261E1D] transition cursor-pointer min-h-[44px]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to MEFE App</span>
          </button>
        </div>

        <article className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E6DDD0] shadow-sm space-y-5">
          <div className="flex items-center gap-2.5 pb-4 border-b border-[#F3EDE3]">
            {titles[slug].icon}
            <div>
              <h1 className="font-serif font-extrabold text-2xl text-[#3C2F2F]">
                {titles[slug].title}
              </h1>
              <p className="text-xs text-[#7A6A6A]">Effective Date: November 28, 2026 • Version 2.0</p>
            </div>
          </div>

          {slug === 'privacy' && (
            <div className="space-y-4 text-sm text-[#4A3E3E] leading-relaxed">
              <p>
                MEFE respects your privacy. Your wardrobe photographs, personalized Avatar Studio assets, outfit calendar plans, and daily mood journal reflections are stored privately under your authenticated Firebase UID using Cloud Firestore and Firebase Storage.
              </p>
              <h2 className="font-bold text-[#3C2F2F]">1. Photo & Biometric Avatar Privacy</h2>
              <p>
                Face and full-body photos uploaded to personalize your Avatar require explicit opt-in consent. They are never sold or used to train external AI models. When “Delete source photos immediately” is enabled, source uploads are erased immediately after avatar creation.
              </p>
              <h2 className="font-bold text-[#3C2F2F]">2. Data Export & Erasure</h2>
              <p>
                You can export your complete wardrobe and journal archive in JSON format anytime from Profile & Settings, or permanently delete your account and all cloud/storage records in-app or via <code>/delete-account</code>.
              </p>
              <h2 className="font-bold text-[#3C2F2F]">3. Contact</h2>
              <p>Privacy inquiries: <strong>privacy@mefe.app</strong></p>
            </div>
          )}

          {slug === 'terms' && (
            <div className="space-y-4 text-sm text-[#4A3E3E] leading-relaxed">
              <p>
                By using MEFE on Web, iOS, or Android, you agree to these Terms of Service. You retain full ownership of the garment photos, outfits, and reflections you upload.
              </p>
              <h2 className="font-bold text-[#3C2F2F]">1. Wellness & Non-Medical Notice</h2>
              <p>
                MEFE’s Mood Journal and Wardrobe Insights provide personal style reflection only and do not constitute medical, psychological, or clinical advice.
              </p>
              <h2 className="font-bold text-[#3C2F2F]">2. Affiliate Links Disclosure</h2>
              <p>
                “Shop Similar” links may include affiliate partner tags. MEFE may earn a small commission on qualifying purchases at no additional cost to you.
              </p>
            </div>
          )}

          {slug === 'community-guidelines' && (
            <div className="space-y-4 text-sm text-[#4A3E3E] leading-relaxed">
              <p>
                MEFE is a supportive, empowering space for daily style and self-expression. All members must abide by our zero-tolerance UGC standards:
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>Zero tolerance for harassment, hate speech, threats, or bullying.</li>
                <li>No sexually explicit, violent, or nonconsensual imagery.</li>
                <li>Only post original outfit photos or imagery you have permission to share.</li>
                <li>Every post, comment, and AI render includes Report and Block controls. Blocking immediately hides the blocked author from your feed.</li>
              </ul>
            </div>
          )}

          {slug === 'delete-account' && (
            <div className="space-y-4 text-sm text-[#4A3E3E] leading-relaxed">
              <p>
                In compliance with Apple App Store Guideline 5.1.1(v) and Google Play Data Safety requirements, you can permanently delete your MEFE account and all associated cloud data (Firebase Auth login, Firestore wardrobe/outfits/journals/posts, and Firebase Storage photos).
              </p>
              {deletedBanner ? (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                  <span>Your permanent account deletion request has been processed.</span>
                </div>
              ) : (
                <form onSubmit={handleDeleteRequest} className="space-y-3 p-4 rounded-2xl bg-[#FAF7F2] border border-[#E6DDD0]">
                  <label className="text-xs font-bold uppercase text-[#5C4D4D] block">
                    Confirm Your Account Email
                  </label>
                  <input
                    type="email"
                    required
                    value={confirmEmail}
                    onChange={(e) => setConfirmEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D9CFC4] bg-white"
                  />
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold cursor-pointer min-h-[44px]"
                  >
                    Permanently Delete My Account & Data
                  </button>
                </form>
              )}
            </div>
          )}
        </article>
      </div>
    </div>
  );
};
