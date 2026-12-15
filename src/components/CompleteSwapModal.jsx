"use client";

import { useState } from "react";
import { X, Star, Award, CheckCircle2 } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { translateSubject } from "@/lib/constants";
import { updateSwap } from "@/lib/clientDb";

export default function CompleteSwapModal({
  isOpen,
  onClose,
  swap,
  mentor,
  onCompleted,
}) {
  const { lang, t } = useLanguage();
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [review, setReview] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!isOpen || !swap) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const data = await updateSwap(swap.id, {
        status: "completed",
        rating,
        review,
      });
      onCompleted(data);
      onClose();
    } catch (err) {
      setError(err?.message || "Darsni yakunlashda xatolik yuz berdi");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-md">
      <div className="glass-card animate-modal-in w-full max-w-md overflow-hidden rounded-2xl shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <Award className="h-5 w-5 text-amber-500 dark:text-amber-400" />
            <h3 className="font-bold text-slate-900 dark:text-white">
              {t.completeModal.title}
            </h3>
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

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs text-rose-600 dark:text-rose-300">
              {error}
            </div>
          )}
          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3.5 text-sm text-emerald-800 dark:text-emerald-200">
            <div className="font-semibold">
              {translateSubject(swap.subject, lang)}: {swap.topic}
            </div>
            <div className="mt-1 text-xs text-emerald-700 dark:text-emerald-300/80">
              {mentor ? `${mentor.firstName} ${mentor.lastName}` : "Mentor"} —{" "}
              {t.completeModal.xpInfo}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold text-slate-700 dark:text-zinc-300">
              {t.completeModal.rateLabel}
            </label>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => {
                const active = (hoverRating || rating) >= star;
                return (
                  <button
                    key={star}
                    type="button"
                    onMouseEnter={() => setHoverRating(star)}
                    onMouseLeave={() => setHoverRating(0)}
                    onClick={() => setRating(star)}
                    className="rounded-lg p-1 transition hover:scale-110"
                  >
                    <Star
                      className={`h-7 w-7 transition ${
                        active
                          ? "fill-amber-400 text-amber-400"
                          : "text-slate-300 dark:text-zinc-600"
                      }`}
                    />
                  </button>
                );
              })}
              <span className="ml-2 text-sm font-semibold text-amber-600 dark:text-amber-300">
                {rating} / 5
              </span>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-zinc-300">
              {t.completeModal.reviewLabel}
            </label>
            <textarea
              rows={3}
              value={review}
              onChange={(e) => setReview(e.target.value)}
              placeholder={t.completeModal.reviewPlaceholder}
              className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-zinc-900/80 dark:text-white dark:placeholder-zinc-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-zinc-300 dark:hover:bg-white/5"
            >
              {t.completeModal.backBtn}
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-500/20 transition hover:brightness-110 disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {t.completeModal.confirmBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
