"use client";

import { useEffect, useState } from "react";
import {
  Sparkles,
  UserPlus,
  LogIn,
  Check,
  X,
  GraduationCap,
  BookOpen,
  Lightbulb,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Shield,
  UserCheck,
  FlaskConical,
} from "lucide-react";
import { SUBJECTS, GRADES, translateSubject } from "@/lib/constants";
import { useLanguage } from "@/context/LanguageContext";
import { login, register, testLogin, googleLogin } from "@/lib/clientDb";

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

// Loads Google Identity Services once and reuses the same promise.
let googleScriptPromise = null;
function loadGoogleIdentityScript() {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Google OAuth faqat brauzerda ishlaydi"));
  }
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (!googleScriptPromise) {
    googleScriptPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector('script[data-eduswap-google="1"]');
      const script = existing || document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.dataset.eduswapGoogle = "1";
      script.onload = () => resolve();
      script.onerror = () => {
        googleScriptPromise = null;
        reject(new Error("Google skriptini yuklab bo'lmadi"));
      };
      if (!existing) document.head.appendChild(script);
    });
  }
  return googleScriptPromise;
}

function fetchGoogleProfile(accessToken) {
  return fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
  }).then((res) => {
    if (!res.ok) throw new Error("Google profilini olib bo'lmadi");
    return res.json();
  });
}

function GoogleLogo() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.24 0-5.99-2.19-6.97-5.13H1.03v3.14C3.04 21.14 7.2 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.03 14.02A7.18 7.18 0 0 1 4.65 12c0-.7.13-1.38.38-2.02V6.84H1.03A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.03 5.16l4-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.2 0 3.04 2.86 1.03 6.84l4 3.14c.98-2.94 3.73-5.23 6.97-5.23Z"
      />
    </svg>
  );
}

