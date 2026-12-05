import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useReducedMotion } from 'framer-motion';
import { Pause, Play } from 'lucide-react';
import { APP_SCREENS, type AppScreen } from './appScreens';

/**
 * The GRIDGO client app on a phone, drawn in CSS around real screen captures
 * (./appScreens). The frame adds the 54 pt status bar above each 390 x 790 pt
 * capture, so the screen is the 390 x 844 pt of a current iPhone. Lengths are
 * in `cqw`, so the device keeps its proportions at any width.
 */

// Device geometry, in cqw of the phone's outer width. The screen is 93.6% of
// it, so its 390 pt are 0.24 cqw each and its corner (55 pt) is 13.2 cqw.
const RIM = 0.75;
const BEZEL = 2.45;
const SCREEN_RADIUS = 13.2;

/** Inside the screen, cqw are of the screen itself: 1 pt of 390. */
const pt = (n: number) => `${(n * 100) / 390}cqw`;

function StatusBar() {
  // iOS draws the time in the left ear and the indicators in the right one,
  // both on the Dynamic Island's midline.
  return (
    <div aria-hidden="true" className="absolute inset-x-0 top-0 z-10 flex bg-white text-black" style={{ height: pt(54) }}>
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
 * status bar.
 */
export function PhoneFrame({ children, className = '' }: { children: ReactNode; className?: string }) {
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
            className="relative overflow-hidden bg-white [container-type:inline-size]"
            style={{ borderRadius: `${SCREEN_RADIUS}cqw`, aspectRatio: '390 / 844' }}
          >
            <StatusBar />
            <span
              aria-hidden="true"
              className="absolute left-1/2 z-20 -translate-x-1/2 rounded-full bg-black"
              style={{ top: pt(11), width: pt(126), height: pt(37) }}
            />
            {/* The app's own page grey shows while a screen loads, or if it cannot. */}
            <div className="absolute inset-x-0 bottom-0 bg-[#f8f8f8]" style={{ top: `${(54 / 844) * 100}%` }}>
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
  place = 'current',
  order = 0,
  eager = false,
  load = true,
  onLoad,
}: {
  screen: AppScreen;
  place?: 'before' | 'current' | 'after';
  order?: number;
  eager?: boolean;
  /** False keeps the image out of the network until it is wanted; its box is still reserved. */
  load?: boolean;
  onLoad?: () => void;
}) {
  // A screen that fails to load is hidden, so the phone shows its plain app
  // background instead of a broken-image glyph.
  const [failed, setFailed] = useState(false);
  const current = place === 'current';
  // Off-stage screens also turn invisible once their slide ends, so no sliver
  // of the last screen shows at the edge on a DPR 1 display.
  const shift = place === 'before' ? '-translate-x-[30%] brightness-90 invisible' : place === 'after' ? 'translate-x-full invisible' : 'translate-x-0';
  return (
    <img
      src={load ? screen.src : undefined}
      alt={current ? screen.alt : ''}
      aria-hidden={current ? undefined : true}
      width={780}
      height={1580}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      draggable={false}
      onLoad={onLoad}
      onError={() => setFailed(true)}
      style={{ zIndex: order }}
      className={`absolute inset-0 h-full w-full select-none bg-[#f8f8f8] object-cover object-top transition-[translate,filter,visibility] duration-500 ${failed ? 'hidden' : ''} ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none ${shift}`}
    />
  );
}

const STEP_MS = 4500;

const STEPS = [
  { word: 'Design', caption: 'Pick what to print', screen: APP_SCREENS.design },
  { word: 'Tap', caption: 'Upload your file', screen: APP_SCREENS.upload },
  { word: 'Print', caption: 'Track it to your door', screen: APP_SCREENS.track },
] as const;

/** How much of the app screen must show before the tour may advance. */
const IN_VIEW_RATIO = 0.5;

/**
 * The hero's phone: it steps through the headline, Design. Tap. Print., one
 * real screen each. It advances on its own only once the opener has revealed
 * the hero and the first screen has loaded, while at least half the app
 * screen is in view and the tab is visible; never under reduced motion; and
 * it stops for good once the visitor picks a step or presses pause. The later
 * screens load only when the phone comes into view or a step is picked, so
 * the first view fetches one image.
 */
export function HeroPhone({ revealed = true }: { revealed?: boolean }) {
  const reduceMotion = useReducedMotion();
  const [active, setActive] = useState(0);
  // Until the visitor chooses, the tour plays unless they asked for reduced motion.
  const [choice, setChoice] = useState<boolean | null>(null);
  const playing = choice ?? !reduceMotion;
  // Without IntersectionObserver there is nothing to wait for: treat the phone as seen.
  const [inView, setInView] = useState(() => typeof IntersectionObserver === 'undefined');
  const [wanted, setWanted] = useState(() => typeof IntersectionObserver === 'undefined');
  const [tabVisible, setTabVisible] = useState(true);
  // No timer runs over a blank phone: the tour waits for the first screen.
  const [firstLoaded, setFirstLoaded] = useState(false);
  const screen = useRef<HTMLDivElement>(null);
  const screenId = useId();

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

  useEffect(() => {
    const onVisibility = () => setTabVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const advance = useCallback(() => setActive((i) => (i + 1) % STEPS.length), []);
  const running = revealed && firstLoaded && playing && inView && tabVisible;

  return (
    <div className="relative flex w-full flex-col items-center lg:block lg:w-auto">
      {/* Under the phone on small screens and beside it from lg, so the app itself rises into the first view. */}
      <div
        className="order-last mt-5 flex w-full max-w-[22rem] items-stretch gap-1 rounded-2xl border border-black/10 bg-white/70 p-1.5 backdrop-blur-md sm:max-w-md dark:border-white/10 dark:bg-black/50 lg:absolute lg:right-[calc(100%+3rem)] lg:top-[6%] lg:mt-0 lg:w-56 lg:flex-col lg:gap-2 lg:p-2"
        role="group"
        aria-label="App tour"
      >
        {STEPS.map((step, i) => {
          const current = i === active;
          return (
            <button
              key={step.word}
              type="button"
              aria-pressed={current}
              aria-controls={screenId}
              onClick={() => {
                setActive(i);
                setChoice(false);
                setWanted(true);
              }}
              className={`group flex min-h-[44px] flex-1 flex-col items-start rounded-xl px-2 pb-2 pt-1.5 text-left transition-colors ${current ? 'bg-black/[0.06] dark:bg-white/10' : 'hover:bg-black/[0.03] dark:hover:bg-white/5'} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]`}
            >
              <span className="relative mb-2 block h-[3px] w-full overflow-hidden rounded-full bg-black/15 dark:bg-white/20">
                {current && (
                  <span
                    key={`${active}-${playing}`}
                    className={`absolute inset-0 origin-left rounded-full bg-[var(--color-primary)] ${playing ? 'hero-step-fill' : ''}`}
                    style={playing ? { animationDuration: `${STEP_MS}ms`, animationPlayState: running ? 'running' : 'paused' } : undefined}
                    onAnimationEnd={advance}
                  />
                )}
              </span>
              <span className={`text-[15px] font-bold leading-tight transition-colors ${current ? 'text-black dark:text-white' : 'text-gray-700 group-hover:text-black dark:text-gray-300 dark:group-hover:text-white'}`}>
                {step.word}
              </span>
              <span className={`text-[12px] leading-snug ${current ? 'text-gray-800 dark:text-gray-200' : 'text-gray-600 dark:text-gray-400'}`}>
                {step.caption}
              </span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setChoice(!playing)}
          aria-label={playing ? 'Pause the app tour' : 'Play the app tour'}
          className="flex size-11 shrink-0 items-center justify-center self-center rounded-full lg:self-start text-gray-700 transition-colors hover:text-[var(--color-primary)] dark:text-gray-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]"
        >
          {playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
        </button>
      </div>

      <PhoneFrame className="w-[min(68vw,264px)] sm:w-[280px] lg:w-[300px]">
        <div ref={screen} id={screenId} className="absolute inset-0">
          {STEPS.map((step, i) => (
            <ScreenImage
              key={step.word}
              screen={step.screen}
              order={i}
              place={i < active ? 'before' : i > active ? 'after' : 'current'}
              eager={i === 0}
              load={i === 0 || wanted}
              onLoad={i === 0 ? () => setFirstLoaded(true) : undefined}
            />
          ))}
        </div>
      </PhoneFrame>
    </div>
  );
}
