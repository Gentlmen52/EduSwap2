"use client";

import { useState, useEffect } from "react";
import { X, Send, Clock, BookOpen, MessageSquare } from "lucide-react";
import { AVATAR_COLORS, getInitials, translateSubject } from "@/lib/constants";
import { useLanguage } from "@/context/LanguageContext";
import { createSwap } from "@/lib/clientDb";

const TIME_SUGGESTIONS_UZ = [
  "Katta tanaffusda, 204-xona",
  "Darsdan keyin, kutubxonada (14:30)",
  "3-tanaffus, 2-qavat koridori",
  "Tushlik paytida, o'quv xonasida",
];

const TIME_SUGGESTIONS_RU = [
  "На большой перемене, кабинет 204",
  "После уроков, в библиотеке (14:30)",
  "На 3-й перемене, коридор 2-го этажа",
  "В обеденный перерыв, в учебном классе",
];

export default function SwapRequestModal({
  isOpen,
  onClose,
  mentor,
  currentUser,
  onSuccess,
}) {
  const { lang, t } = useLanguage();
  const suggestions = lang === "ru" ? TIME_SUGGESTIONS_RU : TIME_SUGGESTIONS_UZ;

  const [subject, setSubject] = useState("");
  const [topic, setTopic] = useState("");
  const [proposedTime, setProposedTime] = useState(suggestions[0]);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (mentor && currentUser) {
      const mentorTeach = mentor.teachSkills || [];
      const userLearn = currentUser.learnSkills || [];
      const matching = mentorTeach.find((s) => userLearn.includes(s));
      setSubject(matching || mentorTeach[0] || "");
      setTopic("");
      setProposedTime(suggestions[0]);
      setNote("");
      setError("");
    }
  }, [mentor, currentUser, lang]);

  if (!isOpen || !mentor || !currentUser) return null;

  const grad = AVATAR_COLORS[mentor.avatarColor] || AVATAR_COLORS.emerald;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const swap = await createSwap({
        studentId: currentUser.id,
        mentorId: mentor.id,
        subject,
        topic,
        timeAndPlace: proposedTime,
        note,
      });
      onSuccess(swap);
      onClose();
    } catch (err) {
      setError(err?.message || "So'rov yuborishda xatolik yuz berdi");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-md">
      <div className="glass-card animate-modal-in w-full max-w-lg overflow-hidden rounded-2xl shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-white/10">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${grad} text-sm font-bold text-white`}
            >
              {getInitials(mentor.firstName, mentor.lastName)}
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white">
                {mentor.firstName} {mentor.lastName}{t.requestModal.titleSuffix}
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                {mentor.grade} {t.nav.gradeSuffix} • {mentor.xp} XP
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label={t.common.close}
            title={t.common.close}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-white/10"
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

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-zinc-300">
              <BookOpen className="h-3.5 w-3.5 text-emerald-500" />
              {t.requestModal.subjectLabel}
            </label>
            <div className="flex flex-wrap gap-2">
              {mentor.teachSkills.map((s) => {
                const active = subject === s;
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSubject(s)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? "border-emerald-500 bg-emerald-500/20 text-emerald-700 dark:text-emerald-200"
                        : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 dark:border-white/10 dark:bg-zinc-900/70 dark:text-zinc-400"
                    }`}
                  >
                    {translateSubject(s, lang)}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-zinc-300">
              {t.requestModal.topicLabel} *
            </label>
            <input
              type="text"
              required
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder={t.requestModal.topicPlaceholder}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-zinc-900/80 dark:text-white dark:placeholder-zinc-500"
            />
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-zinc-300">
              <Clock className="h-3.5 w-3.5 text-cyan-500" />
              {t.requestModal.timeLabel} *
            </label>
            <input
              type="text"
              required
              value={proposedTime}
              onChange={(e) => setProposedTime(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-cyan-500 dark:border-white/10 dark:bg-zinc-900/80 dark:text-white"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {suggestions.map((sug) => (
                <button
                  key={sug}
                  type="button"
                  onClick={() => setProposedTime(sug)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600 transition hover:border-cyan-500/40 hover:text-cyan-600 dark:border-white/10 dark:bg-zinc-900/60 dark:text-zinc-400 dark:hover:text-cyan-300"
                >
                  {sug}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-zinc-300">
              <MessageSquare className="h-3.5 w-3.5 text-slate-400" />
              {t.requestModal.noteLabel}
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t.requestModal.notePlaceholder}
              className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-zinc-900/80 dark:text-white dark:placeholder-zinc-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 dark:border-white/10 dark:text-zinc-300 dark:hover:bg-white/5"
            >
              {t.requestModal.cancelBtn}
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-500/20 transition hover:brightness-110 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              {t.requestModal.sendBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
