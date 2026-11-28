import React, { useState } from 'react';
import {
  Camera,
  MapPin,
  Link as LinkIcon,
  Settings,
  Edit3,
  Grid,
  Layers,
  Bookmark,
  Heart,
  Lock,
  UserPlus,
  UserCheck,
  Clock,
  MoreHorizontal,
  ShieldAlert,
  VolumeX,
  Flag,
  Shuffle,
  Pin,
  ArrowRight,
  X,
  User as UserIcon,
  Flame,
  Check,
  ArrowLeft,
} from 'lucide-react';
import { User, Post, Outfit, BookmarkItem, ReportReason } from '../../types';
import { storage, USERNAME_REGEX } from '../../services/storageService';
import { Language } from '../../i18n/translations';
import { getDailyMefeQuote, getQuoteByIndex, MEFE_QUOTES } from '../../data/mefeQuotes';
import { ImageCropModal } from '../common/ImageCropModal';
import { UserRoleBadges } from '../common/UserRoleBadges';
import { uploadImageToStorage, deleteStorageFileByPath } from '../../utils/imageUtils';
import { shareNativeUrl } from '../../utils/platform';

interface Props {
  profileUser: User;
  currentUser: User;
  allPosts: Post[];
  bookmarks: BookmarkItem[];
  onUpdateUser: (user: User) => void;
  onOpenSettings: () => void;
  onDressForFeeling: (feeling: string) => void;
  onViewProfile: (user: User) => void;
  onBack?: () => void;
  onSocialUpdated: () => void;
  lang: Language;
}

const STYLE_VIBE_CHOICES = [
  'minimalist',
  'earthy',
  'tailored',
  'vintage',
  'editorial',
  'streetwear',
  'romantic',
  'cozy',
  'monochrome',
  'bold-color',
  'classic',
  'bohemian',
];

