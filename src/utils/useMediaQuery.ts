import { useCallback, useSyncExternalStore } from 'react';

/** Whether a media query matches right now. False where there is no matchMedia. */
export function readMedia(query: string): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches;
}

/** Calls `onChange` whenever the answer changes. Returns the function that stops it. */
export function watchMedia(query: string, onChange: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => {};
  const media = window.matchMedia(query);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

/**
 * A media query, followed while the page is open: a visitor who turns on
 * reduced motion, or narrows the window, is answered without a reload.
 * (framer-motion's useReducedMotion reads the setting once, when the component
 * mounts, and keeps that answer.)
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback((onChange: () => void) => watchMedia(query, onChange), [query]);
  return useSyncExternalStore(
    subscribe,
    () => readMedia(query),
    () => false,
  );
}

export const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';
