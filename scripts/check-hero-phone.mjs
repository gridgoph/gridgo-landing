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
  // "On the way to you". The map is blurred: the demo order's drop-off origin
  // could not be traced, so no rider or drop-off position is published.
  ['/app-screens/client-track.webp', 'b403cf90f8383bf93cf19d3d6e83fea782907cb37511f28413c368815be0af7c'],
  // The dark app's "What are you printing?", the same screen as the light one.
  ['/app-screens/client-design-dark.webp', '6d928cb4655be87b7ce5aefbf6e4941e01b6cef1283bcf1d4bb95b759b25b95a'],
  // The dark app's page for a delivered demo order ("Event flyers, A5, 200
  // pcs"), captured 2026-12-05. One band is cut: the check-window countdown.
  // Not the live map the light capture shows: the demo order had already
  // been delivered.
  ['/app-screens/client-track-dark.webp', '868b0f288f4ecc57d064b50a8f406d5c7ddf9ed2b7b082047e8738b426d0a87f'],
]);
// The stills: the phone at rest in each home, rendered from the scene with the
// captures above on its screen (PhoneEngine.still says how). Hashed for the
// same reason, and so a changed model or capture cannot ship with a stale still.
const POSTERS = new Map([
  ['/hero-phone/beta-dark-1400.webp', '6829272d59fbae6f892177d3d1f7b8f9077e446f52ab4ce4be4b758cf0dd1fb9'],
  ['/hero-phone/beta-dark-720.webp', '62a15359f557cfd690c8df05ea1b92bc3000d916bd7ef902620e1be56ba90ec9'],
  ['/hero-phone/beta-light-1400.webp', '1ba87ef87b9c6a6b5dbde50eb284a3c73823f1e4bed35199e1deadcca3df6a00'],
  ['/hero-phone/beta-light-720.webp', '16af6dc3dd0cc4908e8bcea9f0cd5d9a95da4f0d4cbea5c4c91112d235561301'],
  ['/hero-phone/hero-dark-1400.webp', '73d8e59fd5c4c1642150a29e556e91ff689fa9ba3f5cd8b94d5434c985365a5b'],
  ['/hero-phone/hero-dark-720.webp', '7cd0b521e25bd15d661cab5e7420c3cdef0d2cfbc54bb815f1833b7e60d74603'],
  ['/hero-phone/hero-light-1400.webp', 'b3e63ce707c50ad3aff7b8b3b953ef3d8faa5ec2581585e5d9356248ca1c2e2b'],
  ['/hero-phone/hero-light-720.webp', '8f18af6afb6b15639f4389f472169985923f3b7f6b7c4ebc66386ad38a40f5c3'],
]);
const sha256 = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');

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
      assert(statSync(file).size < 150_000, `${name} should stay under 150 KB.`);
    }
  }
}
for (const file of readdirSync(resolve(root, 'public/hero-phone'))) {
  assert(POSTERS.has(`/hero-phone/${file}`), `public/hero-phone/${file} is not a still the page uses.`);
}
assert(/const POSTER_WIDTHS = \[720, 1400\] as const;/.test(journeyView) && /hero: \{ light: '\/hero-phone\/hero-light', dark: '\/hero-phone\/hero-dark' \}/.test(journeyView) && /beta: \{ light: '\/hero-phone\/beta-light', dark: '\/hero-phone\/beta-dark' \}/.test(journeyView), 'The page should use the stills this check lists.');
assert(/hero: APP_SCREENS\.design,\s*beta: APP_SCREENS\.track,/.test(journeyView), 'The phone should open on the design screen and land on the tracking screen.');
assert(/alt=\{screenAlt\(SCREENS\.hero, dark\)\}/.test(journeyView) && /alt=\{screenAlt\(SCREENS\.beta, dark\)\}/.test(journeyView), 'Each still should describe the screen it shows, in the page\'s theme.');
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

