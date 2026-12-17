"use client";

import { useEffect, useRef } from "react";
import { Phone, PhoneOff, Video, BookOpen, Timer } from "lucide-react";
import { translateSubject } from "@/lib/constants";
import { useLanguage } from "@/context/LanguageContext";
import { createRingtone } from "@/lib/ringtone";
import UserAvatar from "@/components/UserAvatar";

export default function IncomingCallModal({ call, onAccept, onReject }) {
  const { lang, t } = useLanguage();
  const ringtoneRef = useRef(null);
  const callId = call?.id || null;

  // Ringtone generated with Web Audio (no audio asset needed). It stops
  // immediately on accept/reject and whenever the modal unmounts.
  useEffect(() => {
    if (!callId) return undefined;
    const ringtone = createRingtone();
    ringtoneRef.current = ringtone;
    ringtone.start();
    return () => {
      ringtone.stop();
      if (ringtoneRef.current === ringtone) ringtoneRef.current = null;
    };
  }, [callId]);

  const stopRingtone = () => {
    try {
      ringtoneRef.current?.stop();
    } catch {
      // ignore
    }
    ringtoneRef.current = null;
  };

  if (!call) return null;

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
            <UserAvatar
              firstName={(call.callerName || "").split(" ")[0]}
              lastName={(call.callerName || "").split(" ").slice(1).join(" ")}
              src={call.callerAvatar}
              alt={name}
              className="relative h-20 w-20 rounded-3xl text-2xl font-extrabold shadow-xl shadow-emerald-500/30"
            />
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
            onClick={() => {
              stopRingtone();
              onReject?.(call);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-bold text-rose-600 transition hover:bg-rose-500/20 dark:text-rose-300"
          >
            <PhoneOff className="h-4 w-4" />
            {t.call.rejectBtn}
          </button>
          <button
            type="button"
            onClick={() => {
              stopRingtone();
              onAccept?.(call);
            }}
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
