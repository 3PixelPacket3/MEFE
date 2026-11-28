import React, { useState } from 'react';
import {
  X,
  UserCheck,
  Shield,
  Sparkles,
  Edit3,
  RotateCcw,
  LogOut,
  AlertTriangle,
  Cloud,
  Loader2,
  Shuffle,
  ArrowRight,
  Download,
  Trash2,
} from 'lucide-react';
import { User } from '../../types';
import { translations, Language } from '../../i18n/translations';
import { storage } from '../../services/storageService';
import { getDailyMefeQuote, getQuoteByIndex } from '../../data/mefeQuotes';
import { subscriptionService } from '../../services/subscriptionService';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  user: User;
  onUpdateUser: (user: User) => void;
  onSwitchUser: (uid: string) => void;
  allUsers: User[];
  lang: Language;
  onLanguageChange: (lang: Language) => void;
  onOpenAuth?: () => void;
  onLogout?: () => void;
  onResetAccountData?: () => void;
  onDeleteAccount?: () => Promise<void>;
  onDressForFeeling?: (feeling: string) => void;
  onSyncCloud?: () => void;
  isSyncing?: boolean;
}

export const UserProfileModal: React.FC<Props> = ({
  isOpen,
  onClose,
  user,
  onUpdateUser,
  onSwitchUser,
  allUsers,
  lang,
  onOpenAuth,
  onLogout,
  onResetAccountData,
  onDeleteAccount,
  onDressForFeeling,
  onSyncCloud,
  isSyncing = false,
}) => {
  const daily = getDailyMefeQuote(lang);
  const [quoteIdx, setQuoteIdx] = useState<number>(daily.index);

  const [displayName, setDisplayName] = useState(user.displayName);
  const [bio, setBio] = useState(user.bio);
  const [isEditing, setIsEditing] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const t = translations[lang] || translations.en;
  const isDemoUser = user.isDemo || user.uid === 'user_camille';
  const entitlement = subscriptionService.getEntitlement(user);
  const activeQuote = getQuoteByIndex(quoteIdx, lang);

  if (!isOpen) return null;

  const handleShuffleQuote = () => {
    setQuoteIdx((prev) => prev + 1);
  };

  const handleSave = () => {
    const updated: User = {
      ...user,
      displayName: displayName.trim() || user.displayName,
      bio: bio.trim(),
      updatedAt: new Date().toISOString(),
    };
    onUpdateUser(updated);
    setIsEditing(false);
  };

  const handleExportData = () => {
    const json = storage.exportUserDataJson(user.uid);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mefe-data-export-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedbackMsg('Your MEFE data export (JSON) has downloaded.');
    setTimeout(() => setFeedbackMsg(null), 4000);
  };

  const handleResetData = () => {
    storage.resetUserAccountData(user.uid);
    setFeedbackMsg('Account closet, outfits, entries, and posts reset successfully.');
    setShowResetConfirm(false);
    if (onResetAccountData) onResetAccountData();
    setTimeout(() => setFeedbackMsg(null), 4000);
  };

  const handleConfirmDeleteAccount = async () => {
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') return;
    setIsDeleting(true);
    try {
      if (onDeleteAccount) {
        await onDeleteAccount();
      } else {
        await storage.deleteUserAccountPermanent(user.uid);
      }
      setShowDeleteConfirm(false);
      onClose();
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center safe-modal bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg max-h-[92dvh] bg-white text-[#3C2F2F] rounded-3xl overflow-hidden shadow-2xl flex flex-col border border-[#E6DDD0]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E6DDD0] bg-[#FAF7F2] shrink-0">
          <div className="flex items-center gap-2.5">
            <h2 className="font-serif font-bold text-lg text-[#3C2F2F]">Profile & Settings</h2>
            {isDemoUser && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#C5A059]/20 border border-[#C5A059]/40 text-[#3C2F2F]">
                Demo Profile
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center hover:bg-[#F3EDE3] text-[#7A6A6A] hover:text-[#3C2F2F] transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {/* Warm Cream & Champagne Gold Daily MEFE Quote Card */}
          <div className="relative p-5 rounded-3xl bg-gradient-to-br from-[#FAF7F2] via-[#F6EFE4] to-[#EFE4D2] border border-[#C5A059]/60 shadow-sm space-y-3 overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-[#8E6B32]">
                <Sparkles className="w-3.5 h-3.5 text-[#C5A059]" />
                Daily MEFE Intention
              </span>
              <button
                type="button"
                onClick={handleShuffleQuote}
                className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/80 hover:bg-white border border-[#C5A059]/40 text-[11px] font-bold text-[#3C2F2F] transition cursor-pointer"
                title="Shuffle daily quote"
              >
                <Shuffle className="w-3 h-3 text-[#B84A34]" />
                <span>Shuffle</span>
              </button>
            </div>

            <blockquote className="font-serif italic text-base sm:text-lg font-semibold text-[#3C2F2F] leading-snug">
              “{activeQuote.text}”
            </blockquote>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-[11px] font-semibold text-[#6E5E5E]">
                Feeling focus: <strong className="text-[#3C2F2F]">{activeQuote.quote.feeling}</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onDressForFeeling) onDressForFeeling(activeQuote.quote.feeling);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold shadow-xs transition cursor-pointer min-h-[38px]"
              >
                <span>Dress for this feeling</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {feedbackMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold">
              {feedbackMsg}
            </div>
          )}

          {/* User Hero Info */}
          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              <img
                src={user.photoURL}
                alt={user.displayName}
                className="w-16 h-16 rounded-2xl object-cover border-2 border-[#C5A059]"
              />
              {user.role === 'admin' && (
                <div className="absolute -top-1.5 -right-1.5 p-1 rounded-full bg-[#3C2F2F] text-[#C5A059] shadow-xs">
                  <Shield className="w-3.5 h-3.5" />
                </div>
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-serif font-bold text-lg text-[#3C2F2F] leading-tight truncate">
                  {user.displayName}
                </h3>
                {entitlement.isPremium && (
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#C5A059]/20 text-[#3C2F2F] border border-[#C5A059]/50">
                    ★ Studio Pro
                  </span>
                )}
              </div>
              <p className="text-xs text-[#7A6A6A] truncate">{user.email}</p>
              <p className="mt-1 text-[11px] text-[#5C4D4D]">
                Role: <strong className="capitalize">{user.role}</strong> • {user.followersCount} Followers
              </p>
            </div>
          </div>

          {/* Cloud Sync Card */}
          <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E6DDD0] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#3C2F2F]">
                <Cloud className="w-4 h-4 text-emerald-600" />
                <span>Firebase Real-Time Cloud Sync</span>
              </div>
              <button
                onClick={onSyncCloud}
                disabled={isSyncing}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#D9CFC4] hover:border-[#B84A34] text-xs font-bold text-[#3C2F2F] transition cursor-pointer"
              >
                {isSyncing ? (
                  <Loader2 className="w-3.5 h-3.5 text-[#B84A34] animate-spin" />
                ) : (
                  <RotateCcw className="w-3.5 h-3.5 text-[#B84A34]" />
                )}
                <span>{isSyncing ? 'Syncing...' : 'Sync Now'}</span>
              </button>
            </div>
            <p className="text-[11px] text-[#6E5E5E] leading-relaxed">
              Your closet, Avatar Studio looks, calendar schedules, and journal entries sync live via Cloud Firestore with offline IndexedDB support.
            </p>
          </div>

          {/* Bio section */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold uppercase tracking-wider text-[#5C4D4D]">
                Bio / Style Philosophy
              </label>
              <button
                onClick={() => setIsEditing(!isEditing)}
                className="text-xs text-[#B84A34] font-bold flex items-center gap-1 cursor-pointer"
              >
                <Edit3 className="w-3 h-3" />
                <span>{isEditing ? 'Cancel' : 'Edit'}</span>
              </button>
            </div>
            {isEditing ? (
              <div className="space-y-2">
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Display Name"
                  className="w-full p-2.5 rounded-xl border border-[#D9CFC4] bg-white text-[#3C2F2F]"
                />
                <textarea
                  rows={2}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-[#D9CFC4] bg-white text-[#3C2F2F]"
                />
                <button
                  onClick={handleSave}
                  className="px-4 py-2 rounded-xl bg-[#3C2F2F] text-white text-xs font-bold cursor-pointer min-h-[40px]"
                >
                  Save Changes
                </button>
              </div>
            ) : (
              <p className="text-xs text-[#4A3E3E] italic p-3 rounded-2xl bg-[#FAF7F2] border border-[#E6DDD0]">
                “{user.bio}”
              </p>
            )}
          </div>

          {/* Auth & Data Portability */}
          <div className="pt-3 border-t border-[#E6DDD0] space-y-2.5">
            <label className="text-xs font-bold uppercase tracking-wider text-[#5C4D4D] block">
              Account, Privacy & Portability
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onOpenAuth) onOpenAuth();
                }}
                className="flex items-center justify-center gap-1.5 p-2.5 rounded-xl border border-[#D9CFC4] bg-white hover:bg-[#FAF7F2] text-xs font-bold text-[#3C2F2F] transition cursor-pointer min-h-[44px]"
              >
                <span>{isDemoUser ? 'Sign In / Join' : 'Switch Account'}</span>
              </button>
              <button
                type="button"
                onClick={handleExportData}
                className="flex items-center justify-center gap-1.5 p-2.5 rounded-xl border border-[#C5A059]/60 bg-[#FAF7F2] hover:bg-[#F3EDE3] text-xs font-bold text-[#3C2F2F] transition cursor-pointer min-h-[44px]"
              >
                <Download className="w-3.5 h-3.5 text-[#B84A34]" />
                <span>Export JSON</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onLogout) onLogout();
                }}
                className="flex items-center justify-center gap-1.5 p-2.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-bold text-rose-700 transition cursor-pointer min-h-[44px]"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Log Out</span>
              </button>
            </div>
          </div>

          {/* Reset & Permanent Account Deletion (App Store / Play Store Compliance) */}
          <div className="pt-3 border-t border-[#E6DDD0] space-y-3">
            <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-amber-950">Reset Wardrobe Data</p>
                <p className="text-[11px] text-amber-800">Clears items, outfits & journal while keeping login.</p>
              </div>
              {!showResetConfirm ? (
                <button
                  type="button"
                  onClick={() => setShowResetConfirm(true)}
                  className="px-3 py-2 rounded-xl bg-amber-700 text-white text-xs font-bold cursor-pointer shrink-0"
                >
                  Reset
                </button>
              ) : (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowResetConfirm(false)}
                    className="px-2.5 py-1.5 rounded-lg bg-white text-xs font-bold border border-stone-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleResetData}
                    className="px-2.5 py-1.5 rounded-lg bg-amber-800 text-white text-xs font-bold"
                  >
                    Confirm
                  </button>
                </div>
              )}
            </div>

            <div className="p-3.5 rounded-2xl bg-rose-50/80 border border-rose-200 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-rose-900">
                  <AlertTriangle className="w-4 h-4 text-rose-600" />
                  <span>Permanently Delete Account</span>
                </div>
                {!showDeleteConfirm && (
                  <button
                    type="button"
                    onClick={() => setShowDeleteConfirm(true)}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Account</span>
                  </button>
                )}
              </div>
              <p className="text-[11px] text-rose-800 leading-relaxed">
                Permanently erases your Firebase Auth login, Firestore documents, avatar photos, and Storage files. This action cannot be undone.
              </p>
              {showDeleteConfirm && (
                <div className="pt-2 space-y-2">
                  <input
                    type="text"
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    placeholder='Type "DELETE" to confirm permanent erasure'
                    className="w-full px-3 py-2 rounded-xl border border-rose-300 bg-white text-xs text-rose-900"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowDeleteConfirm(false);
                        setDeleteConfirmText('');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-white border border-stone-300 text-xs font-bold"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={deleteConfirmText.trim().toUpperCase() !== 'DELETE' || isDeleting}
                      onClick={handleConfirmDeleteAccount}
                      className="px-4 py-1.5 rounded-lg bg-rose-700 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                    >
                      {isDeleting ? 'Deleting...' : 'Confirm Permanent Deletion'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Switch Device Profiles (Demo/Testing) */}
          <div className="pt-2 border-t border-[#E6DDD0]">
            <label className="text-xs font-bold uppercase tracking-wider text-[#5C4D4D] block mb-2">
              Available Profiles on Device:
            </label>
            <div className="space-y-2">
              {allUsers.map((u) => (
                <button
                  key={u.uid}
                  onClick={() => onSwitchUser(u.uid)}
                  className={`w-full p-2.5 rounded-xl border flex items-center justify-between text-left transition cursor-pointer ${
                    u.uid === user.uid
                      ? 'border-[#B84A34] bg-[#B84A34]/10 font-bold'
                      : 'border-[#E6DDD0] bg-white hover:border-[#C5A059]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <img src={u.photoURL} alt="" className="w-7 h-7 rounded-full object-cover" />
                    <div>
                      <p className="text-xs text-[#3C2F2F] font-bold">{u.displayName}</p>
                      <p className="text-[10px] text-[#7A6A6A]">
                        {u.uid === 'user_camille'
                          ? 'Demo Profile'
                          : u.role === 'admin'
                          ? 'Platform Admin'
                          : 'Member Account'}
                      </p>
                    </div>
                  </div>
                  {u.uid === user.uid && <UserCheck className="w-4 h-4 text-[#B84A34]" />}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-auto px-6 py-3 border-t border-[#E6DDD0] flex justify-end bg-[#FAF7F2] shrink-0">
          <button
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-[#3C2F2F] text-white text-xs font-bold cursor-pointer hover:bg-[#261E1D] transition min-h-[44px]"
          >
            {t.close}
          </button>
        </div>
      </div>
    </div>
  );
};
