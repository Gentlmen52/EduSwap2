import { AVATAR_COLORS } from "@/lib/constants";

// Fully client-side data layer. Replaces the old MongoDB/Mongoose API routes
// (/api/users, /api/swaps, /api/messages, /api/custom-auth, /api/admin) with a
// localStorage-backed store seeded from the former server seed data.
//
// Keys kept stable so an existing signed-in browser keeps its session:
//   DB_KEY      -> { users, swaps, messages } (users keep their password here;
//                  it is stripped by publicUser() before reaching the UI)
//   SESSION_KEY -> current user id (legacy key used before this rewrite)

export const DB_KEY = "eduswap_client_db_v1";
export const SESSION_KEY = "eduswap_current_user_id";

function seedData() {
  return {
    users: [
      {
        id: "u_kbexruz",
        login: "KBexruz",
        name: "Bexruz K.",
        firstName: "Bexruz",
        lastName: "K.",
        email: "kbexruz@eduswap.uz",
        password: "12345678",
        role: "admin",
        provider: "credentials",
        grade: "Admin",
        bio: "EduSwap Super Admin. Platforma va maktab bilim almashish tizimi boshqaruvchisi.",
        teachSkills: ["Dasturlash / IT", "Matematika"],
        learnSkills: ["Ingliz tili"],
        xp: 1500,
        rating: 5.0,
        ratingCount: 18,
        lessonsGiven: 22,
        avatarColor: "indigo",
        image: null,
        isBanned: false,
        needsOnboarding: false,
        createdAt: "2026-11-01T08:00:00.000Z",
      },
      {
        id: "u_demo_user",
        login: "azizbek_demo",
        name: "Azizbek Rahimov",
        firstName: "Azizbek",
        lastName: "Rahimov",
        email: "azizbek.demo@eduswap.uz",
        password: "demo123",
        role: "user",
        provider: "test",
        isTestAccount: true,
        grade: '9-"A"',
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
        id: "u_demo_admin",
        login: "demo_admin",
        name: "Demo Admin",
        firstName: "Demo",
        lastName: "Admin",
        email: "admin@eduswap.uz",
        password: "admin123",
        role: "admin",
        provider: "test",
        isTestAccount: true,
        grade: "Admin",
        bio: "Sinov rejimidagi Admin akkaunti.",
        teachSkills: ["Matematika"],
        learnSkills: ["Ingliz tili"],
        xp: 1200,
        rating: 5.0,
        ratingCount: 10,
        lessonsGiven: 12,
        avatarColor: "indigo",
        image: null,
        isBanned: false,
        needsOnboarding: false,
        createdAt: "2026-11-02T08:00:00.000Z",
      },
      {
        id: "u1",
        name: "Madina Rustamova",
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
        id: "u2",
        name: "Jasur Toshmatov",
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
        id: "u3",
        name: "Timur Sokolov",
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
        id: "u4",
        name: "Sevinch Alimova",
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
    ],
    swaps: [
      {
        id: "sw1",
        studentId: "u_demo_user",
        mentorId: "u1",
        subject: "Ingliz tili",
        topic: "Conditionals (If clauses) va Speaking mashqi",
        timeAndPlace: "Katta tanaffusda, 204-xona",
        note: "Mixed conditionals mavzusida qiynalyapman.",
        status: "accepted",
        rating: null,
        review: null,
        xpAwarded: 0,
        createdAt: "2026-12-02T09:00:00.000Z",
        updatedAt: "2026-12-02T10:15:00.000Z",
      },
      {
        id: "sw2",
        studentId: "u4",
        mentorId: "u2",
        subject: "Kimyo",
        topic: "Oksidlanish-qaytarilish reaksiyalari",
        timeAndPlace: "3-tanaffus, Kimyo kabineti",
        note: "Elektron balans usulini ko'rsatib bera olasizmi?",
        status: "completed",
        rating: 5,
        review: "Juda zo'r va tushunarli tushuntirdi!",
        xpAwarded: 50,
        createdAt: "2026-12-01T11:20:00.000Z",
        updatedAt: "2026-12-01T15:00:00.000Z",
      },
      {
        id: "sw3",
        studentId: "u3",
        mentorId: "u4",
        subject: "Dasturlash / IT",
        topic: "React и основы Tailwind CSS",
        timeAndPlace: "После уроков, кабинет информатики (15:00)",
        note: "Хочу научиться верстать карточки и адаптивные сетки.",
        status: "accepted",
        rating: null,
        review: null,
        xpAwarded: 0,
        createdAt: "2026-12-02T12:00:00.000Z",
        updatedAt: "2026-12-02T13:00:00.000Z",
      },
    ],
    messages: [
      {
        id: "m1",
        swapId: "sw1",
        senderId: "u_demo_user",
        senderName: "Azizbek Rahimov",
        text: "Salom Madina! Katta tanaffusda 204-xonada ko'rishsak bo'ladimi?",
        createdAt: "2026-12-02T10:16:00.000Z",
      },
      {
        id: "m2",
        swapId: "sw1",
        senderId: "u1",
        senderName: "Madina Rustamova",
        text: "Salom Azizbek! Ha albatta, men daftar va misollarni olib boraman.",
        createdAt: "2026-12-02T10:18:00.000Z",
      },
      {
        id: "m3",
        swapId: "sw3",
        senderId: "u3",
        senderName: "Timur Sokolov",
        text: "Привет Севинч! В 15:00 в кабинете информатики удобно?",
        createdAt: "2026-12-02T13:05:00.000Z",
      },
    ],
  };
}

const isClient = () => typeof window !== "undefined";

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function uid(prefix = "id") {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeDb(parsed) {
  return {
    users: Array.isArray(parsed?.users) ? parsed.users : [],
    swaps: Array.isArray(parsed?.swaps) ? parsed.swaps : [],
    messages: Array.isArray(parsed?.messages) ? parsed.messages : [],
  };
}

// Seeds on first use and persists the seed, so data survives refresh.
// Never throws on the server (returns an in-memory seed clone).
export function loadDb() {
  if (!isClient()) return seedData();
  try {
    const raw = window.localStorage.getItem(DB_KEY);
    if (!raw) {
      const seeded = seedData();
      saveDb(seeded);
      return clone(seeded);
    }
    return normalizeDb(JSON.parse(raw));
  } catch {
    const seeded = seedData();
    try {
      saveDb(seeded);
    } catch {
      // storage unavailable (private mode / quota) - fall back to memory clone
    }
    return clone(seeded);
  }
}

export function saveDb(db) {
  if (!isClient()) return;
  try {
    window.localStorage.setItem(DB_KEY, JSON.stringify(normalizeDb(db)));
    window.dispatchEvent(new Event("eduswap-db-updated"));
  } catch {
    // storage unavailable - in-memory state in components still works this session
  }
}

// Runs mutator(db), persists, and returns mutator's result.
function mutate(mutator) {
  const db = loadDb();
  const result = mutator(db);
  saveDb(db);
  return result;
}

export function resetClientDb() {
  if (!isClient()) return seedData();
  window.localStorage.removeItem(DB_KEY);
  clearSession();
  const seeded = seedData();
  saveDb(seeded);
  return clone(seeded);
}

export const ensureClientDb = loadDb;

// ---------- Serializers (same public shape the old API returned) ----------

export function publicUser(user) {
  if (!user) return null;
  const { password: _password, ...rest } = user;
  const name = rest.name || `${rest.firstName || ""} ${rest.lastName || ""}`.trim();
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
  return message ? clone(message) : null;
}

function findUser(db, id) {
  return db.users.find((u) => u.id === id) || null;
}

function assertAdmin(db, adminId) {
  const admin = findUser(db, adminId);
  if (!admin || admin.role !== "admin" || admin.isBanned || admin.banned) {
    throw new Error("Ruxsat berilmadi. Faqat administratorlar uchun.");
  }
  return admin;
}

function randomAvatarColor() {
  const keys = Object.keys(AVATAR_COLORS);
  return keys[Math.floor(Math.random() * keys.length)] || "emerald";
}

// ---------- Session ----------

export function getSessionUserId() {
  if (!isClient()) return null;
  try {
    return window.localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export function setSessionUserId(userId) {
  if (!isClient()) return;
  try {
    if (userId) window.localStorage.setItem(SESSION_KEY, userId);
    else window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore storage errors
  }
}

export const setSession = setSessionUserId;

export function clearSession() {
  setSessionUserId(null);
}

export const logout = clearSession;

// Returns the signed-in user, or null (clearing a stale/banned session).
export function getSessionUser() {
  const userId = getSessionUserId();
  if (!userId) return null;
  const user = findUser(loadDb(), userId);
  if (!user || user.isBanned || user.banned) {
    clearSession();
    return null;
  }
  return publicUser(user);
}

// ---------- Users ----------

export function listUsers({ includeBanned = false, sortByXp = false } = {}) {
  const db = loadDb();
  let users = db.users.slice();
  if (!includeBanned) users = users.filter((u) => !u.isBanned && !u.banned);
  if (sortByXp) users.sort((a, b) => (b.xp || 0) - (a.xp || 0));
  return users.map(publicUser);
}

export const getUsers = listUsers;

export function getUserById(id, { includeBanned = false } = {}) {
  if (!id) return null;
  const user = findUser(loadDb(), id);
  if (!user) return null;
  if (!includeBanned && (user.isBanned || user.banned)) return null;
  return publicUser(user);
}

export function createUser(data = {}) {
  const firstName = (data.firstName || "").trim();
  const lastName = (data.lastName || "").trim();
  const grade = (data.grade || "").trim();
  const teachSkills = Array.isArray(data.teachSkills) ? data.teachSkills : [];
  const learnSkills = Array.isArray(data.learnSkills) ? data.learnSkills : [];

  if (!firstName || !lastName || !grade) {
    throw new Error("Ism, familiya va sinf majburiy maydonlardir");
  }
  if (teachSkills.length === 0 || learnSkills.length === 0) {
    throw new Error("Kamida bitta biladigan va bitta o'rganmoqchi fanni tanlang");
  }

  const email = (data.email || `user_${Date.now()}@eduswap.uz`).trim().toLowerCase();
  const user = {
    id: uid("u"),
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
  mutate((db) => db.users.push(user));
  return publicUser(user);
}

export function updateUser(id, patch = {}) {
  if (!id) throw new Error("Foydalanuvchi ID si ko'rsatilmagan");
  return mutate((db) => {
    const user = findUser(db, id);
    if (!user) throw new Error("Foydalanuvchi topilmadi");
    if (typeof patch.grade === "string" && patch.grade.trim()) user.grade = patch.grade.trim();
    if (typeof patch.bio === "string") user.bio = patch.bio.trim();
    if (typeof patch.needsOnboarding === "boolean") user.needsOnboarding = patch.needsOnboarding;
    if (Array.isArray(patch.teachSkills)) user.teachSkills = patch.teachSkills;
    if (Array.isArray(patch.learnSkills)) user.learnSkills = patch.learnSkills;
    if (typeof patch.xpDelta === "number") user.xp = Math.max(0, (user.xp || 0) + patch.xpDelta);
    if (typeof patch.firstName === "string" && patch.firstName.trim()) user.firstName = patch.firstName.trim();
    if (typeof patch.lastName === "string" && patch.lastName.trim()) user.lastName = patch.lastName.trim();
    user.name = `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.name;
    return publicUser(user);
  });
}

export function deleteUser(id) {
  if (!id) throw new Error("ID ko'rsatilmagan");
  mutate((db) => {
    const index = db.users.findIndex((u) => u.id === id);
    if (index === -1) throw new Error("Foydalanuvchi topilmadi");
    db.users.splice(index, 1);
    const removedSwapIds = db.swaps
      .filter((s) => s.studentId === id || s.mentorId === id)
      .map((s) => s.id);
    db.swaps = db.swaps.filter((s) => s.studentId !== id && s.mentorId !== id);
    db.messages = db.messages.filter(
      (m) => m.senderId !== id && !removedSwapIds.includes(m.swapId)
    );
  });
  if (getSessionUserId() === id) clearSession();
  return { success: true };
}

// ---------- Mock auth (login / register / demo / Google) ----------

export function login(identifier, password) {
  const idf = (identifier || "").trim();
  if (!idf || !password) throw new Error("Login/Email va parolni kiriting");
  const db = loadDb();
  const user = db.users.find(
    (u) =>
      u.password === password &&
      (u.email === idf.toLowerCase() || u.login === idf)
  );
  if (!user) throw new Error("Login/Email yoki parol noto'g'ri");
  if (user.isBanned || user.banned) {
    throw new Error("Sizning akkauntingiz administrator tomonidan bloklangan");
  }
  setSessionUserId(user.id);
  return publicUser(user);
}

export function register(data = {}) {
  const email = (data.email || "").trim().toLowerCase();
  const password = data.password || "";
  const firstName = (data.firstName || "").trim();
  const lastName = (data.lastName || "").trim();
  const grade = (data.grade || "").trim();
  const teachSkills = Array.isArray(data.teachSkills) ? data.teachSkills : [];
  const learnSkills = Array.isArray(data.learnSkills) ? data.learnSkills : [];

  if (!email || !password || !firstName || !lastName || !grade) {
    throw new Error("Barcha majburiy maydonlarni to'ldiring");
  }
  if (password.length < 4) {
    throw new Error("Parol kamida 4 ta belgidan iborat bo'lishi kerak");
  }
  if (teachSkills.length === 0 || learnSkills.length === 0) {
    throw new Error("Kamida bitta biladigan va bitta o'rganmoqchi fanni tanlang");
  }
  if (loadDb().users.some((u) => u.email === email)) {
    throw new Error("Bu email manzili bilan akkaunt allaqachon mavjud");
  }

  const user = createUser({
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

// Demo quick-login, mirrors the old custom-auth "test" action.
export function testLogin(testType) {
  const targetEmail =
    testType === "admin" ? "admin@eduswap.uz" : "azizbek.demo@eduswap.uz";
  const user = loadDb().users.find((u) => u.email === targetEmail);
  if (!user) throw new Error("Sinov akkaunti topilmadi");
  if (user.isBanned || user.banned) {
    throw new Error("Sizning akkauntingiz administrator tomonidan bloklangan");
  }
  setSessionUserId(user.id);
  return publicUser(user);
}

// Google sign-in upsert: creates a local account on first sign-in and reuses
// it afterwards. Works both with a real Google profile (OAuth via Google
// Identity Services) and with the built-in demo fallback profile.
export function googleLogin(profile = {}) {
  const email = (profile.email || "google.demo@eduswap.uz").trim().toLowerCase();
  const db = loadDb();
  const existing = db.users.find((u) => u.email === email);
  if (existing) {
    if (existing.isBanned || existing.banned) {
      throw new Error("Sizning akkauntingiz administrator tomonidan bloklangan");
    }
    setSessionUserId(existing.id);
    return publicUser(existing);
  }
  const firstName = profile.firstName || "Google";
  const lastName = profile.lastName || "Demo";
  const user = mutate((rawDb) => {
    const created = {
      id: uid("u"),
      name: profile.name || `${firstName} ${lastName}`.trim(),
      firstName,
      lastName,
      email,
      password: "",
      image: profile.image || profile.avatarUrl || null,
      role: "user",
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
    };
    rawDb.users.push(created);
    return created;
  });
  setSessionUserId(user.id);
  return publicUser(user);
}

// Backwards-compatible alias used by older demo code paths.
export const mockGoogleLogin = googleLogin;

// ---------- Swaps ----------

export function listSwaps({ userId, status } = {}) {
  let swaps = loadDb().swaps.slice();
  if (userId) {
    swaps = swaps.filter((s) => s.studentId === userId || s.mentorId === userId);
  }
  if (status) swaps = swaps.filter((s) => s.status === status);
  swaps.sort(
    (a, b) =>
      new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0)
  );
  return swaps.map(publicSwap);
}

export const getSwaps = listSwaps;

export function createSwap(data = {}) {
  const studentId = data.studentId || data.requesterId;
  const mentorId = data.mentorId;
  const subject = (data.subject || "").trim();
  const topic = (data.topic || "").trim();
  const timeAndPlace = (data.timeAndPlace || data.proposedTime || "").trim();
  const note = (data.note || "").trim();

  if (!studentId || !mentorId || !subject || !timeAndPlace) {
    throw new Error("Barcha majburiy maydonlarni to'ldiring");
  }
  if (studentId === mentorId) {
    throw new Error("O'zingizga so'rov yubora olmaysiz");
  }

  const now = new Date().toISOString();
  return mutate((db) => {
    if (!findUser(db, studentId) || !findUser(db, mentorId)) {
      throw new Error("Foydalanuvchi yoki mentor topilmadi");
    }
    const swap = {
      id: uid("sw"),
      studentId,
      mentorId,
      subject,
      topic: topic || subject,
      timeAndPlace,
      note,
      status: "pending",
      rating: null,
      review: null,
      xpAwarded: 0,
      createdAt: now,
      updatedAt: now,
    };
    db.swaps.unshift(swap);
    return publicSwap(swap);
  });
}

// patch: { status, rating?, review? } - mirrors PUT /api/swaps,
// including the one-time +50 XP / rating award to the mentor on completion.
export function updateSwap(id, patch = {}) {
  const { status, rating, review } = patch;
  const allowed = ["pending", "accepted", "completed", "rejected"];
  if (!id || !status || !allowed.includes(status)) {
    throw new Error(!id || !status ? "So'rov ID si va yangi holat talab qilinadi" : "Noto'g'ri status qiymati");
  }
  const now = new Date().toISOString();
  return mutate((db) => {
    const swap = db.swaps.find((s) => s.id === id);
    if (!swap) throw new Error("Dars so'rovi topilmadi");

    const wasCompleted = swap.status === "completed";
    const parsedRating =
      typeof rating === "number" && rating >= 1 && rating <= 5 ? rating : swap.rating;

    swap.status = status;
    swap.rating = parsedRating;
    if (typeof review === "string") swap.review = review.trim();
    if (status === "completed" && !wasCompleted) swap.xpAwarded = 50;
    swap.updatedAt = now;

    let mentor = null;
    if (status === "completed" && !wasCompleted) {
      const mentorUser = findUser(db, swap.mentorId);
      if (mentorUser) {
        const prevCount = mentorUser.ratingCount || 0;
        const prevRating = mentorUser.rating || 5.0;
        const givenRating = parsedRating || 5;
        const newCount = prevCount + 1;
        mentorUser.rating =
          prevCount === 0
            ? givenRating
            : Number(((prevRating * prevCount + givenRating) / newCount).toFixed(1));
        mentorUser.ratingCount = newCount;
        mentorUser.xp = (mentorUser.xp || 0) + 50;
        mentorUser.lessonsGiven = (mentorUser.lessonsGiven || 0) + 1;
        mentor = publicUser(mentorUser);
      }
    }
    return { swap: publicSwap(swap), mentor };
  });
}

export const updateSwapStatus = (id, status, extra = {}) =>
  updateSwap(id, { ...extra, status });

export function deleteSwap(id) {
  if (!id) throw new Error("ID ko'rsatilmagan");
  mutate((db) => {
    const index = db.swaps.findIndex((s) => s.id === id);
    if (index === -1) throw new Error("So'rov topilmadi");
    db.swaps.splice(index, 1);
    db.messages = db.messages.filter((m) => m.swapId !== id);
  });
  return { success: true };
}

// ---------- Messages ----------

export function listMessages(swapId) {
  return loadDb()
    .messages.filter((m) => !swapId || m.swapId === swapId)
    .slice()
    .sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0))
    .map(publicMessage);
}

export const getMessages = listMessages;

export function createMessage(data = {}) {
  const { swapId, senderId, text } = data;
  if (!swapId || !senderId || !(text || "").trim()) {
    throw new Error("Xabar matni, swapId va senderId majburiy");
  }
  return mutate((db) => {
    if (!db.swaps.some((s) => s.id === swapId)) {
      throw new Error("Bog'langan dars so'rovi topilmadi");
    }
    const sender = findUser(db, senderId);
    const message = {
      id: uid("m"),
      swapId,
      senderId,
      senderName: data.senderName || sender?.name || "",
      text: text.trim(),
      createdAt: new Date().toISOString(),
    };
    db.messages.push(message);
    return publicMessage(message);
  });
}

export function deleteMessage(id) {
  if (!id) throw new Error("Xabar ID si ko'rsatilmagan");
  mutate((db) => {
    const index = db.messages.findIndex((m) => m.id === id);
    if (index === -1) throw new Error("Xabar topilmadi");
    db.messages.splice(index, 1);
  });
  return { success: true };
}

// ---------- Admin ----------

export function getAdminData(adminId) {
  const db = loadDb();
  assertAdmin(db, adminId);
  const users = db.users.slice().sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  const swaps = db.swaps.slice().sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  return {
    stats: {
      totalUsers: users.length,
      bannedUsers: users.filter((u) => u.isBanned || u.banned).length,
      totalSwaps: swaps.length,
      completedSwaps: swaps.filter((s) => s.status === "completed").length,
      totalMessages: db.messages.length,
      totalXp: users.reduce((sum, u) => sum + (u.xp || 0), 0),
    },
    users: users.map(publicUser),
    swaps: swaps.map(publicSwap),
  };
}

// action: 'ban' | 'unban' | 'bonusXp' | 'setRole'
export function adminUserAction({ adminId, targetUserId, action, xpAmount, role } = {}) {
  if (!adminId || !targetUserId || !action) {
    throw new Error("Majburiy parametrlar yetishmayapti");
  }
  return mutate((db) => {
    assertAdmin(db, adminId);
    const target = findUser(db, targetUserId);
    if (!target) throw new Error("Foydalanuvchi topilmadi");
    if (action === "ban") target.isBanned = true;
    else if (action === "unban") target.isBanned = false;
    else if (action === "bonusXp") {
      target.xp = Math.max(0, (target.xp || 0) + (Number(xpAmount) || 50));
    } else if (action === "setRole" && (role === "admin" || role === "user")) {
      target.role = role;
    }
    return publicUser(target);
  });
}

export function adminDeleteUser(adminId, userId) {
  const db = loadDb();
  assertAdmin(db, adminId);
  if (userId === adminId) throw new Error("O'chirish mumkin emas");
  return deleteUser(userId);
}

export function adminDeleteSwap(adminId, swapId) {
  assertAdmin(loadDb(), adminId);
  return deleteSwap(swapId);
}

// ---------- Convenience for the app shell ----------

export function loadInitialData() {
  return {
    users: listUsers(),
    swaps: listSwaps(),
    currentUser: getSessionUser(),
  };
}

const clientDb = {
  DB_KEY,
  SESSION_KEY,
  loadDb,
  saveDb,
  resetClientDb,
  ensureClientDb,
  publicUser,
  publicSwap,
  publicMessage,
  getSessionUser,
  getSessionUserId,
  setSessionUserId,
  setSession,
  clearSession,
  logout,
  listUsers,
  getUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
  login,
  register,
  testLogin,
  mockGoogleLogin,
  googleLogin,
  listSwaps,
  getSwaps,
  createSwap,
  updateSwap,
  updateSwapStatus,
  deleteSwap,
  listMessages,
  getMessages,
  createMessage,
  deleteMessage,
  getAdminData,
  adminUserAction,
  adminDeleteUser,
  adminDeleteSwap,
  loadInitialData,
};

export default clientDb;
