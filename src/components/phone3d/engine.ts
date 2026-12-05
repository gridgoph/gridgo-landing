// The .ts endings let scripts/check-hero-phone.mjs run this file as it is, in Node, against a stand-in stage.
import { approach, drift, flight, flightProgress, HERO_REST, heroPose, heroProgress, poolStrength, type Home, type Pose } from './journey.ts';
import type { Stage } from './stage.ts';

/**
 * The live phone on the page: where its one canvas sits, when a frame is
 * drawn, and when the canvas may stand in for a still.
 *
 * The canvas has two homes and is moved between them, never duplicated. In the
 * hero it sits in the page, inside the stage, so it scrolls with the section
 * and is cut off by it exactly as the old photograph was. From the Team
 * section on it sits in a fixed layer and is flown to the Beta slot with a CSS
 * transform; the picture is only redrawn when the phone itself turns.
 *
 * Three rules, each of which the check runs for real:
 * - The canvas is shown only once a frame has been drawn with the right
 *   screen for the page's theme. Until then, and whenever that screen is
 *   missing or fails to load, the still keeps its place. A failed screen is
 *   asked for again the next time it is needed. At no moment is a slot left
 *   with neither: a still gives way in the same step that puts the frame on
 *   the canvas, never on the strength of a screen having loaded, and a change
 *   of theme redraws the canvas in the same step or hides it.
 * - A frame is drawn only while the phone can be seen in a visible tab, and
 *   only when something changed or the phone is drifting. Nothing runs on a
 *   timer.
 * - If drawing fails or the GPU goes away, everything is let go and the page
 *   is back on its stills.
 *
 * There is no three.js in this file: drawing is ./stage.ts.
 */

/** Which stills the live phone is standing in for. */
export type Cover = {
  /** The canvas is in the hero, showing a frame with the right screen: the hero still is under it. */
  hero: boolean;
  /**
   * The live phone has the Beta slot: it is drawn there, or it is somewhere
   * on its flight and the slot is meant to be empty until it lands. The Beta
   * still stays out of the way.
   */
  beta: boolean;
};

export type EngineOptions = {
  stage: Stage;
  /** The hero's stage: the canvas fills it. */
  hero: HTMLElement;
  /** What cuts the hero's stage off: the hero section. */
  heroClip: HTMLElement;
  /** The square the phone ends in, beside Beta Access. */
  beta: HTMLElement;
  /** The Beta section itself: its foot is what the flight is measured against. */
  betaSection: HTMLElement;
  /** The fixed, viewport-sized layer the phone flies in. */
  layer: HTMLElement;
  dark: boolean;
  /** False when the visitor has paused the page's motion: the phone still answers scroll, but does not drift. */
  playing: boolean;
  onCover(cover: Cover): void;
  /** Drawing failed or the GPU went away. The engine has already let everything go. */
  onFailed(): void;
};

const MAX_PIXEL_RATIO = 2;
/** How close to the screen the hero's stage must be, in viewport heights, for the canvas to be put back in it ahead of time. */
const NEAR = 0.25;
/** A screen that failed to load is asked for again when it is next needed, but no sooner than this. */
const RETRY_MS = 4000;
const STILL: Pose = { pitch: 0, yaw: 0, roll: 0 };

const poseDistance = (a: Pose, b: Pose) => Math.abs(a.pitch - b.pitch) + Math.abs(a.yaw - b.yaw) + Math.abs(a.roll - b.roll);
const toward = (from: Pose, to: Pose, seconds: number, rate: number): Pose => ({
  pitch: approach(from.pitch, to.pitch, seconds, rate),
  yaw: approach(from.yaw, to.yaw, seconds, rate),
  roll: approach(from.roll, to.roll, seconds, rate),
});
const plus = (a: Pose, b: Pose): Pose => ({ pitch: a.pitch + b.pitch, yaw: a.yaw + b.yaw, roll: a.roll + b.roll });

export class PhoneEngine {
  private readonly options: EngineOptions;
  private readonly observers: { disconnect(): void }[] = [];
  private readonly stop: (() => void)[] = [];
  /** Screens being fetched, and when each was last asked for. */
  private readonly loading = new Set<string>();
  private readonly asked = new Map<string, number>();

