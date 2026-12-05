/**
 * The live phone's engine (src/components/phone3d/engine.ts), run for real.
 *
 * The engine has no three.js in it, so it runs here as it is, against a page
 * and a stage this file controls: where things are on screen, whether the tab
 * is visible, which screens have loaded, and which frames the browser has been
 * asked for. What is checked is what happens, not how the source reads:
 *
 * - no frame reaches the canvas, and no still gives way, before the right
 *   screen for the page's theme is ready; a screen that arrives late is drawn
 *   even when motion is paused; a screen that fails is asked for again;
 * - a still gives way in the same step that puts the phone on the canvas, so
 *   between a screen loading and the next frame nothing is missing;
 * - nothing is drawn while the phone is out of view or the tab is hidden;
 * - a change of theme never shows the other theme's screen, not even until
 *   the next frame;
 * - a failure while drawing, or a lost GPU, lets everything go and hands the
 *   page back to its stills;
 * - the phone lands in its slot, in the pose its still shows.
 *
 * Also here: the screens the stage keeps (src/components/phone3d/screens.ts),
 * with an upload that throws, and the media query the page follows for
 * reduced motion, live.
 */
import assert from 'node:assert/strict';

// ── A page ───────────────────────────────────────────────────────────────────

function eventTarget() {
  const handlers = new Map();
  return {
    handlers,
    addEventListener(type, handler) {
      if (!handlers.has(type)) handlers.set(type, new Set());
      handlers.get(type).add(handler);
    },
    removeEventListener(type, handler) {
      handlers.get(type)?.delete(handler);
    },
    fire(type, event = {}) {
      for (const handler of [...(handlers.get(type) ?? [])]) handler(event);
    },
    listening() {
      return [...handlers.values()].reduce((total, set) => total + set.size, 0);
    },
  };
}

const VIEW = { width: 1440, height: 900 };
let page;
let frames;
let nextFrame;
let clock;
let observers;

function freshPage() {
  page = { window: eventTarget(), document: eventTarget() };
  frames = [];
  nextFrame = 1;
  clock = 1000;
  observers = [];
  globalThis.window = Object.assign(page.window, { innerWidth: VIEW.width, innerHeight: VIEW.height, devicePixelRatio: 1 });
  globalThis.document = Object.assign(page.document, { visibilityState: 'visible' });
  globalThis.requestAnimationFrame = (run) => {
    frames.push({ id: nextFrame, run });
    return nextFrame++;
  };
  globalThis.cancelAnimationFrame = (id) => {
    frames = frames.filter((frame) => frame.id !== id);
  };
  const Observer = class {
    constructor(callback) {
      this.callback = callback;
      this.live = true;
      observers.push(this);
    }
    observe() {}
    disconnect() {
      this.live = false;
    }
  };
  globalThis.IntersectionObserver = Observer;
  globalThis.ResizeObserver = Observer;
  Object.defineProperty(globalThis, 'performance', { value: { now: () => clock }, configurable: true, writable: true });
}

/** Lets the browser run the frames it was asked for, `count` times over, 16 ms apart. Returns how many ran. */
function run(count = 1) {
  let ran = 0;
  for (let i = 0; i < count; i++) {
    clock += 16;
    const due = frames;
    frames = [];
    for (const frame of due) {
      frame.run(clock);
      ran++;
    }
  }
  return ran;
}
/** Lets promises that have settled run their callbacks. */
const settle = () => new Promise((resolve) => setImmediate(resolve));

function box(rect) {
  return {
    rect,
    children: [],
    getBoundingClientRect() {
      return { ...this.rect, width: this.rect.right - this.rect.left, height: this.rect.bottom - this.rect.top };
    },
    appendChild(child) {
      child.parent = this;
    },
  };
}

// ── A stage ──────────────────────────────────────────────────────────────────

const id = (home, dark) => `${home}|${dark ? 'dark' : 'light'}`;

