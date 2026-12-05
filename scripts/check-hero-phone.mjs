/**
 * The landing page's phone shows the real GRIDGO client app, not a generic
 * 3D model. The screens are a reviewed list: each one was looked at for prices,
 * fees, peso amounts, totals and personal details before it went on the public
 * page, so a new capture has to be added here on purpose, after the same look.
 * The tour must also stay controllable: a pause button, and no autoplay under
 * reduced motion.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(root, path), 'utf8');

const REVIEWED = new Set([
  '/app-screens/client-design.webp', // "What are you printing?" category picker
  '/app-screens/client-upload.webp', // "Your artwork", Upload from phone
  '/app-screens/client-track.webp', // "On the way to you", live map
]);

const screens = read('src/components/appScreens.ts');
const sources = [...screens.matchAll(/src:\s*'([^']+)'/g)].map((m) => m[1]);
assert(sources.length >= 3, 'appScreens should list the tour screens.');
for (const src of sources) {
  assert(REVIEWED.has(src), `${src} is not on the reviewed list. Check it for prices and personal details, then add it here.`);
  const file = resolve(root, 'public' + src);
  assert(existsSync(file), `${src} should exist under public/.`);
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

const app = read('src/App.tsx');
assert(/<HeroPhone \/>/.test(app), 'The hero should render the real-app phone.');

// The generic 3D phone and its CDN dependencies are gone; keep them gone.
const pkg = JSON.parse(read('package.json'));
for (const dep of ['three', '@react-three/fiber', '@react-three/drei']) {
  assert(!(dep in (pkg.dependencies ?? {})), `${dep} should not come back: the hero is not a 3D model.`);
}
assert(!existsSync(resolve(root, 'public/smartphone.glb')), 'The generic phone GLB should stay removed.');
assert(!/githack|3D scene/.test(read('src/legal/PrivacyPage.tsx')), '/privacy should not describe a 3D scene the site no longer loads.');

console.log('hero phone ok');
