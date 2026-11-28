import React from 'react';
import {
  X,
  Bell,
  Heart,
  MessageCircle,
  UserPlus,
  Check,
  User as UserIcon,
  CheckCheck,
} from 'lucide-react';
import { NotificationItem, FollowRequestRecord, User } from '../../types';
import { storage } from '../../services/storageService';
import { Language, translations } from '../../i18n/translations';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User;
  notifications: NotificationItem[];
  followRequests: FollowRequestRecord[];
  lang?: Language;
  onMarkAllRead: () => void;
  onMarkOneRead: (notificationId: string) => void;
  onAcceptRequest: (req: FollowRequestRecord) => void;
  onDeclineRequest: (reqId: string) => void;
  onOpenUserProfile: (user: User) => void;
}

export const NotificationsDrawer: React.FC<Props> = ({
  isOpen,
  onClose,
  notifications,
  followRequests,
  lang = 'en',
  onMarkAllRead,
  onMarkOneRead,
  onAcceptRequest,
  onDeclineRequest,
  onOpenUserProfile,
}) => {
  if (!isOpen) return null;

  const t = translations[lang] || translations.en;
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const openActor = (uid: string) => {
    const u = storage.getUserByUid(uid);
    if (u) {
      onClose();
      onOpenUserProfile(u);
    }
  };

  const renderMessage = (n: NotificationItem) => {
    switch (n.type) {
      case 'like':
        return 'liked your look.';
      case 'comment':
        return n.commentPreview ? `commented: “${n.commentPreview}”` : 'commented on your look.';
      case 'follow':
        return 'started following you.';
      case 'follow_request':
        return 'requested to follow you.';
      case 'follow_accepted':
        return 'accepted your follow request.';
      case 'mention':
        return 'mentioned you in a look.';
      default:
        return 'interacted with your profile.';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-xs">
      <div className="w-full max-w-md bg-[#FAF7F2] h-[100dvh] shadow-2xl border-l border-[#EAE2D8] flex flex-col">
        {/* Header */}
        <div className="p-5 safe-pt bg-[#3C2F2F] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#B84A34] flex items-center justify-center">
              <Bell className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="font-serif font-bold text-lg leading-tight">{t.notificationsTitle}</h2>
              <p className="text-xs text-[#E6DDD0]">
                {unreadCount > 0 ? `${unreadCount}` : t.allCaughtUp}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" /> {t.markAllRead}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-white/80 hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {/* Pending Follow Requests Queue */}
          {followRequests.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#3C2F2F]">
                Follow Requests ({followRequests.length})
              </h3>
              {followRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-3.5 rounded-2xl bg-white border border-[#EAE2D8] shadow-2xs flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => openActor(req.requesterId)}
                    className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
                  >
                    <div className="w-10 h-10 rounded-full bg-[#F3EDE3] overflow-hidden shrink-0 flex items-center justify-center">
                      {req.requesterPhotoURL ? (
                        <img src={req.requesterPhotoURL} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <UserIcon className="w-5 h-5 text-[#6B5E58]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#3C2F2F] truncate">
                        {req.requesterDisplayName}
                      </p>
                      <p className="text-[11px] text-[#6B5E58] truncate">@{req.requesterUsername}</p>
                    </div>
                  </button>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onAcceptRequest(req)}
                      className="px-3 py-1.5 rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold cursor-pointer"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeclineRequest(req.id)}
                      className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#D8CFC4] text-[#3C2F2F] text-xs font-bold cursor-pointer"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Activity Feed */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#3C2F2F]">
              Recent Activity
            </h3>
            {notifications.length === 0 ? (
              <div className="p-10 rounded-3xl bg-white border border-[#EAE2D8] text-center space-y-2">
                <Bell className="w-8 h-8 mx-auto text-[#A67F38]" />
                <p className="text-xs font-bold text-[#3C2F2F]">No notifications yet</p>
                <p className="text-xs text-[#6B5E58]">
                  Likes, comments, new followers, and follow requests will appear here.
                </p>
              </div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.notificationId}
                  onClick={() => {
                    if (!n.isRead) onMarkOneRead(n.notificationId);
                    openActor(n.actorId);
                  }}
                  className={`p-3.5 rounded-2xl border transition flex items-center justify-between gap-3 cursor-pointer ${
                    n.isRead
                      ? 'bg-white border-[#EAE2D8]'
                      : 'bg-[#FAF7F2] border-[#B84A34]/40 ring-1 ring-[#B84A34]/15'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative w-10 h-10 rounded-full bg-[#F3EDE3] overflow-hidden shrink-0 flex items-center justify-center">
                      {n.actorPhotoURL ? (
                        <img src={n.actorPhotoURL} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <UserIcon className="w-5 h-5 text-[#6B5E58]" />
                      )}
                      <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#3C2F2F] text-white flex items-center justify-center">
                        {n.type === 'like' ? (
                          <Heart className="w-2.5 h-2.5 fill-current text-[#E2725B]" />
                        ) : n.type === 'comment' ? (
                          <MessageCircle className="w-2.5 h-2.5" />
                        ) : (
                          <UserPlus className="w-2.5 h-2.5" />
                        )}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-[#3C2F2F] leading-snug">
                        <strong className="font-bold">@{n.actorUsername}</strong> {renderMessage(n)}
                      </p>
                      <p className="text-[10px] text-[#6B5E58] mt-0.5">
                        {new Date(n.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </div>

                  {n.targetPostThumbUrl ? (
                    <img
                      src={n.targetPostThumbUrl}
                      alt=""
                      className="w-10 h-10 rounded-lg object-cover shrink-0 border border-[#EAE2D8]"
                    />
                  ) : !n.isRead ? (
                    <span className="w-2.5 h-2.5 rounded-full bg-[#B84A34] shrink-0" />
                  ) : (
                    <Check className="w-3.5 h-3.5 text-[#6B5E58] shrink-0" />
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