function fakeStage() {
  const ready = new Set();
  const waiting = new Map();
  return {
    canvas: { style: { visibility: 'hidden', transform: '' }, parent: null },
    onLost: null,
    draws: [],
    asked: [],
    disposed: 0,
    failNextDraw: false,
    ready: (home, dark) => ready.has(id(home, dark)),
    load(home, dark) {
      this.asked.push(id(home, dark));
      if (ready.has(id(home, dark))) return Promise.resolve(true);
      return new Promise((resolve) => {
        const list = waiting.get(id(home, dark)) ?? [];
        list.push(resolve);
        waiting.set(id(home, dark), list);
      });
    },
    /** The screen arrives (or fails to), as the network decides. */
    async arrive(home, dark, ok = true) {
      if (ok) ready.add(id(home, dark));
      for (const resolve of waiting.get(id(home, dark)) ?? []) resolve(ok);
      waiting.delete(id(home, dark));
      await settle();
    },
    setSize() {},
    draw(view) {
      if (this.failNextDraw) throw new Error('the GPU said no');
      if (!ready.has(id(view.home, view.dark))) return false;
      this.draws.push({ home: view.home, dark: view.dark, pose: { ...view.pose }, landed: view.landed, visibility: document.visibilityState });
      return true;
    },
    dispose() {
      this.disposed++;
    },
  };
}

// ── The engine under test ────────────────────────────────────────────────────

freshPage();
const { PhoneEngine } = await import('../src/components/phone3d/engine.ts');
const J = await import('../src/components/phone3d/journey.ts');

/** The page at the top: the hero's stage rising from the foot of the first screen, Beta Access far below. */
const AT_TOP = {
  hero: { left: 400, right: 1040, top: 640, bottom: 1320 },
  heroClip: { left: 0, right: 1440, top: 0, bottom: 1000 },
  beta: { left: 60, right: 660, top: 8150, bottom: 8750 },
  betaSection: { left: 0, right: 1440, top: 8000, bottom: 8900 },
};
/** The page scrolled by `y`. */
const scrolled = (y) => Object.fromEntries(Object.entries(AT_TOP).map(([name, rect]) => [name, { ...rect, top: rect.top - y, bottom: rect.bottom - y }]));
/** Scrolled until the foot of the Beta section meets the foot of the screen: where the phone has landed. */
const AT_BETA = scrolled(8000);

function setUp({ layout = AT_TOP, dark = false, playing = true } = {}) {
  freshPage();
  const stage = fakeStage();
  const els = { hero: box(layout.hero), heroClip: box(layout.heroClip), beta: box(layout.beta), betaSection: box(layout.betaSection), layer: box({ left: 0, right: VIEW.width, top: 0, bottom: VIEW.height }) };
  const covers = [];
  let failed = 0;
  const engine = new PhoneEngine({ stage, ...els, dark, playing, onCover: (cover) => covers.push({ ...cover }), onFailed: () => failed++ });
  return {
    engine,
    stage,
    els,
    covers,
    failures: () => failed,
    cover: () => covers.at(-1) ?? { hero: false, beta: false },
    moveTo(next) {
      for (const name of Object.keys(next)) els[name].rect = next[name];
      page.window.fire('scroll');
    },
  };
}

const shown = (t) => t.stage.canvas.style.visibility === 'visible';

// 1. Nothing is shown before its screen is ready.
{
  const t = setUp();
  t.engine.start();
  assert.deepEqual(t.stage.asked.sort(), ['beta|light', 'hero|light'], 'Starting should ask for both homes\' screens in the page\'s theme.');
  // Everything that could ask for a frame does, before any screen has arrived.
  for (const observer of observers) observer.callback([{ isIntersecting: true }]);
  page.window.fire('resize');
  page.window.fire('pointermove', { clientX: 300, pointerType: 'mouse' });
  page.window.fire('scroll');
  run(5);
  assert.equal(t.stage.draws.length, 0, 'Nothing should be drawn before the hero\'s screen is ready.');
  assert(!shown(t), 'The canvas should stay hidden until a frame with its screen has been drawn.');
  assert(!t.covers.some((cover) => cover.hero || cover.beta), 'No still should give way before the live phone has a screen to show.');
  assert.equal(frames.length, 0, 'With nothing to draw, no more frames should be asked for.');

  await t.stage.arrive('hero', false);
  assert.equal(frames.length, 1, 'A screen arriving should ask for a frame.');
  run();
  assert.equal(t.stage.draws.length, 1, 'The first frame should be drawn once the screen is there.');
  assert.deepEqual({ home: t.stage.draws[0].home, dark: t.stage.draws[0].dark }, { home: 'hero', dark: false });
  assert(shown(t) && t.stage.canvas.parent === t.els.hero, 'The canvas should be shown in the hero\'s stage.');
  assert.deepEqual(t.cover(), { hero: true, beta: false }, 'The hero still gives way; the Beta still stays, its screen has not arrived.');

  // The other home's screen fails: the hero carries on, and the Beta still keeps its place.
  await t.stage.arrive('beta', false, false);
  run(3);
  assert.deepEqual(t.cover(), { hero: true, beta: false }, 'A failed Beta screen must leave the Beta still in place.');
  t.engine.dispose();
}

