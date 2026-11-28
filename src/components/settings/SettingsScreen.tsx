import React, { useState } from 'react';
import {
  Shield,
  Palette,
  Lock,
  Bell,
  FileText,
  LogOut,
  Trash2,
  Download,
  Check,
  AlertTriangle,
  Bug,
  History,
  User as UserIcon,
  Mail,
  KeyRound,
  ArrowLeft,
  Crown,
  RotateCcw,
} from 'lucide-react';
import {
  User,
  CurrencyCode,
  ThemePreference,
  PostVisibility,
  CommentPermission,
  canManageExecutiveTeam,
} from '../../types';
import { Language } from '../../i18n/translations';
import { storage, validatePasswordStrength } from '../../services/storageService';
import {
  isFirebaseConfigured,
  reauthenticateAndChangeEmail,
  reauthenticateAndChangePassword,
  reauthenticatePasswordForDeletion,
  resendVerificationEmailFirebase,
} from '../../lib/firebase';
import { subscriptionService } from '../../services/subscriptionService';
import { isNativePlatform } from '../../utils/platform';
import { LegalTab } from '../legal/LegalModal';
import { RoleManagementSection } from './RoleManagementSection';
import { FeedbackModal } from './FeedbackModal';

interface Props {
  user: User;
  onUpdateUser: (user: User) => void;
  onOpenProfile: () => void;
  onSignOut: () => void;
  onDeleteAccount: () => Promise<void>;
  onOpenLegal: (tab: LegalTab) => void;
  onOpenPatchNotes: () => void;
  onBack?: () => void;
}

type SettingsSection = 'account' | 'team' | 'appearance' | 'privacy' | 'notifications' | 'data';

