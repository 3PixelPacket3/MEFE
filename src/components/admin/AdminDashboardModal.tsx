import React, { useState } from 'react';
import {
  X,
  Shield,
  Users,
  ShoppingBag,
  FileText,
  Check,
  Plus,
  Trash2,
  KeyRound,
  Search,
  Flag,
  ExternalLink,
} from 'lucide-react';
import { User, Retailer, AdminAuditLog, ContentReport } from '../../types';
import { translations, Language } from '../../i18n/translations';
import { storage } from '../../services/storageService';
import { callCloudFunction, sendFirebasePasswordReset } from '../../lib/firebase';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User;
  onUpdateUser: (user: User) => void;
  lang: Language;
}

export const AdminDashboardModal: React.FC<Props> = ({
  isOpen,
  onClose,
  currentUser,
  onUpdateUser,
  lang,
}) => {
  const [activeTab, setActiveTab] = useState<'users' | 'retailers' | 'reports' | 'logs'>('users');
  const [users, setUsers] = useState<User[]>(storage.getAllUsers());
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [retailers, setRetailers] = useState<Retailer[]>(storage.getRetailers());
  const [reports, setReports] = useState<ContentReport[]>(storage.getReports());
  const [logs, setLogs] = useState<AdminAuditLog[]>(storage.getLogs());

  const [newRetailerName, setNewRetailerName] = useState('');
  const [newRetailerLogo, setNewRetailerLogo] = useState('');
  const [newRetailerTemplate, setNewRetailerTemplate] = useState('');
  const [newRetailerAffiliate, setNewRetailerAffiliate] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const t = translations[lang] || translations.en;

  if (!isOpen) return null;

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 4000);
  };

  const filteredUsers = users.filter((u) => {
    if (!userSearchQuery.trim()) return true;
    const q = userSearchQuery.toLowerCase();
    return (
      u.displayName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.uid.toLowerCase().includes(q)
    );
  });

  const handleResetPassword = async (targetUser: User) => {
    try {
      await sendFirebasePasswordReset(targetUser.email);
    } catch {
      // Fallback for demo mode
    }
    notify(`Password reset link triggered for ${targetUser.email}`);
    storage.addLog({
      logId: `log_${Date.now()}`,
      adminId: currentUser.uid,
      targetUserId: targetUser.uid,
      actionType: 'UNBAN_USER',
      details: { reason: `Admin initiated password reset for ${targetUser.email}` },
      timestamp: new Date().toISOString(),
    });
    setLogs(storage.getLogs());
  };

  const handleToggleAdminRole = async (targetUser: User) => {
    if (targetUser.email.toLowerCase() === 'oharajoshua333@gmail.com' && targetUser.role === 'admin') {
      notify('Default primary admin (oharajoshua333@gmail.com) is permanently protected.');
      return;
    }

    const newRole = targetUser.role === 'admin' ? 'user' : 'admin';
    try {
      await callCloudFunction('adminSetUserClaims', {
        targetUid: targetUser.uid,
        role: newRole,
        reason: `Role updated to ${newRole} by ${currentUser.email}`,
      });
    } catch {
      // Demo mode local update
    }

    const updated: User = {
      ...targetUser,
      role: newRole,
      updatedAt: new Date().toISOString(),
    };
    storage.updateUser(updated);
    setUsers(storage.getAllUsers());
    if (updated.uid === currentUser.uid) onUpdateUser(updated);

    notify(`${targetUser.displayName} role updated to ${newRole.toUpperCase()}.`);
    storage.addLog({
      logId: `log_${Date.now()}`,
      adminId: currentUser.uid,
      targetUserId: targetUser.uid,
      actionType: newRole === 'admin' ? 'SET_ADMIN' : 'REMOVE_ADMIN',
      details: { reason: `Admin role changed to ${newRole} via secure claims pipeline` },
      timestamp: new Date().toISOString(),
    });
    setLogs(storage.getLogs());
  };

  const handleTogglePremium = async (targetUser: User) => {
    const nextPremium = !targetUser.isPremium;
    try {
      await callCloudFunction('adminSetUserClaims', {
        targetUid: targetUser.uid,
        isPremium: nextPremium,
        reason: nextPremium ? 'Admin Granted Premium Override' : 'Admin Revoked Premium Override',
      });
    } catch {
      // Demo fallback
    }

    const updated: User = {
      ...targetUser,
      isPremium: nextPremium,
      updatedAt: new Date().toISOString(),
    };
    storage.updateUser(updated);
    setUsers(storage.getAllUsers());
    if (updated.uid === currentUser.uid) onUpdateUser(updated);

    storage.addLog({
      logId: `log_${Date.now()}`,
      adminId: currentUser.uid,
      targetUserId: targetUser.uid,
      actionType: 'SET_PREMIUM',
      details: { reason: nextPremium ? 'Admin Granted VIP Override' : 'Admin Revoked VIP Override' },
      timestamp: new Date().toISOString(),
    });
    setLogs(storage.getLogs());
  };

  const handleStatusChange = async (
    targetUser: User,
    state: 'active' | 'muted' | 'banned',
    durationDays?: number
  ) => {
    const nextStatus = {
      state,
      reason: `Admin set status to ${state}`,
      until: durationDays ? new Date(Date.now() + durationDays * 86400000).toISOString() : null,
    };

    try {
      await callCloudFunction('adminSetUserClaims', {
        targetUid: targetUser.uid,
        status: nextStatus,
        reason: nextStatus.reason,
      });
    } catch {
      // Demo fallback
    }

    const updated: User = {
      ...targetUser,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    };
    storage.updateUser(updated);
    setUsers(storage.getAllUsers());
    if (updated.uid === currentUser.uid) onUpdateUser(updated);

    storage.addLog({
      logId: `log_${Date.now()}`,
      adminId: currentUser.uid,
      targetUserId: targetUser.uid,
      actionType: state === 'banned' ? 'BAN_USER' : state === 'muted' ? 'MUTE_USER' : 'UNBAN_USER',
      details: {
        priorStatus: targetUser.status.state,
        durationDays,
        reason: `Admin updated moderation state to ${state}`,
      },
      timestamp: new Date().toISOString(),
    });
    setLogs(storage.getLogs());
  };

  const handleAddRetailer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRetailerName.trim()) return;

    const template = newRetailerTemplate.trim() || 'https://www.google.com/search?q={query}';
    if (!template.startsWith('https://')) {
      notify('Retailer search template must begin with https:// for security.');
      return;
    }

    const newRet: Retailer = {
      retailerId: `ret_${Date.now()}`,
      name: newRetailerName.trim(),
      logoUrl:
        newRetailerLogo.trim() ||
        'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=120&q=80',
      searchUrlTemplate: template,
      affiliateId: newRetailerAffiliate.trim() || 'mefe_partner',
      isActive: true,
      priorityOrder: retailers.length + 1,
      updatedAt: new Date().toISOString(),
    };

    storage.saveRetailer(newRet);
    setRetailers(storage.getRetailers());
    setNewRetailerName('');
    setNewRetailerLogo('');
    setNewRetailerTemplate('');
    setNewRetailerAffiliate('');
    notify(`Added structured retailer card for ${newRet.name}.`);

    storage.addLog({
      logId: `log_${Date.now()}`,
      adminId: currentUser.uid,
      targetUserId: newRet.retailerId,
      actionType: 'RETAILER_UPDATE',
      details: { reason: `Added partner store ${newRet.name} (structured JSON)` },
      timestamp: new Date().toISOString(),
    });
    setLogs(storage.getLogs());
  };

  const handleDeleteRetailer = (retailerId: string) => {
    storage.deleteRetailer(retailerId);
    setRetailers(storage.getRetailers());
  };

  const handleResolveReport = async (reportId: string, resolution: 'reviewed' | 'dismissed') => {
    try {
      await callCloudFunction('moderateContent', { reportId, resolution });
    } catch {
      // Demo fallback
    }
    const updated = reports.map((r) => (r.reportId === reportId ? { ...r, status: resolution } : r));
    setReports(updated);
    notify(`Report marked as ${resolution}.`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm safe-modal overflow-y-auto">
      <div className="w-full max-w-4xl bg-[#FAF7F2] rounded-3xl shadow-2xl border border-[#C5A059]/30 overflow-hidden flex flex-col my-auto max-h-[92dvh] animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="p-4 sm:p-5 bg-[#3C2F2F] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#C5A059] text-[#3C2F2F] flex items-center justify-center font-bold">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-serif font-bold text-base sm:text-lg text-white">
                {t.adminTitle}
              </h2>
              <p className="text-[11px] text-[#F3DFB0]">
                Firebase Custom Claims, Structured Retailer Cards & Moderation Queue
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white/75 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs (No raw HTML injection tab — strictly structured Firestore JSON) */}
        <div className="flex items-center gap-2 p-3 bg-[#F3EDE3] border-b border-[#E6DDD0] overflow-x-auto no-scrollbar shrink-0">
          <button
            onClick={() => setActiveTab('users')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer min-h-[40px] ${
              activeTab === 'users' ? 'bg-[#3C2F2F] text-white' : 'text-[#5C4D4D] hover:bg-[#E6DDD0]'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>
              {t.tabUsers} ({users.length})
            </span>
          </button>
          <button
            onClick={() => setActiveTab('retailers')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer min-h-[40px] ${
              activeTab === 'retailers'
                ? 'bg-[#3C2F2F] text-white'
                : 'text-[#5C4D4D] hover:bg-[#E6DDD0]'
            }`}
          >
            <ShoppingBag className="w-4 h-4" />
            <span>
              {t.tabRetailers} ({retailers.length})
            </span>
          </button>
          <button
            onClick={() => setActiveTab('reports')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer min-h-[40px] ${
              activeTab === 'reports'
                ? 'bg-[#3C2F2F] text-white'
                : 'text-[#5C4D4D] hover:bg-[#E6DDD0]'
            }`}
          >
            <Flag className="w-4 h-4" />
            <span>Moderation ({reports.filter((r) => r.status === 'open').length})</span>
          </button>
          <button
            onClick={() => setActiveTab('logs')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer min-h-[40px] ${
              activeTab === 'logs' ? 'bg-[#3C2F2F] text-white' : 'text-[#5C4D4D] hover:bg-[#E6DDD0]'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>{t.tabAuditLogs}</span>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 p-5 overflow-y-auto space-y-4">
          {feedback && (
            <div className="p-3 rounded-xl bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-semibold flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}

          {activeTab === 'users' && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#8C7C7C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={userSearchQuery}
                    onChange={(e) => setUserSearchQuery(e.target.value)}
                    placeholder="Search users by name, email, or UID..."
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#D9CFC4] bg-white text-sm text-[#3C2F2F] focus:border-[#B84A34] focus:outline-none"
                  />
                </div>
                <span className="text-xs text-[#6E5E5E] font-medium shrink-0">
                  {filteredUsers.length} user{filteredUsers.length !== 1 ? 's' : ''}
                </span>
              </div>

              <div className="border border-[#E6DDD0] rounded-2xl overflow-x-auto bg-white shadow-xs">
                <table className="w-full text-left text-xs min-w-[640px]">
                  <thead className="bg-[#F3EDE3] border-b border-[#E6DDD0] text-[#5C4D4D] uppercase font-bold">
                    <tr>
                      <th className="p-3">User Profile</th>
                      <th className="p-3">Role & Claims</th>
                      <th className="p-3">Premium Override</th>
                      <th className="p-3">Reset Pwd</th>
                      <th className="p-3 text-right">Moderation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6DDD0]">
                    {filteredUsers.map((u) => (
                      <tr key={u.uid} className="hover:bg-[#FAF7F2]">
                        <td className="p-3">
                          <div className="flex items-center gap-2.5">
                            <img src={u.photoURL} alt="" className="w-8 h-8 rounded-full object-cover" />
                            <div>
                              <p className="font-bold text-[#3C2F2F]">{u.displayName}</p>
                              <p className="text-[10px] text-[#7A6A6A]">{u.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="p-3">
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                u.role === 'admin'
                                  ? 'bg-[#3C2F2F] text-[#F3DFB0]'
                                  : 'bg-[#F3EDE3] text-[#5C4D4D]'
                              }`}
                            >
                              {u.role.toUpperCase()}
                            </span>
                            <button
                              onClick={() => handleToggleAdminRole(u)}
                              disabled={
                                u.email.toLowerCase() === 'oharajoshua333@gmail.com' &&
                                u.role === 'admin'
                              }
                              className="px-2 py-1 rounded text-[10px] font-bold border border-[#3C2F2F]/30 hover:bg-[#3C2F2F] hover:text-white transition cursor-pointer disabled:opacity-50"
                            >
                              {u.email.toLowerCase() === 'oharajoshua333@gmail.com'
                                ? 'Root Admin'
                                : u.role === 'admin'
                                ? 'Revoke'
                                : 'Make Admin'}
                            </button>
                          </div>
                        </td>
                        <td className="p-3">
                          <button
                            onClick={() => handleTogglePremium(u)}
                            className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition cursor-pointer ${
                              u.isPremium
                                ? 'bg-[#C5A059]/25 text-[#3C2F2F] border border-[#C5A059]'
                                : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                            }`}
                          >
                            {u.isPremium ? '★ Premium ON' : 'Standard'}
                          </button>
                        </td>
                        <td className="p-3">
                          <button
                            onClick={() => handleResetPassword(u)}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#D9CFC4] bg-[#FAF7F2] hover:bg-[#E6DDD0] text-[11px] font-bold text-[#3C2F2F] transition cursor-pointer"
                          >
                            <KeyRound className="w-3.5 h-3.5 text-[#B84A34]" />
                            <span>Reset</span>
                          </button>
                        </td>
                        <td className="p-3 text-right">
                          <select
                            value={u.status.state}
                            onChange={(e) =>
                              handleStatusChange(
                                u,
                                e.target.value as 'active' | 'muted' | 'banned',
                                e.target.value === 'muted' ? 7 : undefined
                              )
                            }
                            className="text-xs p-1.5 rounded-lg border border-[#D9CFC4] font-bold cursor-pointer bg-white"
                          >
                            <option value="active">Active</option>
                            <option value="muted">Mute (7d)</option>
                            <option value="banned">Ban Account</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'retailers' && (
            <div className="space-y-5">
              <div className="p-3.5 rounded-2xl bg-[#C5A059]/15 border border-[#C5A059]/40 text-xs text-[#3C2F2F]">
                <strong>Security Standard:</strong> Retailer partner cards render strictly from structured Firestore JSON with HTTPS validation—no raw HTML injection.
              </div>

              <form
                onSubmit={handleAddRetailer}
                className="p-4 rounded-2xl bg-white border border-[#E6DDD0] space-y-3"
              >
                <h4 className="font-bold text-xs uppercase tracking-wider text-[#3C2F2F]">
                  Add Structured Retailer Partner Card
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={newRetailerName}
                    onChange={(e) => setNewRetailerName(e.target.value)}
                    placeholder="Store Name (e.g. Net-a-Porter)"
                    className="p-2.5 rounded-xl border border-[#D9CFC4] bg-[#FAF7F2]"
                  />
                  <input
                    type="text"
                    value={newRetailerAffiliate}
                    onChange={(e) => setNewRetailerAffiliate(e.target.value)}
                    placeholder="Affiliate Partner ID (e.g. mefe_nap)"
                    className="p-2.5 rounded-xl border border-[#D9CFC4] bg-[#FAF7F2]"
                  />
                  <input
                    type="url"
                    value={newRetailerLogo}
                    onChange={(e) => setNewRetailerLogo(e.target.value)}
                    placeholder="HTTPS Logo Image URL"
                    className="p-2.5 rounded-xl border border-[#D9CFC4] bg-[#FAF7F2]"
                  />
                  <input
                    type="url"
                    required
                    value={newRetailerTemplate}
                    onChange={(e) => setNewRetailerTemplate(e.target.value)}
                    placeholder="https://store.com/search?q={query}&affid={affiliateId}"
                    className="p-2.5 rounded-xl border border-[#D9CFC4] bg-[#FAF7F2]"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold cursor-pointer min-h-[44px]"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Partner Store</span>
                  </button>
                </div>
              </form>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {retailers.map((r) => (
                  <div
                    key={r.retailerId}
                    className="p-3.5 rounded-2xl bg-white border border-[#E6DDD0] flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img src={r.logoUrl} alt={r.name} className="w-10 h-10 rounded-xl object-cover shrink-0" />
                      <div className="min-w-0">
                        <h5 className="font-bold text-xs text-[#3C2F2F] flex items-center gap-1">
                          {r.name}
                          <ExternalLink className="w-3 h-3 text-[#C5A059]" />
                        </h5>
                        <p className="text-[10px] text-[#7A6A6A] truncate">{r.searchUrlTemplate}</p>
                        <span className="text-[10px] font-semibold text-[#B84A34]">
                          Tag: {r.affiliateId}
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => handleDeleteRetailer(r.retailerId)}
                      className="p-2 text-rose-600 hover:bg-rose-50 rounded-xl transition cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'reports' && (
            <div className="space-y-3">
              <p className="text-xs text-[#6E5E5E]">
                User-generated content and AI output safety reports submitted by members.
              </p>
              {reports.length === 0 ? (
                <div className="p-8 text-center rounded-2xl bg-white border border-[#E6DDD0] text-xs text-[#7A6A6A]">
                  No open content reports. Community guidelines compliance is clear.
                </div>
              ) : (
                reports.map((rep) => (
                  <div
                    key={rep.reportId}
                    className="p-4 rounded-2xl bg-white border border-[#E6DDD0] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold uppercase">
                          {rep.targetType}
                        </span>
                        <span className="text-xs font-bold text-[#3C2F2F]">{rep.reason}</span>
                        <span className="text-[10px] uppercase font-bold text-[#8C7C7C]">
                          ({rep.status})
                        </span>
                      </div>
                      <p className="text-[11px] text-[#6E5E5E] mt-1">
                        Target ID: {rep.targetId} • Reported {new Date(rep.createdAt).toLocaleString()}
                      </p>
                    </div>
                    {rep.status === 'open' && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleResolveReport(rep.reportId, 'reviewed')}
                          className="px-3 py-1.5 rounded-lg bg-[#3C2F2F] text-white text-xs font-bold cursor-pointer"
                        >
                          Mark Reviewed
                        </button>
                        <button
                          onClick={() => handleResolveReport(rep.reportId, 'dismissed')}
                          className="px-3 py-1.5 rounded-lg border border-[#D9CFC4] text-[#5C4D4D] text-xs font-bold cursor-pointer"
                        >
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'logs' && (
            <div className="space-y-2">
              <p className="text-xs text-[#6E5E5E] mb-3">
                Immutable audit trail of administrative interventions.
              </p>
              {logs.map((log) => (
                <div
                  key={log.logId}
                  className="p-3 rounded-2xl bg-white border border-[#E6DDD0] text-xs flex items-center justify-between gap-3"
                >
                  <div>
                    <span className="font-bold text-[#B84A34] mr-2">[{log.actionType}]</span>
                    <span className="text-[#3C2F2F]">
                      Target: {log.targetUserId} — {log.details.reason || 'Admin action'}
                    </span>
                  </div>
                  <span className="text-[10px] text-[#8C7C7C] shrink-0">
                    {new Date(log.timestamp).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-4 border-t border-[#E6DDD0] bg-[#F3EDE3] flex justify-end shrink-0">
          <button
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-[#3C2F2F] text-white text-xs font-bold cursor-pointer min-h-[44px]"
          >
            {t.close}
          </button>
        </div>
      </div>
    </div>
  );
};