// 2. A screen that arrives late is drawn even when motion is paused, in place and at rest. One that fails is asked for again.
{
  const t = setUp({ layout: AT_BETA, playing: false });
  t.engine.start();
  run(3);
  assert.equal(t.stage.draws.length, 0);
  assert(!shown(t) && !t.cover().beta, 'With no screen yet, the Beta still has the slot.');

  await t.stage.arrive('beta', false, false);
  run(3);
  assert.equal(t.stage.draws.length, 0, 'A screen that failed to load must not put a blank phone on the page.');
  assert(!shown(t) && !t.cover().beta, 'After a failed load the Beta still must still be there.');
  const askedBefore = t.stage.asked.filter((name) => name === 'beta|light').length;
  clock += 1000;
  page.window.fire('scroll');
  run();
  assert.equal(t.stage.asked.filter((name) => name === 'beta|light').length, askedBefore, 'A failed screen should not be asked for again straight away.');
  clock += 4000;
  page.window.fire('scroll');
  run();
  assert.equal(t.stage.asked.filter((name) => name === 'beta|light').length, askedBefore + 1, 'A failed screen should be asked for again the next time it is needed.');

  await t.stage.arrive('beta', false);
  assert.equal(frames.length, 1, 'A screen arriving should ask for a frame even though motion is paused.');
  run();
  assert.equal(t.stage.draws.length, 1, 'The late screen should be drawn.');
  const draw = t.stage.draws[0];
  assert.deepEqual({ home: draw.home, dark: draw.dark, landed: draw.landed }, { home: 'beta', dark: false, landed: 1 });
  assert.deepEqual(draw.pose, J.BETA_REST, 'A phone that takes over from the still at rest should be in the still\'s pose, not flying in.');
  assert(shown(t) && t.stage.canvas.parent === t.els.layer, 'The canvas should be shown in the flight layer.');
  assert.equal(t.stage.canvas.style.transform, 'translate3d(60.00px, 150.00px, 0) scale(1.0000)', 'The landed phone should sit exactly on its slot.');
  assert.deepEqual(t.cover(), { hero: false, beta: true });
  run(5);
  assert.equal(frames.length, 0, 'Paused and at rest, the phone should ask for no more frames.');
  assert.equal(t.stage.draws.length, 1, 'Paused and at rest, nothing more should be drawn.');
  t.engine.dispose();
}

// 2b. The same when the visitor came down from the hero: the still holds the slot, and the phone takes over in place.
{
  const t = setUp({ playing: false });
  t.engine.start();
  await t.stage.arrive('hero', false);
  run(2);
  t.moveTo(AT_BETA);
  run(5);
  assert(!shown(t) && !t.cover().beta && frames.length === 0, 'With no Beta screen, nothing flies: the still has the slot.');
  await t.stage.arrive('beta', false);
  run();
  assert.deepEqual(t.stage.draws.at(-1).pose, J.BETA_REST, 'Taking over from a still that is already showing, the phone should be at rest in its slot.');
  assert.equal(t.stage.canvas.style.transform, 'translate3d(60.00px, 150.00px, 0) scale(1.0000)');
  t.engine.dispose();
}

