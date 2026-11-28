import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Lock,
  MailCheck,
  Loader2,
  ArrowRight,
  Check,
} from 'lucide-react';
import {
  isFirebaseConfigured,
  verifyResetCodeFirebase,
  confirmResetPasswordFirebase,
  applyEmailVerificationCodeFirebase,
} from '../../lib/firebase';
import { validatePasswordStrength } from '../../services/storageService';
import { MefeSymbol } from '../MefeSymbol';

export interface AuthActionParams {
  mode: 'resetPassword' | 'verifyEmail' | string;
  oobCode: string;
}

interface Props {
  params: AuthActionParams;
  onContinueToApp: () => void;
}

export const AuthActionScreen: React.FC<Props> = ({ params, onContinueToApp }) => {
  const { mode, oobCode } = params;

  const [status, setStatus] = useState<'loading' | 'ready' | 'completed' | 'error'>('loading');
  const [accountEmail, setAccountEmail] = useState<string>('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const strength = validatePasswordStrength(newPassword);

  useEffect(() => {
    let active = true;

    const runVerification = async () => {
      if (!oobCode) {
        setErrorMsg('This security link is missing its verification code or has already been used.');
        setStatus('error');
        return;
      }

      if (!isFirebaseConfigured()) {
        if (mode === 'verifyEmail') {
          setStatus('completed');
        } else {
          setAccountEmail('member@mefe.app');
          setStatus('ready');
        }
        return;
      }

      try {
        if (mode === 'verifyEmail') {
          await applyEmailVerificationCodeFirebase(oobCode);
          if (active) setStatus('completed');
        } else if (mode === 'resetPassword') {
          const email = await verifyResetCodeFirebase(oobCode);
          if (active) {
            setAccountEmail(email);
            setStatus('ready');
          }
        } else {
          if (active) {
            setErrorMsg('Unsupported account action mode.');
            setStatus('error');
          }
        }
      } catch (err: unknown) {
        if (active) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : 'This action link has expired or has already been used.'
          );
          setStatus('error');
        }
      }
    };

    runVerification();
    return () => {
      active = false;
    };
  }, [mode, oobCode]);

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!strength.isValid) {
      setErrorMsg('Please satisfy all 5 password security requirements.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (isFirebaseConfigured()) {
        await confirmResetPasswordFirebase(oobCode, newPassword);
      }
      setStatus('completed');
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not update password. Please request a new link.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#FAF7F2] text-[#3C2F2F] flex items-center justify-center p-6 safe-pt safe-pb">
      <div className="w-full max-w-md bg-white rounded-3xl border border-[#C5A059]/50 shadow-xl overflow-hidden">
        <div className="p-6 bg-[#3C2F2F] text-white flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl overflow-hidden border border-[#C5A059] bg-[#FAF7F2] shrink-0">
            <MefeSymbol className="w-full h-full" variant="logo" />
          </div>
          <div>
            <h1 className="font-serif font-extrabold text-xl text-white leading-tight">MEFE</h1>
            <p className="text-[11px] uppercase tracking-widest text-[#F3DFB0] font-semibold">
              {mode === 'verifyEmail' ? 'Email Verification' : 'Account Password Reset'}
            </p>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {status === 'loading' && (
            <div className="py-10 text-center space-y-3">
              <Loader2 className="w-8 h-8 animate-spin text-[#B84A34] mx-auto" />
              <p className="text-xs font-bold text-[#6B5E58]">
                Verifying your secure MEFE link…
              </p>
            </div>
          )}

          {status === 'error' && (
            <div className="space-y-4 text-center">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center justify-center mx-auto">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h2 className="font-serif font-bold text-lg text-[#3C2F2F]">
                Security Link Expired or Invalid
              </h2>
              <p className="text-xs text-[#6B5E58] leading-relaxed">{errorMsg}</p>
              <button
                type="button"
                onClick={onContinueToApp}
                className="w-full py-3 rounded-2xl bg-[#3C2F2F] text-white text-xs font-bold cursor-pointer min-h-[44px]"
              >
                Return to MEFE Sign In
              </button>
            </div>
          )}

          {status === 'completed' && (
            <div className="space-y-4 text-center">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto">
                {mode === 'verifyEmail' ? (
                  <MailCheck className="w-6 h-6" />
                ) : (
                  <CheckCircle2 className="w-6 h-6" />
                )}
              </div>
              <h2 className="font-serif font-bold text-xl text-[#3C2F2F]">
                {mode === 'verifyEmail' ? 'Email Verified' : 'Password Updated'}
              </h2>
              <p className="text-xs text-[#6B5E58] leading-relaxed">
                {mode === 'verifyEmail'
                  ? 'Your email address is now verified on MEFE. You can continue straight into your wardrobe.'
                  : 'Your new password has been saved securely. Sign in with your updated credentials.'}
              </p>
              <button
                type="button"
                onClick={onContinueToApp}
                className="w-full py-3 rounded-2xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer min-h-[44px]"
              >
                <span>Continue to MEFE</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {status === 'ready' && mode === 'resetPassword' && (
            <form onSubmit={handleResetSubmit} className="space-y-4">
              <div>
                <h2 className="font-serif font-bold text-lg text-[#3C2F2F]">
                  Choose a New Password
                </h2>
                {accountEmail && (
                  <p className="text-xs text-[#6B5E58] mt-0.5">
                    Resetting password for <strong>{accountEmail}</strong>
                  </p>
                )}
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
                  {errorMsg}
                </div>
              )}

              <div>
                <label className="text-xs font-bold text-[#3C2F2F] block mb-1">
                  New Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#6B5E58] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Create a strong password"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8]"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-[#3C2F2F] block mb-1">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your new password"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8]"
                />
              </div>

              <div className="p-3 rounded-2xl bg-[#FAF7F2] border border-[#EAE2D8] grid grid-cols-2 gap-1.5 text-[11px]">
                {[
                  { ok: strength.minLength, label: '8+ characters' },
                  { ok: strength.hasUpper, label: 'Uppercase letter' },
                  { ok: strength.hasLower, label: 'Lowercase letter' },
                  { ok: strength.hasNumber, label: 'Number (0-9)' },
                  { ok: strength.hasSymbol, label: 'Symbol (!@#$)' },
                ].map((r) => (
                  <span
                    key={r.label}
                    className={`flex items-center gap-1 font-semibold ${
                      r.ok ? 'text-emerald-700' : 'text-[#6B5E58]'
                    }`}
                  >
                    <Check className="w-3 h-3 shrink-0" />
                    <span>{r.label}</span>
                  </span>
                ))}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 rounded-2xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer min-h-[46px] disabled:opacity-50"
              >
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Save New Password</span>
              </button>

              <button
                type="button"
                onClick={onContinueToApp}
                className="w-full py-2 text-center text-xs font-bold text-[#6B5E58] hover:text-[#3C2F2F] cursor-pointer"
              >
                ← Return to MEFE Sign In
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
