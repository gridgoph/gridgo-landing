/**
 * The landing page's phone: one 3D model, built in code, showing the real
 * GRIDGO client app, from the hero to Beta Access (src/components/phone3d).
 *
 * What this holds it to:
 * - The screens are a reviewed list keyed by content hash. Each capture was
 *   looked at in full for prices, fees, peso amounts, totals, personal details
 *   and locations before it went on the public page, and the posters are
 *   renders of those same captures. Replacing a file, even under the same
 *   name, fails here until the new image gets the same look and its hash is
 *   recorded.
 * - Nothing the scene needs comes from a third party, and three.js stays in
 *   its own chunk, fetched after the hero is up.
 * - Phones, reduced motion and machines without a usable GPU get the stills.
 * - The phone is drawn only while it can be seen, and the hero's looping
 *   motion stays behind one pause button.
 * - The journey's numbers (src/components/phone3d/journey.ts) are run for real.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(root, path), 'utf8');

// sha256 of each reviewed file.
const REVIEWED = new Map([
  // "What are you printing?" category picker
  ['/app-screens/client-design.webp', '29fd400c8896f05d96a4a46a6b5a887b9a09b145f75e76745b824df9a9eaa27f'],
  // "Your artwork", Upload from phone. The prohibited-items note is cut out
  // (one band of the same screen), so the phone does not lead with it.
  ['/app-screens/client-upload.webp', 'a8bfff150c3cce2af0bc0f05ad0e8b0237111639c569a663608523350a3cda8b'],
  // The dark app's "What are you printing?", the same screen as the light one.
  ['/app-screens/client-design-dark.webp', '6d928cb4655be87b7ce5aefbf6e4941e01b6cef1283bcf1d4bb95b759b25b95a'],
  // The dark app's "Your artwork", with the same band cut out as the light one.
  ['/app-screens/client-upload-dark.webp', '4e39ba46d9a551a4fdb9e10667763a3ae48a538d98a8b84e3fd84b7418aa63f4'],
]);
// The stills: the phone at rest in each home, rendered from the scene with the
// captures above on its screen (createStage in src/components/phone3d/stage.ts says how). Hashed for the
// same reason, and so a changed model or capture cannot ship with a stale still.
const POSTERS = new Map([
  ['/hero-phone/beta-dark-1400.webp', '61c99d9947d85a428f0010c3b470e4da8c2c58924376839a656871b62f1e8a22'],
  ['/hero-phone/beta-dark-720.webp', 'afdf0dc6de9385b2880fab720dea6ee7fe718477421f46e75d377fe264afe9f4'],
  ['/hero-phone/beta-light-1400.webp', '59949fa75a8593004cc7691eb6bed929c24f2b351a4dc198e42fbb0411edc120'],
  ['/hero-phone/beta-light-720.webp', '66698b49aa2e82f2d5b90f02e5f8ceabae438eeeaa8428a7978441da0881d93c'],
  ['/hero-phone/hero-dark-1400.webp', '73d8e59fd5c4c1642150a29e556e91ff689fa9ba3f5cd8b94d5434c985365a5b'],
  ['/hero-phone/hero-dark-720.webp', '7cd0b521e25bd15d661cab5e7420c3cdef0d2cfbc54bb815f1833b7e60d74603'],
  ['/hero-phone/hero-light-1400.webp', 'b3e63ce707c50ad3aff7b8b3b953ef3d8faa5ec2581585e5d9356248ca1c2e2b'],
  ['/hero-phone/hero-light-720.webp', '8f18af6afb6b15639f4389f472169985923f3b7f6b7c4ebc66386ad38a40f5c3'],
]);
const sha256 = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
// What the stills were rendered from: the code that draws the phone, the
// numbers that pose and frame it, and the captures on its screen. A still is a
// picture of all of that, so when any of it changes the stills are stale even
// though their own bytes are not. Render them again, then record the value
// this check prints. (Comments and spacing do not count.)
const STILLS_MADE_FROM = 'b642bfd282db7af7c911e0b3362e212ce3cf652e8712818c76cb660e23c0f2e3';

const screens = read('src/components/appScreens.ts');
const lights = [...screens.matchAll(/light:\s*'([^']+)'/g)].map((m) => m[1]);
const darks = [...screens.matchAll(/dark:\s*'([^']+)'/g)].map((m) => m[1]);
assert(lights.length >= 2, 'appScreens should list the screen for each end of the journey.');
assert.equal(darks.length, lights.length, 'Every screen needs a dark capture as well as a light one.');
for (const src of [...lights, ...darks]) {
  assert(REVIEWED.has(src), `${src} is not on the reviewed list. Check it for prices and personal details, then add it here.`);
  const file = resolve(root, 'public' + src);
  assert(existsSync(file), `${src} should exist under public/.`);
  assert.equal(sha256(file), REVIEWED.get(src), `${src} changed since it was reviewed. Look at the whole image for money, personal details and locations, then record its new sha256 here.`);
  assert(statSync(file).size < 200_000, `${src} should stay under 200 KB; it is served at 2x of 390 pt.`);
}
for (const file of readdirSync(resolve(root, 'public/app-screens'))) {
  assert(REVIEWED.has(`/app-screens/${file}`), `public/app-screens/${file} is not on the reviewed list, or is no longer used.`);
}
for (const [, alt] of screens.matchAll(/[aA]lt:\s*'([^']+)'/g)) {
  assert(!/₱|PHP\s*\d|peso|price|fee|total/i.test(alt), `Screen descriptions must not mention money: ${alt}`);
}

const journeyView = read('src/components/phone3d/PhoneJourney.tsx');
for (const home of ['hero', 'beta']) {
  for (const theme of ['light', 'dark']) {
    for (const width of [720, 1400]) {
      const name = `/hero-phone/${home}-${theme}-${width}.webp`;
      const file = resolve(root, 'public' + name);
      assert(existsSync(file), `${name} should exist: it is the phone for small screens, reduced motion and before the 3D scene loads.`);
      assert(POSTERS.has(name), `${name} is not on the list of stills.`);
      assert.equal(sha256(file), POSTERS.get(name), `${name} changed. Check it shows only a reviewed capture, then record its new sha256 here.`);
      // The Beta still is the full square, phone turned and lit: about twice the hero's bytes.
      const limit = width === 720 ? 45_000 : 100_000;
      assert(statSync(file).size < limit, `${name} should stay under ${Math.round(limit / 1000)} KB.`);
    }
  }
}
for (const file of readdirSync(resolve(root, 'public/hero-phone'))) {
  assert(POSTERS.has(`/hero-phone/${file}`), `public/hero-phone/${file} is not a still the page uses.`);
}
assert(/const POSTER_WIDTHS = \[720, 1400\] as const;/.test(journeyView) && /hero: \{ light: '\/hero-phone\/hero-light', dark: '\/hero-phone\/hero-dark' \}/.test(journeyView) && /beta: \{ light: '\/hero-phone\/beta-light', dark: '\/hero-phone\/beta-dark' \}/.test(journeyView), 'The page should use the stills this check lists.');
assert(/hero: APP_SCREENS\.design,\s*beta: APP_SCREENS\.upload,/.test(journeyView), 'The phone should open on the design screen and land on the artwork screen.');
assert(/alt=\{SCREENS\.hero\.alt\}/.test(journeyView) && /alt=\{SCREENS\.beta\.alt\}/.test(journeyView), 'Each still should describe the screen it shows.');
assert(!/visibility: ?'?hidden|\binvisible\b|hidden=\{/.test(journeyView.replace(/hidden md:block|md:hidden/g, '')), 'A still under the live canvas is made transparent, not removed, so its description still stands for the canvas.');

// Self-hosted: the scene fetches nothing but GRIDGO's own captures.
const sceneFiles = readdirSync(resolve(root, 'src/components/phone3d'));
const scene = Object.fromEntries(sceneFiles.map((file) => [file, read(`src/components/phone3d/${file}`)]));
for (const [file, source] of Object.entries(scene)) {
  assert(!/https?:\/\//.test(source), `src/components/phone3d/${file} must not name a remote URL: the scene loads nothing from a third party.`);
  assert(!/\.(hdr|exr|glb|gltf|ttf|woff2?)\b/.test(source), `src/components/phone3d/${file} should not load a model, an environment map or a font: the phone, its light and its status bar are built in code.`);
}
const pkg = JSON.parse(read('package.json'));
assert('three' in (pkg.dependencies ?? {}), 'The phone is drawn with three.js.');
for (const dep of ['@react-three/fiber', '@react-three/drei']) {
  assert(!(dep in (pkg.dependencies ?? {})), `${dep} should not come back: drei's environment presets and text load from third-party CDNs.`);
}
assert(/new PMREMGenerator\(renderer\)/.test(scene['studio.ts']) && /fromScene\(room/.test(scene['studio.ts']), 'The environment map should be baked from the studio built in code.');
assert(!/githack|3D scene/.test(read('src/legal/PrivacyPage.tsx')), '/privacy says the site loads nothing for a 3D scene from a third party; keep that true.');

// Lazy: three.js is reached only through ./live, and ./live only through a dynamic import.
const THREE_FILES = new Set(['live.ts', 'stage.ts', 'phoneModel.ts', 'studio.ts', 'screenTexture.ts']);
for (const [file, source] of Object.entries(scene)) {
  if (THREE_FILES.has(file)) continue;
  assert(!/from 'three'/.test(source), `src/components/phone3d/${file} must not import three.js: it is in the page's first bundle, or is run by the checks without a GPU.`);
  for (const heavy of THREE_FILES) {
    const module = heavy.replace(/\.ts$/, '');
    assert(!new RegExp(`^import (?!type )[^;]*from '\\./${module}(\\.ts)?'`, 'm').test(source), `src/components/phone3d/${file} may only import types from ./${module}: anything else pulls three.js in with it.`);
  }
}
assert(/import type \{ Cover, PhoneEngine \} from '\.\/engine';/.test(journeyView), 'The page should take only types from the engine: the engine itself arrives with the 3D chunk.');
assert(/const wantLive = wide && !reduceMotion && revealed && !gaveUp;/.test(journeyView), 'The scene should load only on a wide screen, with motion allowed, once the hero is up, and not again after it failed.');
assert(/const LIVE_FROM = '\(min-width: 768px\)';/.test(journeyView) && /const wide = useMediaQuery\(LIVE_FROM\);/.test(journeyView), 'Phones keep the stills.');
assert(/whenIdle\(\(\) => \{\s*void import\('\.\/live'\)/.test(journeyView), 'The 3D scene should be its own chunk, fetched with a dynamic import once the browser is idle, so the headline and buttons paint first.');
assert(/\.catch\(\(\) => \{\s*if \(!cancelled\) setGaveUp\(true\);/.test(journeyView), 'A scene that cannot load or start should leave the stills in place.');
assert(/onFailed: \(\) => \{\s*if \(!cancelled\) setGaveUp\(true\);/.test(journeyView), 'A scene that fails while running should not be started again this visit.');
assert(/started\?\.dispose\(\);[\s\S]{0,120}setCover\(UNCOVERED\);/.test(journeyView), 'Leaving the live phone (a narrow window, reduced motion turned on, the page going away) should let it go and bring the stills back.');
assert(/\$\{cover\.hero \? 'opacity-0' : ''\}/.test(journeyView) && /covered=\{cover\.beta\}/.test(journeyView), 'A still should give way only when the engine says the live phone has it covered.');
const app = read('src/App.tsx');
assert(!/from 'three'|phone3d\/(engine|live|stage)/.test(app), 'App must not import the 3D scene directly.');

// The stage: software rendering refused, never a frame without the right screen, nothing left behind if it fails.
// (What the engine does with it, frame by frame, is run for real in scripts/check-phone-engine.mjs.)
const stage = scene['stage.ts'];
assert(/failIfMajorPerformanceCaveat: !options\.allowSoftware/.test(stage), 'A software renderer should get the stills, not a slow scene.');
assert(/allowSoftware: import\.meta\.env\.DEV && /.test(journeyView), 'Software rendering may only be allowed in development.');
assert(/const texture = textures\.get\(key\(view\.home, view\.dark\)\);\s*if \(!texture\) return false;/.test(stage), 'The stage must refuse to draw a home whose screen for that theme is not ready: no blank display, no other theme.');
assert(/\} catch \(error\) \{\s*dispose\(\);\s*throw error;\s*\}/.test(stage) && /undo\.push\(\(\) => renderer\.dispose\(\)\);/.test(stage), 'A stage that fails half way through setting up should let go of what it had allocated.');
assert(/addEventListener\('webglcontextlost', onContextLost\)/.test(stage) && /stage\.onLost\?\.\(\)/.test(stage), 'A lost GPU should be passed on to the engine.');
assert(/\} finally \{\s*generator\?\.dispose\(\);/.test(scene['studio.ts']), 'The studio bake should let its room and generator go whether or not it works.');
assert(/\} catch \(error\) \{\s*stage\.dispose\(\);\s*throw error;/.test(scene['live.ts']), 'If the engine cannot be made, the stage made for it should be let go.');
const engine = scene['engine.ts'];
assert(!/setInterval|setTimeout/.test(engine + stage), 'The live phone should not run on a timer.');
assert(/Math\.min\(window\.devicePixelRatio \|\| 1, MAX_PIXEL_RATIO\)/.test(engine) && /const MAX_PIXEL_RATIO = 2;/.test(engine), 'The canvas should not be drawn above 2x.');
assert(/rig\.rotation\.set\(view\.pose\.pitch, view\.pose\.yaw, view\.pose\.roll, POSE_ORDER\);/.test(stage), 'The stage should turn the phone in the order ./journey.ts describes, so the numbers checked below are the picture drawn.');

// The licence three.js ships under asks that its notice travels with every copy.
const buildConfig = read('vite.config.ts');
assert(/license: \{ fileName: 'third-party-licenses\.txt' \}/.test(buildConfig) && /postBanner: '\/\* Licences of the bundled open-source software: \/third-party-licenses\.txt \*\/'/.test(buildConfig), 'The build should publish the bundled packages\' licences and stamp each script with where they are.');
assert(/vite build && node scripts\/prerender-legal\.mjs && node scripts\/check-build-licences\.mjs/.test(read('package.json')), '`npm run build` should end by checking the licences made it into dist/.');

// The hero's own looping motion stays controllable.
assert(/aria-label=\{playing \? 'Pause animation' : 'Play animation'\}/.test(app) && /onClick=\{\(\) => onPlayingChange\(!playing\)\}/.test(app), 'The hero needs a pause and play button.');
assert(/const playing = motionChoice \?\? !reduceMotion;/.test(app), 'Nothing should move on its own under reduced motion.');
assert(/const reduceMotion = useMediaQuery\(REDUCED_MOTION\);/.test(app) && !/useReducedMotion/.test(app), 'Reduced motion should be followed while the page is open. framer-motion\'s useReducedMotion reads it once and keeps that answer.');
assert(/<PhoneJourney dark=\{isDarkMode\} playing=\{playing\} revealed=\{heroReady\} reduceMotion=\{reduceMotion\}>/.test(app), 'The phone should know the theme, whether motion is paused, when the hero is up and whether motion is reduced.');
assert(/<HeroPhone \/>/.test(app) && /<BetaPhone \/>/.test(app) && /<BetaPhoneStill \/>/.test(app), 'The phone needs its slot in the hero, its slot beside Beta Access, and its still for the one-column layout.');
assert(/const moving = heroMoving\(\{ playing, inView, pageVisible \}\);/.test(app) && /new IntersectionObserver\(\(\[entry\]\) => setInView\(entry\.isIntersecting\)\)/.test(app) && /const pageVisible = usePageVisible\(\);/.test(app), 'The hero should know whether it is playing, on screen and in a visible tab.');
const pageVisible = read('src/utils/usePageVisible.ts');
assert(/visibilitychange/.test(pageVisible) && /\(\) => document\.visibilityState === 'visible'/.test(pageVisible), 'Tab visibility should be read from the document, so a tab opened in the background starts hidden.');
assert(/\{moving && \(\s*<div aria-hidden="true"[^>]*route_animation\.gif/.test(app.replace(/Light-lights-route-animation/g, 'route_animation')), 'The animated map should be on the page only while the hero is moving.');
assert(/id="hero"[^>]*hero-map-dark\.webp[^>]*hero-map-light\.webp/.test(app), 'The hero\'s own background should be the still map.');
for (const still of ['hero-map-dark.webp', 'hero-map-light.webp']) {
  assert(existsSync(resolve(root, 'public', still)), `public/${still} should exist: it is the map when motion is paused or reduced.`);
}
assert(/animate=\{moving \? \{ opacity: 1, y: \[0, 6, 0\] \} : \{ opacity: 1, y: 0 \}\}/.test(app) && /transition=\{moving \? /.test(app), 'The scroll arrow should hold still when the hero is paused, motion is reduced, the hero is off screen or the tab is hidden.');
assert(!/\{playing && \(/.test(app) && !/animate=\{playing \?/.test(app), 'Nothing in the hero should loop on `playing` alone.');
assert(/hero\.getBoundingClientRect\(\)\.bottom < window\.innerHeight \* 0\.5/.test(app), 'The back-to-top button should wait until the hero is mostly gone, so it never sits on the phone.');
assert(/aria-label=\{isDarkMode \? 'Switch to light mode' : 'Switch to dark mode'\}/.test(app), 'The theme toggle needs an accessible name.');
assert(/useTheme\(prepareTheme\)/.test(app), 'The page should change theme together with its phone.');
assert(/addPresenter\(\(next\) =>/.test(journeyView) && /engine\.current\?\.prepare\(next\)/.test(journeyView), 'The phone should offer to ready its stills and screens before the page changes theme.');

// One theme resolution, used by the inline script in index.html and by React.
const resolution = read('src/utils/themeResolution.ts');
assert(/saved === 'dark'\) return true;[\s\S]*saved === 'light'\) return false;[\s\S]*prefers-color-scheme: light/.test(resolution), 'A saved choice should win, and the system setting decide without one.');
assert(!/^import /m.test(resolution), 'themeResolution is inlined into index.html as text, so it must not import anything.');
const viteConfig = read('vite.config.ts');
assert(/resolveTheme\.toString\(\)/.test(viteConfig) && /paintTheme\.toString\(\)/.test(viteConfig) && /injectTo: 'head-prepend'/.test(viteConfig), 'index.html should set the theme inline, first in <head>, from the same two functions React uses.');
const themeHook = read('src/utils/useTheme.ts');
assert(/useState\(resolveTheme\)/.test(themeHook) && /paintTheme\(isDarkMode\)/.test(themeHook), 'useTheme should start from, and paint with, the shared resolution.');
assert(/system\.addEventListener\('change', follow\)/.test(themeHook), 'useTheme should follow the system setting as it changes.');
assert(/Promise\.race\(\[beforeChange\(next\), giveUp\]\)/.test(themeHook), 'A theme change should wait for the page to be ready for it, but not forever.');

// The hero's rule, run for real (src/components/heroMotion.ts).
const { heroMoving } = await import('../src/components/heroMotion.ts');
assert.equal(heroMoving({ playing: true, inView: true, pageVisible: true }), true);
for (const off of [{ playing: false }, { inView: false }, { pageVisible: false }]) {
  assert.equal(heroMoving({ playing: true, inView: true, pageVisible: true, ...off }), false, `The hero must not move with ${JSON.stringify(off)}.`);
}

// The journey, run for real (src/components/phone3d/journey.ts).
const J = await import('../src/components/phone3d/journey.ts');
const near = (a, b, why, tolerance = 1e-9) => assert(Math.abs(a - b) <= tolerance, `${why}: ${a} is not ${b}`);
const samePose = (a, b, why) => {
  for (const axis of ['pitch', 'yaw', 'roll']) near(a[axis], b[axis], `${why} (${axis})`);
};
// The stills show the rest poses, so the live phone must start and end on exactly those.
samePose(J.heroPose(0), J.HERO_REST, 'Coming up from the foot of the first screen, the hero phone holds its rest pose');
samePose(J.heroPose(0.2), J.HERO_REST, 'The hero phone is still at rest where the page first shows it');
samePose(J.heroPose(1), J.HERO_GONE, 'The hero phone is tipped right back as it leaves');
assert(J.heroPose(0.6).pitch < J.HERO_REST.pitch && J.heroPose(0.6).pitch > J.HERO_GONE.pitch, 'The hero phone tips back steadily on the way up.');
assert(Math.abs(J.heroPose(0.3, 1).yaw) <= 0.12, 'The pointer may only turn the hero phone a few degrees.');
near(J.heroProgress(900, 600, 900), 0, 'A stage just below the screen has not started');
near(J.heroProgress(-600, 600, 900), 1, 'A stage just above the screen has finished');

const viewport = { width: 1440, height: 900 };
const end = { x: 360, y: 450 };
const landed = J.flight(1, viewport, end);
near(landed.x, end.x, 'The phone lands on its slot (x)');
near(landed.y, end.y, 'The phone lands on its slot (y)');
near(landed.scale, 1, 'The phone lands at full size');
samePose(landed.pose, J.BETA_REST, 'The phone lands in the pose its still shows');
const setOff = J.flight(0, viewport, end);
assert(setOff.x < 0 && setOff.y < 0, 'The phone sets off from above the top-left corner, off screen.');
assert(setOff.scale > 0.2 && setOff.scale < 0.35, 'The phone sets off small.');
const half = J.flight(0.5, viewport, end);
near(half.y, (setOff.y + end.y) / 2, 'It comes straight down');
assert(half.x < (setOff.x + end.x) / 2, 'It leaves the sideways travel to the end.');

// The end pose is held to what it should look like, worked out from the angles
// rather than compared with them. `seen` is the camera's view of a point of
// the phone, in phone heights. The targets were measured off the old page's
// phone beside Beta Access (the design this restores) at 1440 x 900: its top
// was 0.927 of the width of its foot, and it leaned 3.8 degrees to the left.
const HALF_WIDTH = 1 / J.PHONE_ASPECT / 2;
const OLD_END = { taper: 0.927, lean: 3.8 };
const look = (pose) => {
  const top = J.seen(pose, { x: 0, y: 0.5 });
  const foot = J.seen(pose, { x: 0, y: -0.5 });
  const corner = (x, y) => J.seen(pose, { x: x * HALF_WIDTH, y: y * 0.5 });
  const corners = [-1, 1].flatMap((x) => [-1, 1].map((y) => corner(x, y)));
  const span = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  return {
    /** How much further from the camera the top of the phone is than its foot, in phone heights. 0 upright, 1 flat. */
    recedes: top.distance - foot.distance,
    /** The phone's length in the picture, as a share of its real length. 1 upright and square on, 0 edge on. */
    length: span(top, foot),
    /** The width of its top in the picture over the width of its foot. 1 upright, smaller the further it leans back. */
    taper: span(corner(-1, 1), corner(1, 1)) / span(corner(-1, -1), corner(1, -1)),
    /** The length of its right edge in the picture over its left. Under 1 when the screen is turned to the right. */
    sides: span(corner(1, 1), corner(1, -1)) / span(corner(-1, 1), corner(-1, -1)),
    /** The width of its middle in the picture, as a share of its real width. 1 square on, 0 edge on. */
    faces: span(J.seen(pose, { x: -HALF_WIDTH, y: 0 }), J.seen(pose, { x: HALF_WIDTH, y: 0 })) / (HALF_WIDTH * 2),
    /** Degrees its top is to the left of its foot in the picture. */
    lean: (Math.atan2(foot.x - top.x, top.y - foot.y) * 180) / Math.PI,
    /** How far below the middle of the picture its lowest corner is, in phone heights. */
    lowest: -Math.min(...corners.map((point) => point.y)),
  };
};
const standsUp = (view) => view.length > 0.93 && view.recedes > 0 && view.recedes < 0.3;
const beta = look(J.BETA_REST);
assert(standsUp(beta), `Beside Beta Access the phone should stand upright with its top leaning away a little, as it did in the old design, not lie down. It looks ${JSON.stringify(beta)}.`);
assert(beta.recedes > 0.1, 'The landed phone should lean back far enough to be seen from a touch above, so its top edge shows.');
assert(Math.abs(beta.taper - OLD_END.taper) < 0.02, `The landed phone should lean back as far as the old one did: its top ${OLD_END.taper} of the width of its foot. It is ${beta.taper.toFixed(3)}.`);
assert(Math.abs(beta.lean - OLD_END.lean) < 0.7, `The landed phone should lean ${OLD_END.lean} degrees to the left, as the old one did. It leans ${beta.lean.toFixed(2)}.`);
assert(beta.sides > 0.91 && beta.sides < 0.965 && beta.faces > 0.9, 'The landed phone should be turned slightly towards the copy on its right: its right edge a little shorter than its left, its screen still facing the reader.');
// The same measures must tell this pose from the ones it is not, or they prove nothing.
assert(!standsUp(look({ pitch: -0.95, yaw: -0.02, roll: 0.4 })), 'A phone lying nearly flat is not standing up, and this check should say so.');
assert(look({ pitch: 0, yaw: 0, roll: 0 }).recedes < 0.1 && Math.abs(look({ pitch: 0, yaw: 0, roll: 0 }).taper - OLD_END.taper) > 0.02, 'A phone square on to the camera is not leaning back.');
assert(Math.abs(look({ pitch: -0.36, yaw: 0.3, roll: 0.05 }).taper - OLD_END.taper) > 0.02, 'A phone leaning back twice as far as the old one is not the old pose.');
const hero = look(J.HERO_REST);
assert(hero.length > 0.95 && hero.recedes < 0.15 && Math.abs(hero.lean) < 0.5, 'Under the headline the phone should stand upright and square on.');
assert.equal(J.POSE_ORDER, 'ZXY', 'The three angles are applied yaw, then pitch, then roll: what `seen` works out and the stage draws.');
// `seen` itself, on cases with an obvious answer.
near(J.seen({ pitch: 0, yaw: 0, roll: 0 }, { x: 0.2, y: 0.5 }).y, 0.5, 'Square on, a point is where it is');
near(J.seen({ pitch: -Math.PI / 2, yaw: 0, roll: 0 }, { x: 0, y: 0.5 }).y, 0, 'Flat on its back, the top of the phone is straight behind its middle', 1e-9);
near(J.seen({ pitch: -Math.PI / 2, yaw: 0, roll: 0 }, { x: 0, y: 0.5 }).distance, J.CAMERA_PHONE_HEIGHTS + 0.5, 'and half a phone further away');
near(J.seen({ pitch: 0, yaw: 0, roll: Math.PI / 2 }, { x: 0, y: 0.5 }).x, -0.5, 'A quarter turn of roll puts the top to the left');
assert(J.seen({ pitch: 0, yaw: 0.5, roll: 0 }, { x: 0, y: 0, z: 0.1 }).x > 0, 'Yaw turns the screen to the right.');
assert(J.seen({ pitch: 0, yaw: 0.5, roll: 0 }, { x: -HALF_WIDTH, y: 0 }).distance < J.seen({ pitch: 0, yaw: 0.5, roll: 0 }, { x: HALF_WIDTH, y: 0 }).distance, 'and brings its left edge nearer.');

