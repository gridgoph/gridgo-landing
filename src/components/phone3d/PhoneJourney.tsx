import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { APP_SCREENS, screenAlt } from '../appScreens';
import { addPresenter, prepareCapture } from '../captures';
import { HERO_STAGE } from './journey';
import type { Home, PhoneEngine } from './engine';

/**
 * The landing page's phone, from the hero to Beta Access.
 *
 * Every visitor gets the stills first: a picture of the phone rising under the
 * headline and a picture of it beside Beta Access (public/hero-phone, rendered
 * from the same scene). They are the whole experience on a phone, under
 * reduced motion, without WebGL and if the 3D chunk fails to load.
 *
 * On a wider screen with motion allowed, the 3D scene (./engine, its own
 * chunk, three.js included) is fetched once the hero is up and the browser is
 * idle, so the headline and buttons never wait for it. It draws exactly what
 * the still shows, takes its place, and from then on answers the scroll.
 */

/** Below this the page is the one-column phone layout and the phone stays a still. */
const LIVE_FROM = '(min-width: 768px)';

const POSTERS = {
  hero: { light: '/hero-phone/hero-light', dark: '/hero-phone/hero-dark' },
  beta: { light: '/hero-phone/beta-light', dark: '/hero-phone/beta-dark' },
} as const;
/** Each poster is saved at two widths. */
const POSTER_WIDTHS = [720, 1400] as const;

const poster = (home: Home, dark: boolean, width: number) => `${POSTERS[home][dark ? 'dark' : 'light']}-${width}.webp`;
const posterSet = (home: Home, dark: boolean) => POSTER_WIDTHS.map((width) => `${poster(home, dark, width)} ${width}w`).join(', ');

/** The app screen each end of the journey shows. */
const SCREENS = {
  hero: APP_SCREENS.design,
  beta: APP_SCREENS.track,
} as const;

type Journey = {
  /** Which home the live canvas is drawn in right now. Its still is hidden while it is. */
  showing: Home | null;
  /** The 3D scene is running, so the Beta phone is in flight and its still stays out of the way. */
  live: boolean;
  dark: boolean;
  setHero(element: HTMLElement | null): void;
  setBeta(element: HTMLElement | null): void;
};

const JourneyContext = createContext<Journey | null>(null);

function useJourney(): Journey {
  const journey = useContext(JourneyContext);
  if (!journey) throw new Error('The phone needs a <PhoneJourney> above it.');
  return journey;
}

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [query]);
  return matches;
}

/** Runs once the browser has nothing more pressing to do, and no later than `timeout`. */
function whenIdle(run: () => void, timeout: number): () => void {
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(run, { timeout });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(run, 200);
  return () => window.clearTimeout(id);
}

export function PhoneJourney({
  dark,
  playing,
  revealed,
  reduceMotion,
  children,
}: {
  dark: boolean;
  /** False while the visitor has the page's motion paused. */
  playing: boolean;
  /** The opener has handed over to the hero. */
  revealed: boolean;
  reduceMotion: boolean;
  children: ReactNode;
}) {
  const [hero, setHero] = useState<HTMLElement | null>(null);
  const [beta, setBeta] = useState<HTMLElement | null>(null);
  const [showing, setShowing] = useState<Home | null>(null);
  const [live, setLive] = useState(false);
  /** Set when the scene could not start or lost its GPU: the page stays on its stills for this visit. */
  const [gaveUp, setGaveUp] = useState(false);
  const layer = useRef<HTMLDivElement>(null);
  const engine = useRef<PhoneEngine | null>(null);
  const wide = useMediaQuery(LIVE_FROM);
  const wantLive = wide && !reduceMotion && revealed && !gaveUp;

  // The latest theme and play state, for an engine that finishes loading after
  // they changed. A layout effect, so the phone changes theme in the same frame as the page.
  const latest = useRef({ dark, playing });
  useLayoutEffect(() => {
    latest.current = { dark, playing };
    engine.current?.setTheme(dark);
    engine.current?.setPlaying(playing);
  }, [dark, playing]);

  useEffect(() => {
    // The flight is measured against the foot of the section the Beta slot sits in.
    const betaSection = beta?.closest('section');
    if (!wantLive || !hero || !beta || !betaSection || !layer.current) return;
    const flightLayer = layer.current;
    let cancelled = false;
    let started: PhoneEngine | null = null;

    const cancelIdle = whenIdle(() => {
      void import('./engine')
        .then(async ({ PhoneEngine }) => {
          if (cancelled) return;
          started = new PhoneEngine({
            hero,
            beta,
            betaSection,
            layer: flightLayer,
            dark: latest.current.dark,
            playing: latest.current.playing,
            screens: SCREENS,
            onShowing: (home) => {
              if (!cancelled) setShowing(home);
            },
            onLost: () => {
              if (!cancelled) setGaveUp(true);
            },
            allowSoftware: import.meta.env.DEV && new URLSearchParams(window.location.search).has('softgl'),
          });
          engine.current = started;
          if (import.meta.env.DEV) (window as unknown as { __gridgoPhone?: PhoneEngine }).__gridgoPhone = started;
          const ok = await started.start();
          if (cancelled) return;
          if (ok) setLive(true);
          else setGaveUp(true);
        })
        // No WebGL, a blocked chunk, a software renderer: the stills are already on the page.
        .catch(() => {
          if (!cancelled) setGaveUp(true);
        });
    }, 1500);

    return () => {
      cancelled = true;
      cancelIdle();
      started?.dispose();
      if (engine.current === started) engine.current = null;
      setLive(false);
      setShowing(null);
    };
  }, [wantLive, hero, beta]);

  // The page changes theme once the phone is ready for it: the other theme's stills and screens.
  useEffect(
    () =>
      addPresenter((next) =>
        Promise.all([
          ...(['hero', 'beta'] as const).flatMap((home) => POSTER_WIDTHS.map((width) => prepareCapture(poster(home, next, width)))),
          engine.current?.prepare(next),
        ]),
      ),
    [],
  );

  const journey = useMemo<Journey>(() => ({ showing, live, dark, setHero, setBeta }), [showing, live, dark]);

  return (
    <JourneyContext.Provider value={journey}>
      {children}
      {/* Where the phone flies. Fixed to the viewport, under the nav, and never in the way of a click. */}
      <div ref={layer} aria-hidden="true" className="pointer-events-none fixed inset-0 z-30 overflow-hidden" />
    </JourneyContext.Provider>
  );
}

