"use client";

import { useState } from "react";
import {
  Clock,
  CheckCircle2,
  XCircle,
  MessageCircle,
  Award,
  Star,
  ArrowUpRight,
  ArrowDownLeft,
  Calendar,
  LogIn,
  Video,
} from "lucide-react";
import { AVATAR_COLORS, getInitials, translateSubject } from "@/lib/constants";
import { useLanguage } from "@/context/LanguageContext";
import { updateSwap } from "@/lib/clientDb";

export default function MySwapsView({
  swaps = [],
  users = [],
  currentUser,
  onStatusChange,
  onOpenChat,
  onOpenComplete,
  onStartCall,
  onRequireAuth,
}) {
  const { lang, t } = useLanguage();
  const [filter, setFilter] = useState("all");
  const [updatingId, setUpdatingId] = useState(null);

  if (!currentUser) {
    return (
      <div className="glass-card animate-fade-in flex flex-col items-center justify-center rounded-2xl py-16 text-center">
        <Calendar className="mb-3 h-10 w-10 text-emerald-500" />
        <p className="text-base font-bold text-slate-900 dark:text-white">
          {t.swaps.guestPrompt}
        </p>
        <button
          onClick={onRequireAuth}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-500/20 transition hover:brightness-110"
        >
          <LogIn className="h-4 w-4" />
          {t.nav.loginBtn}
        </button>
      </div>
    );
  }

  const STATUS_FILTERS = [
    { id: "all", label: t.feed.allSubjects.split(" ")[0] === "Все" ? "Все" : "Hammasi" },
    { id: "pending", label: t.swaps.statusPending },
    { id: "accepted", label: t.swaps.statusAccepted },
    { id: "completed", label: t.swaps.statusCompleted },
  ];

  const STATUS_BADGE = {
    pending: {
      label: t.swaps.statusPending,
      cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
    },
    accepted: {
      label: t.swaps.statusAccepted,
      cls: "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30",
    },
    completed: {
      label: t.swaps.statusCompleted,
      cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    },
    rejected: {
      label: t.swaps.statusRejected,
      cls: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
    },
  };

  const mySwaps = swaps.filter(
    (s) => s.requesterId === currentUser.id || s.mentorId === currentUser.id
  );

  const filtered =
    filter === "all"
      ? mySwaps
      : mySwaps.filter((s) => s.status === filter);

  const getUser = (id) => users.find((u) => u.id === id);

  const handleAction = async (swapId, status) => {
    setUpdatingId(swapId);
    try {
      const data = await updateSwap(swapId, { status });
      onStatusChange(data);
    } catch (err) {
      console.error("Swap status update error:", err);
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="animate-fade-in space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {t.swaps.title}
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            {t.swaps.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-white/10 dark:bg-zinc-900/60">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                filter === f.id
                  ? "border border-emerald-500/30 bg-white text-emerald-600 shadow-sm dark:bg-emerald-500/20 dark:text-emerald-300"
                  : "text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="glass-card flex flex-col items-center justify-center rounded-2xl py-14 text-center">
          <Calendar className="mb-3 h-10 w-10 text-slate-400 dark:text-zinc-600" />
          <p className="text-sm font-semibold text-slate-700 dark:text-zinc-300">
            {t.swaps.emptyTitle}
          </p>
          <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-zinc-500">
            {t.swaps.emptyDesc}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filtered.map((swap) => {
            const isMentor = swap.mentorId === currentUser.id;
            const otherUser = getUser(
              isMentor ? swap.requesterId : swap.mentorId
            );
            const badge = STATUS_BADGE[swap.status] || STATUS_BADGE.pending;
            const grad =
              AVATAR_COLORS[otherUser?.avatarColor] || AVATAR_COLORS.emerald;

            return (
              <div
                key={swap.id}
                className="glass-card rounded-2xl p-5 transition hover:border-emerald-500/30"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${grad} text-sm font-bold text-white shadow-md`}
                    >
                      {otherUser
                        ? getInitials(otherUser.firstName, otherUser.lastName)
                        : "?"}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                            isMentor
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300"
                          }`}
                        >
                          {isMentor ? (
                            <>
                              <ArrowDownLeft className="h-3 w-3" />
                              {lang === "ru" ? "Вы ментор" : "Siz mentorsiz"}
                            </>
                          ) : (
                            <>
                              <ArrowUpRight className="h-3 w-3" />
                              {lang === "ru" ? "Ваш запрос" : "Yuborilgan so'rov"}
                            </>
                          )}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </div>

                      <h3 className="mt-1.5 text-base font-bold text-slate-900 dark:text-white">
                        {translateSubject(swap.subject, lang)} — {swap.topic}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-zinc-400">
                        {isMentor
                          ? lang === "ru"
                            ? "Ученик:"
                            : "O'quvchi:"
                          : lang === "ru"
                          ? "Ментор:"
                          : "Mentor:"}{" "}
                        <span className="font-medium text-slate-800 dark:text-zinc-200">
                          {otherUser
                            ? `${otherUser.firstName} ${otherUser.lastName} (${otherUser.grade})`
                            : "—"}
                        </span>
                      </p>

                      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                        <span className="inline-flex items-center gap-1 font-medium text-cyan-600 dark:text-cyan-300">
                          <Clock className="h-3.5 w-3.5" />
                          {swap.proposedTime}
                        </span>
                      </div>

                      {swap.note && (
                        <p className="mt-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:border-white/5 dark:bg-zinc-900/60 dark:text-zinc-300">
                          &ldquo;{swap.note}&rdquo;
                        </p>
                      )}

                      {swap.status === "completed" && (
                        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-xs">
                          <span className="inline-flex items-center gap-1 font-bold text-amber-600 dark:text-amber-300">
                            <Award className="h-3.5 w-3.5" />+{swap.xpAwarded || 50} XP
                          </span>
                          {swap.rating && (
                            <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-300">
                              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                              {swap.rating}/5
                            </span>
                          )}
                          {swap.review && (
                            <span className="text-emerald-800 dark:text-emerald-200/90">
                              &ldquo;{swap.review}&rdquo;
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                    {isMentor && swap.status === "pending" && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleAction(swap.id, "accepted")}
                          disabled={updatingId === swap.id}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-emerald-600 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {t.swaps.acceptBtn}
                        </button>
                        <button
                          onClick={() => handleAction(swap.id, "rejected")}
                          disabled={updatingId === swap.id}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-500/20 disabled:opacity-50 dark:text-rose-300"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          {t.swaps.rejectBtn}
                        </button>
                      </div>
                    )}

                    {(swap.status === "accepted" ||
                      swap.status === "pending") && (
                      <button
                        onClick={() => onOpenChat(swap, otherUser)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3.5 py-2 text-xs font-semibold text-cyan-700 transition hover:bg-cyan-500/20 dark:text-cyan-300"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        {t.swaps.chatBtn}
                      </button>
                    )}

                    {!isMentor && swap.status === "accepted" && (
                      <button
                        onClick={() => onOpenComplete(swap, otherUser)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-emerald-500/20 transition hover:brightness-110"
                      >
                        <Award className="h-3.5 w-3.5" />
                        {t.swaps.completeBtn}
                      </button>
                    )}

                    {swap.status === "accepted" && onStartCall && (
                      <button
                        onClick={() => onStartCall(swap, otherUser)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs font-bold text-emerald-700 transition hover:bg-emerald-500/20 dark:text-emerald-300"
                      >
                        <Video className="h-3.5 w-3.5" />
                        {t.call.videoCallBtn}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
