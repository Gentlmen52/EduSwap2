"use client";

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  GraduationCap,
  Sparkles,
  Search,
  Award,
  Star,
  BookOpen,
  Lightbulb,
  Users,
  Trophy,
  Compass,
  CalendarCheck,
  Send,
  LogOut,
  LogIn,
  Shield,
  Sun,
  Moon,
  PlusCircle,
  CheckCircle2,
  X,
  Video,
  Zap,
} from "lucide-react";
import {
  SUBJECTS,
  GRADES,
  getRankInfo,
  translateSubject,
} from "@/lib/constants";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import UserAvatar from "./UserAvatar";
import AuthModal from "./AuthModal";
import GoogleOnboardingModal from "./GoogleOnboardingModal";
import ProfileModal from "./ProfileModal";
import CreateOfferModal from "./CreateOfferModal";
import SwapRequestModal from "./SwapRequestModal";
import CompleteSwapModal from "./CompleteSwapModal";
import MiniChatModal from "./MiniChatModal";
import MySwapsView from "./MySwapsView";
import LeaderboardView from "./LeaderboardView";
import StatsPanel from "./StatsPanel";
import NotificationsBell from "./NotificationsBell";
import StreakWidget from "./StreakWidget";
import DailyQuestsModal from "./DailyQuestsModal";
import PreCallModal from "./PreCallModal";
import IncomingCallModal from "./IncomingCallModal";
import OutgoingCallModal from "./OutgoingCallModal";
import {
  loadInitialData,
  listUsers,
  getUserById,
  setSessionUserId,
  clearSession,
  getNotifications,
  getUnreadNotificationCount,
  markNotificationRead,
  markAllNotificationsRead,
  clearNotifications,
  notifyUser,
  completeQuest,
  purchaseStreakFreeze,
  syncUserProgress,
} from "@/lib/clientDb";
import {
  DAILY_QUESTS,
  FREEZE_COST_XP,
  getDateKey,
  getQuestState,
} from "@/lib/streak";
import { fetchCalls, updateCallRequest } from "@/lib/callClient";