// 2c. The hand-off at Beta Access, both sides of it. The still gives way in
// the step that draws the phone, not when its screen finishes loading: with
// the next frame held back, the slot must not be left with neither.
{
  const t = setUp({ layout: AT_BETA, playing: false });
  // Every time the page is told a still may go, the canvas must already be showing the phone.
  const gaps = [];
  const told = t.covers.push.bind(t.covers);
  t.covers.push = (cover) => {
    if (cover.beta && !shown(t)) gaps.push({ ...cover });
    return told(cover);
  };
  t.engine.start();
  run(3);
  await t.stage.arrive('beta', false); // decoded; the browser has not run a frame yet
  assert.equal(t.stage.draws.length, 0);
  assert(!shown(t), 'No frame has run, so the canvas is still hidden.');
  assert.equal(t.cover().beta, false, 'A screen finishing loading must not take the Beta still away: nothing has been drawn to stand in its place.');
  // The tab is hidden before that frame can run, and stays hidden a while.
  document.visibilityState = 'hidden';
  page.document.fire('visibilitychange');
  run(5);
  assert(!shown(t) && t.cover().beta === false && t.stage.draws.length === 0, 'For as long as no frame is drawn, the still keeps the slot.');
  document.visibilityState = 'visible';
  page.document.fire('visibilitychange');
  run();
  assert.equal(t.stage.draws.length, 1);
  assert(shown(t) && t.cover().beta, 'The first frame puts the phone on the canvas and only then lets the still go.');
  assert.deepEqual(gaps, [], 'The still was let go before the canvas showed the phone.');
  t.engine.dispose();

  // The other side: coming down from the hero, the live phone flies in, so
  // the slot is empty by design before it lands. The still must already be
  // out of the way when the slot scrolls into view, or it would sit there
  // and vanish as the phone arrives.
  const f = setUp({ playing: false });
  f.engine.start();
  await f.stage.arrive('hero', false);
  await f.stage.arrive('beta', false);
  assert.equal(f.cover().beta, false, 'Not before a frame.');
  run(2);
  assert.equal(f.cover().beta, true, 'With its screen held and the slot out of sight, the live phone has the slot.');
  f.moveTo(scrolled(7300)); // the flight has begun; the phone is still off screen, up and to the left
  run();
  assert(!shown(f) && f.cover().beta, 'While the phone is on its way the still stays out of the slot.');
  assert(f.stage.draws.every((draw) => draw.home === 'hero'), 'and nothing is drawn for a phone that is off screen.');
  f.engine.dispose();
}

// 3. Nothing is drawn out of view or in a hidden tab.
{
  const t = setUp({ layout: scrolled(1360) }); // the stage's foot is 40 px above the top of the screen
  t.engine.start();
  await t.stage.arrive('hero', false);
  await t.stage.arrive('beta', false);
  run(20);
  assert.equal(t.stage.canvas.parent, t.els.hero, 'A stage this close should have the canvas put back in it, ready.');
  assert.equal(t.stage.draws.length, 0, 'Nothing should be drawn while the hero\'s stage is above the screen.');
  assert.equal(frames.length, 0, 'An unseen phone should ask for no frames.');

  // In the viewport, but below the foot of the section that cuts it off.
  t.moveTo({ hero: { left: 400, right: 1040, top: 700, bottom: 880 }, heroClip: { left: 0, right: 1440, top: -300, bottom: 690 } });
  run(5);
  assert.equal(t.stage.draws.length, 0, 'Nothing should be drawn for the part of the stage its section cuts off.');

  t.moveTo(AT_TOP);
  run();
  assert.equal(t.stage.draws.length, 1, 'Scrolled into view, the phone should be drawn in that same frame.');
  run(10);
  assert(t.stage.draws.length > 5 && frames.length === 1, 'In view and playing, the phone drifts: frames keep coming.');

  // The tab is hidden with a frame already asked for.
  const queued = frames[0];
  const before = t.stage.draws.length;
  document.visibilityState = 'hidden';
  page.document.fire('visibilitychange');
  assert.equal(frames.length, 0, 'Hiding the tab should cancel the frame already asked for.');
  queued.run(clock + 16); // a browser that runs it anyway
  page.window.fire('scroll');
  run(5);
  assert.equal(t.stage.draws.length, before, 'Nothing should be drawn into a hidden tab.');
  assert(!t.stage.draws.some((draw) => draw.visibility !== 'visible'));
  document.visibilityState = 'visible';
  page.document.fire('visibilitychange');
  run(2);
  assert(t.stage.draws.length > before, 'Back in view, the phone should draw again.');

  // Paused: it settles and stops.
  t.engine.setPlaying(false);
  run(200);
  const settledAt = t.stage.draws.length;
  run(20);
  assert.equal(frames.length, 0, 'Paused, the hero phone should come to rest and stop asking for frames.');
  assert.equal(t.stage.draws.length, settledAt);
  assert.deepEqual(t.stage.draws.at(-1).pose, J.heroPose(J.heroProgress(640, 680, 900)), 'Paused and settled, the hero phone should be exactly where the page puts it.');
  t.engine.dispose();
}

