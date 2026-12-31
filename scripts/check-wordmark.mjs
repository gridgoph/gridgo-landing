/**
 * GO in the GRIDGO wordmark is yellow lettering with nothing behind it:
 * #f7bf00 on a light surface, #ffde58 on a dark one, whichever theme the page
 * is in. On the brand yellow it keeps a dark edge so it can still be read, and
 * GRID and the dots beside it turn dark in both themes.
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const read = (path) => readFileSync(new URL('../src/' + path, import.meta.url), 'utf8');
const files = readdirSync(new URL('../src', import.meta.url), { recursive: true }).filter((f) => f.endsWith('.tsx'));

// Every rule that touches the letters, in order, applied as a browser would.
const rules = [...read('index.css').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]*\.wordmark-go[^{}]*)\{([^}]*)\}/g)].flatMap(
  ([, selectors, body]) =>
    selectors.split(',').map((selector) => ({
      classes: selector.match(/\.[\w-]+/g).map((c) => c.slice(1)),
      style: Object.fromEntries(
        body.split(';').filter((d) => d.trim()).map((d) => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).trim()]),
      ),
    })),
);
function styleOf(html, dark) {
  const own = html.match(/class="([^"]*wordmark-go[^"]*)">GO</)[1].split(' ');
  const has = new Set(dark ? [...own, 'dark'] : own);
  return rules
    .filter((rule) => rule.classes.every((c) => has.has(c)))
    .sort((a, b) => a.classes.length - b.classes.length)
    .reduce((style, rule) => ({ ...style, ...rule.style }), {});
}
const light = (hex) =>
  [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);

/**
 * Run the bar's own watcher over a small page: GO fixed near the top, the yellow
 * section further down. The edge must be on exactly while the two boxes meet.
 */
async function checkBar({ watchOverlap }) {
  const page = { scroll: 0, go: { top: 34, height: 24 }, section: { top: 900, height: 900 }, width: 1000, shift: 0 };
  const box = (top, height, left, width) => ({ top, bottom: top + height, left, right: left + width });
  const eventTarget = () => ({
    addEventListener: (type, run) => live.push({ type, run }),
    removeEventListener: (type, run) => live.splice(live.findIndex((l) => l.type === type && l.run === run), 1),
  });
  const live = [];
  let resized = null;
  const watched = [];
  const body = {}, lockup = {};
  const go = { parentElement: lockup, getBoundingClientRect: () => box(page.go.top + page.shift, page.go.height, 130, 34) };
  const section = { getBoundingClientRect: () => box(page.section.top - page.scroll, page.section.height, 0, page.width) };
  const saved = ['window', 'document', 'ResizeObserver'].map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]);
  const set = (key, value) => Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  set('window', { ...eventTarget(), visualViewport: eventTarget() });
  set('document', { body });
  set('ResizeObserver', class {
    constructor(run) { resized = run; }
    observe(node) { watched.push(node); }
    disconnect() { resized = null; }
  });
  const fire = (type) => live.filter((l) => l.type === type).forEach((l) => l.run());
  try {
    let over = null, middle = null;
    const start = () => watchOverlap(go, section, (...now) => { [over, middle] = now; });
    const truth = () => {
      const a = go.getBoundingClientRect(), b = section.getBoundingClientRect();
      return Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0;
    };

    // Landscape phone, small phone, phone, desktop, tall desktop. The bar stays put; the section fills the window.
    for (const height of [390, 667, 844, 1080, 1440]) {
      page.section = { top: height, height: Math.max(height, 700) };
      page.scroll = 0;
      let watch = start();
      assert.equal(over, false, `${height}px: no edge over the hero.`);
      assert.equal(middle, false, `${height}px: GRID keeps the page's colour over the hero.`);
      const turns = [], inkTurns = [];
      for (page.scroll = 0; page.scroll <= height * 3 + 700; page.scroll++) {
        const before = over, inkBefore = middle;
        fire('scroll');
        assert.equal(over, truth(), `${height}px window, scrolled ${page.scroll}px`);
        if (over !== before) turns.push(page.scroll);
        if (middle !== inkBefore) inkTurns.push(page.scroll);
      }
      // From the first pixel under GO until the last one has left its top.
      assert.deepEqual(turns, [height - 58 + 1, height + page.section.height - 34], `${height}px`);
      // GRID has no edge, so it turns where the yellow passes the middle of the letters.
      assert.deepEqual(inkTurns, [height - 46 + 1, height + page.section.height - 46], `${height}px: GRID`);
      watch.stop();

      // A direct link lands on the section before anything scrolls.
      page.scroll = height - 88;
      watch = start();
      assert.equal(over, false, `${height}px: the section stops 88px down, below GO.`);
      watch.stop();
      page.scroll = height;
      watch = start();
      assert.equal(over, true, `${height}px: opened inside the section.`);
      watch.stop();
    }

    page.section = { top: 844, height: 900 };
    page.scroll = 844 - 70;
    const watch = start();
    assert.equal(over, false);
    // Rotation or zoom moves the section and changes the letters without a scroll.
    page.go = { top: 34, height: 48 };
    fire('resize');
    assert.equal(over, true, 'Larger letters reach the section.');
    page.go = { top: 34, height: 24 };
    page.section.top = 700;
    fire('resize');
    assert.equal(over, true, 'A shorter window moves the section under GO.');
    // Late content above moves the section with no scroll or resize event.
    page.section.top = 1000;
    resized();
    assert.equal(over, false, 'The page grew above the section.');
    assert(watched.includes(section) && watched.includes(body) && watched.includes(lockup), 'Page, section and lockup sizes are watched.');
    // The bar slides in from 24px above.
    page.section.top = page.scroll + 10;
    page.section.height = 20;
    page.shift = -24;
    watch.measure();
    assert.equal(over, true);
    page.shift = 0;
    watch.measure();
    assert.equal(over, false);
    watch.stop();
    assert.equal(live.length, 0, 'Nothing is left listening.');
    assert.equal(resized, null);
  } finally {
    for (const [key, own] of saved) own ? Object.defineProperty(globalThis, key, own) : delete globalThis[key];
  }
}

