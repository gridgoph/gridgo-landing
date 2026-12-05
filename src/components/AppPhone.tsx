import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { Pause, Play } from 'lucide-react';
import { APP_SCREENS, screenAlt, screenSrc, type AppScreen } from './appScreens';
import { addPresenter, captureReady, prepareCapture } from './captures';
import { afterFailedLoad, heroMoving, tourState } from './heroMotion';
import { usePageVisible } from '../utils/usePageVisible';
import { WORDMARK } from './wordmarkPaths';

/**
 * The GRIDGO client app on a phone, drawn in CSS around real screen captures
 * (./appScreens). The frame adds the 54 pt status bar above each 390 x 790 pt
 * capture, so the screen is the 390 x 844 pt of a current iPhone. Lengths are
 * in `cqw`, so the device keeps its proportions at any width.
 *
 * The screen follows the page's theme: the app's dark captures on the dark
 * page, its light ones on the light page (usePresented).
 */

// Device geometry, in cqw of the phone's outer width. The screen is 93.6% of
// it, so its 390 pt are 0.24 cqw each and its corner (55 pt) is 13.2 cqw.
const RIM = 0.75;
const BEZEL = 2.45;
const SCREEN_RADIUS = 13.2;

/** Inside the screen, cqw are of the screen itself: 1 pt of 390. */
const pt = (n: number) => `${(n * 100) / 390}cqw`;

/** The app's own header and page colours, which the status bar and the empty screen take. */
const APP_HEADER = { light: '#ffffff', dark: '#141414' };
const APP_PAGE = { light: '#f8f8f8', dark: '#000000' };

/** Hides a capture at once. Opacity does it this frame; visibility, which the screens transition, follows and takes it from screen readers. */
const HIDDEN = 'invisible opacity-0';

type Shot = { step: number; dark: boolean };

/**
 * What a phone presents: the step and theme asked for, but only once that
 * capture is ready (./captures). A step that is slow or fails leaves the last
 * screen up.
 *
 * A theme change normally arrives with its capture already decoded, because
 * the page asks every phone to get ready first (prepareTheme) and `frame`
 * tells this one whether it is on screen to be waited for. If the page went
 * ahead without it, `inTheme` is false and the phone shows its placeholder in
 * the page's theme until the capture is there: never the other theme's screen.
 */
function usePresented(
  step: number,
  dark: boolean,
  screens: readonly AppScreen[],
  frame: RefObject<HTMLElement | null>,
  /** Told when the capture asked for could not be loaded: the step asked for, and the one still on screen. */
  onFailed?: (requested: number, presented: number) => void,
): Shot & { inTheme: boolean } {
  const [shown, setShown] = useState<Shot>({ step, dark });
  useEffect(() => {
    if (shown.step === step && shown.dark === dark) return;
    let live = true;
    void prepareCapture(screenSrc(screens[step], dark)).then((ok) => {
      if (!live) return;
      if (ok) setShown({ step, dark });
      else onFailed?.(step, shown.step);
    });
    return () => {
      live = false;
    };
  }, [step, dark, shown, screens, onFailed]);

  useEffect(
    () =>
      addPresenter((next) => {
        const box = frame.current?.getBoundingClientRect();
        const onScreen = Boolean(box && box.width > 0 && box.bottom > 0 && box.top < window.innerHeight);
        return onScreen ? prepareCapture(screenSrc(screens[step], next)) : Promise.resolve(true);
      }),
    [frame, screens, step],
  );

  // A capture that is already decoded is presented in this very render, so a
  // theme change the page waited for never passes through the placeholder.
  const now = captureReady(screenSrc(screens[step], dark)) ? { step, dark } : shown;
  return { ...now, inTheme: now.dark === dark };
}

/**
 * What the screen holds before its first capture arrives, if none does, and
 * while a capture for the page's theme is still on its way:
 * the app's own page colour with the GRIDGO mark, like the app starting up.
 */
