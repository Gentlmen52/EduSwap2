export const SUBJECTS = [
  "Matematika",
  "Ingliz tili",
  "Dasturlash / IT",
  "Fizika",
  "Kimyo",
  "Tarix",
  "Biologiya",
  "Ona tili",
];

export const SUBJECT_LABELS = {
  uz: {
    Matematika: "Matematika",
    "Ingliz tili": "Ingliz tili",
    "Dasturlash / IT": "Dasturlash / IT",
    Fizika: "Fizika",
    Kimyo: "Kimyo",
    Tarix: "Tarix",
    Biologiya: "Biologiya",
    "Ona tili": "Ona tili",
  },
  ru: {
    Matematika: "Математика",
    "Ingliz tili": "Английский язык",
    "Dasturlash / IT": "Программирование / IT",
    Fizika: "Физика",
    Kimyo: "Химия",
    Tarix: "История",
    Biologiya: "Биология",
    "Ona tili": "Родной язык",
  },
};

export function translateSubject(subject, lang = "uz") {
  return SUBJECT_LABELS[lang]?.[subject] || subject;
}

export const GRADES = [
  '8-"A"',
  '8-"B"',
  '9-"A"',
  '9-"B"',
  '9-"V"',
  '10-"A"',
  '10-"B"',
  '11-"A"',
  '11-"B"',
  "1-kurs",
  "2-kurs",
];

export const AVATAR_COLORS = {
  emerald: "from-emerald-500 to-teal-600",
  cyan: "from-cyan-500 to-sky-600",
  amber: "from-amber-500 to-orange-600",
  teal: "from-teal-500 to-emerald-600",
  sky: "from-sky-500 to-indigo-600",
  indigo: "from-indigo-500 to-purple-600",
};

export function getRankInfo(xp = 0, lang = "uz") {
  const isRu = lang === "ru";
  if (xp >= 1000) {
    return {
      title: isRu ? "Легенда знаний" : "Bilim Afsonasi",
      min: 1000,
      next: null,
      badgeClass: "bg-amber-500/15 text-amber-500 dark:text-amber-300 border-amber-500/40",
      glowClass: "shadow-[0_0_20px_rgba(245,158,11,0.25)]",
    };
  }
  if (xp >= 500) {
    return {
      title: isRu ? "Школьный ментор" : "Maktab Mentori",
      min: 500,
      next: 1000,
      badgeClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/40",
      glowClass: "shadow-[0_0_15px_rgba(16,185,129,0.2)]",
    };
  }
  if (xp >= 200) {
    return {
      title: isRu ? "Активный помощник" : "Faol Yordamchi",
      min: 200,
      next: 500,
      badgeClass: "bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 border-cyan-500/40",
      glowClass: "",
    };
  }
  return {
    title: isRu ? "Новичок" : "Yangi boshlovchi",
    min: 0,
    next: 200,
    badgeClass: "bg-slate-200/80 text-slate-700 border-slate-300 dark:bg-zinc-800/80 dark:text-zinc-300 dark:border-zinc-700",
    glowClass: "",
  };
}

export function getInitials(firstName = "", lastName = "") {
  return `${(firstName[0] || "").toUpperCase()}${(lastName[0] || "").toUpperCase()}`;
}