const vite = await createServer({ logLevel: 'error', appType: 'custom', optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, hmr: false, watch: null } });
try {
  const { GridgoLogo, WordmarkGo } = await vite.ssrLoadModule('/src/components/BrandMarks.tsx');
  const logo = (on) => renderToStaticMarkup(createElement(GridgoLogo, { on }));
  const go = (on) => renderToStaticMarkup(createElement(WordmarkGo, { on }));
  assert.match(logo(), />\s*GRID<span class="wordmark-go">GO<\/span>/, 'The word stays GRIDGO in one line of text.');

  for (const [name, html, dark, colour] of [
    ['light page', logo(), false, '#f7bf00'],
    ['dark page', logo(), true, '#ffde58'],
    ['dark surface on a light page', go('dark'), false, '#ffde58'],
    ['dark surface on a dark page', go('dark'), true, '#ffde58'],
    ['yellow on a light page', logo('yellow'), false, '#f7bf00'],
    ['yellow on a dark page', logo('yellow'), true, '#f7bf00'],
  ]) {
    const style = styleOf(html, dark);
    assert.equal(style.color, colour, name);
    assert.equal(style.background, 'transparent', name);
    assert(!style['-webkit-text-stroke'], `${name}: a stroke covers the letters in browsers without paint-order on text.`);
    const edges = style['text-shadow']?.match(/#[0-9a-f]{6}/g);
    const edge = edges?.[0];
    assert.equal(!!edge, name.startsWith('yellow'), `${name}: only yellow needs an edge.`);
    if (edge) {
      assert(contrast(edge, '#ffde58') > 4.5 && contrast(edge, colour) > 4.5, `${name}: the edge separates GO from the field.`);
      assert.deepEqual([edges.length, new Set(edges).size], [8, 1], 'One dark edge goes all the way round.');
    }
  }

  // GRID and the dots, as [classes, colour in light, colour in dark]. Without ink they follow the page.
  const mark = (ink) => {
    const html = renderToStaticMarkup(createElement(GridgoLogo, { on: 'yellow', ink }));
    return { dots: [...html.matchAll(/<div class="([^"]*rounded-full)">/g)].map((m) => m[1]), word: html.match(/<span class="([^"]*)">GRID/)[1] };
  };
  const plain = mark(false), ink = mark(true);
  assert.deepEqual([plain.dots.length, ink.dots.length], [9, 9]);
  assert.equal(plain.dots.filter((c) => c.includes('bg-black dark:bg-white')).length, 6, 'The dots follow the page.');
  assert(plain.dots[2].includes('bg-[var(--color-primary)]') && !/text-|shadow/.test(plain.word.replace('text-xl', '') + plain.dots.join()), 'No ink away from yellow.');
  assert(!/dark:/.test([ink.word, ...ink.dots].join(' ')), 'On yellow the theme changes nothing.');
  assert(ink.word.split(' ').includes('text-black') && !/bg-|shadow/.test(ink.word), 'GRID is dark, with nothing behind the word.');
  const tone = { 'bg-black': '#000000', 'bg-gray-600': '#4b5563' };
  ink.dots.forEach((classes, i) => {
    if (i === 2) return assert.match(classes, /bg-\[#f7bf00\] shadow-\[0_0_0_1px_#000001\]/, 'The lit dot is yellow with a dark ring.');
    const colour = tone[classes.split(' ').find((c) => c.startsWith('bg-'))];
    assert(colour && contrast(colour, '#ffde58') > 4.5, `Dot ${i + 1} can be seen on yellow.`);
  });

  await checkBar(await vite.ssrLoadModule('/src/utils/watchOverlap.ts'));
} finally {
  await vite.close();
}

// No page draws its own GO, and the fixed surfaces name themselves.
for (const file of files) {
  assert(!/GRID\s*<span/.test(read(file)), `${file}: use WordmarkGo for GO.`);
}
const app = read('App.tsx');
const footer = app.slice(app.indexOf('<footer className="bg-[#050505]'));
assert(footer.includes('GRID<WordmarkGo on="dark" />'), 'The footer is dark in both themes.');
assert.equal(read('desk/DeskPage.tsx').match(/GRID<WordmarkGo on="dark" \/>/g)?.length, 2, 'The desk is dark in both themes.');
assert(read('components/OpenerIntro.tsx').includes('GRID<WordmarkGo on="yellow" />'), 'The intro sits on yellow.');
assert(/<section id="features" className="[^"]*bg-\[#FFDE58\]/.test(app), 'Features is the yellow section the bar passes over.');
assert(
  /getElementById\('features'\)[\s\S]*?watchOverlap\(go\.current, section, \(over, middle\) => \{\s*setOverYellow\(over\);\s*setMostlyYellow\(middle\);\s*\}\)/.test(app) &&
    app.includes('onUpdate={() => requestAnimationFrame(() => measureGo.current?.())}') &&
    app.includes("<GridgoLogo goRef={go} on={overYellow && !isOpen ? 'yellow' : undefined} ink={mostlyYellow && !isOpen} />"),
  'The bar changes GO, GRID and the dots over the yellow section, but not over the open menu.',
);

console.log('wordmark ok');
