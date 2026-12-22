"use client";

import React from "react";
import { Sun, Moon, Globe } from "lucide-react";
import { useAppPreferences } from "./AppPreferencesProvider";

interface ThemeLangToggleProps {
  compact?: boolean;
  onDarkHeader?: boolean;
}

export default function ThemeLangToggle({
  compact = false,
  onDarkHeader = false,
}: ThemeLangToggleProps) {
  const { theme, toggleTheme, lang, setLang, toggleLang, t } = useAppPreferences();

  const shellClass = onDarkHeader
    ? "bg-white/10 border-white/15 text-white"
    : "bg-white/85 dark:bg-white/10 border-[#E2DBD1] dark:border-white/15 text-[#141413] dark:text-[#F5F5F4]";

  return (
    <div className="inline-flex items-center gap-1 sm:gap-2">
      {/* Móvil (< sm): 1 solo botón táctil que alterna ES <-> EN (ahorra 44px en pantallas de 360px) */}
      <button
        type="button"
        onClick={toggleLang}
        aria-label="Cambiar idioma"
        className={`sm:hidden inline-flex items-center justify-center min-w-8 h-8 px-2 rounded-full border backdrop-blur-md text-[11px] font-bold uppercase transition-all active:scale-95 cursor-pointer ${shellClass}`}
      >
        {lang.toUpperCase()}
      </button>

      {/* Tablet / PC (sm+): selector doble ES | EN */}
      <div
        className={`hidden sm:inline-flex items-center rounded-full border p-0.5 backdrop-blur-md ${shellClass}`}
        role="group"
        aria-label="Language"
      >
        <Globe className="w-3.5 h-3.5 mx-1.5 opacity-70" />
        <button
          type="button"
          onClick={() => setLang("es")}
          className={`px-2 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
            lang === "es"
              ? onDarkHeader
                ? "bg-white text-[#141413]"
                : "bg-[#141413] text-white dark:bg-[#F59E0B] dark:text-[#090B12]"
              : "opacity-70 hover:opacity-100"
          }`}
        >
          ES
        </button>
        <button
          type="button"
          onClick={() => setLang("en")}
          className={`px-2 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
            lang === "en"
              ? onDarkHeader
                ? "bg-white text-[#141413]"
                : "bg-[#141413] text-white dark:bg-[#F59E0B] dark:text-[#090B12]"
              : "opacity-70 hover:opacity-100"
          }`}
        >
          EN
        </button>
      </div>

      {/* Botón Modo Claro / Oscuro */}
      <button
        type="button"
        onClick={toggleTheme}
        title={theme === "light" ? t("darkMode") : t("lightMode")}
        aria-label={theme === "light" ? t("darkMode") : t("lightMode")}
        className={`inline-flex items-center justify-center gap-1.5 min-w-8 h-8 sm:h-auto sm:px-3 sm:py-1.5 rounded-full border backdrop-blur-md text-[11px] font-semibold transition-all active:scale-95 cursor-pointer ${shellClass}`}
      >
        {theme === "light" ? (
          <>
            <Moon className="w-3.5 h-3.5 text-[#B45309]" />
            {!compact && <span className="hidden md:inline">{t("darkMode")}</span>}
          </>
        ) : (
          <>
            <Sun className="w-3.5 h-3.5 text-[#FBBF24]" />
            {!compact && <span className="hidden md:inline">{t("lightMode")}</span>}
          </>
        )}
      </button>
    </div>
  );
}
