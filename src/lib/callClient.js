// Client helpers for the in-app video call API.
// Kept separate from clientDb.js so the call flow can later be pointed at a
// database-backed API without touching the UI components.

async function request(url, options = {}) {
  const response = await fetch(url, {
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error || "Server bilan aloqa xatosi");
  }
  return data;
}

export function makeRoomId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `room_${crypto.randomUUID()}`;
  }
  return `room_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export async function createCallRequest(payload) {
  const data = await request("/api/calls", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return data.call;
}

export async function fetchCalls(params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      query.set(key, value);
    }
  });
  const data = await request(`/api/calls?${query.toString()}`);
  return data.calls || [];
}

export async function updateCallRequest(payload) {
  const data = await request("/api/calls", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return data.call;
}

export async function sendCallSignal(payload) {
  const data = await request("/api/calls/signal", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return data.signal;
}

export async function fetchCallSignals({ roomId, to, since = 0 }) {
  const query = new URLSearchParams({
    roomId: roomId || "",
    to: to || "",
    since: String(since || 0),
  });
  const data = await request(`/api/calls/signal?${query.toString()}`);
  return data.signals || [];
}
