"use client";

import { useEffect, useMemo, useState } from "react";
import {
  X,
  Video,
  BookOpen,
  Clock,
  User,
  Timer,
  PhoneCall,
  Loader2,
} from "lucide-react";
import { AVATAR_COLORS, SUBJECTS, getInitials, translateSubject } from "@/lib/constants";
import { useLanguage } from "@/context/LanguageContext";
import { createCallRequest, makeRoomId } from "@/lib/callClient";

const DURATION_OPTIONS = [15, 30, 45, 60];

export default function PreCallModal({
  isOpen,
  onClose,
  targetUser,
  currentUser,
  mentorUser,
  studentUser,
  onCallCreated,
}) {
  const { lang, t } = useLanguage();
  const mentor = mentorUser || targetUser;
  const student = studentUser || currentUser;

  const [subject, setSubject] = useState("");
  const [topic, setTopic] = useState("");
  const [duration, setDuration] = useState(30);
  const [customDuration, setCustomDuration] = useState("");
  const [customMode, setCustomMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const subjects = useMemo(() => {
    const own = [
      ...(targetUser?.teachSkills || []),
      ...(targetUser?.learnSkills || []),
    ];
    const unique = Array.from(new Set([...own, ...SUBJECTS]));
    return unique.filter(Boolean);
  }, [targetUser]);

  useEffect(() => {
    if (!isOpen || !targetUser) return;
    const matching = (targetUser.teachSkills || []).find((s) =>
      (currentUser?.learnSkills || []).includes(s)
    );
    setSubject(matching || targetUser.teachSkills?.[0] || SUBJECTS[0]);
    setTopic("");
    setDuration(30);
    setCustomDuration("");
    setCustomMode(false);
    setError("");
  }, [isOpen, targetUser, currentUser]);

  if (!isOpen || !targetUser || !currentUser) return null;

  const grad = AVATAR_COLORS[targetUser.avatarColor] || AVATAR_COLORS.emerald;
  const targetName =
    `${targetUser.firstName || ""} ${targetUser.lastName || ""}`.trim();

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const minutes = customMode
        ? Math.min(180, Math.max(1, Math.round(Number(customDuration) || 0)))
        : duration;
      if (!topic.trim()) throw new Error(t.call.topicLabel);
      if (!minutes) throw new Error(t.call.durationLabel);

      const call = await createCallRequest({
        roomId: makeRoomId(),
        callerId: currentUser.id,
        callerName:
          `${currentUser.firstName || ""} ${currentUser.lastName || ""}`.trim(),
        receiverId: targetUser.id,
        receiverName: targetName,
        mentorId: mentor?.id || null,
        studentId: student?.id || null,
        subject,
        topic: topic.trim(),
        durationMinutes: minutes,
      });
      onCallCreated(call);
      onClose();
    } catch (err) {
      setError(err?.message || t.call.callError);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-md">
      <div className="glass-card animate-modal-in w-full max-w-lg overflow-hidden rounded-2xl shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-white/10">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-cyan-500 text-white shadow-lg shadow-emerald-500/25">
              <Video className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {t.call.startTitle}
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                {t.call.startSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            title={t.common.close}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-600 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-white/10 dark:bg-zinc-900/60">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${grad} text-sm font-bold text-white`}
            >
              {getInitials(targetUser.firstName, targetUser.lastName)}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-zinc-400">
                <User className="h-3 w-3" />
                {t.call.toLabel}
              </div>
              <div className="truncate text-sm font-bold text-slate-900 dark:text-white">
                {targetName}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                {targetUser.grade} • {targetUser.xp} XP
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-zinc-300">
              <BookOpen className="h-3.5 w-3.5 text-emerald-500" />
              {t.call.subjectLabel}
            </label>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-zinc-900/80 dark:text-white"
            >
              {subjects.map((s) => (
                <option key={s} value={s}>
                  {translateSubject(s, lang)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-zinc-300">
              {t.call.topicLabel} *
            </label>
            <input
              type="text"
              required
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder={t.call.topicPlaceholder}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-zinc-900/80 dark:text-white dark:placeholder-zinc-500"
            />
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-zinc-300">
              <Timer className="h-3.5 w-3.5 text-cyan-500" />
              {t.call.durationLabel}
            </label>
            <div className="flex flex-wrap gap-2">
              {DURATION_OPTIONS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setDuration(m);
                    setCustomMode(false);
                  }}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                    !customMode && duration === m
                      ? "border-cyan-500 bg-cyan-500/20 text-cyan-700 dark:text-cyan-200"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:border-cyan-500/40 dark:border-white/10 dark:bg-zinc-900/70 dark:text-zinc-300"
                  }`}
                >
                  {m} {t.call.minutes}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setCustomMode(true)}
                className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                  customMode
                    ? "border-cyan-500 bg-cyan-500/20 text-cyan-700 dark:text-cyan-200"
                    : "border-slate-200 bg-slate-50 text-slate-600 hover:border-cyan-500/40 dark:border-white/10 dark:bg-zinc-900/70 dark:text-zinc-300"
                }`}
              >
                {t.call.customMinutes}
              </button>
            </div>
            {customMode && (
              <div className="mt-2 flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={customDuration}
                  onChange={(e) => setCustomDuration(e.target.value)}
                  placeholder="25"
                  className="w-28 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-cyan-500 dark:border-white/10 dark:bg-zinc-900/80 dark:text-white"
                />
                <span className="text-xs text-slate-500 dark:text-zinc-400">
                  {t.call.minutes}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 dark:border-white/10 dark:text-zinc-300 dark:hover:bg-white/5"
            >
              {t.call.cancelBtn}
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-500/20 transition hover:brightness-110 disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <PhoneCall className="h-4 w-4" />
              )}
              {t.call.startBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
