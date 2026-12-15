"use client";

import { useState } from "react";
import {
  Bell,
  BellRing,
  CheckCircle2,
  XCircle,
  MessageCircle,
  Award,
  Sparkles,
  Phone,
  CheckCheck,
  Trash2,
  Inbox,
} from "lucide-react";
import { translateSubject } from "@/lib/constants";
import { useLanguage } from "@/context/LanguageContext";

function formatText(notification, t, lang) {
  const template =
    t.notifications[notification.type] || t.notifications.info;
  return template
    .replaceAll("{actor}", notification.actorName || "")
    .replaceAll("{subject}", translateSubject(notification.subject, lang))
    .replaceAll("{topic}", notification.topic || "")
    .replaceAll(
      "{amount}",
      notification.amount > 0
        ? `+${notification.amount}`
        : String(notification.amount ?? "")
    );
}

const ICONS = {
  swap_request: BellRing,
  swap_accepted: CheckCircle2,
  swap_rejected: XCircle,
  swap_completed: Award,
  message: MessageCircle,
  xp: Sparkles,
  call: Phone,
};

const ICON_STYLES = {
  swap_request: "bg-amber-500/15 text-amber-600 dark:text-amber-300",
  swap_accepted: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
  swap_rejected: "bg-rose-500/15 text-rose-600 dark:text-rose-300",
  swap_completed: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
  message: "bg-cyan-500/15 text-cyan-600 dark:text-cyan-300",
  xp: "bg-amber-500/15 text-amber-600 dark:text-amber-300",
  call: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-300",
};

export default function NotificationsBell({
  notifications = [],
  unread = 0,
  onOpen,
  onMarkAll,
  onClear,
}) {
  const { lang, t } = useLanguage();
  const [open, setOpen] = useState(false);

  const handleItem = (notification) => {
    onOpen?.(notification);
    setOpen(false);
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={t.notifications.openTooltip}
        title={t.notifications.openTooltip}
        aria-expanded={open}
        className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:border-emerald-500/40 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-200"
      >
        {unread > 0 ? (
          <BellRing className="h-4 w-4 text-emerald-500" />
        ) : (
          <Bell className="h-4 w-4" />
        )}
        {unread > 0 && (
          <span className="absolute -top-1.5 -right-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-extrabold text-white shadow">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div className="animate-modal-in fixed top-[108px] right-3 z-50 w-[calc(100vw-1.5rem)] max-w-sm overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:absolute sm:top-full sm:right-0 sm:mt-2 dark:border-white/10 dark:bg-zinc-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-white/10">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-emerald-500" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {t.notifications.title}
                </h3>
                {unread > 0 && (
                  <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-300">
                    {unread} {t.notifications.unread}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1">
                {notifications.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={onMarkAll}
                      aria-label={t.notifications.markAll}
                      title={t.notifications.markAll}
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-emerald-600 dark:hover:bg-white/10 dark:hover:text-emerald-300"
                    >
                      <CheckCheck className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={onClear}
                      aria-label={t.notifications.clear}
                      title={t.notifications.clear}
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="max-h-[65vh] overflow-y-auto">
              {notifications.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                  <Inbox className="mb-2 h-8 w-8 text-slate-300 dark:text-zinc-600" />
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    {t.notifications.empty}
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-white/5">
                  {notifications.map((notification) => {
                    const Icon = ICONS[notification.type] || Bell;
                    const iconClass =
                      ICON_STYLES[notification.type] ||
                      "bg-slate-200/70 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300";
                    const time = new Date(notification.createdAt);
                    const timeLabel = Number.isNaN(time.getTime())
                      ? ""
                      : time.toLocaleString(lang === "ru" ? "ru-RU" : "uz-UZ", {
                          day: "2-digit",
                          month: "2-digit",
                          hour: "2-digit",
                          minute: "2-digit",
                        });
                    return (
                      <li key={notification.id}>
                        <button
                          type="button"
                          onClick={() => handleItem(notification)}
                          className={`flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-slate-50 dark:hover:bg-white/[0.03] ${
                            notification.read
                              ? ""
                              : "bg-emerald-500/[0.04] dark:bg-emerald-500/[0.06]"
                          }`}
                        >
                          <span
                            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${iconClass}`}
                          >
                            <Icon className="h-4 w-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-xs leading-relaxed font-medium text-slate-700 dark:text-zinc-200">
                              {formatText(notification, t, lang)}
                            </span>
                            <span className="mt-1 block text-[10px] text-slate-400 dark:text-zinc-500">
                              {timeLabel}
                            </span>
                          </span>
                          {!notification.read && (
                            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
