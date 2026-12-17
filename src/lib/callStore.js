// Server-side, in-memory signalling store for the live video lesson rooms.
//
// This is intentionally dependency-free: the whole EduSwap app keeps its data
// in the browser (localStorage), so calls/signals are shared through this
// process-wide store. It survives page reloads and works between browsers /
// devices that use the same Next.js server. Restarting the server clears it.
//
// (A MongoDB-backed implementation can replace these functions later without
// touching the UI: the route handlers only use this module.)

const globalStore = globalThis;

const CALL_TTL_MS = 6 * 60 * 60 * 1000;
const SIGNAL_TTL_MS = 10 * 60 * 1000;

function getStore() {
  if (!globalStore.__eduswapCallStore) {
    globalStore.__eduswapCallStore = {
      calls: [],
      signals: [],
      seq: 0,
    };
  }
  return globalStore.__eduswapCallStore;
}

function uid(prefix = "id") {
  return `${prefix}_${Date.now().toString(36)}${Math.random()
    .toString(36)
    .slice(2, 9)}`;
}

function hasRecentTime(value, ttl) {
  const time = new Date(value || 0).getTime();
  return Number.isFinite(time) && Date.now() - time < ttl;
}

function prune(store) {
  store.calls = store.calls.filter((c) => hasRecentTime(c.createdAt, CALL_TTL_MS));
  store.signals = store.signals.filter((s) =>
    hasRecentTime(s.createdAt, SIGNAL_TTL_MS)
  );
  if (store.signals.length > 500) {
    store.signals = store.signals.slice(-500);
  }
}

function cleanAvatar(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("data:image/")
  ) {
    return trimmed.slice(0, 600000);
  }
  return null;
}

export function createCall(data = {}) {
  const callerId = (data.callerId || "").trim();
  const receiverId = (data.receiverId || "").trim();
  if (!callerId || !receiverId) throw new Error("callerId va receiverId majburiy");
  if (callerId === receiverId) throw new Error("O'zingizga qo'ng'iroq qila olmaysiz");

  const durationMinutes = Math.min(
    180,
    Math.max(1, Math.round(Number(data.durationMinutes) || 30))
  );
  const now = new Date().toISOString();
  const call = {
    id: uid("call"),
    roomId: (data.roomId || "").trim() || uid("room"),
    callerId,
    callerName: (data.callerName || "").trim(),
    callerAvatar: cleanAvatar(data.callerAvatar),
    receiverId,
    receiverName: (data.receiverName || "").trim(),
    receiverAvatar: cleanAvatar(data.receiverAvatar),
    mentorId: (data.mentorId || "").trim() || null,
    studentId: (data.studentId || "").trim() || null,
    subject: (data.subject || "").trim(),
    topic: (data.topic || "").trim(),
    durationMinutes,
    status: "ringing",
    createdAt: now,
    acceptedAt: null,
    endedAt: null,
  };

  const store = getStore();
  prune(store);
  store.calls.unshift(call);
  return { ...call };
}

export function listCalls({ userId, roomId, callId, status } = {}) {
  const store = getStore();
  prune(store);
  return store.calls
    .filter((c) => {
      if (callId && c.id !== callId) return false;
      if (roomId && c.roomId !== roomId) return false;
      if (userId && c.callerId !== userId && c.receiverId !== userId) return false;
      if (status && c.status !== status) return false;
      return true;
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map((c) => ({ ...c }));
}

export function updateCall({ id, roomId, status, patch = {} } = {}) {
  const store = getStore();
  prune(store);
  const call = store.calls.find(
    (c) => (id && c.id === id) || (!id && roomId && c.roomId === roomId)
  );
  if (!call) throw new Error("Qo'ng'iroq topilmadi");

  const allowed = ["ringing", "accepted", "rejected", "completed", "cancelled"];
  if (status && !allowed.includes(status)) throw new Error("Noto'g'ri status");

  if (status) {
    call.status = status;
    if (status === "accepted" && !call.acceptedAt) {
      call.acceptedAt = new Date().toISOString();
    }
    if (["rejected", "completed", "cancelled"].includes(status)) {
      call.endedAt = new Date().toISOString();
    }
  }

  // Only allow a small, safe set of extra fields.
  if (typeof patch.topic === "string") call.topic = patch.topic.trim();
  if (typeof patch.subject === "string") call.subject = patch.subject.trim();
  if (typeof patch.durationMinutes === "number") {
    call.durationMinutes = Math.min(180, Math.max(1, Math.round(patch.durationMinutes)));
  }

  return { ...call };
}

export function addSignal(data = {}) {
  const roomId = (data.roomId || "").trim();
  const to = (data.to || "").trim();
  const type = (data.type || "").trim();
  if (!roomId || !to || !type) {
    throw new Error("roomId, to va type majburiy");
  }
  const store = getStore();
  prune(store);
  const signal = {
    id: ++store.seq,
    roomId,
    from: (data.from || "").trim(),
    to,
    type,
    payload: data.payload ?? null,
    createdAt: new Date().toISOString(),
  };
  store.signals.push(signal);
  if (store.signals.length > 500) store.signals = store.signals.slice(-500);
  return { ...signal };
}

export function listSignals({ roomId, to, since = 0 } = {}) {
  if (!roomId || !to) return [];
  const store = getStore();
  prune(store);
  const sinceId = Number(since) || 0;
  return store.signals
    .filter(
      (s) => s.roomId === roomId && s.to === to && Number(s.id) > sinceId
    )
    .sort((a, b) => a.id - b.id)
    .map((s) => ({ ...s }));
}
