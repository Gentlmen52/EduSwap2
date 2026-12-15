"use client";

import { useState, useEffect } from "react";
import { X, Check, Lightbulb, BookOpen, Sparkles } from "lucide-react";
import { SUBJECTS, GRADES, translateSubject } from "@/lib/constants";
import { useLanguage } from "@/context/LanguageContext";
import { updateUser } from "@/lib/clientDb";

export default function CreateOfferModal({
  isOpen,
  onClose,
  currentUser,
  onSaved,
}) {
  const { lang, t } = useLanguage();
  const [grade, setGrade] = useState(GRADES[0]);
  const [bio, setBio] = useState("");
  const [teachSkills, setTeachSkills] = useState([]);
  const [learnSkills, setLearnSkills] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (currentUser) {
      setGrade(currentUser.grade || GRADES[2]);
      setBio(currentUser.bio || "");
      setTeachSkills(currentUser.teachSkills || []);
      setLearnSkills(currentUser.learnSkills || []);
      setError("");
    }
  }, [currentUser, isOpen]);

  if (!isOpen || !currentUser) return null;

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
      const user = await updateUser(currentUser.id, {
        grade,
        bio,
        teachSkills,
        learnSkills,
      });
      onSaved(user);
      onClose();
    } catch (err) {
      setError(err?.message || "Saqlashda xatolik yuz berdi");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-md">
      <div className="glass-card animate-modal-in w-full max-w-lg overflow-hidden rounded-2xl shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-white/10">
          <div>
            <h3 className="font-bold text-slate-900 dark:text-white">
              {t.offerModal.title}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
              {t.offerModal.subtitle}
            </p>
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
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs text-rose-600 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                {t.auth.gradeLabel}
              </label>
              <select
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-zinc-900/80 dark:text-white"
              >
                {GRADES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                {t.auth.bioLabel}
              </label>
              <input
                type="text"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-zinc-900/80 dark:text-white"
              />
            </div>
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

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-zinc-300 dark:hover:bg-white/5"
            >
              {t.offerModal.cancelBtn}
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-5 py-2 text-sm font-bold text-white shadow-lg shadow-emerald-500/20 transition hover:brightness-110 disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              {t.offerModal.saveBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
