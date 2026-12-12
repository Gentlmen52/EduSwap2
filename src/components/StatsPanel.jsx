"use client";

import { Clock, Users, TrendingUp, Award } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { translateSubject } from "@/lib/constants";

export default function StatsPanel({ users = [], swaps = [] }) {
  const { lang, t } = useLanguage();
  const completedCount = swaps.filter((s) => s.status === "completed").length;
  const activeCount = swaps.filter((s) => s.status === "accepted").length;
  const totalHours = completedCount + Math.round(activeCount * 0.5);

  const activeMentors = users.filter((u) => (u.teachSkills || []).length > 0).length;

  const subjectCounts = {};
  users.forEach((u) => {
    (u.learnSkills || []).forEach((s) => {
      subjectCounts[s] = (subjectCounts[s] || 0) + 1;
    });
  });
  swaps.forEach((sw) => {
    if (sw.subject) {
      subjectCounts[sw.subject] = (subjectCounts[sw.subject] || 0) + 2;
    }
  });

  const topSubjects = Object.entries(subjectCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);
  const maxSubj = topSubjects[0]?.[1] || 1;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
        <div className="glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
              {t.stats.knowledgeExchanged}
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {totalHours} {t.stats.hoursUnit}
          </div>
          <div className="mt-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
            {completedCount} {t.stats.lessonsCompleted}
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
              {t.stats.activeMentors}
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-600 dark:text-cyan-400">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {activeMentors} {t.stats.peopleUnit}
          </div>
          <div className="mt-0.5 text-[11px] font-medium text-cyan-600 dark:text-cyan-400">
            {t.stats.acrossSchool}
          </div>
        </div>
      </div>

      {/* Top Subjects */}
      <div className="glass-card rounded-2xl p-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-zinc-200">
            <TrendingUp className="h-4 w-4 text-amber-500 dark:text-amber-400" />
            {t.stats.topSubjects}
          </span>
          <Award className="h-4 w-4 text-slate-400 dark:text-zinc-500" />
        </div>
        <div className="space-y-2.5">
          {topSubjects.map(([name, count]) => {
            const pct = Math.round((count / maxSubj) * 100);
            return (
              <div key={name}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700 dark:text-zinc-300">
                    {translateSubject(name, lang)}
                  </span>
                  <span className="text-slate-500 dark:text-zinc-500">
                    {count} {t.stats.requestsUnit}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-zinc-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