// 4. A change of theme never shows the other theme's screen.
{
  const t = setUp({ playing: false });
  t.engine.start();
  await t.stage.arrive('hero', false);
  await t.stage.arrive('beta', false);
  run(3);
  assert.deepEqual(t.cover(), { hero: true, beta: true });
  const light = t.stage.draws.length;

  // The page commits to dark before the dark screens have arrived (its wait for them timed out).
  void t.engine.prepare(true);
  t.engine.setTheme(true);
  assert(!shown(t), 'The canvas holds a light frame: it should be hidden the moment the page turns dark.');
  assert.deepEqual(t.cover(), { hero: false, beta: false }, 'Both stills should be back, in the page\'s theme, until the dark screens arrive.');
  run(5);
  assert.equal(t.stage.draws.length, light, 'Nothing should be drawn in the old theme, or with no screen, while the new one loads.');

  await t.stage.arrive('hero', true, false);
  run(5);
  assert(!shown(t) && !t.cover().hero, 'If the dark screen fails, the dark still stays.');
  assert(!t.stage.draws.slice(light).some((draw) => !draw.dark), 'The light screen must never be drawn on the dark page.');

  clock += 5000;
  page.window.fire('scroll');
  run();
  await t.stage.arrive('hero', true);
  run();
  assert.equal(t.stage.draws.length, light + 1, 'The phone should be drawn again once the dark screen is ready.');
  assert.equal(t.stage.draws.at(-1).dark, true);
  assert(shown(t) && t.cover().hero);
  await t.stage.arrive('beta', true);
  run();
  assert.deepEqual(t.cover(), { hero: true, beta: true });
  t.engine.dispose();
}

