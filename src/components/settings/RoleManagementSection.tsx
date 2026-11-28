import React, { useState, useEffect } from 'react';
import {
  Crown,
  Search,
  Shield,
  Check,
  Loader2,
  Lock,
  Sparkles,
} from 'lucide-react';
import {
  User,
  StaffRole,
  ROOT_FOUNDER_EMAIL,
  canManageExecutiveTeam,
} from '../../types';
import { storage } from '../../services/storageService';
import { UserRoleBadges } from '../common/UserRoleBadges';

interface Props {
  currentUser: User;
  onUserUpdated: (updated: User) => void;
}

const ROLE_OPTIONS: Array<{ value: StaffRole; label: string; description: string }> = [
  {
    value: 'head_admin',
    label: 'Head Admin',
    description: 'Full platform governance, role assignment, moderation & partner stores.',
  },
  {
    value: 'co_owner',
    label: 'Co-Owner',
    description: 'Executive governance, team role management & full admin console access.',
  },
  {
    value: 'head_of_content',
    label: 'Head of Content',
    description: 'Curates Explore featured lookbooks, partner stores & content moderation.',
  },
  {
    value: 'moderator',
    label: 'Moderator',
    description: 'Reviews safety reports, mutes accounts & triages community feedback.',
  },
  {
    value: 'user',
    label: 'Standard User',
    description: 'Regular member account without administrative privileges.',
  },
];

const BADGE_PRESETS = ['Owner', 'Co-Owner', 'Head Admin', 'Head of Content', 'Moderator'];

