"use client";

import { useEffect, useRef, useState } from "react";
import {
  X,
  Flame,
  Trophy,
  Zap,
  CheckCircle2,
  Snowflake,
  Target,
  Sparkles,
  Loader2,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { DAILY_QUESTS, FREEZE_COST_XP, getQuestState } from "@/lib/streak";

const QUEST_ICONS = {
  view_post: Sparkles,
  ask_or_chat: Target,
  call_or_help: Trophy,
};

export default function DailyQuestsModal({
  isOpen,
  onClose,
  user,
  celebration = null,
  onBuyFreeze,
}) {
  const { t } = useLanguage();
  const [buying, setBuying] = useState(false);
  const [justBought, setJustBought] = useState(false);
  const boughtTimerRef = useRef(null);

  // Escape closes the modal; lock page scroll while it is open.
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) {
      setBuying(false);
      setJustBought(false);
      if (boughtTimerRef.current) {
        clearTimeout(boughtTimerRef.current);
        boughtTimerRef.current = null;
      }
    }
  }, [isOpen]);

  useEffect(
    () => () => {
      if (boughtTimerRef.current) clearTimeout(boughtTimerRef.current);
    },
    []
  );

  if (!isOpen || !user) return null;

  const streak = Math.max(0, Number(user.streak) || 0);
  const xp = Math.max(0, Number(user.xp) || 0);
  const freezeCount = Math.max(0, Number(user.streakFreeze) || 0);
  const questState = getQuestState(user);
  const completedIds = questState.ids;
  const total = DAILY_QUESTS.length;
  const doneCount = DAILY_QUESTS.filter((quest) =>
    completedIds.includes(quest.id)
  ).length;
  const allDone = doneCount === total;
  const canBuy = xp >= FREEZE_COST_XP;
  const missingXp = Math.max(0, FREEZE_COST_XP - xp);

  const handleBuyFreeze = async () => {
    if (buying || !canBuy) return;
    setBuying(true);
    try {
      const result = await onBuyFreeze?.();
      if (result?.ok) {
        setJustBought(true);
        if (boughtTimerRef.current) clearTimeout(boughtTimerRef.current);
        boughtTimerRef.current = setTimeout(() => setJustBought(false), 900);
      }
    } finally {
      setBuying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-md sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.streak.title}
        className="glass-card animate-modal-in relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl shadow-2xl sm:rounded-3xl"
      >
        {/* Ambient neon glows */}
        <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-72 -translate-x-1/2 rounded-full bg-amber-500/25 blur-3xl" />
        <div className="pointer-events-none absolute -right-16 -bottom-24 h-48 w-56 rounded-full bg-cyan-500/15 blur-3xl" />

        {/* Header */}
        <div className="relative flex items-center justify-between gap-3 px-5 pt-5 pb-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500 text-white shadow-lg shadow-orange-500/30">
              <span className="animate-flame-halo absolute inset-0 rounded-xl bg-orange-500/60 blur-md" />
              <Flame
                className="animate-flame relative h-5 w-5"
                fill="currentColor"
                strokeWidth={1.5}
              />
            </span>
            <div>
              <h2 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
                {t.streak.title}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                {t.streak.questsSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            title={t.common.close}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="relative flex-1 space-y-4 overflow-y-auto px-5 pb-5 sm:px-6 sm:pb-6">
          <div className="grid gap-3 sm:grid-cols-2">
            {/* Streak hero */}
            <div className="relative overflow-hidden rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/15 via-orange-500/10 to-transparent p-4 dark:border-amber-400/25">
              <div className="pointer-events-none absolute -top-10 -right-8 h-28 w-28 rounded-full bg-orange-500/25 blur-2xl" />
              <div className="relative flex items-center gap-3.5">
                <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
                  <span className="animate-flame-halo absolute inset-1 rounded-full bg-gradient-to-br from-amber-400/50 to-orange-600/40 blur-md" />
                  <span className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500 text-white shadow-[0_0_24px_rgba(249,115,22,0.55)]">
                    <Flame
                      className="animate-flame h-8 w-8"
                      fill="currentColor"
                      strokeWidth={1.5}
                    />
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="flex items-end gap-1.5">
                    <span
                      key={streak}
                      className="animate-streak-bump text-4xl leading-none font-black tracking-tight text-amber-600 dark:text-amber-300"
                    >
                      {streak}
                    </span>
                    <span className="pb-1 text-xs font-bold text-amber-700/80 dark:text-amber-200/80">
                      {t.streak.days}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] font-semibold text-slate-600 dark:text-zinc-300">
                    {t.streak.streakLabel}
                  </div>
                  <div className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" />
                    {t.streak.activeToday}
                  </div>
                </div>
              </div>
            </div>

            {/* Streak Freeze */}
            <div
              className={`relative overflow-hidden rounded-2xl border p-4 transition-colors duration-300 ${
                freezeCount > 0
                  ? "border-cyan-500/40 bg-cyan-500/10 shadow-[0_0_24px_-10px_rgba(6,182,212,0.6)]"
                  : "border-slate-200/80 bg-slate-50/70 dark:border-white/10 dark:bg-white/[0.03]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors duration-300 ${
                      freezeCount > 0
                        ? "bg-gradient-to-br from-cyan-400 to-blue-600 text-white shadow-lg shadow-cyan-500/30"
                        : "bg-cyan-500/10 text-cyan-600 dark:text-cyan-300"
                    }`}
                  >
                    <Snowflake
                      className={`h-5 w-5 ${justBought ? "animate-snow-pop" : ""}`}
                    />
                  </span>
                  <div>
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                      {t.streak.freezeTitle}
                    </div>
                    <div className="text-[10px] font-semibold text-cyan-600 dark:text-cyan-300">
                      {t.streak.freezeOwned}: {freezeCount}{" "}
                      {t.streak.freezeOwnedUnit}
                    </div>
                  </div>
                </div>
                {freezeCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-cyan-500/15 px-2 py-0.5 text-[10px] font-bold text-cyan-700 dark:text-cyan-300">
                    <CheckCircle2 className="h-3 w-3" />
                  </span>
                )}
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-slate-600 dark:text-zinc-400">
                {t.streak.freezeDesc}
              </p>
              <button
                type="button"
                onClick={handleBuyFreeze}
                disabled={!canBuy || buying}
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 px-3 py-2 text-xs font-bold text-white shadow-lg shadow-cyan-500/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
              >
                {buying ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Snowflake className="h-3.5 w-3.5" />
                )}
                <span>{t.streak.freezeBuy}</span>
              </button>
              {!canBuy ? (
                <p className="mt-1.5 text-center text-[10px] font-semibold text-amber-600 dark:text-amber-300">
                  {t.streak.freezeNotEnough.replace(
                    "{amount}",
                    String(missingXp)
                  )}
                </p>
              ) : freezeCount > 0 ? (
                <p className="mt-1.5 text-center text-[10px] font-semibold text-cyan-600 dark:text-cyan-300">
                  {t.streak.freezeActiveHint}
                </p>
              ) : null}
            </div>
          </div>

          {/* Daily quests */}
          <div>
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                  <Target className="h-4 w-4" />
                </span>
                <h3 className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
                  {t.streak.questsTitle}
                </h3>
              </div>
              <span
                className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                  allDone
                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                    : "bg-cyan-500/10 text-cyan-600 dark:text-cyan-300"
                }`}
              >
                {t.streak.questsProgress
                  .replace("{done}", String(doneCount))
                  .replace("{total}", String(total))}
              </span>
            </div>

            <ul className="space-y-2.5">
              {DAILY_QUESTS.map((quest) => {
                const done = completedIds.includes(quest.id);
                const copy = t.streak.quests?.[quest.id] || {};
                const Icon = done
                  ? CheckCircle2
                  : QUEST_ICONS[quest.id] || Target;
                const isCelebrating =
                  Boolean(celebration) && celebration.questId === quest.id;

                return (
                  <li
                    key={quest.id}
                    className={`relative overflow-hidden rounded-2xl border p-3.5 transition-all duration-500 ${
                      done
                        ? "border-emerald-500/45 bg-emerald-500/[0.08] shadow-[0_0_26px_-10px_rgba(16,185,129,0.55)]"
                        : "border-slate-200/80 bg-white/60 dark:border-white/10 dark:bg-white/[0.03]"
                    }`}
                  >
                    {/* Floating "+XP" badge for the quest that just completed */}
                    {isCelebrating && (
                      <span
                        key={celebration.id}
                        className="animate-quest-xp pointer-events-none absolute top-2 right-3 z-10 inline-flex items-center gap-1 rounded-full border border-cyan-300/60 bg-gradient-to-r from-cyan-500 to-sky-500 px-2.5 py-1 text-[11px] font-black whitespace-nowrap text-white shadow-lg shadow-cyan-500/40"
                      >
                        <Zap className="h-3 w-3" fill="currentColor" />+
                        {celebration.xp} XP
                      </span>
                    )}

                    <div className="flex items-start gap-3">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all duration-500 ${
                          done
                            ? "bg-gradient-to-br from-emerald-400 to-teal-600 text-white shadow-lg shadow-emerald-500/30"
                            : "bg-cyan-500/10 text-cyan-600 dark:text-cyan-300"
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p
                              className={`text-[13px] leading-snug font-bold ${
                                done
                                  ? "text-emerald-700 dark:text-emerald-200"
                                  : "text-slate-900 dark:text-white"
                              }`}
                            >
                              {copy.title}
                            </p>
                            <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">
                              {copy.desc}
                            </p>
                          </div>
                          <span
                            className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-extrabold ${
                              done
                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                                : "bg-cyan-500/10 text-cyan-600 dark:text-cyan-300"
                            }`}
                          >
                            <Zap className="h-3 w-3" fill="currentColor" />+
                            {quest.xp} XP
                          </span>
                        </div>

                        {/* Progress bar: smoothly fills to 100% on completion */}
                        <div className="mt-2.5 flex items-center gap-2">
                          <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-slate-200/80 dark:bg-zinc-800">
                            <div
                              className={`relative h-full overflow-hidden rounded-full transition-[width] duration-700 ease-out ${
                                done
                                  ? "bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-400 shadow-[0_0_12px_rgba(16,185,129,0.7)]"
                                  : "bg-cyan-500/30"
                              }`}
                              style={{ width: done ? "100%" : "0%" }}
                            >
                              {done && (
                                <span className="animate-bar-shine absolute inset-y-0 -left-1/2 w-1/2 bg-gradient-to-r from-transparent via-white/60 to-transparent" />
                              )}
                            </div>
                          </div>
                          <span
                            className={`inline-flex w-[86px] shrink-0 items-center justify-end gap-1 text-[10px] font-bold ${
                              done
                                ? "text-emerald-600 dark:text-emerald-300"
                                : "text-slate-400 dark:text-zinc-500"
                            }`}
                          >
                            {done ? (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                {t.streak.done}
                              </>
                            ) : (
                              t.streak.inProgress
                            )}
                          </span>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            {allDone ? (
              <div className="mt-3 flex items-center justify-center gap-2 rounded-2xl border border-emerald-500/30 bg-gradient-to-r from-emerald-500/15 via-teal-500/10 to-cyan-500/15 px-4 py-3 text-center text-xs font-extrabold text-emerald-700 dark:text-emerald-200">
                <Trophy className="h-4 w-4 shrink-0" />
                <span>{t.streak.questsAllDone}</span>
                <Sparkles className="h-4 w-4 shrink-0" />
              </div>
            ) : (
              <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[10px] text-slate-400 dark:text-zinc-500">
                <Zap className="h-3 w-3" />
                {t.streak.questsResetHint}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
