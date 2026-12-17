// Pure helpers for the Focus Streak (ketma-ketlik) + Daily Quests system.
// All dates use the user's local calendar day formatted as YYYY-MM-DD so the
// streak rolls over at the user's local midnight.

export const FREEZE_COST_XP = 100;

// Daily quests, refreshed every calendar day. The reward XP is stored here so
// the UI and the data layer always agree on the amounts.
export const DAILY_QUESTS = [
  { id: "view_post", xp: 15 },
  { id: "ask_or_chat", xp: 25 },
  { id: "call_or_help", xp: 50 },
];

export function getDateKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isValidDateKey(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function dateKeyToUtc(key) {
  const [year, month, day] = key.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

// Whole calendar days from `fromKey` to `toKey` (positive when toKey is later).
export function daysBetweenKeys(fromKey, toKey) {
  if (!isValidDateKey(fromKey) || !isValidDateKey(toKey)) return 0;
  return Math.round((dateKeyToUtc(toKey) - dateKeyToUtc(fromKey)) / 86400000);
}

// Shape stored inside the user record:
// { date: "YYYY-MM-DD", ids: ["view_post", ...] }
export function normalizeCompletedQuests(value) {
  if (!value || typeof value !== "object") return { date: "", ids: [] };
  const validIds = DAILY_QUESTS.map((quest) => quest.id);
  const ids = Array.isArray(value.ids)
    ? value.ids.filter((id) => validIds.includes(id))
    : [];
  return {
    date: isValidDateKey(value.date) ? value.date : "",
    ids: Array.from(new Set(ids)),
  };
}

// Completed quest ids for the given day (empty list on a new day).
export function getQuestState(user, today = getDateKey()) {
  const completed = normalizeCompletedQuests(user?.completedQuests);
  if (completed.date !== today) return { date: today, ids: [] };
  return { date: today, ids: completed.ids };
}

export function getQuestById(id) {
  return DAILY_QUESTS.find((quest) => quest.id === id) || null;
}

// Applies the daily rollover to a user object in place:
// - resets completedQuests when the calendar day changes;
// - advances the streak when the user is active on a new day;
// - consumes Streak Freeze days for missed days when they cover the gap,
//   otherwise restarts the streak from 1.
// Returns what changed so callers can persist and/or report it.
export function applyDailyRollover(user, today = getDateKey()) {
  if (!user || typeof user !== "object" || !today) {
    return { changed: false, freezeUsed: 0, freezeSaved: false, streakIncreased: false };
  }

  const snapshot = (u) =>
    JSON.stringify({
      streak: u.streak,
      lastActiveDate: u.lastActiveDate,
      streakFreeze: u.streakFreeze,
      completedQuests: u.completedQuests,
    });
  const before = snapshot(user);

  let streak = Math.max(0, Math.floor(Number(user.streak) || 0));
  let freeze = Math.max(0, Math.floor(Number(user.streakFreeze) || 0));
  const last = isValidDateKey(user.lastActiveDate) ? user.lastActiveDate : "";
  let freezeUsed = 0;
  let freezeSaved = false;
  let streakIncreased = false;

  const completed = normalizeCompletedQuests(user.completedQuests);
  if (completed.date !== today) {
    user.completedQuests = { date: today, ids: [] };
  } else {
    user.completedQuests = completed;
  }

  if (last !== today) {
    if (!last) {
      // First ever active day.
      streak = 1;
      streakIncreased = true;
    } else {
      const diff = daysBetweenKeys(last, today);
      if (diff === 1) {
        // Active yesterday -> streak grows by one.
        streak = Math.max(1, streak) + 1;
        streakIncreased = true;
      } else if (diff > 1) {
        // Missed one or more days.
        const missed = diff - 1;
        if (streak > 0 && freeze >= missed) {
          freeze -= missed;
          freezeUsed = missed;
          freezeSaved = true;
          streak += 1;
          streakIncreased = true;
        } else {
          streak = 1;
          streakIncreased = true;
        }
      } else {
        // Same day or device clock moved backwards: never punish the streak.
        streak = Math.max(1, streak);
      }
    }
    user.lastActiveDate = today;
  } else if (streak < 1) {
    // Already marked active today but streak was never initialised.
    streak = 1;
    streakIncreased = true;
  }

  user.streak = streak;
  user.streakFreeze = freeze;

  return {
    changed: before !== snapshot(user),
    freezeUsed,
    freezeSaved,
    streakIncreased,
  };
}
