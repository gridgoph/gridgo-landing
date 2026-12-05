/**
 * Writes /privacy, /delete-account and /terms into the build as real HTML.
 *
 * Google Play's reviewers may fetch these URLs without running JavaScript, and
 * an SPA shell is an empty <div id="root">. This renders each legal route with
 * the same component tree the browser uses (src/AppRoutes.tsx, via
 * src/prerender.ts), puts the result inside dist/index.html's #root, and saves
 * it as dist/<route>.html. nginx serves that file for the bare path
 * (`try_files $uri $uri.html ...` in deploy/nginx.conf), and the browser
 * hydrates it (src/main.tsx).
 *
 * Runs after `vite build`, as part of `npm run build`.
 */
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { createServer } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');
const template = readFileSync(resolve(dist, 'index.html'), 'utf8');
const EMPTY_ROOT = '<div id="root"></div>';
assert(template.includes(EMPTY_ROOT), 'dist/index.html should have an empty #root to fill.');

const escapeHtml = (text) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// dist/index.html already carries the inline script that sets the theme
// before first paint (vite.config.ts), so these pages inherit it. Without
// JavaScript the page simply stays light.
assert(template.includes('data-theme-boot'), 'dist/index.html should carry the theme script these pages rely on.');
assert(template.indexOf('<meta charset') > 0 && template.indexOf('<meta charset') < 1024, 'The theme script must leave <meta charset> within the first 1024 bytes.');

const vite = await createServer({
  root,
  logLevel: 'error',
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, watch: null },
});

try {
  const { renderRoute, LEGAL_PAGES, PRIVACY_CONTACT } = await vite.ssrLoadModule('/src/prerender.ts');
  for (const page of LEGAL_PAGES) {
    const body = await renderRoute(page.path);
    assert(body.includes('<h1'), `${page.path} rendered without its heading; got the Suspense fallback?`);
    assert(body.includes(PRIVACY_CONTACT), `${page.path} should name the privacy contact in its HTML.`);

    const head = [
      `<title>${escapeHtml(page.title)}</title>`,
      `<meta name="description" content="${escapeHtml(page.description)}" />`,
      `<link rel="canonical" href="https://gridgo.talasora.com${page.path}" />`,
    ].join('\n  ');
    const html = template
      .replace(/<title>[^<]*<\/title>/, () => head)
      .replace(EMPTY_ROOT, () => `<div id="root">${body}</div>`);

    const out = resolve(dist, `.${page.path}.html`);
    writeFileSync(out, html);
    console.log(`prerendered ${page.path} -> dist${page.path}.html (${Math.round(html.length / 1024)} KB)`);
  }
} finally {
  await vite.close();
}
