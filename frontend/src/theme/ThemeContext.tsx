import { createContext, useCallback, useContext, useEffect } from 'react';
import type { ReactNode } from 'react';

export type UiTheme = 'light';

interface ThemeContextValue {
  theme: UiTheme;
  isDark: false;
  setTheme: (theme: UiTheme) => void;
  toggleTheme: () => void;
}

const STORAGE_KEY = 'sdss.ui.theme';

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const noop = useCallback(() => {
    // SDSS uses a single light theme across all surfaces.
  }, []);

  useEffect(() => {
    document.documentElement.dataset.sdssTheme = 'light';
    document.documentElement.classList.remove('dark');
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors in restricted contexts.
    }
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme: 'light',
        isDark: false,
        setTheme: noop,
        toggleTheme: noop,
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
