"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

export type Locale = "es" | "en";

export function ThemeLangControls({
  locale,
  onLocaleChange,
}: {
  locale: Locale;
  onLocaleChange: (next: Locale) => void;
}) {
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains("dark"));
  }, []);

  function toggleTheme() {
    const nextDark = !isDark;
    setIsDark(nextDark);
    document.documentElement.classList.toggle("dark", nextDark);
    try {
      localStorage.setItem("cotizaflow-theme", nextDark ? "dark" : "light");
    } catch {
      // ignore storage errors in restricted contexts
    }
  }

  return (
    <div className="flex items-center gap-2">
      <fieldset
        className="inline-flex rounded-lg border border-zinc-200 bg-white p-0.5 text-xs dark:border-zinc-800 dark:bg-zinc-900"
        aria-label="Language switch"
      >
        <button
          type="button"
          onClick={() => onLocaleChange("es")}
          className={`rounded-md px-2 py-1 font-medium transition ${
            locale === "es"
              ? "bg-indigo-600 text-white"
              : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          }`}
        >
          ES
        </button>
        <button
          type="button"
          onClick={() => onLocaleChange("en")}
          className={`rounded-md px-2 py-1 font-medium transition ${
            locale === "en"
              ? "bg-indigo-600 text-white"
              : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          }`}
        >
          EN
        </button>
      </fieldset>
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
      >
        {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>
    </div>
  );
}