export default function AuthModal({ isOpen, onClose, onAuthSuccess }) {
  const { lang, t } = useLanguage();
  const [tab, setTab] = useState("login"); // 'login' | 'register'
  const [testModalOpen, setTestModalOpen] = useState(false);

  // Login fields (supports email or Login e.g. KBexruz)
  const [identifier, setIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Register fields
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [grade, setGrade] = useState(GRADES[2]);
  const [bio, setBio] = useState("");
  const [teachSkills, setTeachSkills] = useState([]);
  const [learnSkills, setLearnSkills] = useState([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Preload Google Identity Services so the popup opens inside the click's
  // user gesture (a network await first can get the popup blocked).
  useEffect(() => {
    if (isOpen && GOOGLE_CLIENT_ID) {
      loadGoogleIdentityScript().catch(() => {});
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const toggleSkill = (skill, list, setList) => {
    if (list.includes(skill)) {
      setList(list.filter((s) => s !== skill));
    } else {
      setList([...list, skill]);
    }
  };

  // Real Google OAuth 2.0 sign-in via Google Identity Services.
  // Falls back to the local demo Google account when no OAuth Client ID is
  // configured, so the demo keeps working without Google Cloud credentials.
  const handleGoogleSignIn = async () => {
    setError("");

    if (!GOOGLE_CLIENT_ID) {
      try {
        const user = googleLogin({
          email: "google.demo@eduswap.uz",
          firstName: "Google",
          lastName: "Demo",
          name: "Google Demo",
        });
        onAuthSuccess(user, "login");
        onClose();
      } catch (err) {
        setError(err?.message || t.auth.googleError);
      }
      return;
    }

    setLoading(true);
    try {
      await loadGoogleIdentityScript();

      const profile = await new Promise((resolve, reject) => {
        let settled = false;
        const finish = (fn, value) => {
          if (settled) return;
          settled = true;
          fn(value);
        };

        const client = window.google.accounts.oauth2.initTokenClient({
          client_id: GOOGLE_CLIENT_ID,
          scope: "openid email profile",
          callback: async (tokenResponse) => {
            if (tokenResponse?.error) {
              finish(reject, new Error(tokenResponse.error));
              return;
            }
            try {
              const info = await fetchGoogleProfile(tokenResponse.access_token);
              finish(resolve, info);
            } catch (err) {
              finish(reject, err);
            }
          },
          error_callback: (err) => {
            finish(reject, new Error(err?.type || "google_error"));
          },
        });

        try {
          client.requestAccessToken({ prompt: "" });
        } catch (err) {
          finish(reject, err);
        }
      });

      if (!profile?.email) {
        throw new Error("Google akkaunt emaili topilmadi");
      }

      const fullName = (profile.name || "").trim();
      const nameParts = fullName.split(/\s+/).filter(Boolean);
      const user = googleLogin({
        email: profile.email,
        firstName: profile.given_name || nameParts[0] || "Google",
        lastName:
          profile.family_name ||
          (nameParts.length > 1 ? nameParts[nameParts.length - 1] : "User"),
        name: fullName || profile.email,
        image: profile.picture || null,
      });

      onAuthSuccess(user, "login");
      onClose();
    } catch (err) {
      const code = String(err?.message || "");
      // Closing the Google popup or cancelling consent is not an error.
      if (!/popup_closed|access_denied|user_cancel/i.test(code)) {
        setError(code || t.auth.googleError);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const user = login(identifier, loginPassword);
      onAuthSuccess(user, "login");
      onClose();
    } catch (err) {
      setError(err?.message || "Kirishda xatolik yuz berdi");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const user = register({
        email: regEmail,
        password: regPassword,
        firstName,
        lastName,
        grade,
        bio,
        teachSkills,
        learnSkills,
      });
      onAuthSuccess(user, "register");
      onClose();
    } catch (err) {
      setError(err?.message || "Ro'yxatdan o'tishda xatolik yuz berdi");
    } finally {
      setLoading(false);
    }
  };

  const handleTestLogin = async (testType) => {
    setError("");
    setLoading(true);
    try {
      const user = testLogin(testType);
      setTestModalOpen(false);
      onAuthSuccess(user, "login");
      onClose();
    } catch (err) {
      setError(err?.message || "Sinov rejimida xatolik");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-md">
        <div className="glass-card animate-modal-in relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-white/10">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-cyan-500 text-white shadow-lg shadow-emerald-500/25">
                <GraduationCap className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {t.auth.welcomeTitle}
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  {t.auth.welcomeSub}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              aria-label={t.common.close}
              title={t.common.close}
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-6">
            {error && (
              <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-600 dark:text-rose-300">
                {error}
              </div>
            )}

            <div className="space-y-5">
              {/* Real Google OAuth 2.0 Button */}
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/15 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
              >
                <GoogleLogo />
                <span>{t.auth.googleBtn}</span>
              </button>

              <div className="relative flex items-center py-0.5">
                <div className="flex-grow border-t border-slate-200 dark:border-white/10" />
                <span className="mx-3 shrink text-[11px] font-medium text-slate-400 dark:text-zinc-500">
                  {t.auth.orDivider}
                </span>
                <div className="flex-grow border-t border-slate-200 dark:border-white/10" />
              </div>

              {/* Login / Register Tabs */}
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-zinc-900">
                <button
                  type="button"
                  onClick={() => {
                    setTab("login");
                    setError("");
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
                    tab === "login"
                      ? "bg-white text-emerald-600 shadow-sm dark:bg-emerald-500/20 dark:text-emerald-300"
                      : "text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-white"
                  }`}
                >
                  <LogIn className="h-3.5 w-3.5" />
                  {t.auth.tabLogin}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab("register");
                    setError("");
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
                    tab === "register"
                      ? "bg-white text-emerald-600 shadow-sm dark:bg-emerald-500/20 dark:text-emerald-300"
                      : "text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-white"
                  }`}
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  {t.auth.tabRegister}
                </button>
              </div>

              {tab === "login" ? (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-zinc-300">
                      <Mail className="h-3.5 w-3.5 text-emerald-500" />
                      {t.auth.identifierLabel}
                    </label>
                    <input
                      type="text"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder={t.auth.identifierPlaceholder}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-zinc-900/80 dark:text-white dark:placeholder-zinc-500"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-zinc-300">
                      <Lock className="h-3.5 w-3.5 text-cyan-500" />
                      {t.auth.passwordLabel}
                    </label>
                    <div className="relative">
                      <input
                        type={showLoginPassword ? "text" : "password"}
                        required
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 pr-11 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-zinc-900/80 dark:text-white dark:placeholder-zinc-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword((v) => !v)}
                        aria-label={
                          showLoginPassword ? t.auth.hidePassword : t.auth.showPassword
                        }
                        title={
                          showLoginPassword ? t.auth.hidePassword : t.auth.showPassword
                        }
                        aria-pressed={showLoginPassword}
                        className="absolute inset-y-0 right-0 flex items-center rounded-r-xl px-3 text-slate-400 transition hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 dark:text-zinc-500 dark:hover:text-white"
                      >
                        {showLoginPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-500/20 transition hover:brightness-110 disabled:opacity-50"
                  >
                    <LogIn className="h-4 w-4" />
                    {t.auth.loginSubmit}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleRegister} className="space-y-3.5">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-zinc-300">
                        {t.auth.firstNameLabel} *
                      </label>
                      <input
                        type="text"
                        required
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-zinc-900/80 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-zinc-300">
                        {t.auth.lastNameLabel} *
                      </label>
                      <input
                        type="text"
                        required
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-zinc-900/80 dark:text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-zinc-300">
                        {t.auth.emailLabel} *
                      </label>
                      <input
                        type="email"
                        required
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="ism@gmail.com"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-zinc-900/80 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-zinc-300">
                        {t.auth.passwordLabel} *
                      </label>
                      <div className="relative">
                        <input
                          type={showRegPassword ? "text" : "password"}
                          required
                          minLength={4}
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          placeholder="••••••"
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 pr-10 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-zinc-900/80 dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() => setShowRegPassword((v) => !v)}
                          aria-label={
                            showRegPassword ? t.auth.hidePassword : t.auth.showPassword
                          }
                          title={
                            showRegPassword ? t.auth.hidePassword : t.auth.showPassword
                          }
                          aria-pressed={showRegPassword}
                          className="absolute inset-y-0 right-0 flex items-center rounded-r-xl px-2.5 text-slate-400 transition hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 dark:text-zinc-500 dark:hover:text-white"
                        >
                          {showRegPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-zinc-300">
                        {t.auth.gradeLabel} *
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
                      <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-zinc-300">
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
                      {t.auth.teachLabel} *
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
                                : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 dark:border-white/10 dark:bg-zinc-900/60 dark:text-zinc-400"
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
                      {t.auth.learnLabel} *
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
                                : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 dark:border-white/10 dark:bg-zinc-900/60 dark:text-zinc-400"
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
                    {t.auth.registerSubmit}
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* Footer with Guest Continue + Compact "Test" Button */}
          <div className="flex items-center justify-between border-t border-slate-200 px-6 py-3 dark:border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="text-xs font-medium text-slate-500 underline-offset-2 hover:text-slate-800 hover:underline dark:text-zinc-400 dark:hover:text-white"
            >
              {t.auth.guestContinue}
            </button>

            <button
              type="button"
              onClick={() => setTestModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-700 transition hover:bg-amber-500/20 dark:text-amber-300"
            >
              <FlaskConical className="h-3.5 w-3.5" />
              {t.auth.testBtn}
            </button>
          </div>
        </div>
      </div>

      {/* Dedicated Test Mode Modal */}
      {testModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="glass-card animate-modal-in w-full max-w-sm overflow-hidden rounded-2xl border border-amber-500/30 p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500">
                  <FlaskConical className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {t.testModal.title}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                    {t.testModal.subtitle}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setTestModalOpen(false)}
                aria-label={t.common.close}
                title={t.common.close}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-3">
              <button
                type="button"
                disabled={loading}
                onClick={() => handleTestLogin("user")}
                className="flex w-full items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-left transition hover:bg-emerald-500/20 disabled:opacity-50"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-white">
                  <UserCheck className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    {t.testModal.demoUserTitle}
                  </div>
                  <div className="mt-0.5 text-[11px] text-emerald-700 dark:text-emerald-300">
                    {t.testModal.demoUserDesc}
                  </div>
                </div>
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => handleTestLogin("admin")}
                className="flex w-full items-center gap-3 rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3.5 text-left transition hover:bg-indigo-500/20 disabled:opacity-50"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-500 text-white">
                  <Shield className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    {t.testModal.demoAdminTitle}
                  </div>
                  <div className="mt-0.5 text-[11px] text-indigo-700 dark:text-indigo-300">
                    {t.testModal.demoAdminDesc}
                  </div>
                </div>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setTestModalOpen(false)}
              className="mt-4 w-full rounded-xl border border-slate-200 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-zinc-400 dark:hover:bg-white/5"
            >
              {t.testModal.closeBtn}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
