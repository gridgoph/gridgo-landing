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
import { createPhone, PHONE_UNITS } from './phoneModel';
import { bakeStudio } from './studio';
import { drawScreen, loadCapture, screenTexture } from './screenTexture';
import { BETA_RAISE, BETA_REST, CAMERA_PHONE_HEIGHTS, HERO_REST, heroStageInSprite, POSE_ORDER, SPRITE_PHONE, type Home, type Pose } from './journey.ts';

/**
 * Everything three.js: the renderer, the phone, its light and its screens.
 *
 * It draws one frame when asked and decides nothing. When to draw, where the
 * canvas sits and which still it stands in for is ./engine.ts, which knows the
 * page and nothing about three.js, so that part can be run without a GPU.
 */

export type StageView = {
  home: Home;
  dark: boolean;
  pose: Pose;
  /** 0 in the air, 1 down: how much of the pool of light under the Beta phone is up. */
  landed: number;
};

export type Stage = {
  readonly canvas: HTMLCanvasElement;
  /** Called when the GPU context goes away. */
  onLost: (() => void) | null;
  /** Whether a home's screen for a theme is decoded and can be drawn now. */
  ready(home: Home, dark: boolean): boolean;
  /** Fetches and decodes it. True once it is ready, false if it could not be loaded; asking again tries again. */
  load(home: Home, dark: boolean): Promise<boolean>;
  setSize(width: number, height: number, pixelRatio: number): void;
  /**
   * Draws one frame. Returns false, having drawn nothing, when that home's
   * screen for that theme is not ready: the phone is never drawn with a blank
   * display or with the other theme's screen.
   */
  draw(view: StageView): boolean;
  dispose(): void;
};

export type StageOptions = {
  /** Capture for each home and theme. */
  screens: Record<Home, { light: string; dark: string }>;
  /** For development only: accept a software renderer. */
  allowSoftware?: boolean;
};

/** The hero phone turns about a point a little above its middle, so its top swings less than its foot. */
const HERO_PIVOT = 0.45;
/**
 * The pool of light the Beta phone floats over, as it is seen, in shares of
 * the sprite's side: a wide, flat ellipse at the foot of the sprite, clear of
 * the phone, which hovers above its light as the old one did. `behind` is how
 * far back it is drawn, in scene units, so the phone always passes in front.
 */
const POOL = { below: 0.454, width: 0.54, height: 0.09, behind: 0.6 } as const;

/** A soft round falloff, stretched into the pool. */
function glowCanvas(): HTMLCanvasElement {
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
  return canvas;
}

