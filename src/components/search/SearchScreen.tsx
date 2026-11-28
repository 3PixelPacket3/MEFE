import React, { useState, useEffect } from 'react';
import {
  Search,
  Users,
  Grid,
  Shirt,
  Layers,
  User as UserIcon,
  UserPlus,
  UserCheck,
  Clock,
  ArrowLeft,
} from 'lucide-react';
import { User, Post, ClosetItem, Outfit } from '../../types';
import { storage } from '../../services/storageService';
import { UserRoleBadges } from '../common/UserRoleBadges';

interface Props {
  query: string;
  onQueryChange: (q: string) => void;
  currentUser: User;
  posts: Post[];
  closetItems: ClosetItem[];
  outfits: Outfit[];
  onOpenUserProfile: (user: User) => void;
  onSocialUpdated: () => void;
  onClose: () => void;
}

export const SearchScreen: React.FC<Props> = ({
  query,
  onQueryChange,
  currentUser,
  posts,
  closetItems,
  outfits,
  onOpenUserProfile,
  onSocialUpdated,
  onClose,
}) => {
  const [tab, setTab] = useState<'people' | 'posts' | 'closet' | 'outfits'>('people');
  const [people, setPeople] = useState<User[]>([]);

  useEffect(() => {
    let active = true;
    storage.searchPeople(query, currentUser.uid).then((results) => {
      if (active) setPeople(results);
    });
    return () => {
      active = false;
    };
  }, [query, currentUser.uid]);

  const q = query.trim().toLowerCase();

  const matchingPosts = posts.filter((p) => {
    if (!q) return true;
    return (
      p.caption.toLowerCase().includes(q) ||
      p.authorDisplayName.toLowerCase().includes(q) ||
      (p.authorUsername || '').toLowerCase().includes(q)
    );
  });

  const matchingCloset = closetItems.filter((item) => {
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      (item.brand || '').toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.colors.some((c) => c.toLowerCase().includes(q)) ||
      item.emotionalTags.some((e) => e.toLowerCase().includes(q))
    );
  });

  const matchingOutfits = outfits.filter((o) => {
    if (!q) return true;
    return (
      o.name.toLowerCase().includes(q) ||
      o.moodTarget.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5 max-w-4xl mx-auto pb-12">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-serif font-extrabold text-2xl text-[#3C2F2F]">Search & Explore</h2>
          <p className="text-xs text-[#6B5E58]">
            Find people by @username or name, explore posts, and filter your closet & outfits.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-[#D8CFC4] text-xs font-bold text-[#3C2F2F] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Close Search
        </button>
      </div>

      {/* Inline Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-[#6B5E58] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Search @username, people, posts, garments, or outfits..."
          className="w-full pl-11 pr-4 py-3 rounded-2xl border border-[#D8CFC4] bg-white text-[#3C2F2F] shadow-2xs"
          autoFocus
        />
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {(
          [
            { id: 'people', label: `People (${people.length})`, icon: Users },
            { id: 'posts', label: `Posts (${matchingPosts.length})`, icon: Grid },
            { id: 'closet', label: `My Closet (${matchingCloset.length})`, icon: Shirt },
            { id: 'outfits', label: `My Outfits (${matchingOutfits.length})`, icon: Layers },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold transition shrink-0 cursor-pointer min-h-[42px] ${
                tab === item.id
                  ? 'bg-[#B84A34] text-white'
                  : 'bg-white border border-[#EAE2D8] text-[#3C2F2F] hover:bg-[#FAF7F2]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* People Results */}
      {tab === 'people' && (
        <div className="space-y-2.5">
          {people.length === 0 ? (
            <div className="p-10 rounded-3xl bg-white border border-[#EAE2D8] text-center text-xs text-[#6B5E58]">
              No matching people found for “{query}”.
            </div>
          ) : (
            people.map((person) => {
              const rel = storage.getFollowRelation(currentUser.uid, person.uid);
              return (
                <div
                  key={person.uid}
                  className="p-4 rounded-2xl bg-white border border-[#EAE2D8] flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => onOpenUserProfile(person)}
                    className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
                  >
                    <div className="w-12 h-12 rounded-full bg-[#F3EDE3] overflow-hidden shrink-0 flex items-center justify-center border border-[#EAE2D8]">
                      {person.photoURL ? (
                        <img src={person.photoURL} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <UserIcon className="w-5 h-5 text-[#6B5E58]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-sm font-bold text-[#3C2F2F] truncate">
                          {person.displayName}
                        </p>
                        <UserRoleBadges
                          ownerTag={person.ownerTag}
                          staffRole={person.staffRole}
                          customRoleBadge={person.customRoleBadge}
                        />
                      </div>
                      <p className="text-xs text-[#6B5E58] truncate">
                        @{person.username || person.displayNameLower}
                      </p>
                      {person.styleVibes && person.styleVibes.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {person.styleVibes.slice(0, 3).map((v) => (
                            <span
                              key={v}
                              className="px-2 py-0.5 rounded bg-[#FAF7F2] text-[10px] font-bold text-[#6B5E58]"
                            >
                              #{v}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </button>

                  {rel !== 'self' && (
                    <button
                      type="button"
                      onClick={() => {
                        if (rel === 'following' || rel === 'requested') {
                          storage.unfollowOrCancelRequest(currentUser.uid, person.uid);
                        } else {
                          storage.followOrRequestUser(currentUser, person);
                        }
                        onSocialUpdated();
                      }}
                      className={`inline-flex items-center gap-1 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer shrink-0 ${
                        rel === 'following' || rel === 'requested'
                          ? 'bg-[#FAF7F2] border border-[#D8CFC4] text-[#3C2F2F]'
                          : 'bg-[#B84A34] text-white'
                      }`}
                    >
                      {rel === 'following' ? (
                        <>
                          <UserCheck className="w-3.5 h-3.5" /> Following
                        </>
                      ) : rel === 'requested' ? (
                        <>
                          <Clock className="w-3.5 h-3.5" /> Requested
                        </>
                      ) : (
                        <>
                          <UserPlus className="w-3.5 h-3.5" /> Follow
                        </>
                      )}
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Posts Results */}
      {tab === 'posts' &&
        (matchingPosts.length === 0 ? (
          <div className="p-10 rounded-3xl bg-white border border-[#EAE2D8] text-center text-xs text-[#6B5E58]">
            No posts match “{query}”.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {matchingPosts.map((p) => (
              <div
                key={p.postId}
                className="rounded-2xl overflow-hidden bg-white border border-[#EAE2D8] flex flex-col"
              >
                {p.mediaUrl && (
                  <img src={p.mediaUrl} alt="" className="w-full aspect-[4/5] object-cover" />
                )}
                <div className="p-3 space-y-1">
                  <p className="text-xs font-bold text-[#3C2F2F] truncate">@{p.authorUsername}</p>
                  <p className="text-xs text-[#6B5E58] line-clamp-2">{p.caption}</p>
                </div>
              </div>
            ))}
          </div>
        ))}

      {/* Closet Results */}
      {tab === 'closet' &&
        (matchingCloset.length === 0 ? (
          <div className="p-10 rounded-3xl bg-white border border-[#EAE2D8] text-center text-xs text-[#6B5E58]">
            No closet items match “{query}”.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {matchingCloset.map((item) => (
              <div
                key={item.itemId}
                className="rounded-2xl overflow-hidden bg-white border border-[#EAE2D8]"
              >
                <img src={item.imageUrl} alt={item.name} className="w-full aspect-[3/4] object-cover" />
                <div className="p-2.5">
                  <p className="text-xs font-bold text-[#3C2F2F] truncate">{item.name}</p>
                  <p className="text-[11px] text-[#6B5E58] capitalize">{item.category}</p>
                </div>
              </div>
            ))}
          </div>
        ))}

      {/* Outfits Results */}
      {tab === 'outfits' &&
        (matchingOutfits.length === 0 ? (
          <div className="p-10 rounded-3xl bg-white border border-[#EAE2D8] text-center text-xs text-[#6B5E58]">
            No saved outfits match “{query}”.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {matchingOutfits.map((outfit) => (
              <div
                key={outfit.outfitId}
                className="rounded-2xl overflow-hidden bg-white border border-[#EAE2D8]"
              >
                {outfit.previewImageUrl && (
                  <img
                    src={outfit.previewImageUrl}
                    alt={outfit.name}
                    className="w-full aspect-[3/4] object-cover"
                  />
                )}
                <div className="p-3">
                  <p className="text-xs font-bold text-[#3C2F2F] truncate">{outfit.name}</p>
                  <p className="text-[11px] text-[#B84A34] truncate">{outfit.moodTarget}</p>
                </div>
              </div>
            ))}
          </div>
        ))}
    </div>
  );
};
