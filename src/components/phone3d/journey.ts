/**
 * Where the phone is and how it is turned at every point of the page: the
 * numbers only, with no three.js and no DOM, so scripts/check-hero-phone.mjs
 * can run them and the posters, the CSS and the live scene agree.
 *
 * The phone is always drawn as one square "sprite": the device in the middle
 * of a square, shot by one fixed camera. The hero shows the top of that
 * sprite, cut at the foot of the section; Beta Access shows all of it. Moving
 * the phone across the page moves the sprite, never the camera, so the device
 * looks the same wherever it is and a still image of the sprite (the posters
 * in public/hero-phone) lines up with the live canvas to the pixel.
 */

/** The phone's two places on the page: under the headline, and beside Beta Access. */
export type Home = 'hero' | 'beta';

/** Height over width of the device (149.6 mm by 71.5 mm). */
export const PHONE_ASPECT = 149.6 / 71.5;

/** The phone's height as a share of the sprite's side. The rest is room to turn in. */
export const SPRITE_PHONE = 1 / 1.3;

/** Camera distance in phone heights. About what the eye expects of a phone held at arm's length. */
export const CAMERA_PHONE_HEIGHTS = 2.3;

/**
 * The hero's stage, in units of the phone's width: the phone fills the slot
 * the old photograph filled (1113 by 1347, the device as wide as the slot),
 * and the stage adds room either side and above for the device to turn into.
 */
export const HERO_STAGE = { side: 0.15, above: 0.12, visible: 1347 / 1113 } as const;

/** The stage's own box, in phone widths. */
export const heroStageSize = () => ({ width: 1 + HERO_STAGE.side * 2, height: HERO_STAGE.above + HERO_STAGE.visible });

/**
 * The part of the square sprite the hero stage shows, as shares of the
 * sprite's side: what the camera's view offset is set to, and what the hero
 * posters are cropped to.
 */
export function heroStageInSprite() {
  const side = PHONE_ASPECT / SPRITE_PHONE; // the sprite's side, in phone widths
  const stage = heroStageSize();
  return {
    x: 0.5 - stage.width / 2 / side,
    y: 0.5 - (PHONE_ASPECT / 2 + HERO_STAGE.above) / side,
    width: stage.width / side,
    height: stage.height / side,
  };
}

/**
 * Radians, for a phone standing upright and facing the camera. Yaw turns the
 * screen to the right, about the phone's own upright axis. Pitch then tips the
 * top away. Roll then leans the whole picture, top to the left.
 */
export type Pose = { pitch: number; yaw: number; roll: number };
/** The same order in three.js terms: Euler 'ZXY' is Rz(roll) Rx(pitch) Ry(yaw). */
export const POSE_ORDER = 'ZXY';

/**
 * A point of the phone, in phone heights from its middle (x right, y up, z out
 * of the screen), as the camera sees it in a pose: where it lands in the
 * picture, in phone heights from the middle, and how far from the camera.
 * The live scene turns the model with the same three angles in the same
 * order; this is the same arithmetic written out, for the check to hold the
 * rest poses to what they are meant to look like.
 */
export function seen(pose: Pose, point: { x: number; y: number; z?: number }) {
  const { x, y, z = 0 } = point;
  // Ry(yaw)
  const x1 = x * Math.cos(pose.yaw) + z * Math.sin(pose.yaw);
  const z1 = -x * Math.sin(pose.yaw) + z * Math.cos(pose.yaw);
  // Rx(pitch)
  const y2 = y * Math.cos(pose.pitch) - z1 * Math.sin(pose.pitch);
  const z2 = y * Math.sin(pose.pitch) + z1 * Math.cos(pose.pitch);
  // Rz(roll)
  const x3 = x1 * Math.cos(pose.roll) - y2 * Math.sin(pose.roll);
  const y3 = x1 * Math.sin(pose.roll) + y2 * Math.cos(pose.roll);
  const distance = CAMERA_PHONE_HEIGHTS - z2;
  const scale = CAMERA_PHONE_HEIGHTS / distance;
  return { x: x3 * scale, y: y3 * scale, distance };
}

export const clamp01 = (value: number) => Math.min(Math.max(value, 0), 1);
export const lerp = (from: number, to: number, t: number) => from + (to - from) * t;
export const smoothstep = (t: number) => t * t * (3 - 2 * t);

/** The hero phone at rest: what the hero posters show. Almost square on, the top tipped back a little. */
export const HERO_REST: Pose = { pitch: -0.1, yaw: 0, roll: 0 };
/** The hero phone as it leaves the top of the screen: tipped back, on its way to lying down. */
export const HERO_GONE: Pose = { pitch: -0.62, yaw: 0, roll: 0 };

/**
 * How far the hero's stage has come up the screen: 0 with its top edge at the
 * foot of the viewport, 1 with its foot at the top.
 */
