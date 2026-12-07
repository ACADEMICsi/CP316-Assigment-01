import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';

export type UiTheme = 'light' | 'dark';

interface ThemeContextValue {
  theme: UiTheme;
  isDark: boolean;
  setTheme: (theme: UiTheme) => void;
  toggleTheme: () => void;
}

const STORAGE_KEY = 'sdss.ui.theme';

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readInitialTheme(): UiTheme {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
  } catch {
    // Ignore storage access errors in restricted contexts.
  }
  return 'light';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<UiTheme>(readInitialTheme);

  const setTheme = useCallback((next: UiTheme) => {
    setThemeState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage persistence errors.
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: UiTheme = prev === 'dark' ? 'light' : 'dark';
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Ignore storage persistence errors.
      }
      return next;
    });
  }, []);

  useEffect(() => {
    document.documentElement.dataset.sdssTheme = theme;
  }, [theme]);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isDark: theme === 'dark',
        setTheme,
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return ctx;
}
