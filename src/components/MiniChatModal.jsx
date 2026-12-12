"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { X, Send, MessageCircle, Clock } from "lucide-react";
import { AVATAR_COLORS, getInitials, translateSubject } from "@/lib/constants";
import { useLanguage } from "@/context/LanguageContext";
import { listMessages, createMessage } from "@/lib/clientDb";

export default function MiniChatModal({
  isOpen,
  onClose,
  swap,
  currentUser,
  otherUser,
}) {
  const { lang, t } = useLanguage();
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  const refreshMessages = useCallback(() => {
    if (!swap?.id) return;
    try {
      setMessages(listMessages(swap.id));
    } catch {
      // ignore read errors
    }
  }, [swap?.id]);

  useEffect(() => {
    if (!isOpen || !swap?.id) return;
    refreshMessages();

    // Refresh when this tab writes to localStorage, or another tab does.
    const onDbUpdated = () => refreshMessages();
    const onStorage = (event) => {
      if (!event.key || event.key === "eduswap_client_db_v1") refreshMessages();
    };
    window.addEventListener("eduswap-db-updated", onDbUpdated);
    window.addEventListener("storage", onStorage);

    // Light polling keeps multi-tab chats in sync without a server.
    const timer = setInterval(refreshMessages, 2500);
    return () => {
      window.removeEventListener("eduswap-db-updated", onDbUpdated);
      window.removeEventListener("storage", onStorage);
      clearInterval(timer);
    };
  }, [isOpen, swap?.id, refreshMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  if (!isOpen || !swap || !currentUser) return null;

  const handleSend = async (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    try {
      createMessage({
        swapId: swap.id,
        senderId: currentUser.id,
        senderName: `${currentUser.firstName || ""} ${currentUser.lastName || ""}`.trim(),
        text: trimmed,
      });
      setMessages(listMessages(swap.id));
      setText("");
    } catch (err) {
      console.error("Send message error:", err);
    } finally {
      setSending(false);
    }
  };

  const grad = AVATAR_COLORS[otherUser?.avatarColor] || AVATAR_COLORS.cyan;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-md">
      <div className="glass-card animate-modal-in flex h-[540px] max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-2xl shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-white/10">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br ${grad} text-xs font-bold text-white`}
            >
              {otherUser
                ? getInitials(otherUser.firstName, otherUser.lastName)
                : "?"}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {otherUser
                    ? `${otherUser.firstName} ${otherUser.lastName}`
                    : t.chatModal.titleFallback}
                </h3>
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                {translateSubject(swap.subject, lang)} • {swap.proposedTime}
              </p>
            </div>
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

        {/* Info Banner */}
        <div className="flex items-center gap-2 border-b border-slate-200/70 bg-cyan-500/10 px-5 py-2 text-[11px] text-cyan-700 dark:border-white/5 dark:text-cyan-300">
          <Clock className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">
            {t.chatModal.topicPrefix} {swap.topic}
          </span>
        </div>

        {/* Messages */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center text-slate-400 dark:text-zinc-500">
              <MessageCircle className="mb-2 h-8 w-8 opacity-60" />
              <p className="text-xs">{t.chatModal.emptyChat}</p>
            </div>
          ) : (
            messages.map((m) => {
              const isMe = m.senderId === currentUser.id;
              const timeStr = new Date(m.createdAt).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              });
              return (
                <div
                  key={m.id}
                  className={`flex ${isMe ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-sm ${
                      isMe
                        ? "rounded-br-sm bg-gradient-to-r from-emerald-500 to-cyan-500 font-medium text-white"
                        : "rounded-bl-sm border border-slate-200 bg-slate-100 text-slate-800 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-100"
                    }`}
                  >
                    <p className="leading-relaxed">{m.text}</p>
                    <div
                      className={`mt-1 text-right text-[10px] ${
                        isMe ? "text-white/80" : "text-slate-400 dark:text-zinc-500"
                      }`}
                    >
                      {timeStr}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <form
          onSubmit={handleSend}
          className="flex items-center gap-2 border-t border-slate-200 p-3 dark:border-white/10"
        >
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t.chatModal.inputPlaceholder}
            className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-zinc-900/90 dark:text-white dark:placeholder-zinc-500"
          />
          <button
            type="submit"
            disabled={!text.trim() || sending}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-white transition hover:bg-emerald-600 disabled:opacity-40"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
