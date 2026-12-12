import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
assert.match(read('../src/AppRoutes.tsx'), /<Route path="\/invite" element={<InviteRoute \/>} \/>/);
assert.match(read('../src/routes.tsx'), /InviteRoute = lazy\([\s\S]*?import\('\.\/InvitePage'\)/);
const nginx = read('../deploy/nginx.conf');
assert.match(nginx, /location ~\* \^\/invite\/\?\$ \{[^}]*try_files \/index\.html =404;[^}]*Referrer-Policy "no-referrer"/);

const code = '3F2A9C0B1D2E3F4A5B6C7D8E';
const play = 'https://play.google.com/store/apps/details?id=ph.gridgo.client&hl=en';
const apple = '/download?platform=iphone#early-access';
const android = 'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 Mobile Safari/537.36';
const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';
const ipad = 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';
const desktop = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15';

const vite = await createServer({
  logLevel: 'error',
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, watch: null },
});
try {
  const { inviteCode } = await vite.ssrLoadModule('/src/utils/invite.ts');
  const { InvitePage } = await vite.ssrLoadModule('/src/InvitePage.tsx');
  const { EarlyAccessSection } = await vite.ssrLoadModule('/src/DownloadPage.tsx');
  const render = (url, child) => renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: [url] }, child),
  ).replaceAll('&amp;', '&');

  function checkLinks(search, userAgent, expectedCode, highlight, maxTouchPoints = 0) {
    assert.equal(inviteCode(search), expectedCode);
    const html = render('/invite' + search, createElement(InvitePage, { userAgent, maxTouchPoints }));
    assert.equal(html.match(/href="\/"/g)?.length, 2);
    assert.match(html, /GRIDGO home/);
    assert.match(html, /Visit home/);
    const links = html.match(/<a [^>]*>[\s\S]*?<\/a>/g).filter(link => link.includes('Store Download Link'));
    assert.equal(links.length, 2);
    const [google, ios] = links;
    assert.match(google, /Play Store Download Link/);
    assert.match(ios, /App Store Download Link/);
    const playUrl = google.match(/href="([^"]+)"/)[1];
    assert.equal(playUrl, expectedCode ? play + '&referrer=code%3D' + code : play);
    // The Android app reads the code key inside the decoded install referrer.
    const referrer = new URL(playUrl).searchParams.get('referrer');
    assert.equal(new URLSearchParams(referrer ?? '').get('code'), expectedCode);
    assert.equal(ios.match(/href="([^"]+)"/)[1], apple);
    assert.equal(google.includes('bg-[var(--color-primary)]'), highlight === 'android');
    assert.equal(ios.includes('bg-[var(--color-primary)]'), highlight === 'iphone');
    if (expectedCode) {
      assert.match(html, new RegExp('<code [^>]*>' + code + '</code>'));
      assert.match(html, />Copy<\/button>/);
    } else {
      assert.doesNotMatch(html, /<code |referrer=|>Copy<\/button>/);
      assert(!html.includes(code));
    }
  }

  checkLinks('?code=' + code, android, code, 'android');
  checkLinks('?src=event&code=%20' + code.toLowerCase() + '%20', iphone, code, 'iphone');
  checkLinks('?code=' + code, ipad, code, 'iphone');
  checkLinks('?code=' + code, desktop, code, 'iphone', 5);
  checkLinks('?code=' + code, desktop, code, null, 1);
  checkLinks('?code=' + code, desktop, code, null);
  checkLinks('?code=' + code, 'Windows NT 10.0', code, null, 5);
  for (const query of [
    '', '?code=', '?invite=' + code, '?code=' + code.slice(1), '?code=' + code + 'F',
    '?code=Z' + code.slice(1), '?code=' + code + '%26src%3Dother', '?code=' + code + '&code=' + code,
  ]) {
    checkLinks(query, iphone, null, 'iphone');
  }
  const earlyAccess = render(apple, createElement(EarlyAccessSection));
  assert.match(earlyAccess, /Apple ID email/);
  assert.match(earlyAccess, /TestFlight/);
  assert.match(render('/download', createElement(EarlyAccessSection)), /Google Play email/);
  console.log('Invite links, codes, store highlights and early access OK');
} finally {
  await vite.close();
}
