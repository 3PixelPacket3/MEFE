import React from 'react';
import { Crown, ShieldCheck } from 'lucide-react';
import { StaffRole } from '../../types';

interface Props {
  ownerTag?: boolean;
  staffRole?: StaffRole;
  customRoleBadge?: string | null;
  size?: 'xs' | 'sm';
}

const ROLE_DEFAULT_LABELS: Record<Exclude<StaffRole, 'user'>, string> = {
  head_admin: 'Head Admin',
  co_owner: 'Co-Owner',
  head_of_content: 'Head of Content',
  moderator: 'Moderator',
};

/**
 * Renders MEFE's official Champagne-Gold & Cocoa "Owner" badge and Executive Staff badge
 * across Profile Headers, Social Feed Post Cards, Comments Drawers, and People Search.
 */
export const UserRoleBadges: React.FC<Props> = ({
  ownerTag = false,
  staffRole = 'user',
  customRoleBadge = null,
  size = 'xs',
}) => {
  const badgeText =
    customRoleBadge?.trim() ||
    (staffRole && staffRole !== 'user' ? ROLE_DEFAULT_LABELS[staffRole] : null);

  // Avoid duplicate "Owner" text if ownerTag is true and customRoleBadge is literally "Owner"
  const showRolePill =
    Boolean(badgeText) && !(ownerTag && badgeText?.toLowerCase() === 'owner');

  if (!ownerTag && !showRolePill) return null;

  const padCls =
    size === 'sm' ? 'px-2.5 py-0.5 text-[11px]' : 'px-2 py-0.5 text-[10px]';

  return (
    <span className="inline-flex flex-wrap items-center gap-1 align-middle">
      {ownerTag && (
        <span
          title="Verified MEFE Owner"
          className={`inline-flex items-center gap-1 rounded-full font-extrabold tracking-wide bg-gradient-to-r from-[#3C2F2F] via-[#2B201D] to-[#3C2F2F] text-[#F3DFB0] border border-[#C5A059] shadow-2xs shrink-0 ${padCls}`}
        >
          <Crown className="w-3 h-3 text-[#C5A059] fill-[#C5A059] shrink-0" />
          <span>Owner</span>
        </span>
      )}

      {showRolePill && badgeText && (
        <span
          title={`MEFE ${badgeText}`}
          className={`inline-flex items-center gap-1 rounded-full font-bold tracking-wide bg-[#C5A059]/20 text-[#3C2F2F] border border-[#C5A059]/60 shrink-0 ${padCls}`}
        >
          <ShieldCheck className="w-3 h-3 text-[#9A6F26] shrink-0" />
          <span>{badgeText}</span>
        </span>
      )}
    </span>
  );
};
