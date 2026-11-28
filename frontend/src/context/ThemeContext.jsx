import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { DEFAULT_THEME, THEMES } from '../config/themes';

const ThemeContext = createContext({ theme: DEFAULT_THEME, setTheme: () => {} });
const STORAGE_KEY = 'dss_theme';

function readStoredTheme() {
  try {
    const t = localStorage.getItem(STORAGE_KEY);
    if (t && THEMES.some((x) => x.id === t)) return t;
  } catch {
    // storage unavailable
  }
  return DEFAULT_THEME;
}

/**
 * Applies the storefront theme as <html data-theme="...">.
 * `enabled` is false on the admin route so the dashboard keeps its own look.
 */
export function ThemeProvider({ enabled = true, children }) {
  const [theme, setThemeState] = useState(readStoredTheme);

  useEffect(() => {
    const root = document.documentElement;
    if (enabled) root.dataset.theme = theme;
    else delete root.dataset.theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    const def = THEMES.find((t) => t.id === theme);
    if (meta && def) meta.setAttribute('content', def.bg);
  }, [theme, enabled]);

  // Switch with a colour ripple that grows from the tapped swatch.
  const setTheme = useCallback((next, event) => {
    if (!THEMES.some((t) => t.id === next)) return;
    const apply = () => {
      setThemeState(next);
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // ignore
      }
    };
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!document.startViewTransition || !event || reduce) {
      apply();
      return;
    }
    const x = event.clientX ?? window.innerWidth / 2;
    const y = event.clientY ?? 0;
    const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    const t = document.startViewTransition(apply);
    t.ready
      .then(() => {
        document.documentElement.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
          { duration: 700, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)' }
        );
      })
      .catch(() => {});
  }, []);

  return <ThemeContext.Provider value={{ theme, setTheme, themes: THEMES }}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
