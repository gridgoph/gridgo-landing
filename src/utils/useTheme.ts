import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { paintTheme, resolveTheme } from './themeResolution';

/**
 * The site's light/dark toggle, shared by every route.
 *
 * The theme is a `dark` class on <html>. It is the visitor's saved choice (a
 * `theme` key in localStorage) or, until they make one, their system's light
 * or dark setting, followed as it changes. ./themeResolution decides and
 * paints; index.html runs the same code inline before first paint, so this
 * hook starts from a page that is already in the right theme.
 *
 * It lives here rather than inside App so that /support and /download honour
 * the reader's choice when they are opened directly.
 */
function storeTheme(dark: boolean) {
  try {
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  } catch {
    // The choice still applies for this visit; it just will not be remembered.
  }
}

/** How long a theme change waits for `beforeChange` before going ahead anyway: a slow image must not make the toggle feel dead. */
const THEME_WAIT_MS = 1200;

/**
 * `beforeChange` is for a page with something that must be ready for the new
 * theme, like the landing's phone and its screen capture: the change, whether
 * from the toggle or the system, waits for it so both happen together.
 */
export function useTheme(beforeChange?: (dark: boolean) => Promise<unknown>) {
  const [isDarkMode, setIsDarkMode] = useState(resolveTheme);
  // Counts requested changes, so a wait that was overtaken does not land late.
  const requests = useRef(0);

  // A layout effect, so the page takes the theme in the same frame as whatever React drew for it.
  useLayoutEffect(() => {
    paintTheme(isDarkMode);
  }, [isDarkMode]);

  const change = useCallback(
    (next: boolean) => {
      const request = ++requests.current;
      if (!beforeChange) {
        setIsDarkMode(next);
        return;
      }
      const giveUp = new Promise((resolve) => window.setTimeout(resolve, THEME_WAIT_MS));
      void Promise.race([beforeChange(next), giveUp])
        .catch(() => undefined)
        .then(() => {
          if (request === requests.current) setIsDarkMode(next);
        });
    },
    [beforeChange],
  );

  // With no saved choice the system setting decides, so follow it when it changes.
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const system = window.matchMedia('(prefers-color-scheme: light)');
    const follow = () => change(resolveTheme());
    system.addEventListener('change', follow);
    return () => system.removeEventListener('change', follow);
  }, [change]);

  const toggleDarkMode = useCallback(() => {
    const next = !isDarkMode;
    storeTheme(next);
    change(next);
  }, [isDarkMode, change]);

  return { isDarkMode, toggleDarkMode };
}