const stage = { width: 1 + HERO_STAGE.side * 2, height: HERO_STAGE.above + HERO_STAGE.visible };

/**
 * The hero's phone: the slot the old photograph had (the device as wide as the
 * slot, its top rising from the foot of the first screen, cut off by the end
 * of the section), with a stage around it a little wider and taller than the
 * slot so the device has room to turn.
 */
export function HeroPhone() {
  const { showing, dark, setHero } = useJourney();
  return (
    <div className="relative w-[min(62vw,540px)] md:w-[min(34vw,540px)]" style={{ aspectRatio: '1113 / 1347' }}>
      <div
        ref={setHero}
        className="pointer-events-none absolute bottom-0"
        style={{
          left: `${-HERO_STAGE.side * 100}%`,
          right: `${-HERO_STAGE.side * 100}%`,
          top: `${(-HERO_STAGE.above / HERO_STAGE.visible) * 100}%`,
        }}
      >
        <img
          src={poster('hero', dark, 1400)}
          srcSet={posterSet('hero', dark)}
          sizes="(min-width: 768px) min(44.2vw, 702px), min(80.6vw, 702px)"
          width={1400}
          height={Math.round((1400 * stage.height) / stage.width)}
          alt={screenAlt(SCREENS.hero, dark)}
          decoding="async"
          draggable={false}
          // Out of sight, not out of the page: the picture's description still stands for the canvas that covers it.
          className={`absolute inset-0 h-full w-full select-none ${showing === 'hero' ? 'opacity-0' : ''}`}
        />
      </div>
    </div>
  );
}

/**
 * Where the phone ends, beside Beta Access: a square a quarter of the way
 * across the section, sized from the viewport. The live phone flies to it; the
 * still sits in it when there is no live phone.
 */
export function BetaPhone() {
  const { live, dark, setBeta } = useJourney();
  return (
    <div ref={setBeta} className="beta-phone pointer-events-none absolute left-1/4 top-1/2 hidden aspect-square -translate-x-1/2 -translate-y-1/2 md:block">
      <BetaStill dark={dark} covered={live} sizes="min(80.6vh, 97.5vw, 832px)" />
    </div>
  );
}

/** The same picture, in the flow of the page above the copy, for the one-column layout. */
export function BetaPhoneStill() {
  const { dark } = useJourney();
  return (
    <div className="pointer-events-none relative mx-auto -mb-2 -mt-10 aspect-square w-[min(96vw,440px)] md:hidden">
      <BetaStill dark={dark} covered={false} sizes="min(96vw, 440px)" />
    </div>
  );
}

function BetaStill({ dark, covered, sizes }: { dark: boolean; covered: boolean; sizes: string }) {
  return (
    <img
      src={poster('beta', dark, 1400)}
      srcSet={posterSet('beta', dark)}
      sizes={sizes}
      width={1400}
      height={1400}
      alt={screenAlt(SCREENS.beta, dark)}
      loading="lazy"
      decoding="async"
      draggable={false}
      className={`absolute inset-0 h-full w-full select-none ${covered ? 'opacity-0' : ''}`}
    />
  );
}
