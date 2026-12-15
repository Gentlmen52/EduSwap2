"use client";

import { useEffect, useRef } from "react";
import { Phone, PhoneOff, Video, BookOpen, Timer } from "lucide-react";
import { AVATAR_COLORS, getInitials, translateSubject } from "@/lib/constants";
import { useLanguage } from "@/context/LanguageContext";

export default function IncomingCallModal({ call, onAccept, onReject }) {
  const { lang, t } = useLanguage();
  const audioRef = useRef(null);

  // Two-tone ringtone generated with Web Audio (no audio asset needed).
  useEffect(() => {
    if (!call || typeof window === "undefined") return;
    let interval = null;
    let ctx = null;
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (AudioCtor) {
        ctx = new AudioCtor();
        audioRef.current = ctx;
        const beep = () => {
          if (!ctx || ctx.state === "closed") return;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(880, ctx.currentTime);
          osc.frequency.setValueAtTime(1174, ctx.currentTime + 0.18);
          gain.gain.setValueAtTime(0.0001, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.55);
          osc.connect(gain).connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + 0.6);
        };
        ctx.resume?.().catch(() => {});
        beep();
        interval = setInterval(beep, 1800);
      }
    } catch {
      // Audio is optional; the visual alert still works.
    }
    return () => {
      if (interval) clearInterval(interval);
      try {
        audioRef.current?.close?.();
      } catch {
        // ignore
      }
      audioRef.current = null;
    };
  }, [call]);

  if (!call) return null;

  const grad = AVATAR_COLORS.emerald;
  const name = call.callerName || t.call.participant;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
      <div className="glass-card animate-modal-in w-full max-w-md overflow-hidden rounded-3xl border-emerald-500/30 shadow-2xl">
        <div className="relative overflow-hidden bg-gradient-to-br from-emerald-500/15 via-transparent to-cyan-500/15 px-6 pt-8 pb-6 text-center">
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute -top-16 left-1/2 h-40 w-40 -translate-x-1/2 rounded-full bg-emerald-500/20 blur-3xl" />
          </div>

          <div className="relative mx-auto mb-4 flex h-24 w-24 items-center justify-center">
            <span className="absolute inset-0 animate-ping rounded-full bg-emerald-500/20" />
            <span className="absolute inset-2 animate-pulse rounded-full bg-emerald-500/15" />
            <div
              className={`relative flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br ${grad} text-2xl font-extrabold text-white shadow-xl shadow-emerald-500/30`}
            >
              {getInitials(
                (call.callerName || "").split(" ")[0],
                (call.callerName || "").split(" ")[1] || ""
              )}
            </div>
          </div>

          <div className="relative">
            <div className="mb-1 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
              <Video className="h-3.5 w-3.5" />
              {t.call.incomingTitle}
            </div>
            <h3 className="mt-2 text-xl font-extrabold text-slate-900 dark:text-white">
              {name}
            </h3>
            <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-slate-600 dark:text-zinc-300">
              {t.call.incomingDesc
                .replaceAll("{name}", name)
                .replaceAll("{subject}", translateSubject(call.subject, lang))
                .replaceAll("{minutes}", String(call.durationMinutes || 30))}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-[11px] font-semibold text-slate-500 dark:text-zinc-400">
              <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 dark:bg-zinc-900/70">
                <BookOpen className="h-3 w-3" />
                {translateSubject(call.subject, lang)}
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 dark:bg-zinc-900/70">
                <Timer className="h-3 w-3" />
                {call.durationMinutes || 30} {t.call.minutes}
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 border-t border-slate-200 p-5 dark:border-white/10">
          <button
            type="button"
            onClick={() => onReject?.(call)}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-bold text-rose-600 transition hover:bg-rose-500/20 dark:text-rose-300"
          >
            <PhoneOff className="h-4 w-4" />
            {t.call.rejectBtn}
          </button>
          <button
            type="button"
            onClick={() => onAccept?.(call)}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-500/25 transition hover:brightness-110"
          >
            <Phone className="h-4 w-4" />
            {t.call.acceptBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
