"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Shield,
  ArrowLeft,
  Users,
  Ban,
  CheckCircle2,
  Award,
  Trash2,
  Search,
  Sun,
  Moon,
  Sparkles,
  UserCog,
  Calendar,
  X,
  MinusCircle,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { AVATAR_COLORS, getInitials, translateSubject } from "@/lib/constants";
import {
  getSessionUser,
  getAdminData,
  adminUserAction,
  adminDeleteUser,
  adminDeleteSwap,
} from "@/lib/clientDb";

export default function AdminPage() {
  const router = useRouter();
  const { lang, toggleLang, t } = useLanguage();
  const { isDark, toggleTheme } = useTheme();

  const [currentUser, setCurrentUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [swaps, setSwaps] = useState([]);
  const [tab, setTab] = useState("users"); // 'users' | 'swaps'
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message) => {
    const id = Date.now();
    setToast({ message, id });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3000);
  }, []);

  const fetchAdminData = useCallback(async (adminId) => {
    try {
      const data = await getAdminData(adminId);
      setStats(data.stats);
      setUsers(data.users || []);
      setSwaps(data.swaps || []);
    } catch (err) {
      console.error("Admin data load error:", err);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const sessionUser = await getSessionUser();
        if (cancelled) return;
        if (!sessionUser || sessionUser.role !== "admin") {
          router.replace("/");
          return;
        }
        setCurrentUser(sessionUser);
        await fetchAdminData(sessionUser.id);
      } catch (err) {
        console.error("Admin session error:", err);
        router.replace("/");
      } finally {
        if (!cancelled) setCheckingAuth(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchAdminData, router]);

  const handleUserAction = async (targetUserId, action, extra = {}) => {
    if (!currentUser) return;
    setBusyId(targetUserId);
    try {
      await adminUserAction({
        adminId: currentUser.id,
        targetUserId,
        action,
        ...extra,
      });
      await fetchAdminData(currentUser.id);
      showToast(t.toasts.adminUpdated);
    } catch (err) {
      console.error("Admin user action error:", err);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteUser = async (userId) => {
    if (!currentUser) return;
    setBusyId(userId);
    try {
      await adminDeleteUser(currentUser.id, userId);
      await fetchAdminData(currentUser.id);
      showToast(t.toasts.adminDeleted);
    } catch (err) {
      console.error("Admin delete user error:", err);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteSwap = async (swapId) => {
    if (!currentUser) return;
    setBusyId(swapId);
    try {
      await adminDeleteSwap(currentUser.id, swapId);
      await fetchAdminData(currentUser.id);
      showToast(t.toasts.adminDeleted);
    } catch (err) {
      console.error("Admin delete swap error:", err);
    } finally {
      setBusyId(null);
    }
  };

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f8fafc] dark:bg-[#09090b]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent" />
      </div>
    );
  }

  if (!currentUser || currentUser.role !== "admin") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f8fafc] p-4 dark:bg-[#09090b]">
        <div className="glass-card animate-modal-in max-w-md rounded-2xl p-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-500">
            <Shield className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            {t.admin.accessDeniedTitle}
          </h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-zinc-400">
            {t.admin.accessDeniedDesc}
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-5 py-2.5 text-sm font-bold text-white shadow-lg"
          >
            <ArrowLeft className="h-4 w-4" />
            {t.admin.backToApp}
          </Link>
        </div>
      </div>
    );
  }

  const filteredUsers = users.filter((u) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      `${u.firstName} ${u.lastName}`.toLowerCase().includes(q) ||
      (u.email || "").toLowerCase().includes(q) ||
      (u.grade || "").toLowerCase().includes(q)
    );
  });

  const getUserName = (id) => {
    const u = users.find((x) => x.id === id);
    return u ? `${u.firstName} ${u.lastName}` : id;
  };

  const getStatusLabel = (status) => {
    switch (status) {
      case "pending":
        return t.swaps.statusPending;
      case "accepted":
        return t.swaps.statusAccepted;
      case "completed":
        return t.swaps.statusCompleted;
      case "rejected":
        return t.swaps.statusRejected;
      default:
        return status;
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 transition-colors duration-300 dark:bg-[#09090b] dark:text-zinc-100">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl dark:border-white/10 dark:bg-[#09090b]/85">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-emerald-500/40 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-200"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {t.admin.backToApp}
            </Link>
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
                <Shield className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-sm font-extrabold text-slate-900 sm:text-base dark:text-white">
                  {t.admin.title}
                </h1>
                <p className="hidden text-[11px] text-slate-500 sm:block dark:text-zinc-400">
                  {t.admin.subtitle}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={toggleLang}
              className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-700 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-200"
            >
              <span className={lang === "uz" ? "text-emerald-500" : "opacity-50"}>
                UZ
              </span>
              <span className="opacity-30">|</span>
              <span className={lang === "ru" ? "text-emerald-500" : "opacity-50"}>
                RU
              </span>
            </button>
            <button
              onClick={toggleTheme}
              aria-label="Toggle Theme"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white dark:border-white/10 dark:bg-zinc-900"
            >
              {isDark ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-indigo-600" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {/* KPI Cards */}
        {stats && (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="glass-card rounded-2xl p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
                <span>{t.admin.totalUsers}</span>
                <Users className="h-4 w-4 text-emerald-500" />
              </div>
              <div className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
                {stats.totalUsers}
              </div>
            </div>
            <div className="glass-card rounded-2xl p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
                <span>{t.admin.bannedUsers}</span>
                <Ban className="h-4 w-4 text-rose-500" />
              </div>
              <div className="mt-2 text-2xl font-extrabold text-rose-600 dark:text-rose-400">
                {stats.bannedUsers}
              </div>
            </div>
            <div className="glass-card rounded-2xl p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
                <span>{t.admin.completedSwaps}</span>
                <Calendar className="h-4 w-4 text-cyan-500" />
              </div>
              <div className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
                {stats.completedSwaps} / {stats.totalSwaps}
              </div>
            </div>
            <div className="glass-card rounded-2xl p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
                <span>{t.admin.totalXp}</span>
                <Award className="h-4 w-4 text-amber-500" />
              </div>
              <div className="mt-2 text-2xl font-extrabold text-amber-600 dark:text-amber-300">
                {stats.totalXp} XP
              </div>
            </div>
          </div>
        )}

        {/* Tabs & Search */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-white/10 dark:bg-zinc-900">
            <button
              onClick={() => setTab("users")}
              className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
                tab === "users"
                  ? "bg-white text-emerald-600 shadow-sm dark:bg-emerald-500/20 dark:text-emerald-300"
                  : "text-slate-600 dark:text-zinc-400"
              }`}
            >
              {t.admin.usersTab} ({users.length})
            </button>
            <button
              onClick={() => setTab("swaps")}
              className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
                tab === "swaps"
                  ? "bg-white text-cyan-600 shadow-sm dark:bg-cyan-500/20 dark:text-cyan-300"
                  : "text-slate-600 dark:text-zinc-400"
              }`}
            >
              {t.admin.swapsTab} ({swaps.length})
            </button>
          </div>

          {tab === "users" && (
            <div className="relative w-full sm:w-72">
              <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.admin.searchUsers}
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-9 text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-zinc-900 dark:text-white"
              />
            </div>
          )}
        </div>

        {/* Users Table */}
        {tab === "users" && (
          <div className="glass-card overflow-hidden rounded-2xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-white/10 dark:text-zinc-400">
                    <th className="px-4 py-3.5">{t.leaderboard.studentHeader}</th>
                    <th className="px-4 py-3.5">{t.admin.role}</th>
                    <th className="px-4 py-3.5">{t.admin.status}</th>
                    <th className="px-4 py-3.5">{t.leaderboard.xpHeader}</th>
                    <th className="px-4 py-3.5 text-right">{t.admin.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-white/5">
                  {filteredUsers.map((u) => {
                    const grad =
                      AVATAR_COLORS[u.avatarColor] || AVATAR_COLORS.emerald;
                    const isSelf = u.id === currentUser.id;
                    return (
                      <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.02]">
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3">
                            <div
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${grad} font-bold text-white`}
                            >
                              {getInitials(u.firstName, u.lastName)}
                            </div>
                            <div>
                              <div className="font-bold text-slate-900 dark:text-white">
                                {u.firstName} {u.lastName}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                                {u.email} • {u.grade}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              u.role === "admin"
                                ? "bg-indigo-500/15 text-indigo-600 dark:text-indigo-300"
                                : "bg-slate-200 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300"
                            }`}
                          >
                            {u.role === "admin"
                              ? t.admin.roleAdmin
                              : t.admin.roleStudent}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              u.banned
                                ? "bg-rose-500/15 text-rose-600 dark:text-rose-300"
                                : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                            }`}
                          >
                            {u.banned ? t.admin.banned : t.admin.active}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 font-extrabold whitespace-nowrap text-amber-600 dark:text-amber-300">
                          {u.xp} XP
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            <button
                              disabled={busyId === u.id || (u.xp || 0) <= 0}
                              onClick={() =>
                                handleUserAction(u.id, "bonusXp", {
                                  xpAmount: -50,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 font-semibold text-rose-600 hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-40 dark:text-rose-300"
                            >
                              <MinusCircle className="h-3 w-3" />
                              {t.admin.minusXpBtn}
                            </button>

                            <button
                              disabled={busyId === u.id}
                              onClick={() =>
                                handleUserAction(u.id, "bonusXp", {
                                  xpAmount: 50,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 font-semibold text-amber-700 hover:bg-amber-500/20 dark:text-amber-300"
                            >
                              <Sparkles className="h-3 w-3" />
                              {t.admin.bonusXpBtn}
                            </button>

                            {!isSelf && (
                              <>
                                <button
                                  disabled={busyId === u.id}
                                  onClick={() =>
                                    handleUserAction(
                                      u.id,
                                      u.banned ? "unban" : "ban"
                                    )
                                  }
                                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-semibold ${
                                    u.banned
                                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                                      : "border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300"
                                  }`}
                                >
                                  <Ban className="h-3 w-3" />
                                  {u.banned ? t.admin.unbanBtn : t.admin.banBtn}
                                </button>

                                <button
                                  disabled={busyId === u.id}
                                  onClick={() =>
                                    handleUserAction(u.id, "setRole", {
                                      role:
                                        u.role === "admin" ? "user" : "admin",
                                    })
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1.5 font-semibold text-indigo-600 dark:text-indigo-300"
                                >
                                  <UserCog className="h-3 w-3" />
                                  {u.role === "admin"
                                    ? t.admin.makeStudentBtn
                                    : t.admin.makeAdminBtn}
                                </button>

                                <button
                                  disabled={busyId === u.id}
                                  onClick={() => handleDeleteUser(u.id)}
                                  aria-label={t.admin.deleteBtn}
                                  title={t.admin.deleteBtn}
                                  className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 font-semibold text-rose-600 hover:bg-rose-500/20 dark:text-rose-300"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Swaps Moderation Table */}
        {tab === "swaps" && (
          <div className="glass-card overflow-hidden rounded-2xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-white/10 dark:text-zinc-400">
                    <th className="px-4 py-3.5">{t.admin.subjectTopic}</th>
                    <th className="px-4 py-3.5">{t.admin.requesterMentor}</th>
                    <th className="px-4 py-3.5">{t.admin.status}</th>
                    <th className="px-4 py-3.5 text-right">{t.admin.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-white/5">
                  {swaps.map((sw) => (
                    <tr key={sw.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.02]">
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {translateSubject(sw.subject, lang)}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                          {sw.topic} • {sw.proposedTime}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-slate-700 dark:text-zinc-300">
                        {getUserName(sw.requesterId)} →{" "}
                        {getUserName(sw.mentorId)}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="rounded-full bg-slate-200 px-2.5 py-0.5 font-semibold whitespace-nowrap text-slate-700 dark:bg-zinc-800 dark:text-zinc-300">
                          {getStatusLabel(sw.status)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          disabled={busyId === sw.id}
                          onClick={() => handleDeleteSwap(sw.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 font-semibold text-rose-600 hover:bg-rose-500/20 dark:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          {t.admin.deleteBtn}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {toast && (
        <div className="animate-modal-in fixed right-5 bottom-5 z-50 flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-white/95 px-4 py-3 text-sm font-semibold text-slate-900 shadow-2xl dark:bg-zinc-900/95 dark:text-white">
          <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          <span>{toast.message}</span>
          <button
            onClick={() => setToast(null)}
            aria-label={t.common.close}
            title={t.common.close}
          >
            <X className="h-3.5 w-3.5 text-slate-400" />
          </button>
        </div>
      )}
    </div>
  );
}
