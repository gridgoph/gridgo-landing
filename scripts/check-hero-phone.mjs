/**
 * The landing page's phone shows the real GRIDGO client app, not a generic
 * 3D model. The screens are a reviewed list keyed by content hash: each image
 * was looked at in full for prices, fees, peso amounts, totals, personal
 * details and locations before it went on the public page. Replacing a file,
 * even under the same name, fails here until the new image gets the same look
 * and its hash is recorded.
 * Every screen has a light and a dark capture, and the phone shows the one
 * that matches the page: the visitor's saved choice or, without one, their
 * system setting, on <html> before first paint. The phone presents a capture
 * only once it is decoded and keeps its last screen through slow and failed
 * loads.
 * The hero's motion must stay controllable: one pause button stops the tour,
 * the wordmark's copies, the animated map and the arrow, and none of them
 * runs on its own under reduced motion.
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
  // (one band of the same screen), so the hero does not lead with it.
  ['/app-screens/client-upload.webp', 'a8bfff150c3cce2af0bc0f05ad0e8b0237111639c569a663608523350a3cda8b'],
  // "On the way to you". The map is blurred: the demo order's drop-off origin
  // could not be traced, so no rider or drop-off position is published.
  ['/app-screens/client-track.webp', 'b403cf90f8383bf93cf19d3d6e83fea782907cb37511f28413c368815be0af7c'],
  // The dark app's "What are you printing?", the same screen as the light one.
  ['/app-screens/client-design-dark.webp', '6d928cb4655be87b7ce5aefbf6e4941e01b6cef1283bcf1d4bb95b759b25b95a'],
  // The dark app's "Your artwork", with the same band cut out as the light one.
  ['/app-screens/client-upload-dark.webp', '4e39ba46d9a551a4fdb9e10667763a3ae48a538d98a8b84e3fd84b7418aa63f4'],
  // The dark app's page for a delivered demo order ("Event flyers, A5, 200
  // pcs"), captured 2026-12-05. One band is cut: the check-window countdown.
  // Not the live map the light capture shows: the demo order had already
  // been delivered.
  ['/app-screens/client-track-dark.webp', '868b0f288f4ecc57d064b50a8f406d5c7ddf9ed2b7b082047e8738b426d0a87f'],
]);
const sha256 = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');

const screens = read('src/components/appScreens.ts');
const lights = [...screens.matchAll(/light:\s*'([^']+)'/g)].map((m) => m[1]);
const darks = [...screens.matchAll(/dark:\s*'([^']+)'/g)].map((m) => m[1]);
assert(lights.length >= 3, 'appScreens should list the tour screens.');
assert.equal(darks.length, lights.length, 'Every screen needs a dark capture as well as a light one.');
const sources = [...lights, ...darks];
for (const src of sources) {
  assert(REVIEWED.has(src), `${src} is not on the reviewed list. Check it for prices and personal details, then add it here.`);
  const file = resolve(root, 'public' + src);
  assert(existsSync(file), `${src} should exist under public/.`);
  assert.equal(sha256(file), REVIEWED.get(src), `${src} changed since it was reviewed. Look at the whole image for money, personal details and locations, then record its new sha256 here.`);
  assert(statSync(file).size < 200_000, `${src} should stay under 200 KB; it is served at 2x of 390 pt.`);
}
for (const file of readdirSync(resolve(root, 'public/app-screens'))) {
  assert(REVIEWED.has(`/app-screens/${file}`), `public/app-screens/${file} is not on the reviewed list.`);
}
for (const [, alt] of screens.matchAll(/[aA]lt:\s*'([^']+)'/g)) {
  assert(!/₱|PHP\s*\d|peso|price|fee|total/i.test(alt), `Screen descriptions must not mention money: ${alt}`);
}

const phone = read('src/components/AppPhone.tsx');
assert(/aria-label=\{playing \? 'Pause animation' : 'Play animation'\}/.test(phone), 'The hero needs a pause and play button.');
assert(/onClick=\{\(\) => onPlayingChange\(!playing\)\}/.test(phone), 'The pause button should hand its state to the hero section, which owns all of the hero\'s motion.');
assert(/IntersectionObserver/.test(phone) && /visibilitychange/.test(phone), 'The tour should pause off-screen and in a hidden tab.');
assert(/intersectionRatio >= IN_VIEW_RATIO/.test(phone) && /ref=\{screen\}/.test(phone), 'The tour should wait until enough of the app screen itself is in view.');
assert(/const running = revealed && firstLoaded && playing && inView && tabVisible && shown\.step === active;/.test(phone), 'A step\'s time should not run before the opener reveals the hero, the first screen has loaded and the step\'s own screen is showing.');
assert(/onError=\{\(\) => setState\('failed'\)\}/.test(phone) && /state === 'loaded' \? '' : 'opacity-0'/.test(phone), 'A screen that has not loaded, or failed, should be hidden, not shown blank or as a broken image.');
assert(/image\.decode\(\)/.test(read('src/components/captures.ts')), 'A capture should be decoded before the phone presents it.');
assert(/if \(live && ok\) setShown\(\{ step, dark \}\);/.test(phone), 'The phone should change step or theme only when the capture is ready, and keep its last screen if it is not.');
assert(/place=\{i < shown\.step \? 'before' : i > shown\.step \? 'after' : 'current'\}/.test(phone), 'The screens should slide to the step that is ready, not the one just asked for.');
assert(/<Splash dark=\{dark\} \/>/.test(phone), 'The phone needs its theme-matched placeholder for before the first capture arrives.');
assert(/<HeroWordmark live=\{arrived && playing && stageInView && tabVisible\} \/>/.test(phone), 'The pause button should stop the wordmark\'s copies too.');
assert(/load=\{i === 0 \|\| wanted\}/.test(phone), 'Only the first screen should load before the phone is seen or a step is picked.');
assert(/src=\{load \? screenSrc\(screen, dark\) : undefined\}/.test(phone), 'A screen should show the capture for its theme.');
assert(/const shown = usePresented\(active, dark, STEP_SCREENS, screen\);/.test(phone), 'The hero phone should follow the page theme and the picked step through usePresented.');
assert(/<PhoneFrame dark=\{dark\}>\s*<div ref=\{screen\} id=\{screenId\} className=\{`absolute inset-0 \$\{shown\.inTheme \? '' : HIDDEN\}`\}>/.test(phone), 'The phone should take the page\'s theme and hide a capture from the other one.');
assert(/addPresenter\(\(next\) =>/.test(phone), 'Each phone should offer to ready its screen before the page changes theme.');
assert(/if \(reduceMotion \|\| typeof window === 'undefined'\) return 0;/.test(phone), 'The scroll response should not run under reduced motion.');

const css = read('src/index.css');
assert(/@media \(prefers-reduced-motion: reduce\) \{\s*\.hero-wordmark-echo \{\s*animation: none;/.test(css), 'The wordmark copies should hold still under reduced motion.');
assert(/\.hero-wordmark\[data-live='false'\] \.hero-wordmark-echo \{\s*animation-play-state: paused;/.test(css), 'The wordmark copies should rest while the hero is out of sight.');

assert(/\.hero-wordmark-echoes \{[^}]*mask-image: linear-gradient\(to bottom, #000 26%, transparent 30\.5%\);/.test(css), 'The wordmark copies should be masked off at the top of the solid letters, so no outline crosses them.');
assert(/100% \{\s*opacity: 0;\s*transform: translate3d\(0, -34%, 0\);/.test(css), 'The wordmark copies should rise straight up and only a little, clear of the nav.');
assert(/const ECHOES = 3;/.test(phone), 'Three wordmark copies are enough; more of them tangle.');
assert(/data-held=\{!wanted\}/.test(phone) && /@media \(max-width: 1023\.98px\) \{[\s\S]*?\.hero-stage-wordmark\[data-held='true'\] \{\s*opacity: 0;/.test(css), 'Below lg the big wordmark should wait until the phone has been seen.');

const app = read('src/App.tsx');
assert(/<HeroPhone revealed=\{revealed\} arrived=\{arrived\} dark=\{Boolean\(isDarkMode\)\} playing=\{playing\} onPlayingChange=\{setChoice\} \/>/.test(app), 'The hero should render the real-app phone, tell it when the hero is revealed, which theme the page is in and whether the hero is playing.');
assert(/const playing = choice \?\? !reduceMotion;/.test(app), 'The hero must not move on its own under reduced motion.');
assert(/\{playing && \(\s*<div aria-hidden="true"[^>]*route_animation\.gif/.test(app.replace(/Light-lights-route-animation/g, 'route_animation')), 'The animated map should be on the page only while the hero is playing.');
assert(/id="hero"[^>]*hero-map-dark\.webp[^>]*hero-map-light\.webp/.test(app), 'The hero\'s own background should be the still map.');
for (const still of ['hero-map-dark.webp', 'hero-map-light.webp']) {
  assert(existsSync(resolve(root, 'public', still)), `public/${still} should exist: it is the map when motion is paused or reduced.`);
}
assert(/animate=\{playing \? \{ opacity: 1, y: \[0, 6, 0\] \} : \{ opacity: 1, y: 0 \}\}/.test(app), 'The scroll arrow should hold still when the hero is paused or motion is reduced.');
assert(/hero\.getBoundingClientRect\(\)\.bottom < window\.innerHeight \* 0\.5/.test(app), 'The back-to-top button should wait until the hero is mostly gone, so it never sits on the phone.');
assert(/aria-label=\{isDarkMode \? 'Switch to light mode' : 'Switch to dark mode'\}/.test(app), 'The theme toggle needs an accessible name.');
assert(/useTheme\(prepareTheme\)/.test(app), 'The page should change theme together with its phones.');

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

// The generic 3D phone and its CDN dependencies are gone; keep them gone.
const pkg = JSON.parse(read('package.json'));
for (const dep of ['three', '@react-three/fiber', '@react-three/drei']) {
  assert(!(dep in (pkg.dependencies ?? {})), `${dep} should not come back: the hero is not a 3D model.`);
}
assert(!existsSync(resolve(root, 'public/smartphone.glb')), 'The generic phone GLB should stay removed.');
assert(!/githack|3D scene/.test(read('src/legal/PrivacyPage.tsx')), '/privacy should not describe a 3D scene the site no longer loads.');

console.log('hero phone ok');
