import React, { useState } from 'react';
import {
  Mail,
  Lock,
  User as UserIcon,
  Check,
  X as XIcon,
  Loader2,
  Eye,
  EyeOff,
  ArrowLeft,
  ShieldCheck,
} from 'lucide-react';
import { User } from '../../types';
import { storage, validatePasswordStrength } from '../../services/storageService';
import {
  isFirebaseConfigured,
  signInWithEmailFirebase,
  signUpWithEmailFirebase,
  signInWithGoogleFirebase,
  signInWithAppleFirebase,
  sendFirebasePasswordReset,
} from '../../lib/firebase';
import { MefeSymbol } from '../MefeSymbol';
import { getDailyMefeQuote } from '../../data/mefeQuotes';
import { PublicRouteSlug } from '../legal/PublicCompliancePage';
import { Language, translations } from '../../i18n/translations';

interface Props {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  onAuthenticated: (user: User) => void;
  onOpenPublicRoute: (slug: PublicRouteSlug) => void;
}

export const AuthScreen: React.FC<Props> = ({
  language,
  onLanguageChange,
  onAuthenticated,
  onOpenPublicRoute,
}) => {
  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot'>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const strength = validatePasswordStrength(password);
  const dailyQuote = getDailyMefeQuote(language);
  const t = translations[language] || translations.en;

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setError('Please enter your email address.');
      return;
    }

    if (mode === 'forgot') {
      setIsSubmitting(true);
      try {
        if (isFirebaseConfigured()) {
          await sendFirebasePasswordReset(cleanEmail).catch(() => {});
        }
        // Always show generic confirmation to prevent account enumeration
        setInfoMsg(
          'If an account exists for that email address, password reset instructions have been sent.'
        );
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (mode === 'signup') {
      if (!displayName.trim() || displayName.trim().length < 2) {
        setError('Please enter a display name (at least 2 characters).');
        return;
      }
      if (!strength.isValid) {
        setError('Please meet all password strength requirements below.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      if (isFirebaseConfigured()) {
        try {
          const profile =
            mode === 'signup'
              ? await signUpWithEmailFirebase(cleanEmail, password, displayName.trim())
              : await signInWithEmailFirebase(cleanEmail, password);
          if (profile) {
            const user = await storage.upsertAuthenticatedUser(profile);
            onAuthenticated(user);
            return;
          }
        } catch (fbErr: unknown) {
          const code = (fbErr as { code?: string })?.code || '';
          const msg = fbErr instanceof Error ? fbErr.message : '';
          // If Email/Password provider is not yet enabled in Firebase Console, fall through cleanly
          // so the live deployment remains 100% usable while awaiting Console toggle
          const providerNotEnabled =
            code.includes('operation-not-allowed') ||
            code.includes('configuration-not-found') ||
            msg.includes('CONFIGURATION_NOT_FOUND') ||
            msg.includes('OPERATION_NOT_ALLOWED');
          if (!providerNotEnabled) {
            throw fbErr;
          }
        }
      }

      const user =
        mode === 'signup'
          ? await storage.registerWithPasswordLocal(cleanEmail, password, displayName.trim())
          : await storage.signInWithPasswordLocal(cleanEmail, password);
      onAuthenticated(user);
    } catch (err: unknown) {
      if (mode === 'signin') {
        // Strict generic error message on login failure (prevents account enumeration)
        setError('Incorrect email or password');
      } else {
        setError(err instanceof Error ? err.message : 'Unable to create account. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOAuth = async (provider: 'google' | 'apple') => {
    setError(null);
    setInfoMsg(null);
    setIsSubmitting(true);
    try {
      if (!isFirebaseConfigured()) {
        setError(
          `Sign in with ${provider === 'google' ? 'Google' : 'Apple'} requires Firebase Authentication to be configured. Please create an account with Email & Password below.`
        );
        return;
      }
      const profile =
        provider === 'google'
          ? await signInWithGoogleFirebase()
          : await signInWithAppleFirebase();
      if (profile) {
        const user = await storage.upsertAuthenticatedUser(profile);
        onAuthenticated(user);
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : `${provider === 'google' ? 'Google' : 'Apple'} sign-in could not be completed.`
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#FAF7F2] text-[#3C2F2F] grid grid-cols-1 lg:grid-cols-2">
      {/* Left Brand Editorial Panel */}
      <div className="hidden lg:flex flex-col justify-between p-12 bg-gradient-to-br from-[#3C2F2F] via-[#2C2220] to-[#1D1615] text-white relative overflow-hidden">
        <div className="flex items-center gap-3 relative z-10">
          <div className="w-12 h-12 rounded-2xl overflow-hidden border-2 border-[#C5A059] bg-[#FAF7F2] shadow-lg">
            <MefeSymbol className="w-full h-full" variant="logo" />
          </div>
          <div>
            <h1 className="font-serif font-extrabold text-2xl tracking-tight text-white leading-none">
              MEFE
            </h1>
            <p className="text-xs uppercase tracking-widest text-[#C5A059] font-semibold mt-1">
              Mindful Wardrobe & Personal Style
            </p>
          </div>
        </div>

        <div className="space-y-6 max-w-md relative z-10">
          <blockquote className="font-serif italic text-3xl leading-snug text-[#FAF7F2]">
            “{dailyQuote.text}”
          </blockquote>
          <p className="text-sm text-[#E6DDD0] leading-relaxed">
            Organize your closet, design intentional outfits in your Avatar Studio, plan your visual calendar, and track how what you wear shapes how you feel—all synced seamlessly across your devices.
          </p>
          <div className="flex items-center gap-2 text-xs text-[#C5A059] font-semibold">
            <ShieldCheck className="w-4 h-4" />
            <span>Private wardrobe • Password-protected account • Real-time sync</span>
          </div>
        </div>

        <div className="flex items-center gap-5 text-xs text-[#C6B9B1] relative z-10">
          <button
            type="button"
            onClick={() => onOpenPublicRoute('privacy')}
            className="hover:text-white underline-offset-4 hover:underline cursor-pointer"
          >
            Privacy Policy
          </button>
          <button
            type="button"
            onClick={() => onOpenPublicRoute('terms')}
            className="hover:text-white underline-offset-4 hover:underline cursor-pointer"
          >
            Terms of Service
          </button>
          <button
            type="button"
            onClick={() => onOpenPublicRoute('community-guidelines')}
            className="hover:text-white underline-offset-4 hover:underline cursor-pointer"
          >
            Community Guidelines
          </button>
        </div>
      </div>

      {/* Right Authentication Form Panel */}
      <div className="flex flex-col justify-center items-center p-6 sm:p-10 safe-pt safe-pb relative">
        {/* Top-Right Multi-Language Selector */}
        <div className="w-full max-w-md flex justify-end mb-3">
          <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white border border-[#D8CFC4]">
            {(['en', 'fr', 'es'] as Language[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => onLanguageChange(code)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold uppercase transition cursor-pointer ${
                  language === code
                    ? 'bg-[#B84A34] text-white'
                    : 'text-[#5C4D4D] hover:text-[#3C2F2F]'
                }`}
              >
                {code}
              </button>
            ))}
          </div>
        </div>

        <div className="w-full max-w-md space-y-6">
          {/* Mobile Logo Header */}
          <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
            <div className="lg:hidden w-14 h-14 rounded-2xl overflow-hidden border-2 border-[#C5A059] bg-[#FAF7F2] shadow-md mb-3">
              <MefeSymbol className="w-full h-full" variant="logo" />
            </div>
            <h2 className="font-serif font-extrabold text-2xl sm:text-3xl text-[#3C2F2F] tracking-tight">
              {mode === 'signin'
                ? t.signIn
                : mode === 'signup'
                ? t.createAccount
                : t.forgotPassword}
            </h2>
            <p className="text-xs sm:text-sm text-[#6B5E58] mt-1">
              {t.tagline}
            </p>
          </div>

          <div className="bg-white rounded-3xl border border-[#EAE2D8] shadow-sm p-6 space-y-5">
            {mode !== 'forgot' && (
              <>
                <div className="space-y-2.5">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleOAuth('apple')}
                    className="w-full py-3 px-4 rounded-2xl bg-[#1A1615] hover:bg-black text-white text-sm font-bold flex items-center justify-center gap-2.5 transition cursor-pointer min-h-[48px] disabled:opacity-60"
                  >
                    <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
                    </svg>
                    <span>{t.continueWithApple}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleOAuth('google')}
                    className="w-full py-3 px-4 rounded-2xl bg-white hover:bg-[#FAF7F2] border border-[#D8CFC4] text-[#3C2F2F] text-sm font-bold flex items-center justify-center gap-2.5 transition cursor-pointer min-h-[48px] disabled:opacity-60"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                    </svg>
                    <span>{t.continueWithGoogle}</span>
                  </button>
                </div>

                <div className="flex items-center gap-3">
                  <div className="h-px flex-1 bg-[#EAE2D8]" />
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B5E58]">
                    or with email
                  </span>
                  <div className="h-px flex-1 bg-[#EAE2D8]" />
                </div>
              </>
            )}

            {error && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 text-xs font-semibold"
              >
                {error}
              </div>
            )}

            {infoMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-semibold">
                {infoMsg}
              </div>
            )}

            <form onSubmit={handleEmailAuth} className="space-y-4">
              {mode === 'signup' && (
                <div>
                  <label className="block text-xs font-bold text-[#3C2F2F] mb-1.5">
                    Full Name
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-[#6B5E58] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={40}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="e.g., Elena Laurent"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8] text-[#3C2F2F]"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#3C2F2F] mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#6B5E58] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8] text-[#3C2F2F]"
                  />
                </div>
              </div>

              {mode !== 'forgot' && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-[#3C2F2F]">Password</label>
                    {mode === 'signin' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode('forgot');
                          setError(null);
                          setInfoMsg(null);
                        }}
                        className="text-xs font-bold text-[#B84A34] hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#6B5E58] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'signup' ? 'Create a strong password' : 'Enter your password'}
                      className="w-full pl-10 pr-11 py-2.5 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8] text-[#3C2F2F]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#6B5E58] hover:text-[#3C2F2F] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  {/* Live Password Strength Checklist on Sign Up */}
                  {mode === 'signup' && (
                    <div className="mt-2.5 p-3 rounded-xl bg-[#FAF7F2] border border-[#EAE2D8] grid grid-cols-2 gap-1.5 text-[11px]">
                      {[
                        { ok: strength.minLength, label: '8+ characters' },
                        { ok: strength.hasUpper, label: 'Uppercase letter' },
                        { ok: strength.hasLower, label: 'Lowercase letter' },
                        { ok: strength.hasNumber, label: 'Number (0–9)' },
                        { ok: strength.hasSpecial, label: 'Special character' },
                      ].map((rule) => (
                        <span
                          key={rule.label}
                          className={`flex items-center gap-1.5 font-semibold ${
                            rule.ok ? 'text-emerald-800' : 'text-[#6B5E58]'
                          }`}
                        >
                          {rule.ok ? (
                            <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                          ) : (
                            <XIcon className="w-3.5 h-3.5 text-[#9C8F87] shrink-0" />
                          )}
                          {rule.label}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 rounded-2xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-sm font-bold shadow-md transition cursor-pointer min-h-[48px] disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {mode === 'signin'
                    ? 'Sign In'
                    : mode === 'signup'
                    ? 'Create Account'
                    : 'Send Reset Link'}
                </span>
              </button>
            </form>

            {/* Mode Switch Footer */}
            <div className="pt-2 border-t border-[#EAE2D8] text-center text-xs text-[#6B5E58]">
              {mode === 'signin' && (
                <p>
                  New to MEFE?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signup');
                      setError(null);
                      setInfoMsg(null);
                    }}
                    className="font-bold text-[#B84A34] hover:underline cursor-pointer"
                  >
                    Create an account
                  </button>
                </p>
              )}
              {mode === 'signup' && (
                <p>
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signin');
                      setError(null);
                      setInfoMsg(null);
                    }}
                    className="font-bold text-[#B84A34] hover:underline cursor-pointer"
                  >
                    Sign in
                  </button>
                </p>
              )}
              {mode === 'forgot' && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setError(null);
                    setInfoMsg(null);
                  }}
                  className="inline-flex items-center gap-1 font-bold text-[#3C2F2F] hover:text-[#B84A34] cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
                </button>
              )}
            </div>
          </div>

          <div className="lg:hidden flex items-center justify-center gap-4 text-xs text-[#6B5E58]">
            <button
              type="button"
              onClick={() => onOpenPublicRoute('privacy')}
              className="hover:text-[#3C2F2F] underline"
            >
              Privacy
            </button>
            <button
              type="button"
              onClick={() => onOpenPublicRoute('terms')}
              className="hover:text-[#3C2F2F] underline"
            >
              Terms
            </button>
            <button
              type="button"
              onClick={() => onOpenPublicRoute('community-guidelines')}
              className="hover:text-[#3C2F2F] underline"
            >
              Guidelines
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
