/**
 * The app captures the phones show (./appScreens), fetched and decoded ahead
 * of being presented, and the hand-off that lets the page change theme in
 * step with them (src/utils/useTheme.ts takes prepareTheme).
 */

/**
 * Captures that have been fetched and decoded, by URL. A phone presents a
 * capture only once it is in here, so it never slides in, or changes theme,
 * onto a screen that is still loading. A capture that fails is forgotten, so
 * a later request tries again.
 */
const prepared = new Map<string, Promise<boolean>>();
const ready = new Set<string>();

/** True once the capture can be painted without waiting. */
export function captureReady(src: string): boolean {
  return ready.has(src);
}

/** Resolves true once the capture is ready to paint, false if it could not be loaded. */
export function prepareCapture(src: string): Promise<boolean> {
  let pending = prepared.get(src);
  if (!pending) {
    const image = new Image();
    image.src = src;
    const decoded =
      typeof image.decode === 'function'
        ? image.decode()
        : new Promise<void>((resolve, reject) => {
            image.onload = () => resolve();
            image.onerror = () => reject(new Error('capture failed to load'));
          });
    pending = decoded.then(
      () => {
        ready.add(src);
        return true;
      },
      () => {
        prepared.delete(src);
        return false;
      },
    );
    prepared.set(src, pending);
  }
  return pending;
}

/** A phone on the page: asked to ready its screen for a theme, it answers when it has. */
type Presenter = (dark: boolean) => Promise<unknown>;

const presenters = new Set<Presenter>();

/** Returns the function that takes the presenter off again. */
export function addPresenter(presenter: Presenter): () => void {
  presenters.add(presenter);
  return () => {
    presenters.delete(presenter);
  };
}

/** Readies every phone on the page for a theme. The page waits on this, then changes, so the two change together. */
export function prepareTheme(dark: boolean): Promise<unknown> {
  return Promise.all([...presenters].map((presenter) => presenter(dark)));
}
