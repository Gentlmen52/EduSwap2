"use client";

// MockAPI-backed store for EduSwap.
// All data is persisted remotely at MockAPI using the { id, gmail, names, sms } schema.
// No localStorage is used for application data.

import {
  DAILY_QUESTS,
  FREEZE_COST_XP,
  applyDailyRollover,
  getQuestById,
  normalizeCompletedQuests,
} from "./streak";

export const MOCKAPI_ENDPOINT =
  "https://6b2137e78adfc6ddf4fc8bed.mockapi.io/api/v1/eduweb";

const ADMIN_EMAIL = "bekhruzjan01@gmail.com";
const SESSION_COOKIE = "eduswap_session_uid";
const AVATAR_PALETTE = ["emerald", "cyan", "amber", "teal", "sky", "indigo"];

function isClient() {
  return typeof window !== "undefined";
}

function randomAvatarColor() {
  return AVATAR_PALETTE[Math.floor(Math.random() * AVATAR_PALETTE.length)];
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function emitDbUpdated() {
  if (isClient()) {
    window.dispatchEvent(new Event("eduswap-db-updated"));
  }
}

// ---------- Low-level MockAPI HTTP helpers (GET, POST, PUT, DELETE) ----------

async function apiGetAll() {
  try {
    const res = await fetch(MOCKAPI_ENDPOINT, {
      method: "GET",
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      throw new Error(`MockAPI GET failed with status ${res.status}`);
    }
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch (err) {
    console.error("MockAPI GET error:", err);
    throw err;
  }
}

async function apiPost(payload) {
  const body = {
    gmail: String(payload.gmail ?? ""),
    names: String(payload.names ?? ""),
    sms: String(payload.sms ?? ""),
  };
  try {
    const res = await fetch(MOCKAPI_ENDPOINT, {
      method: "POST",
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      throw new Error(`MockAPI POST failed with status ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    console.error("MockAPI POST error:", err);
    throw err;
  }
}

async function apiPut(id, payload) {
  const body = {
    gmail: String(payload.gmail ?? ""),
    names: String(payload.names ?? ""),
    sms: String(payload.sms ?? ""),
  };
  try {
    const res = await fetch(`${MOCKAPI_ENDPOINT}/${encodeURIComponent(id)}`, {
      method: "PUT",
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      throw new Error(`MockAPI PUT failed with status ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    console.error("MockAPI PUT error:", err);
    throw err;
  }
}

async function apiDelete(id) {
  try {
    const res = await fetch(`${MOCKAPI_ENDPOINT}/${encodeURIComponent(id)}`, {
      method: "DELETE",
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`MockAPI DELETE failed with status ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    console.error("MockAPI DELETE error:", err);
    throw err;
  }
}

// ---------- Serialization between EduSwap entities & { id, gmail, names, sms } ----------

function serializeUser(user) {
  const fullName =
    `${user.firstName || ""} ${user.lastName || ""}`.trim() ||
    user.name ||
    user.email ||
    "User";
  const payload = {
    __kind: "user",
    firstName: user.firstName || "",
    lastName: user.lastName || "",
    login: user.login || "",
    password: user.password || "",
    image: user.image || null,
    role:
      (user.email || "").trim().toLowerCase() === ADMIN_EMAIL ||
      user.role === "admin"
        ? "admin"
        : "user",
    provider: user.provider || "credentials",
    grade: user.grade || '10-"A"',
    bio: user.bio || "",
    teachSkills: Array.isArray(user.teachSkills) ? user.teachSkills : [],
    learnSkills: Array.isArray(user.learnSkills) ? user.learnSkills : [],
    xp: typeof user.xp === "number" ? user.xp : 100,
    streak: Math.max(0, Math.floor(Number(user.streak) || 0)),
    lastActiveDate:
      typeof user.lastActiveDate === "string" ? user.lastActiveDate : "",
    streakFreeze: Math.max(0, Math.floor(Number(user.streakFreeze) || 0)),
    completedQuests: normalizeCompletedQuests(user.completedQuests),
    rating: typeof user.rating === "number" ? user.rating : 5.0,
    ratingCount: typeof user.ratingCount === "number" ? user.ratingCount : 0,
    lessonsGiven: typeof user.lessonsGiven === "number" ? user.lessonsGiven : 0,
    avatarColor: user.avatarColor || randomAvatarColor(),
    isBanned: Boolean(user.isBanned || user.banned),
    needsOnboarding: Boolean(user.needsOnboarding),
    createdAt: user.createdAt || new Date().toISOString(),
  };
  return {
    gmail: (user.email || "").trim().toLowerCase(),
    names: fullName,
    sms: JSON.stringify(payload),
  };
}

function serializeSwap(swap) {
  const payload = {
    __kind: "swap",
    studentId: swap.studentId,
    mentorId: swap.mentorId,
    subject: swap.subject || "",
    topic: swap.topic || "",
    timeAndPlace: swap.timeAndPlace || "",
    note: swap.note || "",
    status: swap.status || "pending",
    rating: swap.rating ?? null,
    feedback: swap.feedback || "",
    createdAt: swap.createdAt || new Date().toISOString(),
  };
  return {
    gmail: `swap:${swap.studentId}->${swap.mentorId}`,
    names: `${swap.subject || "Lesson"}: ${swap.topic || ""}`.trim(),
    sms: JSON.stringify(payload),
  };
}

function serializeMessage(msg) {
  const payload = {
    __kind: "message",
    swapId: msg.swapId,
    senderId: msg.senderId,
    senderName: msg.senderName || "User",
    text: msg.text || "",
    createdAt: msg.createdAt || new Date().toISOString(),
  };
  return {
    gmail: `msg:${msg.swapId}`,
    names: msg.senderName || "User",
    sms: JSON.stringify(payload),
  };
}

function serializeNotification(notif) {
  const payload = {
    __kind: "notification",
    userId: notif.userId,
    type: notif.type || "info",
    title: notif.title || "",
    body: notif.body || "",
    swapId: notif.swapId || null,
    actorId: notif.actorId || null,
    tab: notif.tab || "swaps",
    read: Boolean(notif.read),
    createdAt: notif.createdAt || new Date().toISOString(),
  };
  return {
    gmail: `notif:${notif.userId}`,
    names: notif.title || "Notification",
    sms: JSON.stringify(payload),
  };
}

function parseMockRecord(row) {
  if (!row || !row.id) return null;
  let parsed = null;
  if (typeof row.sms === "string" && row.sms.trim().startsWith("{")) {
    try {
      parsed = JSON.parse(row.sms);
    } catch {
      parsed = null;
    }
  }

  if (parsed && parsed.__kind === "swap") {
    return {
      kind: "swap",
      data: {
        id: String(row.id),
        studentId: parsed.studentId,
        mentorId: parsed.mentorId,
        subject: parsed.subject || "",
        topic: parsed.topic || "",
        timeAndPlace: parsed.timeAndPlace || "",
        note: parsed.note || "",
        status: parsed.status || "pending",
        rating: parsed.rating ?? null,
        feedback: parsed.feedback || "",
        createdAt: parsed.createdAt || new Date().toISOString(),
      },
    };
  }

  if (parsed && parsed.__kind === "message") {
    return {
      kind: "message",
      data: {
        id: String(row.id),
        swapId: parsed.swapId,
        senderId: parsed.senderId,
        senderName: parsed.senderName || row.names || "User",
        text: parsed.text || "",
        createdAt: parsed.createdAt || new Date().toISOString(),
      },
    };
  }

  if (parsed && parsed.__kind === "notification") {
    return {
      kind: "notification",
      data: {
        id: String(row.id),
        userId: parsed.userId,
        type: parsed.type || "info",
        title: parsed.title || row.names || "",
        body: parsed.body || "",
        swapId: parsed.swapId || null,
        actorId: parsed.actorId || null,
        tab: parsed.tab || "swaps",
        read: Boolean(parsed.read),
        createdAt: parsed.createdAt || new Date().toISOString(),
      },
    };
  }

  // User record (either serialized JSON with __kind === "user" or raw MockAPI row)
  if (parsed && parsed.__kind === "user") {
    const grade =
      typeof parsed.grade === "string" &&
      /^9\s*-?\s*"?a"?$/i.test(parsed.grade.trim())
        ? '10-"A"'
        : parsed.grade || '10-"A"';
    const bio =
      typeof parsed.bio === "string" && parsed.bio.includes('9-"A"')
        ? parsed.bio.replaceAll('9-"A"', '10-"A"')
        : parsed.bio || "";
    const firstName =
      parsed.firstName || (row.names || "").split(" ")[0] || "User";
    const lastName =
      typeof parsed.lastName === "string" ? parsed.lastName : "";
    return {
      kind: "user",
      data: {
        id: String(row.id),
        name: `${firstName} ${lastName}`.trim() || row.names || row.gmail,
        firstName,
        lastName,
        login: parsed.login || "",
        email: (row.gmail || "").trim().toLowerCase(),
        password: parsed.password || "",
        image: parsed.image || null,
        role:
          (row.gmail || "").trim().toLowerCase() === ADMIN_EMAIL ||
          parsed.role === "admin"
            ? "admin"
            : "user",
        provider: parsed.provider || "credentials",
        grade,
        bio,
        teachSkills: Array.isArray(parsed.teachSkills) ? parsed.teachSkills : [],
        learnSkills: Array.isArray(parsed.learnSkills) ? parsed.learnSkills : [],
        xp: typeof parsed.xp === "number" ? parsed.xp : 100,
        streak: Math.max(0, Math.floor(Number(parsed.streak) || 0)),
        lastActiveDate:
          typeof parsed.lastActiveDate === "string"
            ? parsed.lastActiveDate
            : "",
        streakFreeze: Math.max(0, Math.floor(Number(parsed.streakFreeze) || 0)),
        completedQuests: normalizeCompletedQuests(parsed.completedQuests),
        rating: typeof parsed.rating === "number" ? parsed.rating : 5.0,
        ratingCount: typeof parsed.ratingCount === "number" ? parsed.ratingCount : 0,
        lessonsGiven:
          typeof parsed.lessonsGiven === "number" ? parsed.lessonsGiven : 0,
        avatarColor: parsed.avatarColor || "emerald",
        isBanned: Boolean(parsed.isBanned),
        needsOnboarding: Boolean(parsed.needsOnboarding),
        createdAt: parsed.createdAt || new Date().toISOString(),
      },
    };
  }

  // Fallback for raw MockAPI rows { id, gmail, names, sms }
  const nameParts = String(row.names || "User").trim().split(/\s+/);
  const firstName = nameParts[0] || "User";
  const lastName = nameParts.slice(1).join(" ");
  return {
    kind: "user",
    data: {
      id: String(row.id),
      name: String(row.names || row.gmail || "User").trim(),
      firstName,
      lastName,
      login: "",
      email: String(row.gmail || `user_${row.id}@eduswap.uz`)
        .trim()
        .toLowerCase(),
      password: "",
      image: null,
      role: "user",
      provider: "credentials",
      grade: '10-"A"',
      bio: typeof row.sms === "string" ? row.sms : "",
      teachSkills: ["Matematika"],
      learnSkills: ["Ingliz tili"],
      xp: 100,
      streak: 0,
      lastActiveDate: "",
      streakFreeze: 0,
      completedQuests: { date: "", ids: [] },
      rating: 5.0,
      ratingCount: 0,
      lessonsGiven: 0,
      avatarColor: "emerald",
      isBanned: false,
      needsOnboarding: false,
      createdAt: new Date().toISOString(),
    },
  };
}

// ---------- Initial seed data (only posted once if MockAPI is empty) ----------

function initialSeedUsers() {
  return [
    {
      firstName: "Azizbek",
      lastName: "Rahimov",
      email: "azizbek.demo@eduswap.uz",
      password: "demo123",
      role: "user",
      provider: "credentials",
      grade: '10-"A"',
      bio: "Matematika va IT fanlariga qiziqaman. Ingliz tilini kuchaytirish uchun mentor izlayapman.",
      teachSkills: ["Matematika", "Dasturlash / IT"],
      learnSkills: ["Ingliz tili", "Fizika"],
      xp: 250,
      rating: 4.9,
      ratingCount: 4,
      lessonsGiven: 4,
      avatarColor: "emerald",
      image: null,
      isBanned: false,
      needsOnboarding: false,
      createdAt: "2026-11-10T08:30:00.000Z",
    },
    {
      firstName: "Madina",
      lastName: "Rustamova",
      email: "madina@eduswap.uz",
      password: "123456",
      role: "user",
      provider: "credentials",
      grade: '10-"B"',
      bio: "IELTS 7.5 sohibasi. Ingliz tili grammatikasi va Speaking bo'yicha yordam bera olaman.",
      teachSkills: ["Ingliz tili", "Tarix"],
      learnSkills: ["Matematika", "Dasturlash / IT"],
      xp: 740,
      rating: 4.8,
      ratingCount: 11,
      lessonsGiven: 12,
      avatarColor: "cyan",
      image: null,
      isBanned: false,
      needsOnboarding: false,
      createdAt: "2026-11-12T09:15:00.000Z",
    },
    {
      firstName: "Jasur",
      lastName: "Toshmatov",
      email: "jasur@eduswap.uz",
      password: "123456",
      role: "user",
      provider: "credentials",
      grade: '11-"B"',
      bio: "Fizika va Kimyo fanlaridan laboratoriya hamda test masalalarini birga yechamiz.",
      teachSkills: ["Fizika", "Kimyo"],
      learnSkills: ["Dasturlash / IT", "Ingliz tili"],
      xp: 560,
      rating: 4.7,
      ratingCount: 8,
      lessonsGiven: 9,
      avatarColor: "amber",
      image: null,
      isBanned: false,
      needsOnboarding: false,
      createdAt: "2026-11-15T11:00:00.000Z",
    },
    {
      firstName: "Timur",
      lastName: "Sokolov",
      email: "timur@eduswap.uz",
      password: "123456",
      role: "user",
      provider: "credentials",
      grade: '10-"A"',
      bio: "Помогаю с физикой, математикой и подготовкой к олимпиадам. Изучаю веб-разработку.",
      teachSkills: ["Fizika", "Matematika"],
      learnSkills: ["Dasturlash / IT", "Ingliz tili"],
      xp: 410,
      rating: 4.8,
      ratingCount: 6,
      lessonsGiven: 6,
      avatarColor: "sky",
      image: null,
      isBanned: false,
      needsOnboarding: false,
      createdAt: "2026-11-20T10:45:00.000Z",
    },
    {
      firstName: "Sevinch",
      lastName: "Alimova",
      email: "sevinch@eduswap.uz",
      password: "123456",
      role: "user",
      provider: "credentials",
      grade: '9-"B"',
      bio: "Frontend va Web dizayn asoslarini o'rgataman. Kimyo fanidan tayyorlanmoqchiman.",
      teachSkills: ["Dasturlash / IT", "Ingliz tili"],
      learnSkills: ["Kimyo", "Matematika"],
      xp: 350,
      rating: 4.9,
      ratingCount: 5,
      lessonsGiven: 5,
      avatarColor: "teal",
      image: null,
      isBanned: false,
      needsOnboarding: false,
      createdAt: "2026-11-18T14:20:00.000Z",
    },
  ];
}

let seedPromise = null;

async function seedMockApiIfEmpty() {
  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    try {
      const checkRows = await apiGetAll();
      if (checkRows.length > 0) return;

      const seedUsers = initialSeedUsers();
      const createdUsers = [];
      for (const u of seedUsers) {
        const created = await apiPost(serializeUser(u));
        createdUsers.push(parseMockRecord(created).data);
      }

      const azizbek = createdUsers.find(
        (u) => u.email === "azizbek.demo@eduswap.uz"
      );
      const madina = createdUsers.find((u) => u.email === "madina@eduswap.uz");
      const jasur = createdUsers.find((u) => u.email === "jasur@eduswap.uz");

      if (azizbek && madina) {
        const swapRes = await apiPost(
          serializeSwap({
            studentId: azizbek.id,
            mentorId: madina.id,
            subject: "Ingliz tili",
            topic: "Conditionals (If clauses) va Speaking mashqi",
            timeAndPlace: "Bugun, 15:30 • 204-xona",
            note: "Ertaga nazorat ishi bor, 2-3-turlarini tushuntirib bera olasizmi?",
            status: "accepted",
            rating: null,
            feedback: "",
            createdAt: "2026-12-01T10:00:00.000Z",
          })
        );
        const swap = parseMockRecord(swapRes).data;

        await apiPost(
          serializeMessage({
            swapId: swap.id,
            senderId: azizbek.id,
            senderName: "Azizbek Rahimov",
            text: "Salom Madina! Bugun 15:30 da 204-xonada ko'rishamizmi?",
            createdAt: "2026-12-01T10:05:00.000Z",
          })
        );
        await apiPost(
          serializeMessage({
            swapId: swap.id,
            senderId: madina.id,
            senderName: "Madina Rustamova",
            text: "Albatta Azizbek! Daftaringizni olib keling, tayyorlanamiz.",
            createdAt: "2026-12-01T10:08:00.000Z",
          })
        );
      }

      if (azizbek && jasur) {
        await apiPost(
          serializeSwap({
            studentId: azizbek.id,
            mentorId: jasur.id,
            subject: "Fizika",
            topic: "Nyuton qonunlari va dinamika masalalari",
            timeAndPlace: "Ertaga, 14:00 • Kutubxona",
            note: "3 ta murakkab masala bor edi.",
            status: "pending",
            rating: null,
            feedback: "",
            createdAt: "2026-12-02T09:00:00.000Z",
          })
        );
      }
    } catch (err) {
      console.error("Seed MockAPI error:", err);
      throw err;
    } finally {
      seedPromise = null;
    }
  })();
  return seedPromise;
}

// ---------- Load full normalized DB directly from MockAPI ----------

export async function loadDb() {
  let rows = await apiGetAll();
  if (rows.length === 0) {
    await seedMockApiIfEmpty();
    rows = await apiGetAll();
  }

  const db = {
    users: [],
    swaps: [],
    messages: [],
    notifications: [],
  };

  const seenIds = new Set();
  const seenEmails = new Set();

  for (const row of rows) {
    if (!row || !row.id || seenIds.has(String(row.id))) continue;
    seenIds.add(String(row.id));

    const parsed = parseMockRecord(row);
    if (!parsed) continue;
    if (parsed.kind === "user") {
      const emailKey = (parsed.data.email || "").toLowerCase();
      if (emailKey && seenEmails.has(emailKey)) continue;
      if (emailKey) seenEmails.add(emailKey);
      db.users.push(parsed.data);
    } else if (parsed.kind === "swap") db.swaps.push(parsed.data);
    else if (parsed.kind === "message") db.messages.push(parsed.data);
    else if (parsed.kind === "notification") db.notifications.push(parsed.data);
  }

  return db;
}

// ---------- Serializers (public shape) ----------

export function publicUser(user) {
  if (!user) return null;
  const { password: _password, ...rest } = user;
  const name =
    rest.name || `${rest.firstName || ""} ${rest.lastName || ""}`.trim();
  const isBanned = Boolean(rest.isBanned || rest.banned);
  return {
    ...clone(rest),
    id: rest.id,
    name,
    firstName: rest.firstName || "",
    lastName: rest.lastName || "",
    login: rest.login || "",
    email: rest.email || "",
    image: rest.image || null,
    avatarUrl: rest.image || null,
    isBanned,
    banned: isBanned,
    needsOnboarding: Boolean(rest.needsOnboarding),
    teachSkills: Array.isArray(rest.teachSkills) ? rest.teachSkills : [],
    learnSkills: Array.isArray(rest.learnSkills) ? rest.learnSkills : [],
  };
}

export function publicSwap(swap) {
  if (!swap) return null;
  return {
    ...clone(swap),
    id: swap.id,
    studentId: swap.studentId,
    requesterId: swap.studentId,
    timeAndPlace: swap.timeAndPlace,
    proposedTime: swap.timeAndPlace,
  };
}

export function publicMessage(message) {
  if (!message) return null;
  return {
    ...clone(message),
    id: message.id,
    senderId: message.senderId,
    userId: message.senderId,
  };
}

// ---------- Session helpers (cookie only, no localStorage) ----------

export function getSessionUserId() {
  if (!isClient()) return null;
  try {
    const match = document.cookie
      .split("; ")
      .find((row) => row.startsWith(`${SESSION_COOKIE}=`));
    return match ? decodeURIComponent(match.split("=")[1]) : null;
  } catch {
    return null;
  }
}

export function setSessionUserId(userId) {
  if (!isClient()) return;
  try {
    if (userId) {
      document.cookie = `${SESSION_COOKIE}=${encodeURIComponent(userId)}; path=/; max-age=2592000; SameSite=Lax`;
    } else {
      document.cookie = `${SESSION_COOKIE}=; path=/; max-age=0; SameSite=Lax`;
    }
  } catch {
    // ignore cookie errors
  }
}

export function clearSession() {
  setSessionUserId(null);
}

export async function getSessionUser() {
  const uidValue = getSessionUserId();
  if (!uidValue) return null;
  const db = await loadDb();
  const user = db.users.find((u) => u.id === uidValue);
  if (!user || user.isBanned || user.banned) {
    clearSession();
    return null;
  }
  return publicUser(user);
}

// ---------- Notifications ----------

export async function listNotifications(userId) {
  if (!userId) return [];
  const db = await loadDb();
  return db.notifications
    .filter((n) => n.userId === userId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export const getNotifications = listNotifications;

export async function getUnreadNotificationCount(userId) {
  if (!userId) return 0;
  const list = await listNotifications(userId);
  return list.filter((n) => !n.read).length;
}

export async function markNotificationRead(id) {
  if (!id) return;
  const db = await loadDb();
  const item = db.notifications.find((n) => n.id === id);
  if (!item) return;
  item.read = true;
  await apiPut(id, serializeNotification(item));
  emitDbUpdated();
}

export async function markAllNotificationsRead(userId) {
  if (!userId) return;
  const db = await loadDb();
  const unread = db.notifications.filter((n) => n.userId === userId && !n.read);
  await Promise.all(
    unread.map((n) => apiPut(n.id, serializeNotification({ ...n, read: true })))
  );
  emitDbUpdated();
}

export async function deleteNotification(id) {
  if (!id) return;
  await apiDelete(id);
  emitDbUpdated();
}

export async function clearNotifications(userId) {
  if (!userId) return;
  const db = await loadDb();
  const owned = db.notifications.filter((n) => n.userId === userId);
  await Promise.all(owned.map((n) => apiDelete(n.id)));
  emitDbUpdated();
}

export async function notifyUser(data = {}) {
  if (!data.userId) return null;
  const entry = {
    userId: data.userId,
    type: data.type || "info",
    title: data.title || "",
    body: data.body || "",
    swapId: data.swapId || null,
    actorId: data.actorId || null,
    tab: data.tab || "swaps",
    read: false,
    createdAt: new Date().toISOString(),
  };
  const created = await apiPost(serializeNotification(entry));
  emitDbUpdated();
  return parseMockRecord(created).data;
}

// ---------- Users ----------

export async function listUsers({ includeBanned = false, sortByXp = false } = {}) {
  const db = await loadDb();
  let list = db.users.map(publicUser);
  if (!includeBanned) list = list.filter((u) => !u.isBanned);
  if (sortByXp) list.sort((a, b) => (b.xp || 0) - (a.xp || 0));
  return list;
}

export async function getUserById(id, { includeBanned = false } = {}) {
  const db = await loadDb();
  const user = db.users.find((u) => u.id === id);
  if (!user) return null;
  if (!includeBanned && (user.isBanned || user.banned)) return null;
  return publicUser(user);
}

export async function createUser(data = {}) {
  const firstName = (data.firstName || "").trim();
  const lastName = (data.lastName || "").trim();
  const grade = (data.grade || "").trim();
  const teachSkills = Array.isArray(data.teachSkills) ? data.teachSkills : [];
  const learnSkills = Array.isArray(data.learnSkills) ? data.learnSkills : [];

  if (!firstName || !grade) {
    throw new Error("Ism va sinf majburiy maydonlardir");
  }
  if (teachSkills.length === 0 || learnSkills.length === 0) {
    throw new Error("Kamida bitta biladigan va bitta o'rganmoqchi fanni tanlang");
  }

  const email = (data.email || `user_${Date.now()}@eduswap.uz`)
    .trim()
    .toLowerCase();
  const user = {
    name: `${firstName} ${lastName}`.trim(),
    firstName,
    lastName,
    login: data.login || "",
    email,
    password: data.password || "",
    image: data.image || null,
    role: data.role === "admin" ? "admin" : "user",
    provider: data.provider || "credentials",
    grade,
    bio:
      (data.bio || "").trim() ||
      `${grade} sinf o'quvchisi. Bilim almashishga va yangi do'stlar orttirishga tayyorman!`,
    teachSkills,
    learnSkills,
    xp: typeof data.xp === "number" ? data.xp : 100,
    rating: 5.0,
    ratingCount: 0,
    lessonsGiven: 0,
    avatarColor: data.avatarColor || randomAvatarColor(),
    isBanned: false,
    needsOnboarding: Boolean(data.needsOnboarding),
    createdAt: new Date().toISOString(),
  };

  const created = await apiPost(serializeUser(user));
  emitDbUpdated();
  return publicUser(parseMockRecord(created).data);
}

export async function updateUser(id, patch = {}) {
  if (!id) throw new Error("Foydalanuvchi ID si ko'rsatilmagan");
  const db = await loadDb();
  const user = db.users.find((u) => u.id === id);
  if (!user) throw new Error("Foydalanuvchi topilmadi");

  if (typeof patch.grade === "string" && patch.grade.trim()) {
    user.grade = patch.grade.trim();
  }
  if (typeof patch.bio === "string") user.bio = patch.bio.trim();
  if (typeof patch.needsOnboarding === "boolean") {
    user.needsOnboarding = patch.needsOnboarding;
  }
  if (Array.isArray(patch.teachSkills)) user.teachSkills = patch.teachSkills;
  if (Array.isArray(patch.learnSkills)) user.learnSkills = patch.learnSkills;
  if (typeof patch.xpDelta === "number") {
    user.xp = Math.max(0, (user.xp || 0) + patch.xpDelta);
  }
  if (typeof patch.firstName === "string" && patch.firstName.trim()) {
    user.firstName = patch.firstName.trim();
  }
  if (typeof patch.lastName === "string") {
    user.lastName = patch.lastName.trim();
  }
  if (patch.image !== undefined) {
    user.image = patch.image || null;
  } else if (patch.avatarUrl !== undefined) {
    user.image = patch.avatarUrl || null;
  }
  user.name =
    `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.name;

  const updated = await apiPut(id, serializeUser(user));
  emitDbUpdated();
  return publicUser(parseMockRecord(updated).data);
}

export async function deleteUser(id) {
  if (!id) throw new Error("ID ko'rsatilmagan");
  const db = await loadDb();
  const user = db.users.find((u) => u.id === id);
  if (!user) throw new Error("Foydalanuvchi topilmadi");

  const removedSwapIds = db.swaps
    .filter((s) => s.studentId === id || s.mentorId === id)
    .map((s) => s.id);

  const msgDeletes = db.messages
    .filter((m) => m.senderId === id || removedSwapIds.includes(m.swapId))
    .map((m) => apiDelete(m.id));
  const swapDeletes = removedSwapIds.map((sid) => apiDelete(sid));
  const notifDeletes = db.notifications
    .filter((n) => n.userId === id || n.actorId === id)
    .map((n) => apiDelete(n.id));

  await Promise.all([...msgDeletes, ...swapDeletes, ...notifDeletes]);
  await apiDelete(id);

  if (getSessionUserId() === id) clearSession();
  emitDbUpdated();
  return { success: true };
}

// ---------- Auth (login / register / Google) ----------

export async function login(identifier, password) {
  const idf = (identifier || "").trim();
  if (!idf || !password) throw new Error("Login/Email va parolni kiriting");
  const db = await loadDb();
  const user = db.users.find(
    (u) =>
      u.password === password &&
      (u.email === idf.toLowerCase() ||
        (u.login && u.login.toLowerCase() === idf.toLowerCase()))
  );
  if (!user) throw new Error("Login/Email yoki parol noto'g'ri");
  if (user.isBanned || user.banned) {
    throw new Error(
      "Sizning akkauntingiz administrator tomonidan bloklangan"
    );
  }
  setSessionUserId(user.id);
  return publicUser(user);
}

export async function register(data = {}) {
  const email = (data.email || "").trim().toLowerCase();
  const password = data.password || "";
  const firstName = (data.firstName || "").trim();
  const lastName = (data.lastName || "").trim();
  const grade = (data.grade || "").trim();
  const teachSkills = Array.isArray(data.teachSkills) ? data.teachSkills : [];
  const learnSkills = Array.isArray(data.learnSkills) ? data.learnSkills : [];

  if (!email || !password || !firstName || !grade) {
    throw new Error("Barcha majburiy maydonlarni to'ldiring");
  }
  if (password.length < 4) {
    throw new Error("Parol kamida 4 ta belgidan iborat bo'lishi kerak");
  }
  if (teachSkills.length === 0 || learnSkills.length === 0) {
    throw new Error("Kamida bitta biladigan va bitta o'rganmoqchi fanni tanlang");
  }

  const db = await loadDb();
  if (db.users.some((u) => u.email === email)) {
    throw new Error("Bu email manzili bilan akkaunt allaqachon mavjud");
  }

  const user = await createUser({
    ...data,
    email,
    password,
    firstName,
    lastName,
    grade,
    bio: (data.bio || "").trim(),
    teachSkills,
    learnSkills,
    provider: "credentials",
  });
  setSessionUserId(user.id);
  return user;
}

export async function googleLogin(profile = {}) {
  const email = (profile.email || "").trim().toLowerCase();
  if (!email) throw new Error("Google akkaunt emaili topilmadi");
  const db = await loadDb();
  const existing = db.users.find((u) => u.email === email);
  if (existing) {
    if (existing.isBanned || existing.banned) {
      throw new Error(
        "Sizning akkauntingiz administrator tomonidan bloklangan"
      );
    }
    const targetRole = email === ADMIN_EMAIL ? "admin" : "user";
    if (existing.role !== targetRole) {
      existing.role = targetRole;
      await apiPut(existing.id, serializeUser(existing));
      emitDbUpdated();
    }
    setSessionUserId(existing.id);
    return publicUser(existing);
  }

  const fallbackName = email.split("@")[0] || "Google";
  const firstName = profile.firstName || profile.given_name || fallbackName;
  const lastName = profile.lastName || profile.family_name || "";
  const created = await apiPost(
    serializeUser({
      name: profile.name || `${firstName} ${lastName}`.trim(),
      firstName,
      lastName,
      email,
      password: "",
      image: profile.image || profile.avatarUrl || null,
      role: email === ADMIN_EMAIL ? "admin" : "user",
      provider: "google",
      grade: "",
      bio: "",
      teachSkills: [],
      learnSkills: [],
      xp: 100,
      rating: 5.0,
      ratingCount: 0,
      lessonsGiven: 0,
      avatarColor: randomAvatarColor(),
      isBanned: false,
      needsOnboarding: true,
      createdAt: new Date().toISOString(),
    })
  );
  const user = publicUser(parseMockRecord(created).data);
  setSessionUserId(user.id);
  emitDbUpdated();
  return user;
}

// ---------- Swaps ----------

export async function listSwaps({ userId, status } = {}) {
  const db = await loadDb();
  let list = db.swaps.map(publicSwap);
  if (userId) {
    list = list.filter((s) => s.studentId === userId || s.mentorId === userId);
  }
  if (status) list = list.filter((s) => s.status === status);
  list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return list;
}

export async function createSwap(data = {}) {
  const studentId = data.studentId || data.requesterId;
  const mentorId = data.mentorId;
  const subject = (data.subject || "").trim();
  const topic = (data.topic || "").trim();
  const timeAndPlace = (data.timeAndPlace || data.proposedTime || "").trim();

  if (!studentId || !mentorId || !subject || !topic || !timeAndPlace) {
    throw new Error("Barcha swap maydonlarini to'ldiring");
  }
  if (studentId === mentorId) {
    throw new Error("O'zingizga swap so'rovi yubora olmaysiz");
  }

  const db = await loadDb();
  const student = db.users.find((u) => u.id === studentId);
  const mentor = db.users.find((u) => u.id === mentorId);
  if (!student || !mentor) throw new Error("Foydalanuvchi topilmadi");

  const swapRes = await apiPost(
    serializeSwap({
      studentId,
      mentorId,
      subject,
      topic,
      timeAndPlace,
      note: (data.note || "").trim(),
      status: "pending",
      rating: null,
      feedback: "",
      createdAt: new Date().toISOString(),
    })
  );
  const swap = parseMockRecord(swapRes).data;

  await notifyUser({
    userId: mentorId,
    actorId: studentId,
    type: "swap_request",
    swapId: swap.id,
    tab: "swaps",
    title: `${student.firstName} dars so'radi`,
    body: `${subject} • ${topic} (${timeAndPlace})`,
  });

  emitDbUpdated();
  return publicSwap(swap);
}

export async function updateSwap(id, patch = {}) {
  if (!id) throw new Error("Swap ID ko'rsatilmagan");
  const db = await loadDb();
  const swap = db.swaps.find((s) => s.id === id);
  if (!swap) throw new Error("Swap topilmadi");

  const prevStatus = swap.status;
  if (patch.status) swap.status = patch.status;
  if (patch.feedback !== undefined) swap.feedback = String(patch.feedback || "");
  if (patch.rating !== undefined && patch.rating !== null) {
    const ratingVal = Number(patch.rating);
    if (!Number.isNaN(ratingVal)) {
      swap.rating = Math.min(5, Math.max(1, ratingVal));
    }
  }

  let awardedXp = 0;
  let updatedMentor = null;
  const mentor = db.users.find((u) => u.id === swap.mentorId);
  const student = db.users.find((u) => u.id === swap.studentId);

  if (prevStatus !== "completed" && swap.status === "completed" && mentor) {
    awardedXp = 50;
    mentor.xp = (mentor.xp || 0) + awardedXp;
    mentor.lessonsGiven = (mentor.lessonsGiven || 0) + 1;

    if (typeof swap.rating === "number") {
      const prevCount = mentor.ratingCount || 0;
      const prevRating = mentor.rating || 5;
      const nextCount = prevCount + 1;
      mentor.rating = Number(
        ((prevRating * prevCount + swap.rating) / nextCount).toFixed(2)
      );
      mentor.ratingCount = nextCount;
    }

    const updatedMentorRes = await apiPut(mentor.id, serializeUser(mentor));
    updatedMentor = publicUser(parseMockRecord(updatedMentorRes).data);
  }

  const updatedSwapRes = await apiPut(id, serializeSwap(swap));
  const updatedSwap = parseMockRecord(updatedSwapRes).data;

  if (prevStatus !== swap.status) {
    if (swap.status === "accepted" && student && mentor) {
      await notifyUser({
        userId: student.id,
        actorId: mentor.id,
        type: "swap_accepted",
        swapId: swap.id,
        tab: "swaps",
        title: `${mentor.firstName} so'rovni qabul qildi`,
        body: `${swap.subject} • ${swap.timeAndPlace}`,
      });
    } else if (swap.status === "rejected" && student && mentor) {
      await notifyUser({
        userId: student.id,
        actorId: mentor.id,
        type: "swap_rejected",
        swapId: swap.id,
        tab: "swaps",
        title: `${mentor.firstName} so'rovni rad etdi`,
        body: `${swap.subject} • ${swap.topic}`,
      });
    } else if (swap.status === "completed" && mentor && student) {
      await notifyUser({
        userId: mentor.id,
        actorId: student.id,
        type: "swap_completed",
        swapId: swap.id,
        tab: "swaps",
        title: `${student.firstName} darsni yakunladi (+50 XP)`,
        body: swap.rating
          ? `${swap.subject} • ${swap.rating}★ baho`
          : swap.subject,
      });
    }
  }

  emitDbUpdated();
  return {
    swap: publicSwap(updatedSwap),
    awardedXp,
    mentor: updatedMentor,
  };
}

export async function deleteSwap(id) {
  if (!id) throw new Error("Swap ID ko'rsatilmagan");
  const db = await loadDb();
  const swap = db.swaps.find((s) => s.id === id);
  if (!swap) throw new Error("Swap topilmadi");

  const msgDeletes = db.messages
    .filter((m) => m.swapId === id)
    .map((m) => apiDelete(m.id));
  await Promise.all(msgDeletes);
  await apiDelete(id);
  emitDbUpdated();
  return { success: true };
}

// ---------- Messages ----------

export async function listMessages(swapId) {
  if (!swapId) return [];
  const db = await loadDb();
  return db.messages
    .filter((m) => m.swapId === swapId)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
    .map(publicMessage);
}

export async function createMessage(data = {}) {
  const swapId = data.swapId;
  const senderId = data.senderId || data.userId;
  const text = (data.text || "").trim();
  if (!swapId || !senderId || !text) {
    throw new Error("Xabar matnini kiriting");
  }

  const db = await loadDb();
  const sender = db.users.find((u) => u.id === senderId);
  const swap = db.swaps.find((s) => s.id === swapId);

  const created = await apiPost(
    serializeMessage({
      swapId,
      senderId,
      senderName:
        data.senderName ||
        (sender ? `${sender.firstName} ${sender.lastName}`.trim() : "Foydalanuvchi"),
      text,
      createdAt: new Date().toISOString(),
    })
  );
  const message = parseMockRecord(created).data;

  if (swap) {
    const recipientId =
      swap.studentId === senderId ? swap.mentorId : swap.studentId;
    if (recipientId && recipientId !== senderId) {
      await notifyUser({
        userId: recipientId,
        actorId: senderId,
        type: "message",
        swapId: swap.id,
        tab: "swaps",
        title: `${sender?.firstName || "Foydalanuvchi"} xabar yozdi`,
        body: text.length > 80 ? `${text.slice(0, 77)}...` : text,
      });
    }
  }

  emitDbUpdated();
  return publicMessage(message);
}

export async function deleteMessage(id) {
  if (!id) throw new Error("Message ID ko'rsatilmagan");
  await apiDelete(id);
  emitDbUpdated();
  return { success: true };
}

// ---------- Admin ----------

async function assertAdmin(db, adminId) {
  const admin = db.users.find((u) => u.id === adminId);
  if (!admin || admin.role !== "admin") {
    throw new Error("Admin huquqi talab qilinadi");
  }
}

export async function getAdminData(adminId) {
  const db = await loadDb();
  await assertAdmin(db, adminId);

  const totalUsers = db.users.length;
  const bannedUsers = db.users.filter((u) => u.isBanned).length;
  const totalSwaps = db.swaps.length;
  const completedSwaps = db.swaps.filter((s) => s.status === "completed").length;
  const pendingSwaps = db.swaps.filter((s) => s.status === "pending").length;
  const totalXp = db.users.reduce((acc, u) => acc + (u.xp || 0), 0);

  return {
    stats: {
      totalUsers,
      bannedUsers,
      totalSwaps,
      completedSwaps,
      pendingSwaps,
      totalXp,
    },
    users: db.users.map(publicUser),
    swaps: db.swaps
      .slice()
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map(publicSwap),
  };
}

export async function adminUserAction({
  adminId,
  targetUserId,
  action,
  xpAmount,
  role,
} = {}) {
  const db = await loadDb();
  await assertAdmin(db, adminId);
  const target = db.users.find((u) => u.id === targetUserId);
  if (!target) throw new Error("Foydalanuvchi topilmadi");

  if (action === "ban") target.isBanned = true;
  else if (action === "unban") target.isBanned = false;
  else if (action === "addXp" || action === "bonusXp") {
    const amount = Number(xpAmount || 0);
    target.xp = Math.max(0, (target.xp || 0) + amount);
  } else if (action === "setRole") {
    target.role = role === "admin" ? "admin" : "user";
  } else {
    throw new Error("Noma'lum admin amali");
  }

  const updated = await apiPut(target.id, serializeUser(target));
  emitDbUpdated();
  return publicUser(parseMockRecord(updated).data);
}

export async function adjustUserXp(userId, delta, { notify = false } = {}) {
  if (!userId || typeof delta !== "number" || delta === 0) return null;
  const db = await loadDb();
  const target = db.users.find((u) => u.id === userId);
  if (!target) return null;
  target.xp = Math.max(0, (target.xp || 0) + delta);
  const updated = await apiPut(target.id, serializeUser(target));

  if (notify) {
    await notifyUser({
      userId: target.id,
      type: delta > 0 ? "xp_bonus" : "xp_adjust",
      tab: "feed",
      title:
        delta > 0
          ? `+${delta} XP qo'shildi`
          : `${delta} XP ayirildi`,
      body: `Jami XP: ${target.xp}`,
    });
  }

  emitDbUpdated();
  return publicUser(parseMockRecord(updated).data);
}

export async function adminDeleteUser(adminId, userId) {
  const db = await loadDb();
  await assertAdmin(db, adminId);
  return deleteUser(userId);
}

export async function adminDeleteSwap(adminId, swapId) {
  const db = await loadDb();
  await assertAdmin(db, adminId);
  return deleteSwap(swapId);
}

// ---------- Focus Streak + Daily Quests ----------
// Progress mutations run through a small promise queue so two quests that
// complete at almost the same moment never overwrite each other's XP.

let progressQueue = Promise.resolve();

function enqueueProgress(task) {
  const run = progressQueue.then(task, task);
  progressQueue = run.catch(() => {});
  return run;
}

async function persistUserRecord(user) {
  const updated = await apiPut(user.id, serializeUser(user));
  emitDbUpdated();
  return publicUser(parseMockRecord(updated).data);
}

// Called when a signed-in user opens the app: rolls the day over, advances the
// streak, resets daily quests when the date changed and persists the result.
export async function syncUserProgress(userId) {
  if (!userId) return null;
  return enqueueProgress(async () => {
    const db = await loadDb();
    const user = db.users.find((u) => u.id === userId);
    if (!user) return null;
    const rollover = applyDailyRollover(user);
    if (!rollover.changed) {
      return { user: publicUser(user), ...rollover };
    }
    const updatedUser = await persistUserRecord(user);
    return { user: updatedUser, ...rollover };
  });
}

// Marks a daily quest as completed (once per calendar day) and awards its XP.
export async function completeQuest(userId, questId) {
  const quest = getQuestById(questId);
  if (!userId || !quest) return { completed: false, user: null, quest: null };
  return enqueueProgress(async () => {
    const db = await loadDb();
    const user = db.users.find((u) => u.id === userId);
    if (!user) return { completed: false, user: null, quest: null };

    // Roll the day over first so yesterday's completions never block today's.
    const rollover = applyDailyRollover(user);
    const completed = normalizeCompletedQuests(user.completedQuests);
    if (completed.ids.includes(questId)) {
      const updatedUser = rollover.changed
        ? await persistUserRecord(user)
        : publicUser(user);
      return {
        completed: false,
        alreadyDone: true,
        user: updatedUser,
        quest: { id: quest.id, xp: quest.xp },
        rollover,
      };
    }

    user.completedQuests = {
      date: completed.date,
      ids: [...completed.ids, questId],
    };
    user.xp = Math.max(0, Math.floor(Number(user.xp) || 0)) + quest.xp;

    const updatedUser = await persistUserRecord(user);
    return {
      completed: true,
      alreadyDone: false,
      user: updatedUser,
      quest: { id: quest.id, xp: quest.xp },
      rollover,
    };
  });
}

// Buys one day of Streak Freeze for FREEZE_COST_XP (100 XP).
export async function purchaseStreakFreeze(userId) {
  if (!userId) throw new Error("USER_NOT_FOUND");
  return enqueueProgress(async () => {
    const db = await loadDb();
    const user = db.users.find((u) => u.id === userId);
    if (!user) throw new Error("USER_NOT_FOUND");

    const rollover = applyDailyRollover(user);
    const xp = Math.max(0, Math.floor(Number(user.xp) || 0));
    if (xp < FREEZE_COST_XP) {
      if (rollover.changed) await persistUserRecord(user);
      throw new Error("INSUFFICIENT_XP");
    }

    user.xp = xp - FREEZE_COST_XP;
    user.streakFreeze =
      Math.max(0, Math.floor(Number(user.streakFreeze) || 0)) + 1;

    const updatedUser = await persistUserRecord(user);
    return { user: updatedUser, rollover };
  });
}

// Daily quest definitions are shared with the UI from one place.
export { DAILY_QUESTS, FREEZE_COST_XP };

// ---------- Combined initial load ----------

export async function loadInitialData() {
  const db = await loadDb();
  const uidValue = getSessionUserId();
  const sessionUser = uidValue
    ? db.users.find((u) => u.id === uidValue)
    : null;
  const activeUser =
    sessionUser && !sessionUser.isBanned && !sessionUser.banned
      ? publicUser(sessionUser)
      : null;

  return {
    users: db.users.filter((u) => !u.isBanned).map(publicUser),
    swaps: db.swaps
      .slice()
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map(publicSwap),
    currentUser: activeUser,
  };
}
