// The .ts ending lets scripts/check-phone-engine.mjs run this file as it is, in Node.
import type { Home } from './journey.ts';

/**
 * The screens the phone can show, one for each home and theme: fetched when
 * asked for, handed to the GPU, and kept until the stage is let go.
 *
 * What a screen is made of is the stage's business (./stage.ts gives this the
 * three.js parts), so the rules here can be run without a GPU:
 * - a screen counts as ready only once it has been handed over whole;
 * - one that fails anywhere on the way is released there and then, not left
 *   for the end of the visit, and asking again starts afresh;
 * - nothing is kept, or left allocated, after dispose().
 */
export type Screens<T> = {
  get(home: Home, dark: boolean): T | undefined;
  /** Fetches and readies a screen. True once it can be drawn, false if it could not be; asking again tries again. */
  load(home: Home, dark: boolean): Promise<boolean>;
  dispose(): void;
};

export function createScreens<T>(parts: {
  /** Fetches a home's capture for a theme and makes a screen of it. */
  make(home: Home, dark: boolean): Promise<T>;
  /** Hands a screen to the GPU, so the first frame that shows it does not wait for it. */
  upload(screen: T): void;
  /** Lets go of whatever a screen holds. */
  release(screen: T): void;
}): Screens<T> {
  const ready = new Map<string, T>();
  const pending = new Map<string, Promise<boolean>>();
  let disposed = false;
  const key = (home: Home, dark: boolean) => `${home}|${dark ? 'dark' : 'light'}`;
  const release = (screen: T) => {
    try {
      parts.release(screen);
    } catch {
      // Letting go of one screen must not stop the rest being let go.
    }
  };

  return {
    get: (home, dark) => (disposed ? undefined : ready.get(key(home, dark))),
    load(home, dark) {
      const id = key(home, dark);
      if (disposed) return Promise.resolve(false);
      if (ready.has(id)) return Promise.resolve(true);
      let waiting = pending.get(id);
      if (!waiting) {
        waiting = parts
          .make(home, dark)
          .then((screen) => {
            // Made, but not yet kept anywhere: from here on it is released if anything stops it being kept.
            if (disposed) {
              release(screen);
              return false;
            }
            try {
              parts.upload(screen);
            } catch (error) {
              release(screen);
              throw error;
            }
            ready.set(id, screen);
            return true;
          })
          .catch(() => false)
          .finally(() => {
            // Forgotten either way: a screen that failed is fetched afresh the next time it is asked for.
            pending.delete(id);
          });
        pending.set(id, waiting);
      }
      return waiting;
    },
    dispose() {
      disposed = true;
      for (const screen of ready.values()) release(screen);
      ready.clear();
    },
  };
}
