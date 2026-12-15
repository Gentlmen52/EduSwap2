"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Mic,
  MicOff,
  Video,
  VideoOff,
  ScreenShare,
  ScreenShareOff,
  MessageCircle,
  PhoneOff,
  Clock,
  Send,
  Loader2,
  Award,
  AlertTriangle,
  Wifi,
  WifiOff,
  Sun,
  Moon,
  CheckCircle2,
  Users,
  X,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import {
  AVATAR_COLORS,
  getInitials,
  translateSubject,
} from "@/lib/constants";
import { adjustUserXp, getSessionUser } from "@/lib/clientDb";
import {
  fetchCalls,
  fetchCallSignals,
  sendCallSignal,
  updateCallRequest,
} from "@/lib/callClient";

const ICE_SERVERS = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
  { urls: "stun:stun2.l.google.com:19302" },
];

function formatClock(totalSeconds) {
  const safe = Math.max(0, Number(totalSeconds) || 0);
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export default function CallRoomPage() {
  const params = useParams();
  const router = useRouter();
  const { lang, toggleLang, t } = useLanguage();
  const { isDark, toggleTheme } = useTheme();

  const roomId = useMemo(() => {
    const value = params?.roomId;
    return Array.isArray(value) ? value[0] : value || "";
  }, [params]);

  const [sessionUser, setSessionUser] = useState(null);
  const [role, setRole] = useState("caller");
  const [callId, setCallId] = useState(null);
  const [call, setCall] = useState(null);
  const [phase, setPhase] = useState("loading");
  const [error, setError] = useState("");
  const [permissionError, setPermissionError] = useState("");
  const [mediaReady, setMediaReady] = useState(false);
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [screenSharing, setScreenSharing] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [chatText, setChatText] = useState("");
  const [remaining, setRemaining] = useState(null);
  const [timeUp, setTimeUp] = useState(false);
  const [ended, setEnded] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [connectionState, setConnectionState] = useState("new");

  const remoteVideoRef = useRef(null);
  const localVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const cameraTrackRef = useRef(null);
  const pcRef = useRef(null);
  const pendingIceRef = useRef([]);
  const xpAwardedRef = useRef(false);
  const endedRef = useRef(false);
  const callRef = useRef(null);
  const roleRef = useRef("caller");
  const sessionRef = useRef(null);
  const pollActiveRef = useRef(false);

  useEffect(() => {
    callRef.current = call;
  }, [call]);
  useEffect(() => {
    roleRef.current = role;
  }, [role]);
  useEffect(() => {
    sessionRef.current = sessionUser;
  }, [sessionUser]);

  // Session + query parameters (role, callId).
  useEffect(() => {
    const user = getSessionUser();
    if (!user) {
      router.replace("/");
      return;
    }
    setSessionUser(user);
    sessionRef.current = user;
    const query = new URLSearchParams(window.location.search);
    const nextRole = query.get("role") === "receiver" ? "receiver" : "caller";
    setRole(nextRole);
    roleRef.current = nextRole;
    setCallId(query.get("callId"));
  }, [router]);

  const stopMedia = useCallback(() => {
    try {
      pcRef.current?.close?.();
    } catch {
      // ignore
    }
    pcRef.current = null;
    localStreamRef.current?.getTracks?.().forEach((track) => track.stop());
    localStreamRef.current = null;
    cameraTrackRef.current = null;
    setLocalStream(null);
    setRemoteStream(null);
    setScreenSharing(false);
    pollActiveRef.current = false;
  }, []);

  useEffect(() => () => stopMedia(), [stopMedia]);

  const awardLocalXp = useCallback(() => {
    const currentCall = callRef.current;
    const me = sessionRef.current;
    if (!currentCall || !me || xpAwardedRef.current) return;
    xpAwardedRef.current = true;
    const isMentor = currentCall.mentorId
      ? currentCall.mentorId === me.id
      : roleRef.current === "receiver";
    try {
      adjustUserXp(me.id, isMentor ? 50 : 15, { notify: false });
    } catch {
      // XP update is best-effort
    }
  }, []);

  // Load the call and wait until the receiver accepts.
  useEffect(() => {
    if (!sessionUser || !roomId) return;
    let active = true;
    let timer = null;

    const load = async () => {
      try {
        const calls = await fetchCalls(callId ? { callId } : { roomId });
        if (!active) return;
        const latest = calls[0];
        if (!latest) {
          if (!callRef.current) {
            setError(t.call.connectionFailed);
            setPhase("error");
          }
          return;
        }
        setCall(latest);
        callRef.current = latest;

        if (latest.status === "accepted") {
          setPhase((current) => (current === "ended" ? current : "active"));
        } else if (["rejected", "cancelled"].includes(latest.status)) {
          setError(t.call.cancelled);
          setPhase("ended");
          setEnded(true);
        } else if (latest.status === "completed") {
          awardLocalXp();
          setPhase("ended");
          setEnded(true);
        } else if (!callRef.current || latest.status === "ringing") {
          setPhase((current) => (current === "active" ? current : "waiting"));
        }
      } catch {
        if (active && !callRef.current) {
          setError(t.call.connectionFailed);
          setPhase("error");
        }
      }
    };

    load();
    timer = setInterval(load, 2000);
    return () => {
      active = false;
      if (timer) clearInterval(timer);
    };
  }, [sessionUser, roomId, callId, t, awardLocalXp]);

  // Request camera + microphone once the call is accepted.
  useEffect(() => {
    if (!call || call.status !== "accepted" || !sessionUser || endedRef.current) {
      return;
    }
    let active = true;
    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setPermissionError(t.call.permissionDesc);
        setMediaReady(true);
        setPhase("active");
        return;
      }
      try {
        if (!localStreamRef.current) {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: true,
          });
          if (!active) {
            stream.getTracks().forEach((track) => track.stop());
            return;
          }
          localStreamRef.current = stream;
          cameraTrackRef.current = stream.getVideoTracks()[0] || null;
          setLocalStream(stream);
        }
        setMediaReady(true);
        setPhase("active");
      } catch {
        if (!active) return;
        setPermissionError(t.call.permissionDesc);
        setMediaReady(true);
        setPhase("active");
      }
    };
    start();
    return () => {
      active = false;
    };
  }, [call?.status, call?.id, sessionUser, t]);

  const sendSignalTo = useCallback(
    (type, payload) => {
      const currentCall = callRef.current;
      const me = sessionRef.current;
      if (!currentCall || !me || !roomId) return;
      const to =
        currentCall.callerId === me.id
          ? currentCall.receiverId
          : currentCall.callerId;
      sendCallSignal({
        roomId,
        from: me.id,
        to,
        type,
        payload,
      }).catch(() => {});
    },
    [roomId]
  );

  // WebRTC peer connection + signalling loop.
  useEffect(() => {
    if (phase !== "active" || !call || call.status !== "accepted") return;
    if (!mediaReady) return;
    // Wait until getUserMedia has produced a stream (or failed), otherwise the
    // caller would send an empty offer before its camera tracks are attached.
    if (!localStreamRef.current && !permissionError) return;
    if (!sessionUser || pollActiveRef.current) return;

    const me = sessionUser;
    const otherId =
      call.callerId === me.id ? call.receiverId : call.callerId;

    let pc = pcRef.current;
    if (!pc) {
      pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      pcRef.current = pc;

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendCallSignal({
            roomId,
            from: me.id,
            to: otherId,
            type: "ice",
            payload: event.candidate.toJSON
              ? event.candidate.toJSON()
              : event.candidate,
          }).catch(() => {});
        }
      };

      pc.ontrack = (event) => {
        const [stream] = event.streams;
        if (stream) setRemoteStream(stream);
      };

      pc.onconnectionstatechange = () => {
        setConnectionState(pc.connectionState);
      };
    }

    const stream = localStreamRef.current;
    if (stream) {
      const senderTracks = new Set(
        pc.getSenders().map((sender) => sender.track).filter(Boolean)
      );
      stream.getTracks().forEach((track) => {
        if (!senderTracks.has(track)) pc.addTrack(track, stream);
      });
    }

    pollActiveRef.current = true;
    let since = 0;
    let active = true;

    const flushIce = async () => {
      const queued = pendingIceRef.current;
      pendingIceRef.current = [];
      for (const candidate of queued) {
        try {
          await pc.addIceCandidate(candidate);
        } catch {
          // stale candidate
        }
      }
    };

    const handleSignal = async (signal) => {
      try {
        if (signal.type === "offer") {
          if (pc.signalingState !== "stable") return;
          await pc.setRemoteDescription(new RTCSessionDescription(signal.payload));
          await flushIce();
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          sendSignalTo("answer", pc.localDescription);
        } else if (signal.type === "answer") {
          if (pc.signalingState === "have-local-offer") {
            await pc.setRemoteDescription(
              new RTCSessionDescription(signal.payload)
            );
            await flushIce();
          }
        } else if (signal.type === "ice") {
          const candidate = new RTCIceCandidate(signal.payload);
          if (pc.remoteDescription) {
            await pc.addIceCandidate(candidate).catch(() => {});
          } else {
            pendingIceRef.current.push(candidate);
          }
        } else if (signal.type === "chat") {
          const message = signal.payload || {};
          setMessages((previous) => [
            ...previous,
            {
              id: `${signal.id}-${message.at || Date.now()}`,
              text: message.text || "",
              senderId: signal.from,
              senderName: message.senderName || "",
              mine: signal.from === me.id,
              at: message.at || Date.now(),
            },
          ]);
        } else if (signal.type === "lesson_end") {
          awardLocalXp();
          endedRef.current = true;
          setEnded(true);
          setPhase("ended");
          stopMedia();
        } else if (signal.type === "hangup") {
          endedRef.current = true;
          setEnded(true);
          setError(t.call.cancelled);
          setPhase("ended");
          stopMedia();
        }
      } catch {
        // A malformed/late signal should not kill the room.
      }
    };

    const poll = async () => {
      if (!active) return;
      try {
        const signals = await fetchCallSignals({
          roomId,
          to: me.id,
          since,
        });
        for (const signal of signals) {
          since = Math.max(since, Number(signal.id) || 0);
          await handleSignal(signal);
        }
      } catch {
        // keep polling
      }
    };

    poll();
    const timer = setInterval(poll, 1000);

    // The caller creates the offer after tracks are attached.
    if (roleRef.current === "caller" && !pc.localDescription) {
      (async () => {
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          sendSignalTo("offer", pc.localDescription);
        } catch {
          setConnectionState("failed");
        }
      })();
    }

    return () => {
      active = false;
      pollActiveRef.current = false;
      clearInterval(timer);
    };
  }, [
    phase,
    mediaReady,
    localStream,
    permissionError,
    call?.id,
    call?.status,
    call?.callerId,
    call?.receiverId,
    sessionUser,
    roomId,
    sendSignalTo,
    awardLocalXp,
    stopMedia,
    t,
  ]);

  // Assign streams to the video elements after every render/phase change.
  useEffect(() => {
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream, phase]);

  useEffect(() => {
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream, phase]);

  // Countdown timer based on the accepted time.
  useEffect(() => {
    if (!call || !["accepted", "completed"].includes(call.status)) return;
    const started = new Date(call.acceptedAt || call.createdAt || Date.now()).getTime();
    const endAt = started + (Number(call.durationMinutes) || 30) * 60 * 1000;
    const tick = () => {
      const left = Math.max(0, Math.floor((endAt - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0) setTimeUp(true);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [call?.acceptedAt, call?.createdAt, call?.durationMinutes, call?.status]);

  const otherUser = useMemo(() => {
    if (!call) return null;
    const isCaller = call.callerId === sessionUser?.id;
    return {
      name: isCaller ? call.receiverName : call.callerName,
      id: isCaller ? call.receiverId : call.callerId,
    };
  }, [call, sessionUser]);

  const toggleMic = () => {
    const tracks = localStreamRef.current?.getAudioTracks?.() || [];
    const next = !micOn;
    tracks.forEach((track) => {
      track.enabled = next;
    });
    setMicOn(next);
  };

  const toggleCam = () => {
    const tracks = localStreamRef.current?.getVideoTracks?.() || [];
    const next = !camOn;
    tracks.forEach((track) => {
      track.enabled = next;
    });
    setCamOn(next);
  };

  const stopScreenShare = useCallback(async () => {
    const sender = pcRef.current
      ?.getSenders?.()
      .find((item) => item.track?.kind === "video");
    if (sender && cameraTrackRef.current) {
      await sender.replaceTrack(cameraTrackRef.current).catch(() => {});
    }
    setScreenSharing(false);
  }, []);

  const toggleScreenShare = async () => {
    if (screenSharing) {
      await stopScreenShare();
      return;
    }
    try {
      const display = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      const track = display.getVideoTracks()[0];
      const sender = pcRef.current
        ?.getSenders?.()
        .find((item) => item.track?.kind === "video");
      if (sender) await sender.replaceTrack(track);
      track.onended = () => {
        stopScreenShare();
      };
      setScreenSharing(true);
    } catch {
      // user cancelled the picker
    }
  };

  const appendLocalMessage = (text, senderName) => {
    if (!text.trim()) return;
    setMessages((previous) => [
      ...previous,
      {
        id: `local-${Date.now()}`,
        text: text.trim(),
        senderId: sessionUser?.id,
        senderName,
        mine: true,
        at: Date.now(),
      },
    ]);
    sendSignalTo("chat", {
      text: text.trim(),
      senderName,
      at: Date.now(),
    });
  };

  const handleSendChat = (event) => {
    event.preventDefault();
    if (!chatText.trim()) return;
    appendLocalMessage(
      chatText,
      `${sessionUser?.firstName || ""} ${sessionUser?.lastName || ""}`.trim()
    );
    setChatText("");
  };

  const handleEndLesson = async () => {
    setConfirmEnd(false);
    if (endedRef.current) return;
    endedRef.current = true;
    awardLocalXp();
    try {
      await updateCallRequest({ id: call?.id, status: "completed" });
    } catch {
      // still end locally
    }
    sendSignalTo("lesson_end", { by: sessionUser?.id, at: Date.now() });
    stopMedia();
    setEnded(true);
    setPhase("ended");
  };

  const handleLeave = async () => {
    if (!endedRef.current) {
      endedRef.current = true;
      try {
        await updateCallRequest({ id: call?.id, status: "cancelled" });
      } catch {
        // ignore
      }
      sendSignalTo("hangup", { by: sessionUser?.id });
    }
    stopMedia();
    router.push("/");
  };

  const myGrad = AVATAR_COLORS.emerald;
  const isMentor = call?.mentorId
    ? call.mentorId === sessionUser?.id
    : role === "receiver";
  const xpAmount = isMentor ? 50 : 15;

  return (
    <div className="flex min-h-screen flex-col bg-[#f8fafc] text-slate-900 transition-colors dark:bg-[#09090b] dark:text-zinc-100">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl dark:border-white/10 dark:bg-[#09090b]/85">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleLeave}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-emerald-500/40 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-200"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {t.call.leave}
            </button>
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-cyan-500 text-white shadow-lg shadow-emerald-500/25">
                <Video className="h-4 w-4" />
              </div>
              <div>
                <h1 className="text-sm font-extrabold text-slate-900 sm:text-base dark:text-white">
                  {t.call.roomTitle}
                </h1>
                <p className="max-w-[180px] truncate text-[11px] text-slate-500 sm:max-w-xs dark:text-zinc-400">
                  {translateSubject(call?.subject, lang)} • {call?.topic || ""}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {remaining !== null && (
              <div
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-extrabold tabular-nums ${
                  timeUp
                    ? "border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-300"
                    : "border-cyan-500/30 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300"
                }`}
                title={t.call.timeLeft}
              >
                <Clock className="h-3.5 w-3.5" />
                {formatClock(remaining)}
              </div>
            )}
            <button
              type="button"
              onClick={toggleLang}
              className="flex h-9 items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-700 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-200"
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
            <button
              type="button"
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

      <main className="relative flex flex-1 flex-col overflow-hidden">
        {phase === "loading" && (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8">
            <Loader2 className="h-8 w-8 animate-spin text-emerald-500" />
            <p className="text-sm font-semibold text-slate-600 dark:text-zinc-300">
              {t.call.connecting}
            </p>
          </div>
        )}

        {phase === "waiting" && (
          <div className="flex flex-1 items-center justify-center p-4">
            <div className="glass-card animate-modal-in w-full max-w-md rounded-3xl p-8 text-center">
              <div className="relative mx-auto mb-5 flex h-24 w-24 items-center justify-center">
                <span className="absolute inset-0 animate-ping rounded-full bg-emerald-500/15" />
                <span className="absolute inset-3 animate-pulse rounded-full bg-emerald-500/10" />
                <div
                  className={`relative flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br ${myGrad} text-2xl font-extrabold text-white shadow-xl shadow-emerald-500/25`}
                >
                  {getInitials(sessionUser?.firstName, sessionUser?.lastName)}
                </div>
              </div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                {t.call.waiting}
              </h2>
              <p className="mx-auto mt-2 max-w-xs text-xs leading-relaxed text-slate-500 dark:text-zinc-400">
                {t.call.waitingDesc}
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-[11px] font-semibold text-slate-500 dark:text-zinc-400">
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 dark:bg-zinc-900/70">
                  {translateSubject(call?.subject, lang)}
                </span>
                <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 dark:bg-zinc-900/70">
                  <Clock className="h-3 w-3" />
                  {call?.durationMinutes || 30} {t.call.minutes}
                </span>
              </div>
              <button
                type="button"
                onClick={handleLeave}
                className="mt-6 inline-flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-5 py-2.5 text-sm font-bold text-rose-600 transition hover:bg-rose-500/20 dark:text-rose-300"
              >
                <PhoneOff className="h-4 w-4" />
                {t.call.cancelBtn}
              </button>
            </div>
          </div>
        )}

        {phase === "error" && (
          <div className="flex flex-1 items-center justify-center p-4">
            <div className="glass-card max-w-md rounded-3xl p-8 text-center">
              <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-amber-500" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {t.call.connectionFailed}
              </h2>
              <p className="mt-2 text-xs text-slate-500 dark:text-zinc-400">
                {error}
              </p>
              <button
                type="button"
                onClick={() => router.push("/")}
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-5 py-2.5 text-sm font-bold text-white"
              >
                <ArrowLeft className="h-4 w-4" />
                {t.call.backHome}
              </button>
            </div>
          </div>
        )}

        {phase === "ended" && (
          <div className="flex flex-1 items-center justify-center p-4">
            <div className="glass-card animate-modal-in w-full max-w-md rounded-3xl p-8 text-center">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-emerald-500/15 text-emerald-500">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                {error ? t.call.connectionFailed : t.call.endedTitle}
              </h2>
              <p className="mt-2 text-sm text-slate-500 dark:text-zinc-400">
                {error || t.call.endedDesc}
              </p>
              {!error && (
                <div className="mt-4 inline-flex items-center gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm font-extrabold text-amber-600 dark:text-amber-300">
                  <Award className="h-4 w-4" />
                  +{xpAmount} XP
                </div>
              )}
              <div className="mt-6">
                <Link
                  href="/"
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-500/20"
                >
                  <ArrowLeft className="h-4 w-4" />
                  {t.call.backHome}
                </Link>
              </div>
            </div>
          </div>
        )}

        {phase === "active" && (
          <div className="flex flex-1 flex-col lg:flex-row">
            <div className="relative flex flex-1 flex-col bg-slate-950">
              <div className="relative flex-1 overflow-hidden">
                {remoteStream ? (
                  <video
                    ref={remoteVideoRef}
                    autoPlay
                    playsInline
                    className="absolute inset-0 h-full w-full bg-black object-cover"
                  />
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 p-6 text-center">
                    <div className="relative flex h-24 w-24 items-center justify-center">
                      <span className="absolute inset-0 animate-ping rounded-full bg-cyan-500/10" />
                      <div className="relative flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-cyan-500 to-emerald-600 text-2xl font-extrabold text-white shadow-xl">
                        {getInitials(
                          (otherUser?.name || "").split(" ")[0],
                          (otherUser?.name || "").split(" ")[1] || ""
                        )}
                      </div>
                    </div>
                    <div>
                      <div className="text-base font-bold text-white">
                        {otherUser?.name || t.call.participant}
                      </div>
                      <div className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        {t.call.connecting}
                      </div>
                    </div>
                  </div>
                )}

                {/* Remote name badge */}
                <div className="absolute top-3 left-3 flex items-center gap-2 rounded-xl bg-black/45 px-3 py-1.5 text-xs font-bold text-white backdrop-blur">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  {otherUser?.name || t.call.participant}
                </div>

                {/* Connection indicator */}
                <div className="absolute top-3 right-3 flex items-center gap-1.5 rounded-xl bg-black/45 px-2.5 py-1.5 text-[10px] font-semibold text-white/90 backdrop-blur">
                  {connectionState === "connected" ? (
                    <Wifi className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <WifiOff className="h-3.5 w-3.5 text-amber-400" />
                  )}
                  {connectionState === "connected"
                    ? t.call.connected
                    : t.call.connectingShort}
                </div>

                {/* Local PiP */}
                <div className="absolute right-3 bottom-3 h-28 w-20 overflow-hidden rounded-2xl border-2 border-white/20 bg-slate-900 shadow-2xl sm:h-40 sm:w-28">
                  {localStream && camOn ? (
                    <video
                      ref={localVideoRef}
                      autoPlay
                      playsInline
                      muted
                      className="h-full w-full scale-x-[-1] object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-slate-900 text-white/70">
                      <VideoOff className="h-5 w-5" />
                      <span className="px-1 text-center text-[9px] leading-tight">
                        {permissionError ? t.call.cameraOff : t.call.camOff}
                      </span>
                    </div>
                  )}
                  <div className="absolute bottom-1 left-1 rounded bg-black/50 px-1.5 py-0.5 text-[9px] font-bold text-white">
                    {t.call.you}
                  </div>
                </div>

                {timeUp && (
                  <div className="absolute top-14 left-1/2 -translate-x-1/2 rounded-xl border border-rose-500/40 bg-rose-500/90 px-4 py-2 text-xs font-bold text-white shadow-lg">
                    {t.call.timeUp}
                  </div>
                )}

                {permissionError && (
                  <div className="absolute top-14 left-3 max-w-xs rounded-xl border border-amber-500/40 bg-amber-500/95 px-3 py-2 text-[11px] font-semibold text-slate-900 shadow-lg">
                    {t.call.permissionTitle}: {permissionError}
                  </div>
                )}
              </div>

              {/* Control bar */}
              <div className="flex flex-wrap items-center justify-center gap-2 border-t border-white/10 bg-slate-950/95 px-3 py-3 backdrop-blur sm:gap-3">
                <button
                  type="button"
                  onClick={toggleMic}
                  aria-label={micOn ? t.call.micOn : t.call.micOff}
                  title={micOn ? t.call.micOn : t.call.micOff}
                  className={`flex h-11 w-11 items-center justify-center rounded-2xl border transition ${
                    micOn
                      ? "border-white/15 bg-white/10 text-white hover:bg-white/20"
                      : "border-rose-500/40 bg-rose-500/20 text-rose-300"
                  }`}
                >
                  {micOn ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
                </button>
                <button
                  type="button"
                  onClick={toggleCam}
                  aria-label={camOn ? t.call.camOn : t.call.camOff}
                  title={camOn ? t.call.camOn : t.call.camOff}
                  className={`flex h-11 w-11 items-center justify-center rounded-2xl border transition ${
                    camOn
                      ? "border-white/15 bg-white/10 text-white hover:bg-white/20"
                      : "border-rose-500/40 bg-rose-500/20 text-rose-300"
                  }`}
                >
                  {camOn ? (
                    <Video className="h-5 w-5" />
                  ) : (
                    <VideoOff className="h-5 w-5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={toggleScreenShare}
                  aria-label={screenSharing ? t.call.stopShare : t.call.share}
                  title={screenSharing ? t.call.stopShare : t.call.share}
                  className={`flex h-11 w-11 items-center justify-center rounded-2xl border transition ${
                    screenSharing
                      ? "border-cyan-400/60 bg-cyan-500/25 text-cyan-200"
                      : "border-white/15 bg-white/10 text-white hover:bg-white/20"
                  }`}
                >
                  {screenSharing ? (
                    <ScreenShareOff className="h-5 w-5" />
                  ) : (
                    <ScreenShare className="h-5 w-5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setChatOpen((value) => !value)}
                  aria-label={t.call.chat}
                  title={t.call.chat}
                  className={`flex h-11 w-11 items-center justify-center rounded-2xl border transition lg:hidden ${
                    chatOpen
                      ? "border-cyan-400/60 bg-cyan-500/25 text-cyan-200"
                      : "border-white/15 bg-white/10 text-white hover:bg-white/20"
                  }`}
                >
                  <MessageCircle className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  onClick={() => setConfirmEnd(true)}
                  aria-label={t.call.endLesson}
                  title={t.call.endLesson}
                  className="ml-1 inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-3 text-sm font-bold text-white shadow-lg shadow-emerald-500/20 transition hover:brightness-110 sm:px-4"
                >
                  <Award className="h-4 w-4" />
                  <span className="hidden sm:inline">{t.call.endLesson}</span>
                </button>
                <button
                  type="button"
                  onClick={handleLeave}
                  aria-label={t.call.leave}
                  title={t.call.leave}
                  className="flex h-11 w-11 items-center justify-center rounded-2xl border border-rose-500/40 bg-rose-500/20 text-rose-300 transition hover:bg-rose-500/30"
                >
                  <PhoneOff className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Chat panel */}
            <aside
              className={`${
                chatOpen ? "fixed inset-0 z-40 flex" : "hidden"
              } flex-col border-l border-slate-200 bg-white lg:static lg:z-auto lg:flex lg:w-[360px] dark:border-white/10 dark:bg-zinc-950`}
            >
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-white/10">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-cyan-500" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {t.call.chat}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setChatOpen(false)}
                  aria-label={t.common.close}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 lg:hidden dark:hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto p-4">
                {messages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center text-center text-slate-400 dark:text-zinc-500">
                    <MessageCircle className="mb-2 h-8 w-8 opacity-60" />
                    <p className="text-xs">{t.call.noMessages}</p>
                  </div>
                ) : (
                  messages.map((message) => (
                    <div
                      key={message.id}
                      className={`flex ${message.mine ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm ${
                          message.mine
                            ? "rounded-br-sm bg-gradient-to-r from-emerald-500 to-cyan-500 font-medium text-white"
                            : "rounded-bl-sm border border-slate-200 bg-slate-100 text-slate-800 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-100"
                        }`}
                      >
                        <p className="leading-relaxed">{message.text}</p>
                        <div
                          className={`mt-1 text-right text-[10px] ${
                            message.mine
                              ? "text-white/80"
                              : "text-slate-400 dark:text-zinc-500"
                          }`}
                        >
                          {new Date(message.at).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={handleSendChat}
                className="flex items-center gap-2 border-t border-slate-200 p-3 dark:border-white/10"
              >
                <input
                  type="text"
                  value={chatText}
                  onChange={(event) => setChatText(event.target.value)}
                  placeholder={t.call.chatPlaceholder}
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-zinc-900/90 dark:text-white dark:placeholder-zinc-500"
                />
                <button
                  type="submit"
                  disabled={!chatText.trim()}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-white transition hover:bg-emerald-600 disabled:opacity-40"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </aside>
          </div>
        )}
      </main>

      {/* End lesson confirmation */}
      {confirmEnd && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 backdrop-blur-md">
          <div className="glass-card animate-modal-in w-full max-w-sm rounded-3xl p-6 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-500">
              <Award className="h-7 w-7" />
            </div>
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
              {t.call.endConfirm}
            </h3>
            <p className="mt-2 text-xs text-slate-500 dark:text-zinc-400">
              {t.call.endDesc}
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmEnd(false)}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 dark:border-white/10 dark:text-zinc-300"
              >
                {t.call.endNo}
              </button>
              <button
                type="button"
                onClick={handleEndLesson}
                className="rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-4 py-2.5 text-sm font-bold text-white"
              >
                {t.call.endYes}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
