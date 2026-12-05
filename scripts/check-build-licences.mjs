/**
 * Run at the end of `npm run build`, against dist/.
 *
 * The site ships other people's code, three.js above all, and its licence (MIT)
 * allows that on one condition: the copyright notice and the permission notice
 * go with every copy. Vite writes each bundled package's licence into
 * dist/third-party-licenses.txt and stamps every script with where to find it
 * (vite.config.ts). This fails the build if the file, three.js's notice in it,
 * or the stamp on the chunk that carries three.js is missing.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');
const squash = (text) => text.replace(/\s+/g, ' ').trim();

const file = resolve(dist, 'third-party-licenses.txt');
assert(existsSync(file), 'dist/third-party-licenses.txt is missing: build.license in vite.config.ts writes it.');
const licences = readFileSync(file, 'utf8');

// The notice as three.js itself ships it, word for word.
const three = JSON.parse(readFileSync(resolve(root, 'node_modules/three/package.json'), 'utf8'));
const notice = readFileSync(resolve(root, 'node_modules/three/LICENSE'), 'utf8');
assert(/Copyright/.test(notice) && /Permission is hereby granted/.test(notice), 'node_modules/three/LICENSE no longer reads like the MIT licence: look at it before shipping.');
assert(licences.includes(`## three - ${three.version}`), `The licence file should name three ${three.version}, the version in the bundle.`);
assert(squash(licences).includes(squash(notice)), "The licence file should carry three.js's copyright and permission notice in full.");

const STAMP = '/* Licences of the bundled open-source software: /third-party-licenses.txt */';
const scripts = readdirSync(resolve(dist, 'assets')).filter((name) => name.endsWith('.js'));
const withThree = scripts.filter((name) => readFileSync(resolve(dist, 'assets', name), 'utf8').includes('WebGLRenderer'));
assert(withThree.length >= 1, 'No built script contains three.js. Has the 3D chunk been renamed or removed?');
for (const name of scripts) {
  // Near the top: the entry script has Vite's own preload list ahead of it.
  const head = readFileSync(resolve(dist, 'assets', name), 'utf8').slice(0, 4000);
  assert(head.includes(STAMP), `dist/assets/${name} should say where the licences are.`);
}

console.log(`licences ok: three ${three.version} notice published, ${scripts.length} scripts stamped`);
