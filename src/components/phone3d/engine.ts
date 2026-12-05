import {
  ACESFilmicToneMapping,
  CanvasTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  SRGBColorSpace,
  Scene,
  WebGLRenderer,
  type Texture,
} from 'three';
import { createPhone, PHONE_UNITS, type PhoneModel } from './phoneModel';
import { bakeStudio } from './studio';
import { drawScreen, loadCapture, screenTexture } from './screenTexture';
import {
  approach,
  BETA_REST,
  CAMERA_PHONE_HEIGHTS,
  drift,
  flight,
  flightProgress,
  HERO_REST,
  heroPose,
  heroProgress,
  heroStageInSprite,
  poolStrength,
  SPRITE_PHONE,
  type Pose,
} from './journey';

/**
 * The live phone: one WebGL canvas, one model, drawn only while it can be seen.
 *
 * The canvas has two homes and is moved between them, never duplicated. In the
 * hero it sits in the page, inside the stage, so it scrolls with the section
 * and is cut off by it exactly as the old photograph was. From the Team
 * section on it sits in a fixed layer and is flown to the Beta slot with a CSS
 * transform; the picture is only redrawn when the phone itself turns.
 *
 * Nothing here runs on a timer. A frame is drawn when something changed
 * (scroll, pointer, size, theme) or while the phone is visibly drifting, and
 * the loop stops when the tab is hidden or the phone is off screen.
 */

export type Home = 'hero' | 'beta';

export type EngineOptions = {
  /** The hero's stage: the canvas fills it. */
  hero: HTMLElement;
  /** The square the phone ends in, beside Beta Access. */
  beta: HTMLElement;
  /** The Beta section itself: its foot is what the flight is measured against. */
  betaSection: HTMLElement;
  /** The fixed, viewport-sized layer the phone flies in. */
  layer: HTMLElement;
  dark: boolean;
  /** False when the visitor has paused the page's motion: the phone still answers scroll, but does not drift. */
  playing: boolean;
  /** Capture for each home and theme. */
  screens: Record<Home, { light: string; dark: string }>;
  /** Which home the canvas is showing in, or null while it shows nowhere. The posters hide and show on this. */
  onShowing(home: Home | null): void;
  /** The GPU went away. The page goes back to its posters. */
  onLost(): void;
  /** For development only: accept a software renderer. */
  allowSoftware?: boolean;
};

const MAX_PIXEL_RATIO = 2;
const HERO_PIVOT = 0.45;
const SETTLED = 0.0006;

const poseDistance = (a: Pose, b: Pose) => Math.abs(a.pitch - b.pitch) + Math.abs(a.yaw - b.yaw) + Math.abs(a.roll - b.roll);

/** A soft round falloff, drawn once and reused as the phone's glow. */
function glowTexture(): CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  if (context) {
    const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.45, 'rgba(255,255,255,0.42)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
  }
  return new CanvasTexture(canvas);
}

export class PhoneEngine {
  private readonly options: EngineOptions;
  private readonly renderer: WebGLRenderer;
  private readonly canvas: HTMLCanvasElement;
  private readonly scene = new Scene();
  private readonly camera: PerspectiveCamera;
  private readonly rig = new Group();
  private readonly phone: PhoneModel;
  private readonly pool: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private readonly glowMap: CanvasTexture;
  private readonly studio: { texture: Texture; dispose(): void };
  private readonly textures = new Map<string, Promise<Texture | null>>();
  private readonly loaded = new Map<string, Texture>();
  private readonly observers: { disconnect(): void }[] = [];
  private readonly stop: (() => void)[] = [];

  private dark: boolean;
  private playing: boolean;
  private home: Home | null = null;
  private showing: Home | null = null;
  private heroInView = false;
  private frame = 0;
  private last = 0;
  private clock = 0;
  private disposed = false;
  private dirty = true;
  /** The pose on screen, eased towards wherever the page says it should be. */
  private pose: Pose = { ...HERO_REST };
  private pointer = 0;
  private pointerTarget = 0;
  private t = 0;
  private poolShown = 1;
  /** Set when the canvas has just come back to the hero: it takes its pose at once instead of easing from the flight's. */
  private snap = false;
  private size = { width: 0, height: 0 };