  private dark: boolean;
  private playing: boolean;
  private started = false;
  private disposed = false;
  private home: Home | null = null;
  /** The canvas is visible, holding a frame drawn with the right screen. */
  private shown = false;
  /**
   * The live phone has the Beta slot (see Cover). Decided in a frame, from
   * what that frame did: never because a screen finished loading, so the
   * still is not taken away before there is a phone to put in its place.
   */
  private taken = false;
  private cover: Cover = { hero: false, beta: false };
  private frame = 0;
  private last = 0;
  private clock = 0;
  private dirty = true;
  /** The pose on screen, eased towards wherever the page says it should be. */
  private pose: Pose = { ...HERO_REST };
  private pointer = 0;
  private pointerTarget = 0;
  /** The flight's eased progress. Null when the next frame of it should start where the page already is, not fly there. */
  private t: number | null = null;
  private landed = 1;
  /** The hero phone takes its pose at once, instead of easing to it, when it has not just been on screen. */
  private snap = true;
  private size = { width: 0, height: 0, ratio: 0 };

  /** Only keeps what it is given: nothing is listened to or allocated until start(). */
  constructor(options: EngineOptions) {
    this.options = options;
    this.dark = options.dark;
    this.playing = options.playing;
  }

  /** Starts listening and asks for the screens. If that throws, everything is let go first, the stage included. */
  start() {
    if (this.started || this.disposed) return;
    this.started = true;
    try {
      const { stage, hero, beta } = this.options;
      stage.onLost = () => this.fail();
      this.listen(window, 'scroll', this.wake, { passive: true });
      this.listen(window, 'resize', this.onResize);
      this.listen(window, 'online', this.wake);
      this.listen(window, 'pointermove', this.onPointer, { passive: true });
      this.listen(document, 'visibilitychange', this.onVisibility);
      if (typeof IntersectionObserver !== 'undefined') {
        // Only a nudge to look again: what is near and what is in view is measured in the frame itself.
        const near = new IntersectionObserver(() => this.wake(), { rootMargin: `${NEAR * 100}% 0px` });
        near.observe(hero);
        this.observers.push(near);
      }
      if (typeof ResizeObserver !== 'undefined') {
        const resized = new ResizeObserver(this.onResize);
        resized.observe(hero);
        resized.observe(beta);
        this.observers.push(resized);
      }
      void this.request('hero');
      void this.request('beta');
      this.wake();
    } catch (error) {
      this.dispose();
      throw error;
    }
  }

  /** Readies both homes' screens for a theme. The page waits on this before it changes theme. */
  prepare(dark: boolean): Promise<unknown> {
    return Promise.all([this.request('hero', dark), this.request('beta', dark)]);
  }

  /**
   * The page has changed theme. The canvas holds a frame in the old one, which
   * must not be seen on the new page: it is redrawn here and now, or hidden so
   * the still stands in until a frame can be drawn.
   */
  setTheme(dark: boolean) {
    if (dark === this.dark || this.disposed) return;
    const { stage } = this.options;
    this.dark = dark;
    this.dirty = true;
    if (!stage.ready('beta', dark)) this.taken = false;
    if (this.shown && this.home) {
      if (stage.ready(this.home, dark) && this.inView(this.home)) {
        try {
          this.draw(this.home, this.home === 'hero' ? 0 : this.landed);
        } catch {
          this.fail();
          return;
        }
      } else {
        this.hide();
      }
    } else {
      this.report();
    }
    void this.request('hero');
    void this.request('beta');
    this.wake();
  }

  setPlaying(playing: boolean) {
    if (playing === this.playing) return;
    this.playing = playing;
    this.wake();
  }

  /** Draws afresh at the next frame, after something else has used the stage (a still being rendered). */
  refresh() {
    this.size = { width: 0, height: 0, ratio: 0 };
    this.dirty = true;
    this.wake();
  }

