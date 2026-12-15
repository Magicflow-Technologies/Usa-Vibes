"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { translations, type Lang, type TranslationKey } from "@/lib/i18n";

export type ThemeMode = "light" | "dark";

interface AppPreferencesContextValue {
  theme: ThemeMode;
  setTheme: (next: ThemeMode) => void;
  toggleTheme: () => void;
  lang: Lang;
  setLang: (next: Lang) => void;
  toggleLang: () => void;
  t: (key: TranslationKey) => string;
}

const AppPreferencesContext = createContext<AppPreferencesContextValue | null>(null);

export function AppPreferencesProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>("light");
  const [lang, setLangState] = useState<Lang>("es");

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem("tienda_theme") as ThemeMode | null;
      const savedLang = localStorage.getItem("tienda_lang") as Lang | null;
      if (savedTheme === "dark" || savedTheme === "light") {
        setThemeState(savedTheme);
        document.documentElement.classList.toggle("dark", savedTheme === "dark");
      } else {
        document.documentElement.classList.remove("dark");
      }
      if (savedLang === "en" || savedLang === "es") {
        setLangState(savedLang);
        document.documentElement.lang = savedLang;
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  function setTheme(next: ThemeMode) {
    setThemeState(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    try {
      localStorage.setItem("tienda_theme", next);
    } catch {
      // Ignore
    }
  }

  function toggleTheme() {
    setTheme(theme === "light" ? "dark" : "light");
  }

  function setLang(next: Lang) {
    setLangState(next);
    document.documentElement.lang = next;
    try {
      localStorage.setItem("tienda_lang", next);
    } catch {
      // Ignore
    }
  }

  function toggleLang() {
    setLang(lang === "es" ? "en" : "es");
  }

  function t(key: TranslationKey): string {
    return translations[lang][key];
  }

  return (
    <AppPreferencesContext.Provider
      value={{ theme, setTheme, toggleTheme, lang, setLang, toggleLang, t }}
    >
      {children}
    </AppPreferencesContext.Provider>
  );
}

export function useAppPreferences() {
  const ctx = useContext(AppPreferencesContext);
  if (!ctx) {
    throw new Error("useAppPreferences must be used within AppPreferencesProvider");
  }
  return ctx;
}