near(J.flightTurn(1), 0, 'The turn is finished on landing');
near(J.flightTurn(0.5), 1, 'The turn has not started before the phone comes into view');
near(J.poolStrength(0.86), 0, 'Nothing glows under a phone in mid-air');
near(J.poolStrength(1), 1, 'The pool of light is up when the phone has landed');
const early = look(J.flight(0.5, viewport, end).pose);
assert(early.faces < 0.45 && beta.faces > early.faces + 0.45, 'The phone should arrive edge-on and swing round to face the reader as it lands.');

// The phone floats over its pool of light, as the old one did, and the whole
// picture stays inside the square it is drawn in, all the way through the
// flight. Shares of the sprite's side, measured from its middle.
{
  const pool = /const POOL = \{ below: ([\d.]+), width: ([\d.]+), height: ([\d.]+), behind: [\d.]+ \} as const;/.exec(scene['stage.ts']);
  assert(pool, 'This check reads the pool of light from POOL in stage.ts.');
  const [below, width, height] = pool.slice(1).map(Number);
  const foot = beta.lowest * J.SPRITE_PHONE - J.BETA_RAISE;
  assert(below - foot > 0.05 && below - foot < 0.12, `The landed phone should hover clear of its pool of light: the middle of the pool ${((below - foot) * 100).toFixed(1)}% of the square below the phone's lowest corner.`);
  assert(below + height / 2 <= 0.5 && width < 0.9, 'The pool of light should fit inside the square, or its edge is cut off.');
  assert(/rig\.position\.y = BETA_RAISE \* spriteUnits;/.test(scene['stage.ts']), 'The stage should raise the Beta phone by BETA_RAISE, which this check allows for.');
  const depth = 0.03; // half the phone's thickness, generously, in phone heights
  for (let t = 0.5; t <= 1.0001; t += 0.01) {
    const pose = J.flight(Math.min(1, t), viewport, end).pose;
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-depth, depth]) {
      const point = J.seen(pose, { x: x * HALF_WIDTH, y: y * 0.5, z });
      const across = Math.abs(point.x) * J.SPRITE_PHONE;
      const up = point.y * J.SPRITE_PHONE + J.BETA_RAISE;
      assert(across < 0.49 && up < 0.49 && up > -0.49, `At ${t.toFixed(2)} of the flight a corner of the phone leaves the square it is drawn in (${across.toFixed(3)} across, ${up.toFixed(3)} up).`);
    }
  }
}
near(J.flightProgress(900 + 900 * J.FLIGHT_RANGE, 900), 0, 'The flight has not started a full range before the foot of the section');
near(J.flightProgress(900.4, 900), 1, 'Within a pixel of the end is the end');
near(J.flightProgress(300, 900), 1, 'Past the section the phone stays landed, so it leaves with the page');
near(J.flightProgress(900 + 540, 900), 0.5, 'Half-way through the range is half-way through the flight');
// Easing by time: two half steps land where one whole step does, so 120 Hz is not twice as fast as 60 Hz.
near(J.approach(J.approach(0, 1, 1 / 120), 1, 1 / 120), J.approach(0, 1, 1 / 60), 'Easing should not depend on the frame rate', 1e-9);
near(J.approach(0.9998, 1, 1 / 60), 1, 'Easing should arrive, not creep for ever');
for (const seconds of [0, 1.3, 7, 60]) {
  const sway = J.drift(seconds);
  assert(Math.abs(sway.pitch) < 0.03 && Math.abs(sway.yaw) < 0.05 && Math.abs(sway.roll) < 0.02, 'The drift at rest should stay barely there.');
}
// The stills are of this model, in these poses, framed like this, showing these captures.
{
  const code = (file) => read(`src/components/phone3d/${file}`).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s+/g, ' ');
  const madeFrom = createHash('sha256')
    .update(['stage.ts', 'phoneModel.ts', 'studio.ts', 'screenTexture.ts', 'statusBarPaths.ts'].map(code).join('\n'))
    .update(JSON.stringify([J.HERO_REST, J.BETA_REST, J.BETA_RAISE, J.POSE_ORDER, J.PHONE_ASPECT, J.SPRITE_PHONE, J.CAMERA_PHONE_HEIGHTS, J.HERO_STAGE, J.heroStageInSprite()]))
    .update([...REVIEWED.values()].join('\n'))
    .digest('hex');
  assert.equal(
    madeFrom,
    STILLS_MADE_FROM,
    `The phone, a rest pose, its framing or a capture changed since the stills in public/hero-phone were rendered, so they no longer match the live phone. Render all eight again (createStage in src/components/phone3d/stage.ts says how), record their hashes above, and set STILLS_MADE_FROM to ${madeFrom}.`,
  );
}

