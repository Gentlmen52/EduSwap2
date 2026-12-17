"use client";

import { AVATAR_COLORS, getInitials } from "@/lib/constants";

// Shared avatar renderer: shows the uploaded/remote image when available and
// falls back to a gradient initials tile otherwise. Used everywhere a user
// avatar appears so a changed profile photo is visible across the whole app.
export default function UserAvatar({
  user,
  firstName,
  lastName,
  src,
  avatarUrl,
  color,
  avatarColor,
  className = "h-10 w-10 rounded-xl text-sm",
  alt,
  title,
}) {
  const first = firstName ?? user?.firstName ?? "";
  const last = lastName ?? user?.lastName ?? "";
  const url = src ?? avatarUrl ?? user?.avatarUrl ?? user?.image ?? null;
  const paletteKey = color || avatarColor || user?.avatarColor;
  const palette = AVATAR_COLORS[paletteKey] || AVATAR_COLORS.emerald;
  const initials = getInitials(first, last) || "?";
  const name = alt || `${first} ${last}`.trim() || "User";

  if (url) {
    return (
      <img
        src={url}
        alt={name}
        title={title}
        loading="lazy"
        className={`shrink-0 object-cover ${className}`}
      />
    );
  }

  return (
    <div
      title={title}
      aria-label={name}
      className={`flex shrink-0 items-center justify-center bg-gradient-to-br ${palette} font-bold text-white ${className}`}
    >
      {initials}
    </div>
  );
}
