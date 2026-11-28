import React, { useState, useRef, useEffect } from 'react';
import {
  Heart,
  MessageCircle,
  Tag,
  Plus,
  X,
  Send,
  Shield,
  ShieldAlert,
  Camera,
  Image as ImageIcon,
  Layers,
  Flag,
  CheckCircle2,
  Loader2,
  MoreHorizontal,
  Bookmark,
  Link as LinkIcon,
  Pencil,
  Trash2,
  VolumeX,
  ShoppingBag,
  User as UserIcon,
  Globe,
  Users,
  Lock,
  Award,
  Compass,
} from 'lucide-react';
import {
  Post,
  User,
  Outfit,
  ClosetItem,
  PostVisibility,
  ReportReason,
  TaggedClosetSnapshot,
} from '../../types';
import { translations, Language } from '../../i18n/translations';
import { storage } from '../../services/storageService';
import { CameraCaptureModal } from '../camera/CameraCaptureModal';
import { UserRoleBadges } from '../common/UserRoleBadges';
import { PullToRefresh } from '../common/PullToRefresh';
import { compressImageToWebP, uploadImageToStorage } from '../../utils/imageUtils';
import { isNativePlatform, pickNativePhoto, shareNativeUrl } from '../../utils/platform';

interface Props {
  posts: Post[];
  currentUser: User;
  outfits: Outfit[];
  closetItems: ClosetItem[];
  highlightedPostId?: string | null;
  onToggleLike: (postId: string) => void;
  onToggleBookmark: (post: Post) => void;
  onAddComment: (postId: string, commentText: string) => void;
  onDeleteComment: (postId: string, commentId: string) => void;
  onAddPost: (post: Post) => void;
  onEditPostCaption: (postId: string, newCaption: string) => void;
  onDeletePost: (postId: string) => void;
  onUpdateUser: (user: User) => void;
  onOpenUserProfile: (user: User) => void;
  onShopSimilar: (query: string, item?: TaggedClosetSnapshot) => void;
  onSocialUpdated: () => void;
  lang: Language;
}