// 4b. With the new theme's screens already held, which is the usual case (the
// page waits for them before it changes), the canvas never holds the old
// theme's frame on the new page: not in the next frame, now.
{
  const visibleFrame = (t) => (shown(t) ? t.stage.draws.at(-1) : null);

  // In the hero.
  const t = setUp({ playing: false });
  t.engine.start();
  for (const dark of [false, true]) for (const home of ['hero', 'beta']) await t.stage.arrive(home, dark);
  run(3);
  assert.deepEqual(visibleFrame(t) && { home: visibleFrame(t).home, dark: visibleFrame(t).dark }, { home: 'hero', dark: false });
  const reports = t.covers.length;
  const pose = { ...t.stage.draws.at(-1).pose };
  t.engine.setTheme(true); // the page commits to dark; no frame has run since
  assert(visibleFrame(t), 'With the dark screen held, the phone should stay on the page through a change of theme.');
  assert.equal(visibleFrame(t).dark, true, 'The moment the page turns dark the visible canvas must hold a dark frame, not wait for the next frame with a light one.');
  assert.deepEqual(visibleFrame(t).pose, pose, 'The redrawn frame should be the same phone in the same pose.');
  assert.deepEqual(t.cover(), { hero: true, beta: true }, 'Nothing should flicker back to a still when the screen is ready.');
  assert(t.covers.slice(reports).every((cover) => cover.hero && cover.beta), 'Neither still should have been brought back on the way.');
  t.engine.dispose();

  // Landed at Beta Access, with its pool of light up.
  const b = setUp({ layout: AT_BETA, playing: false, dark: true });
  b.engine.start();
  for (const dark of [false, true]) for (const home of ['hero', 'beta']) await b.stage.arrive(home, dark);
  run(3);
  assert.deepEqual({ home: visibleFrame(b).home, dark: visibleFrame(b).dark, landed: visibleFrame(b).landed }, { home: 'beta', dark: true, landed: 1 });
  b.engine.setTheme(false);
  assert.deepEqual({ home: visibleFrame(b).home, dark: visibleFrame(b).dark, landed: visibleFrame(b).landed }, { home: 'beta', dark: false, landed: 1 }, 'At Beta Access too, the frame on the canvas should change theme with the page, pool of light and all.');
  assert.deepEqual(b.cover(), { hero: false, beta: true });
  b.engine.dispose();

  // Where a frame may not be drawn, the canvas is hidden and the still stands in, rather than the old frame staying.
  const hidden = setUp({ playing: false });
  hidden.engine.start();
  for (const dark of [false, true]) for (const home of ['hero', 'beta']) await hidden.stage.arrive(home, dark);
  run(3);
  const before = hidden.stage.draws.length;
  document.visibilityState = 'hidden';
  page.document.fire('visibilitychange');
  hidden.engine.setTheme(true);
  assert.equal(hidden.stage.draws.length, before, 'A change of theme in a hidden tab should draw nothing.');
  assert(!shown(hidden) && !hidden.cover().hero, 'and should leave the still, not the old theme\'s frame, in the hero.');
  document.visibilityState = 'visible';
  page.document.fire('visibilitychange');
  run();
  assert(shown(hidden) && hidden.stage.draws.at(-1).dark === true && hidden.cover().hero, 'Back in view, the phone is drawn in the new theme and takes over again.');
  hidden.engine.dispose();

  // The same at Beta Access: with the canvas hidden, the Beta still has the slot until the next frame.
  const away = setUp({ layout: AT_BETA, playing: false });
  away.engine.start();
  for (const dark of [false, true]) for (const home of ['hero', 'beta']) await away.stage.arrive(home, dark);
  run(3);
  assert(shown(away) && away.cover().beta);
  document.visibilityState = 'hidden';
  page.document.fire('visibilitychange');
  away.engine.setTheme(true);
  assert(!shown(away), 'The landed phone\'s old frame should be hidden too.');
  assert.equal(away.cover().beta, false, 'With the canvas hidden the Beta still must have its slot back, even though the new screen is held.');
  document.visibilityState = 'visible';
  page.document.fire('visibilitychange');
  run();
  assert(shown(away) && away.stage.draws.at(-1).dark === true && away.cover().beta, 'and the phone takes the slot again with its first frame in the new theme.');
  assert.deepEqual(away.stage.draws.at(-1).pose, J.BETA_REST, 'in place, not flying in again.');
  away.engine.dispose();

  // The hero's stage has scrolled out of view with the canvas still in it.
  const unseen = setUp({ playing: false });
  unseen.engine.start();
  for (const dark of [false, true]) for (const home of ['hero', 'beta']) await unseen.stage.arrive(home, dark);
  run(3);
  unseen.moveTo(scrolled(1360));
  run(3);
  const drawn = unseen.stage.draws.length;
  unseen.engine.setTheme(true);
  run(3);
  assert.equal(unseen.stage.draws.length, drawn, 'A change of theme should not draw a phone that is out of view.');
  assert(!shown(unseen), 'An unseen canvas holding the old theme\'s frame should be hidden, so it cannot scroll back into view like that.');
  unseen.moveTo(AT_TOP);
  run();
  assert(shown(unseen) && unseen.stage.draws.at(-1).dark === true);
  unseen.engine.dispose();
}