  constructor(options: EngineOptions) {
    this.options = options;
    this.dark = options.dark;
    this.playing = options.playing;

    this.renderer = new WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
      // A software renderer would draw this at a few frames a second and take the scroll with it. The posters are better.
      failIfMajorPerformanceCaveat: !options.allowSoftware,
    });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setClearColor(0x000000, 0);
    this.canvas = this.renderer.domElement;
    this.canvas.setAttribute('aria-hidden', 'true');
    this.canvas.style.cssText = 'position:absolute;left:0;top:0;display:block;pointer-events:none;visibility:hidden;';

    const distance = PHONE_UNITS * CAMERA_PHONE_HEIGHTS;
    const spriteUnits = PHONE_UNITS / SPRITE_PHONE;
    const fov = (Math.atan(spriteUnits / 2 / distance) * 2 * 180) / Math.PI;
    this.camera = new PerspectiveCamera(fov, 1, 0.5, 30);
    this.camera.position.set(0, 0, distance);

    this.studio = bakeStudio(this.renderer);
    this.scene.environment = this.studio.texture;

    this.phone = createPhone();
    this.phone.setStudio(this.studio.texture);
    this.rig.rotation.order = 'ZXY';
    this.rig.add(this.phone.object);
    this.scene.add(this.rig);

    // The pool of light under the phone at Beta Access, as the old scene had.
    this.glowMap = glowTexture();
    this.pool = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: this.glowMap, transparent: true, depthWrite: false, toneMapped: false }));
    this.pool.renderOrder = -1;
    this.scene.add(this.pool);

    this.canvas.addEventListener('webglcontextlost', this.onContextLost);
    this.listen(window, 'scroll', this.wake, { passive: true });
    this.listen(window, 'resize', this.onResize);
    this.listen(window, 'pointermove', this.onPointer, { passive: true });
    this.listen(document, 'visibilitychange', this.wake);

    if (typeof IntersectionObserver !== 'undefined') {
      // A margin, so the canvas is in the stage and drawn before any of it scrolls back into view.
      const inView = new IntersectionObserver(
        ([entry]) => {
          this.heroInView = entry.isIntersecting;
          this.wake();
        },
        { rootMargin: '25% 0px' },
      );
      inView.observe(options.hero);
      this.observers.push(inView);
    } else {
      this.heroInView = true;
    }
    if (typeof ResizeObserver !== 'undefined') {
      const resized = new ResizeObserver(this.onResize);
      resized.observe(options.hero);
      resized.observe(options.beta);
      this.observers.push(resized);
    }
  }

  /** Resolves once the phone has its first screen and has been drawn once, or false if that could not happen. */
  async start(): Promise<boolean> {
    const rect = this.options.hero.getBoundingClientRect();
    const margin = window.innerHeight * 0.25;
    this.heroInView = rect.bottom > -margin && rect.top < window.innerHeight + margin;
    const home: Home = this.heroInView ? 'hero' : 'beta';
    const first = await this.texture(home, this.dark);
    if (this.disposed) return false;
    if (!first) return false;
    // The other home's screen, so the phone never arrives blank.
    void this.texture(home === 'hero' ? 'beta' : 'hero', this.dark);
    this.wake();
    return true;
  }

  /** Readies both homes' screens for a theme. The page waits on this before it changes theme. */
  prepare(dark: boolean): Promise<unknown> {
    return Promise.all([this.texture('hero', dark), this.texture('beta', dark)]);
  }

  setTheme(dark: boolean) {
    if (dark === this.dark) return;
    this.dark = dark;
    void this.prepare(dark).then(() => {
      this.dirty = true;
      this.wake();
    });
    this.dirty = true;
    this.wake();
  }

  setPlaying(playing: boolean) {
    if (playing === this.playing) return;
    this.playing = playing;
    this.wake();
  }

  /**
   * A still of one home at rest, as a data URL: how the posters in
   * public/hero-phone are made. In `npm run dev`, open the landing page with
   * `?softgl` on a wide window, wait for the phone, and in the console run
   * `await __gridgoPhone.still('hero', false, 1400)` for each home ('hero',
   * 'beta'), theme (false light, true dark) and width (720, 1400); save each
   * as public/hero-phone/<home>-<light|dark>-<width>.webp. Re-render all
   * eight whenever the model, the studio, a rest pose or a capture changes,
   * or the still and the live phone will no longer match.
   */
  async still(home: Home, dark: boolean, pixels: number, type = 'image/webp', quality = 0.92): Promise<string> {
    const map = await this.texture(home, dark);
    const keep = { home: this.home, dark: this.dark, pose: this.pose, size: this.size };
    this.dark = dark;
    this.pose = home === 'hero' ? { ...HERO_REST } : { ...BETA_REST };
    this.poolShown = 1;
    this.frameFor(home);
    const view = home === 'hero' ? heroStageInSprite() : { width: 1, height: 1 };
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(pixels, Math.round((pixels * view.height) / view.width), false);
    this.phone.setScreen(map);
    this.applyPose(home);
    this.renderer.render(this.scene, this.camera);
    const url = this.canvas.toDataURL(type, quality);
    this.dark = keep.dark;
    this.pose = keep.pose;
    this.home = null;
    this.size = { width: 0, height: 0 };
    this.dirty = true;
    this.wake();
    return url;
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    for (const off of this.stop) off();
    for (const observer of this.observers) observer.disconnect();
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost);
    this.canvas.remove();
    this.show(null);
    for (const texture of this.loaded.values()) texture.dispose();
    this.phone.dispose();
    this.pool.geometry.dispose();
    this.pool.material.dispose();
    this.glowMap.dispose();
    this.studio.dispose();
    this.renderer.dispose();
  }

  // ───────────────────────────────────────────────────────────────────────────

  private listen(target: Window | Document, type: string, handler: () => void, options?: AddEventListenerOptions): void;
  private listen(target: Window | Document, type: string, handler: (event: PointerEvent) => void, options?: AddEventListenerOptions): void;
  private listen(target: Window | Document, type: string, handler: (event: never) => void, options?: AddEventListenerOptions) {
    target.addEventListener(type, handler as EventListener, options);
    this.stop.push(() => target.removeEventListener(type, handler as EventListener, options));
  }

  private readonly onContextLost = (event: Event) => {
    event.preventDefault();
    this.options.onLost();
  };

  private readonly onResize = () => {
    this.size = { width: 0, height: 0 };
    this.dirty = true;
    this.wake();
  };

  private readonly onPointer = (event: PointerEvent) => {
    if (event.pointerType === 'touch' || !this.heroInView) return;
    this.pointerTarget = (event.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
    this.wake();
  };

  private readonly wake = () => {
    if (this.disposed || this.frame || document.visibilityState !== 'visible') return;
    this.last = 0;
    this.frame = requestAnimationFrame(this.tick);
  };

  private texture(home: Home, dark: boolean): Promise<Texture | null> {
    const src = dark ? this.options.screens[home].dark : this.options.screens[home].light;
    const key = `${src}|${dark ? 'dark' : 'light'}`;
    let pending = this.textures.get(key);
    if (!pending) {
      pending = loadCapture(src).then(
        (image) => {
          if (this.disposed) return null;
          const texture = screenTexture(drawScreen(image, dark), this.renderer.capabilities.getMaxAnisotropy());
          this.loaded.set(key, texture);
          return texture;
        },
        () => {
          // Forgotten, so a later change of theme tries again.
          this.textures.delete(key);
          return null;
        },
      );
      this.textures.set(key, pending);
    }
    return pending;
  }

  private screenFor(home: Home): Texture | null {
    const pick = (dark: boolean) => {
      const src = dark ? this.options.screens[home].dark : this.options.screens[home].light;
      return this.loaded.get(`${src}|${dark ? 'dark' : 'light'}`) ?? null;
    };
    // The page's theme if it is ready, otherwise the screen already up: never a blank display.
    return pick(this.dark) ?? pick(!this.dark);
  }

  private show(home: Home | null) {
    if (home === this.showing) return;
    this.showing = home;
    this.options.onShowing(home);
  }

  /** Moves the canvas to a home and points the camera at that home's part of the sprite. */
  private frameFor(home: Home) {
    if (home === 'hero') {
      const view = heroStageInSprite();
      this.camera.setViewOffset(1, 1, view.x, view.y, view.width, view.height);
      this.rig.position.y = HERO_PIVOT;
      this.phone.object.position.y = -HERO_PIVOT;
      this.pool.visible = false;
    } else {
      this.camera.clearViewOffset();
      this.rig.position.y = 0;
      this.phone.object.position.y = 0;
      this.pool.visible = true;
    }
    this.camera.updateProjectionMatrix();
  }

  private mount(home: Home) {
    if (this.home === home) return;
    this.snap = this.home !== null;
    this.home = home;
    this.show(null);
    this.canvas.style.visibility = 'hidden';
    this.canvas.style.transform = '';
    (home === 'hero' ? this.options.hero : this.options.layer).appendChild(this.canvas);
    this.frameFor(home);
    this.size = { width: 0, height: 0 };
    this.dirty = true;
  }

  private resize(width: number, height: number) {
    if (width === this.size.width && height === this.size.height) return;
    this.size = { width, height };
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
    this.renderer.setSize(width, height, false);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.dirty = true;
  }

  private applyPose(home: Home) {
    this.rig.rotation.set(this.pose.pitch, this.pose.yaw, this.pose.roll);
    if (home === 'beta') {
      // Light page: a yellow pool on the floor. Dark page: the same, a touch stronger.
      const units = PHONE_UNITS / SPRITE_PHONE;
      this.pool.position.set(0.04 * units, -0.445 * units, -0.6);
      this.pool.scale.set(0.74 * units, 0.085 * units, 1);
      this.pool.material.color.set(0xffde58);
      this.pool.material.opacity = (this.dark ? 0.34 : 0.5) * this.poolShown;
    }
  }

  private readonly tick = (now: number) => {
    this.frame = 0;
    if (this.disposed) return;
    const seconds = this.last ? Math.min((now - this.last) / 1000, 0.1) : 0;
    this.last = now;

    const home: Home = this.heroInView ? 'hero' : 'beta';
    this.mount(home);
    const again = home === 'hero' ? this.tickHero(seconds) : this.tickFlight(seconds);
    if (again && document.visibilityState === 'visible') this.frame = requestAnimationFrame(this.tick);
  };

  private draw(home: Home) {
    this.phone.setScreen(this.screenFor(home));
    this.applyPose(home);
    this.renderer.render(this.scene, this.camera);
    this.dirty = false;
    if (this.canvas.style.visibility !== 'visible') this.canvas.style.visibility = 'visible';
    this.show(home);
  }

  private tickHero(seconds: number): boolean {
    const stage = this.options.hero.getBoundingClientRect();
    if (stage.width < 2 || stage.height < 2) return false;
    this.resize(Math.round(stage.width), Math.round(stage.height));
    // The landing phone starts its next flight from the top, not from where it last was.
    this.t = 0;

    this.pointer = approach(this.pointer, this.pointerTarget, seconds, 4);
    const base = heroPose(heroProgress(stage.top, stage.height, window.innerHeight), this.pointer);
    const moving = this.playing;
    if (moving) this.clock += seconds;
    const sway = moving ? drift(this.clock) : { pitch: 0, yaw: 0, roll: 0 };
    const target = { pitch: base.pitch + sway.pitch, yaw: base.yaw + sway.yaw, roll: base.roll + sway.roll };
    const next = this.snap
      ? target
      : {
          pitch: approach(this.pose.pitch, target.pitch, seconds, 9),
          yaw: approach(this.pose.yaw, target.yaw, seconds, 9),
          roll: approach(this.pose.roll, target.roll, seconds, 9),
        };
    this.snap = false;
    const changed = poseDistance(next, this.pose) > 0.00002;
    this.pose = next;
    if (changed || this.dirty) this.draw('hero');
    return moving || poseDistance(target, this.pose) > SETTLED || this.pointer !== this.pointerTarget;
  }

  private tickFlight(seconds: number): boolean {
    const { beta, betaSection } = this.options;
    const slot = beta.getBoundingClientRect();
    const side = Math.round(slot.width);
    if (side < 2) {
      this.canvas.style.visibility = 'hidden';
      this.show(null);
      return false;
    }
    const viewport = { width: window.innerWidth, height: window.innerHeight };
    const target = flightProgress(betaSection.getBoundingClientRect().bottom, viewport.height);
    this.t = approach(this.t, target, seconds);
    const settled = this.t === target;
    const path = flight(this.t, viewport, { x: slot.left + slot.width / 2, y: slot.top + slot.height / 2 });

    const pool = poolStrength(this.t);
    if (pool !== this.poolShown) {
      this.poolShown = pool;
      this.dirty = true;
    }

    const half = (side * path.scale) / 2;
    const onScreen = path.x + half > 0 && path.x - half < viewport.width && path.y + half > 0 && path.y - half < viewport.height;
    if (!onScreen) {
      if (this.canvas.style.visibility !== 'hidden') this.canvas.style.visibility = 'hidden';
      this.show(null);
      return !settled;
    }

    this.resize(side, side);
    this.canvas.style.transform = `translate3d(${(path.x - side / 2).toFixed(2)}px, ${(path.y - side / 2).toFixed(2)}px, 0) scale(${path.scale.toFixed(4)})`;

    const atRest = settled && target === 1;
    const moving = this.playing && atRest;
    if (moving) this.clock += seconds;
    const sway = moving ? drift(this.clock) : { pitch: 0, yaw: 0, roll: 0 };
    const goal = { pitch: path.pose.pitch + sway.pitch, yaw: path.pose.yaw + sway.yaw, roll: path.pose.roll + sway.roll };
    // In flight the pose is the path's. Once down, the drift is eased in so it does not start with a jump.
    const next = atRest
      ? { pitch: approach(this.pose.pitch, goal.pitch, seconds, 6), yaw: approach(this.pose.yaw, goal.yaw, seconds, 6), roll: approach(this.pose.roll, goal.roll, seconds, 6) }
      : path.pose;
    const changed = poseDistance(next, this.pose) > 0.00002;
    this.pose = next;
    if (changed || this.dirty) this.draw('beta');
    else if (this.canvas.style.visibility !== 'visible') this.draw('beta');
    return !settled || moving || poseDistance(goal, this.pose) > SETTLED;
  }
}
