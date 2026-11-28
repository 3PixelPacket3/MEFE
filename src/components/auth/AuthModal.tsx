import React, { useState } from 'react';
import {
  X,
  Mail,
  Lock,
  User as UserIcon,
  Shield,
  LogOut,
  Check,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import { User } from '../../types';
import { storage } from '../../services/storageService';
import { Language } from '../../i18n/translations';
import { LegalTab } from '../legal/LegalModal';
import { MefeSymbol } from '../MefeSymbol';
import {
  isFirebaseConfigured,
  signInWithGoogleFirebase,
  signInWithAppleFirebase,
  signInWithEmailFirebase,
  signUpWithEmailFirebase,
} from '../../lib/firebase';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User;
  onAuthSuccess: (user: User) => void;
  onLogout: () => void;
  lang: Language;
  onOpenLegal?: (tab: LegalTab) => void;
}

export const AuthModal: React.FC<Props> = ({
  isOpen,
  onClose,
  currentUser,
  onAuthSuccess,
  onLogout,
  onOpenLegal,
}) => {
  const [activeTab, setActiveTab] = useState<'social' | 'email' | 'signup'>('social');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const DEMO_ACCOUNTS = [
    {
      email: 'oharajoshua333@gmail.com',
      displayName: "Joshua O'Hara (Admin)",
      photoURL:
        'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
      isRootAdmin: true,
    },
    {
      email: 'camille@cosmostyle.com',
      displayName: 'Camille Laurent',
      photoURL:
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
      isRootAdmin: false,
    },
  ];

  const finishAuth = (user: User, msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => {
      onAuthSuccess(user);
      onClose();
    }, 350);
  };

  const handleGoogleSignIn = async () => {
    setIsSubmitting(true);
    setError(null);
    try {
      if (isFirebaseConfigured()) {
        const profile = await signInWithGoogleFirebase();
        if (profile) {
          const user = storage.signInWithGoogle(profile);
          finishAuth(user, `Signed in with Google as ${user.displayName}`);
          return;
        }
      }
      const user = storage.signInWithGoogle();
      finishAuth(user, `Signed in as ${user.displayName}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAppleSignIn = async () => {
    setIsSubmitting(true);
    setError(null);
    try {
      if (isFirebaseConfigured()) {
        const profile = await signInWithAppleFirebase();
        if (profile) {
          const user = storage.signInWithApple(profile);
          finishAuth(user, `Signed in with Apple as ${user.displayName}`);
          return;
        }
      }
      const user = storage.signInWithApple({
        email: 'apple.member@privaterelay.appleid.com',
        displayName: 'Apple Style Member',
      });
      finishAuth(user, `Signed in with Apple as ${user.displayName}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Sign in with Apple failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      if (isFirebaseConfigured() && password.length >= 6) {
        const profile =
          activeTab === 'signup'
            ? await signUpWithEmailFirebase(email, password, displayName)
            : await signInWithEmailFirebase(email, password);
        if (profile) {
          const user = storage.signInUserByEmail(
            profile.email,
            profile.displayName,
            profile.photoURL,
            profile.uid
          );
          finishAuth(user, `Signed in as ${user.displayName}`);
          return;
        }
      }
      const user = storage.signInUserByEmail(email, displayName || undefined);
      finishAuth(
        user,
        activeTab === 'signup' ? 'Account created and signed in!' : 'Signed in successfully!'
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Email authentication failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center safe-modal bg-black/65 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-md bg-white text-[#3C2F2F] rounded-3xl overflow-hidden shadow-2xl flex flex-col border border-[#E6DDD0] max-h-[92dvh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E6DDD0] bg-[#FAF7F2] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl overflow-hidden border border-[#C5A059] shadow-xs">
              <MefeSymbol className="w-full h-full" variant="logo" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-base text-[#3C2F2F] leading-tight">
                Sign In to MEFE
              </h3>
              <p className="text-[11px] text-[#7A6A6A]">
                {isFirebaseConfigured()
                  ? 'Firebase Cloud Sync & Multi-Device Auth'
                  : 'Apple, Google & Email Authentication'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center hover:bg-[#F3EDE3] text-[#7A6A6A] hover:text-[#3C2F2F] transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1">
          {/* Active Session Bar */}
          <div className="p-3.5 mx-6 mt-4 rounded-2xl bg-[#FAF7F2] border border-[#E6DDD0] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={currentUser.photoURL}
                alt={currentUser.displayName}
                className="w-9 h-9 rounded-full object-cover border border-[#C5A059] shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-[#3C2F2F] truncate">
                    {currentUser.displayName}
                  </span>
                  {currentUser.role === 'admin' && (
                    <span className="inline-flex items-center gap-0.5 text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-[#3C2F2F] text-[#F3DFB0]">
                      <Shield className="w-2.5 h-2.5" /> Admin
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-[#7A6A6A] truncate">{currentUser.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onLogout();
                setSuccessMsg('Signed out to Demo Profile.');
              }}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-[11px] font-bold transition cursor-pointer shrink-0"
            >
              <LogOut className="w-3 h-3" />
              <span>Sign Out</span>
            </button>
          </div>

          {/* Tabs */}
          <div className="px-6 pt-4">
            <div className="flex bg-[#F3EDE3] p-1 rounded-xl">
              {(
                [
                  { id: 'social', label: 'Apple & Google' },
                  { id: 'email', label: 'Email Sign In' },
                  { id: 'signup', label: 'Create Account' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setError(null);
                  }}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                    activeTab === tab.id
                      ? 'bg-white text-[#3C2F2F] shadow-2xs'
                      : 'text-[#7A6A6A] hover:text-[#3C2F2F]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Alerts */}
          <div className="px-6 pt-3">
            {error && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {error}
              </div>
            )}
            {successMsg && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-1.5">
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}
          </div>

          {activeTab === 'social' && (
            <div className="p-6 pt-4 space-y-3">
              {/* Sign in with Apple (Mandatory alongside Google for iOS App Store) */}
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleAppleSignIn}
                className="w-full py-3 px-4 rounded-2xl bg-black hover:bg-neutral-900 text-white text-sm font-bold flex items-center justify-center gap-2.5 transition shadow-md cursor-pointer min-h-[48px] disabled:opacity-60"
              >
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
                  </svg>
                )}
                <span>Continue with Apple</span>
              </button>

              {/* Sign in with Google */}
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleGoogleSignIn}
                className="w-full py-3 px-4 rounded-2xl bg-white hover:bg-[#FAF7F2] border border-[#D9CFC4] text-[#3C2F2F] text-sm font-bold flex items-center justify-center gap-2.5 transition shadow-xs cursor-pointer min-h-[48px] disabled:opacity-60"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
                <span>Continue with Google</span>
              </button>

              {/* Quick Demo Switchers when Firebase env keys aren't configured yet */}
              {!isFirebaseConfigured() && (
                <div className="pt-3 border-t border-[#E6DDD0] space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#7A6A6A]">
                    Quick Preview Profiles (Demo Environment)
                  </p>
                  {DEMO_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.email}
                      type="button"
                      onClick={() => {
                        const u = storage.signInWithGoogle(acc);
                        finishAuth(u, `Switched to ${u.displayName}`);
                      }}
                      className="w-full p-2.5 rounded-2xl border border-[#E6DDD0] hover:border-[#C5A059] bg-[#FAF7F2] flex items-center justify-between text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        <img src={acc.photoURL} alt="" className="w-8 h-8 rounded-full object-cover" />
                        <div>
                          <p className="text-xs font-bold text-[#3C2F2F]">{acc.displayName}</p>
                          <p className="text-[10px] text-[#7A6A6A]">{acc.email}</p>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[#8C7C7C]" />
                    </button>
                  ))}
                </div>
              )}

              <div className="pt-2 text-center text-[11px] text-[#7A6A6A] flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    if (onOpenLegal) onOpenLegal('privacy');
                  }}
                  className="hover:underline cursor-pointer"
                >
                  Privacy Policy
                </button>
                <span>•</span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    if (onOpenLegal) onOpenLegal('terms');
                  }}
                  className="hover:underline cursor-pointer"
                >
                  Terms
                </button>
                <span>•</span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    if (onOpenLegal) onOpenLegal('guidelines');
                  }}
                  className="hover:underline cursor-pointer"
                >
                  Guidelines
                </button>
              </div>
            </div>
          )}

          {(activeTab === 'email' || activeTab === 'signup') && (
            <form onSubmit={handleEmailSubmit} className="p-6 pt-4 space-y-3.5">
              {activeTab === 'signup' && (
                <div>
                  <label className="block text-[11px] font-bold text-[#5C4D4D] uppercase tracking-wider mb-1">
                    Full Name / Handle
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-[#8C7C7C] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="e.g., Camille Laurent"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#D9CFC4] bg-white text-[#3C2F2F] focus:outline-none focus:border-[#B84A34]"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-[#5C4D4D] uppercase tracking-wider mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#8C7C7C] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@domain.com"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#D9CFC4] bg-white text-[#3C2F2F] focus:outline-none focus:border-[#B84A34]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#5C4D4D] uppercase tracking-wider mb-1">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#8C7C7C] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#D9CFC4] bg-white text-[#3C2F2F] focus:outline-none focus:border-[#B84A34]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-sm font-bold transition shadow-md cursor-pointer min-h-[48px] disabled:opacity-50"
              >
                {activeTab === 'signup' ? 'Create MEFE Account' : 'Sign In with Email'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