// 5. Failure lets everything go and hands the page back to its stills.
{
  // A frame that throws.
  const t = setUp();
  t.engine.start();
  await t.stage.arrive('hero', false);
  await t.stage.arrive('beta', false);
  run(2);
  assert.deepEqual(t.cover(), { hero: true, beta: true });
  t.stage.failNextDraw = true;
  run(2);
  assert.equal(t.failures(), 1, 'A frame that throws should be reported, once.');
  assert.equal(t.stage.disposed, 1, 'A frame that throws should let the stage go.');
  assert.deepEqual(t.cover(), { hero: false, beta: false }, 'A frame that throws should bring both stills back.');
  assert.equal(frames.length, 0, 'A failed engine should ask for no more frames.');
  assert.equal(page.window.listening() + page.document.listening(), 0, 'A failed engine should stop listening to the page.');
  assert(observers.every((observer) => !observer.live), 'A failed engine should disconnect its observers.');
  t.engine.dispose();
  assert.equal(t.stage.disposed, 1, 'Letting go twice should let the stage go once.');

  // A lost GPU.
  const lost = setUp();
  lost.engine.start();
  await lost.stage.arrive('hero', false);
  run(2);
  assert(lost.cover().hero);
  lost.stage.onLost();
  assert.equal(lost.failures(), 1);
  assert.equal(lost.stage.disposed, 1);
  assert.deepEqual(lost.cover(), { hero: false, beta: false });

  // Starting that throws half way.
  const broken = setUp();
  page.document.addEventListener = () => {
    throw new Error('no');
  };
  assert.throws(() => broken.engine.start());
  assert.equal(broken.stage.disposed, 1, 'An engine that cannot start should let the stage go before the error reaches the page.');
  assert.equal(page.window.listening(), 0, 'An engine that cannot start should leave no listeners behind.');
  assert.equal(frames.length, 0);

  // Let go while a screen is still on its way: nothing happens when it arrives.
  const gone = setUp();
  gone.engine.start();
  gone.engine.dispose();
  await gone.stage.arrive('hero', false);
  run(2);
  assert.equal(gone.stage.draws.length, 0);
  assert.equal(frames.length, 0);
}

// 6. The flight: from the hero to the slot, drawn only while on screen, landing in the still's pose.
{
  const t = setUp({ playing: false });
  t.engine.start();
  await t.stage.arrive('hero', false);
  await t.stage.arrive('beta', false);
  run(2);

  // The middle of the page: the phone is nowhere.
  t.moveTo(scrolled(4000));
  run(5);
  assert(!shown(t), 'In the middle of the page there is no phone on screen.');
  assert.equal(t.stage.canvas.parent, t.els.layer, 'Away from the hero, the canvas waits in the flight layer.');
  assert(t.stage.draws.every((draw) => draw.home === 'hero'), 'Nothing should be drawn for a phone that is off screen.');
  assert.equal(frames.length, 0);

  // Straight to the end: it flies in rather than appearing.
  t.moveTo(AT_BETA);
  run();
  const scales = [];
  for (let i = 0; i < 400 && frames.length; i++) {
    run();
    const match = /scale\(([\d.]+)\)/.exec(t.stage.canvas.style.transform);
    if (match) scales.push(Number(match[1]));
  }
  assert.equal(frames.length, 0, 'The flight should end.');
  // It is first seen part of the way in, once it has come onto the screen.
  assert(scales.length > 20 && scales[0] < 0.8 && scales.at(-1) === 1, 'The phone should grow into its slot over many frames.');
  assert(scales.every((scale, i) => i === 0 || scale >= scales[i - 1]), 'The phone should only grow on its way in.');
  const flown = t.stage.draws.filter((draw) => draw.home === 'beta');
  assert(flown.length > 10, 'The turning phone should be redrawn as it flies.');
  assert(flown[0].landed === 0 && flown.at(-1).landed === 1, 'The pool of light should come up only as the phone lands.');
  assert.deepEqual(flown.at(-1).pose, J.BETA_REST, 'The phone should land in exactly the pose its still shows.');
  assert.equal(t.stage.canvas.style.transform, 'translate3d(60.00px, 150.00px, 0) scale(1.0000)');

  // Back to the top: the canvas returns to the hero and is drawn there at once.
  const before = t.stage.draws.length;
  t.moveTo(AT_TOP);
  run();
  assert.equal(t.stage.canvas.parent, t.els.hero);
  assert.equal(t.stage.canvas.style.transform, '', 'Back in the hero, the canvas should carry no flight transform.');
  assert.equal(t.stage.draws.length, before + 1);
  assert.deepEqual(t.stage.draws.at(-1).pose, J.heroPose(J.heroProgress(640, 680, 900)), 'Back in the hero the phone takes its pose at once, not easing out of the flight\'s.');
  assert.deepEqual(t.cover(), { hero: true, beta: true });
  t.engine.dispose();
}