export const SettingsScreen: React.FC<Props> = ({
  user,
  onUpdateUser,
  onOpenProfile,
  onSignOut,
  onDeleteAccount,
  onOpenLegal,
  onOpenPatchNotes,
  onBack,
}) => {
  const [section, setSection] = useState<SettingsSection>('account');
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Account & Security states
  const [newEmail, setNewEmail] = useState('');
  const [emailCurrPassword, setEmailCurrPassword] = useState('');
  const [currPassword, setCurrPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deletePhrase, setDeletePhrase] = useState('');
  const [showDeleteBox, setShowDeleteBox] = useState(false);

  // Bug & feedback modal
  const [showBugModal, setShowBugModal] = useState(false);

  const [safetyTick, setSafetyTick] = useState(0);
  void safetyTick;
  const blockedUsers = storage.getBlockedUsers(user.uid);
  const mutedUsers = storage.getMutedUsers(user.uid);
  const entitlement = subscriptionService.getEntitlement(user);
  const canManageTeam = canManageExecutiveTeam(user);

  const notify = (msg: string) => {
    setErrorMsg(null);
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const updateSettings = (patch: Partial<User['settings']>) => {
    const next = storage.updateUserProfile({
      ...user,
      settings: {
        appearance: { ...user.settings.appearance, ...(patch.appearance || {}) },
        privacy: { ...user.settings.privacy, ...(patch.privacy || {}) },
        notifications: { ...user.settings.notifications, ...(patch.notifications || {}) },
      },
    });
    onUpdateUser(next);
  };

  const handleChangeEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!newEmail.trim()) return;
    try {
      if (isFirebaseConfigured()) {
        await reauthenticateAndChangeEmail(emailCurrPassword, newEmail.trim());
        notify('Verification link sent to your new email address.');
      } else {
        const ok = await storage.verifyPasswordLocal(user.email, emailCurrPassword);
        if (!ok) {
          setErrorMsg('Current password is incorrect.');
          return;
        }
        const updated = storage.updateUserProfile({ ...user, email: newEmail.trim().toLowerCase() });
        onUpdateUser(updated);
        notify('Email address updated.');
      }
      setNewEmail('');
      setEmailCurrPassword('');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update email.');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const strength = validatePasswordStrength(newPassword);
    if (!strength.isValid) {
      setErrorMsg('New password must be 8+ chars with uppercase, lowercase, number, and symbol.');
      return;
    }
    try {
      if (isFirebaseConfigured()) {
        await reauthenticateAndChangePassword(currPassword, newPassword);
      } else {
        await storage.updatePasswordLocal(user.email, currPassword, newPassword);
      }
      setCurrPassword('');
      setNewPassword('');
      notify('Password updated successfully.');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update password.');
    }
  };

  const handleConfirmDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (deletePhrase.trim().toUpperCase() !== 'DELETE') {
      setErrorMsg('Please type DELETE to confirm.');
      return;
    }
    try {
      if (isFirebaseConfigured() && deletePassword) {
        await reauthenticatePasswordForDeletion(deletePassword);
      } else if (deletePassword) {
        const ok = await storage.verifyPasswordLocal(user.email, deletePassword);
        if (!ok) {
          setErrorMsg('Incorrect password.');
          return;
        }
      }
      await onDeleteAccount();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete account.');
    }
  };

  const handleExportJson = () => {
    const json = storage.exportUserDataJson(user.uid);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mefe-export-${user.username || user.uid}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Your MEFE data archive (JSON) has downloaded.');
  };

  const navSections: Array<{ id: SettingsSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'account', label: 'Account & Security', icon: Shield },
    ...(canManageTeam
      ? [{ id: 'team' as SettingsSection, label: 'Team Roles & Owner Tags', icon: Crown }]
      : []),
    { id: 'appearance', label: 'Profile & Appearance', icon: Palette },
    { id: 'privacy', label: 'Privacy & Safety', icon: Lock },
    { id: 'notifications', label: 'Notifications & Reminders', icon: Bell },
    { id: 'data', label: 'Data, Membership & Legal', icon: FileText },
  ];

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-serif font-extrabold text-2xl sm:text-3xl text-[#3C2F2F] tracking-tight">
            Settings
          </h2>
          <p className="text-xs sm:text-sm text-[#6B5E58]">
            Manage your account security, appearance, privacy controls, and reminders.
          </p>
        </div>
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-[#D8CFC4] text-xs font-bold text-[#3C2F2F] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
        )}
      </div>

      {toast && (
        <div className="p-3 rounded-2xl bg-[#3C2F2F] text-white text-xs font-semibold flex items-center gap-2">
          <Check className="w-4 h-4 text-[#C5A059]" /> {toast}
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded-2xl bg-rose-50 border border-rose-300 text-rose-800 text-xs font-semibold">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-[230px_minmax(0,1fr)] gap-5 items-start">
        {/* Sub-navigation */}
        <nav className="flex md:flex-col gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {navSections.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSection(item.id);
                  setErrorMsg(null);
                }}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition shrink-0 cursor-pointer min-h-[44px] text-left ${
                  active
                    ? 'bg-[#B84A34] text-white shadow-xs'
                    : 'bg-white border border-[#EAE2D8] text-[#3C2F2F] hover:bg-[#FAF7F2]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Active Section Panel */}
        <div className="min-w-0 space-y-5">
          {/* 1. ACCOUNT & SECURITY */}
          {section === 'account' && (
            <div className="space-y-4">
              {/* Verification & Linked Providers */}
              <div className="p-5 rounded-3xl bg-white border border-[#EAE2D8] space-y-3">
                <h3 className="font-serif font-bold text-base text-[#3C2F2F]">
                  Account Verification & Sign-In Methods
                </h3>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs p-3 rounded-2xl bg-[#FAF7F2] border border-[#EAE2D8]">
                  <div>
                    <p className="font-bold text-[#3C2F2F]">{user.email}</p>
                    <p className="text-[#6B5E58]">
                      Status:{' '}
                      <strong className={user.emailVerified ? 'text-emerald-700' : 'text-amber-700'}>
                        {user.emailVerified ? 'Verified' : 'Pending verification'}
                      </strong>
                    </p>
                  </div>
                  {!user.emailVerified && (
                    <button
                      type="button"
                      onClick={async () => {
                        await resendVerificationEmailFirebase().catch(() => {});
                        notify('Verification email sent. Check your inbox.');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#3C2F2F] text-white text-xs font-bold cursor-pointer"
                    >
                      Resend Verification
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  {(user.authProviders || ['password']).map((prov) => (
                    <span
                      key={prov}
                      className="px-3 py-1 rounded-full bg-[#FAF7F2] border border-[#D8CFC4] font-bold text-[#3C2F2F]"
                    >
                      {prov === 'google.com'
                        ? 'Google Connected'
                        : prov === 'apple.com'
                        ? 'Apple Connected'
                        : 'Email & Password'}
                    </span>
                  ))}
                </div>
              </div>

              {/* Change Email */}
              <form
                onSubmit={handleChangeEmail}
                className="p-5 rounded-3xl bg-white border border-[#EAE2D8] space-y-3"
              >
                <h3 className="font-serif font-bold text-base text-[#3C2F2F] flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#B84A34]" /> Change Email
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="New email address"
                    className="px-3.5 py-2.5 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8]"
                  />
                  <input
                    type="password"
                    required
                    value={emailCurrPassword}
                    onChange={(e) => setEmailCurrPassword(e.target.value)}
                    placeholder="Confirm current password"
                    className="px-3.5 py-2.5 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8]"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-[#3C2F2F] hover:bg-[#261E1D] text-white text-xs font-bold cursor-pointer min-h-[42px]"
                >
                  Update Email
                </button>
              </form>

              {/* Change Password */}
              <form
                onSubmit={handleChangePassword}
                className="p-5 rounded-3xl bg-white border border-[#EAE2D8] space-y-3"
              >
                <h3 className="font-serif font-bold text-base text-[#3C2F2F] flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#B84A34]" /> Change Password
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="password"
                    required
                    value={currPassword}
                    onChange={(e) => setCurrPassword(e.target.value)}
                    placeholder="Current password"
                    className="px-3.5 py-2.5 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8]"
                  />
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New strong password (8+ chars)"
                    className="px-3.5 py-2.5 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8]"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-[#3C2F2F] hover:bg-[#261E1D] text-white text-xs font-bold cursor-pointer min-h-[42px]"
                >
                  Update Password
                </button>
              </form>

              {/* Sign Out & Delete Account */}
              <div className="p-5 rounded-3xl bg-white border border-[#EAE2D8] space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-sm text-[#3C2F2F]">Sign Out</h4>
                    <p className="text-xs text-[#6B5E58]">Log out on this device safely.</p>
                  </div>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#D8CFC4] bg-[#FAF7F2] hover:bg-[#EAE2D8] text-xs font-bold text-[#3C2F2F] cursor-pointer min-h-[42px]"
                  >
                    <LogOut className="w-4 h-4" /> Sign Out
                  </button>
                </div>

                <div className="pt-4 border-t border-[#EAE2D8] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h4 className="font-bold text-sm text-rose-800 flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4" /> Delete Account
                      </h4>
                      <p className="text-xs text-rose-700">
                        Permanently removes your account, closet, outfits, posts, and journal.
                      </p>
                    </div>
                    {!showDeleteBox && (
                      <button
                        type="button"
                        onClick={() => setShowDeleteBox(true)}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold cursor-pointer min-h-[42px]"
                      >
                        <Trash2 className="w-4 h-4" /> Delete
                      </button>
                    )}
                  </div>

                  {showDeleteBox && (
                    <form
                      onSubmit={handleConfirmDeleteAccount}
                      className="p-4 rounded-2xl bg-rose-50 border border-rose-200 space-y-3"
                    >
                      <input
                        type="password"
                        value={deletePassword}
                        onChange={(e) => setDeletePassword(e.target.value)}
                        placeholder="Confirm password (if email account)"
                        className="w-full px-3 py-2 rounded-xl border border-rose-300 bg-white"
                      />
                      <input
                        type="text"
                        required
                        value={deletePhrase}
                        onChange={(e) => setDeletePhrase(e.target.value)}
                        placeholder='Type "DELETE" to permanently erase account'
                        className="w-full px-3 py-2 rounded-xl border border-rose-300 bg-white"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowDeleteBox(false)}
                          className="px-3 py-2 rounded-xl bg-white border border-[#D8CFC4] text-xs font-bold"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="px-4 py-2 rounded-xl bg-rose-700 text-white text-xs font-bold cursor-pointer"
                        >
                          Permanently Delete Account
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* EXECUTIVE TEAM ROLES & OWNER TAGS (Strictly visible to Head Admin / Co-Owner / Founder) */}
          {section === 'team' && canManageTeam && (
            <RoleManagementSection currentUser={user} onUserUpdated={onUpdateUser} />
          )}

          {/* 2. PROFILE & APPEARANCE */}
          {section === 'appearance' && (
            <div className="p-5 rounded-3xl bg-white border border-[#EAE2D8] space-y-5">
              <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#EAE2D8]">
                <div>
                  <h3 className="font-serif font-bold text-base text-[#3C2F2F]">Public Profile</h3>
                  <p className="text-xs text-[#6B5E58]">Edit @username, cover photo, bio, and style vibes.</p>
                </div>
                <button
                  type="button"
                  onClick={onOpenProfile}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#3C2F2F] text-white text-xs font-bold cursor-pointer"
                >
                  <UserIcon className="w-3.5 h-3.5" /> Open Profile
                </button>
              </div>

              {/* Theme */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-[#3C2F2F] block">Theme</label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'light', label: 'Warm Cream' },
                      { id: 'dark', label: 'Espresso Dark' },
                      { id: 'system', label: 'System' },
                    ] as Array<{ id: ThemePreference; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        updateSettings({
                          appearance: { ...user.settings.appearance, theme: opt.id },
                        });
                        notify(`Theme set to ${opt.label}.`);
                      }}
                      className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition cursor-pointer min-h-[44px] ${
                        user.settings.appearance.theme === opt.id
                          ? 'bg-[#B84A34] text-white border-[#B84A34]'
                          : 'bg-[#FAF7F2] text-[#3C2F2F] border-[#D8CFC4]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Language & Currency */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-[#3C2F2F] block mb-1.5">Language</label>
                  <select
                    value={user.settings.appearance.language}
                    onChange={(e) =>
                      updateSettings({
                        appearance: {
                          ...user.settings.appearance,
                          language: e.target.value as Language,
                        },
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8]"
                  >
                    <option value="en">English (EN)</option>
                    <option value="fr">Français (FR)</option>
                    <option value="es">Español (ES)</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-[#3C2F2F] block mb-1.5">
                    Default Currency
                  </label>
                  <select
                    value={user.settings.appearance.currency}
                    onChange={(e) =>
                      updateSettings({
                        appearance: {
                          ...user.settings.appearance,
                          currency: e.target.value as CurrencyCode,
                        },
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8]"
                  >
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                    <option value="CAD">CAD (CA$)</option>
                  </select>
                </div>
              </div>

              {/* Reduced Motion */}
              <label className="flex items-center justify-between gap-3 pt-3 border-t border-[#EAE2D8] cursor-pointer">
                <div>
                  <p className="text-xs font-bold text-[#3C2F2F]">Reduced Motion</p>
                  <p className="text-[11px] text-[#6B5E58]">
                    Skip Closet Doors opening animation and studio transitions.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={user.settings.appearance.reducedMotion}
                  onChange={(e) =>
                    updateSettings({
                      appearance: {
                        ...user.settings.appearance,
                        reducedMotion: e.target.checked,
                      },
                    })
                  }
                  className="w-5 h-5 accent-[#B84A34]"
                />
              </label>
            </div>
          )}

          {/* 3. PRIVACY & SAFETY */}
          {section === 'privacy' && (
            <div className="space-y-4">
              <div className="p-5 rounded-3xl bg-white border border-[#EAE2D8] space-y-4">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <p className="text-xs font-bold text-[#3C2F2F]">Private Account</p>
                    <p className="text-[11px] text-[#6B5E58]">
                      Require Follow Request approval before people can see your posts.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={user.settings.privacy.isPrivateAccount}
                    onChange={(e) =>
                      updateSettings({
                        privacy: { ...user.settings.privacy, isPrivateAccount: e.target.checked },
                      })
                    }
                    className="w-5 h-5 accent-[#B84A34]"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#EAE2D8]">
                  <div>
                    <label className="text-xs font-bold text-[#3C2F2F] block mb-1">
                      Default Post Visibility
                    </label>
                    <select
                      value={user.settings.privacy.defaultPostVisibility}
                      onChange={(e) =>
                        updateSettings({
                          privacy: {
                            ...user.settings.privacy,
                            defaultPostVisibility: e.target.value as PostVisibility,
                          },
                        })
                      }
                      className="w-full px-3 py-2.5 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8]"
                    >
                      <option value="everyone">Everyone</option>
                      <option value="followers">Followers Only</option>
                      <option value="only_me">Only Me</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-[#3C2F2F] block mb-1">
                      Who Can Comment
                    </label>
                    <select
                      value={user.settings.privacy.commentPermissions}
                      onChange={(e) =>
                        updateSettings({
                          privacy: {
                            ...user.settings.privacy,
                            commentPermissions: e.target.value as CommentPermission,
                          },
                        })
                      }
                      className="w-full px-3 py-2.5 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8]"
                    >
                      <option value="everyone">Everyone</option>
                      <option value="following">People I Follow</option>
                      <option value="off">Off</option>
                    </select>
                  </div>
                </div>

                <label className="flex items-center justify-between gap-3 pt-2 border-t border-[#EAE2D8] cursor-pointer">
                  <div>
                    <p className="text-xs font-bold text-[#3C2F2F]">Discoverable by @username</p>
                    <p className="text-[11px] text-[#6B5E58]">Allow others to find you in People search.</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={user.settings.privacy.discoverableByUsername}
                    onChange={(e) =>
                      updateSettings({
                        privacy: {
                          ...user.settings.privacy,
                          discoverableByUsername: e.target.checked,
                        },
                      })
                    }
                    className="w-5 h-5 accent-[#B84A34]"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 pt-2 border-t border-[#EAE2D8] cursor-pointer">
                  <div>
                    <p className="text-xs font-bold text-[#3C2F2F]">Show Daily Streak</p>
                    <p className="text-[11px] text-[#6B5E58]">Display your check-in streak on Profile & Calendar.</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={user.settings.privacy.showDailyStreak}
                    onChange={(e) =>
                      updateSettings({
                        privacy: { ...user.settings.privacy, showDailyStreak: e.target.checked },
                      })
                    }
                    className="w-5 h-5 accent-[#B84A34]"
                  />
                </label>
              </div>

              {/* Blocked & Muted Accounts */}
              <div className="p-5 rounded-3xl bg-white border border-[#EAE2D8] space-y-4">
                <div>
                  <h4 className="font-bold text-xs uppercase tracking-wider text-[#3C2F2F] mb-2">
                    Blocked Accounts ({blockedUsers.length})
                  </h4>
                  {blockedUsers.length === 0 ? (
                    <p className="text-xs text-[#6B5E58]">No blocked accounts.</p>
                  ) : (
                    <div className="space-y-2">
                      {blockedUsers.map((b) => (
                        <div
                          key={b.targetUid}
                          className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAF7F2] border border-[#EAE2D8]"
                        >
                          <span className="text-xs font-bold text-[#3C2F2F]">
                            {b.targetDisplayName} (@{b.targetUsername})
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              storage.unblockUser(user.uid, b.targetUid);
                              setSafetyTick((n) => n + 1);
                              notify(`Unblocked @${b.targetUsername}.`);
                            }}
                            className="px-3 py-1 rounded-lg bg-white border border-[#D8CFC4] text-xs font-bold cursor-pointer"
                          >
                            Unblock
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-[#EAE2D8]">
                  <h4 className="font-bold text-xs uppercase tracking-wider text-[#3C2F2F] mb-2">
                    Muted Accounts ({mutedUsers.length})
                  </h4>
                  {mutedUsers.length === 0 ? (
                    <p className="text-xs text-[#6B5E58]">No muted accounts.</p>
                  ) : (
                    <div className="space-y-2">
                      {mutedUsers.map((m) => (
                        <div
                          key={m.targetUid}
                          className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAF7F2] border border-[#EAE2D8]"
                        >
                          <span className="text-xs font-bold text-[#3C2F2F]">
                            {m.targetDisplayName} (@{m.targetUsername})
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              storage.unmuteUser(user.uid, m.targetUid);
                              setSafetyTick((n) => n + 1);
                              notify(`Unmuted @${m.targetUsername}.`);
                            }}
                            className="px-3 py-1 rounded-lg bg-white border border-[#D8CFC4] text-xs font-bold cursor-pointer"
                          >
                            Unmute
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 4. NOTIFICATIONS & REMINDERS */}
          {section === 'notifications' && (
            <div className="p-5 rounded-3xl bg-white border border-[#EAE2D8] space-y-4">
              <div className="space-y-3 pb-4 border-b border-[#EAE2D8]">
                <h3 className="font-serif font-bold text-base text-[#3C2F2F]">Daily Ritual Reminders</h3>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2.5 text-xs font-bold text-[#3C2F2F] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={user.settings.notifications.dailyMoodReminderEnabled}
                      onChange={(e) =>
                        updateSettings({
                          notifications: {
                            ...user.settings.notifications,
                            dailyMoodReminderEnabled: e.target.checked,
                          },
                        })
                      }
                      className="w-5 h-5 accent-[#B84A34]"
                    />
                    Daily Mood Check-In Reminder
                  </label>
                  <input
                    type="time"
                    value={user.settings.notifications.dailyMoodReminderTime}
                    onChange={(e) =>
                      updateSettings({
                        notifications: {
                          ...user.settings.notifications,
                          dailyMoodReminderTime: e.target.value,
                        },
                      })
                    }
                    className="px-3 py-1.5 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8] text-xs font-bold"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2.5 text-xs font-bold text-[#3C2F2F] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={user.settings.notifications.outfitPlanReminderEnabled}
                      onChange={(e) =>
                        updateSettings({
                          notifications: {
                            ...user.settings.notifications,
                            outfitPlanReminderEnabled: e.target.checked,
                          },
                        })
                      }
                      className="w-5 h-5 accent-[#B84A34]"
                    />
                    Night-Before Outfit Plan Reminder
                  </label>
                  <input
                    type="time"
                    value={user.settings.notifications.outfitPlanReminderTime}
                    onChange={(e) =>
                      updateSettings({
                        notifications: {
                          ...user.settings.notifications,
                          outfitPlanReminderTime: e.target.value,
                        },
                      })
                    }
                    className="px-3 py-1.5 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8] text-xs font-bold"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="font-serif font-bold text-base text-[#3C2F2F]">Social Activity</h3>
                {(
                  [
                    { key: 'likes', label: 'Likes on your looks' },
                    { key: 'comments', label: 'Comments on your looks' },
                    { key: 'newFollowers', label: 'New followers' },
                    { key: 'followRequests', label: 'Private account follow requests' },
                    { key: 'mentions', label: '@mentions' },
                  ] as const
                ).map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center justify-between text-xs font-semibold text-[#3C2F2F] cursor-pointer"
                  >
                    <span>{item.label}</span>
                    <input
                      type="checkbox"
                      checked={user.settings.notifications[item.key]}
                      onChange={(e) =>
                        updateSettings({
                          notifications: {
                            ...user.settings.notifications,
                            [item.key]: e.target.checked,
                          },
                        })
                      }
                      className="w-5 h-5 accent-[#B84A34]"
                    />
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* 5. DATA, MEMBERSHIP & LEGAL */}
          {section === 'data' && (
            <div className="space-y-4">
              <div className="p-5 rounded-3xl bg-white border border-[#EAE2D8] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-serif font-bold text-base text-[#3C2F2F]">Membership</h3>
                  <p className="text-xs text-[#6B5E58]">
                    Current plan:{' '}
                    <strong className="text-[#B84A34]">
                      {entitlement.isPremium ? 'MEFE Studio Pro' : 'MEFE Free'}
                    </strong>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {isNativePlatform() && subscriptionService.isNativeIapEnabled() && (
                    <button
                      type="button"
                      onClick={async () => {
                        await subscriptionService.restorePurchases(user);
                        notify('Checked App Store / Play Store purchases.');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAF7F2] border border-[#D8CFC4] text-xs font-bold text-[#3C2F2F] cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Restore Purchases
                    </button>
                  )}
                  <span className="px-3 py-1.5 rounded-full bg-[#FAF7F2] border border-[#EAE2D8] text-xs font-bold text-[#3C2F2F]">
                    {entitlement.isPremium ? 'Active' : 'Standard'}
                  </span>
                </div>
              </div>

              <div className="p-5 rounded-3xl bg-white border border-[#EAE2D8] space-y-3">
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="w-full p-3 rounded-2xl bg-[#FAF7F2] border border-[#EAE2D8] hover:border-[#3C2F2F] flex items-center justify-between text-xs font-bold text-[#3C2F2F] cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Download className="w-4 h-4 text-[#B84A34]" /> Export My Data (JSON)
                  </span>
                  <span>Download</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowBugModal(true)}
                  className="w-full p-3 rounded-2xl bg-[#FAF7F2] border border-[#EAE2D8] hover:border-[#3C2F2F] flex items-center justify-between text-xs font-bold text-[#3C2F2F] cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Bug className="w-4 h-4 text-[#B84A34]" /> Help & Report a Bug
                  </span>
                  <span>Open</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenPatchNotes}
                  className="w-full p-3 rounded-2xl bg-[#FAF7F2] border border-[#EAE2D8] hover:border-[#3C2F2F] flex items-center justify-between text-xs font-bold text-[#3C2F2F] cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <History className="w-4 h-4 text-[#A67F38]" /> Patch Notes & Release History
                  </span>
                  <span>View</span>
                </button>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => onOpenLegal('privacy')}
                    className="py-2.5 px-3 rounded-xl border border-[#D8CFC4] text-xs font-bold text-[#3C2F2F] hover:bg-[#FAF7F2] cursor-pointer"
                  >
                    Privacy Policy
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenLegal('terms')}
                    className="py-2.5 px-3 rounded-xl border border-[#D8CFC4] text-xs font-bold text-[#3C2F2F] hover:bg-[#FAF7F2] cursor-pointer"
                  >
                    Terms of Service
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenLegal('guidelines')}
                    className="py-2.5 px-3 rounded-xl border border-[#D8CFC4] text-xs font-bold text-[#3C2F2F] hover:bg-[#FAF7F2] cursor-pointer"
                  >
                    Community Guidelines
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Structured Feedback & Bug Report Modal -> writes to feedback/{ticketId} */}
      <FeedbackModal
        isOpen={showBugModal}
        user={user}
        currentRoute="/settings"
        onClose={() => setShowBugModal(false)}
        onSubmitted={(ticketId) =>
          notify(`Ticket #${ticketId.slice(-6)} received by the MEFE engineering team.`)
        }
      />
    </div>
  );
};
