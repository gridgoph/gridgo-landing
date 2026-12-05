/**
 * The hero's rules for when things move and what the tour shows as selected,
 * kept apart from the components so scripts/check-hero-phone.mjs can run them.
 */

export type TourInput = {
  /** The step asked for: picked by the visitor or reached by the timer. */
  requested: number;
  /** The step whose capture the phone is presenting. */
  presented: number;
  /** False while the phone waits on its placeholder for a capture in the page's theme. */
  inTheme: boolean;
  /** The opener has revealed the hero. */
  revealed: boolean;
  /** The first capture has loaded. */
  firstLoaded: boolean;
  /** The hero is playing: not paused, and not held by reduced motion. */
  playing: boolean;
  /** Enough of the app screen is in view. */
  screenInView: boolean;
  /** The tab is the visible one. */
  pageVisible: boolean;
};

/**
 * `selected` is the step the phone really shows, so a rail button is never
 * marked as chosen over another step's screen. `pending` is a step that was
 * asked for and has not arrived. The step timer runs only over a screen the
 * visitor can actually see: loaded, in the page's theme, with nothing pending.
 */
export function tourState(tour: TourInput): { selected: number; pending: number | null; running: boolean } {
  const pending = tour.requested === tour.presented ? null : tour.requested;
  const running = tour.revealed && tour.firstLoaded && tour.playing && tour.screenInView && tour.pageVisible && tour.inTheme && pending === null;
  return { selected: tour.presented, pending, running };
}

/**
 * A step's capture could not be loaded: the request goes back to the step on
 * screen, and the step that failed is remembered so its button can say so. A
 * failed change of theme leaves the step as it is and marks nothing.
 */
export function afterFailedLoad(requested: number, presented: number): { requested: number; failed: number | null } {
  return { requested: presented, failed: requested === presented ? null : requested };
}

/**
 * Whether the hero's looping motion runs: the animated map, the arrow and the
 * wordmark's copies. Pause, reduced motion (both in `playing`), the hero being
 * off screen and the tab being hidden each stop all of it.
 */
export function heroMoving(hero: { playing: boolean; inView: boolean; pageVisible: boolean }): boolean {
  return hero.playing && hero.inView && hero.pageVisible;
}