// ── The screens the stage keeps ──────────────────────────────────────────────
{
  const { createScreens } = await import('../src/components/phone3d/screens.ts');
  let made = 0;
  let uploadFails = true;
  const released = [];
  const screens = createScreens({
    make: async (home, dark) => ({ name: `${home}|${dark ? 'dark' : 'light'}`, serial: ++made }),
    upload(screen) {
      if (uploadFails) throw new Error('the GPU ran out of memory');
      screen.uploaded = true;
    },
    release: (screen) => released.push(screen.serial),
  });

  // The upload throws after the screen has been made.
  assert.equal(await screens.load('beta', false), false, 'A screen whose upload throws has not loaded.');
  assert.deepEqual(released, [1], 'The screen made for a failed upload should be released there and then, once.');
  assert.equal(screens.get('beta', false), undefined, 'and must not be kept as if it were ready.');

  // Asking again starts afresh, and works once the GPU does.
  uploadFails = false;
  const again = screens.load('beta', false);
  assert.equal(screens.load('beta', false), again, 'Two asks for the same screen while it loads should share one fetch.');
  assert.equal(await again, true);
  assert.equal(made, 2, 'A failed screen should be fetched afresh the next time it is asked for.');
  assert(screens.get('beta', false).uploaded && screens.get('beta', false).serial === 2);
  assert.equal(screens.get('beta', true), undefined, 'One theme\'s screen is not the other\'s.');
  assert.equal(await screens.load('beta', false), true);
  assert.equal(made, 2, 'A screen already held is not fetched again.');
  assert.deepEqual(released, [1]);

  // A fetch that fails outright.
  const broken = createScreens({ make: () => Promise.reject(new Error('offline')), upload() {}, release: () => assert.fail('nothing was made') });
  assert.equal(await broken.load('hero', true), false);

  // Let go with one screen held and one still on its way.
  let arrive;
  const late = createScreens({
    make: (home) => (home === 'hero' ? Promise.resolve({ serial: 10 }) : new Promise((resolve) => (arrive = () => resolve({ serial: 11 })))),
    upload: (screen) => assert.notEqual(screen.serial, 11, 'A screen that arrives after the stage is let go should not be uploaded.'),
    release: (screen) => released.push(screen.serial),
  });
  assert.equal(await late.load('hero', false), true);
  const pending = late.load('beta', false);
  late.dispose();
  assert.deepEqual(released, [1, 10], 'Letting go should release the screens held.');
  arrive();
  assert.equal(await pending, false);
  assert.deepEqual(released, [1, 10, 11], 'and the one that arrives afterwards, which nothing else will ever release.');
  assert.equal(late.get('hero', false), undefined);
  assert.equal(await late.load('hero', false), false, 'Nothing loads after letting go.');
  late.dispose();
  assert.deepEqual(released, [1, 10, 11], 'Letting go twice releases nothing twice.');
}

// ── Reduced motion, followed while the page is open ──────────────────────────
{
  freshPage();
  const media = { matches: false, ...eventTarget() };
  const asked = [];
  window.matchMedia = (query) => {
    asked.push(query);
    return media;
  };
  const { readMedia, watchMedia, REDUCED_MOTION } = await import('../src/utils/useMediaQuery.ts');
  assert.equal(REDUCED_MOTION, '(prefers-reduced-motion: reduce)');
  assert.equal(readMedia(REDUCED_MOTION), false);
  let told = 0;
  const stop = watchMedia(REDUCED_MOTION, () => told++);
  assert(asked.every((query) => query === REDUCED_MOTION));
  // The visitor turns reduced motion on with the page open.
  media.matches = true;
  media.fire('change');
  assert.equal(told, 1, 'A change of the setting should be passed on while the page is open.');
  assert.equal(readMedia(REDUCED_MOTION), true, 'The answer should be read fresh, not remembered from when the page loaded.');
  stop();
  media.fire('change');
  assert.equal(told, 1, 'Nothing should be passed on after the page stops watching.');
  assert.equal(media.listening(), 0);
  delete window.matchMedia;
  assert.equal(readMedia(REDUCED_MOTION), false, 'Without matchMedia the answer is no, not an error.');
  watchMedia(REDUCED_MOTION, () => {})();
}

console.log('phone engine ok');
