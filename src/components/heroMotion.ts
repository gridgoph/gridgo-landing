/**
 * When the hero's looping motion runs, kept apart from the components so
 * scripts/check-hero-phone.mjs can run it.
 */

/**
 * Whether the hero's looping motion runs: the animated map and the arrow.
 * Pause, reduced motion (both in `playing`), the hero being off screen and the
 * tab being hidden each stop all of it.
 */
export function heroMoving(hero: { playing: boolean; inView: boolean; pageVisible: boolean }): boolean {
  return hero.playing && hero.inView && hero.pageVisible;
}
