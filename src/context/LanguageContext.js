"use client";

import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { translations } from "@/lib/translations";

const LanguageContext = createContext(null);
const LANG_STORAGE_KEY = "eduswap_lang";

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState("uz");

  useEffect(() => {
    const saved = typeof window !== "undefined" ? localStorage.getItem(LANG_STORAGE_KEY) : null;
    if (saved === "uz" || saved === "ru") {
      setLangState(saved);
      document.documentElement.lang = saved;
    }
  }, []);

  const setLang = useCallback((nextLang) => {
    if (nextLang !== "uz" && nextLang !== "ru") return;
    setLangState(nextLang);
    if (typeof window !== "undefined") {
      localStorage.setItem(LANG_STORAGE_KEY, nextLang);
      document.documentElement.lang = nextLang;
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLang(lang === "uz" ? "ru" : "uz");
  }, [lang, setLang]);

  const t = translations[lang] || translations.uz;

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }
  return ctx;
}
