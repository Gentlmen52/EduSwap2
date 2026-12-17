"use client";

import { useEffect, useRef, useState } from "react";
import { PhoneOff, Video, Loader2, Timer } from "lucide-react";
import { translateSubject } from "@/lib/constants";
import { useLanguage } from "@/context/LanguageContext";
import { fetchCalls, updateCallRequest } from "@/lib/callClient";
import UserAvatar from "@/components/UserAvatar";

export default function OutgoingCallModal({ call, onCancel, onAccepted, onFailed }) {
  const { lang, t } = useLanguage();
  const [status, setStatus] = useState("ringing");
  const [cancelling, setCancelling] = useState(false);
  const doneRef = useRef(false);

  useEffect(() => {
    if (!call?.id) return;
    let active = true;
    let timer = null;

    const tick = async () => {
      if (!active || doneRef.current) return;
      try {
        const calls = await fetchCalls({ callId: call.id });
        const latest = calls[0];
        if (!latest) return;
        setStatus(latest.status);
        if (latest.status === "accepted") {
          doneRef.current = true;
          active = false;
          onAccepted?.(latest);
        } else if (["rejected", "cancelled", "completed"].includes(latest.status)) {
          doneRef.current = true;
          active = false;
          onFailed?.(latest.status === "rejected" ? "rejected" : "cancelled");
        }
      } catch {
        // transient API error - keep polling
      }
    };

    tick();
    timer = setInterval(tick, 2000);
    const timeout = setTimeout(() => {
      if (active && !doneRef.current) {
        doneRef.current = true;
        active = false;
        updateCallRequest({ id: call.id, status: "cancelled" }).catch(() => {});
        onFailed?.("timeout");
      }
    }, 90000);

    return () => {
      active = false;
      if (timer) clearInterval(timer);
      clearTimeout(timeout);
    };
  }, [call?.id, onAccepted, onFailed]);

  if (!call) return null;

  const name = call.receiverName || t.call.participant;

  const handleCancel = async () => {
    if (cancelling || doneRef.current) return;
    setCancelling(true);
    try {
      await updateCallRequest({ id: call.id, status: "cancelled" });
    } catch {
      // ignore
    } finally {
      doneRef.current = true;
      onCancel?.();
    }
  };

  return (
    <div className="fixed inset-0 z-[65] flex items-center justify-center bg-black/70 p-4 backdrop-blur-md">
      <div className="glass-card animate-modal-in w-full max-w-sm overflow-hidden rounded-3xl border-cyan-500/30 text-center shadow-2xl">
        <div className="relative overflow-hidden bg-gradient-to-br from-cyan-500/15 via-transparent to-emerald-500/15 px-6 pt-9 pb-7">
          <div className="relative mx-auto mb-5 flex h-24 w-24 items-center justify-center">
            <span className="absolute inset-0 animate-ping rounded-full bg-cyan-500/20" />
            <span className="absolute inset-3 animate-pulse rounded-full bg-cyan-500/15" />
            <UserAvatar
              firstName={(call.receiverName || "").split(" ")[0]}
              lastName={(call.receiverName || "").split(" ").slice(1).join(" ")}
              src={call.receiverAvatar}
              alt={name}
              className="relative h-20 w-20 rounded-3xl text-2xl font-extrabold shadow-xl shadow-cyan-500/30"
            />
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-[11px] font-bold text-cyan-700 dark:text-cyan-300">
            <Video className="h-3.5 w-3.5" />
            {status === "accepted" ? t.call.connecting : t.call.callingTitle}
          </div>
          <h3 className="mt-2 text-lg font-extrabold text-slate-900 dark:text-white">
            {name}
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
            {t.call.callingDesc.replaceAll("{name}", name)}
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-[11px] font-semibold text-slate-500 dark:text-zinc-400">
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 dark:bg-zinc-900/70">
              {translateSubject(call.subject, lang)}
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 dark:bg-zinc-900/70">
              <Timer className="h-3 w-3" />
              {call.durationMinutes || 30} {t.call.minutes}
            </span>
          </div>
        </div>

        <div className="border-t border-slate-200 p-5 dark:border-white/10">
          <button
            type="button"
            onClick={handleCancel}
            disabled={cancelling}
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-bold text-rose-600 transition hover:bg-rose-500/20 disabled:opacity-60 dark:text-rose-300"
          >
            {cancelling ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <PhoneOff className="h-4 w-4" />
            )}
            {t.call.cancelBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