export const RoleManagementSection: React.FC<Props> = ({ currentUser, onUserUpdated }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<User[]>([]);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);

  const [staffRole, setStaffRole] = useState<StaffRole>('user');
  const [ownerTag, setOwnerTag] = useState(false);
  const [customRoleBadge, setCustomRoleBadge] = useState('');

  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    storage.searchAllAccountsForAdmin(query).then((list) => {
      if (active) setResults(list);
    });
    return () => {
      active = false;
    };
  }, [query]);

  if (!canManageExecutiveTeam(currentUser)) {
    return null;
  }

  const selectTarget = (u: User) => {
    setSelectedUser(u);
    setStaffRole(u.staffRole || (u.role === 'admin' ? 'moderator' : 'user'));
    setOwnerTag(Boolean(u.ownerTag));
    setCustomRoleBadge(u.customRoleBadge || '');
    setFeedback(null);
    setErrorMsg(null);
  };

  const isTargetRootFounder =
    selectedUser?.email.trim().toLowerCase() === ROOT_FOUNDER_EMAIL;

  const handleSaveRoleAndTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    setErrorMsg(null);
    setFeedback(null);

    if (isTargetRootFounder && (staffRole !== 'head_admin' || !ownerTag)) {
      setErrorMsg(
        `Founder account (${ROOT_FOUNDER_EMAIL}) is permanently protected as Head Admin + Owner.`
      );
      return;
    }

    setIsSaving(true);
    try {
      const updated = await storage.updateExecutiveRole(currentUser, selectedUser.uid, {
        staffRole: isTargetRootFounder ? 'head_admin' : staffRole,
        ownerTag: isTargetRootFounder ? true : ownerTag,
        customRoleBadge: customRoleBadge.trim().slice(0, 24) || null,
      });

      setSelectedUser(updated);
      const refreshed = await storage.searchAllAccountsForAdmin(query);
      setResults(refreshed);
      if (updated.uid === currentUser.uid) {
        onUserUpdated(updated);
      }
      setFeedback(
        `Saved executive role & badge settings for ${updated.displayName} (@${
          updated.username || updated.displayNameLower
        }).`
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update role & Owner tag.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="p-5 rounded-3xl bg-gradient-to-br from-[#3C2F2F] via-[#2B201D] to-[#1F1715] text-white border border-[#C5A059]/50 shadow-md space-y-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#C5A059] text-[#3C2F2F] flex items-center justify-center">
            <Crown className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-serif font-bold text-base sm:text-lg text-white">
              Team Roles & Owner Tags
            </h3>
            <p className="text-[11px] text-[#F3DFB0]">
              Assign Head Admin, Co-Owner, Head of Content, Moderator, and Verified Owner badges.
            </p>
          </div>
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
          {errorMsg}
        </div>
      )}

      {/* Search Directory */}
      <div className="p-5 rounded-3xl bg-white border border-[#EAE2D8] space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 text-[#6B5E58] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search any MEFE member by @username, display name, or email..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8] text-sm text-[#3C2F2F]"
          />
        </div>

        <div className="divide-y divide-[#EAE2D8] max-h-60 overflow-y-auto rounded-2xl border border-[#EAE2D8]">
          {results.length === 0 ? (
            <p className="p-4 text-xs text-[#6B5E58] text-center">No matching members found.</p>
          ) : (
            results.map((u) => {
              const isSelected = selectedUser?.uid === u.uid;
              const isRoot = u.email.trim().toLowerCase() === ROOT_FOUNDER_EMAIL;
              return (
                <button
                  key={u.uid}
                  type="button"
                  onClick={() => selectTarget(u)}
                  className={`w-full p-3 text-left flex items-center justify-between gap-3 transition cursor-pointer ${
                    isSelected ? 'bg-[#B84A34]/10' : 'hover:bg-[#FAF7F2]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {u.photoURL ? (
                      <img
                        src={u.photoURL}
                        alt={u.displayName}
                        className="w-9 h-9 rounded-full object-cover border border-[#C5A059] shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-[#3C2F2F] text-[#F3DFB0] flex items-center justify-center text-xs font-bold shrink-0">
                        {u.displayName.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold text-[#3C2F2F] truncate">
                          {u.displayName}
                        </span>
                        <UserRoleBadges
                          ownerTag={u.ownerTag}
                          staffRole={u.staffRole}
                          customRoleBadge={u.customRoleBadge}
                        />
                        {isRoot && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#9A6F26]">
                            <Lock className="w-2.5 h-2.5" /> Protected Root
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#6B5E58] truncate">
                        @{u.username || u.displayNameLower} • {u.email}
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] font-bold text-[#B84A34] shrink-0">
                    {isSelected ? 'Editing' : 'Manage →'}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Role & Badge Editor */}
      {selectedUser && (
        <form
          onSubmit={handleSaveRoleAndTag}
          className="p-5 rounded-3xl bg-white border-2 border-[#C5A059]/60 shadow-xs space-y-4 animate-in fade-in duration-150"
        >
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EAE2D8] flex-wrap">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#B84A34]">
                Editing Member Privileges
              </p>
              <h4 className="font-serif font-bold text-base text-[#3C2F2F]">
                {selectedUser.displayName} (@{selectedUser.username || selectedUser.displayNameLower})
              </h4>
              <p className="text-[11px] text-[#6B5E58]">{selectedUser.email}</p>
            </div>

            {/* Live Public Badge Preview */}
            <div className="p-2.5 rounded-2xl bg-[#FAF7F2] border border-[#EAE2D8] flex items-center gap-2">
              <span className="text-xs font-bold text-[#3C2F2F]">{selectedUser.displayName}</span>
              <UserRoleBadges
                ownerTag={isTargetRootFounder ? true : ownerTag}
                staffRole={isTargetRootFounder ? 'head_admin' : staffRole}
                customRoleBadge={customRoleBadge.trim() || null}
                size="sm"
              />
            </div>
          </div>

          {isTargetRootFounder && (
            <div className="p-3 rounded-2xl bg-[#C5A059]/15 border border-[#C5A059]/50 text-xs text-[#3C2F2F] flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#9A6F26] shrink-0" />
              <span>
                <strong>{ROOT_FOUNDER_EMAIL}</strong> is the immutable Root Founder account. Head Admin
                and Owner Tag are permanently locked ON; you may still customize the public badge text.
              </span>
            </div>
          )}

          {/* Staff Role Selector */}
          <div>
            <label className="text-xs font-bold text-[#3C2F2F] block mb-1.5">
              Leadership / Staff Role
            </label>
            <select
              value={isTargetRootFounder ? 'head_admin' : staffRole}
              disabled={isTargetRootFounder}
              onChange={(e) => setStaffRole(e.target.value as StaffRole)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8] font-semibold disabled:opacity-60"
            >
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label} — {opt.description}
                </option>
              ))}
            </select>
          </div>

          {/* Owner Tag Toggle */}
          <label className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#EAE2D8] cursor-pointer">
            <div>
              <p className="text-xs font-bold text-[#3C2F2F] flex items-center gap-1.5">
                <Crown className="w-4 h-4 text-[#9A6F26]" />
                <span>Official Champagne-Gold “Owner” Badge</span>
              </p>
              <p className="text-[11px] text-[#6B5E58]">
                Displays the verified 👑 Owner badge on Profile, Feed posts, Comments, and Search.
              </p>
            </div>
            <input
              type="checkbox"
              checked={isTargetRootFounder ? true : ownerTag}
              disabled={isTargetRootFounder}
              onChange={(e) => setOwnerTag(e.target.checked)}
              className="w-5 h-5 accent-[#B84A34]"
            />
          </label>

          {/* Custom Executive Badge Pill */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-[#3C2F2F] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#B84A34]" />
              <span>Public Executive Role Pill (Optional, max 24 chars)</span>
            </label>
            <input
              type="text"
              maxLength={24}
              value={customRoleBadge}
              onChange={(e) => setCustomRoleBadge(e.target.value)}
              placeholder="e.g., Head Admin, Co-Owner, Head of Content..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8]"
            />
            <div className="flex flex-wrap items-center gap-1.5">
              {BADGE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setCustomRoleBadge(preset)}
                  className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#FAF7F2] border border-[#D8CFC4] hover:border-[#C5A059] text-[#3C2F2F] cursor-pointer"
                >
                  {preset}
                </button>
              ))}
              {customRoleBadge && (
                <button
                  type="button"
                  onClick={() => setCustomRoleBadge('')}
                  className="px-2.5 py-1 rounded-full text-[11px] font-bold text-rose-700 hover:underline cursor-pointer"
                >
                  Clear custom label
                </button>
              )}
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold shadow-sm cursor-pointer min-h-[44px] disabled:opacity-60"
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              <span>Save Role & Tag</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
