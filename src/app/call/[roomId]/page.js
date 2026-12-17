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
  RotateCcw,
  Play,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { translateSubject } from "@/lib/constants";
import { adjustUserXp, completeQuest, getSessionUser } from "@/lib/clientDb";
import {
  fetchCalls,
  fetchCallSignals,
  sendCallSignal,
  updateCallRequest,
} from "@/lib/callClient";
import UserAvatar from "@/components/UserAvatar";

const ICE_SERVERS = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
  { urls: "stun:stun2.l.google.com:19302" },
];

const MEDIA_TIMEOUT_MS = 25000;
const PERMISSION_ERROR_NAMES = [
  "NotAllowedError",
  "PermissionDeniedError",
  "SecurityError",
  "TimeoutError",
  "NotSupportedError",
];

function formatClock(totalSeconds) {
  const safe = Math.max(0, Number(totalSeconds) || 0);
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function splitName(fullName) {
  const parts = String(fullName || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return {
    firstName: parts[0] || "",
    lastName: parts.slice(1).join(" "),
  };
}

function mapMediaError(error) {
  const name = error?.name || "";
  if (
    ["NotAllowedError", "PermissionDeniedError", "SecurityError"].includes(name)
  ) {
    return "permissionDenied";
  }
  if (name === "TimeoutError") return "permissionTimeout";
  if (
    ["NotFoundError", "DevicesNotFoundError", "OverconstrainedError"].includes(
      name
    )
  ) {
    return "deviceNotFound";
  }
  if (["NotReadableError", "TrackStartError", "AbortError"].includes(name)) {
    return "deviceBusy";
  }
  if (name === "NotSupportedError") return "mediaUnsupported";
  return "permissionDesc";
}

// getUserMedia can hang forever if the permission prompt is ignored. Race it
// against a timeout so the room never stays stuck on "connecting".
function requestMedia(constraints, timeoutMs = MEDIA_TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      const error = new Error("unsupported");
      error.name = "NotSupportedError";
      reject(error);
      return;
    }

    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      const error = new Error("media_timeout");
      error.name = "TimeoutError";
      reject(error);
    }, timeoutMs);

    navigator.mediaDevices.getUserMedia(constraints).then(
      (stream) => {
        if (settled) {
          stream.getTracks().forEach((track) => {
            try {
              track.stop();
            } catch {
              // ignore
            }
          });
          return;
        }
        settled = true;
        clearTimeout(timer);
        resolve(stream);
      },
      (error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

function resolveVideoSender(pc, senderRef) {
  if (!pc) return null;
  if (senderRef.current) return senderRef.current;
  const direct = pc
    .getSenders?.()
    .find((sender) => sender.track?.kind === "video");
  if (direct) {
    senderRef.current = direct;
    return direct;
  }
  const transceiver = pc
    .getTransceivers?.()
    .find((item) => item.receiver?.track?.kind === "video");
  if (transceiver?.sender) {
    senderRef.current = transceiver.sender;
    return transceiver.sender;
  }
  return null;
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
  const [cancelNotice, setCancelNotice] = useState(false);
  const [permissionError, setPermissionError] = useState("");
  const [mediaWarning, setMediaWarning] = useState("");
  const [mediaRetrying, setMediaRetrying] = useState(false);
  const [screenError, setScreenError] = useState("");
  const [mediaReady, setMediaReady] = useState(false);
  const [mediaVersion, setMediaVersion] = useState(0);
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [screenStream, setScreenStream] = useState(null);
  const [remoteNeedsTap, setRemoteNeedsTap] = useState(false);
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
  const remoteStreamRef = useRef(null);
  const screenStreamRef = useRef(null);
  const cameraTrackRef = useRef(null);
  const screenTrackRef = useRef(null);
  const pcRef = useRef(null);
  const videoSenderRef = useRef(null);
  const audioSenderRef = useRef(null);
  const tracksAttachedRef = useRef(false);
  const pendingIceRef = useRef([]);
  const pendingRenegotiateRef = useRef(false);
  const offerInFlightRef = useRef(false);
  const xpAwardedRef = useRef(false);
  const questStartedRef = useRef(false);
  const questPromiseRef = useRef(null);
  const endedRef = useRef(false);
  const callRef = useRef(null);
  const roleRef = useRef("caller");
  const sessionRef = useRef(null);
  const pollActiveRef = useRef(false);
  const camOnRef = useRef(true);
  const micOnRef = useRef(true);
  const screenSharingRef = useRef(false);
  const signalSinceRef = useRef(0);
  const processedSignalsRef = useRef(new Set());
  const disconnectTimerRef = useRef(null);
  const signalTimerRef = useRef(null);
  const loadTimerRef = useRef(null);
  const countdownTimerRef = useRef(null);
  const tRef = useRef(t);
  tRef.current = t;

  useEffect(() => {
    callRef.current = call;
  }, [call]);
  useEffect(() => {
    roleRef.current = role;
  }, [role]);
  useEffect(() => {
    sessionRef.current = sessionUser;
  }, [sessionUser]);
  useEffect(() => {
    camOnRef.current = camOn;
  }, [camOn]);
  useEffect(() => {
    micOnRef.current = micOn;
  }, [micOn]);
  useEffect(() => {
    screenSharingRef.current = screenSharing;
  }, [screenSharing]);

  // Session + query parameters (role, callId).
  useEffect(() => {
    let active = true;
    const loadSession = async () => {
      let user = null;
      try {
        user = await getSessionUser();
      } catch {
        user = null;
      }
      if (!active) return;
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
    };
    loadSession();
    return () => {
      active = false;
    };
  }, [router]);

  // Fresh signalling state whenever the room changes.
  useEffect(() => {
    signalSinceRef.current = 0;
    processedSignalsRef.current = new Set();
    offerInFlightRef.current = false;
    pendingRenegotiateRef.current = false;
    xpAwardedRef.current = false;
    questStartedRef.current = false;
    questPromiseRef.current = null;
    endedRef.current = false;
    setCancelNotice(false);
  }, [roomId]);

  const stopMedia = useCallback(() => {
    if (disconnectTimerRef.current) {
      clearTimeout(disconnectTimerRef.current);
      disconnectTimerRef.current = null;
    }
    if (signalTimerRef.current) {
      clearInterval(signalTimerRef.current);
      signalTimerRef.current = null;
    }
    if (loadTimerRef.current) {
      clearInterval(loadTimerRef.current);
      loadTimerRef.current = null;
    }
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }

    const pc = pcRef.current;
    pcRef.current = null;
    if (pc) {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.onconnectionstatechange = null;
      pc.oniceconnectionstatechange = null;
      pc.onsignalingstatechange = null;
      pc.onnegotiationneeded = null;
      try {
        pc.getSenders?.().forEach((sender) => {
          try {
            const result = sender.replaceTrack?.(null);
            if (result?.catch) result.catch(() => {});
          } catch {
            // ignore
          }
        });
      } catch {
        // ignore
      }
      try {
        pc.close();
      } catch {
        // ignore
      }
    }

    const streams = [
      localStreamRef.current,
      remoteStreamRef.current,
      screenStreamRef.current,
    ];
    streams.forEach((stream) => {
      stream?.getTracks?.().forEach((track) => {
        try {
          track.onended = null;
          track.stop();
        } catch {
          // ignore
        }
      });
    });
    if (screenTrackRef.current) {
      try {
        screenTrackRef.current.onended = null;
        screenTrackRef.current.stop();
      } catch {
        // ignore
      }
    }

    localStreamRef.current = null;
    remoteStreamRef.current = null;
    screenStreamRef.current = null;
    cameraTrackRef.current = null;
    screenTrackRef.current = null;
    videoSenderRef.current = null;
    audioSenderRef.current = null;
    tracksAttachedRef.current = false;
    pendingIceRef.current = [];
    pendingRenegotiateRef.current = false;
    offerInFlightRef.current = false;
    pollActiveRef.current = false;
    screenSharingRef.current = false;
    camOnRef.current = false;
    micOnRef.current = false;

    setLocalStream(null);
    setRemoteStream(null);
    setScreenStream(null);
    setScreenSharing(false);
    setRemoteNeedsTap(false);
  }, []);

  useEffect(() => () => stopMedia(), [stopMedia]);

  // Best-effort resource release if the tab is closed or reloaded.
  useEffect(() => {
    const releaseOnExit = () => {
      const pc = pcRef.current;
      if (pc) {
        try {
          pc.close();
        } catch {
          // ignore
        }
        pcRef.current = null;
      }
      [localStreamRef.current, screenStreamRef.current].forEach((stream) => {
        stream?.getTracks?.().forEach((track) => {
          try {
            track.stop();
          } catch {
            // ignore
          }
        });
      });
    };
    window.addEventListener("pagehide", releaseOnExit);
    window.addEventListener("beforeunload", releaseOnExit);
    return () => {
      window.removeEventListener("pagehide", releaseOnExit);
      window.removeEventListener("beforeunload", releaseOnExit);
    };
  }, []);

  // Daily quest 3: being inside an accepted video lesson room. The request is
  // kept in a ref so the lesson XP below runs strictly after the quest write.
  const completeCallQuest = useCallback(() => {
    if (questStartedRef.current) return questPromiseRef.current;
    const me = sessionRef.current;
    if (!me?.id) return null;
    questStartedRef.current = true;
    try {
      const promise = completeQuest(me.id, "call_or_help").catch(() => {});
      questPromiseRef.current = promise;
      return promise;
    } catch {
      return null;
    }
  }, []);

  const awardLocalXp = useCallback(() => {
    const currentCall = callRef.current;
    const me = sessionRef.current;
    if (!currentCall || !me || xpAwardedRef.current) return;
    xpAwardedRef.current = true;
    const isMentor = currentCall.mentorId
      ? currentCall.mentorId === me.id
      : roleRef.current === "receiver";
    const grantXp = () => {
      try {
        const result = adjustUserXp(me.id, isMentor ? 50 : 15, {
          notify: false,
        });
        if (result?.catch) result.catch(() => {});
      } catch {
        // XP update is best-effort
      }
    };
    // Wait for a pending daily-quest write so both updates never race.
    const pendingQuest = completeCallQuest();
    if (pendingQuest?.then) pendingQuest.then(grantXp, grantXp);
    else grantXp();
  }, [completeCallQuest]);

  // Load the call and wait until the receiver accepts. Stops polling as soon
  // as the room reaches a terminal phase.
  useEffect(() => {
    if (!sessionUser || !roomId) return undefined;
    if (phase === "ended" || phase === "error") return undefined;
    let active = true;
    let timer = null;

    const finishCall = () => {
      if (!endedRef.current) {
        endedRef.current = true;
        stopMedia();
      }
      setEnded(true);
      setPhase("ended");
    };

    const load = async () => {
      try {
        const calls = await fetchCalls(callId ? { callId } : { roomId });
        if (!active) return;
        const latest = calls[0];
        if (!latest) {
          if (!callRef.current) {
            setError(tRef.current.call.connectionFailed);
            setPhase("error");
          }
          return;
        }
        setCall(latest);
        callRef.current = latest;

        if (latest.status === "accepted") {
          if (latest.mentorId && latest.studentId) completeCallQuest();
          setPhase((current) => (current === "ended" ? current : "active"));
        } else if (["rejected", "cancelled"].includes(latest.status)) {
          if (!endedRef.current) {
            setCancelNotice(true);
            setError(tRef.current.call.cancelled);
            finishCall();
          }
        } else if (latest.status === "completed") {
          if (!endedRef.current) {
            awardLocalXp();
            finishCall();
          }
        } else if (latest.status === "ringing") {
          setPhase((current) => (current === "active" ? current : "waiting"));
        }
      } catch {
        if (active && !callRef.current) {
          setError(tRef.current.call.connectionFailed);
          setPhase("error");
        }
      }
    };

    load();
    timer = setInterval(load, 2000);
    loadTimerRef.current = timer;
    return () => {
      active = false;
      clearInterval(timer);
      if (loadTimerRef.current === timer) loadTimerRef.current = null;
    };
  }, [
    sessionUser,
    roomId,
    callId,
    phase,
    awardLocalXp,
    completeCallQuest,
    stopMedia,
  ]);

  const applyLocalStream = useCallback((stream) => {
    localStreamRef.current = stream;
    const videoTrack = stream?.getVideoTracks?.()[0] || null;
    const audioTrack = stream?.getAudioTracks?.()[0] || null;
    cameraTrackRef.current = videoTrack;
    camOnRef.current = Boolean(videoTrack);
    micOnRef.current = Boolean(audioTrack);
    setCamOn(Boolean(videoTrack));
    setMicOn(Boolean(audioTrack));
    setLocalStream(stream);
  }, []);

  const acquireMedia = useCallback(async () => {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      const error = new Error("unsupported");
      error.name = "NotSupportedError";
      error.mediaKey = "mediaUnsupported";
      throw error;
    }

    let firstError = null;
    try {
      const stream = await requestMedia({ video: true, audio: true });
      return { stream, warning: "" };
    } catch (error) {
      firstError = error;
      if (PERMISSION_ERROR_NAMES.includes(error?.name || "")) {
        const fatal = new Error("media_failed");
        fatal.name = error.name;
        fatal.mediaKey = mapMediaError(error);
        throw fatal;
      }
    }

    let lastError = firstError;

    // Camera missing/busy: continue with audio only.
    try {
      const audioStream = await requestMedia(
        { video: false, audio: true },
        15000
      );
      if (audioStream.getAudioTracks().length > 0) {
        return { stream: audioStream, warning: "cameraUnavailable" };
      }
      audioStream.getTracks().forEach((track) => track.stop());
    } catch (error) {
      lastError = error;
      if (PERMISSION_ERROR_NAMES.includes(error?.name || "")) {
        const fatal = new Error("media_failed");
        fatal.name = error.name;
        fatal.mediaKey = mapMediaError(error);
        throw fatal;
      }
    }

    // Microphone missing/busy: continue with video only.
    try {
      const videoStream = await requestMedia(
        { video: true, audio: false },
        15000
      );
      if (videoStream.getVideoTracks().length > 0) {
        return { stream: videoStream, warning: "micUnavailable" };
      }
      videoStream.getTracks().forEach((track) => track.stop());
    } catch (error) {
      lastError = error;
      if (PERMISSION_ERROR_NAMES.includes(error?.name || "")) {
        const fatal = new Error("media_failed");
        fatal.name = error.name;
        fatal.mediaKey = mapMediaError(error);
        throw fatal;
      }
    }

    const fatal = new Error("media_failed");
    fatal.name = lastError?.name || firstError?.name || "Error";
    fatal.mediaKey = mapMediaError(lastError || firstError);
    throw fatal;
  }, []);

  // Request camera + microphone once the call is accepted.
  useEffect(() => {
    if (phase === "ended" || phase === "error") return undefined;
    if (!call || call.status !== "accepted" || !sessionUser) return undefined;
    if (endedRef.current || localStreamRef.current || mediaReady) {
      return undefined;
    }
    let active = true;

    const start = async () => {
      try {
        const result = await acquireMedia();
        if (!active) {
          result.stream.getTracks().forEach((track) => track.stop());
          return;
        }
        applyLocalStream(result.stream);
        setMediaWarning(
          result.warning ? tRef.current.call[result.warning] || "" : ""
        );
        setPermissionError("");
      } catch (err) {
        if (!active) return;
        const key = err?.mediaKey || "permissionDesc";
        setPermissionError(
          tRef.current.call[key] || tRef.current.call.permissionDesc
        );
        setMediaWarning("");
        camOnRef.current = false;
        micOnRef.current = false;
        setCamOn(false);
        setMicOn(false);
      } finally {
        if (active) {
          setMediaReady(true);
          setPhase((current) =>
            current === "ended" || current === "error" ? current : "active"
          );
        }
      }
    };

    start();
    return () => {
      active = false;
    };
  }, [
    call?.id,
    call?.status,
    sessionUser,
    mediaReady,
    phase,
    acquireMedia,
    applyLocalStream,
  ]);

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

  const sendOffer = useCallback(
    async (pc, options = {}) => {
      if (!pc || pc.signalingState !== "stable" || offerInFlightRef.current) {
        return false;
      }
      offerInFlightRef.current = true;
      try {
        let offer;
        try {
          offer = await pc.createOffer({
            offerToReceiveAudio: true,
            offerToReceiveVideo: true,
            ...options,
          });
        } catch {
          offer = await pc.createOffer();
        }
        await pc.setLocalDescription(offer);
        sendSignalTo("offer", pc.localDescription);
        return true;
      } catch {
        return false;
      } finally {
        offerInFlightRef.current = false;
      }
    },
    [sendSignalTo]
  );

  const attachTracksToPc = useCallback((pc, stream) => {
    if (!pc || !stream) return;
    const existing = new Set(
      pc
        .getSenders?.()
        .map((sender) => sender.track)
        .filter(Boolean)
    );
    stream.getTracks().forEach((track) => {
      if (existing.has(track)) return;
      try {
        const sender = pc.addTrack(track, stream);
        if (track.kind === "video" && !videoSenderRef.current) {
          videoSenderRef.current = sender;
        } else if (track.kind === "audio" && !audioSenderRef.current) {
          audioSenderRef.current = sender;
        }
      } catch {
        // ignore individual track failures
      }
    });
  }, []);

  // WebRTC peer connection + signalling loop.
  useEffect(() => {
    if (phase !== "active" || !call || call.status !== "accepted") {
      return undefined;
    }
    if (!mediaReady) return undefined;
    // Wait until getUserMedia has produced a stream (or failed), otherwise the
    // caller would send an empty offer before its camera tracks are attached.
    if (!localStreamRef.current && !permissionError) return undefined;
    if (!sessionUser) return undefined;
    if (pollActiveRef.current) return undefined;

    const me = sessionUser;
    const isCaller = roleRef.current === "caller";

    const failConnection = () => {
      if (endedRef.current) return;
      endedRef.current = true;
      setError(tRef.current.call.connectionFailed);
      setEnded(true);
      setPhase("ended");
      stopMedia();
    };

    let pc = pcRef.current;
    if (!pc) {
      pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      pcRef.current = pc;
      tracksAttachedRef.current = false;
      pendingIceRef.current = [];

      pc.onicecandidate = (event) => {
        if (!event.candidate) return;
        const payload = event.candidate.toJSON
          ? event.candidate.toJSON()
          : event.candidate;
        sendSignalTo("ice", payload);
      };

      pc.ontrack = (event) => {
        let stream = event.streams && event.streams[0];
        if (!stream) {
          if (!remoteStreamRef.current) {
            remoteStreamRef.current = new MediaStream();
          }
          if (!remoteStreamRef.current.getTracks().includes(event.track)) {
            remoteStreamRef.current.addTrack(event.track);
          }
          stream = remoteStreamRef.current;
        }
        remoteStreamRef.current = stream;
        setRemoteStream(stream);

        const video = remoteVideoRef.current;
        if (video) {
          if (video.srcObject !== stream) video.srcObject = stream;
          const playResult = video.play();
          if (playResult?.catch) {
            playResult.catch(() => setRemoteNeedsTap(true));
          }
        }
      };

      pc.onconnectionstatechange = () => {
        const state = pc.connectionState;
        setConnectionState(state);
        if (state === "connected") {
          if (disconnectTimerRef.current) {
            clearTimeout(disconnectTimerRef.current);
            disconnectTimerRef.current = null;
          }
          setRemoteNeedsTap(false);
        } else if (state === "disconnected") {
          if (!disconnectTimerRef.current) {
            disconnectTimerRef.current = setTimeout(() => {
              disconnectTimerRef.current = null;
              if (pcRef.current === pc && pc.connectionState !== "connected") {
                failConnection();
              }
            }, 5000);
          }
        } else if (state === "failed" || state === "closed") {
          if (pcRef.current === pc) failConnection();
        }
      };

      pc.oniceconnectionstatechange = () => {
        if (pc.iceConnectionState === "failed") {
          if (pcRef.current === pc) failConnection();
        }
      };
    }

    if (!tracksAttachedRef.current) {
      tracksAttachedRef.current = true;
      const stream = localStreamRef.current;
      if (stream) {
        stream.getTracks().forEach((track) => {
          try {
            const sender = pc.addTrack(track, stream);
            if (track.kind === "video") videoSenderRef.current = sender;
            else if (track.kind === "audio") audioSenderRef.current = sender;
          } catch {
            // ignore individual track failures
          }
        });
      }
    }

    pollActiveRef.current = true;
    let active = true;
    let since = signalSinceRef.current;

    const flushIce = async () => {
      if (!pc.remoteDescription) return;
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
          await pc.setRemoteDescription(
            new RTCSessionDescription(signal.payload)
          );
          await flushIce();
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          sendSignalTo("answer", pc.localDescription);
          if (
            pendingRenegotiateRef.current &&
            pc.signalingState === "stable"
          ) {
            pendingRenegotiateRef.current = false;
            await sendOffer(pc, { iceRestart: true });
          }
        } else if (signal.type === "answer") {
          if (pc.signalingState === "have-local-offer") {
            await pc.setRemoteDescription(
              new RTCSessionDescription(signal.payload)
            );
            await flushIce();
            if (
              pendingRenegotiateRef.current &&
              pc.signalingState === "stable"
            ) {
              pendingRenegotiateRef.current = false;
              await sendOffer(pc, { iceRestart: true });
            }
          }
        } else if (signal.type === "ice") {
          if (!signal.payload) return;
          const candidate = new RTCIceCandidate(signal.payload);
          // addIceCandidate is only valid once a remote description exists.
          if (pc.remoteDescription) {
            try {
              await pc.addIceCandidate(candidate);
            } catch {
              // stale candidate
            }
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
          if (endedRef.current) return;
          awardLocalXp();
          endedRef.current = true;
          setEnded(true);
          setPhase("ended");
          stopMedia();
        } else if (signal.type === "hangup") {
          if (endedRef.current) return;
          endedRef.current = true;
          setCancelNotice(true);
          setError(tRef.current.call.cancelled);
          setEnded(true);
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
          if (!active) return;
          const id = Number(signal.id) || 0;
          if (id > since) since = id;
          if (id > signalSinceRef.current) signalSinceRef.current = id;
          if (processedSignalsRef.current.has(id)) continue;
          processedSignalsRef.current.add(id);
          await handleSignal(signal);
        }
      } catch {
        // keep polling
      }
    };

    poll();
    const timer = setInterval(poll, 1000);
    signalTimerRef.current = timer;

    // The caller creates the first offer after tracks are attached.
    if (isCaller && !pc.localDescription && !offerInFlightRef.current) {
      sendOffer(pc);
    }

    return () => {
      active = false;
      pollActiveRef.current = false;
      clearInterval(timer);
      if (signalTimerRef.current === timer) signalTimerRef.current = null;
    };
  }, [
    phase,
    mediaReady,
    mediaVersion,
    permissionError,
    call?.id,
    call?.status,
    call?.callerId,
    call?.receiverId,
    sessionUser,
    roomId,
    sendSignalTo,
    sendOffer,
    awardLocalXp,
    stopMedia,
  ]);

  // Assign streams to the video elements after every render/phase change.
  useEffect(() => {
    const video = localVideoRef.current;
    if (!video) return;
    const stream = screenSharing ? screenStream : localStream;
    if (stream) {
      if (video.srcObject !== stream) video.srcObject = stream;
      const playResult = video.play();
      if (playResult?.catch) playResult.catch(() => {});
    } else {
      video.srcObject = null;
    }
  }, [localStream, screenStream, screenSharing, camOn, phase, mediaReady]);

  useEffect(() => {
    const video = remoteVideoRef.current;
    if (!video) return;
    if (remoteStream) {
      if (video.srcObject !== remoteStream) video.srcObject = remoteStream;
      const playResult = video.play();
      if (playResult?.catch) {
        playResult.catch(() => setRemoteNeedsTap(true));
      }
    } else {
      video.srcObject = null;
    }
  }, [remoteStream, phase]);

  // Countdown timer based on the accepted time.
  useEffect(() => {
    if (phase !== "active") return undefined;
    if (!call || !["accepted", "completed"].includes(call.status)) {
      return undefined;
    }
    const started = new Date(
      call.acceptedAt || call.createdAt || Date.now()
    ).getTime();
    const endAt = started + (Number(call.durationMinutes) || 30) * 60 * 1000;
    const tick = () => {
      const left = Math.max(0, Math.floor((endAt - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0) setTimeUp(true);
    };
    tick();
    const timer = setInterval(tick, 1000);
    countdownTimerRef.current = timer;
    return () => {
      clearInterval(timer);
      if (countdownTimerRef.current === timer) {
        countdownTimerRef.current = null;
      }
    };
  }, [
    phase,
    call?.acceptedAt,
    call?.createdAt,
    call?.durationMinutes,
    call?.status,
  ]);

  const otherUser = useMemo(() => {
    if (!call) return null;
    const isCaller = call.callerId === sessionUser?.id;
    return {
      name: isCaller ? call.receiverName : call.callerName,
      id: isCaller ? call.receiverId : call.callerId,
      avatarUrl: isCaller ? call.receiverAvatar : call.callerAvatar,
    };
  }, [call, sessionUser]);

  const otherName = useMemo(
    () => splitName(otherUser?.name || ""),
    [otherUser]
  );

  const toggleMic = () => {
    const tracks = localStreamRef.current?.getAudioTracks?.() || [];
    if (tracks.length === 0) {
      setMediaWarning(tRef.current.call.micUnavailable);
      return;
    }
    const next = !micOnRef.current;
    tracks.forEach((track) => {
      track.enabled = next;
    });
    micOnRef.current = next;
    setMicOn(next);
  };

  // Camera on/off uses RTCRtpSender.replaceTrack so the remote side updates
  // without renegotiating, and stops the hardware track when the camera is off.
  const toggleCam = async () => {
    if (mediaRetrying) return;
    const next = !camOnRef.current;
    const sharing = screenSharingRef.current;

    if (!next) {
      camOnRef.current = false;
      setCamOn(false);
      const camera = cameraTrackRef.current;
      const sender = resolveVideoSender(pcRef.current, videoSenderRef);
      if (!sharing && sender) {
        try {
          await sender.replaceTrack(null);
        } catch {
          // ignore
        }
      }
      cameraTrackRef.current = null;
      if (camera) {
        try {
          camera.onended = null;
          camera.stop();
        } catch {
          // ignore
        }
        const stream = localStreamRef.current;
        if (stream) {
          try {
            stream.removeTrack(camera);
          } catch {
            // ignore
          }
          const nextStream = new MediaStream(
            stream.getTracks().filter((track) => track !== camera)
          );
          localStreamRef.current = nextStream;
          setLocalStream(nextStream);
        }
      }
      return;
    }

    setMediaWarning("");
    try {
      let track = cameraTrackRef.current;
      if (!track || track.readyState === "ended") {
        const camStream = await requestMedia(
          { video: true, audio: false },
          15000
        );
        track = camStream.getVideoTracks()[0] || null;
        if (!track) throw new Error("no_camera_track");
        cameraTrackRef.current = track;
        const current = localStreamRef.current;
        const baseTracks = current
          ? current.getTracks().filter((item) => item.kind !== "video")
          : [];
        const nextStream = new MediaStream([...baseTracks, track]);
        localStreamRef.current = nextStream;
        setLocalStream(nextStream);
      }
      track.enabled = true;
      camOnRef.current = true;
      setCamOn(true);

      if (!sharing) {
        const livePc = pcRef.current;
        const sender = resolveVideoSender(livePc, videoSenderRef);
        if (sender) {
          await sender.replaceTrack(track);
        } else if (livePc && localStreamRef.current) {
          const newSender = livePc.addTrack(track, localStreamRef.current);
          videoSenderRef.current = newSender;
          if (livePc.signalingState === "stable") {
            await sendOffer(livePc, { iceRestart: Boolean(livePc.localDescription) });
          } else {
            pendingRenegotiateRef.current = true;
          }
        }
      }
    } catch (err) {
      setMediaWarning(
        ["NotAllowedError", "PermissionDeniedError", "SecurityError"].includes(
          err?.name || ""
        )
          ? tRef.current.call.permissionDenied
          : tRef.current.call.cameraUnavailable
      );
      if (!cameraTrackRef.current) {
        camOnRef.current = false;
        setCamOn(false);
      }
    }
  };

  const stopScreenShare = useCallback(async () => {
    const sender = resolveVideoSender(pcRef.current, videoSenderRef);
    const camera = cameraTrackRef.current;
    const shouldSendCamera =
      camOnRef.current && camera && camera.readyState === "live";
    if (sender) {
      try {
        await sender.replaceTrack(shouldSendCamera ? camera : null);
      } catch {
        // ignore
      }
    }
    const screenTrack = screenTrackRef.current;
    if (screenTrack) {
      try {
        screenTrack.onended = null;
        screenTrack.stop();
      } catch {
        // ignore
      }
    }
    screenTrackRef.current = null;
    screenStreamRef.current?.getTracks?.().forEach((track) => {
      try {
        track.onended = null;
        if (track.readyState !== "ended") track.stop();
      } catch {
        // ignore
      }
    });
    screenStreamRef.current = null;
    screenSharingRef.current = false;
    setScreenSharing(false);
    setScreenStream(null);
  }, []);

  const toggleScreenShare = async () => {
    if (screenSharingRef.current) {
      await stopScreenShare();
      return;
    }
    setScreenError("");
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setScreenError(tRef.current.call.screenShareUnsupported);
      return;
    }
    try {
      const display = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      const track = display.getVideoTracks()[0];
      const pc = pcRef.current;
      if (!track || !pc) {
        display.getTracks().forEach((item) => {
          try {
            item.stop();
          } catch {
            // ignore
          }
        });
        setScreenError(tRef.current.call.screenShareFailed);
        return;
      }

      let sender = resolveVideoSender(pc, videoSenderRef);
      if (!sender) {
        // No video sender yet (e.g. audio-only start): add the screen track
        // and renegotiate so the remote side receives it.
        try {
          sender = pc.addTrack(track, display);
          videoSenderRef.current = sender;
        } catch {
          sender = null;
        }
        if (!sender) {
          display.getTracks().forEach((item) => {
            try {
              item.stop();
            } catch {
              // ignore
            }
          });
          setScreenError(tRef.current.call.screenShareFailed);
          return;
        }
        if (pc.signalingState === "stable") {
          await sendOffer(pc, { iceRestart: Boolean(pc.localDescription) });
        } else {
          pendingRenegotiateRef.current = true;
        }
      } else {
        await sender.replaceTrack(track);
      }
      screenTrackRef.current = track;
      screenStreamRef.current = display;
      setScreenStream(display);
      screenSharingRef.current = true;
      setScreenSharing(true);
      track.onended = () => {
        stopScreenShare();
      };
    } catch (err) {
      if (err?.name === "NotAllowedError" || err?.name === "AbortError") {
        // User closed the picker; nothing to report.
        return;
      }
      setScreenError(tRef.current.call.screenShareFailed);
    }
  };

  const retryMedia = async () => {
    if (mediaRetrying) return;
    setMediaRetrying(true);
    setMediaWarning("");
    try {
      const result = await acquireMedia();
      applyLocalStream(result.stream);
      setMediaWarning(
        result.warning ? tRef.current.call[result.warning] || "" : ""
      );
      setPermissionError("");
      const pc = pcRef.current;
      if (pc) {
        attachTracksToPc(pc, result.stream);
        if (pc.signalingState === "stable") {
          await sendOffer(pc, { iceRestart: Boolean(pc.localDescription) });
        } else {
          pendingRenegotiateRef.current = true;
        }
      }
      setMediaReady(true);
      setMediaVersion((value) => value + 1);
      setPhase((current) =>
        current === "ended" || current === "error" ? current : "active"
      );
    } catch (err) {
      const key = err?.mediaKey || "permissionDesc";
      setPermissionError(
        tRef.current.call[key] || tRef.current.call.permissionDesc
      );
    } finally {
      setMediaRetrying(false);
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

  const isMentor = call?.mentorId
    ? call.mentorId === sessionUser?.id
    : role === "receiver";
  const xpAmount = isMentor ? 50 : 15;
  const previewStream = screenSharing ? screenStream : localStream;
  const showLocalPreview =
    Boolean(previewStream) && (screenSharing || (Boolean(localStream) && camOn));
  const controlsDisabled = !mediaReady || Boolean(permissionError) || mediaRetrying;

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
                <UserAvatar
                  user={sessionUser}
                  className="relative h-20 w-20 rounded-3xl text-2xl font-extrabold shadow-xl shadow-emerald-500/25"
                />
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
                {cancelNotice
                  ? t.call.hangupTitle
                  : error
                    ? t.call.connectionFailed
                    : t.call.endedTitle}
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
                    muted={false}
                    onClick={() => {
                      const video = remoteVideoRef.current;
                      if (!video) return;
                      const playResult = video.play();
                      if (playResult?.then) {
                        playResult
                          .then(() => setRemoteNeedsTap(false))
                          .catch(() => {});
                      }
                    }}
                    className="absolute inset-0 h-full w-full bg-black object-contain"
                  />
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 p-6 text-center">
                    <div className="relative flex h-24 w-24 items-center justify-center">
                      <span className="absolute inset-0 animate-ping rounded-full bg-cyan-500/10" />
                      <UserAvatar
                        firstName={otherName.firstName}
                        lastName={otherName.lastName}
                        src={otherUser?.avatarUrl}
                        alt={otherUser?.name || t.call.participant}
                        className="relative h-20 w-20 rounded-3xl text-2xl font-extrabold shadow-xl"
                      />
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

                {remoteNeedsTap && (
                  <button
                    type="button"
                    onClick={() => {
                      const video = remoteVideoRef.current;
                      if (!video) return;
                      const playResult = video.play();
                      if (playResult?.then) {
                        playResult
                          .then(() => setRemoteNeedsTap(false))
                          .catch(() => {});
                      } else {
                        setRemoteNeedsTap(false);
                      }
                    }}
                    className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-black/45 text-white backdrop-blur-[2px]"
                  >
                    <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/15">
                      <Play className="h-6 w-6" />
                    </span>
                    <span className="text-xs font-bold">
                      {t.call.tapToPlay}
                    </span>
                  </button>
                )}

                {/* Remote name badge */}
                <div className="absolute top-3 left-3 z-10 flex items-center gap-2 rounded-xl bg-black/45 px-3 py-1.5 text-xs font-bold text-white backdrop-blur">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  {otherUser?.name || t.call.participant}
                </div>

                {/* Connection indicator */}
                <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5 rounded-xl bg-black/45 px-2.5 py-1.5 text-[10px] font-semibold text-white/90 backdrop-blur">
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
                <div className="absolute right-3 bottom-3 z-10 h-28 w-20 overflow-hidden rounded-2xl border-2 border-white/20 bg-slate-900 shadow-2xl sm:h-40 sm:w-28">
                  {!mediaReady && !permissionError ? (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-slate-900 text-white/70">
                      <Loader2 className="h-5 w-5 animate-spin" />
                      <span className="px-1 text-center text-[9px] leading-tight">
                        {t.call.connecting}
                      </span>
                    </div>
                  ) : showLocalPreview ? (
                    <video
                      ref={localVideoRef}
                      autoPlay
                      playsInline
                      muted
                      className={`h-full w-full ${
                        screenSharing
                          ? "object-contain"
                          : "scale-x-[-1] object-cover"
                      }`}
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
                  <div className="absolute bottom-4 left-1/2 z-10 -translate-x-1/2 rounded-xl border border-rose-500/40 bg-rose-500/90 px-4 py-2 text-xs font-bold text-white shadow-lg">
                    {t.call.timeUp}
                  </div>
                )}

                {!permissionError && mediaWarning && (
                  <div className="animate-slide-down absolute top-14 left-3 z-20 max-w-[220px] rounded-xl border border-amber-500/40 bg-amber-500/95 px-3 py-2 text-[11px] font-semibold text-slate-900 shadow-lg sm:max-w-xs">
                    {mediaWarning}
                  </div>
                )}

                {!permissionError && screenError && (
                  <div className="animate-slide-down absolute top-14 right-3 z-20 flex max-w-[240px] items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/95 px-3 py-2 text-[11px] font-semibold text-white shadow-lg">
                    <span className="min-w-0 flex-1">{screenError}</span>
                    <button
                      type="button"
                      onClick={() => setScreenError("")}
                      aria-label={t.common.close}
                      className="shrink-0 rounded p-0.5 hover:bg-white/20"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                {permissionError && (
                  <div className="animate-slide-down absolute top-14 left-1/2 z-20 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 rounded-2xl border border-amber-500/50 bg-slate-900/95 p-4 text-white shadow-2xl backdrop-blur">
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-extrabold">
                          {t.call.permissionTitle}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-300">
                          {permissionError}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={retryMedia}
                            disabled={mediaRetrying}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-cyan-500 px-3 py-1.5 text-xs font-bold text-white transition hover:brightness-110 disabled:opacity-60"
                          >
                            {mediaRetrying ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <RotateCcw className="h-3.5 w-3.5" />
                            )}
                            {t.call.retry}
                          </button>
                          <button
                            type="button"
                            onClick={handleLeave}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-bold text-rose-200 transition hover:bg-rose-500/25"
                          >
                            <PhoneOff className="h-3.5 w-3.5" />
                            {t.call.leave}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Control bar */}
              <div className="flex flex-wrap items-center justify-center gap-2 border-t border-white/10 bg-slate-950/95 px-3 py-3 backdrop-blur sm:gap-3">
                <button
                  type="button"
                  onClick={toggleMic}
                  disabled={controlsDisabled}
                  aria-label={micOn ? t.call.micOn : t.call.micOff}
                  title={micOn ? t.call.micOn : t.call.micOff}
                  className={`flex h-11 w-11 items-center justify-center rounded-2xl border transition disabled:cursor-not-allowed disabled:opacity-50 ${
                    micOn
                      ? "border-white/15 bg-white/10 text-white hover:bg-white/20"
                      : "border-rose-500/40 bg-rose-500/20 text-rose-300"
                  }`}
                >
                  {micOn ? (
                    <Mic className="h-5 w-5" />
                  ) : (
                    <MicOff className="h-5 w-5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={toggleCam}
                  disabled={controlsDisabled}
                  aria-label={camOn ? t.call.camOn : t.call.camOff}
                  title={camOn ? t.call.camOn : t.call.camOff}
                  className={`flex h-11 w-11 items-center justify-center rounded-2xl border transition disabled:cursor-not-allowed disabled:opacity-50 ${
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
                  disabled={controlsDisabled}
                  aria-label={screenSharing ? t.call.stopShare : t.call.share}
                  title={screenSharing ? t.call.stopShare : t.call.share}
                  className={`flex h-11 w-11 items-center justify-center rounded-2xl border transition disabled:cursor-not-allowed disabled:opacity-50 ${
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
