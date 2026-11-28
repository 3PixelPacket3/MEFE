import React, { useState, useRef } from 'react';
import {
  Heart,
  MessageCircle,
  Share2,
  Tag,
  Plus,
  X,
  Send,
  Sparkles,
  UserPlus,
  UserCheck,
  Shield,
  ShieldAlert,
  Users,
  Camera,
  Image as ImageIcon,
  Layers,
  Flag,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { Post, User, Outfit, ClosetItem } from '../../types';
import { translations, Language } from '../../i18n/translations';
import { storage } from '../../services/storageService';
import { CameraCaptureModal } from '../camera/CameraCaptureModal';
import { FriendsModal } from '../friends/FriendsModal';
import { compressImageToWebP, uploadImageToStorage } from '../../utils/imageUtils';
import { isNativePlatform, pickNativePhoto } from '../../utils/platform';

interface Props {
  posts: Post[];
  currentUser: User;
  outfits: Outfit[];
  closetItems: ClosetItem[];
  onToggleLike: (postId: string) => void;
  onAddComment: (postId: string, commentText: string) => void;
  onAddPost: (post: Post) => void;
  onUpdateUser?: (user: User) => void;
  onShopSimilar: (query: string) => void;
  lang: Language;
}

export const SocialFeedScreen: React.FC<Props> = ({
  posts,
  currentUser,
  outfits,
  onToggleLike,
  onAddComment,
  onAddPost,
  onUpdateUser,
  onShopSimilar,
  lang,
}) => {
  const [activeCommentsPostId, setActiveCommentsPostId] = useState<string | null>(null);
  const [commentInput, setCommentInput] = useState('');
  const [isNewPostModalOpen, setIsNewPostModalOpen] = useState(false);
  const [isFriendsModalOpen, setIsFriendsModalOpen] = useState(false);
  const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);
  const [cameraMode, setCameraMode] = useState<'camera' | 'gallery'>('camera');
  const [feedMode, setFeedMode] = useState<'friends_and_admin' | 'all'>('friends_and_admin');
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  // First-post Community Guidelines / EULA acceptance modal
  const [showGuidelinesModal, setShowGuidelinesModal] = useState(false);

  // Report modal state
  const [reportTarget, setReportTarget] = useState<{
    type: 'post' | 'comment';
    id: string;
    authorId: string;
    label: string;
  } | null>(null);
  const [reportReason, setReportReason] = useState('Inappropriate or offensive content');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // New post state: (1) Take Photo, (2) Choose from Camera Roll, (3) Share Saved Outfit
  const [sourceMode, setSourceMode] = useState<'camera' | 'roll' | 'saved_outfit'>('camera');
  const [caption, setCaption] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [pendingBlob, setPendingBlob] = useState<Blob | null>(null);
  const [selectedOutfitId, setSelectedOutfitId] = useState<string | null>(
    outfits[0]?.outfitId || null
  );
  const [isPublishing, setIsPublishing] = useState(false);

  const cameraRollInputRef = useRef<HTMLInputElement>(null);
  const t = translations[lang] || translations.en;

  const notify = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  // Social graph (re-evaluated on refreshTrigger)
  void refreshTrigger;
  const allUsers = storage.getAllUsers();
  const friends = storage.getFriends(currentUser.uid);
  const friendIds = new Set(friends.map((f) => f.uid));
  const blockedIds = new Set(storage.getBlockedUserIds(currentUser.uid));

  const filteredPosts = posts.filter((post) => {
    if (blockedIds.has(post.authorId)) return false;
    if (feedMode === 'all') return true;
    if (post.authorId === currentUser.uid) return true;
    if (friendIds.has(post.authorId)) return true;
    const author = allUsers.find((u) => u.uid === post.authorId);
    if (
      author?.role === 'admin' ||
      author?.email.toLowerCase() === 'oharajoshua333@gmail.com' ||
      post.authorId === 'admin_joshua'
    ) {
      return true;
    }
    return false;
  });

  const openShareLookFlow = () => {
    if (!currentUser.acceptedGuidelinesAt) {
      setShowGuidelinesModal(true);
    } else {
      setIsNewPostModalOpen(true);
    }
  };

  const handleAcceptGuidelines = () => {
    const updated: User = {
      ...currentUser,
      acceptedGuidelinesAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    storage.updateUser(updated);
    if (onUpdateUser) onUpdateUser(updated);
    setShowGuidelinesModal(false);
    setIsNewPostModalOpen(true);
  };

  const handleToggleFriend = (targetUid: string) => {
    if (friendIds.has(targetUid)) {
      storage.removeFriend(currentUser.uid, targetUid);
    } else {
      storage.addFriend(currentUser.uid, targetUid);
    }
    setRefreshTrigger((prev) => prev + 1);
  };

  const handleBlockUser = (targetUid: string, displayName: string) => {
    storage.blockUser(currentUser.uid, targetUid);
    setRefreshTrigger((prev) => prev + 1);
    notify(`Blocked ${displayName}. Their posts have been removed from your feed.`);
  };

  const handleSubmitReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget) return;
    storage.submitReport({
      reporterId: currentUser.uid,
      targetType: reportTarget.type,
      targetId: reportTarget.id,
      targetAuthorId: reportTarget.authorId,
      reason: reportReason,
    });
    setReportTarget(null);
    notify('Thank you. Your safety report has been logged for moderation review.');
  };

  const handleSendComment = (postId: string) => {
    if (!commentInput.trim()) return;
    onAddComment(postId, commentInput.trim());
    setCommentInput('');
  };

  const handleChooseFromCameraRoll = async () => {
    setSourceMode('roll');
    if (isNativePlatform()) {
      const uri = await pickNativePhoto('PHOTOS');
      if (uri) {
        const compressed = await compressImageToWebP(uri, 1400, 0.82);
        setMediaUrl(compressed.dataUrl);
        setPendingBlob(compressed.blob);
        return;
      }
    }
    cameraRollInputRef.current?.click();
  };

  const handleCameraRollFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToWebP(file, 1400, 0.82);
      setMediaUrl(compressed.dataUrl);
      setPendingBlob(compressed.blob);
    } catch {
      const reader = new FileReader();
      reader.onload = (ev) => {
        if (ev.target?.result) setMediaUrl(String(ev.target.result));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSelectSavedOutfit = (outfit: Outfit) => {
    setSourceMode('saved_outfit');
    setSelectedOutfitId(outfit.outfitId);
    setMediaUrl(outfit.aiTryOnUrl || outfit.previewImageUrl || '');
    setPendingBlob(null);
    if (!caption.trim()) {
      setCaption(`Dressing for ${outfit.moodTarget} in "${outfit.name}" ✨ #MEFE`);
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caption.trim() && !mediaUrl) return;
    setIsPublishing(true);

    try {
      const postId = `post_${Date.now()}`;
      let finalMediaUrl: string | null = mediaUrl.trim() || null;
      let mediaStoragePath: string | null = null;

      if (pendingBlob && finalMediaUrl) {
        const path = `posts/${postId}/look.webp`;
        const uploaded = await uploadImageToStorage(pendingBlob, path, finalMediaUrl);
        finalMediaUrl = uploaded.downloadUrl;
        mediaStoragePath = uploaded.storagePath;
      }

      const linkedOutfit = outfits.find((o) => o.outfitId === selectedOutfitId);
      const newPost: Post = {
        postId,
        authorId: currentUser.uid,
        authorDisplayName: currentUser.displayName,
        authorPhotoURL: currentUser.photoURL,
        mediaUrl: finalMediaUrl,
        mediaStoragePath,
        caption: caption.trim().slice(0, 500),
        outfitId: selectedOutfitId,
        taggedItemCount: linkedOutfit ? linkedOutfit.itemIds.length : finalMediaUrl ? 1 : 0,
        likeCount: 0,
        commentCount: 0,
        likedByMe: false,
        comments: [],
        createdAt: new Date().toISOString(),
      };

      onAddPost(newPost);
      setIsNewPostModalOpen(false);
      setCaption('');
      setMediaUrl('');
      setPendingBlob(null);
      notify('Your look is live in the MEFE feed!');
    } finally {
      setIsPublishing(false);
    }
  };

  return (
    <div className="space-y-6 max-w-xl mx-auto pb-12">
      {toastMsg && (
        <div className="p-3 rounded-2xl bg-[#3C2F2F] text-white text-xs font-semibold flex items-center gap-2 shadow-md">
          <CheckCircle2 className="w-4 h-4 text-[#C5A059] shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-serif font-extrabold text-2xl sm:text-3xl text-[#3C2F2F] tracking-tight">
            {t.socialTitle}
          </h2>
          <p className="text-xs text-[#6E5E5E]">
            Share looks from your Camera, Camera Roll, or saved Avatar Studio outfits.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsFriendsModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-white border border-[#D9CFC4] hover:bg-[#F3EDE3] text-[#3C2F2F] text-xs font-bold transition shadow-2xs cursor-pointer min-h-[44px]"
          >
            <Users className="w-4 h-4 text-[#E2725B]" />
            <span>Friends ({friends.length})</span>
          </button>

          <button
            onClick={openShareLookFlow}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold shadow-md shadow-[#B84A34]/25 transition cursor-pointer min-h-[44px]"
          >
            <Plus className="w-4 h-4" />
            <span>{t.shareLook}</span>
          </button>
        </div>
      </div>

      {/* Feed Visibility Ribbon */}
      <div className="flex items-center justify-between p-1.5 bg-[#F3EDE3] border border-[#E6DDD0] rounded-2xl">
        <div className="flex items-center gap-1 flex-1">
          <button
            onClick={() => setFeedMode('friends_and_admin')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer min-h-[40px] ${
              feedMode === 'friends_and_admin'
                ? 'bg-[#3C2F2F] text-white shadow-xs'
                : 'text-[#5C4D4D] hover:bg-white'
            }`}
          >
            <Shield className="w-3.5 h-3.5 text-[#C5A059]" />
            <span>Friends & Admin</span>
          </button>
          <button
            onClick={() => setFeedMode('all')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer min-h-[40px] ${
              feedMode === 'all'
                ? 'bg-[#3C2F2F] text-white shadow-xs'
                : 'text-[#5C4D4D] hover:bg-white'
            }`}
          >
            <Users className="w-3.5 h-3.5 text-[#E2725B]" />
            <span>All Community</span>
          </button>
        </div>
      </div>

      {/* Feed Posts */}
      <div className="space-y-6">
        {filteredPosts.length === 0 ? (
          <div className="p-8 text-center bg-white rounded-3xl border border-[#E6DDD0] shadow-xs space-y-3">
            <Users className="w-10 h-10 text-[#8C7C7C] mx-auto opacity-50" />
            <h4 className="font-serif font-bold text-base text-[#3C2F2F]">No Posts in this Feed</h4>
            <p className="text-xs text-[#6E5E5E] max-w-sm mx-auto">
              Switch to All Community or share your first look from your Camera Roll or Saved Outfits!
            </p>
            <button
              onClick={() => setFeedMode('all')}
              className="px-5 py-2.5 rounded-xl bg-[#B84A34] text-white text-xs font-bold cursor-pointer min-h-[44px]"
            >
              View All Community
            </button>
          </div>
        ) : (
          filteredPosts.map((post) => {
            const isCommentsOpen = activeCommentsPostId === post.postId;
            const linkedOutfit = outfits.find((o) => o.outfitId === post.outfitId);
            const isMe = post.authorId === currentUser.uid;
            const isFriend = friendIds.has(post.authorId);
            const author = allUsers.find((u) => u.uid === post.authorId);
            const isAdmin =
              author?.role === 'admin' ||
              author?.email.toLowerCase() === 'oharajoshua333@gmail.com' ||
              post.authorId === 'admin_joshua';

            return (
              <article
                key={post.postId}
                className="rounded-3xl bg-white border border-[#E6DDD0] shadow-md overflow-hidden transition"
              >
                {/* Header */}
                <div className="p-4 flex items-center justify-between border-b border-[#F3EDE3] gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={post.authorPhotoURL}
                      alt={post.authorDisplayName}
                      className="w-10 h-10 rounded-full object-cover border border-[#C5A059] shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="font-bold text-sm text-[#3C2F2F] leading-tight truncate">
                          {post.authorDisplayName}
                        </h3>
                        {isAdmin && (
                          <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#3C2F2F] text-[#F3DFB0]">
                            <Shield className="w-2.5 h-2.5 text-[#C5A059]" /> Admin
                          </span>
                        )}
                        {!isMe && (
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => handleToggleFriend(post.authorId)}
                              className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold transition cursor-pointer ${
                                isFriend
                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                                  : 'bg-[#E2725B]/15 text-[#B84A34] hover:bg-[#B84A34] hover:text-white'
                              }`}
                            >
                              {isFriend ? (
                                <>
                                  <UserCheck className="w-3 h-3" /> Friends
                                </>
                              ) : (
                                <>
                                  <UserPlus className="w-3 h-3" /> Add
                                </>
                              )}
                            </button>
                            <button
                              onClick={() =>
                                setReportTarget({
                                  type: 'post',
                                  id: post.postId,
                                  authorId: post.authorId,
                                  label: `Post by ${post.authorDisplayName}`,
                                })
                              }
                              className="p-1.5 rounded-full text-[#8C7C7C] hover:text-amber-700 hover:bg-amber-50 transition cursor-pointer"
                              title="Report Post"
                            >
                              <Flag className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleBlockUser(post.authorId, post.authorDisplayName)}
                              className="p-1.5 rounded-full text-[#8C7C7C] hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                              title="Block User"
                            >
                              <ShieldAlert className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                      <p className="text-[10px] text-[#8C7C7C]">
                        {new Date(post.createdAt).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </p>
                    </div>
                  </div>

                  {post.taggedItemCount > 0 && (
                    <button
                      onClick={() =>
                        onShopSimilar(linkedOutfit ? linkedOutfit.name : 'terracotta chic outfit')
                      }
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#FAF7F2] border border-[#E6DDD0] hover:border-[#C5A059] text-[11px] font-semibold text-[#3C2F2F] transition cursor-pointer shrink-0"
                    >
                      <Tag className="w-3 h-3 text-[#B84A34]" />
                      <span>
                        {post.taggedItemCount} {t.taggedItems}
                      </span>
                    </button>
                  )}
                </div>

                {/* Body */}
                {post.mediaUrl ? (
                  <div className="relative aspect-[4/5] bg-[#F3EDE3] overflow-hidden">
                    <img
                      src={post.mediaUrl}
                      alt="Outfit Look"
                      className="w-full h-full object-cover"
                    />
                    {linkedOutfit && (
                      <div className="absolute bottom-3 left-3 right-3 p-3 rounded-2xl bg-[#3C2F2F]/80 backdrop-blur-md text-white text-xs flex items-center justify-between">
                        <div>
                          <p className="font-bold text-[#F3DFB0]">{linkedOutfit.name}</p>
                          <p className="text-[11px] opacity-85">{linkedOutfit.moodTarget}</p>
                        </div>
                        <span className="text-[10px] px-2 py-1 rounded-full bg-white/15 uppercase tracking-wider font-bold">
                          Ensemble
                        </span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-8 bg-gradient-to-br from-[#3C2F2F] via-[#2D2323] to-[#1E1717] text-white flex flex-col justify-center min-h-[240px] relative overflow-hidden">
                    <div className="text-[#C5A059]/30 font-serif text-7xl absolute top-2 left-4 select-none">
                      “
                    </div>
                    <p className="relative z-10 font-serif italic text-base sm:text-lg text-white leading-relaxed text-center px-4">
                      {post.caption}
                    </p>
                  </div>
                )}

                {/* Actions */}
                <div className="p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <button
                        onClick={() => onToggleLike(post.postId)}
                        className={`flex items-center gap-1.5 text-xs font-bold transition cursor-pointer min-h-[40px] ${
                          post.likedByMe ? 'text-[#B84A34]' : 'text-[#5C4D4D] hover:text-[#B84A34]'
                        }`}
                      >
                        <Heart
                          className={`w-5 h-5 ${post.likedByMe ? 'fill-current text-[#B84A34]' : ''}`}
                        />
                        <span>{post.likeCount}</span>
                      </button>

                      <button
                        onClick={() => setActiveCommentsPostId(isCommentsOpen ? null : post.postId)}
                        className="flex items-center gap-1.5 text-xs font-bold text-[#5C4D4D] hover:text-[#3C2F2F] transition cursor-pointer min-h-[40px]"
                      >
                        <MessageCircle className="w-5 h-5 text-[#8C7C7C]" />
                        <span>{post.comments ? post.comments.length : post.commentCount}</span>
                      </button>
                    </div>

                    <button
                      onClick={() => {
                        if (navigator.share) {
                          navigator
                            .share({
                              title: `Look by ${post.authorDisplayName}`,
                              text: post.caption,
                              url: window.location.href,
                            })
                            .catch(() => {});
                        }
                      }}
                      className="p-2 rounded-full hover:bg-[#F3EDE3] text-[#8C7C7C] hover:text-[#3C2F2F] transition cursor-pointer"
                    >
                      <Share2 className="w-4 h-4" />
                    </button>
                  </div>

                  {post.mediaUrl && (
                    <div className="text-xs text-[#3C2F2F]">
                      <span className="font-bold mr-1.5">{post.authorDisplayName}</span>
                      <span className="text-[#5C4D4D] leading-relaxed">{post.caption}</span>
                    </div>
                  )}

                  {/* Comments */}
                  {isCommentsOpen && (
                    <div className="pt-3 border-t border-[#F3EDE3] space-y-3">
                      <div className="space-y-2 max-h-48 overflow-y-auto">
                        {post.comments && post.comments.length > 0 ? (
                          post.comments.map((comment) => (
                            <div key={comment.commentId} className="flex items-start gap-2 text-xs">
                              <img
                                src={comment.authorPhotoURL}
                                alt=""
                                className="w-6 h-6 rounded-full object-cover shrink-0 mt-0.5"
                              />
                              <div className="p-2.5 rounded-2xl bg-[#FAF7F2] border border-[#E6DDD0] flex-1 flex items-start justify-between gap-2">
                                <div>
                                  <span className="font-bold text-[#3C2F2F] block">
                                    {comment.authorDisplayName}
                                  </span>
                                  <span className="text-[#5C4D4D]">{comment.text}</span>
                                </div>
                                {comment.authorId !== currentUser.uid && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setReportTarget({
                                        type: 'comment',
                                        id: comment.commentId,
                                        authorId: comment.authorId,
                                        label: `Comment by ${comment.authorDisplayName}`,
                                      })
                                    }
                                    className="text-[#8C7C7C] hover:text-rose-600 p-1 cursor-pointer"
                                    title="Report comment"
                                  >
                                    <Flag className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </div>
                          ))
                        ) : (
                          <p className="text-[11px] text-[#8C7C7C] italic text-center py-1">
                            No comments yet. Start the style conversation!
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={commentInput}
                          onChange={(e) => setCommentInput(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && handleSendComment(post.postId)}
                          placeholder={t.writeComment}
                          className="flex-1 px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#D9CFC4] text-[#3C2F2F] focus:outline-none focus:border-[#B84A34]"
                        />
                        <button
                          onClick={() => handleSendComment(post.postId)}
                          className="p-2.5 rounded-xl bg-[#3C2F2F] text-white hover:bg-[#251D1D] transition cursor-pointer min-w-[44px] min-h-[44px] flex items-center justify-center"
                        >
                          <Send className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Share Your Look Modal (Take Photo, Choose from Camera Roll, Share Saved Outfit) */}
      {isNewPostModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs safe-modal overflow-y-auto">
          <div className="w-full max-w-md bg-[#FAF7F2] rounded-3xl p-5 sm:p-6 shadow-2xl border border-[#C5A059]/30 animate-in zoom-in-95 my-auto max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#E6DDD0] mb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#B84A34] text-white flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-[#F3DFB0]" />
                </div>
                <h3 className="font-serif font-bold text-lg text-[#3C2F2F]">Share Your Look</h3>
              </div>
              <button
                onClick={() => setIsNewPostModalOpen(false)}
                className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[#7A6A6A] hover:bg-[#E6DDD0] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePost} className="space-y-4">
              {/* 3 Clear Media Options */}
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-[#5C4D4D] block mb-2">
                  Choose Media Source
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSourceMode('camera');
                      setCameraMode('camera');
                      setIsCameraModalOpen(true);
                    }}
                    className={`flex flex-col items-center justify-center gap-1 py-3 px-2 rounded-2xl border text-center transition cursor-pointer min-h-[72px] ${
                      sourceMode === 'camera'
                        ? 'bg-[#B84A34] text-white border-[#B84A34] shadow-sm'
                        : 'bg-white text-[#3C2F2F] border-[#D9CFC4] hover:border-[#C5A059]'
                    }`}
                  >
                    <Camera className="w-5 h-5" />
                    <span className="text-[11px] font-bold">Take Photo</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleChooseFromCameraRoll}
                    className={`flex flex-col items-center justify-center gap-1 py-3 px-2 rounded-2xl border text-center transition cursor-pointer min-h-[72px] ${
                      sourceMode === 'roll'
                        ? 'bg-[#B84A34] text-white border-[#B84A34] shadow-sm'
                        : 'bg-white text-[#3C2F2F] border-[#D9CFC4] hover:border-[#C5A059]'
                    }`}
                  >
                    <ImageIcon className="w-5 h-5" />
                    <span className="text-[11px] font-bold">Camera Roll</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSourceMode('saved_outfit')}
                    className={`flex flex-col items-center justify-center gap-1 py-3 px-2 rounded-2xl border text-center transition cursor-pointer min-h-[72px] ${
                      sourceMode === 'saved_outfit'
                        ? 'bg-[#B84A34] text-white border-[#B84A34] shadow-sm'
                        : 'bg-white text-[#3C2F2F] border-[#D9CFC4] hover:border-[#C5A059]'
                    }`}
                  >
                    <Layers className="w-5 h-5" />
                    <span className="text-[11px] font-bold">Saved Outfit</span>
                  </button>
                </div>

                {/* Camera Roll file input — intentionally NO capture attribute */}
                <input
                  ref={cameraRollInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleCameraRollFileChange}
                />
              </div>

              {/* Saved Outfit Picker */}
              {sourceMode === 'saved_outfit' && (
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-[#5C4D4D] block">
                    Select from Your Saved Outfits
                  </label>
                  {outfits.length === 0 ? (
                    <p className="text-xs text-[#7A6A6A] italic">
                      No saved outfits yet. Build one in Avatar Studio!
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 gap-2 max-h-44 overflow-y-auto">
                      {outfits.map((o) => (
                        <button
                          key={o.outfitId}
                          type="button"
                          onClick={() => handleSelectSavedOutfit(o)}
                          className={`p-2 rounded-xl border text-left flex items-center gap-2 transition cursor-pointer ${
                            selectedOutfitId === o.outfitId
                              ? 'border-[#B84A34] bg-[#B84A34]/10'
                              : 'border-[#E6DDD0] bg-white hover:border-[#C5A059]'
                          }`}
                        >
                          {o.previewImageUrl && (
                            <img
                              src={o.previewImageUrl}
                              alt={o.name}
                              className="w-10 h-12 rounded-lg object-cover shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="text-[11px] font-bold text-[#3C2F2F] truncate">{o.name}</p>
                            <p className="text-[9px] text-[#B84A34] truncate">{o.moodTarget}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Preview with Crop/Edit Option */}
              {mediaUrl && (
                <div className="relative rounded-2xl overflow-hidden border border-[#C5A059]/50 aspect-[4/5] max-h-64 bg-[#F3EDE3] mx-auto">
                  <img src={mediaUrl} alt="Look Preview" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => {
                      setMediaUrl('');
                      setPendingBlob(null);
                    }}
                    className="absolute top-2 right-2 p-2 rounded-full bg-black/65 text-white hover:bg-black/85 transition cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Caption */}
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-[#5C4D4D] block mb-1">
                  Caption & Feeling Story *
                </label>
                <textarea
                  rows={3}
                  required
                  maxLength={500}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="What feeling did you dress for today?"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D9CFC4] bg-white text-[#3C2F2F] focus:border-[#B84A34] focus:outline-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-[#E6DDD0]">
                <button
                  type="button"
                  onClick={() => setIsNewPostModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-[#5C4D4D] hover:bg-[#E6DDD0] min-h-[44px] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPublishing}
                  className="px-5 py-2.5 rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold shadow-md cursor-pointer min-h-[44px] flex items-center gap-2 disabled:opacity-60"
                >
                  {isPublishing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Publish Look</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* First-Post Community Guidelines & EULA Modal */}
      {showGuidelinesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs safe-modal">
          <div className="w-full max-w-md bg-[#FAF7F2] rounded-3xl p-6 shadow-2xl border border-[#C5A059]/40 space-y-4">
            <div className="flex items-center gap-2.5">
              <Shield className="w-6 h-6 text-[#B84A34]" />
              <h3 className="font-serif font-bold text-lg text-[#3C2F2F]">
                MEFE Community Guidelines
              </h3>
            </div>
            <p className="text-xs text-[#5C4D4D] leading-relaxed">
              Before posting to the MEFE Community Feed, please agree to our zero-tolerance safety standards:
            </p>
            <ul className="text-xs text-[#3C2F2F] list-disc pl-5 space-y-1.5">
              <li>Share only original outfit photos or content you have rights to post.</li>
              <li>Zero tolerance for harassment, bullying, hate speech, or explicit/nonconsensual imagery.</li>
              <li>Members can report or block objectionable content anytime; moderators review reports within 24 hours.</li>
            </ul>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowGuidelinesModal(false)}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-[#5C4D4D] hover:bg-[#E6DDD0] min-h-[44px]"
              >
                Not Now
              </button>
              <button
                type="button"
                onClick={handleAcceptGuidelines}
                className="px-5 py-2.5 rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold min-h-[44px] cursor-pointer"
              >
                I Agree & Continue
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Post / Comment Modal */}
      {reportTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs safe-modal">
          <form
            onSubmit={handleSubmitReport}
            className="w-full max-w-sm bg-[#FAF7F2] rounded-3xl p-5 shadow-2xl border border-[#E6DDD0] space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif font-bold text-base text-[#3C2F2F] flex items-center gap-2">
                <Flag className="w-4 h-4 text-rose-600" /> Report Content
              </h3>
              <button type="button" onClick={() => setReportTarget(null)} className="p-1">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#6E5E5E]">Reporting: {reportTarget.label}</p>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-[#D9CFC4] bg-white text-[#3C2F2F]"
            >
              <option>Inappropriate or offensive content</option>
              <option>Harassment or bullying</option>
              <option>Spam or misleading affiliate link</option>
              <option>Nonconsensual or infringing imagery</option>
            </select>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-[#5C4D4D]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}

      <CameraCaptureModal
        isOpen={isCameraModalOpen}
        onClose={() => setIsCameraModalOpen(false)}
        initialMode={cameraMode}
        onCapture={(imgData, blob) => {
          setMediaUrl(imgData);
          if (blob) setPendingBlob(blob);
        }}
        title="Capture & Crop Look"
      />

      <FriendsModal
        isOpen={isFriendsModalOpen}
        onClose={() => setIsFriendsModalOpen(false)}
        currentUser={currentUser}
        onFriendshipUpdated={() => setRefreshTrigger((prev) => prev + 1)}
        lang={lang}
      />
    </div>
  );
};