export const SocialFeedScreen: React.FC<Props> = ({
  posts,
  currentUser,
  outfits,
  closetItems,
  highlightedPostId = null,
  onToggleLike,
  onToggleBookmark,
  onAddComment,
  onDeleteComment,
  onAddPost,
  onEditPostCaption,
  onDeletePost,
  onUpdateUser,
  onOpenUserProfile,
  onShopSimilar,
  onSocialUpdated,
  lang,
}) => {
  const [feedMode, setFeedMode] = useState<'explore' | 'following'>('explore');
  const [isNewPostModalOpen, setIsNewPostModalOpen] = useState(false);
  const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);
  const [showGuidelinesModal, setShowGuidelinesModal] = useState(false);

  // Active post drawers & menus
  const [openMenuPostId, setOpenMenuPostId] = useState<string | null>(null);
  const [commentsDrawerPostId, setCommentsDrawerPostId] = useState<string | null>(null);
  const [taggedItemsPost, setTaggedItemsPost] = useState<Post | null>(null);
  const [editingPost, setEditingPost] = useState<Post | null>(null);
  const [editCaptionInput, setEditCaptionInput] = useState('');
  const [deletingPostId, setDeletingPostId] = useState<string | null>(null);
  const [commentInput, setCommentInput] = useState('');

  // Report modal
  const [reportTarget, setReportTarget] = useState<{
    type: 'post' | 'comment';
    id: string;
    ownerId: string;
    label: string;
  } | null>(null);
  const [reportReason, setReportReason] = useState<ReportReason>('harassment');
  const [reportDetails, setReportDetails] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // New Post Form
  const [sourceMode, setSourceMode] = useState<'camera' | 'roll' | 'saved_outfit'>('camera');
  const [visibility, setVisibility] = useState<PostVisibility>(
    currentUser.settings.privacy.defaultPostVisibility || 'everyone'
  );
  const [caption, setCaption] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [pendingBlob, setPendingBlob] = useState<Blob | null>(null);
  const [selectedOutfitId, setSelectedOutfitId] = useState<string | null>(null);
  const [isEditorialFeatured, setIsEditorialFeatured] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);

  const cameraRollInputRef = useRef<HTMLInputElement>(null);
  const t = translations[lang] || translations.en;

  const canFeatureEditorial =
    currentUser.role === 'admin' ||
    currentUser.ownerTag ||
    currentUser.staffRole === 'head_of_content' ||
    currentUser.staffRole === 'head_admin' ||
    currentUser.staffRole === 'co_owner';

  const notify = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  useEffect(() => {
    if (!highlightedPostId) return;
    setFeedMode('explore');
    const el = document.getElementById(`mefe-post-${highlightedPostId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlightedPostId, posts.length]);

  const followingIds = new Set(storage.getFollowing(currentUser.uid).map((f) => f.followingId));

  // Derive Explore (editorial featured pinned first, then chronological public posts) vs Following
  void posts;
  const visiblePosts =
    feedMode === 'following'
      ? storage.getFollowingFeedPosts(currentUser.uid)
      : storage.getExploreFeedPosts(currentUser.uid);

  const activeCommentsPost = posts.find((p) => p.postId === commentsDrawerPostId) || null;

  const openShareLookFlow = () => {
    if (!currentUser.acceptedGuidelinesAt) {
      setShowGuidelinesModal(true);
    } else {
      setVisibility(currentUser.settings.privacy.defaultPostVisibility || 'everyone');
      setIsNewPostModalOpen(true);
    }
  };

  const handleAcceptGuidelines = () => {
    const updated = storage.updateUserProfile({
      ...currentUser,
      acceptedGuidelinesAt: new Date().toISOString(),
    });
    onUpdateUser(updated);
    setShowGuidelinesModal(false);
    setIsNewPostModalOpen(true);
  };

  const handleOpenAuthor = (uid: string) => {
    const found = storage.getUserByUid(uid);
    if (found) onOpenUserProfile(found);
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
    const compressed = await compressImageToWebP(file, 1400, 0.82);
    setMediaUrl(compressed.dataUrl);
    setPendingBlob(compressed.blob);
  };

  const handleSelectSavedOutfit = (outfit: Outfit) => {
    setSourceMode('saved_outfit');
    setSelectedOutfitId(outfit.outfitId);
    setMediaUrl(outfit.previewImageUrl || '');
    setPendingBlob(null);
    if (!caption.trim()) {
      setCaption(`Dressing for ${outfit.moodTarget} in "${outfit.name}" #MEFE`);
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
        const uploaded = await uploadImageToStorage(
          pendingBlob,
          `posts/${postId}/look.webp`,
          finalMediaUrl
        );
        finalMediaUrl = uploaded.downloadUrl;
        mediaStoragePath = uploaded.storagePath;
      }

      const linkedOutfit = outfits.find((o) => o.outfitId === selectedOutfitId);
      const taggedItems: TaggedClosetSnapshot[] = linkedOutfit
        ? closetItems
            .filter((ci) => linkedOutfit.itemIds.includes(ci.itemId))
            .map((ci) => ({
              itemId: ci.itemId,
              name: ci.name,
              category: ci.category,
              colors: ci.colors,
              imageUrl: ci.imageUrl,
            }))
        : [];

      const newPost: Post = {
        postId,
        authorId: currentUser.uid,
        authorDisplayName: currentUser.displayName,
        authorUsername: currentUser.username || currentUser.displayNameLower,
        authorPhotoURL: currentUser.photoURL,
        authorOwnerTag: currentUser.ownerTag,
        authorRoleBadge: currentUser.customRoleBadge,
        isEditorialFeatured: canFeatureEditorial && visibility === 'everyone' ? isEditorialFeatured : false,
        visibility,
        mediaUrl: finalMediaUrl,
        mediaStoragePath,
        caption: caption.trim().slice(0, 500),
        outfitId: selectedOutfitId,
        taggedItems,
        taggedItemCount: taggedItems.length,
        likeCount: 0,
        commentCount: 0,
        bookmarkCount: 0,
        likedByMe: false,
        bookmarkedByMe: false,
        comments: [],
        likes: [],
        editedAt: null,
        createdAt: new Date().toISOString(),
      };

      onAddPost(newPost);
      setIsNewPostModalOpen(false);
      setCaption('');
      setMediaUrl('');
      setPendingBlob(null);
      setSelectedOutfitId(null);
      setIsEditorialFeatured(false);
      notify('Your look is live.');
    } finally {
      setIsPublishing(false);
    }
  };

  const handleSendComment = () => {
    if (!activeCommentsPost || !commentInput.trim()) return;
    onAddComment(activeCommentsPost.postId, commentInput.trim());
    setCommentInput('');
  };

  const handleSubmitReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget) return;
    storage.submitReport({
      reporterId: currentUser.uid,
      targetType: reportTarget.type,
      targetId: reportTarget.id,
      targetOwnerId: reportTarget.ownerId,
      reason: reportReason,
      details: reportDetails.trim().slice(0, 500),
    });
    setReportTarget(null);
    setReportDetails('');
    notify('Report submitted for moderation review.');
  };

  return (
    <PullToRefresh onRefresh={onSocialUpdated}>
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
          <p className="text-xs text-[#6B5E58]">
            Share outfits, bookmark looks, and discover personal style across MEFE.
          </p>
        </div>

        <button
          onClick={openShareLookFlow}
          className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold shadow-md transition cursor-pointer min-h-[44px]"
        >
          <Plus className="w-4 h-4" />
          <span>{t.shareLook}</span>
        </button>
      </div>

      {/* Sticky Segmented Explore & Following Feed Tabs */}
      <div className="sticky top-16 z-20 flex items-center p-1 bg-[#F3EDE3]/95 backdrop-blur-md border border-[#EAE2D8] rounded-2xl shadow-2xs">
        <button
          type="button"
          onClick={() => setFeedMode('explore')}
          className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer min-h-[42px] inline-flex items-center justify-center gap-1.5 ${
            feedMode === 'explore'
              ? 'bg-[#3C2F2F] text-white shadow-xs'
              : 'text-[#6B5E58] hover:text-[#3C2F2F]'
          }`}
        >
          <Compass className="w-3.5 h-3.5 text-[#C5A059]" />
          <span>Explore</span>
        </button>
        <button
          type="button"
          onClick={() => setFeedMode('following')}
          className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer min-h-[42px] inline-flex items-center justify-center gap-1.5 ${
            feedMode === 'following'
              ? 'bg-[#3C2F2F] text-white shadow-xs'
              : 'text-[#6B5E58] hover:text-[#3C2F2F]'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Following ({followingIds.size})</span>
        </button>
      </div>

      {/* Feed Cards */}
      <div className="space-y-6">
        {visiblePosts.length === 0 ? (
          <div className="p-10 text-center bg-white rounded-3xl border border-[#EAE2D8] space-y-3">
            <Users className="w-10 h-10 text-[#A67F38] mx-auto" />
            <h4 className="font-serif font-bold text-base text-[#3C2F2F]">
              {feedMode === 'following' ? 'Follow creators to curate your Following feed' : 'Explore is ready for your first look'}
            </h4>
            <p className="text-xs text-[#6B5E58] max-w-sm mx-auto">
              {feedMode === 'following'
                ? 'Switch to Explore to discover community looks, or search @username to follow stylists you love.'
                : 'Share your first editorial lookbook or outfit photo to inspire the MEFE community.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {feedMode === 'following' && (
                <button
                  type="button"
                  onClick={() => setFeedMode('explore')}
                  className="px-4 py-2.5 rounded-xl bg-white border border-[#D8CFC4] text-[#3C2F2F] text-xs font-bold cursor-pointer min-h-[44px]"
                >
                  Browse Explore
                </button>
              )}
              <button
                type="button"
                onClick={openShareLookFlow}
                className="px-5 py-2.5 rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold cursor-pointer min-h-[44px]"
              >
                Post Your First Look
              </button>
            </div>
          </div>
        ) : (
          visiblePosts.map((post) => {
            const isAuthor = post.authorId === currentUser.uid;
            const menuOpen = openMenuPostId === post.postId;
            const liveAuthor = storage.getUserByUid(post.authorId);
            const authorOwnerTag = liveAuthor ? liveAuthor.ownerTag : Boolean(post.authorOwnerTag);
            const authorStaffRole = liveAuthor?.staffRole || 'user';
            const authorCustomBadge = liveAuthor
              ? liveAuthor.customRoleBadge
              : post.authorRoleBadge || null;
            const isHighlighted = highlightedPostId === post.postId;

            return (
              <article
                id={`mefe-post-${post.postId}`}
                key={post.postId}
                className={`rounded-3xl bg-white border shadow-xs overflow-hidden transition ${
                  isHighlighted
                    ? 'border-[#C5A059] ring-2 ring-[#C5A059]/45'
                    : 'border-[#EAE2D8]'
                }`}
              >
                {post.isEditorialFeatured && (
                  <div className="px-4 py-1.5 bg-gradient-to-r from-[#3C2F2F] via-[#2B201E] to-[#3C2F2F] text-[#F3DFB0] text-[10px] font-extrabold uppercase tracking-widest flex items-center gap-1.5">
                    <Award className="w-3 h-3 text-[#C5A059]" />
                    <span>MEFE Editorial Pick</span>
                  </div>
                )}

                {/* Header */}
                <div className="p-4 flex items-center justify-between border-b border-[#F3EDE3] gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenAuthor(post.authorId)}
                    className="flex items-center gap-3 min-w-0 text-left cursor-pointer group"
                  >
                    <div className="w-10 h-10 rounded-full bg-[#F3EDE3] overflow-hidden border border-[#EAE2D8] shrink-0 flex items-center justify-center">
                      {post.authorPhotoURL ? (
                        <img
                          src={post.authorPhotoURL}
                          alt={post.authorDisplayName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <UserIcon className="w-5 h-5 text-[#6B5E58]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="font-bold text-sm text-[#3C2F2F] group-hover:text-[#B84A34] transition truncate">
                          {post.authorDisplayName}
                        </p>
                        <UserRoleBadges
                          ownerTag={authorOwnerTag}
                          staffRole={authorStaffRole}
                          customRoleBadge={authorCustomBadge}
                        />
                      </div>
                      <p className="text-[11px] text-[#6B5E58] truncate">
                        @{post.authorUsername} •{' '}
                        {new Date(post.createdAt).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                        })}
                        {post.editedAt ? ' (edited)' : ''}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {post.taggedItemCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setTaggedItemsPost(post)}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#FAF7F2] border border-[#D8CFC4] hover:border-[#3C2F2F] text-[11px] font-bold text-[#3C2F2F] cursor-pointer"
                      >
                        <Tag className="w-3 h-3 text-[#B84A34]" />
                        <span>
                          {post.taggedItemCount} {t.taggedItems}
                        </span>
                      </button>
                    )}

                    {/* Post ••• Action Menu */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setOpenMenuPostId(menuOpen ? null : post.postId)}
                        aria-label="Post options"
                        className="w-9 h-9 rounded-full hover:bg-[#FAF7F2] flex items-center justify-center text-[#3C2F2F] cursor-pointer"
                      >
                        <MoreHorizontal className="w-5 h-5" />
                      </button>

                      {menuOpen && (
                        <div className="absolute right-0 mt-1 w-48 rounded-2xl bg-white border border-[#EAE2D8] shadow-xl py-1.5 z-30 text-xs font-semibold">
                          <button
                            type="button"
                            onClick={() => {
                              onToggleBookmark(post);
                              setOpenMenuPostId(null);
                              notify(post.bookmarkedByMe ? 'Removed from Saved.' : 'Saved to Profile.');
                            }}
                            className="w-full px-4 py-2.5 text-left hover:bg-[#FAF7F2] flex items-center gap-2 text-[#3C2F2F] cursor-pointer"
                          >
                            <Bookmark className="w-4 h-4 text-[#B84A34]" />
                            <span>{post.bookmarkedByMe ? 'Remove Bookmark' : 'Save / Bookmark'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={async () => {
                              const shareUrl = `${window.location.origin}/p/${post.postId}`;
                              setOpenMenuPostId(null);
                              const shared = await shareNativeUrl({
                                title: `Look by @${post.authorUsername} on MEFE`,
                                text: post.caption,
                                url: shareUrl,
                              });
                              if (!shared) {
                                navigator.clipboard?.writeText(shareUrl);
                              }
                              notify('Permalink copied & ready to share.');
                            }}
                            className="w-full px-4 py-2.5 text-left hover:bg-[#FAF7F2] flex items-center gap-2 text-[#3C2F2F] cursor-pointer"
                          >
                            <LinkIcon className="w-4 h-4 text-[#6B5E58]" />
                            <span>Share / Copy Link</span>
                          </button>

                          {isAuthor ? (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingPost(post);
                                  setEditCaptionInput(post.caption);
                                  setOpenMenuPostId(null);
                                }}
                                className="w-full px-4 py-2.5 text-left hover:bg-[#FAF7F2] flex items-center gap-2 text-[#3C2F2F] cursor-pointer"
                              >
                                <Pencil className="w-4 h-4 text-[#6B5E58]" />
                                <span>Edit Caption</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setDeletingPostId(post.postId);
                                  setOpenMenuPostId(null);
                                }}
                                className="w-full px-4 py-2.5 text-left hover:bg-rose-50 flex items-center gap-2 text-rose-700 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                                <span>Delete Post</span>
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  storage.muteUser(currentUser.uid, {
                                    uid: post.authorId,
                                    displayName: post.authorDisplayName,
                                    username: post.authorUsername,
                                    photoURL: post.authorPhotoURL,
                                  });
                                  setOpenMenuPostId(null);
                                  onSocialUpdated();
                                  notify(`Muted @${post.authorUsername}.`);
                                }}
                                className="w-full px-4 py-2.5 text-left hover:bg-[#FAF7F2] flex items-center gap-2 text-[#3C2F2F] cursor-pointer"
                              >
                                <VolumeX className="w-4 h-4 text-[#6B5E58]" />
                                <span>Mute User</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  storage.blockUser(currentUser.uid, {
                                    uid: post.authorId,
                                    displayName: post.authorDisplayName,
                                    username: post.authorUsername,
                                    photoURL: post.authorPhotoURL,
                                  });
                                  setOpenMenuPostId(null);
                                  onSocialUpdated();
                                  notify(`Blocked @${post.authorUsername}.`);
                                }}
                                className="w-full px-4 py-2.5 text-left hover:bg-rose-50 flex items-center gap-2 text-rose-700 cursor-pointer"
                              >
                                <ShieldAlert className="w-4 h-4" />
                                <span>Block User</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setReportTarget({
                                    type: 'post',
                                    id: post.postId,
                                    ownerId: post.authorId,
                                    label: `Post by @${post.authorUsername}`,
                                  });
                                  setOpenMenuPostId(null);
                                }}
                                className="w-full px-4 py-2.5 text-left hover:bg-rose-50 flex items-center gap-2 text-rose-700 cursor-pointer"
                              >
                                <Flag className="w-4 h-4" />
                                <span>Report Post</span>
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Body */}
                {post.mediaUrl ? (
                  <div className="relative aspect-[4/5] bg-[#F3EDE3] overflow-hidden">
                    <img src={post.mediaUrl} alt="Look" className="w-full h-full object-cover" />
                  </div>
                ) : (
                  <div className="p-8 bg-[#3C2F2F] text-white flex items-center justify-center min-h-[220px]">
                    <p className="font-serif italic text-lg text-center leading-relaxed">
                      {post.caption}
                    </p>
                  </div>
                )}

                {/* Actions Footer */}
                <div className="p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => onToggleLike(post.postId)}
                        className={`flex items-center gap-1.5 text-xs font-bold cursor-pointer min-h-[40px] ${
                          post.likedByMe ? 'text-[#B84A34]' : 'text-[#3C2F2F] hover:text-[#B84A34]'
                        }`}
                      >
                        <Heart className={`w-5 h-5 ${post.likedByMe ? 'fill-current' : ''}`} />
                        <span>{post.likeCount}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setCommentsDrawerPostId(post.postId)}
                        className="flex items-center gap-1.5 text-xs font-bold text-[#3C2F2F] hover:text-[#B84A34] cursor-pointer min-h-[40px]"
                      >
                        <MessageCircle className="w-5 h-5" />
                        <span>{post.comments ? post.comments.length : post.commentCount}</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onToggleBookmark(post);
                        notify(post.bookmarkedByMe ? 'Removed from Saved.' : 'Saved to Profile.');
                      }}
                      aria-label="Bookmark post"
                      className={`p-2 rounded-full cursor-pointer ${
                        post.bookmarkedByMe
                          ? 'text-[#B84A34]'
                          : 'text-[#6B5E58] hover:text-[#3C2F2F]'
                      }`}
                    >
                      <Bookmark className={`w-5 h-5 ${post.bookmarkedByMe ? 'fill-current' : ''}`} />
                    </button>
                  </div>

                  {post.mediaUrl && (
                    <div className="text-xs text-[#3C2F2F] leading-relaxed">
                      <button
                        type="button"
                        onClick={() => handleOpenAuthor(post.authorId)}
                        className="font-bold mr-1.5 hover:underline cursor-pointer"
                      >
                        @{post.authorUsername}
                      </button>
                      <span>{post.caption}</span>
                    </div>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Tagged Closet Items Drawer */}
      {taggedItemsPost && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-xs">
          <div className="w-full max-w-md bg-[#FAF7F2] h-[100dvh] shadow-2xl border-l border-[#EAE2D8] flex flex-col">
            <div className="p-5 safe-pt bg-[#3C2F2F] text-white flex items-center justify-between">
              <div>
                <h3 className="font-serif font-bold text-lg">Tagged Wardrobe Pieces</h3>
                <p className="text-xs text-[#E6DDD0]">
                  From @{taggedItemsPost.authorUsername}’s look
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTaggedItemsPost(null)}
                className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-white/80 hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-3 overflow-y-auto flex-1">
              {(taggedItemsPost.taggedItems || []).map((item) => (
                <div
                  key={item.itemId}
                  className="p-3.5 rounded-2xl bg-white border border-[#EAE2D8] flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-14 h-16 rounded-xl object-cover border border-[#EAE2D8] shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#3C2F2F] truncate">{item.name}</p>
                      <p className="text-[11px] text-[#6B5E58] capitalize">
                        {item.category} • {(item.colors || []).join(', ')}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setTaggedItemsPost(null);
                      onShopSimilar(`${item.colors[0] || ''} ${item.name}`.trim(), item);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold shrink-0 cursor-pointer"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" /> Shop
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Full Comments Drawer */}
      {activeCommentsPost && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-xs">
          <div className="w-full max-w-md bg-[#FAF7F2] h-[100dvh] shadow-2xl border-l border-[#EAE2D8] flex flex-col">
            <div className="p-5 safe-pt bg-[#3C2F2F] text-white flex items-center justify-between shrink-0">
              <div>
                <h3 className="font-serif font-bold text-lg">
                  Comments ({activeCommentsPost.comments?.length || 0})
                </h3>
                <p className="text-xs text-[#E6DDD0]">@{activeCommentsPost.authorUsername}</p>
              </div>
              <button
                type="button"
                onClick={() => setCommentsDrawerPostId(null)}
                className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-white/80 hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {(activeCommentsPost.comments || []).length === 0 ? (
                <p className="text-center text-xs text-[#6B5E58] py-10">
                  No comments yet. Start the conversation below.
                </p>
              ) : (
                (activeCommentsPost.comments || []).map((c) => {
                  const canDelete =
                    c.authorId === currentUser.uid ||
                    activeCommentsPost.authorId === currentUser.uid ||
                    currentUser.role === 'admin';
                  return (
                    <div
                      key={c.commentId}
                      className="p-3.5 rounded-2xl bg-white border border-[#EAE2D8] flex items-start justify-between gap-2"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={() => {
                            setCommentsDrawerPostId(null);
                            handleOpenAuthor(c.authorId);
                          }}
                          className="w-8 h-8 rounded-full bg-[#F3EDE3] overflow-hidden shrink-0 flex items-center justify-center cursor-pointer"
                        >
                          {c.authorPhotoURL ? (
                            <img src={c.authorPhotoURL} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <UserIcon className="w-4 h-4 text-[#6B5E58]" />
                          )}
                        </button>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() => {
                                setCommentsDrawerPostId(null);
                                handleOpenAuthor(c.authorId);
                              }}
                              className="text-xs font-bold text-[#3C2F2F] hover:text-[#B84A34] cursor-pointer"
                            >
                              @{c.authorUsername || c.authorDisplayName}
                            </button>
                            {(() => {
                              const commentAuthor = storage.getUserByUid(c.authorId);
                              return (
                                <UserRoleBadges
                                  ownerTag={
                                    commentAuthor
                                      ? commentAuthor.ownerTag
                                      : Boolean(c.authorOwnerTag)
                                  }
                                  staffRole={commentAuthor?.staffRole || 'user'}
                                  customRoleBadge={
                                    commentAuthor
                                      ? commentAuthor.customRoleBadge
                                      : c.authorRoleBadge || null
                                  }
                                />
                              );
                            })()}
                          </div>
                          <p className="text-xs text-[#3C2F2F] mt-0.5 leading-relaxed">{c.text}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => onDeleteComment(activeCommentsPost.postId, c.commentId)}
                            className="p-1.5 text-[#6B5E58] hover:text-rose-700 cursor-pointer"
                            title="Delete comment"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {c.authorId !== currentUser.uid && (
                          <button
                            type="button"
                            onClick={() =>
                              setReportTarget({
                                type: 'comment',
                                id: c.commentId,
                                ownerId: c.authorId,
                                label: `Comment by @${c.authorUsername}`,
                              })
                            }
                            className="p-1.5 text-[#6B5E58] hover:text-rose-700 cursor-pointer"
                            title="Report comment"
                          >
                            <Flag className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="p-4 safe-pb border-t border-[#EAE2D8] bg-white flex items-center gap-2">
              <input
                type="text"
                maxLength={280}
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendComment()}
                placeholder={t.writeComment}
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8]"
              />
              <button
                type="button"
                onClick={handleSendComment}
                className="min-w-[44px] min-h-[44px] rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white flex items-center justify-center cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Caption Modal */}
      {editingPost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 safe-modal">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onEditPostCaption(editingPost.postId, editCaptionInput);
              setEditingPost(null);
              notify('Caption updated.');
            }}
            className="w-full max-w-md bg-[#FAF7F2] rounded-3xl p-5 shadow-2xl border border-[#EAE2D8] space-y-4"
          >
            <h3 className="font-serif font-bold text-base text-[#3C2F2F]">Edit Caption</h3>
            <textarea
              rows={4}
              required
              maxLength={500}
              value={editCaptionInput}
              onChange={(e) => setEditCaptionInput(e.target.value)}
              className="w-full p-3 rounded-xl border border-[#D8CFC4] bg-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingPost(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-[#6B5E58]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#B84A34] text-white text-xs font-bold cursor-pointer"
              >
                Save Caption
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Post Confirmation Modal */}
      {deletingPostId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 safe-modal">
          <div className="w-full max-w-sm bg-[#FAF7F2] rounded-3xl p-5 shadow-2xl border border-[#EAE2D8] space-y-4">
            <h3 className="font-serif font-bold text-base text-[#3C2F2F]">Delete this post?</h3>
            <p className="text-xs text-[#6B5E58]">
              This will permanently remove the post and its comments.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingPostId(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-[#6B5E58]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeletePost(deletingPostId);
                  setDeletingPostId(null);
                  notify('Post deleted.');
                }}
                className="px-5 py-2 rounded-xl bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Share Look Modal */}
      {isNewPostModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs safe-modal overflow-y-auto">
          <div className="w-full max-w-md bg-[#FAF7F2] rounded-3xl p-5 sm:p-6 shadow-2xl border border-[#EAE2D8] my-auto max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#EAE2D8] mb-4">
              <h3 className="font-serif font-bold text-lg text-[#3C2F2F]">Share Your Look</h3>
              <button
                onClick={() => setIsNewPostModalOpen(false)}
                className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[#6B5E58] hover:bg-[#EAE2D8] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePost} className="space-y-4">
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSourceMode('camera');
                    setIsCameraModalOpen(true);
                  }}
                  className={`flex flex-col items-center justify-center gap-1 py-3 px-2 rounded-2xl border transition cursor-pointer min-h-[72px] ${
                    sourceMode === 'camera'
                      ? 'bg-[#B84A34] text-white border-[#B84A34]'
                      : 'bg-white text-[#3C2F2F] border-[#D8CFC4]'
                  }`}
                >
                  <Camera className="w-5 h-5" />
                  <span className="text-[11px] font-bold">Take Photo</span>
                </button>
                <button
                  type="button"
                  onClick={handleChooseFromCameraRoll}
                  className={`flex flex-col items-center justify-center gap-1 py-3 px-2 rounded-2xl border transition cursor-pointer min-h-[72px] ${
                    sourceMode === 'roll'
                      ? 'bg-[#B84A34] text-white border-[#B84A34]'
                      : 'bg-white text-[#3C2F2F] border-[#D8CFC4]'
                  }`}
                >
                  <ImageIcon className="w-5 h-5" />
                  <span className="text-[11px] font-bold">Camera Roll</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSourceMode('saved_outfit')}
                  className={`flex flex-col items-center justify-center gap-1 py-3 px-2 rounded-2xl border transition cursor-pointer min-h-[72px] ${
                    sourceMode === 'saved_outfit'
                      ? 'bg-[#B84A34] text-white border-[#B84A34]'
                      : 'bg-white text-[#3C2F2F] border-[#D8CFC4]'
                  }`}
                >
                  <Layers className="w-5 h-5" />
                  <span className="text-[11px] font-bold">Saved Outfit</span>
                </button>
                <input
                  ref={cameraRollInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleCameraRollFileChange}
                />
              </div>

              {sourceMode === 'saved_outfit' && (
                <div className="space-y-2">
                  <label className="text-xs font-bold text-[#3C2F2F] block">Select Saved Outfit</label>
                  {outfits.length === 0 ? (
                    <p className="text-xs text-[#6B5E58]">No saved outfits yet.</p>
                  ) : (
                    <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto">
                      {outfits.map((o) => (
                        <button
                          key={o.outfitId}
                          type="button"
                          onClick={() => handleSelectSavedOutfit(o)}
                          className={`p-2 rounded-xl border text-left flex items-center gap-2 cursor-pointer ${
                            selectedOutfitId === o.outfitId
                              ? 'border-[#B84A34] bg-[#B84A34]/10'
                              : 'border-[#EAE2D8] bg-white'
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

              {mediaUrl && (
                <div className="relative rounded-2xl overflow-hidden border border-[#EAE2D8] aspect-[4/5] max-h-60 bg-[#F3EDE3] mx-auto">
                  <img src={mediaUrl} alt="Preview" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => {
                      setMediaUrl('');
                      setPendingBlob(null);
                    }}
                    className="absolute top-2 right-2 p-2 rounded-full bg-black/65 text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Visibility Picker */}
              <div>
                <label className="text-xs font-bold text-[#3C2F2F] block mb-1.5">Visibility</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'everyone', label: 'Everyone', icon: Globe },
                      { id: 'followers', label: 'Followers', icon: Users },
                      { id: 'only_me', label: 'Only Me', icon: Lock },
                    ] as const
                  ).map((opt) => {
                    const Icon = opt.icon;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setVisibility(opt.id)}
                        className={`flex items-center justify-center gap-1 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                          visibility === opt.id
                            ? 'bg-[#3C2F2F] text-white border-[#3C2F2F]'
                            : 'bg-white text-[#3C2F2F] border-[#D8CFC4]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" /> {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-[#3C2F2F] block mb-1">
                  Caption & Style Story *
                </label>
                <textarea
                  rows={3}
                  required
                  maxLength={500}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="What feeling did you dress for today?"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8CFC4] bg-white"
                />
              </div>

              {canFeatureEditorial && visibility === 'everyone' && (
                <label className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#FAF7F2] border border-[#C5A059]/50 cursor-pointer">
                  <div className="flex items-center gap-2">
                    <Award className="w-4 h-4 text-[#A67F38] shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-[#3C2F2F]">Feature on Explore</p>
                      <p className="text-[11px] text-[#6B5E58]">
                        Pin this lookbook at the top of the community Explore feed.
                      </p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={isEditorialFeatured}
                    onChange={(e) => setIsEditorialFeatured(e.target.checked)}
                    className="w-5 h-5 accent-[#B84A34]"
                  />
                </label>
              )}

              <div className="pt-2 flex justify-end gap-2 border-t border-[#EAE2D8]">
                <button
                  type="button"
                  onClick={() => setIsNewPostModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-[#6B5E58]"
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

      {/* First-Post Community Guidelines Modal */}
      {showGuidelinesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 safe-modal">
          <div className="w-full max-w-md bg-[#FAF7F2] rounded-3xl p-6 shadow-2xl border border-[#EAE2D8] space-y-4">
            <div className="flex items-center gap-2.5">
              <Shield className="w-6 h-6 text-[#B84A34]" />
              <h3 className="font-serif font-bold text-lg text-[#3C2F2F]">
                MEFE Community Guidelines
              </h3>
            </div>
            <ul className="text-xs text-[#3C2F2F] list-disc pl-5 space-y-1.5 leading-relaxed">
              <li>Share only original outfit photos or imagery you have permission to post.</li>
              <li>Zero tolerance for harassment, hate speech, or explicit/nonconsensual imagery.</li>
              <li>Members can report, mute, or block objectionable content anytime.</li>
            </ul>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowGuidelinesModal(false)}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-[#6B5E58]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAcceptGuidelines}
                className="px-5 py-2.5 rounded-xl bg-[#B84A34] text-white text-xs font-bold cursor-pointer"
              >
                I Agree & Continue
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Modal */}
      {reportTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 safe-modal">
          <form
            onSubmit={handleSubmitReport}
            className="w-full max-w-sm bg-[#FAF7F2] rounded-3xl p-5 shadow-2xl border border-[#EAE2D8] space-y-4"
          >
            <h3 className="font-serif font-bold text-base text-[#3C2F2F] flex items-center gap-2">
              <Flag className="w-4 h-4 text-rose-700" /> Report Content
            </h3>
            <p className="text-xs text-[#6B5E58]">{reportTarget.label}</p>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value as ReportReason)}
              className="w-full p-2.5 rounded-xl border border-[#D8CFC4] bg-white text-sm"
            >
              <option value="harassment">Harassment or bullying</option>
              <option value="spam">Spam or misleading link</option>
              <option value="nudity">Explicit or nonconsensual imagery</option>
              <option value="hate_speech">Hate speech</option>
              <option value="impersonation">Impersonation</option>
              <option value="other">Other</option>
            </select>
            <textarea
              rows={3}
              maxLength={500}
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="Optional details..."
              className="w-full p-2.5 rounded-xl border border-[#D8CFC4] bg-white text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-[#6B5E58]"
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
        onCapture={(imgData, blob) => {
          setMediaUrl(imgData);
          if (blob) setPendingBlob(blob);
        }}
        title="Capture & Crop Look"
      />
    </div>
    </PullToRefresh>
  );
};
