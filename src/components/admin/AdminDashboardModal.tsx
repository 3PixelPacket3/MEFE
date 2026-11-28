import React, { useState, useEffect } from 'react';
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
  AlertTriangle,
  Bug,
  Crown,
} from 'lucide-react';
import {
  User,
  Retailer,
  AdminAuditLog,
  ContentReport,
  FeedbackTicket,
  FeedbackStatus,
  ROOT_FOUNDER_EMAIL,
  canManageExecutiveTeam,
} from '../../types';
import { translations, Language } from '../../i18n/translations';
import { storage } from '../../services/storageService';
import { callCloudFunction, sendFirebasePasswordReset } from '../../lib/firebase';
import { UserRoleBadges } from '../common/UserRoleBadges';
import { RoleManagementSection } from '../settings/RoleManagementSection';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User;
  onUpdateUser: (user: User) => void;
  lang: Language;
}

type AdminTab = 'users' | 'team' | 'feedback' | 'reports' | 'retailers' | 'logs';

type PendingConfirmation =
  | { kind: 'role'; target: User; nextRole: 'user' | 'admin' }
  | { kind: 'status'; target: User; nextState: 'active' | 'muted' | 'banned'; durationDays?: number };

export const AdminDashboardModal: React.FC<Props> = ({
  isOpen,
  onClose,
  currentUser,
  onUpdateUser,
  lang,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('users');
  const [users, setUsers] = useState<User[]>(storage.getAllUsers());
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [retailers, setRetailers] = useState<Retailer[]>(storage.getRetailers());
  const [reports, setReports] = useState<ContentReport[]>(storage.getReports());
  const [tickets, setTickets] = useState<FeedbackTicket[]>(storage.getFeedbackTickets());
  const [ticketFilter, setTicketFilter] = useState<'all' | FeedbackStatus>('all');
  const [ticketNotes, setTicketNotes] = useState<Record<string, string>>({});
  const [logs, setLogs] = useState<AdminAuditLog[]>(storage.getLogs());

  const [newRetailerName, setNewRetailerName] = useState('');
  const [newRetailerLogo, setNewRetailerLogo] = useState('');
  const [newRetailerTemplate, setNewRetailerTemplate] = useState('');
  const [newRetailerAffiliate, setNewRetailerAffiliate] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmation | null>(null);

  const t = translations[lang] || translations.en;
  const canManageTeam = canManageExecutiveTeam(currentUser);

  useEffect(() => {
    if (!isOpen) return;
    setUsers(storage.getAllUsers());
    setRetailers(storage.getRetailers());
    setReports(storage.getReports());
    setTickets(storage.getFeedbackTickets());
    setLogs(storage.getLogs());

    storage.fetchReportsCloud().then(setReports).catch(() => {});
    storage.fetchFeedbackTicketsCloud().then(setTickets).catch(() => {});
    storage.fetchLogsCloud().then(setLogs).catch(() => {});
  }, [isOpen]);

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
      (u.username || '').toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.uid.toLowerCase().includes(q)
    );
  });

  const filteredTickets = tickets.filter((tk) =>
    ticketFilter === 'all' ? true : tk.status === ticketFilter
  );

  const openTicketCount = tickets.filter((tk) => tk.status !== 'resolved').length;

  const handleResetPassword = async (targetUser: User) => {
    try {
      await sendFirebasePasswordReset(targetUser.email);
    } catch {
      // Handled gracefully when offline/sandbox
    }
    notify(`Password reset email sent to ${targetUser.email}.`);
    storage.addLog({
      logId: `log_${Date.now()}`,
      adminId: currentUser.uid,
      targetUserId: targetUser.uid,
      actionType: 'PASSWORD_RESET',
      details: { reason: `Admin sent password reset email to ${targetUser.email}` },
      timestamp: new Date().toISOString(),
    });
    setLogs(storage.getLogs());
  };

  const requestToggleAdminRole = (targetUser: User) => {
    if (targetUser.uid === currentUser.uid) {
      notify('You cannot change your own admin role.');
      return;
    }
    if (targetUser.email.toLowerCase() === ROOT_FOUNDER_EMAIL) {
      notify(`Root Founder (${ROOT_FOUNDER_EMAIL}) is permanently protected.`);
      return;
    }
    const nextRole = targetUser.role === 'admin' ? 'user' : 'admin';
    setPendingConfirm({ kind: 'role', target: targetUser, nextRole });
  };

  const executeToggleAdminRole = async (targetUser: User, newRole: 'user' | 'admin') => {
    const nextStaffRole = newRole === 'admin' ? (targetUser.staffRole === 'user' ? 'moderator' : targetUser.staffRole) : 'user';
    try {
      await callCloudFunction('adminSetUserClaims', {
        targetUid: targetUser.uid,
        role: newRole,
        staffRole: nextStaffRole,
        reason: `Role updated to ${newRole} by ${currentUser.email}`,
      });
    } catch {
      // Cloud Function fallback in local memory mirror
    }

    const updated: User = {
      ...targetUser,
      role: newRole,
      staffRole: nextStaffRole,
      updatedAt: new Date().toISOString(),
    };
    storage.updateUserAsAdmin(updated);
    setUsers(storage.getAllUsers());
    if (updated.uid === currentUser.uid) onUpdateUser(updated);

    notify(`${targetUser.displayName} role updated to ${newRole.toUpperCase()}.`);
    storage.addLog({
      logId: `log_${Date.now()}`,
      adminId: currentUser.uid,
      targetUserId: targetUser.uid,
      actionType: newRole === 'admin' ? 'SET_ADMIN' : 'REMOVE_ADMIN',
      details: { reason: `Admin role changed to ${newRole}` },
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
      // Local mirror fallback
    }

    const updated: User = {
      ...targetUser,
      isPremium: nextPremium,
      updatedAt: new Date().toISOString(),
    };
    storage.updateUserAsAdmin(updated);
    setUsers(storage.getAllUsers());
    if (updated.uid === currentUser.uid) onUpdateUser(updated);

    storage.addLog({
      logId: `log_${Date.now()}`,
      adminId: currentUser.uid,
      targetUserId: targetUser.uid,
      actionType: 'SET_PREMIUM',
      details: { reason: nextPremium ? 'Admin granted Premium' : 'Admin revoked Premium' },
      timestamp: new Date().toISOString(),
    });
    setLogs(storage.getLogs());
    notify(`${targetUser.displayName} is now ${nextPremium ? 'Premium' : 'Standard'}.`);
  };

  const requestStatusChange = (
    targetUser: User,
    state: 'active' | 'muted' | 'banned',
    durationDays?: number
  ) => {
    if (targetUser.uid === currentUser.uid) {
      notify('You cannot mute or ban your own account.');
      return;
    }
    if (targetUser.email.toLowerCase() === ROOT_FOUNDER_EMAIL) {
      notify(`Root Founder (${ROOT_FOUNDER_EMAIL}) cannot be muted or banned.`);
      return;
    }
    if (state === 'muted' || state === 'banned') {
      setPendingConfirm({ kind: 'status', target: targetUser, nextState: state, durationDays });
      return;
    }
    executeStatusChange(targetUser, state, durationDays);
  };

  const executeStatusChange = async (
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
      // Local mirror fallback
    }

    const updated: User = {
      ...targetUser,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    };
    storage.updateUserAsAdmin(updated);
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
    notify(`${targetUser.displayName} status updated to ${state.toUpperCase()}.`);
  };

  const handleConfirmPending = async () => {
    if (!pendingConfirm) return;
    const action = pendingConfirm;
    setPendingConfirm(null);
    if (action.kind === 'role') {
      await executeToggleAdminRole(action.target, action.nextRole);
    } else {
      await executeStatusChange(action.target, action.nextState, action.durationDays);
    }
  };

  const handleUpdateTicketStatus = async (ticket: FeedbackTicket, nextStatus: FeedbackStatus) => {
    const notes =
      ticketNotes[ticket.ticketId] !== undefined
        ? ticketNotes[ticket.ticketId]
        : ticket.adminNotes || '';
    await storage.updateFeedbackTicketStatus(ticket.ticketId, nextStatus, notes, currentUser.uid);
    setTickets([...storage.getFeedbackTickets()]);
    setLogs(storage.getLogs());
    notify(`Ticket #${ticket.ticketId.slice(-6)} marked as ${nextStatus.replace('_', ' ')}.`);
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
      details: { reason: `Added partner store ${newRet.name}` },
      timestamp: new Date().toISOString(),
    });
    setLogs(storage.getLogs());
  };

  const handleDeleteRetailer = (retailerId: string) => {
    storage.deleteRetailer(retailerId);
    setRetailers(storage.getRetailers());
  };

  const handleResolveReport = async (
    reportId: string,
    resolution: 'reviewed' | 'action_taken' | 'dismissed'
  ) => {
    try {
      await callCloudFunction('moderateContent', { reportId, resolution });
    } catch {
      // Local mirror fallback
    }
    storage.resolveReportLocal(reportId, resolution, currentUser.uid);
    setReports(storage.getReports());
    storage.addLog({
      logId: `log_${Date.now()}`,
      adminId: currentUser.uid,
      targetUserId: reportId,
      actionType: 'MODERATE_CONTENT',
      details: { reason: `Report marked as ${resolution}` },
      timestamp: new Date().toISOString(),
    });
    setLogs(storage.getLogs());
    notify(`Report marked as ${resolution.replace('_', ' ')}.`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm safe-modal overflow-y-auto">
      <div className="w-full max-w-5xl bg-[#FAF7F2] rounded-3xl shadow-2xl border border-[#C5A059]/30 overflow-hidden flex flex-col my-auto max-h-[92dvh] animate-in zoom-in-95 duration-200 relative">
        {/* Explicit Confirmation Dialog */}
        {pendingConfirm && (
          <div className="absolute inset-0 z-30 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-3xl bg-white border border-[#D8CFC4] p-6 shadow-2xl space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-serif font-bold text-lg text-[#3C2F2F]">
                    Confirm Administrative Action
                  </h3>
                  <p className="text-xs text-[#6B5E58] mt-1 leading-relaxed">
                    {pendingConfirm.kind === 'role'
                      ? pendingConfirm.nextRole === 'admin'
                        ? `Grant Admin privileges to ${pendingConfirm.target.displayName} (${pendingConfirm.target.email})?`
                        : `Revoke Admin privileges from ${pendingConfirm.target.displayName} (${pendingConfirm.target.email})?`
                      : pendingConfirm.nextState === 'banned'
                      ? `Permanently ban ${pendingConfirm.target.displayName} (${pendingConfirm.target.email})? They will be blocked from signing in and posting.`
                      : `Mute ${pendingConfirm.target.displayName} (${pendingConfirm.target.email}) for ${pendingConfirm.durationDays || 7} days?`}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPendingConfirm(null)}
                  className="px-4 py-2.5 rounded-xl border border-[#D8CFC4] text-xs font-bold text-[#3C2F2F] hover:bg-[#FAF7F2] cursor-pointer min-h-[42px]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmPending}
                  className={`px-4 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer min-h-[42px] ${
                    pendingConfirm.kind === 'status' && pendingConfirm.nextState === 'banned'
                      ? 'bg-rose-700 hover:bg-rose-800'
                      : 'bg-[#B84A34] hover:bg-[#9C3C29]'
                  }`}
                >
                  Confirm Action
                </button>
              </div>
            </div>
          </div>
        )}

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
                Executive Team Roles, Bug & Feedback Triage, Partner Stores & Community Safety
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white/75 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 p-3 bg-[#F3EDE3] border-b border-[#E6DDD0] overflow-x-auto no-scrollbar shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer min-h-[40px] shrink-0 ${
              activeTab === 'users' ? 'bg-[#3C2F2F] text-white' : 'text-[#5C4D4D] hover:bg-[#E6DDD0]'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>
              {t.tabUsers} ({users.length})
            </span>
          </button>

          {canManageTeam && (
            <button
              type="button"
              onClick={() => setActiveTab('team')}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer min-h-[40px] shrink-0 ${
                activeTab === 'team'
                  ? 'bg-[#3C2F2F] text-white'
                  : 'text-[#5C4D4D] hover:bg-[#E6DDD0]'
              }`}
            >
              <Crown className="w-4 h-4 text-[#C5A059]" />
              <span>Team & Owner Tags</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('feedback')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer min-h-[40px] shrink-0 ${
              activeTab === 'feedback'
                ? 'bg-[#3C2F2F] text-white'
                : 'text-[#5C4D4D] hover:bg-[#E6DDD0]'
            }`}
          >
            <Bug className="w-4 h-4" />
            <span>Feedback & Bugs ({openTicketCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('reports')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer min-h-[40px] shrink-0 ${
              activeTab === 'reports'
                ? 'bg-[#3C2F2F] text-white'
                : 'text-[#5C4D4D] hover:bg-[#E6DDD0]'
            }`}
          >
            <Flag className="w-4 h-4" />
            <span>Moderation ({reports.filter((r) => r.status === 'open').length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('retailers')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer min-h-[40px] shrink-0 ${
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
            type="button"
            onClick={() => setActiveTab('logs')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer min-h-[40px] shrink-0 ${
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
                  <Search className="w-4 h-4 text-[#6B5E58] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={userSearchQuery}
                    onChange={(e) => setUserSearchQuery(e.target.value)}
                    placeholder="Search users by name, @username, email, or UID..."
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#D8CFC4] bg-white text-sm text-[#3C2F2F] focus:border-[#3C2F2F] focus:outline-none"
                  />
                </div>
                <span className="text-xs text-[#6B5E58] font-medium shrink-0">
                  {filteredUsers.length} user{filteredUsers.length !== 1 ? 's' : ''}
                </span>
              </div>

              <div className="border border-[#D8CFC4] rounded-2xl overflow-x-auto bg-white shadow-xs">
                <table className="w-full text-left text-xs min-w-[680px]">
                  <thead className="bg-[#F3EDE3] border-b border-[#E6DDD0] text-[#5C4D4D] uppercase font-bold">
                    <tr>
                      <th className="p-3">User Profile</th>
                      <th className="p-3">Role & Badges</th>
                      <th className="p-3">Premium Override</th>
                      <th className="p-3">Reset Pwd</th>
                      <th className="p-3 text-right">Moderation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6DDD0]">
                    {filteredUsers.map((u) => {
                      const isSelf = u.uid === currentUser.uid;
                      const isRootAdmin = u.email.toLowerCase() === ROOT_FOUNDER_EMAIL;
                      return (
                        <tr key={u.uid} className="hover:bg-[#FAF7F2]">
                          <td className="p-3">
                            <div className="flex items-center gap-2.5">
                              {u.photoURL ? (
                                <img
                                  src={u.photoURL}
                                  alt=""
                                  className="w-8 h-8 rounded-full object-cover"
                                />
                              ) : (
                                <div className="w-8 h-8 rounded-full bg-[#3C2F2F] text-[#F3DFB0] flex items-center justify-center font-bold text-xs">
                                  {u.displayName.slice(0, 1).toUpperCase()}
                                </div>
                              )}
                              <div>
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <p className="font-bold text-[#3C2F2F]">
                                    {u.displayName}{' '}
                                    {isSelf && (
                                      <span className="text-[10px] font-bold text-[#B84A34]">(You)</span>
                                    )}
                                  </p>
                                  <UserRoleBadges
                                    ownerTag={u.ownerTag}
                                    staffRole={u.staffRole}
                                    customRoleBadge={u.customRoleBadge}
                                  />
                                </div>
                                <p className="text-[10px] text-[#6B5E58]">
                                  @{u.username || 'unset'} • {u.email}
                                </p>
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
                                {(u.staffRole && u.staffRole !== 'user'
                                  ? u.staffRole.replace(/_/g, ' ')
                                  : u.role
                                ).toUpperCase()}
                              </span>
                              <button
                                type="button"
                                onClick={() => requestToggleAdminRole(u)}
                                disabled={isSelf || isRootAdmin}
                                title={
                                  isRootAdmin
                                    ? 'Immutable Root Founder'
                                    : isSelf
                                    ? 'Cannot demote your own admin session'
                                    : undefined
                                }
                                className="px-2 py-1 rounded text-[10px] font-bold border border-[#3C2F2F]/30 hover:bg-[#3C2F2F] hover:text-white transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                              >
                                {isRootAdmin
                                  ? 'Founder Locked'
                                  : isSelf
                                  ? 'Self Protected'
                                  : u.role === 'admin'
                                  ? 'Revoke'
                                  : 'Make Admin'}
                              </button>
                            </div>
                          </td>
                          <td className="p-3">
                            <button
                              type="button"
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
                              type="button"
                              onClick={() => handleResetPassword(u)}
                              className="flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#D8CFC4] bg-[#FAF7F2] hover:bg-[#E6DDD0] text-[11px] font-bold text-[#3C2F2F] transition cursor-pointer"
                            >
                              <KeyRound className="w-3.5 h-3.5 text-[#B84A34]" />
                              <span>Reset</span>
                            </button>
                          </td>
                          <td className="p-3 text-right">
                            <select
                              value={u.status.state}
                              disabled={isSelf || isRootAdmin}
                              title={
                                isRootAdmin
                                  ? 'Root Founder cannot be muted or banned'
                                  : isSelf
                                  ? 'Cannot mute or ban your own account'
                                  : undefined
                              }
                              onChange={(e) =>
                                requestStatusChange(
                                  u,
                                  e.target.value as 'active' | 'muted' | 'banned',
                                  e.target.value === 'muted' ? 7 : undefined
                                )
                              }
                              className="text-xs p-1.5 rounded-lg border border-[#D8CFC4] font-bold cursor-pointer bg-white disabled:opacity-45 disabled:cursor-not-allowed"
                            >
                              <option value="active">Active</option>
                              <option value="muted">Mute (7d)</option>
                              <option value="banned">Ban Account</option>
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'team' && canManageTeam && (
            <div className="space-y-5">
              <div className="p-4 rounded-3xl bg-white border border-[#C5A059]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                <div>
                  <h4 className="font-serif font-bold text-sm text-[#3C2F2F]">
                    Cold-Start Explore Feed Seeding
                  </h4>
                  <p className="text-xs text-[#6B5E58]">
                    Publish official MEFE Editorial Pick capsules to Explore so new members never land on an empty feed.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const count = await storage.seedOfficialEditorialPosts(currentUser);
                    notify(
                      count > 0
                        ? `Published ${count} official MEFE Editorial Pick looks to Explore.`
                        : 'Official MEFE Editorial Pick looks are already live on Explore.'
                    );
                  }}
                  className="px-4 py-2.5 rounded-xl bg-[#3C2F2F] hover:bg-[#261E1D] text-[#F3DFB0] text-xs font-bold cursor-pointer shrink-0 min-h-[42px]"
                >
                  Seed Explore Picks
                </button>
              </div>

              <RoleManagementSection
                currentUser={currentUser}
                onUserUpdated={(updated) => {
                  setUsers(storage.getAllUsers());
                  setLogs(storage.getLogs());
                  if (updated.uid === currentUser.uid) onUpdateUser(updated);
                }}
              />
            </div>
          )}

          {activeTab === 'feedback' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-[#6B5E58]">
                  Member bug reports, feature requests, and account support tickets from{' '}
                  <code className="font-mono text-[#3C2F2F]">feedback/&#123;ticketId&#125;</code>.
                </p>
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: `All (${tickets.length})` },
                      { id: 'open', label: `Open (${tickets.filter((x) => x.status === 'open').length})` },
                      {
                        id: 'in_progress',
                        label: `In Progress (${tickets.filter((x) => x.status === 'in_progress').length})`,
                      },
                      {
                        id: 'resolved',
                        label: `Resolved (${tickets.filter((x) => x.status === 'resolved').length})`,
                      },
                    ] as const
                  ).map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setTicketFilter(pill.id)}
                      className={`px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer ${
                        ticketFilter === pill.id
                          ? 'bg-[#B84A34] text-white'
                          : 'bg-white border border-[#D8CFC4] text-[#3C2F2F]'
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredTickets.length === 0 ? (
                <div className="p-10 text-center rounded-2xl bg-white border border-[#D8CFC4] text-xs text-[#6B5E58]">
                  No feedback or bug tickets match this filter.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredTickets.map((tk) => {
                    const noteVal =
                      ticketNotes[tk.ticketId] !== undefined
                        ? ticketNotes[tk.ticketId]
                        : tk.adminNotes || '';
                    return (
                      <div
                        key={tk.ticketId}
                        className="p-4 rounded-2xl bg-white border border-[#D8CFC4] space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="px-2 py-0.5 rounded bg-[#3C2F2F] text-[#F3DFB0] text-[10px] font-bold uppercase">
                                {tk.category.replace('_', ' ')}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                  tk.status === 'resolved'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : tk.status === 'in_progress'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-rose-100 text-rose-800'
                                }`}
                              >
                                {tk.status.replace('_', ' ')}
                              </span>
                              <span className="text-xs font-bold text-[#3C2F2F]">
                                @{tk.username} ({tk.userEmail})
                              </span>
                            </div>
                            <p className="text-[11px] text-[#6B5E58] mt-1">
                              Platform: <strong>{tk.platform}</strong> • v{tk.appVersion} • Viewport:{' '}
                              <strong>{tk.viewport}</strong> • Route: <strong>{tk.currentRoute}</strong> •{' '}
                              {new Date(tk.createdAt).toLocaleString()}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5">
                            {(
                              [
                                { id: 'open', label: 'Open' },
                                { id: 'in_progress', label: 'In Progress' },
                                { id: 'resolved', label: 'Resolved' },
                              ] as const
                            ).map((st) => (
                              <button
                                key={st.id}
                                type="button"
                                onClick={() => handleUpdateTicketStatus(tk, st.id)}
                                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                                  tk.status === st.id
                                    ? 'bg-[#3C2F2F] text-white'
                                    : 'bg-[#FAF7F2] border border-[#D8CFC4] text-[#3C2F2F] hover:border-[#3C2F2F]'
                                }`}
                              >
                                {st.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <p className="text-xs text-[#3C2F2F] bg-[#FAF7F2] p-3 rounded-xl border border-[#EAE2D8] whitespace-pre-wrap leading-relaxed">
                          {tk.message}
                        </p>

                        {tk.screenshotUrl && (
                          <div>
                            <a
                              href={tk.screenshotUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-block"
                            >
                              <img
                                src={tk.screenshotUrl}
                                alt="Attached diagnostic screenshot"
                                className="max-h-44 rounded-xl border border-[#D8CFC4] object-contain bg-[#FAF7F2]"
                              />
                            </a>
                          </div>
                        )}

                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                          <input
                            type="text"
                            maxLength={500}
                            value={noteVal}
                            onChange={(e) =>
                              setTicketNotes((prev) => ({
                                ...prev,
                                [tk.ticketId]: e.target.value,
                              }))
                            }
                            placeholder="Internal staff triage note..."
                            className="flex-1 px-3 py-2 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8] text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => handleUpdateTicketStatus(tk, tk.status)}
                            className="px-3.5 py-2 rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold cursor-pointer shrink-0"
                          >
                            Save Note
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'retailers' && (
            <div className="space-y-5">
              <div className="p-3.5 rounded-2xl bg-[#C5A059]/15 border border-[#C5A059]/40 text-xs text-[#3C2F2F]">
                <strong>Security Standard:</strong> Retailer partner cards render strictly from structured data with HTTPS validation.
              </div>

              <form
                onSubmit={handleAddRetailer}
                className="p-4 rounded-2xl bg-white border border-[#D8CFC4] space-y-3"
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
                    className="p-2.5 rounded-xl border border-[#D8CFC4] bg-[#FAF7F2]"
                  />
                  <input
                    type="text"
                    value={newRetailerAffiliate}
                    onChange={(e) => setNewRetailerAffiliate(e.target.value)}
                    placeholder="Affiliate Partner ID (e.g. mefe_nap)"
                    className="p-2.5 rounded-xl border border-[#D8CFC4] bg-[#FAF7F2]"
                  />
                  <input
                    type="url"
                    value={newRetailerLogo}
                    onChange={(e) => setNewRetailerLogo(e.target.value)}
                    placeholder="HTTPS Logo Image URL"
                    className="p-2.5 rounded-xl border border-[#D8CFC4] bg-[#FAF7F2]"
                  />
                  <input
                    type="url"
                    required
                    value={newRetailerTemplate}
                    onChange={(e) => setNewRetailerTemplate(e.target.value)}
                    placeholder="https://store.com/search?q={query}&affid={affiliateId}"
                    className="p-2.5 rounded-xl border border-[#D8CFC4] bg-[#FAF7F2]"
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
                    className="p-3.5 rounded-2xl bg-white border border-[#D8CFC4] flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={r.logoUrl}
                        alt={r.name}
                        className="w-10 h-10 rounded-xl object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <h5 className="font-bold text-xs text-[#3C2F2F] flex items-center gap-1">
                          {r.name}
                          <ExternalLink className="w-3 h-3 text-[#C5A059]" />
                        </h5>
                        <p className="text-[10px] text-[#6B5E58] truncate">{r.searchUrlTemplate}</p>
                        <span className="text-[10px] font-semibold text-[#B84A34]">
                          Tag: {r.affiliateId}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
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
              <p className="text-xs text-[#6B5E58]">
                Community safety reports submitted by members for posts, comments, or profiles.
              </p>
              {reports.length === 0 ? (
                <div className="p-8 text-center rounded-2xl bg-white border border-[#D8CFC4] text-xs text-[#6B5E58]">
                  No open content reports. Community guidelines compliance is clear.
                </div>
              ) : (
                reports.map((rep) => (
                  <div
                    key={rep.reportId}
                    className="p-4 rounded-2xl bg-white border border-[#D8CFC4] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold uppercase">
                          {rep.targetType}
                        </span>
                        <span className="text-xs font-bold text-[#3C2F2F]">{rep.reason}</span>
                        <span className="text-[10px] uppercase font-bold text-[#6B5E58]">
                          ({rep.status})
                        </span>
                      </div>
                      {rep.details && (
                        <p className="text-xs text-[#3C2F2F] mt-1">{rep.details}</p>
                      )}
                      <p className="text-[11px] text-[#6B5E58] mt-1">
                        Target ID: {rep.targetId} • Reported {new Date(rep.createdAt).toLocaleString()}
                      </p>
                    </div>
                    {rep.status === 'open' && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleResolveReport(rep.reportId, 'action_taken')}
                          className="px-3 py-1.5 rounded-lg bg-[#B84A34] text-white text-xs font-bold cursor-pointer"
                        >
                          Action Taken
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResolveReport(rep.reportId, 'reviewed')}
                          className="px-3 py-1.5 rounded-lg bg-[#3C2F2F] text-white text-xs font-bold cursor-pointer"
                        >
                          Reviewed
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResolveReport(rep.reportId, 'dismissed')}
                          className="px-3 py-1.5 rounded-lg border border-[#D8CFC4] text-[#5C4D4D] text-xs font-bold cursor-pointer"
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
              <p className="text-xs text-[#6B5E58] mb-3">
                Immutable audit trail of administrative interventions.
              </p>
              {logs.length === 0 ? (
                <div className="p-8 text-center rounded-2xl bg-white border border-[#D8CFC4] text-xs text-[#6B5E58]">
                  No administrative audit entries recorded yet.
                </div>
              ) : (
                logs.map((log) => (
                  <div
                    key={log.logId}
                    className="p-3 rounded-2xl bg-white border border-[#D8CFC4] text-xs flex items-center justify-between gap-3"
                  >
                    <div>
                      <span className="font-bold text-[#B84A34] mr-2">[{log.actionType}]</span>
                      <span className="text-[#3C2F2F]">
                        Target: {log.targetUserId} — {log.details.reason || 'Admin action'}
                      </span>
                    </div>
                    <span className="text-[10px] text-[#6B5E58] shrink-0">
                      {new Date(log.timestamp).toLocaleString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        <div className="p-4 border-t border-[#E6DDD0] bg-[#F3EDE3] flex justify-end shrink-0">
          <button
            type="button"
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