// The hero stage is a window onto the square sprite. It must sit inside it and show the top of the phone.
const window_ = J.heroStageInSprite();
assert(window_.x > 0 && window_.y > 0 && window_.x + window_.width < 1 && window_.y + window_.height < 1, 'The hero stage should lie inside the sprite.');
near(window_.x + window_.width / 2, 0.5, 'The hero stage is centred on the phone');
const phoneTop = 0.5 - J.SPRITE_PHONE / 2;
assert(window_.y < phoneTop && window_.y + window_.height > phoneTop && window_.y + window_.height < 0.5 + J.SPRITE_PHONE / 2, 'The hero stage should show the top of the phone and cut it off above its foot.');
near(J.SPRITE_PHONE, 1 / 1.3, 'The Beta slot is 1.3 phone heights square in src/index.css');
assert(/width: calc\(var\(--phone-h\) \* 1\.3\);/.test(read('src/index.css')), 'The Beta slot should be 1.3 phone heights square, matching the sprite.');
assert(/left: `\$\{-HERO_STAGE\.side \* 100\}%`/.test(journeyView) && /top: `\$\{\(-HERO_STAGE\.above \/ HERO_STAGE\.visible\) \* 100\}%`/.test(journeyView), 'The hero stage should be laid out from the same numbers the camera uses.');

// The photograph of a notched phone, the stock model and the HTML phone are gone; keep them gone.
for (const gone of ['public/GIRDGO_PHONE.png', 'public/smartphone.glb', 'public/smartphone_GRIDGO.glb', 'src/components/AppPhone.tsx', 'src/components/PhoneScene.tsx']) {
  assert(!existsSync(resolve(root, gone)), `${gone} should stay removed.`);
}

console.log('hero phone ok');
