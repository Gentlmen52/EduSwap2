"use client";

import { useState } from "react";
import { Check, Lightbulb, BookOpen, Sparkles, GraduationCap } from "lucide-react";
import { SUBJECTS, GRADES, translateSubject } from "@/lib/constants";
import { useLanguage } from "@/context/LanguageContext";
import { updateUser } from "@/lib/clientDb";

export default function GoogleOnboardingModal({ isOpen, user, onComplete }) {
  const { lang, t } = useLanguage();
  const [grade, setGrade] = useState(user?.grade || '10-"A"');
  const [teachSkills, setTeachSkills] = useState(user?.teachSkills || []);
  const [learnSkills, setLearnSkills] = useState(user?.learnSkills || []);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!isOpen || !user) return null;

  const toggleSkill = (skill, list, setList) => {
    if (list.includes(skill)) {
      setList(list.filter((s) => s !== skill));
    } else {
      setList([...list, skill]);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (teachSkills.length === 0 || learnSkills.length === 0) {
      setError(
        lang === "ru"
          ? "Выберите хотя бы по одному предмету"
          : "Kamida bitta biladigan va bitta o'rganmoqchi fanni tanlang"
      );
      return;
    }
    setLoading(true);
    setError("");
    try {
      const updated = await updateUser(user.id, {
        grade,
        teachSkills,
        learnSkills,
        needsOnboarding: false,
        bio: `${grade} sinf o'quvchisi. Bilim almashishga tayyorman!`,
      });
      onComplete(updated);
    } catch (err) {
      setError(err?.message || "Saqlashda xatolik yuz berdi");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md">
      <div className="glass-card animate-modal-in w-full max-w-lg overflow-hidden rounded-2xl shadow-2xl">
        <div className="flex items-center gap-3 border-b border-slate-200 px-6 py-4 dark:border-white/10">
          {user.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.firstName}
              className="h-10 w-10 rounded-xl object-cover"
            />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-cyan-500 text-white">
              <GraduationCap className="h-5 w-5" />
            </div>
          )}
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {t.onboarding.title}
            </h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              {t.onboarding.subtitle}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs text-rose-600 dark:text-rose-300">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-zinc-300">
              {t.auth.gradeLabel}
            </label>
            <select
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-zinc-900/80 dark:text-white"
            >
              {GRADES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-300">
              <Lightbulb className="h-3.5 w-3.5" />
              {t.auth.teachLabel}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {SUBJECTS.map((subj) => {
                const selected = teachSkills.includes(subj);
                return (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => toggleSkill(subj, teachSkills, setTeachSkills)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                      selected
                        ? "border-emerald-500 bg-emerald-500/20 text-emerald-700 dark:text-emerald-200"
                        : "border-slate-200 bg-slate-50 text-slate-600 dark:border-white/10 dark:bg-zinc-900/60 dark:text-zinc-400"
                    }`}
                  >
                    {selected && <Check className="h-3 w-3" />}
                    {translateSubject(subj, lang)}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-cyan-600 dark:text-cyan-300">
              <BookOpen className="h-3.5 w-3.5" />
              {t.auth.learnLabel}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {SUBJECTS.map((subj) => {
                const selected = learnSkills.includes(subj);
                return (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => toggleSkill(subj, learnSkills, setLearnSkills)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                      selected
                        ? "border-cyan-500 bg-cyan-500/20 text-cyan-700 dark:text-cyan-200"
                        : "border-slate-200 bg-slate-50 text-slate-600 dark:border-white/10 dark:bg-zinc-900/60 dark:text-zinc-400"
                    }`}
                  >
                    {selected && <Check className="h-3 w-3" />}
                    {translateSubject(subj, lang)}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-500/20 transition hover:brightness-110 disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {t.onboarding.saveBtn}
          </button>
        </form>
      </div>
    </div>
  );
}
