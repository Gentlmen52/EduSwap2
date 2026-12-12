"use client";

import { useEffect, useState } from "react";
import {
  X,
  Pencil,
  Save,
  Award,
  Mail,
  GraduationCap,
  Lightbulb,
  BookOpen,
  Star,
  CalendarDays,
  Shield,
  Sparkles,
  TrendingUp,
  CheckCircle2,
} from "lucide-react";
import {
  AVATAR_COLORS,
  getInitials,
  getRankInfo,
  translateSubject,
} from "@/lib/constants";
import { useLanguage } from "@/context/LanguageContext";
import { updateUser } from "@/lib/clientDb";

export default function ProfileModal({ isOpen, onClose, user, onUpdated }) {
  const { lang, t } = useLanguage();

  const [editing, setEditing] = useState(false);
  const [draftFirst, setDraftFirst] = useState("");
  const [draftLast, setDraftLast] = useState("");
  const [draftBio, setDraftBio] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Keep the form in sync with the signed-in user whenever the modal opens
  // (and after a successful save, when the parent passes the updated user).
  useEffect(() => {
    if (!isOpen || !user) return;
    setEditing(false);
    setDraftFirst(user.firstName || "");
    setDraftLast(user.lastName || "");
    setDraftBio(user.bio || "");
    setError("");
  }, [isOpen, user]);

  // Esc closes the modal (or exits edit mode first).
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event) => {
      if (event.key !== "Escape") return;
      if (editing) {
        setDraftFirst(user?.firstName || "");
        setDraftLast(user?.lastName || "");
        setDraftBio(user?.bio || "");
        setError("");
        setEditing(false);
      } else {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, editing, user, onClose]);

  if (!isOpen || !user) return null;

  const grad = AVATAR_COLORS[user.avatarColor] || AVATAR_COLORS.emerald;
  const rank = getRankInfo(user.xp || 0, lang);

  const progress = rank.next
    ? Math.min(
        100,
        Math.max(0, (((user.xp || 0) - rank.min) / (rank.next - rank.min)) * 100)
      )
    : 100;

  const displayFirst = editing ? draftFirst : user.firstName || "";
  const displayLast = editing ? draftLast : user.lastName || "";
  const initials = getInitials(displayFirst, displayLast) || "?";
  const fullName =
    `${displayFirst} ${displayLast}`.trim() || user.name || user.email || "—";

  const isAdmin = user.role === "admin";

  const memberSince = (() => {
    if (!user.createdAt) return null;
    try {
      const date = new Date(user.createdAt);
      if (Number.isNaN(date.getTime())) return null;
      const day = String(date.getDate()).padStart(2, "0");
      const month = String(date.getMonth() + 1).padStart(2, "0");
      return `${day}.${month}.${date.getFullYear()}`;
    } catch {
      return null;
    }
  })();

  const canSave =
    draftFirst.trim().length > 0 &&
    draftLast.trim().length > 0 &&
    !saving;

  const startEditing = () => {
    setDraftFirst(user.firstName || "");
    setDraftLast(user.lastName || "");
    setDraftBio(user.bio || "");
    setError("");
    setEditing(true);
  };

  const cancelEditing = () => {
    setDraftFirst(user.firstName || "");
    setDraftLast(user.lastName || "");
    setDraftBio(user.bio || "");
    setError("");
    setEditing(false);
  };

  const handleSave = (event) => {
    event.preventDefault();
    if (!draftFirst.trim() || !draftLast.trim()) {
      setError(t.profile.requiredError);
      return;
    }
    setSaving(true);
    setError("");
    try {
      const updated = updateUser(user.id, {
        firstName: draftFirst,
        lastName: draftLast,
        bio: draftBio,
      });
      setEditing(false);
      if (updated && typeof onUpdated === "function") onUpdated(updated);
    } catch (err) {
      setError(err?.message || t.profile.saveError);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 p-4 backdrop-blur-md"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-modal-title"
        className="glass-card animate-modal-in relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl shadow-2xl"
      >
        {/* Cover banner */}
        <div
          className={`relative h-28 overflow-hidden bg-gradient-to-r ${grad} sm:h-32`}
        >
          <div className="absolute -top-10 -right-6 h-36 w-36 rounded-full bg-white/20 blur-2xl" />
          <div className="absolute -bottom-12 left-10 h-36 w-36 rounded-full bg-black/10 blur-2xl" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/25 to-transparent" />

          <button
            type="button"
            onClick={onClose}
            aria-label={t.profile.close}
            className="absolute top-3.5 right-3.5 flex h-9 w-9 items-center justify-center rounded-xl border border-white/25 bg-black/25 text-white backdrop-blur-md transition hover:bg-black/40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="relative z-10 px-5 pb-6 sm:px-7">
          {/* Avatar + name + edit action */}
          <div className="-mt-12 flex flex-col gap-4 sm:-mt-14 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-end gap-4">
              <div className="shrink-0 rounded-[1.85rem] bg-white p-1 shadow-xl ring-1 ring-black/5 dark:bg-zinc-950 dark:ring-white/10">
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={fullName}
                    className="h-24 w-24 rounded-3xl object-cover sm:h-28 sm:w-28"
                  />
                ) : (
                  <div
                    className={`flex h-24 w-24 items-center justify-center rounded-3xl bg-gradient-to-br ${grad} text-3xl font-extrabold text-white sm:h-28 sm:w-28`}
                  >
                    {initials}
                  </div>
                )}
              </div>

              <div className="min-w-0 pb-1">
                <h2
                  id="profile-modal-title"
                  className="truncate text-xl font-extrabold text-slate-900 sm:text-2xl dark:text-white"
                >
                  {fullName}
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      isAdmin
                        ? "border-indigo-500/30 bg-indigo-500/15 text-indigo-600 dark:text-indigo-300"
                        : "border-slate-300 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-300"
                    }`}
                  >
                    {isAdmin ? (
                      <Shield className="h-3 w-3" />
                    ) : (
                      <GraduationCap className="h-3 w-3" />
                    )}
                    {isAdmin
                      ? t.profile.adminRole
                      : user.grade || t.profile.studentRole}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${rank.badgeClass}`}
                  >
                    <Sparkles className="h-3 w-3" />
                    {rank.title}
                  </span>
                </div>
              </div>
            </div>

            {!editing && (
              <button
                type="button"
                onClick={startEditing}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs font-bold text-emerald-600 transition hover:bg-emerald-500/20 dark:text-emerald-300"
              >
                <Pencil className="h-3.5 w-3.5" />
                {t.profile.editBtn}
              </button>
            )}
          </div>

          {/* Edit mode */}
          {editing ? (
            <form onSubmit={handleSave} className="animate-fade-in mt-5 space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <Pencil className="h-4 w-4 text-emerald-500" />
                {t.profile.editTitle}
              </div>
              <p className="-mt-2 text-xs text-slate-500 dark:text-zinc-400">
                {t.profile.editSubtitle}
              </p>

              {error && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs font-medium text-rose-600 dark:text-rose-300">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                    {t.profile.firstName} *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={draftFirst}
                    onChange={(event) => setDraftFirst(event.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-zinc-900/80 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                    {t.profile.lastName} *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={draftLast}
                    onChange={(event) => setDraftLast(event.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-zinc-900/80 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  {t.profile.bio}
                </label>
                <textarea
                  rows={4}
                  maxLength={240}
                  value={draftBio}
                  onChange={(event) => setDraftBio(event.target.value)}
                  placeholder={t.profile.bioPlaceholder}
                  className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-zinc-900/80 dark:text-white dark:placeholder-zinc-500"
                />
                <div className="mt-1 text-right text-[10px] font-medium text-slate-400 dark:text-zinc-500">
                  {draftBio.length} / 240
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={cancelEditing}
                  disabled={saving}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 dark:border-white/10 dark:text-zinc-300 dark:hover:bg-white/5"
                >
                  {t.profile.cancelBtn}
                </button>
                <button
                  type="submit"
                  disabled={!canSave}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-500/20 transition hover:brightness-110 disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  {t.profile.saveBtn}
                </button>
              </div>
            </form>
          ) : (
            <div className="animate-fade-in mt-5 space-y-5">
              {/* Bio */}
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 px-4 py-3.5 dark:border-white/5 dark:bg-zinc-900/40">
                <p className="text-xs leading-relaxed text-slate-600 dark:text-zinc-300">
                  {user.bio?.trim() || t.profile.noBio}
                </p>
              </div>

              {/* XP / Level progress */}
              <div className="rounded-2xl border border-amber-500/25 bg-gradient-to-br from-amber-500/10 to-orange-500/5 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-300">
                      <Award className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-[11px] font-semibold tracking-wide text-amber-700 uppercase dark:text-amber-300/80">
                        {t.profile.xpLabel}
                      </div>
                      <div className="text-lg font-extrabold text-amber-600 dark:text-amber-300">
                        {user.xp || 0} XP
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase dark:text-zinc-400">
                      {t.profile.level}
                    </div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      {rank.title}
                    </div>
                  </div>
                </div>

                <div className="mt-3">
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-zinc-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-700 ease-out"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[10px] font-semibold text-slate-500 dark:text-zinc-400">
                    <span className="inline-flex items-center gap-1">
                      <TrendingUp className="h-3 w-3" />
                      {rank.next
                        ? `${t.profile.levelProgress}: ${user.xp || 0} / ${rank.next} XP`
                        : t.profile.maxLevel}
                    </span>
                    {rank.next && (
                      <span>
                        {t.profile.nextLevel}: {rank.next} XP
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Skills */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-4">
                  <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-300">
                    <Lightbulb className="h-3.5 w-3.5" />
                    {t.profile.teachSkills}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(user.teachSkills || []).length > 0 ? (
                      user.teachSkills.map((skill) => (
                        <span
                          key={skill}
                          className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-200"
                        >
                          {translateSubject(skill, lang)}
                        </span>
                      ))
                    ) : (
                      <span className="text-[11px] text-slate-400 dark:text-zinc-500">
                        {t.profile.noSkills}
                      </span>
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-cyan-500/20 bg-cyan-500/5 p-4">
                  <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold text-cyan-600 dark:text-cyan-300">
                    <BookOpen className="h-3.5 w-3.5" />
                    {t.profile.learnSkills}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(user.learnSkills || []).length > 0 ? (
                      user.learnSkills.map((skill) => (
                        <span
                          key={skill}
                          className="rounded-lg bg-cyan-500/15 px-2.5 py-1 text-[11px] font-semibold text-cyan-700 dark:text-cyan-200"
                        >
                          {translateSubject(skill, lang)}
                        </span>
                      ))
                    ) : (
                      <span className="text-[11px] text-slate-400 dark:text-zinc-500">
                        {t.profile.noSkills}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Activity / meta */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-xl border border-slate-200/80 bg-white/60 p-3 text-center dark:border-white/5 dark:bg-zinc-900/50">
                  <Star className="mx-auto h-4 w-4 fill-amber-400 text-amber-400" />
                  <div className="mt-1 text-sm font-extrabold text-slate-900 dark:text-white">
                    {user.rating ? Number(user.rating).toFixed(1) : "5.0"}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-zinc-400">
                    {user.ratingCount || 0} {t.profile.reviews}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200/80 bg-white/60 p-3 text-center dark:border-white/5 dark:bg-zinc-900/50">
                  <CheckCircle2 className="mx-auto h-4 w-4 text-emerald-500" />
                  <div className="mt-1 text-sm font-extrabold text-slate-900 dark:text-white">
                    {user.lessonsGiven || 0}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-zinc-400">
                    {t.profile.lessons}
                  </div>
                </div>

                <div className="col-span-2 rounded-xl border border-slate-200/80 bg-white/60 p-3 dark:border-white/5 dark:bg-zinc-900/50">
                  <div className="flex items-center justify-center gap-1.5 text-[10px] font-semibold text-slate-500 dark:text-zinc-400">
                    <CalendarDays className="h-3.5 w-3.5 text-cyan-500" />
                    {t.profile.memberSince}
                  </div>
                  <div className="mt-1 truncate text-center text-[11px] font-bold text-slate-800 dark:text-zinc-200">
                    {memberSince || "—"}
                  </div>
                </div>
              </div>

              {user.email && (
                <div className="flex items-center justify-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                  <Mail className="h-3.5 w-3.5" />
                  {user.email}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