  /** Lets everything go, the stage included, and hands the page back to its stills. Safe to call twice. */
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
    for (const off of this.stop) off();
    for (const observer of this.observers) observer.disconnect();
    this.options.stage.onLost = null;
    this.shown = false;
    this.taken = false;
    this.report();
    this.options.stage.dispose();
  }

  // ───────────────────────────────────────────────────────────────────────────

  private listen(target: Window | Document, type: string, handler: () => void, options?: AddEventListenerOptions): void;
  private listen(target: Window | Document, type: string, handler: (event: PointerEvent) => void, options?: AddEventListenerOptions): void;
  private listen(target: Window | Document, type: string, handler: (event: never) => void, options?: AddEventListenerOptions) {
    target.addEventListener(type, handler as EventListener, options);
    this.stop.push(() => target.removeEventListener(type, handler as EventListener, options));
  }

  /** The same end as a lost GPU, for anything that goes wrong while drawing. */
  private fail() {
    if (this.disposed) return;
    this.dispose();
    this.options.onFailed();
  }

  private readonly onResize = () => {
    this.size = { width: 0, height: 0, ratio: 0 };
    this.dirty = true;
    this.wake();
  };

  private readonly onPointer = (event: PointerEvent) => {
    if (event.pointerType === 'touch' || this.home !== 'hero') return;
    this.pointerTarget = (event.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
    this.wake();
  };

  private readonly onVisibility = () => {
    if (document.visibilityState === 'visible') {
      this.wake();
    } else if (this.frame) {
      // A frame already asked for must not be drawn into a hidden tab.
      cancelAnimationFrame(this.frame);
      this.frame = 0;
    }
  };

  private readonly wake = () => {
    if (this.disposed || !this.started || this.frame || document.visibilityState !== 'visible') return;
    this.last = 0;
    this.frame = requestAnimationFrame(this.tick);
  };

  /**
   * Asks the stage for a screen. When it arrives a frame is asked for, moving
   * or not, playing or paused. Nothing else changes until that frame: the
   * still keeps its place until the phone has been drawn with the new screen.
   */
  private request(home: Home, dark = this.dark): Promise<boolean> {
    const { stage } = this.options;
    if (this.disposed) return Promise.resolve(false);
    if (stage.ready(home, dark)) return Promise.resolve(true);
    const id = `${home}|${dark ? 'dark' : 'light'}`;
    this.loading.add(id);
    this.asked.set(id, performance.now());
    return stage
      .load(home, dark)
      .catch(() => false)
      .then((ok) => {
        this.loading.delete(id);
        if (ok && !this.disposed) {
          this.dirty = true;
          this.wake();
        }
        return ok;
      });
  }

  /** Whether a home's screen for the page's theme can be drawn now. If not, it is asked for, again if it failed before. */
  private want(home: Home): boolean {
    if (this.options.stage.ready(home, this.dark)) return true;
    const id = `${home}|${this.dark ? 'dark' : 'light'}`;
    const last = this.asked.get(id);
    if (!this.loading.has(id) && (last === undefined || performance.now() - last >= RETRY_MS)) void this.request(home);
    return false;
  }

  private report() {
    const next: Cover = {
      hero: this.shown && this.home === 'hero',
      beta: !this.disposed && this.taken && this.options.stage.ready('beta', this.dark),
    };
    if (next.hero === this.cover.hero && next.beta === this.cover.beta) return;
    this.cover = next;
    this.options.onCover(next);
  }

  /** Takes the canvas out of sight and gives its slot back to the still. */
  private hide() {
    if (this.shown) {
      this.options.stage.canvas.style.visibility = 'hidden';
      this.shown = false;
    }
    if (this.home === 'beta') this.taken = false;
    this.report();
  }

  /** Moves the canvas to a home. It stays hidden there until a frame has been drawn for it. */
  private mount(home: Home) {
    if (this.home === home) return;
    if (this.shown) {
      this.options.stage.canvas.style.visibility = 'hidden';
      this.shown = false;
    }
    this.home = home;
    const { canvas } = this.options.stage;
    canvas.style.transform = '';
    (home === 'hero' ? this.options.hero : this.options.layer).appendChild(canvas);
    this.size = { width: 0, height: 0, ratio: 0 };
    this.dirty = true;
    this.snap = true;
  }

  private resize(width: number, height: number) {
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    if (width === this.size.width && height === this.size.height && ratio === this.size.ratio) return;
    this.size = { width, height, ratio };
    this.options.stage.setSize(width, height, ratio);
    this.dirty = true;
  }

  private draw(home: Home, landed: number) {
    if (!this.options.stage.draw({ home, dark: this.dark, pose: this.pose, landed })) {
      this.hide();
      return;
    }
    this.dirty = false;
    if (!this.shown) {
      this.options.stage.canvas.style.visibility = 'visible';
      this.shown = true;
    }
    if (home === 'beta') this.taken = true;
    this.report();
  }

  /** Whether a frame drawn now for a home would be seen: the tab is visible, and for the hero some of its stage is in view. */
  private inView(home: Home): boolean {
    if (document.visibilityState !== 'visible') return false;
    return home === 'beta' || this.heroSeen(this.options.hero.getBoundingClientRect());
  }

  /** The hero's stage is close enough to the screen for the canvas to belong in it. */
  private heroNear(): boolean {
    const rect = this.options.hero.getBoundingClientRect();
    const margin = window.innerHeight * NEAR;
    return rect.width > 0 && rect.bottom > -margin && rect.top < window.innerHeight + margin;
  }

  /** Some of the hero's stage is actually in view: inside the screen and inside the section that cuts it off. */
  private heroSeen(rect: DOMRect): boolean {
    const clip = this.options.heroClip.getBoundingClientRect();
    const top = Math.max(rect.top, clip.top, 0);
    const bottom = Math.min(rect.bottom, clip.bottom, window.innerHeight);
    const left = Math.max(rect.left, clip.left, 0);
    const right = Math.min(rect.right, clip.right, window.innerWidth);
    return bottom - top > 0.5 && right - left > 0.5;
  }

  private readonly tick = (now: number) => {
    this.frame = 0;
    if (this.disposed || document.visibilityState !== 'visible') return;
    const seconds = this.last ? Math.min((now - this.last) / 1000, 0.1) : 0;
    this.last = now;

    let again: boolean;
    try {
      const home: Home = this.heroNear() ? 'hero' : 'beta';
      this.mount(home);
      again = home === 'hero' ? this.tickHero(seconds) : this.tickFlight(seconds);
      this.report();
    } catch {
      this.fail();
      return;
    }
    if (again && !this.frame && !this.disposed) this.frame = requestAnimationFrame(this.tick);
  };

  private tickHero(seconds: number): boolean {
    const stage = this.options.hero.getBoundingClientRect();
    // The landing phone starts its next flight from the top, not from where it last was.
    this.t = 0;
    // From up here the live phone will fly to its slot, which is out of sight: the slot is its own as soon as it has a screen for it.
    this.taken = this.options.stage.ready('beta', this.dark);
    if (stage.width < 2 || stage.height < 2 || !this.heroSeen(stage)) {
      // Near enough for the canvas to be in place, but not in view: nothing is drawn until it is.
      this.snap = true;
      return false;
    }
    if (!this.want('hero')) {
      this.hide();
      this.snap = true;
      return false;
    }
    this.resize(Math.round(stage.width), Math.round(stage.height));

    this.pointer = approach(this.pointer, this.pointerTarget, seconds, 4);
    const base = heroPose(heroProgress(stage.top, stage.height, window.innerHeight), this.pointer);
    const moving = this.playing;
    if (moving) this.clock += seconds;
    const target = plus(base, moving ? drift(this.clock) : STILL);
    const next = this.snap ? target : toward(this.pose, target, seconds, 9);
    this.snap = false;
    const changed = poseDistance(next, this.pose) > 0.00002;
    this.pose = next;
    if (changed || this.dirty || !this.shown) this.draw('hero', 0);
    // approach() lands exactly on its target, so the phone comes to rest exactly where the still shows it.
    return this.shown && (moving || poseDistance(target, this.pose) > 0 || this.pointer !== this.pointerTarget);
  }

  private tickFlight(seconds: number): boolean {
    const { beta, betaSection, stage } = this.options;
    const slot = beta.getBoundingClientRect();
    const side = Math.round(slot.width);
    if (side < 2 || !this.want('beta')) {
      // No slot, or no screen for it yet: the still has the slot. When the
      // screen arrives the phone appears where the page is, it does not fly in.
      this.t = null;
      this.hide();
      return false;
    }
    const viewport = { width: window.innerWidth, height: window.innerHeight };
    const target = flightProgress(betaSection.getBoundingClientRect().bottom, viewport.height);
    this.t = this.t === null ? target : approach(this.t, target, seconds);
    const settled = this.t === target;
    const path = flight(this.t, viewport, { x: slot.left + slot.width / 2, y: slot.top + slot.height / 2 });

    const landed = poolStrength(this.t);
    if (landed !== this.landed) {
      this.landed = landed;
      this.dirty = true;
    }

    const half = (side * path.scale) / 2;
    const onScreen = path.x + half > 0 && path.x - half < viewport.width && path.y + half > 0 && path.y - half < viewport.height;
    if (!onScreen) {
      // Still on its way, or gone with the page: nothing to draw, and the slot is the live phone's to arrive in.
      if (this.shown) {
        stage.canvas.style.visibility = 'hidden';
        this.shown = false;
      }
      this.taken = true;
      return !settled;
    }

    this.resize(side, side);
    stage.canvas.style.transform = `translate3d(${(path.x - side / 2).toFixed(2)}px, ${(path.y - side / 2).toFixed(2)}px, 0) scale(${path.scale.toFixed(4)})`;

    const atRest = settled && target === 1;
    const moving = this.playing && atRest;
    if (moving) this.clock += seconds;
    const goal = plus(path.pose, moving ? drift(this.clock) : STILL);
    // In flight the pose is the path's. Once down, the drift is eased in so it does not start with a jump.
    const next = atRest && !this.snap ? toward(this.pose, goal, seconds, 6) : path.pose;
    this.snap = false;
    const changed = poseDistance(next, this.pose) > 0.00002;
    this.pose = next;
    if (changed || this.dirty || !this.shown) this.draw('beta', landed);
    return this.shown && (!settled || moving || poseDistance(goal, this.pose) > 0);
  }
}