function Splash({ dark }: { dark: boolean }) {
  const dot = 'rounded-full';
  const size = { width: pt(13), height: pt(13) };
  const ink = dark ? 'bg-white' : 'bg-black';
  return (
    <div aria-hidden="true" className="absolute inset-0 flex items-center justify-center">
      <div className="grid grid-cols-3" style={{ gap: pt(8) }}>
        {[ink, ink, 'bg-[var(--color-primary)]', ink, ink, 'bg-gray-400', ink, ink, 'bg-gray-400'].map((colour, i) => (
          <span key={i} className={`${dot} ${colour}`} style={size} />
        ))}
      </div>
    </div>
  );
}

function StatusBar({ dark }: { dark: boolean }) {
  // iOS draws the time in the left ear and the indicators in the right one,
  // both on the Dynamic Island's midline.
  return (
    <div
      aria-hidden="true"
      className="absolute inset-x-0 top-0 z-10 flex"
      style={{ height: pt(54), background: dark ? APP_HEADER.dark : APP_HEADER.light, color: dark ? '#fff' : '#000' }}
    >
      <div className="flex flex-1 items-center justify-center" style={{ paddingTop: pt(4) }}>
        <span className="font-semibold" style={{ fontSize: pt(17), letterSpacing: '-0.01em', fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", Arial, sans-serif' }}>9:41</span>
      </div>
      <div style={{ width: pt(126) }} />
      <div className="flex flex-1 items-center justify-center" style={{ paddingTop: pt(4), gap: pt(6) }}>
        <svg viewBox="0 0 18 12" style={{ width: pt(18) }} fill="currentColor">
          <rect x="0" y="8" width="3" height="4" rx="1" />
          <rect x="5" y="5.5" width="3" height="6.5" rx="1" />
          <rect x="10" y="3" width="3" height="9" rx="1" />
          <rect x="15" y="0" width="3" height="12" rx="1" />
        </svg>
        <svg viewBox="0 0 16 12" style={{ width: pt(16) }} fill="currentColor">
          <path d="M8 .5C5 .5 2.4 1.6.4 3.5l1.5 1.5C3.5 3.4 5.6 2.6 8 2.6s4.5.8 6.1 2.4l1.5-1.5C13.6 1.6 11 .5 8 .5Z" />
          <path d="M8 4.3c-1.9 0-3.6.7-4.9 1.9l1.5 1.5c.9-.8 2.1-1.3 3.4-1.3s2.5.5 3.4 1.3l1.5-1.5C11.6 5 9.9 4.3 8 4.3Z" />
          <path d="M8 8.1c-.9 0-1.6.3-2.2.9L8 11.3l2.2-2.3c-.6-.6-1.3-.9-2.2-.9Z" />
        </svg>
        <svg viewBox="0 0 27 13" style={{ width: pt(27) }} fill="none">
          <rect x="0.5" y="0.5" width="23" height="12" rx="3.8" stroke="currentColor" strokeOpacity="0.35" />
          <rect x="2" y="2" width="20" height="9" rx="2.5" fill="currentColor" />
          <path d="M25 4.5v4c.8-.3 1.4-1.1 1.4-2s-.6-1.7-1.4-2Z" fill="currentColor" fillOpacity="0.4" />
        </svg>
      </div>
    </div>
  );
}

/**
 * A modern, flat-edged phone: titanium-coloured rim, even black bezel, a
 * Dynamic Island and the side buttons. `children` fill the app area under the
 * status bar. `dark` is the theme of the screen inside; the frame's own rim
 * and shadow follow the page.
 */
export function PhoneFrame({ children, dark = false, className = '' }: { children: ReactNode; dark?: boolean; className?: string }) {
  const button = 'absolute rounded-[1cqw] bg-gradient-to-b from-[#6b6b70] via-[#3a3a3e] to-[#5a5a5f]';
  return (
    <div className={`relative [container-type:inline-size] ${className}`}>
      {/* Side buttons sit just outside the rim: action and volume on the left, power on the right. */}
      <span aria-hidden="true" className={button} style={{ left: '-0.9cqw', top: '18%', width: '1.4cqw', height: '6%' }} />
      <span aria-hidden="true" className={button} style={{ left: '-0.9cqw', top: '27%', width: '1.4cqw', height: '10%' }} />
      <span aria-hidden="true" className={button} style={{ left: '-0.9cqw', top: '39%', width: '1.4cqw', height: '10%' }} />
      <span aria-hidden="true" className={button} style={{ right: '-0.9cqw', top: '30%', width: '1.4cqw', height: '15%' }} />

      <div
        className="relative bg-[linear-gradient(145deg,#8a8a90_0%,#3b3b40_18%,#1f1f23_50%,#3b3b40_82%,#8a8a90_100%)] shadow-[0_40px_80px_-30px_rgba(0,0,0,0.55),0_0_0_1px_rgba(0,0,0,0.35)] dark:shadow-[0_0_70px_-10px_rgba(255,222,88,0.18),0_0_0_1px_rgba(255,255,255,0.14)]"
        style={{ borderRadius: `${SCREEN_RADIUS + BEZEL + RIM}cqw`, padding: `${RIM}cqw` }}
      >
        <div className="bg-black" style={{ borderRadius: `${SCREEN_RADIUS + BEZEL}cqw`, padding: `${BEZEL}cqw` }}>
          <div
            className="relative overflow-hidden [container-type:inline-size]"
            style={{ borderRadius: `${SCREEN_RADIUS}cqw`, aspectRatio: '390 / 844', background: dark ? APP_HEADER.dark : APP_HEADER.light }}
          >
            <StatusBar dark={dark} />
            <span
              aria-hidden="true"
              className="absolute left-1/2 z-20 -translate-x-1/2 rounded-full bg-black"
              style={{ top: pt(11), width: pt(126), height: pt(37) }}
            />
            {/* The app's own page colour and mark show until the first screen has loaded, or if it cannot. */}
            <div className="absolute inset-x-0 bottom-0" style={{ top: `${(54 / 844) * 100}%`, background: dark ? APP_PAGE.dark : APP_PAGE.light }}>
              <Splash dark={dark} />
              {children}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * One screen of the app. Stepping forward pushes the next screen in from the
 * right over the last, the way the app itself navigates; stepping back slides
 * it away again. Later screens sit above earlier ones, so z-order follows
 * `order` in both directions.
 */
export function ScreenImage({
  screen,
  dark = false,
  place = 'current',
  order = 0,
  eager = false,
  load = true,
  onLoad,
}: {
  screen: AppScreen;
  /** Which of the screen's two captures to show. */
  dark?: boolean;
  place?: 'before' | 'current' | 'after';
  order?: number;
  eager?: boolean;
  /** False keeps the image out of the network until it is wanted; its box is still reserved. */
  load?: boolean;
  onLoad?: () => void;
}) {
  // A screen shows only once it has loaded. Before that, and if it fails,
  // the frame's own placeholder shows instead of a blank or a broken-image glyph.
  const [state, setState] = useState<'pending' | 'loaded' | 'failed'>('pending');
  const current = place === 'current';
  // Off-stage screens also turn invisible once their slide ends, so no sliver
  // of the last screen shows at the edge on a DPR 1 display.
  const shift = place === 'before' ? '-translate-x-[30%] brightness-90 invisible' : place === 'after' ? 'translate-x-full invisible' : 'translate-x-0';
  return (
    <img
      src={load ? screenSrc(screen, dark) : undefined}
      alt={current ? screenAlt(screen, dark) : ''}
      aria-hidden={current ? undefined : true}
      width={780}
      height={1580}
      loading={eager ? 'eager' : 'lazy'}
      // The phone has already decoded the capture it presents (prepareCapture), so this costs nothing and skips a blank frame.
      decoding="sync"
      draggable={false}
      onLoad={() => {
        setState('loaded');
        onLoad?.();
      }}
      onError={() => setState('failed')}
      style={{ zIndex: order }}
      className={`absolute inset-0 h-full w-full select-none object-cover object-top transition-[translate,filter,visibility] duration-500 ${state === 'loaded' ? '' : 'opacity-0'} ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none ${shift}`}
    />
  );
}

/**
 * A phone holding one screen still, in the page's theme.
 */
export function StillPhone({ screen, dark, className = '' }: { screen: AppScreen; dark: boolean; className?: string }) {
  const screens = useMemo(() => [screen], [screen]);
  const frame = useRef<HTMLDivElement>(null);
  const shown = usePresented(0, dark, screens, frame);
  return (
    <PhoneFrame dark={dark} className={className}>
      <div ref={frame} className={`absolute inset-0 ${shown.inTheme ? '' : HIDDEN}`}>
        <ScreenImage screen={screen} dark={shown.dark} />
      </div>
    </PhoneFrame>
  );
}

/** Copies of the wordmark in flight at once, and how long each takes to rise and fade. */
const ECHOES = 3;
const ECHO_MS = 12000;

/**
 * GRIDGO, large, behind the top of the phone. The solid wordmark stays put
 * and outlined copies keep rising off its top edge and fading, the way sheets
 * come off a press: the old hero's stack of layers, kept in motion. The
 * copies rise straight up and show only above the solid letters (the mask in
 * index.css), so no outline crosses the letters themselves. `live` holds the
 * copies still while the hero is paused, out of sight or has not arrived.
 * Under reduced motion the copies are a still stack (index.css). Decorative:
 * the hero's lockup already says the name.
 */
function HeroWordmark({ live }: { live: boolean }) {
  return (
    <div aria-hidden="true" data-live={live} className="hero-wordmark relative select-none text-black dark:text-white">
      <div className="hero-wordmark-echoes">
        {Array.from({ length: ECHOES }, (_, i) => (
          <svg key={i} viewBox={WORDMARK.viewBox} className="hero-wordmark-echo" style={{ animationDuration: `${ECHO_MS}ms`, animationDelay: `${(-ECHO_MS * i) / ECHOES}ms` }}>
            <path d={WORDMARK.grid} stroke="currentColor" />
            <path d={WORDMARK.go} stroke="var(--color-primary)" />
          </svg>
        ))}
      </div>
      <svg viewBox={WORDMARK.viewBox} className="relative">
        <path d={WORDMARK.grid} fill="currentColor" />
        <path d={WORDMARK.go} fill="var(--color-primary)" />
      </svg>
    </div>
  );
}

const STEP_MS = 4500;

const STEPS = [
  { word: 'Design', caption: 'Pick what to print', screen: APP_SCREENS.design },
  { word: 'Tap', caption: 'Upload your file', screen: APP_SCREENS.upload },
  { word: 'Print', caption: 'Track it to your door', screen: APP_SCREENS.track },
] as const;

const STEP_SCREENS = STEPS.map((step) => step.screen);

/** How much of the app screen must show before the tour may advance. */
const IN_VIEW_RATIO = 0.5;

/** The wordmark's retreat takes this share of a screen of scrolling. */
const RETREAT_SCREENS = 0.75;
const ENTRANCE = { duration: 0.9, ease: [0.22, 1, 0.36, 1] as const };

/**
 * The hero's phone: it steps through the headline, Design. Tap. Print., one
 * real screen each. It advances on its own only once the opener has revealed
 * the hero and the first screen has loaded, while at least half the app
 * screen is in view and the tab is visible; never under reduced motion; and
 * it stops for good once the visitor picks a step or presses pause. The later
 * screens load only when the phone comes into view or a step is picked, so
 * the first view fetches one image.
 *
 * The phone presents a step, and a theme, only once that capture is decoded
 * (usePresented): a slow or failed step leaves the last screen up, and the
 * page changes theme together with the phone. The rail marks the step that is
 * on screen, shows a step that is still loading as busy, and says so on a step
 * that failed; the step timer waits for a loaded screen in the page's theme
 * (./heroMotion).
 *
 * `playing` belongs to the hero section, because the pause button stops all
 * of the hero's ongoing motion, not only this tour: the wordmark's copies
 * here, the map and the arrow there.
 *
 * Motion, all transform and opacity: when the opener hands over (`arrived`)
 * the phone rises into place in front of the wordmark; as the page scrolls
 * the wordmark sinks behind the phone, shrinks and fades while the phone
 * lifts a little. None of it runs under reduced motion.
 */
export function HeroPhone({
  revealed = true,
  arrived = revealed,
  dark = false,
  playing,
  onPlayingChange,
}: {
  revealed?: boolean;
  arrived?: boolean;
  dark?: boolean;
  playing: boolean;
  onPlayingChange: (playing: boolean) => void;
}) {
  const reduceMotion = useReducedMotion();
  const [active, setActive] = useState(0);
  // Without IntersectionObserver there is nothing to wait for: treat the phone as seen.
  const [inView, setInView] = useState(() => typeof IntersectionObserver === 'undefined');
  const [wanted, setWanted] = useState(() => typeof IntersectionObserver === 'undefined');
  const [stageInView, setStageInView] = useState(true);
  const pageVisible = usePageVisible();
  // A step whose capture could not be loaded, until it loads or another is picked.
  const [failedStep, setFailedStep] = useState<number | null>(null);
  // Counts failed loads, so the step on screen gets a fresh timer after one.
  const [lap, setLap] = useState(0);
  // No timer runs over a blank phone: the tour waits for the first screen.
  const [firstLoaded, setFirstLoaded] = useState(false);
  const screen = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const screenId = useId();
  const onLoadFailed = useCallback((requested: number, presented: number) => {
    const next = afterFailedLoad(requested, presented);
    setActive(next.requested);
    setFailedStep(next.failed);
    setLap((n) => n + 1);
  }, []);
  const shown = usePresented(active, dark, STEP_SCREENS, screen, onLoadFailed);

  // Watch the app screen itself, not the controls, and use how much of it shows.
  useEffect(() => {
    const node = screen.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        const visible = entry.isIntersecting && entry.intersectionRatio >= IN_VIEW_RATIO;
        setInView(visible);
        if (visible) setWanted(true);
      },
      { threshold: [0, 0.25, IN_VIEW_RATIO, 0.75, 1] },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // The wordmark's copies rest whenever no part of the stage is on screen.
  useEffect(() => {
    const node = stage.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setStageInView(entry.isIntersecting));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // 0 at the top of the page, 1 once the hero has retreated; eased so it starts slowly.
  // Counted from where the stage sits, so on a phone, where it starts below the first screen, it is whole when it arrives.
  const stageTop = useRef(0);
  useEffect(() => {
    const measure = () => {
      const node = stage.current;
      if (node) stageTop.current = node.getBoundingClientRect().top + window.scrollY;
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [arrived]);
  const { scrollY } = useScroll();
  const retreat = useTransform(scrollY, (y) => {
    if (reduceMotion || typeof window === 'undefined') return 0;
    const screenHeight = window.innerHeight || 1;
    const from = Math.max(0, stageTop.current - screenHeight * 0.45);
    const t = Math.min(1, Math.max(0, (y - from) / (screenHeight * RETREAT_SCREENS)));
    return t * t;
  });
  const wordY = useTransform(retreat, (t) => `${t * 45}%`);
  const wordScale = useTransform(retreat, (t) => 1 - t * 0.15);
  const wordOpacity = useTransform(retreat, (t) => 1 - t);
  const phoneY = useTransform(retreat, (t) => t * -28);

  const advance = useCallback(() => setActive((i) => (i + 1) % STEPS.length), []);
  // The rail follows what the phone shows, and a step's time runs only over a screen that is really there.
  const tour = tourState({ requested: active, presented: shown.step, inTheme: shown.inTheme, revealed, firstLoaded, playing, screenInView: inView, pageVisible });
  const failed = failedStep === shown.step ? null : failedStep;
  // The looping motion here, the wordmark's copies and the loading bar's pulse, stops with the rest of the hero's.
  const moving = heroMoving({ playing, inView: stageInView, pageVisible });

  return (
    <div ref={stage} className="hero-stage relative flex w-full flex-col items-center lg:w-auto lg:flex-row lg:gap-8">
      <div className="hero-stage-phone relative">
        {/* Below lg the phone starts under the fold with the hero's lockup still on screen, so the wordmark waits until the phone has been seen (index.css). */}
        <div data-held={!wanted} className="hero-stage-wordmark pointer-events-none absolute bottom-full left-1/2">
          <motion.div style={{ y: wordY, scale: wordScale, opacity: wordOpacity }} className="origin-bottom">
            <motion.div
              initial={false}
              animate={arrived ? { opacity: 1, scale: 1 } : { opacity: 0, scale: reduceMotion ? 1 : 1.06 }}
              transition={reduceMotion ? { duration: 0 } : ENTRANCE}
              className="origin-bottom"
            >
              <HeroWordmark live={arrived && moving} />
            </motion.div>
          </motion.div>
        </div>

        <motion.div style={{ y: phoneY }} className="relative">
          <motion.div
            initial={false}
            animate={arrived ? { opacity: 1, y: 0 } : { opacity: 0, y: reduceMotion ? 0 : 56 }}
            transition={reduceMotion ? { duration: 0 } : { ...ENTRANCE, delay: 0.12 }}
          >
            <PhoneFrame dark={dark}>
              <div ref={screen} id={screenId} className={`absolute inset-0 ${shown.inTheme ? '' : HIDDEN}`}>
                {STEPS.map((step, i) => (
                  <ScreenImage
                    key={step.word}
                    screen={step.screen}
                    dark={shown.dark}
                    order={i}
                    place={i < shown.step ? 'before' : i > shown.step ? 'after' : 'current'}
                    eager={i === 0}
                    load={i === 0 || wanted}
                    onLoad={i === 0 ? () => setFirstLoaded(true) : undefined}
                  />
                ))}
              </div>
            </PhoneFrame>
          </motion.div>
        </motion.div>
      </div>

      {/* The headline's three words, each a way to its screen: under the phone on small screens, beside it from lg. */}
      <motion.div
        initial={false}
        animate={{ opacity: arrived ? 1 : 0 }}
        transition={reduceMotion ? { duration: 0 } : { duration: 0.6, delay: 0.45 }}
        className="mt-6 flex w-full max-w-[22rem] items-stretch gap-2 sm:max-w-md lg:mt-0 lg:w-40 lg:flex-col lg:gap-5"
        role="group"
        aria-label="App tour"
      >
        {STEPS.map((step, i) => {
          const current = i === tour.selected;
          const pending = i === tour.pending;
          return (
            <button
              key={step.word}
              type="button"
              aria-pressed={current}
              aria-busy={pending || undefined}
              aria-controls={screenId}
              onClick={() => {
                setActive(i);
                setFailedStep(null);
                onPlayingChange(false);
                setWanted(true);
              }}
              className="group flex min-h-[44px] flex-1 flex-col items-start rounded-md pb-1 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-primary)] lg:flex-none"
            >
              <span className={`relative mb-2.5 block h-[3px] w-full overflow-hidden rounded-full transition-colors ${current ? 'bg-black/25 dark:bg-white/30' : 'bg-black/15 group-hover:bg-black/30 dark:bg-white/20 dark:group-hover:bg-white/40'}`}>
                {current && (
                  <span
                    key={`${tour.selected}-${playing}-${lap}`}
                    className={`absolute inset-0 origin-left rounded-full bg-[var(--color-primary)] ${playing ? 'hero-step-fill' : ''}`}
                    style={playing ? { animationDuration: `${STEP_MS}ms`, animationPlayState: tour.running ? 'running' : 'paused' } : undefined}
                    onAnimationEnd={advance}
                  />
                )}
                {/* Asked for and still loading: the bar breathes until the screen arrives, and holds still whenever the hero does. */}
                {pending && <span data-live={moving} className="hero-step-pending absolute inset-0 rounded-full bg-[var(--color-primary)]" />}
              </span>
              <span className={`text-[15px] font-bold leading-tight transition-colors lg:text-lg ${current ? 'text-black dark:text-white' : 'text-gray-600 group-hover:text-black dark:text-gray-400 dark:group-hover:text-white'}`}>
                {step.word}
              </span>
              <span className={`mt-0.5 text-[12px] leading-snug transition-colors lg:text-[13px] ${current ? 'text-gray-800 dark:text-gray-200' : 'text-gray-600 dark:text-gray-400'}`}>
                {i === failed ? 'Didn’t load. Try again.' : step.caption}
              </span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => onPlayingChange(!playing)}
          aria-label={playing ? 'Pause animation' : 'Play animation'}
          className="-mr-2 flex size-11 shrink-0 items-center justify-center self-center rounded-full text-gray-700 transition-colors hover:text-[var(--color-primary)] dark:text-gray-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)] lg:-ml-3.5 lg:mr-0 lg:self-start"
        >
          {playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
        </button>
        <p role="status" className="sr-only">
          {failed === null ? '' : `The ${STEPS[failed].word} screen did not load.`}
        </p>
      </motion.div>
    </div>
  );
}