// Lazy: three.js is reached only through the engine, and the engine only through a dynamic import.
const THREE_FILES = new Set(['engine.ts', 'phoneModel.ts', 'studio.ts', 'screenTexture.ts']);
for (const [file, source] of Object.entries(scene)) {
  if (THREE_FILES.has(file)) continue;
  assert(!/from 'three'/.test(source), `src/components/phone3d/${file} is in the page's first bundle and must not import three.js.`);
  for (const heavy of THREE_FILES) {
    const module = heavy.replace(/\.ts$/, '');
    assert(!new RegExp(`^import (?!type )[^;]*from '\\./${module}'`, 'm').test(source), `src/components/phone3d/${file} may only import types from ./${module}: anything else pulls three.js into the first bundle.`);
  }
}
assert(/void import\('\.\/engine'\)/.test(journeyView), 'The 3D scene should be its own chunk, fetched with a dynamic import.');
assert(/const wantLive = wide && !reduceMotion && revealed && !gaveUp;/.test(journeyView), 'The scene should load only on a wide screen, with motion allowed, once the hero is up, and not again after it failed.');
assert(/const LIVE_FROM = '\(min-width: 768px\)';/.test(journeyView), 'Phones keep the stills.');
assert(/whenIdle\(\(\) => \{\s*void import\('\.\/engine'\)/.test(journeyView), 'The scene should wait for the browser to be idle, so the headline and buttons paint first.');
assert(/\.catch\(\(\) => \{\s*if \(!cancelled\) setGaveUp\(true\);/.test(journeyView), 'A scene that cannot load or start should leave the stills in place.');
const app = read('src/App.tsx');
assert(!/from 'three'|phone3d\/engine/.test(app), 'App must not import the 3D scene directly.');

// The engine: software rendering refused, drawn only when seen, stopped when hidden.
const engine = scene['engine.ts'];
assert(/failIfMajorPerformanceCaveat: !options\.allowSoftware/.test(engine), 'A software renderer should get the stills, not a slow scene.');
assert(/allowSoftware: import\.meta\.env\.DEV && /.test(journeyView), 'Software rendering may only be allowed in development.');
assert(/if \(this\.disposed \|\| this\.frame \|\| document\.visibilityState !== 'visible'\) return;/.test(engine), 'No frame should be asked for while the tab is hidden.');
assert(/if \(again && document\.visibilityState === 'visible'\) this\.frame = requestAnimationFrame\(this\.tick\);/.test(engine), 'The loop should run on only while something is moving and the tab is visible.');
assert(/new IntersectionObserver\(/.test(engine) && /if \(!onScreen\) \{/.test(engine), 'The phone should not be drawn while it is off screen.');
assert(/addEventListener\('webglcontextlost'/.test(engine) && /this\.options\.onLost\(\)/.test(engine), 'A lost GPU should hand the page back to its stills.');
assert(!/setInterval|setTimeout/.test(engine), 'The engine should not run on a timer.');
assert(/Math\.min\(window\.devicePixelRatio \|\| 1, MAX_PIXEL_RATIO\)/.test(engine), 'The canvas should not be drawn above 2x.');

// The hero's own looping motion stays controllable.
assert(/aria-label=\{playing \? 'Pause animation' : 'Play animation'\}/.test(app) && /onClick=\{\(\) => onPlayingChange\(!playing\)\}/.test(app), 'The hero needs a pause and play button.');
assert(/const playing = motionChoice \?\? !reduceMotion;/.test(app), 'Nothing should move on its own under reduced motion.');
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
assert(J.BETA_REST.pitch < 0 && J.BETA_REST.yaw > 0, 'At rest beside Beta Access the phone leans back and turns its screen to the copy.');
near(J.flightTurn(1), 0, 'The turn is finished on landing');
near(J.flightTurn(0.5), 1, 'The turn has not started before the phone comes into view');
near(J.poolStrength(0.8), 0, 'Nothing glows under a phone in mid-air');
near(J.poolStrength(1), 1, 'The pool of light is up when the phone has landed');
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