export const ProfileScreen: React.FC<Props> = ({
  profileUser,
  currentUser,
  allPosts,
  bookmarks,
  onUpdateUser,
  onOpenSettings,
  onDressForFeeling,
  onViewProfile,
  onBack,
  onSocialUpdated,
  lang,
}) => {
  const isOwnProfile = profileUser.uid === currentUser.uid;
  const [activeTab, setActiveTab] = useState<'looks' | 'lookbook' | 'saved' | 'liked'>('looks');
  const [cropMode, setCropMode] = useState<'avatar' | 'banner' | null>(null);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [followModalType, setFollowModalType] = useState<'followers' | 'following' | null>(null);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState<ReportReason>('harassment');
  const [reportDetails, setReportDetails] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  // Edit profile form state
  const [editName, setEditName] = useState(profileUser.displayName);
  const [editUsername, setEditUsername] = useState(profileUser.username);
  const [editBio, setEditBio] = useState(profileUser.bio);
  const [editPronouns, setEditPronouns] = useState(profileUser.pronouns || '');
  const [editLocation, setEditLocation] = useState(profileUser.location || '');
  const [editWebsite, setEditWebsite] = useState(profileUser.websiteUrl || '');
  const [editVibes, setEditVibes] = useState<string[]>(profileUser.styleVibes || []);
  const [editError, setEditError] = useState<string | null>(null);

  // Daily MEFE Quote state (supports pinnedQuoteId + shuffle)
  const daily = getDailyMefeQuote(lang);
  const initialQuoteIdx = profileUser.pinnedQuoteId
    ? Math.max(0, MEFE_QUOTES.findIndex((q) => String(q.id) === profileUser.pinnedQuoteId))
    : daily.index;
  const [quoteIdx, setQuoteIdx] = useState<number>(initialQuoteIdx);

  const activeQuote = getQuoteByIndex(quoteIdx, lang);
  const isPinned = profileUser.pinnedQuoteId === String(activeQuote.quote.id);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const relation = storage.getFollowRelation(currentUser.uid, profileUser.uid);
  const isPrivateLocked =
    !isOwnProfile &&
    profileUser.settings.privacy.isPrivateAccount &&
    relation !== 'following';

  const profilePosts = isPrivateLocked
    ? []
    : storage.getUserProfilePosts(profileUser.uid, currentUser.uid);
  const lookbookOutfits: Outfit[] = isPrivateLocked
    ? []
    : storage.getPublicLookbookOutfits(profileUser.uid);
  const likedPosts = isOwnProfile
    ? allPosts.filter((p) => (p.likes || []).some((l) => l.userId === currentUser.uid))
    : [];

  const followers = storage.getFollowers(profileUser.uid);
  const following = storage.getFollowing(profileUser.uid);

  const handleFollowAction = () => {
    if (relation === 'following' || relation === 'requested') {
      storage.unfollowOrCancelRequest(currentUser.uid, profileUser.uid);
      notify(relation === 'requested' ? 'Follow request canceled.' : `Unfollowed @${profileUser.username}.`);
    } else {
      const next = storage.followOrRequestUser(currentUser, profileUser);
      notify(next === 'requested' ? 'Follow request sent.' : `Following @${profileUser.username}.`);
    }
    onSocialUpdated();
  };

  const handleCropSaved = async (dataUrl: string, blob: Blob) => {
    const isBanner = cropMode === 'banner';
    const prevPathOrUrl = isBanner
      ? currentUser.coverStoragePath || currentUser.coverPhotoURL
      : currentUser.photoStoragePath || currentUser.photoURL;

    const path = `users/${currentUser.uid}/profile/${isBanner ? 'banner' : 'avatar'}_${Date.now()}.webp`;
    const uploaded = await uploadImageToStorage(blob, path, dataUrl);

    if (prevPathOrUrl && prevPathOrUrl !== uploaded.downloadUrl) {
      deleteStorageFileByPath(prevPathOrUrl).catch(() => {});
    }

    const updated = storage.updateUserProfile({
      ...currentUser,
      photoURL: isBanner ? currentUser.photoURL : uploaded.downloadUrl,
      photoStoragePath: isBanner ? currentUser.photoStoragePath : uploaded.storagePath,
      coverPhotoURL: isBanner ? uploaded.downloadUrl : currentUser.coverPhotoURL,
      coverStoragePath: isBanner ? uploaded.storagePath : currentUser.coverStoragePath,
    });
    onUpdateUser(updated);
    notify(isBanner ? 'Cover banner updated.' : 'Profile photo updated.');
  };

  const handleTogglePinQuote = () => {
    const nextPinned = isPinned ? null : String(activeQuote.quote.id);
    const updated = storage.updateUserProfile({
      ...currentUser,
      pinnedQuoteId: nextPinned,
    });
    onUpdateUser(updated);
    notify(nextPinned ? 'Pinned this quote to your profile.' : 'Unpinned quote (resumes daily rotation).');
  };

  const handleSaveProfileEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditError(null);
    const cleanWeb = editWebsite.trim();
    if (cleanWeb && !cleanWeb.startsWith('https://')) {
      setEditError('Website link must start with https://');
      return;
    }

    try {
      let baseUser = currentUser;
      const cleanHandle = editUsername.trim().toLowerCase().replace(/^@/, '');
      if (cleanHandle !== currentUser.usernameLower) {
        if (!USERNAME_REGEX.test(cleanHandle)) {
          setEditError('Username must be 3–24 characters using letters, numbers, _ or .');
          return;
        }
        baseUser = await storage.claimOrChangeUsername(currentUser, cleanHandle);
      }

      const updated = storage.updateUserProfile({
        ...baseUser,
        displayName: editName.trim() || baseUser.displayName,
        bio: editBio.trim().slice(0, 200),
        pronouns: editPronouns.trim().slice(0, 25) || null,
        location: editLocation.trim().slice(0, 50) || null,
        websiteUrl: cleanWeb || null,
        styleVibes: editVibes.slice(0, 6),
      });
      onUpdateUser(updated);
      setIsEditingProfile(false);
      notify('Profile updated.');
    } catch (err: unknown) {
      setEditError(err instanceof Error ? err.message : 'Could not update profile.');
    }
  };

  const handleBlockThisUser = () => {
    storage.blockUser(currentUser.uid, {
      uid: profileUser.uid,
      displayName: profileUser.displayName,
      username: profileUser.username,
      photoURL: profileUser.photoURL,
    });
    setShowMoreMenu(false);
    onSocialUpdated();
    notify(`Blocked @${profileUser.username}.`);
    if (onBack) onBack();
  };

  const handleMuteThisUser = () => {
    storage.muteUser(currentUser.uid, {
      uid: profileUser.uid,
      displayName: profileUser.displayName,
      username: profileUser.username,
      photoURL: profileUser.photoURL,
    });
    setShowMoreMenu(false);
    onSocialUpdated();
    notify(`Muted @${profileUser.username}. Their posts will be hidden from your feed.`);
  };

  const handleReportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    storage.submitReport({
      reporterId: currentUser.uid,
      targetType: 'user',
      targetId: profileUser.uid,
      targetOwnerId: profileUser.uid,
      reason: reportReason,
      details: reportDetails.trim().slice(0, 500),
    });
    setShowReportModal(false);
    setReportDetails('');
    notify('User report submitted for moderation review.');
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12">
      {toast && (
        <div className="p-3 rounded-2xl bg-[#3C2F2F] text-white text-xs font-semibold flex items-center gap-2 shadow-md">
          <Check className="w-4 h-4 text-[#C5A059]" />
          <span>{toast}</span>
        </div>
      )}

      {onBack && !isOwnProfile && (
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#3C2F2F] hover:text-[#B84A34] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
      )}

      {/* Main Profile Card */}
      <div className="bg-white rounded-3xl border border-[#EAE2D8] shadow-xs overflow-hidden">
        {/* 3:1 Cover Banner */}
        <div className="relative aspect-[3/1] bg-gradient-to-r from-[#3C2F2F] via-[#5A423A] to-[#8C5B4A] overflow-hidden">
          {profileUser.coverPhotoURL && (
            <img
              src={profileUser.coverPhotoURL}
              alt={`${profileUser.displayName} cover banner`}
              className="w-full h-full object-cover"
            />
          )}
          {isOwnProfile && (
            <button
              type="button"
              onClick={() => setCropMode('banner')}
              className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-black/65 hover:bg-black/80 text-white text-xs font-bold backdrop-blur-xs transition cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Edit Cover</span>
            </button>
          )}
        </div>

        {/* Profile Identity Row */}
        <div className="px-5 sm:px-7 pb-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-10 sm:-mt-12 mb-4 relative z-10">
            {/* Circular Avatar */}
            <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-full border-4 border-white bg-[#F3EDE3] shadow-md overflow-hidden shrink-0">
              {profileUser.photoURL ? (
                <img
                  src={profileUser.photoURL}
                  alt={profileUser.displayName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[#6B5E58]">
                  <UserIcon className="w-10 h-10" />
                </div>
              )}
              {isOwnProfile && (
                <button
                  type="button"
                  onClick={() => setCropMode('avatar')}
                  aria-label="Change profile picture"
                  className="absolute inset-0 bg-black/45 opacity-0 hover:opacity-100 flex items-center justify-center text-white transition cursor-pointer"
                >
                  <Camera className="w-6 h-6" />
                </button>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2 flex-wrap">
              {isOwnProfile ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setEditName(profileUser.displayName);
                      setEditUsername(profileUser.username);
                      setEditBio(profileUser.bio);
                      setEditPronouns(profileUser.pronouns || '');
                      setEditLocation(profileUser.location || '');
                      setEditWebsite(profileUser.websiteUrl || '');
                      setEditVibes(profileUser.styleVibes || []);
                      setIsEditingProfile(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#D8CFC4] hover:border-[#3C2F2F] text-[#3C2F2F] text-xs font-bold cursor-pointer min-h-[42px]"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit Profile
                  </button>
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#3C2F2F] hover:bg-[#261E1D] text-white text-xs font-bold cursor-pointer min-h-[42px]"
                  >
                    <Settings className="w-3.5 h-3.5" /> Settings
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleFollowAction}
                    className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold cursor-pointer min-h-[42px] transition ${
                      relation === 'following'
                        ? 'bg-[#FAF7F2] border border-[#D8CFC4] text-[#3C2F2F] hover:border-rose-400'
                        : relation === 'requested'
                        ? 'bg-[#F3EDE3] text-[#6B5E58] border border-[#D8CFC4]'
                        : 'bg-[#B84A34] hover:bg-[#9C3C29] text-white shadow-sm'
                    }`}
                  >
                    {relation === 'following' ? (
                      <>
                        <UserCheck className="w-4 h-4" /> Following
                      </>
                    ) : relation === 'requested' ? (
                      <>
                        <Clock className="w-4 h-4" /> Requested
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-4 h-4" /> Follow
                      </>
                    )}
                  </button>

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowMoreMenu((v) => !v)}
                      aria-label="More user options"
                      className="w-10 h-10 rounded-xl border border-[#D8CFC4] bg-white hover:bg-[#FAF7F2] flex items-center justify-center text-[#3C2F2F] cursor-pointer"
                    >
                      <MoreHorizontal className="w-5 h-5" />
                    </button>
                    {showMoreMenu && (
                      <div className="absolute right-0 mt-2 w-48 rounded-2xl bg-white border border-[#EAE2D8] shadow-xl py-1.5 z-30 text-xs font-semibold">
                        <button
                          type="button"
                          onClick={handleMuteThisUser}
                          className="w-full px-4 py-2.5 text-left hover:bg-[#FAF7F2] flex items-center gap-2 text-[#3C2F2F] cursor-pointer"
                        >
                          <VolumeX className="w-4 h-4 text-[#6B5E58]" /> Mute Account
                        </button>
                        <button
                          type="button"
                          onClick={handleBlockThisUser}
                          className="w-full px-4 py-2.5 text-left hover:bg-rose-50 flex items-center gap-2 text-rose-700 cursor-pointer"
                        >
                          <ShieldAlert className="w-4 h-4" /> Block Account
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowMoreMenu(false);
                            setShowReportModal(true);
                          }}
                          className="w-full px-4 py-2.5 text-left hover:bg-rose-50 flex items-center gap-2 text-rose-700 cursor-pointer"
                        >
                          <Flag className="w-4 h-4" /> Report Account
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Name, Handle, Executive Badges, Pronouns, Bio, Metadata */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-serif font-extrabold text-xl sm:text-2xl text-[#3C2F2F]">
                {profileUser.displayName}
              </h2>
              <UserRoleBadges
                ownerTag={profileUser.ownerTag}
                staffRole={profileUser.staffRole}
                customRoleBadge={profileUser.customRoleBadge}
                size="sm"
              />
              {profileUser.pronouns && (
                <span className="px-2 py-0.5 rounded-full bg-[#FAF7F2] border border-[#EAE2D8] text-[11px] font-semibold text-[#6B5E58]">
                  {profileUser.pronouns}
                </span>
              )}
              {profileUser.settings.privacy.isPrivateAccount && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F3EDE3] text-[10px] font-bold text-[#3C2F2F]">
                  <Lock className="w-3 h-3" /> Private
                </span>
              )}
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <p className="text-xs font-bold text-[#6B5E58]">
                @{profileUser.username || profileUser.displayNameLower}
              </p>
              <button
                type="button"
                onClick={async () => {
                  const handle = profileUser.username || profileUser.displayNameLower;
                  const url = `${window.location.origin}/u/${handle}`;
                  const shared = await shareNativeUrl({
                    title: `${profileUser.displayName} (@${handle}) on MEFE`,
                    text: profileUser.bio || `Explore @${handle}'s wardrobe & lookbooks on MEFE.`,
                    url,
                  });
                  if (!shared) {
                    navigator.clipboard?.writeText(url);
                  }
                  notify(`Profile link copied (/u/${handle}).`);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FAF7F2] border border-[#EAE2D8] hover:border-[#3C2F2F] text-[10px] font-bold text-[#3C2F2F] cursor-pointer"
              >
                <LinkIcon className="w-3 h-3 text-[#B84A34]" /> Share Profile
              </button>
            </div>

            {profileUser.bio && (
              <p className="text-sm text-[#3C2F2F] max-w-2xl leading-relaxed">{profileUser.bio}</p>
            )}

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#6B5E58]">
              {profileUser.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#B84A34]" />
                  {profileUser.location}
                </span>
              )}
              {profileUser.websiteUrl && (
                <a
                  href={profileUser.websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#B84A34] font-semibold hover:underline"
                >
                  <LinkIcon className="w-3.5 h-3.5" />
                  {profileUser.websiteUrl.replace(/^https?:\/\//, '')}
                </a>
              )}
              {profileUser.settings.privacy.showDailyStreak && profileUser.streakCount > 0 && (
                <span className="inline-flex items-center gap-1 font-bold text-[#3C2F2F]">
                  <Flame className="w-3.5 h-3.5 text-[#E2725B]" />
                  {profileUser.streakCount}-day streak
                </span>
              )}
            </div>

            {/* Style Vibe Pills */}
            {profileUser.styleVibes && profileUser.styleVibes.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {profileUser.styleVibes.map((vibe) => (
                  <span
                    key={vibe}
                    className="px-3 py-1 rounded-full bg-[#FAF7F2] border border-[#EAE2D8] text-[11px] font-bold text-[#3C2F2F] capitalize"
                  >
                    #{vibe}
                  </span>
                ))}
              </div>
            )}

            {/* Live Social Stats */}
            <div className="flex items-center gap-6 pt-3 border-t border-[#EAE2D8]">
              <div>
                <span className="font-extrabold text-sm text-[#3C2F2F]">{profilePosts.length}</span>{' '}
                <span className="text-xs text-[#6B5E58]">Posts</span>
              </div>
              <button
                type="button"
                onClick={() => setFollowModalType('followers')}
                className="hover:underline cursor-pointer"
              >
                <span className="font-extrabold text-sm text-[#3C2F2F]">{followers.length}</span>{' '}
                <span className="text-xs text-[#6B5E58]">Followers</span>
              </button>
              <button
                type="button"
                onClick={() => setFollowModalType('following')}
                className="hover:underline cursor-pointer"
              >
                <span className="font-extrabold text-sm text-[#3C2F2F]">{following.length}</span>{' '}
                <span className="text-xs text-[#6B5E58]">Following</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Own Profile MEFE Daily Welcome Quote Banner with Shuffle & Pin */}
      {isOwnProfile && (
        <div className="p-5 rounded-3xl bg-gradient-to-br from-[#FAF7F2] via-[#F4ECE0] to-[#EFE5D6] border border-[#C5A059]/60 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#3C2F2F]">
              {isPinned ? 'Pinned MEFE Philosophy' : 'Daily MEFE Philosophy'}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setQuoteIdx((i) => i + 1)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-[#D8CFC4] hover:border-[#3C2F2F] text-xs font-bold text-[#3C2F2F] cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5 text-[#B84A34]" /> Shuffle
              </button>
              <button
                type="button"
                onClick={handleTogglePinQuote}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full border text-xs font-bold cursor-pointer ${
                  isPinned
                    ? 'bg-[#3C2F2F] text-white border-[#3C2F2F]'
                    : 'bg-white border-[#D8CFC4] text-[#3C2F2F] hover:border-[#3C2F2F]'
                }`}
              >
                <Pin className="w-3.5 h-3.5" /> {isPinned ? 'Pinned' : 'Pin'}
              </button>
            </div>
          </div>

          <blockquote className="font-serif italic text-lg sm:text-xl font-semibold text-[#3C2F2F]">
            “{activeQuote.text}”
          </blockquote>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs text-[#6B5E58]">
              Intention: <strong className="text-[#3C2F2F]">{activeQuote.quote.feeling}</strong>
            </span>
            <button
              type="button"
              onClick={() => onDressForFeeling(activeQuote.quote.feeling)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold cursor-pointer min-h-[40px]"
            >
              <span>Dress for this feeling</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Profile Content Tabs */}
      {isPrivateLocked ? (
        <div className="p-10 rounded-3xl bg-white border border-[#EAE2D8] text-center space-y-2">
          <Lock className="w-10 h-10 mx-auto text-[#6B5E58]" />
          <h3 className="font-serif font-bold text-lg text-[#3C2F2F]">This Account is Private</h3>
          <p className="text-xs text-[#6B5E58]">
            Follow @{profileUser.username} to view their looks and pinned lookbook.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-2 border-b border-[#EAE2D8] pb-2 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setActiveTab('looks')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer min-h-[40px] ${
                activeTab === 'looks' ? 'bg-[#3C2F2F] text-white' : 'text-[#6B5E58] hover:bg-[#F3EDE3]'
              }`}
            >
              <Grid className="w-4 h-4" /> Looks ({profilePosts.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('lookbook')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer min-h-[40px] ${
                activeTab === 'lookbook'
                  ? 'bg-[#3C2F2F] text-white'
                  : 'text-[#6B5E58] hover:bg-[#F3EDE3]'
              }`}
            >
              <Layers className="w-4 h-4" /> Lookbook ({lookbookOutfits.length})
            </button>
            {isOwnProfile && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveTab('saved')}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer min-h-[40px] ${
                    activeTab === 'saved'
                      ? 'bg-[#3C2F2F] text-white'
                      : 'text-[#6B5E58] hover:bg-[#F3EDE3]'
                  }`}
                >
                  <Bookmark className="w-4 h-4" /> Saved ({bookmarks.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('liked')}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer min-h-[40px] ${
                    activeTab === 'liked'
                      ? 'bg-[#3C2F2F] text-white'
                      : 'text-[#6B5E58] hover:bg-[#F3EDE3]'
                  }`}
                >
                  <Heart className="w-4 h-4" /> Liked ({likedPosts.length})
                </button>
              </>
            )}
          </div>

          {/* Looks 3-Column Photo Grid */}
          {activeTab === 'looks' &&
            (profilePosts.length === 0 ? (
              <div className="p-10 rounded-3xl bg-white border border-[#EAE2D8] text-center text-xs text-[#6B5E58]">
                No looks shared yet.
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                {profilePosts.map((post) => (
                  <div
                    key={post.postId}
                    className="relative aspect-[4/5] rounded-2xl overflow-hidden bg-[#F3EDE3] border border-[#EAE2D8]"
                  >
                    {post.mediaUrl ? (
                      <img src={post.mediaUrl} alt={post.caption} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full p-3 bg-[#3C2F2F] text-white flex items-center justify-center text-center font-serif italic text-xs">
                        {post.caption.slice(0, 80)}
                      </div>
                    )}
                    <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-black/65 text-white text-[10px] font-bold flex items-center gap-1">
                      <Heart className="w-3 h-3 fill-current" /> {post.likeCount}
                    </div>
                  </div>
                ))}
              </div>
            ))}

          {/* Pinned Public Lookbook */}
          {activeTab === 'lookbook' &&
            (lookbookOutfits.length === 0 ? (
              <div className="p-10 rounded-3xl bg-white border border-[#EAE2D8] text-center text-xs text-[#6B5E58]">
                No outfits pinned to Lookbook yet. Toggle “Pinned to Lookbook” when saving an outfit in Outfit Studio.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {lookbookOutfits.map((outfit) => (
                  <div
                    key={outfit.outfitId}
                    className="rounded-2xl overflow-hidden bg-white border border-[#EAE2D8] shadow-xs"
                  >
                    {outfit.previewImageUrl && (
                      <img
                        src={outfit.previewImageUrl}
                        alt={outfit.name}
                        className="w-full aspect-[3/4] object-cover"
                      />
                    )}
                    <div className="p-3">
                      <p className="font-bold text-xs text-[#3C2F2F] truncate">{outfit.name}</p>
                      <p className="text-[11px] text-[#B84A34] truncate">{outfit.moodTarget}</p>
                    </div>
                  </div>
                ))}
              </div>
            ))}

          {/* Saved Bookmarks */}
          {activeTab === 'saved' && isOwnProfile &&
            (bookmarks.length === 0 ? (
              <div className="p-10 rounded-3xl bg-white border border-[#EAE2D8] text-center text-xs text-[#6B5E58]">
                Saved posts appear here. Use the ••• menu on any post to bookmark looks you love.
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                {bookmarks.map((bm) => (
                  <div
                    key={bm.postId}
                    className="relative aspect-[4/5] rounded-2xl overflow-hidden bg-[#F3EDE3] border border-[#EAE2D8]"
                  >
                    {bm.postMediaUrl ? (
                      <img src={bm.postMediaUrl} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full p-3 bg-[#3C2F2F] text-white flex items-center justify-center text-center text-xs">
                        {bm.captionPreview || 'Saved look'}
                      </div>
                    )}
                    <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-black/65 text-white text-[10px] font-bold">
                      @{bm.authorUsername}
                    </span>
                  </div>
                ))}
              </div>
            ))}

          {/* Liked Posts */}
          {activeTab === 'liked' && isOwnProfile &&
            (likedPosts.length === 0 ? (
              <div className="p-10 rounded-3xl bg-white border border-[#EAE2D8] text-center text-xs text-[#6B5E58]">
                Posts you like will appear here.
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                {likedPosts.map((post) => (
                  <div
                    key={post.postId}
                    className="relative aspect-[4/5] rounded-2xl overflow-hidden bg-[#F3EDE3] border border-[#EAE2D8]"
                  >
                    {post.mediaUrl ? (
                      <img src={post.mediaUrl} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full p-3 bg-[#3C2F2F] text-white flex items-center justify-center text-center text-xs">
                        {post.caption.slice(0, 70)}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ))}
        </div>
      )}

      {/* Edit Profile Modal */}
      {isEditingProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm safe-modal overflow-y-auto">
          <form
            onSubmit={handleSaveProfileEdit}
            className="w-full max-w-lg bg-[#FAF7F2] rounded-3xl shadow-2xl border border-[#EAE2D8] overflow-hidden my-auto max-h-[90dvh] flex flex-col"
          >
            <div className="px-5 py-4 bg-[#3C2F2F] text-white flex items-center justify-between">
              <h3 className="font-serif font-bold text-base">Edit Profile</h3>
              <button
                type="button"
                onClick={() => setIsEditingProfile(false)}
                className="p-1.5 rounded-full hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto flex-1">
              {editError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 text-xs font-semibold">
                  {editError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#3C2F2F] mb-1">Display Name</label>
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#D8CFC4] bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#3C2F2F] mb-1">Username (@handle)</label>
                  <input
                    type="text"
                    required
                    maxLength={24}
                    value={editUsername}
                    onChange={(e) => setEditUsername(e.target.value.replace(/\s+/g, ''))}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#D8CFC4] bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#3C2F2F] mb-1">
                  Bio ({editBio.length}/200)
                </label>
                <textarea
                  rows={3}
                  maxLength={200}
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#D8CFC4] bg-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#3C2F2F] mb-1">Pronouns</label>
                  <input
                    type="text"
                    maxLength={25}
                    value={editPronouns}
                    onChange={(e) => setEditPronouns(e.target.value)}
                    placeholder="e.g., she/her, they/them"
                    className="w-full px-3 py-2.5 rounded-xl border border-[#D8CFC4] bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#3C2F2F] mb-1">Location</label>
                  <input
                    type="text"
                    maxLength={50}
                    value={editLocation}
                    onChange={(e) => setEditLocation(e.target.value)}
                    placeholder="e.g., Austin, TX"
                    className="w-full px-3 py-2.5 rounded-xl border border-[#D8CFC4] bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#3C2F2F] mb-1">Website / Social Link</label>
                <input
                  type="url"
                  value={editWebsite}
                  onChange={(e) => setEditWebsite(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2.5 rounded-xl border border-[#D8CFC4] bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#3C2F2F] mb-2">
                  Style Vibes (up to 6)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {STYLE_VIBE_CHOICES.map((vibe) => {
                    const active = editVibes.includes(vibe);
                    return (
                      <button
                        key={vibe}
                        type="button"
                        onClick={() =>
                          setEditVibes((prev) =>
                            prev.includes(vibe)
                              ? prev.filter((x) => x !== vibe)
                              : prev.length < 6
                              ? [...prev, vibe]
                              : prev
                          )
                        }
                        className={`px-3 py-1.5 rounded-full text-xs font-bold capitalize cursor-pointer ${
                          active
                            ? 'bg-[#B84A34] text-white'
                            : 'bg-white border border-[#D8CFC4] text-[#3C2F2F]'
                        }`}
                      >
                        {vibe}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-[#EAE2D8] bg-white flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsEditingProfile(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-[#6B5E58]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold cursor-pointer min-h-[42px]"
              >
                Save Profile
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Followers / Following Modal */}
      {followModalType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs safe-modal">
          <div className="w-full max-w-md bg-[#FAF7F2] rounded-3xl shadow-2xl border border-[#EAE2D8] overflow-hidden max-h-[80dvh] flex flex-col">
            <div className="px-5 py-4 bg-[#3C2F2F] text-white flex items-center justify-between">
              <h3 className="font-serif font-bold text-base capitalize">{followModalType}</h3>
              <button
                type="button"
                onClick={() => setFollowModalType(null)}
                className="p-1.5 rounded-full hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 space-y-2.5 overflow-y-auto flex-1">
              {(followModalType === 'followers' ? followers : following).length === 0 ? (
                <p className="text-center text-xs text-[#6B5E58] py-8">
                  No {followModalType} yet.
                </p>
              ) : (
                (followModalType === 'followers' ? followers : following).map((rec) => {
                  const targetUid =
                    followModalType === 'followers' ? rec.followerId : rec.followingId;
                  const targetName =
                    followModalType === 'followers'
                      ? rec.followerDisplayName
                      : rec.followingDisplayName;
                  const targetHandle =
                    followModalType === 'followers' ? rec.followerUsername : rec.followingUsername;
                  const targetPhoto =
                    followModalType === 'followers' ? rec.followerPhotoURL : rec.followingPhotoURL;
                  const targetUserObj = storage.getUserByUid(targetUid);
                  const rel = storage.getFollowRelation(currentUser.uid, targetUid);

                  return (
                    <div
                      key={rec.id}
                      className="p-3 rounded-2xl bg-white border border-[#EAE2D8] flex items-center justify-between gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setFollowModalType(null);
                          if (targetUserObj) onViewProfile(targetUserObj);
                        }}
                        className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
                      >
                        <div className="w-10 h-10 rounded-full bg-[#F3EDE3] overflow-hidden shrink-0 flex items-center justify-center">
                          {targetPhoto ? (
                            <img src={targetPhoto} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <UserIcon className="w-5 h-5 text-[#6B5E58]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#3C2F2F] truncate">{targetName}</p>
                          <p className="text-[11px] text-[#6B5E58] truncate">@{targetHandle}</p>
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {isOwnProfile && followModalType === 'followers' && (
                          <button
                            type="button"
                            onClick={() => {
                              storage.removeFollower(currentUser.uid, targetUid);
                              onSocialUpdated();
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-[#D8CFC4] text-[11px] font-bold text-[#6B5E58] hover:text-rose-700 cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                        {targetUid !== currentUser.uid && targetUserObj && (
                          <button
                            type="button"
                            onClick={() => {
                              if (rel === 'following' || rel === 'requested') {
                                storage.unfollowOrCancelRequest(currentUser.uid, targetUid);
                              } else {
                                storage.followOrRequestUser(currentUser, targetUserObj);
                              }
                              onSocialUpdated();
                            }}
                            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                              rel === 'following' || rel === 'requested'
                                ? 'bg-[#FAF7F2] border border-[#D8CFC4] text-[#3C2F2F]'
                                : 'bg-[#B84A34] text-white'
                            }`}
                          >
                            {rel === 'following'
                              ? 'Following'
                              : rel === 'requested'
                              ? 'Requested'
                              : 'Follow'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Report User Modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 safe-modal">
          <form
            onSubmit={handleReportSubmit}
            className="w-full max-w-sm bg-[#FAF7F2] rounded-3xl p-5 shadow-2xl border border-[#EAE2D8] space-y-4"
          >
            <h3 className="font-serif font-bold text-base text-[#3C2F2F] flex items-center gap-2">
              <Flag className="w-4 h-4 text-rose-700" /> Report @{profileUser.username}
            </h3>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value as ReportReason)}
              className="w-full p-2.5 rounded-xl border border-[#D8CFC4] bg-white text-sm"
            >
              <option value="harassment">Harassment or bullying</option>
              <option value="spam">Spam or scam</option>
              <option value="impersonation">Impersonation</option>
              <option value="nudity">Inappropriate / explicit imagery</option>
              <option value="hate_speech">Hate speech</option>
              <option value="other">Other</option>
            </select>
            <textarea
              rows={3}
              maxLength={500}
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="Optional details for our moderation team..."
              className="w-full p-2.5 rounded-xl border border-[#D8CFC4] bg-white text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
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

      <ImageCropModal
        isOpen={cropMode !== null}
        onClose={() => setCropMode(null)}
        title={cropMode === 'banner' ? 'Crop Cover Banner (3:1)' : 'Crop Profile Picture'}
        aspect={cropMode === 'banner' ? '3:1' : '1:1'}
        onCropped={handleCropSaved}
      />
    </div>
  );
};
