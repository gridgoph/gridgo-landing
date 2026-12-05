import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useMediaQuery } from '../../utils/useMediaQuery';
import { APP_SCREENS } from '../appScreens';
import { addPresenter, prepareCapture } from '../captures';
import { HERO_STAGE, type Home } from './journey';
import type { Cover, PhoneEngine } from './engine';

/**
 * The landing page's phone, from the hero to Beta Access.
 *
 * Every visitor gets the stills first: a picture of the phone rising under the
 * headline and a picture of it beside Beta Access (public/hero-phone, rendered
 * from the same scene). They are the whole experience on a phone, under
 * reduced motion, without WebGL and if the 3D chunk fails to load.
 *
 * On a wider screen with motion allowed, the 3D scene (./live, its own chunk,
 * three.js included) is fetched once the hero is up and the browser is idle,
 * so the headline and buttons never wait for it. It draws exactly what the
 * still shows, takes its place, and from then on answers the scroll. A still
 * gives way only when the live phone says it has that still covered (see
 * Cover in ./engine), and is back the moment it says otherwise.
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
  beta: APP_SCREENS.upload,
} as const;

const UNCOVERED: Cover = { hero: false, beta: false };

type Journey = {
  /** Which stills the live phone is standing in for right now. */
  cover: Cover;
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
  const [cover, setCover] = useState<Cover>(UNCOVERED);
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
    // The flight is measured against the foot of the section the Beta slot sits in, and the hero's stage is cut off by its own.
    const betaSection = beta?.closest('section');
    const heroClip = hero?.closest('section');
    if (!wantLive || !hero || !heroClip || !beta || !betaSection || !layer.current) return;
    const flightLayer = layer.current;
    let cancelled = false;
    let started: PhoneEngine | null = null;

    const cancelIdle = whenIdle(() => {
      void import('./live')
        .then(({ startPhone }) => {
          if (cancelled) return;
          const phone = startPhone({
            hero,
            heroClip,
            beta,
            betaSection,
            layer: flightLayer,
            dark: latest.current.dark,
            playing: latest.current.playing,
            screens: SCREENS,
            onCover: (next) => {
              if (!cancelled) setCover(next);
            },
            // Drawing failed or the GPU went away, and the engine has let go: the stills are back for the rest of the visit.
            onFailed: () => {
              if (!cancelled) setGaveUp(true);
            },
            allowSoftware: import.meta.env.DEV && new URLSearchParams(window.location.search).has('softgl'),
          });
          started = phone.engine;
          engine.current = started;
          if (import.meta.env.DEV) (window as unknown as { __gridgoPhone?: unknown }).__gridgoPhone = phone;
        })
        // No WebGL, a blocked chunk, a software renderer: nothing was left allocated, and the stills are already on the page.
        .catch(() => {
          if (!cancelled) setGaveUp(true);
        });
    }, 1500);

    return () => {
      cancelled = true;
      cancelIdle();
      started?.dispose();
      if (engine.current === started) engine.current = null;
      setCover(UNCOVERED);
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

  const journey = useMemo<Journey>(() => ({ cover, dark, setHero, setBeta }), [cover, dark]);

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
  const { cover, dark, setHero } = useJourney();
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
          alt={SCREENS.hero.alt}
          decoding="async"
          draggable={false}
          // Out of sight, not out of the page: the picture's description still stands for the canvas that covers it.
          className={`absolute inset-0 h-full w-full select-none ${cover.hero ? 'opacity-0' : ''}`}
        />
      </div>
    </div>
  );
}

/**
 * Where the phone ends, beside Beta Access: a square a quarter of the way
 * across the section, and from lg a little less, where the old phone was,
 * sized from the viewport. The live phone flies to it; the
 * still sits in it when there is no live phone.
 */
export function BetaPhone() {
  const { cover, dark, setBeta } = useJourney();
  return (
    <div ref={setBeta} className="beta-phone pointer-events-none absolute left-1/4 top-1/2 hidden aspect-square lg:left-[23%] -translate-x-1/2 -translate-y-1/2 md:block">
      <BetaStill dark={dark} covered={cover.beta} sizes="min(78vh, 97.5vw, 806px)" />
    </div>
  );
}

/** The same picture, in the flow of the page above the copy, for the one-column layout. Sized so the phone clears the nav when the section fills a phone's screen. */
export function BetaPhoneStill() {
  const { dark } = useJourney();
  return (
    <div className="pointer-events-none relative mx-auto -mb-5 -mt-10 aspect-square w-[min(88vw,440px)] md:hidden">
      <BetaStill dark={dark} covered={false} sizes="min(88vw, 440px)" />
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
      alt={SCREENS.beta.alt}
      loading="lazy"
      decoding="async"
      draggable={false}
      className={`absolute inset-0 h-full w-full select-none ${covered ? 'opacity-0' : ''}`}
    />
  );
}