export function heroProgress(stageTop: number, stageHeight: number, viewportHeight: number): number {
  return clamp01((viewportHeight - stageTop) / (viewportHeight + stageHeight));
}

/**
 * The hero phone's pose. It holds its rest pose while it is still coming up
 * from the foot of the first screen, then tips back as the page carries it up.
 * `pointer` is -1..1 across the viewport and turns it a few degrees.
 */
export function heroPose(progress: number, pointer = 0): Pose {
  const tip = smoothstep(clamp01((progress - 0.22) / 0.6));
  return {
    pitch: lerp(HERO_REST.pitch, HERO_GONE.pitch, tip),
    yaw: pointer * 0.1,
    roll: 0,
  };
}

/**
 * The phone where it ends, beside Beta Access, as the old scene had it:
 * upright, its top leaning away a little so it is seen from a touch above,
 * turned towards the copy, a few degrees off true, floating over a pool of
 * light. The numbers are measured off the old page at 1440 x 900: its phone
 * was 7% narrower at the top than at the foot, leaned 3.8 degrees to the
 * left, and was turned about 20 degrees. What the Beta stills show.
 */
export const BETA_REST: Pose = { pitch: -0.19, yaw: 0.3, roll: 0.07 };
/**
 * How far above the middle of its sprite the Beta phone sits, as a share of
 * the sprite's side: room underneath for the pool of light it floats over.
 */
export const BETA_RAISE = 0.045;

/** How many viewport heights before the foot of the Beta section the phone sets off. */
export const FLIGHT_RANGE = 1.2;

/**
 * The flight's progress from the page: 0 until the foot of the Beta section is
 * FLIGHT_RANGE viewports below the foot of the screen, 1 when the two meet.
 */
export function flightProgress(sectionBottom: number, viewportHeight: number): number {
  if (viewportHeight <= 0) return 0;
  // Within a pixel of the end is the end: layout rarely lands on a whole pixel.
  if (sectionBottom - viewportHeight < 1) return 1;
  return clamp01(1 - (sectionBottom - viewportHeight) / viewportHeight / FLIGHT_RANGE);
}

/** Where the flight starts, as a share of the viewport's height from its centre: up and to the left, off screen. */
const FLIGHT_FROM = 8 / (2 * Math.tan(Math.PI / 8) * 8);
/** The phone's size as it sets off, as a share of its size on arrival. */
const FLIGHT_FROM_SCALE = 0.5 / 1.8;

/** How much of the turn is still to come: 1 until the phone is about to come into view, 0 as it lands. */
export function flightTurn(t: number): number {
  return 1 - smoothstep(clamp01((t - 0.5) / 0.5));
}

/** The pool of light under the landed phone: it comes up over the last of the flight, so nothing glows in mid-air. */
export function poolStrength(t: number): number {
  return smoothstep(clamp01((t - 0.86) / 0.14));
}

export type Flight = {
  /** Centre of the sprite, in viewport pixels. */
  x: number;
  y: number;
  /** Size, as a share of the arrival size. */
  scale: number;
  pose: Pose;
};

/**
 * The phone on its way in. The path is the old scene's: down in a straight
 * line, across on a curve that leaves the sideways travel to the end, growing
 * all the way. On top of that it turns: it arrives edge-on from the top left
 * and swings round to face the reader as it lands.
 *
 * `end` is the centre of the Beta slot in viewport pixels, read from the
 * layout, so the phone lands in the page and not at a fixed place in space.
 */
export function flight(t: number, viewport: { width: number; height: number }, end: { x: number; y: number }): Flight {
  const startX = viewport.width / 2 - FLIGHT_FROM * viewport.height;
  const startY = viewport.height / 2 - FLIGHT_FROM * viewport.height;
  const turn = flightTurn(t);
  return {
    x: lerp(startX, end.x, t * t),
    y: lerp(startY, end.y, t),
    scale: lerp(FLIGHT_FROM_SCALE, 1, t),
    pose: {
      pitch: BETA_REST.pitch + turn * 0.2,
      yaw: BETA_REST.yaw - turn * 2.2,
      roll: BETA_REST.roll + turn * 0.34,
    },
  };
}

/**
 * Time-based easing towards a target: the same pull at any frame rate.
 * `rate` is per second; 5.5 is about what the old scene's 0.08 per frame was at 60 Hz.
 */
export function approach(current: number, target: number, seconds: number, rate = 5.5): number {
  const next = current + (target - current) * (1 - Math.exp(-seconds * rate));
  return Math.abs(target - next) < 0.0004 ? target : next;
}

/** The slow drift the phone has when it is at rest: a few thousandths of a turn. Zero when motion is off. */
export function drift(seconds: number): Pose {
  return {
    pitch: Math.sin(seconds * 0.9) * 0.016,
    yaw: Math.sin(seconds * 0.62 + 1.3) * 0.03,
    roll: Math.sin(seconds * 0.5 + 0.4) * 0.008,
  };
}
