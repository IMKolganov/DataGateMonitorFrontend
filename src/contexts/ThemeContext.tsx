import React, { useCallback, useEffect, useState } from "react";
import { newYearSeason, readDisabledSeason, saveDisabledSeason } from "./newYear";
import "../css/NewYear.css";
import type { Theme } from "./themeContext";
import { ThemeContext } from "./themeContext";

const THEME_STORAGE_KEY = "app-theme";

function getStoredTheme(): Theme {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    /* ignore */
  }
  return "dark";
}

function applyTheme(theme: Theme) {
  document.documentElement.setAttribute("data-theme", theme);
}

const initialTheme = getStoredTheme();
applyTheme(initialTheme);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(initialTheme);

  const [season, setSeason] = useState(() => newYearSeason(new Date()));
  const [disabledSeason, setDisabledSeason] = useState(readDisabledSeason);
  const newYear = season === null ? null : season !== disabledSeason;

  useEffect(() => {
    // Dashboards can stay open across the start or end of the season.
    const timer = window.setInterval(() => setSeason(newYearSeason(new Date())), 60000);
    return () => window.clearInterval(timer);
  }, []);

  const toggleNewYear = () => {
    if (!season) return;
    const disabled = newYear ? season : 0;
    setDisabledSeason(disabled);
    saveDisabledSeason(disabled);
  };

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const setTheme = useCallback((value: Theme) => {
    setThemeState(value);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, value);
    } catch {
      /* ignore */
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme, newYear, toggleNewYear }}>
      {children}
    </ThemeContext.Provider>
  );
}

export type { Theme } from "./themeContext";
