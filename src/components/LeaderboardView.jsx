"use client";

import { Crown, Trophy, Medal, Star } from "lucide-react";
import { AVATAR_COLORS, getInitials, getRankInfo } from "@/lib/constants";
import { useLanguage } from "@/context/LanguageContext";

const RANK_TIERS_STYLE = [
  "text-slate-600 border-slate-300 bg-slate-100 dark:text-zinc-400 dark:border-zinc-700 dark:bg-zinc-800/60",
  "text-cyan-700 border-cyan-500/30 bg-cyan-500/10 dark:text-cyan-300",
  "text-emerald-700 border-emerald-500/30 bg-emerald-500/10 dark:text-emerald-300",
  "text-amber-700 border-amber-500/40 bg-amber-500/15 dark:text-amber-300",
];

export default function LeaderboardView({ users = [], currentUser }) {
  const { lang, t } = useLanguage();
  const sorted = [...users].sort((a, b) => (b.xp || 0) - (a.xp || 0));

  return (
    <div className="animate-fade-in space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          {t.leaderboard.title}
        </h2>
        <p className="text-xs text-slate-500 dark:text-zinc-400">
          {t.leaderboard.subtitle}
        </p>
      </div>

      {/* Rank Tiers Legend */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {t.leaderboard.ranks.map((tier, i) => (
          <div
            key={tier.name}
            className={`rounded-xl border px-3 py-2.5 ${RANK_TIERS_STYLE[i]}`}
          >
            <div className="text-xs font-bold">{tier.name}</div>
            <div className="mt-0.5 text-[11px] opacity-80">{tier.range}</div>
          </div>
        ))}
      </div>

      {/* Top 3 Podium Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {sorted.slice(0, 3).map((u, idx) => {
          const rank = getRankInfo(u.xp, lang);
          const grad = AVATAR_COLORS[u.avatarColor] || AVATAR_COLORS.emerald;
          const isMe = currentUser?.id === u.id;

          const podiumStyles = [
            {
              border: "border-amber-500/50 shadow-[0_0_30px_-8px_rgba(245,158,11,0.35)]",
              icon: <Crown className="h-5 w-5 text-amber-500 dark:text-amber-400" />,
              place: t.leaderboard.place1,
              placeBg: "bg-amber-500/20 text-amber-700 dark:text-amber-300",
            },
            {
              border: "border-cyan-500/40 shadow-[0_0_24px_-8px_rgba(6,182,212,0.28)]",
              icon: <Trophy className="h-5 w-5 text-cyan-600 dark:text-cyan-400" />,
              place: t.leaderboard.place2,
              placeBg: "bg-cyan-500/20 text-cyan-700 dark:text-cyan-300",
            },
            {
              border: "border-emerald-500/40 shadow-[0_0_24px_-8px_rgba(16,185,129,0.25)]",
              icon: <Medal className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />,
              place: t.leaderboard.place3,
              placeBg: "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300",
            },
          ][idx];

          return (
            <div
              key={u.id}
              className={`glass-card relative overflow-hidden rounded-2xl border p-5 ${podiumStyles.border}`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${podiumStyles.placeBg}`}
                >
                  {podiumStyles.icon}
                  {podiumStyles.place}
                </span>
                {isMe && (
                  <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-800 dark:bg-white/10 dark:text-white">
                    {t.leaderboard.you}
                  </span>
                )}
              </div>

              <div className="mt-4 flex items-center gap-3">
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br ${grad} text-base font-bold text-white shadow-lg`}
                >
                  {getInitials(u.firstName, u.lastName)}
                </div>
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">
                    {u.firstName} {u.lastName}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-zinc-400">
                    {u.grade} {t.nav.gradeSuffix}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3 dark:border-white/10">
                <div>
                  <div className="text-lg font-extrabold text-amber-600 dark:text-amber-300">
                    {u.xp} XP
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                    {rank.title}
                  </div>
                </div>
                <div className="text-right text-xs text-slate-500 dark:text-zinc-400">
                  <div className="flex items-center justify-end gap-1 font-semibold text-slate-900 dark:text-white">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    {u.rating || 5.0}
                  </div>
                  <div>
                    {u.lessonsGiven || 0} {t.leaderboard.lessons}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Full Rankings Table */}
      <div className="glass-card overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 dark:border-white/10 dark:text-zinc-400">
                <th className="px-5 py-3.5">{t.leaderboard.rankHeader}</th>
                <th className="px-5 py-3.5">{t.leaderboard.studentHeader}</th>
                <th className="px-5 py-3.5">{t.leaderboard.titleHeader}</th>
                <th className="px-5 py-3.5 text-center">{t.leaderboard.lessonsHeader}</th>
                <th className="px-5 py-3.5 text-center">{t.leaderboard.ratingHeader}</th>
                <th className="px-5 py-3.5 text-right">{t.leaderboard.xpHeader}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-white/5">
              {sorted.map((u, idx) => {
                const rank = getRankInfo(u.xp, lang);
                const grad = AVATAR_COLORS[u.avatarColor] || AVATAR_COLORS.emerald;
                const isMe = currentUser?.id === u.id;
                return (
                  <tr
                    key={u.id}
                    className={`transition hover:bg-slate-50 dark:hover:bg-white/[0.03] ${
                      isMe ? "bg-emerald-500/[0.06]" : ""
                    }`}
                  >
                    <td className="px-5 py-3.5 font-bold text-slate-500 dark:text-zinc-400">
                      #{idx + 1}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${grad} text-xs font-bold text-white`}
                        >
                          {getInitials(u.firstName, u.lastName)}
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {u.firstName} {u.lastName}{" "}
                            {isMe && (
                              <span className="ml-1 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-600 dark:text-emerald-300">
                                {t.leaderboard.you}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-zinc-500">
                            {u.grade}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${rank.badgeClass}`}
                      >
                        {rank.title}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-center text-slate-700 dark:text-zinc-300">
                      {u.lessonsGiven || 0}
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      <span className="inline-flex items-center gap-1 font-medium text-slate-800 dark:text-zinc-200">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {u.rating || 5.0}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right font-extrabold text-amber-600 dark:text-amber-300">
                      {u.xp} XP
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
