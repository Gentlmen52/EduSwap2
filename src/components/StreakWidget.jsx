"use client";

import { Flame, Zap, Snowflake, Target } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { DAILY_QUESTS, getQuestState } from "@/lib/streak";

// Compact header widget: animated streak flame with the day count, XP chip and
// a tiny daily-quest progress pill. Clicking it opens DailyQuestsModal.
export default function StreakWidget({
  user,
  onOpen,
  celebration = null,
  modalOpen = false,
}) {
  const { t } = useLanguage();
  if (!user) return null;

  const streak = Math.max(0, Number(user.streak) || 0);
  const xp = Math.max(0, Number(user.xp) || 0);
  const freeze = Math.max(0, Number(user.streakFreeze) || 0);
  const questState = getQuestState(user);
  const doneCount = DAILY_QUESTS.filter((quest) =>
    questState.ids.includes(quest.id)
  ).length;

  return (
    <div className="relative">
      {/* Floating "+XP" badge that shoots up from the widget */}
      {celebration && !modalOpen && (
        <span
          key={celebration.id}
          className="pointer-events-none absolute inset-x-0 -top-2 z-50 flex justify-center"
        >
          <span className="animate-quest-xp inline-flex items-center gap-1 rounded-full border border-cyan-300/60 bg-gradient-to-r from-cyan-500 to-sky-500 px-2.5 py-1 text-[11px] font-black whitespace-nowrap text-white shadow-lg shadow-cyan-500/40">
            <Zap className="h-3 w-3" fill="currentColor" />+{celebration.xp} XP
          </span>
        </span>
      )}

      <button
        type="button"
        onClick={onOpen}
        title={t.streak.widgetTooltip}
        aria-label={t.streak.widgetTooltip}
        aria-haspopup="dialog"
        aria-expanded={modalOpen}
        className="group relative flex items-center gap-1.5 overflow-hidden rounded-xl border border-amber-500/30 bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-cyan-500/10 px-2 py-1.5 transition hover:border-amber-500/60 hover:shadow-[0_0_20px_-4px_rgba(251,146,60,0.55)] sm:px-2.5 dark:border-amber-400/25 dark:from-amber-500/15 dark:via-orange-500/10 dark:to-cyan-500/10"
      >
        {/* Streak flame */}
        <span className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500 text-white shadow-[0_0_14px_rgba(249,115,22,0.6)] sm:h-7 sm:w-7">
          <span className="animate-flame-halo absolute inset-0 rounded-lg bg-orange-500/70 blur-md" />
          <Flame
            className="animate-flame relative h-3.5 w-3.5 sm:h-4 sm:w-4"
            fill="currentColor"
            strokeWidth={1.5}
          />
        </span>
        <span className="text-xs font-black tabular-nums text-amber-600 sm:text-sm dark:text-amber-300">
          {streak}
        </span>

        {freeze > 0 && (
          <span
            title={`${t.streak.freezeTitle}: ${freeze} ${t.streak.freezeOwnedUnit}`}
            className="hidden items-center gap-0.5 rounded-full bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-extrabold text-cyan-600 sm:inline-flex dark:text-cyan-300"
          >
            <Snowflake className="h-3 w-3" />
            {freeze}
          </span>
        )}

        <span className="mx-0.5 h-4 w-px bg-slate-300/70 sm:h-5 dark:bg-white/10" />

        {/* XP chip */}
        <Zap
          className="h-3.5 w-3.5 shrink-0 text-cyan-500 drop-shadow-[0_0_6px_rgba(6,182,212,0.6)]"
          fill="currentColor"
        />
        <span className="text-[11px] font-extrabold tabular-nums text-cyan-600 sm:text-xs dark:text-cyan-300">
          {xp}
        </span>

        {/* Daily quest mini progress (hidden on very narrow screens) */}
        <span
          title={t.streak.questsTitle}
          className="ml-0.5 hidden items-center gap-0.5 rounded-full bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-600 md:inline-flex dark:text-emerald-300"
        >
          <Target className="h-3 w-3" />
          {doneCount}/{DAILY_QUESTS.length}
        </span>
      </button>
    </div>
  );
}