export default function EduSwapApp() {
  const { lang, toggleLang, t } = useLanguage();
  const { isDark, toggleTheme } = useTheme();
  const router = useRouter();

  const [users, setUsers] = useState([]);
  const [swaps, setSwaps] = useState([]);
  const [currentUserId, setCurrentUserId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("feed"); // 'feed' | 'swaps' | 'leaderboard'

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("ALL");
  const [selectedGrade, setSelectedGrade] = useState("ALL");

  // Modals
  const [authOpen, setAuthOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [onboardingUser, setOnboardingUser] = useState(null);
  const [offerModalOpen, setOfferModalOpen] = useState(false);
  const [requestMentor, setRequestMentor] = useState(null);
  const [chatState, setChatState] = useState({
    open: false,
    swap: null,
    otherUser: null,
  });
  const [completeState, setCompleteState] = useState({
    open: false,
    swap: null,
    mentor: null,
  });

  // Notifications + live video call state
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [preCall, setPreCall] = useState({
    open: false,
    target: null,
    mentor: null,
    student: null,
  });
  const [incomingCall, setIncomingCall] = useState(null);
  const [outgoingCall, setOutgoingCall] = useState(null);

  // Focus Streak + Daily Quests
  const [streakOpen, setStreakOpen] = useState(false);
  const [celebration, setCelebration] = useState(null);

  const seenIncomingRef = useRef(new Set());
  const notificationsInitializedRef = useRef(false);
  const unreadRef = useRef(0);
  const celebrationTimerRef = useRef(null);
  const questGuardRef = useRef(new Set());
  const pendingQuestsRef = useRef(new Set());
  const currentUserIdRef = useRef(null);
  const usersRef = useRef([]);
  const streakTRef = useRef(t.streak);

  // Floating Toast
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = "emerald", meta = null) => {
    const id = Date.now() + Math.random();
    setToast({ message, type, id, ...(meta || {}) });
    const duration = meta?.xp ? 4200 : 3400;
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, duration);
  }, []);

  useEffect(() => {
    streakTRef.current = t.streak;
  }, [t.streak]);

  useEffect(() => {
    currentUserIdRef.current = currentUserId;
  }, [currentUserId]);

  useEffect(() => {
    usersRef.current = users;
  }, [users]);

  useEffect(
    () => () => {
      if (celebrationTimerRef.current) {
        clearTimeout(celebrationTimerRef.current);
        celebrationTimerRef.current = null;
      }
    },
    []
  );

  const applyUserUpdate = useCallback((updatedUser) => {
    if (!updatedUser?.id) return;
    setUsers((prev) =>
      prev.map((u) => (u.id === updatedUser.id ? updatedUser : u))
    );
  }, []);

  const refreshNotifications = useCallback(
    async (userId) => {
      if (!userId) {
        setNotifications([]);
        setUnreadCount(0);
        unreadRef.current = 0;
        notificationsInitializedRef.current = false;
        return;
      }
      try {
        const list = await getNotifications(userId);
        const count = list.filter((n) => !n.read).length;
        setNotifications(list);
        setUnreadCount(count);
        if (
          notificationsInitializedRef.current &&
          count > unreadRef.current
        ) {
          showToast(t.notifications.newToast, "cyan");
        }
        notificationsInitializedRef.current = true;
        unreadRef.current = count;
      } catch (err) {
        console.error("Notifications load error:", err);
      }
    },
    [showToast, t.notifications.newToast]
  );

  // Hydration-safe initial load: state starts empty (matching SSR output),
  // then useEffect fetches fresh data from MockAPI and flips loading off.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const {
          users: storedUsers,
          swaps: storedSwaps,
          currentUser: sessionUser,
        } = await loadInitialData();
        if (cancelled) return;
        setUsers(storedUsers);
        setSwaps(storedSwaps);
        if (sessionUser) {
          setCurrentUserId(sessionUser.id);
          if (sessionUser.needsOnboarding) {
            setOnboardingUser(sessionUser);
          }
        }
      } catch (err) {
        console.error("MockAPI data load error:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const currentUser = useMemo(
    () => users.find((u) => u.id === currentUserId) || null,
    [users, currentUserId]
  );

  // Keep the notification bell in sync with this tab and other tabs.
  useEffect(() => {
    refreshNotifications(currentUserId);
  }, [currentUserId, refreshNotifications]);

  useEffect(() => {
    const onUpdate = () => refreshNotifications(currentUserId);
    window.addEventListener("eduswap-db-updated", onUpdate);
    return () => {
      window.removeEventListener("eduswap-db-updated", onUpdate);
    };
  }, [currentUserId, refreshNotifications]);

  // Focus Streak: on sign-in (or page load) roll the day over and persist it.
  useEffect(() => {
    if (!currentUserId) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const result = await syncUserProgress(currentUserId);
        if (cancelled) return;
        // If a quest is in flight, its own result already contains the
        // rolled-over state, so avoid overwriting the optimistic UI.
        if (result?.user && result.changed && pendingQuestsRef.current.size === 0) {
          applyUserUpdate(result.user);
        }
        if (result?.freezeSaved) {
          showToast(streakTRef.current.freezeUsedToast, "cyan");
        }
      } catch (err) {
        console.error("Streak sync error:", err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [currentUserId, applyUserUpdate, showToast]);

  // Keep the current user's XP / streak in sync with other tabs and pages
  // (call room, admin panel, etc.) when the DB changes elsewhere.
  useEffect(() => {
    if (!currentUserId) return undefined;
    let cancelled = false;
    let timer = null;
    const onUpdate = () => {
      if (pendingQuestsRef.current.size > 0) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(async () => {
        if (pendingQuestsRef.current.size > 0) return;
        try {
          const fresh = await getUserById(currentUserId);
          if (!cancelled && fresh) {
            setUsers((prev) =>
              prev.map((u) => (u.id === fresh.id ? fresh : u))
            );
          }
        } catch {
          // best-effort sync
        }
      }, 450);
    };
    window.addEventListener("eduswap-db-updated", onUpdate);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      window.removeEventListener("eduswap-db-updated", onUpdate);
    };
  }, [currentUserId]);

  // Marks a daily quest as done: optimistically updates the UI (progress bar,
  // XP chip, floating "+XP" badge, success toast), then persists via MockAPI.
  const completeDailyQuest = useCallback(
    async (questId) => {
      const userId = currentUserIdRef.current;
      if (!userId) return;
      const quest = DAILY_QUESTS.find((q) => q.id === questId);
      if (!quest) return;

      const today = getDateKey();
      const guardKey = `${userId}:${questId}:${today}`;
      if (questGuardRef.current.has(guardKey)) return;

      const localUser = usersRef.current.find((u) => u.id === userId);
      if (localUser && getQuestState(localUser, today).ids.includes(questId)) {
        questGuardRef.current.add(guardKey);
        return;
      }

      questGuardRef.current.add(guardKey);
      pendingQuestsRef.current.add(guardKey);

      setUsers((prev) =>
        prev.map((u) => {
          if (u.id !== userId) return u;
          const state = getQuestState(u, today);
          if (state.ids.includes(questId)) return u;
          return {
            ...u,
            xp: Math.max(0, Number(u.xp) || 0) + quest.xp,
            completedQuests: { date: today, ids: [...state.ids, questId] },
          };
        })
      );

      const celebrationId = `${questId}-${Date.now()}`;
      setCelebration({ id: celebrationId, questId, xp: quest.xp });
      if (celebrationTimerRef.current) {
        clearTimeout(celebrationTimerRef.current);
      }
      celebrationTimerRef.current = setTimeout(() => {
        setCelebration(null);
        celebrationTimerRef.current = null;
      }, 2300);

      const copy = streakTRef.current.quests?.[questId] || {};
      showToast(streakTRef.current.questDoneTitle, "cyan", {
        xp: quest.xp,
        subtitle: copy.title || "",
      });

      try {
        const result = await completeQuest(userId, questId);
        if (result?.user) {
          setUsers((prev) =>
            prev.map((u) => (u.id === result.user.id ? result.user : u))
          );
        }
        if (!result?.completed && !result?.alreadyDone) {
          throw new Error("QUEST_NOT_RECORDED");
        }
      } catch (err) {
        console.error("Quest complete error:", err);
        questGuardRef.current.delete(guardKey);
        // Roll back the optimistic state from the source of truth.
        try {
          const fresh = await getUserById(userId);
          if (fresh) {
            setUsers((prev) =>
              prev.map((u) => (u.id === fresh.id ? fresh : u))
            );
          }
        } catch {
          // ignore
        }
      } finally {
        pendingQuestsRef.current.delete(guardKey);
      }
    },
    [showToast]
  );

  const handleBuyFreeze = useCallback(async () => {
    const userId = currentUserIdRef.current;
    if (!userId) return { ok: false };
    const localUser = usersRef.current.find((u) => u.id === userId);
    const localXp = Math.max(0, Number(localUser?.xp) || 0);
    if (localXp < FREEZE_COST_XP) {
      showToast(
        streakTRef.current.freezeNotEnough.replace(
          "{amount}",
          String(FREEZE_COST_XP - localXp)
        ),
        "amber"
      );
      return { ok: false };
    }
    try {
      const result = await purchaseStreakFreeze(userId);
      if (result?.user) {
        setUsers((prev) =>
          prev.map((u) => (u.id === result.user.id ? result.user : u))
        );
      }
      showToast(streakTRef.current.freezePurchased, "cyan");
      return { ok: true };
    } catch (err) {
      console.error("Freeze purchase error:", err);
      try {
        const fresh = await getUserById(userId);
        if (fresh) {
          setUsers((prev) =>
            prev.map((u) => (u.id === fresh.id ? fresh : u))
          );
        }
      } catch {
        // ignore
      }
      showToast(
        err?.message === "INSUFFICIENT_XP"
          ? streakTRef.current.freezeNotEnough.replace(
              "{amount}",
              String(Math.max(0, FREEZE_COST_XP - localXp))
            )
          : streakTRef.current.freezeError,
        "amber"
      );
      return { ok: false };
    }
  }, [showToast]);

  // Quest 1: visiting the site and viewing a listing in the feed.
  useEffect(() => {
    if (loading || !currentUser?.id || activeTab !== "feed") return undefined;
    const timer = setTimeout(() => {
      completeDailyQuest("view_post");
    }, 1200);
    return () => clearTimeout(timer);
  }, [loading, currentUser?.id, activeTab, completeDailyQuest]);

  // Poll for incoming calls every 2.5 seconds (ringing calls addressed to me).
  useEffect(() => {
    if (!currentUser?.id) {
      setIncomingCall(null);
      seenIncomingRef.current.clear();
      return;
    }
    let active = true;

    const poll = async () => {
      try {
        const calls = await fetchCalls({
          userId: currentUser.id,
          status: "ringing",
        });
        if (!active) return;

        const fresh = calls.find(
          (call) =>
            call.callerId !== currentUser.id &&
            !seenIncomingRef.current.has(call.id) &&
            Date.now() - new Date(call.createdAt).getTime() < 120000
        );
        if (fresh) {
          seenIncomingRef.current.add(fresh.id);
          setIncomingCall(fresh);
          try {
            notifyUser({
              userId: currentUser.id,
              type: "call",
              actorId: fresh.callerId,
              actorName: fresh.callerName,
              subject: fresh.subject,
              tab: "feed",
              callId: fresh.id,
            });
          } catch {
            // notification is best-effort
          }
        }

        setIncomingCall((previous) => {
          if (!previous) return previous;
          const stillRinging = calls.some((call) => call.id === previous.id);
          return stillRinging ? previous : null;
        });
      } catch {
        // keep polling silently
      }
    };

    poll();
    const timer = setInterval(poll, 2500);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [currentUser?.id]);

  const requireAuth = useCallback(
    (callback) => {
      if (!currentUser) {
        showToast(t.toasts.authRequired, "amber");
        setAuthOpen(true);
        return;
      }
      callback();
    },
    [currentUser, showToast, t.toasts.authRequired]
  );

  const handleAuthSuccess = async (user, mode) => {
    try {
      setSessionUserId(user.id);
      const freshUsers = await listUsers();
      setUsers(freshUsers);
    } catch (err) {
      console.error("Refresh users after auth error:", err);
      setUsers((prev) => {
        const exists = prev.some((u) => u.id === user.id);
        return exists ? prev.map((u) => (u.id === user.id ? user : u)) : [...prev, user];
      });
    }
    setCurrentUserId(user.id);
    refreshNotifications(user.id);
    if (user.needsOnboarding) {
      setOnboardingUser(user);
    }
    showToast(
      mode === "register"
        ? t.toasts.registerSuccess
        : `${t.toasts.loginSuccess} ${user.firstName}!`
    );
  };

  const handleLogout = () => {
    setCurrentUserId(null);
    setOnboardingUser(null);
    setProfileOpen(false);
    setIncomingCall(null);
    setOutgoingCall(null);
    setPreCall({ open: false, target: null, mentor: null, student: null });
    clearSession();
    if (activeTab === "swaps") setActiveTab("feed");
    showToast(t.toasts.logoutSuccess, "cyan");
  };

  const handleNotificationOpen = async (notification) => {
    try {
      await markNotificationRead(notification.id);
    } catch (err) {
      console.error("Mark notification read error:", err);
    }
    refreshNotifications(currentUser?.id);
    if (["feed", "swaps", "leaderboard"].includes(notification.tab)) {
      setActiveTab(notification.tab);
    }
  };

  const handleMarkAllNotifications = async () => {
    if (!currentUser?.id) return;
    try {
      await markAllNotificationsRead(currentUser.id);
    } catch (err) {
      console.error("Mark all notifications read error:", err);
    }
    refreshNotifications(currentUser.id);
  };

  const handleClearNotifications = async () => {
    if (!currentUser?.id) return;
    try {
      await clearNotifications(currentUser.id);
    } catch (err) {
      console.error("Clear notifications error:", err);
    }
    refreshNotifications(currentUser.id);
  };

  const startMentorCall = (mentor) => {
    if (!currentUser) return;
    setPreCall({
      open: true,
      target: mentor,
      mentor,
      student: currentUser,
    });
  };

  const startSwapCall = (swap, otherUser) => {
    if (!currentUser || !otherUser) return;
    const isMentor = swap.mentorId === currentUser.id;
    setPreCall({
      open: true,
      target: otherUser,
      mentor: isMentor ? currentUser : otherUser,
      student: isMentor ? otherUser : currentUser,
    });
  };

  const handleAcceptIncoming = async (call) => {
    setIncomingCall(null);
    try {
      await updateCallRequest({ id: call.id, status: "accepted" });
      router.push(
        `/call/${encodeURIComponent(call.roomId)}?role=receiver&callId=${encodeURIComponent(
          call.id
        )}`
      );
    } catch {
      showToast(t.call.callError, "amber");
    }
  };

  const handleRejectIncoming = async (call) => {
    setIncomingCall(null);
    try {
      await updateCallRequest({ id: call.id, status: "rejected" });
    } catch {
      // ignore
    }
    showToast(t.call.rejected, "amber");
  };

  const handleOutgoingAccepted = useCallback(
    (call) => {
      setOutgoingCall(null);
      router.push(
        `/call/${encodeURIComponent(call.roomId)}?role=caller&callId=${encodeURIComponent(
          call.id
        )}`
      );
    },
    [router]
  );

  const handleOutgoingFailed = useCallback(
    (reason) => {
      setOutgoingCall(null);
      if (reason === "rejected") showToast(t.call.rejected, "amber");
      else if (reason === "timeout") showToast(t.call.cancelled, "amber");
    },
    [showToast, t.call.rejected, t.call.cancelled]
  );

  const pendingSwapsCount = useMemo(() => {
    if (!currentUser) return 0;
    return swaps.filter(
      (s) =>
        (s.mentorId === currentUser.id && s.status === "pending") ||
        ((s.requesterId === currentUser.id || s.mentorId === currentUser.id) &&
          s.status === "accepted")
    ).length;
  }, [swaps, currentUser]);

  // Smart Match computation
  const mentorsFeed = useMemo(() => {
    const others = users.filter((u) => u.id !== currentUser?.id);

    const enriched = others.map((u) => {
      const teachMatches = currentUser
        ? (u.teachSkills || []).filter((s) =>
            (currentUser.learnSkills || []).includes(s)
          )
        : [];
      const learnMatches = currentUser
        ? (u.learnSkills || []).filter((s) =>
            (currentUser.teachSkills || []).includes(s)
          )
        : [];
      const isSmartMatch = teachMatches.length > 0;
      const isMutualMatch = teachMatches.length > 0 && learnMatches.length > 0;

      return {
        ...u,
        teachMatches,
        learnMatches,
        isSmartMatch,
        isMutualMatch,
        matchScore:
          (isMutualMatch ? 1000 : 0) +
          teachMatches.length * 100 +
          (u.xp || 0) * 0.01,
      };
    });

    const filtered = enriched.filter((u) => {
      if (selectedSubject !== "ALL") {
        if (!(u.teachSkills || []).includes(selectedSubject)) return false;
      }
      if (selectedGrade !== "ALL") {
        if (u.grade !== selectedGrade) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const fullName = `${u.firstName} ${u.lastName}`.toLowerCase();
        const bio = (u.bio || "").toLowerCase();
        const skills = [...(u.teachSkills || []), ...(u.learnSkills || [])]
          .join(" ")
          .toLowerCase();
        if (!fullName.includes(q) && !bio.includes(q) && !skills.includes(q)) {
          return false;
        }
      }
      return true;
    });

    return filtered.sort((a, b) => b.matchScore - a.matchScore);
  }, [users, currentUser, selectedSubject, selectedGrade, searchQuery]);

  const handleOfferSaved = (updatedUser) => {
    setUsers((prev) =>
      prev.map((u) => (u.id === updatedUser.id ? updatedUser : u))
    );
    showToast(t.toasts.offerSaved);
  };

  // Profile edits come from ProfileModal (already persisted to localStorage).
  // Updating `users` here immediately refreshes the navbar avatar/name.
  const handleProfileUpdated = (updatedUser) => {
    setUsers((prev) =>
      prev.map((u) => (u.id === updatedUser.id ? updatedUser : u))
    );
    showToast(t.toasts.profileSaved);
  };

  const handleAccountDeleted = (deletedUserId) => {
    setUsers((prev) => prev.filter((u) => u.id !== deletedUserId));
    setSwaps((prev) =>
      prev.filter(
        (s) => s.studentId !== deletedUserId && s.mentorId !== deletedUserId
      )
    );
    setCurrentUserId(null);
    setOnboardingUser(null);
    setProfileOpen(false);
    setIncomingCall(null);
    setOutgoingCall(null);
    setPreCall({ open: false, target: null, mentor: null, student: null });
    if (activeTab === "swaps") setActiveTab("feed");
    showToast(t.toasts.accountDeleted, "cyan");
  };

  const handleSwapCreated = (newSwap) => {
    setSwaps((prev) => [newSwap, ...prev]);
    showToast(t.toasts.swapSent);
    setActiveTab("swaps");
    completeDailyQuest("ask_or_chat");
  };

  const handleSwapUpdated = (data) => {
    if (data.swap) {
      setSwaps((prev) =>
        prev.map((s) => (s.id === data.swap.id ? data.swap : s))
      );
      if (data.swap.status === "accepted") {
        showToast(t.toasts.swapAccepted, "cyan");
        completeDailyQuest("call_or_help");
      } else if (data.swap.status === "rejected") {
        showToast(t.toasts.swapRejected, "amber");
      } else if (data.swap.status === "completed") {
        showToast(t.toasts.swapCompleted);
        completeDailyQuest("call_or_help");
      }
    }
    if (data.mentor) {
      setUsers((prev) =>
        prev.map((u) => (u.id === data.mentor.id ? data.mentor : u))
      );
    }
  };

  const currentRank = currentUser ? getRankInfo(currentUser.xp, lang) : null;

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 transition-colors duration-300 dark:bg-[#09090b] dark:text-zinc-100">
      {/* Ambient Background Glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/4 h-96 w-96 rounded-full bg-emerald-500/10 blur-[120px]" />
        <div className="absolute top-1/3 right-1/4 h-96 w-96 rounded-full bg-cyan-500/10 blur-[130px]" />
      </div>

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/80 backdrop-blur-xl dark:border-white/10 dark:bg-[#09090b]/80">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-3 sm:gap-3 sm:px-6">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <span className="sr-only">EduSwap</span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-cyan-500 text-white shadow-lg shadow-emerald-500/25">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div className="hidden sm:block">
              <div className="flex items-center gap-2">
                <span className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                  Edu<span className="text-emerald-500">Swap</span>
                </span>
                {!currentUser && (
                  <span className="hidden rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 sm:inline-block dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-400">
                    {t.nav.guestBadge}
                  </span>
                )}
              </div>
              <p className="hidden text-[11px] text-slate-500 sm:block dark:text-zinc-400">
                {t.brandSubtitle}
              </p>
            </div>
          </div>

          {/* Center Tabs */}
          <nav className="order-3 flex w-full items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1 xl:order-2 xl:w-auto dark:border-white/10 dark:bg-zinc-900/70">
            <button
              onClick={() => setActiveTab("feed")}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition whitespace-nowrap xl:flex-initial ${
                activeTab === "feed"
                  ? "bg-white text-emerald-600 shadow-sm dark:bg-emerald-500/20 dark:text-emerald-300"
                  : "text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              {t.nav.feed}
            </button>
            <button
              onClick={() => setActiveTab("swaps")}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition whitespace-nowrap xl:flex-initial ${
                activeTab === "swaps"
                  ? "bg-white text-cyan-600 shadow-sm dark:bg-cyan-500/20 dark:text-cyan-300"
                  : "text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
              }`}
            >
              <CalendarCheck className="h-3.5 w-3.5" />
              {t.nav.swaps}
              {pendingSwapsCount > 0 && (
                <span className="ml-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-cyan-500 px-1 text-[10px] font-bold text-white">
                  {pendingSwapsCount}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab("leaderboard")}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition whitespace-nowrap xl:flex-initial ${
                activeTab === "leaderboard"
                  ? "bg-white text-amber-600 shadow-sm dark:bg-amber-500/20 dark:text-amber-300"
                  : "text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
              }`}
            >
              <Trophy className="h-3.5 w-3.5" />
              {t.nav.leaderboard}
            </button>
          </nav>

          {/* Right Controls: Admin, Lang, Theme, Auth/Profile */}
          <div className="order-2 flex items-center gap-2 xl:order-3">
            {currentUser?.role === "admin" && (
              <Link
                href="/admin"
                aria-label={t.nav.admin}
                title={t.nav.admin}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/30 bg-indigo-500/15 px-3 py-2 text-xs font-bold text-indigo-600 transition hover:bg-indigo-500/25 dark:text-indigo-300"
              >
                <Shield className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t.nav.admin}</span>
              </Link>
            )}

            {currentUser && (
              <StreakWidget
                user={currentUser}
                onOpen={() => setStreakOpen(true)}
                celebration={celebration}
                modalOpen={streakOpen}
              />
            )}

            {currentUser && (
              <NotificationsBell
                notifications={notifications}
                unread={unreadCount}
                onOpen={handleNotificationOpen}
                onMarkAll={handleMarkAllNotifications}
                onClear={handleClearNotifications}
              />
            )}

            {/* UZ | RU Switcher */}
            <button
              onClick={toggleLang}
              className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-700 transition hover:border-emerald-500/40 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-200"
              title="Tilni almashtirish / Сменить язык"
            >
              <span className={lang === "uz" ? "text-emerald-500" : "opacity-50"}>
                UZ
              </span>
              <span className="opacity-30">|</span>
              <span className={lang === "ru" ? "text-emerald-500" : "opacity-50"}>
                RU
              </span>
            </button>

            {/* Dark / Light Mode Toggle */}
            <button
              onClick={toggleTheme}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:border-emerald-500/40 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-200"
              aria-label="Toggle Theme"
            >
              {isDark ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-indigo-600" />
              )}
            </button>

            {currentUser ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setProfileOpen(true)}
                  title={t.profile.openTooltip}
                  aria-haspopup="dialog"
                  aria-label={t.profile.openTooltip}
                  className="group flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-left transition hover:border-emerald-500/40 hover:bg-slate-50 dark:border-white/10 dark:bg-zinc-900/80 dark:hover:bg-zinc-800/80"
                >
                  <UserAvatar
                    user={currentUser}
                    className="h-7 w-7 rounded-lg text-[11px] transition group-hover:scale-105"
                  />
                  <div className="hidden leading-tight sm:block">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      {currentUser.firstName}
                    </div>
                    <div className="flex items-center gap-1 text-[10px] font-semibold text-amber-600 dark:text-amber-300">
                      <Award className="h-3 w-3" />
                      {currentUser.xp} XP
                    </div>
                  </div>
                </button>
                <button
                  onClick={handleLogout}
                  title={t.nav.logout}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-rose-500/25 bg-rose-500/10 text-rose-600 transition hover:bg-rose-500/20 dark:text-rose-300"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => setAuthOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-emerald-500/20 transition hover:brightness-110"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>{t.nav.loginBtn}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* Hero / User Banner */}
        <section className="glass-card animate-fade-in mb-6 rounded-2xl p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div className="space-y-1.5">
              {currentUser ? (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl dark:text-white">
                      {t.hero.welcomePrefix} {currentUser.firstName}!
                    </h1>
                    {currentRank && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${currentRank.badgeClass}`}
                      >
                        <Award className="h-3.5 w-3.5" />
                        {currentRank.title}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-zinc-400">
                    <span>
                      {t.hero.learningFocus}{" "}
                      <strong className="text-cyan-600 dark:text-cyan-300">
                        {(currentUser.learnSkills || [])
                          .map((s) => translateSubject(s, lang))
                          .join(", ")}
                      </strong>
                    </span>
                    <span>
                      {t.hero.teachingFocus}{" "}
                      <strong className="text-emerald-600 dark:text-emerald-300">
                        {(currentUser.teachSkills || [])
                          .map((s) => translateSubject(s, lang))
                          .join(", ")}
                      </strong>
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl dark:text-white">
                    {t.hero.guestTitle}
                  </h1>
                  <p className="max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-zinc-400">
                    {t.hero.guestDesc}
                  </p>
                </>
              )}
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2.5">
              <button
                onClick={() => requireAuth(() => setOfferModalOpen(true))}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-emerald-500/20 transition hover:brightness-110"
              >
                <PlusCircle className="h-4 w-4" />
                {currentUser ? t.hero.editSkillsBtn : t.hero.addOfferBtn}
              </button>
            </div>
          </div>
        </section>

        {/* Main Grid */}
        {activeTab === "feed" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left / Main Feed */}
            <div className="space-y-5 lg:col-span-8 xl:col-span-9">
              {/* Search & Filters */}
              <div className="glass-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search className="absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t.feed.searchPlaceholder}
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-zinc-900/80 dark:text-white dark:placeholder-zinc-500"
                  />
                </div>
                <div className="flex gap-2">
                  <select
                    value={selectedSubject}
                    onChange={(e) => setSelectedSubject(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-zinc-900/80 dark:text-zinc-200"
                  >
                    <option value="ALL">{t.feed.allSubjects}</option>
                    {SUBJECTS.map((s) => (
                      <option key={s} value={s}>
                        {translateSubject(s, lang)}
                      </option>
                    ))}
                  </select>
                  <select
                    value={selectedGrade}
                    onChange={(e) => setSelectedGrade(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-zinc-900/80 dark:text-zinc-200"
                  >
                    <option value="ALL">{t.feed.allGrades}</option>
                    {GRADES.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Mentor Cards */}
              {loading ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {[1, 2, 3, 4].map((i) => (
                    <div
                      key={i}
                      className="glass-card h-56 animate-pulse rounded-2xl p-5"
                    />
                  ))}
                </div>
              ) : mentorsFeed.length === 0 ? (
                <div className="glass-card flex flex-col items-center justify-center rounded-2xl py-16 text-center">
                  <Users className="mb-3 h-10 w-10 text-slate-400 dark:text-zinc-600" />
                  <h3 className="text-base font-bold text-slate-800 dark:text-zinc-200">
                    {t.feed.emptyTitle}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-zinc-500">
                    {t.feed.emptyDesc}
                  </p>
                  <button
                    onClick={() => {
                      setSearchQuery("");
                      setSelectedSubject("ALL");
                      setSelectedGrade("ALL");
                    }}
                    className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-600 dark:text-emerald-300"
                  >
                    {t.feed.resetFilters}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {mentorsFeed.map((mentor) => {
                    const rank = getRankInfo(mentor.xp, lang);

                    return (
                      <article
                        key={mentor.id}
                        className={`glass-card glass-card-hover animate-fade-in relative flex flex-col justify-between rounded-2xl p-5 ${
                          mentor.isSmartMatch
                            ? "border-emerald-500/40 ring-1 ring-emerald-500/20"
                            : ""
                        }`}
                      >
                        <div>
                          {/* Smart Match Badge */}
                          {mentor.isSmartMatch && (
                            <div className="mb-3 flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-emerald-500/20 to-cyan-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-500/40 dark:text-emerald-300">
                                <Sparkles className="h-3 w-3" />
                                {t.feed.smartMatchBadge}
                              </span>
                              {mentor.isMutualMatch && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                                  {t.feed.mutualMatchBadge}
                                </span>
                              )}
                            </div>
                          )}

                          {/* Header */}
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <UserAvatar
                                user={mentor}
                                className="h-12 w-12 rounded-xl text-base shadow-md"
                              />
                              <div>
                                <h3 className="font-bold text-slate-900 dark:text-white">
                                  {mentor.firstName} {mentor.lastName}
                                </h3>
                                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400">
                                  <span>{mentor.grade}</span>
                                  <span>•</span>
                                  <span className="flex items-center gap-0.5 font-semibold text-amber-600 dark:text-amber-300">
                                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                                    {mentor.rating || 5.0}
                                  </span>
                                  <span>•</span>
                                  <span>
                                    {mentor.lessonsGiven || 0} {t.feed.lessonsCount}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <span
                              className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${rank.badgeClass}`}
                            >
                              {mentor.xp} XP
                            </span>
                          </div>

                          {/* Bio */}
                          <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
                            {mentor.bio}
                          </p>

                          {/* Skills */}
                          <div className="mt-4 space-y-2">
                            <div>
                              <div className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                                <Lightbulb className="h-3 w-3" />
                                {t.feed.teaches}:
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {(mentor.teachSkills || []).map((skill) => {
                                  const highlighted =
                                    mentor.teachMatches?.includes(skill);
                                  return (
                                    <span
                                      key={skill}
                                      className={`rounded-lg px-2 py-0.5 text-[11px] font-medium ${
                                        highlighted
                                          ? "bg-emerald-500/20 font-semibold text-emerald-700 ring-1 ring-emerald-500/40 dark:text-emerald-200"
                                          : "bg-slate-100 text-slate-700 dark:bg-zinc-800/80 dark:text-zinc-300"
                                      }`}
                                    >
                                      {translateSubject(skill, lang)}
                                    </span>
                                  );
                                })}
                              </div>
                            </div>

                            <div>
                              <div className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-cyan-600 dark:text-cyan-400">
                                <BookOpen className="h-3 w-3" />
                                {t.feed.wantsToLearn}:
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {(mentor.learnSkills || []).map((skill) => (
                                  <span
                                    key={skill}
                                    className="rounded-lg bg-cyan-500/10 px-2 py-0.5 text-[11px] font-medium text-cyan-700 dark:text-cyan-300"
                                  >
                                    {translateSubject(skill, lang)}
                                  </span>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* CTA Buttons */}
                        <div className="mt-4 flex flex-col gap-2 border-t border-slate-200/80 pt-3.5 dark:border-white/10 sm:flex-row">
                          <button
                            onClick={() =>
                              requireAuth(() => setRequestMentor(mentor))
                            }
                            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-500/15 transition hover:brightness-110"
                          >
                            <Send className="h-3.5 w-3.5" />
                            {t.feed.askHelpBtn}
                          </button>
                          <button
                            onClick={() => requireAuth(() => startMentorCall(mentor))}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-2.5 text-xs font-bold text-cyan-700 transition hover:bg-cyan-500/20 dark:text-cyan-300"
                          >
                            <Video className="h-3.5 w-3.5" />
                            {t.call.videoCallBtn}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right Sidebar Stats */}
            <aside className="lg:col-span-4 xl:col-span-3">
              <div className="sticky top-24">
                <StatsPanel users={users} swaps={swaps} />
              </div>
            </aside>
          </div>
        )}

        {activeTab === "swaps" && (
          <MySwapsView
            swaps={swaps}
            users={users}
            currentUser={currentUser}
            onStatusChange={handleSwapUpdated}
            onOpenChat={(swap, otherUser) =>
              requireAuth(() =>
                setChatState({ open: true, swap, otherUser })
              )
            }
            onOpenComplete={(swap, mentor) =>
              requireAuth(() =>
                setCompleteState({ open: true, swap, mentor })
              )
            }
            onStartCall={(swap, otherUser) =>
              requireAuth(() => startSwapCall(swap, otherUser))
            }
            onRequireAuth={() => setAuthOpen(true)}
          />
        )}

        {activeTab === "leaderboard" && (
          <LeaderboardView users={users} currentUser={currentUser} />
        )}
      </main>

      {/* Modals */}
      <AuthModal
        isOpen={authOpen}
        onClose={() => setAuthOpen(false)}
        onAuthSuccess={handleAuthSuccess}
      />

      <GoogleOnboardingModal
        isOpen={Boolean(onboardingUser)}
        user={onboardingUser}
        onComplete={(updatedUser) => {
          setUsers((prev) =>
            prev.map((u) => (u.id === updatedUser.id ? updatedUser : u))
          );
          setOnboardingUser(null);
          showToast(t.toasts.offerSaved);
        }}
      />

      <ProfileModal
        isOpen={profileOpen}
        onClose={() => setProfileOpen(false)}
        user={currentUser}
        onUpdated={handleProfileUpdated}
        onDeleted={handleAccountDeleted}
      />

      <CreateOfferModal
        isOpen={offerModalOpen}
        onClose={() => setOfferModalOpen(false)}
        currentUser={currentUser}
        onSaved={handleOfferSaved}
      />

      <SwapRequestModal
        isOpen={Boolean(requestMentor)}
        onClose={() => setRequestMentor(null)}
        mentor={requestMentor}
        currentUser={currentUser}
        onSuccess={handleSwapCreated}
      />

      <CompleteSwapModal
        isOpen={completeState.open}
        onClose={() =>
          setCompleteState({ open: false, swap: null, mentor: null })
        }
        swap={completeState.swap}
        mentor={completeState.mentor}
        onCompleted={handleSwapUpdated}
      />

      <MiniChatModal
        isOpen={chatState.open}
        onClose={() =>
          setChatState({ open: false, swap: null, otherUser: null })
        }
        swap={chatState.swap}
        currentUser={currentUser}
        otherUser={chatState.otherUser}
        onMessageSent={() => completeDailyQuest("ask_or_chat")}
      />

      <DailyQuestsModal
        isOpen={streakOpen}
        onClose={() => setStreakOpen(false)}
        user={currentUser}
        celebration={celebration}
        onBuyFreeze={handleBuyFreeze}
      />

      <PreCallModal
        isOpen={preCall.open}
        onClose={() =>
          setPreCall({ open: false, target: null, mentor: null, student: null })
        }
        targetUser={preCall.target}
        currentUser={currentUser}
        mentorUser={preCall.mentor}
        studentUser={preCall.student}
        onCallCreated={(call) => setOutgoingCall(call)}
      />

      {incomingCall && (
        <IncomingCallModal
          call={incomingCall}
          onAccept={handleAcceptIncoming}
          onReject={handleRejectIncoming}
        />
      )}

      {outgoingCall && (
        <OutgoingCallModal
          call={outgoingCall}
          onAccepted={handleOutgoingAccepted}
          onFailed={handleOutgoingFailed}
          onCancel={() => setOutgoingCall(null)}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className={`animate-modal-in fixed right-5 bottom-5 z-[60] flex max-w-[calc(100vw-2.5rem)] items-center gap-3 overflow-hidden rounded-2xl border bg-white/95 px-4 py-3 text-sm font-semibold text-slate-900 shadow-2xl backdrop-blur-md dark:bg-zinc-900/95 dark:text-white ${
            toast.xp
              ? "border-cyan-400/50 shadow-cyan-500/15 dark:border-cyan-400/35"
              : "border-emerald-500/30"
          }`}
        >
          {toast.xp ? (
            <>
              <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 via-emerald-500 to-cyan-500 text-white shadow-lg shadow-emerald-500/30">
                <span className="absolute inset-0 rounded-xl bg-emerald-400/60 blur-md" />
                <CheckCircle2 className="relative h-5 w-5" />
              </span>
              <span className="flex min-w-0 flex-col leading-tight">
                <span className="flex items-center gap-1.5 text-[13px] font-extrabold text-slate-900 dark:text-white">
                  {toast.message}
                </span>
                {toast.subtitle && (
                  <span className="mt-0.5 max-w-[220px] truncate text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                    {toast.subtitle}
                  </span>
                )}
              </span>
              <span className="ml-1 inline-flex shrink-0 items-center gap-1 rounded-full border border-cyan-300/60 bg-gradient-to-r from-cyan-500 to-sky-500 px-2.5 py-1 text-[11px] font-black text-white shadow-md shadow-cyan-500/30">
                <Zap className="h-3 w-3" fill="currentColor" />+{toast.xp} XP
              </span>
            </>
          ) : (
            <>
              <CheckCircle2
                className={`h-4 w-4 shrink-0 ${
                  toast.type === "amber"
                    ? "text-amber-500"
                    : toast.type === "cyan"
                    ? "text-cyan-500"
                    : "text-emerald-500"
                }`}
              />
              <span>{toast.message}</span>
            </>
          )}
          <button
            onClick={() => setToast(null)}
            aria-label={t.common.close}
            className="ml-1 shrink-0 text-slate-400 hover:text-slate-600 dark:text-zinc-500 dark:hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