export function createStage(options: StageOptions): Stage & {
  /**
   * A still of one home at rest, as a data URL: how the pictures in
   * public/hero-phone are made. In `npm run dev`, open the landing page with
   * `?softgl` on a wide window, wait for the phone, and in the console run
   * `await __gridgoPhone.still('hero', false, 1400)` for each home ('hero',
   * 'beta'), theme (false light, true dark) and width (720, 1400); save each
   * as public/hero-phone/<home>-<light|dark>-<width>.webp, then record the new
   * hashes and fingerprint in scripts/check-hero-phone.mjs, which fails until
   * they match. `pose` is for trying one out before it goes into ./journey.ts.
   */
  still(home: Home, dark: boolean, pixels: number, type?: string, quality?: number, pose?: Pose): Promise<string>;
} {
  // Whatever has been allocated so far, to be let go in reverse: on dispose, and if setting up fails half way.
  const undo: (() => void)[] = [];
  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    for (const step of undo.reverse()) {
      try {
        step();
      } catch {
        // Letting go of one thing must not stop the rest being let go.
      }
    }
    undo.length = 0;
  };

  try {
    const renderer = new WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
      // A software renderer would draw this at a few frames a second and take the scroll with it. The stills are better.
      failIfMajorPerformanceCaveat: !options.allowSoftware,
    });
    undo.push(() => renderer.dispose());
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setClearColor(0x000000, 0);
    const canvas = renderer.domElement;
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:absolute;left:0;top:0;display:block;pointer-events:none;visibility:hidden;';
    undo.push(() => canvas.remove());

    const stage: { onLost: (() => void) | null } = { onLost: null };
    const onContextLost = (event: Event) => {
      event.preventDefault();
      stage.onLost?.();
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    undo.push(() => canvas.removeEventListener('webglcontextlost', onContextLost));

    const distance = PHONE_UNITS * CAMERA_PHONE_HEIGHTS;
    const spriteUnits = PHONE_UNITS / SPRITE_PHONE;
    const camera = new PerspectiveCamera((Math.atan(spriteUnits / 2 / distance) * 2 * 180) / Math.PI, 1, 0.5, 30);
    camera.position.set(0, 0, distance);

    const scene = new Scene();
    const studio = bakeStudio(renderer);
    undo.push(() => studio.dispose());
    scene.environment = studio.texture;

    const phone = createPhone();
    undo.push(() => phone.dispose());
    phone.setStudio(studio.texture);
    const rig = new Group();
    rig.add(phone.object);
    scene.add(rig);

    // The pool of light under the phone at Beta Access, as the old scene had: behind the phone and below it.
    const glowMap = new CanvasTexture(glowCanvas());
    const pool = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: glowMap, color: 0xffde58, transparent: true, depthWrite: false, toneMapped: false }));
    undo.push(() => {
      glowMap.dispose();
      pool.geometry.dispose();
      pool.material.dispose();
    });
    // Further from the camera, so drawn that much bigger to be seen at the size and place asked for.
    const farther = (distance + POOL.behind) / distance;
    pool.position.set(0, -POOL.below * spriteUnits * farther, -POOL.behind);
    pool.scale.set(POOL.width * spriteUnits * farther, POOL.height * spriteUnits * farther, 1);
    pool.renderOrder = -1;
    scene.add(pool);

    const textures = new Map<string, Texture>();
    undo.push(() => {
      for (const texture of textures.values()) texture.dispose();
      textures.clear();
    });
    const pending = new Map<string, Promise<boolean>>();
    const key = (home: Home, dark: boolean) => `${home}|${dark ? 'dark' : 'light'}`;

    const load = (home: Home, dark: boolean): Promise<boolean> => {
      const id = key(home, dark);
      if (textures.has(id)) return Promise.resolve(true);
      let waiting = pending.get(id);
      if (!waiting) {
        const src = dark ? options.screens[home].dark : options.screens[home].light;
        waiting = loadCapture(src)
          .then((image) => {
            if (disposed) return false;
            const texture = screenTexture(drawScreen(image, dark), renderer.capabilities.getMaxAnisotropy());
            // Uploaded now, so the first frame that shows it does not wait for it.
            renderer.initTexture(texture);
            textures.set(id, texture);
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
    };

    let framed: Home | null = null;
    /** Points the camera at a home's part of the sprite: the top of it for the hero, all of it for Beta Access. */
    const frame = (home: Home) => {
      if (framed === home) return;
      framed = home;
      if (home === 'hero') {
        const view = heroStageInSprite();
        camera.setViewOffset(1, 1, view.x, view.y, view.width, view.height);
        rig.position.y = HERO_PIVOT;
        phone.object.position.y = -HERO_PIVOT;
      } else {
        camera.clearViewOffset();
        rig.position.y = BETA_RAISE * spriteUnits;
        phone.object.position.y = 0;
      }
      camera.updateProjectionMatrix();
    };

    const draw = (view: StageView): boolean => {
      if (disposed) return false;
      const texture = textures.get(key(view.home, view.dark));
      if (!texture) return false;
      frame(view.home);
      phone.setScreen(texture);
      rig.rotation.set(view.pose.pitch, view.pose.yaw, view.pose.roll, POSE_ORDER);
      pool.visible = view.home === 'beta' && view.landed > 0;
      pool.material.opacity = (view.dark ? 0.34 : 0.5) * view.landed;
      renderer.render(scene, camera);
      return true;
    };

    return Object.assign(stage, {
      canvas,
      ready: (home: Home, dark: boolean) => !disposed && textures.has(key(home, dark)),
      load,
      setSize(width: number, height: number, pixelRatio: number) {
        renderer.setPixelRatio(pixelRatio);
        renderer.setSize(width, height, false);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
      },
      draw,
      dispose,
      async still(home: Home, dark: boolean, pixels: number, type = 'image/webp', quality = 0.92, pose?: Pose) {
        if (!(await load(home, dark))) throw new Error(`The ${home} screen could not be loaded.`);
        const view = home === 'hero' ? heroStageInSprite() : { width: 1, height: 1 };
        renderer.setPixelRatio(1);
        renderer.setSize(pixels, Math.round((pixels * view.height) / view.width), false);
        draw({ home, dark, pose: pose ?? (home === 'hero' ? HERO_REST : BETA_REST), landed: 1 });
        return canvas.toDataURL(type, quality);
      },
    });
  } catch (error) {
    dispose();
    throw error;
  }
}
