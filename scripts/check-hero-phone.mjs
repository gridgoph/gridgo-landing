/**
 * The landing page's phone shows the real GRIDGO client app, not a generic
 * 3D model. The screens are a reviewed list keyed by content hash: each image
 * was looked at in full for prices, fees, peso amounts, totals, personal
 * details and locations before it went on the public page. Replacing a file,
 * even under the same name, fails here until the new image gets the same look
 * and its hash is recorded.
 * The tour must also stay controllable: a pause button, and no autoplay under
 * reduced motion.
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
]);
const sha256 = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');

const screens = read('src/components/appScreens.ts');
const sources = [...screens.matchAll(/src:\s*'([^']+)'/g)].map((m) => m[1]);
assert(sources.length >= 3, 'appScreens should list the tour screens.');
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
for (const [, alt] of screens.matchAll(/alt:\s*'([^']+)'/g)) {
  assert(!/₱|PHP\s*\d|peso|price|fee|total/i.test(alt), `Screen descriptions must not mention money: ${alt}`);
}

const phone = read('src/components/AppPhone.tsx');
assert(/aria-label=\{playing \? 'Pause the app tour' : 'Play the app tour'\}/.test(phone), 'The tour needs a pause and play button.');
assert(/choice \?\? !reduceMotion/.test(phone), 'The tour must not play on its own under reduced motion.');
assert(/IntersectionObserver/.test(phone) && /visibilitychange/.test(phone), 'The tour should pause off-screen and in a hidden tab.');
assert(/intersectionRatio >= IN_VIEW_RATIO/.test(phone) && /ref=\{screen\}/.test(phone), 'The tour should wait until enough of the app screen itself is in view.');
assert(/const running = revealed && firstLoaded && playing && inView && tabVisible;/.test(phone), 'The tour should not start before the opener reveals the hero and the first screen has loaded.');
assert(/onError=\{\(\) => setFailed\(true\)\}/.test(phone), 'A screen that fails to load should be hidden, not shown as a broken image.');
assert(/load=\{i === 0 \|\| wanted\}/.test(phone), 'Only the first screen should load before the phone is seen or a step is picked.');

const app = read('src/App.tsx');
assert(/<HeroPhone revealed=\{revealed\} \/>/.test(app), 'The hero should render the real-app phone and tell it when the hero is revealed.');

// The generic 3D phone and its CDN dependencies are gone; keep them gone.
const pkg = JSON.parse(read('package.json'));
for (const dep of ['three', '@react-three/fiber', '@react-three/drei']) {
  assert(!(dep in (pkg.dependencies ?? {})), `${dep} should not come back: the hero is not a 3D model.`);
}
assert(!existsSync(resolve(root, 'public/smartphone.glb')), 'The generic phone GLB should stay removed.');
assert(!/githack|3D scene/.test(read('src/legal/PrivacyPage.tsx')), '/privacy should not describe a 3D scene the site no longer loads.');

console.log('hero phone ok');
