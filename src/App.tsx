import { useCallback, useEffect, useState, useRef } from 'react';
import type { ForwardRefExoticComponent, HTMLAttributes, MouseEvent, RefAttributes } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { EcosystemSection } from './components/EcosystemSection';
import { HowItWorksVideos } from './components/HowItWorksVideos';
import { Menu, X, MessageCircle, Zap, ShieldCheck, ChevronUp, ChevronDown, Moon, Sun, Smartphone, Store, ArrowRight, Pause, Play } from 'lucide-react';
import { HardDriveUploadIcon, TruckIcon, ListIcon, TimerIcon, MessageCircleIcon } from 'lucide-animated';
import { Link } from 'react-router-dom';
import { clientPlayStoreUrl, landingLinks } from './utils/landingLinks';
import { useTheme } from './utils/useTheme';
import { OpenerStage } from './components/OpenerIntro';
import { FooterLegalLinks } from './legal/FooterLegalLinks';
import { openCookieSettings } from './consent/cookieChoice';
import { EARLY_ACCESS_NOTE, SHOP_EARLY_ACCESS_PATH } from './earlyAccess/logic';
import { AppleMark, GooglePlayMark, GridgoLogo, WordmarkGo } from './components/BrandMarks';
import { REDUCED_MOTION, useMediaQuery } from './utils/useMediaQuery';
import { BetaPhone, BetaPhoneStill, HeroPhone, PhoneJourney } from './components/phone3d/PhoneJourney';
import { prepareTheme } from './components/captures';
import { heroMoving } from './components/heroMotion';
import { usePageVisible } from './utils/usePageVisible';
import { watchOverlap } from './utils/watchOverlap';

const NAV_LINKS = [
  { href: '#features', id: 'features', label: 'Features' },
  { href: '#process', id: 'process', label: 'How it Works' },
  { href: '#ecosystem', id: 'ecosystem', label: 'Ecosystem' },
  { href: '#support', id: 'support', label: 'Support' },
  { href: '#about', id: 'about', label: 'About Us' },
] as const;

function Navbar({ isDarkMode, toggleDarkMode, revealed, onLogo }: { isDarkMode: boolean, toggleDarkMode: () => void, revealed: boolean, onLogo: (event: MouseEvent) => void }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const [overYellow, setOverYellow] = useState(false);
  const [mostlyYellow, setMostlyYellow] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const nodes = NAV_LINKS.map((link) => document.getElementById(link.id)).filter((node): node is HTMLElement => Boolean(node));
    const seen = new Map<string, IntersectionObserverEntry>();
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => seen.set(entry.target.id, entry));
      const visible = [...seen.values()]
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRect.height - a.intersectionRect.height)[0];
      setActive(visible?.target.id ?? null);
    }, { rootMargin: '-42% 0px -48% 0px', threshold: 0 });
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  // The bar floats over the page. GO needs its dark edge while any part of it is over the yellow section.
  // GRID and the dots have no edge, so they turn dark once the yellow reaches the middle of the letters.
  const go = useRef<HTMLSpanElement>(null);
  const measureGo = useRef<(() => void) | null>(null);
  useEffect(() => {
    const section = document.getElementById('features');
    if (!go.current || !section) return;
    const watch = watchOverlap(go.current, section, (over, middle) => {
      setOverYellow(over);
      setMostlyYellow(middle);
    });
    measureGo.current = watch.measure;
    return () => {
      measureGo.current = null;
      watch.stop();
    };
  }, []);

  const linkClass = (id: string) =>
    `transition-colors hover:text-[var(--color-primary)] ${active === id ? 'text-[var(--color-primary)]' : ''}`;

  return (
    <>
      <motion.nav
        initial={false}
        animate={revealed ? { y: 0, opacity: 1, filter: 'blur(0px)' } : { y: -24, opacity: 0, filter: 'blur(8px)' }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        // onUpdate runs before the new position is drawn, so measure on the next frame.
        onUpdate={() => requestAnimationFrame(() => measureGo.current?.())}
        style={{ pointerEvents: revealed ? 'auto' : 'none' }}
        inert={!revealed}
        className="fixed top-0 left-0 right-0 z-[60] px-8 py-4 flex items-center justify-between"
      >
        {/* Logo */}
        <a href="#hero" onClick={onLogo} className="flex items-center gap-3 cursor-pointer px-5 py-2.5 rounded-full border border-black/10 dark:border-white/10 bg-transparent backdrop-blur-md text-black dark:text-white hover:bg-black/5 dark:hover:bg-white/5 transition duration-500">
          <GridgoLogo goRef={go} on={overYellow && !isOpen ? 'yellow' : undefined} ink={mostlyYellow && !isOpen} />
        </a>

        {/* Center Nav */}
        <div className={`hidden 2xl:flex whitespace-nowrap rounded-full px-6 py-2.5 items-center gap-7 text-sm font-medium absolute left-1/2 -translate-x-1/2 border transition duration-500 ${isScrolled ? 'bg-white dark:bg-black/60 backdrop-blur-md border-black/10 dark:border-white/10' : 'bg-transparent border-transparent backdrop-blur-none'}`}>
          {NAV_LINKS.map((link) => (
            <a key={link.id} href={link.href} aria-current={active === link.id ? 'true' : undefined} className={linkClass(link.id)}>{link.label}</a>
          ))}
          <Link to="/tutorials" className="transition-colors hover:text-[var(--color-primary)]">Tutorials</Link>
          <Link to={SHOP_EARLY_ACCESS_PATH} className="font-bold text-[var(--color-primary-text)] transition-colors hover:text-[var(--color-primary)]">For print shops</Link>
        </div>

        {/* Right Nav */}
        <div className="flex items-center gap-3 z-50">
          <Link to="/download#early-access" className={`hidden md:flex items-center px-5 py-2 rounded-full border border-[var(--color-primary)] text-sm font-bold text-black dark:text-white hover:bg-[var(--color-primary)] hover:text-black transition duration-300 ${isScrolled ? 'bg-white/80 dark:bg-black/60 backdrop-blur-md' : 'bg-transparent'}`}>
            Get Early Access
          </Link>
          <Link to="/download" className="hidden md:flex items-center px-6 py-2 bg-[var(--color-primary)] text-black font-bold text-sm rounded-full hover:brightness-110 transition shadow-[0_0_15px_rgba(255,222,88,0.3)]">
            Download
          </Link>

          {/* Dark Mode Toggle */}
          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            className={`p-2 rounded-full relative border transition duration-500 ${isScrolled ? 'bg-white/80 dark:bg-black/60 backdrop-blur-md border-black/10 dark:border-white/10' : 'bg-transparent border-transparent backdrop-blur-none'}`}
          >
            {isDarkMode ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
          </button>
          {/* Mobile Hamburger Button */}
          <button
            aria-label={isOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={isOpen}
            className={`2xl:hidden p-2 rounded-full relative border transition duration-500 ${isScrolled ? 'bg-white dark:bg-black/60 backdrop-blur-md border-black/10 dark:border-white/10' : 'bg-transparent border-transparent backdrop-blur-none'}`}
            onClick={() => setIsOpen(!isOpen)}
          >
            {isOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </motion.nav>

      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20, filter: 'blur(10px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -20, filter: 'blur(10px)' }}
            className="fixed inset-0 z-50 bg-white dark:bg-black/90 backdrop-blur-lg flex flex-col items-center justify-center gap-8 2xl:hidden"
          >
            {NAV_LINKS.map((link) => (
              <a key={link.id} href={link.href} onClick={() => setIsOpen(false)} aria-current={active === link.id ? 'true' : undefined} className={`text-2xl font-bold transition-colors ${linkClass(link.id)}`}>{link.label}</a>
            ))}
            <Link to="/tutorials" onClick={() => setIsOpen(false)} className="text-2xl font-bold hover:text-[var(--color-primary)] transition-colors">Tutorials</Link>
            <Link to={SHOP_EARLY_ACCESS_PATH} onClick={() => setIsOpen(false)} className="text-2xl font-bold text-[var(--color-primary-text)] hover:text-[var(--color-primary)] transition-colors">For print shops</Link>
            <Link to="/download#early-access" onClick={() => setIsOpen(false)} className="text-2xl font-bold hover:text-[var(--color-primary)] transition-colors">Get Early Access</Link>
            <Link to="/download" onClick={() => setIsOpen(false)} className="text-2xl font-bold hover:text-[var(--color-primary)] transition-colors">Download</Link>
            {/* <div className="flex gap-4 mt-8">
              <button className="px-8 py-3 bg-white dark:bg-black/60 backdrop-blur-md border border-black/10 dark:border-white/10 rounded-full transition-colors font-bold" onClick={() => setIsOpen(false)}>Log In</button>
              <button className="px-8 py-3 bg-[var(--color-primary)] text-black rounded-full hover:bg-yellow-400 transition-colors font-bold" onClick={() => setIsOpen(false)}>Sign Up</button>
            </div> */}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function HeroSection({ isDarkMode, revealed, playing, onPlayingChange }: { isDarkMode?: boolean, revealed: boolean, playing: boolean, onPlayingChange: (playing: boolean) => void }) {
  // Nothing loops where nobody can see it: off screen and in a hidden tab the map and the arrow stop too.
  const section = useRef<HTMLElement>(null);
  const [inView, setInView] = useState(true);
  const pageVisible = usePageVisible();
  useEffect(() => {
    const node = section.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const moving = heroMoving({ playing, inView, pageVisible });
  return (
    // The section's own background is a still frame of the map. The animation
    // goes over it only while the hero is moving, so it is never fetched
    // under reduced motion and stops with the pause button, off screen and in a hidden tab.
    <section ref={section} id="hero" className="relative z-10 flex min-h-[100svh] flex-col items-center overflow-hidden bg-map bg-cover bg-center" style={{ backgroundImage: `url(${isDarkMode ? "/hero-map-dark.webp" : "/hero-map-light.webp"})` }}>
      {moving && (
        <div aria-hidden="true" className="absolute inset-0 z-0 bg-map bg-cover bg-center pointer-events-none" style={{ backgroundImage: `url(${isDarkMode ? "/Dark_route_animation.gif" : "/Light-lights-route-animation.gif"})` }} />
      )}
      <div className="absolute inset-0 bg-white/60 dark:bg-black/40 backdrop-blur-sm dark:backdrop-blur-[3px] z-0 pointer-events-none" />

      {/* Copy sits in the open area above the phone and stays centered as the viewport changes */}
      <div className="relative z-10 flex min-h-[100svh] w-full flex-col items-center px-5 pt-20 text-center sm:px-6 md:pt-24">
        <div className="flex w-full max-w-3xl flex-1 flex-col items-center justify-center pb-[22vh] sm:pb-[20vh] md:pb-[24vh]">
          {/* Logo and Tagline */}
          <motion.div
            initial={false}
            animate={revealed ? { opacity: 1, y: 0, filter: 'blur(0px)' } : { opacity: 0, y: 20, filter: 'blur(10px)' }}
            transition={{ duration: 0 }}
            className="mb-1 flex w-full flex-col items-center"
          >
            {/* 3x3 Grid Logo */}
            <div className="mb-1 grid grid-cols-3 gap-1.5">
              <div className="h-2.5 w-2.5 rounded-full bg-black dark:bg-white"></div>
              <div className="h-2.5 w-2.5 rounded-full bg-black dark:bg-white"></div>
              <div className="h-2.5 w-2.5 rounded-full bg-[var(--color-primary)]"></div>
              <div className="h-2.5 w-2.5 rounded-full bg-black dark:bg-white"></div>
              <div className="h-2.5 w-2.5 rounded-full bg-black dark:bg-white"></div>
              <div className="h-2.5 w-2.5 rounded-full bg-gray-400"></div>
              <div className="h-2.5 w-2.5 rounded-full bg-black dark:bg-white"></div>
              <div className="h-2.5 w-2.5 rounded-full bg-black dark:bg-white"></div>
              <div className="h-2.5 w-2.5 rounded-full bg-gray-400"></div>
            </div>
            <span className="mt-1 text-3xl font-black uppercase tracking-widest sm:text-4xl">GRID<WordmarkGo /></span>
            <p className="mt-1.5 max-w-full text-[10px] font-semibold uppercase leading-relaxed tracking-[0.16em] text-gray-800 dark:text-gray-200 sm:text-[11px] sm:tracking-[0.22em] md:text-sm md:tracking-[0.3em]">
              Mapping the future of printing.
            </p>
          </motion.div>

          {/* Main Headings */}
          <motion.div
            initial={false}
            animate={revealed ? { opacity: 1, y: 0, filter: 'blur(0px)' } : { opacity: 0, y: 20, filter: 'blur(10px)' }}
            transition={{ duration: 0 }}
            className="relative z-20 flex w-full max-w-3xl flex-col items-center"
          >
            <h1 className="mb-3 w-full text-balance text-[2.35rem] font-bold leading-[1.08] tracking-tight text-[var(--color-primary)] sm:text-5xl md:text-6xl lg:text-7xl">
              Design. Tap. <span className="whitespace-nowrap">Print<span data-print-dot className="print-stop">.</span></span>
            </h1>
            <p className="mx-auto mb-2 w-full max-w-2xl text-base font-medium leading-relaxed text-gray-700 dark:text-gray-300 sm:text-lg md:text-xl">
              Send your files from the app straight to our printers. We'll handle the printing and deliver it to your door so you don't have to leave your seat.
            </p>
            <div className="mt-5 mb-2 flex w-full max-w-md flex-col items-stretch gap-3 sm:max-w-none sm:flex-row sm:justify-center">
              <Link
                to="/download#early-access"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--color-primary)] px-7 py-3.5 text-[15px] font-bold text-black shadow-[0_0_20px_rgba(255,222,88,0.35)] transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]"
              >
                <Smartphone size={18} aria-hidden="true" className="shrink-0" />
                Get Early Access
              </Link>
              <Link
                to="/download#apk"
                className="inline-flex items-center justify-center gap-2 rounded-full border border-black/25 bg-white/60 px-7 py-3.5 text-[15px] font-bold text-black backdrop-blur-md transition hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] dark:border-white/30 dark:bg-black/40 dark:text-white dark:hover:text-[var(--color-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]"
              >
                Direct download (APK)
              </Link>
            </div>
            <p className="mb-5 text-sm font-medium text-gray-700 dark:text-gray-300">{EARLY_ACCESS_NOTE}</p>
            {/* Print shops have their own app and their own test: this is their way in. */}
            <Link
              to={SHOP_EARLY_ACCESS_PATH}
              className="group mb-6 flex w-full max-w-md sm:max-w-lg items-center gap-3 rounded-full border border-[var(--color-primary)]/60 bg-white/70 py-2 pl-2 pr-5 text-left backdrop-blur-md transition hover:border-[var(--color-primary)] dark:bg-black/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary)] text-black">
                <Store size={20} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block text-[15px] font-bold text-black dark:text-white">Become a printing supplier</span>
                <span className="block text-[13px] text-gray-700 dark:text-gray-300">Own or work at a print shop? Get print jobs near you.</span>
              </span>
              <ArrowRight size={18} aria-hidden="true" className="shrink-0 text-[var(--color-primary-text)] transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
            </Link>
            {revealed && (
              <motion.a
                href="#features"
                aria-label="Scroll to Features"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--color-primary)]/50 bg-white/70 text-[var(--color-primary)] backdrop-blur-md dark:bg-black/50"
                initial={{ opacity: 0 }}
                animate={moving ? { opacity: 1, y: [0, 6, 0] } : { opacity: 1, y: 0 }}
                transition={moving ? { opacity: { duration: 0.4 }, y: { duration: 1.6, repeat: Infinity, ease: 'easeInOut', delay: 0.6 } } : { duration: 0.2 }}
              >
                <ChevronDown size={18} />
              </motion.a>
            )}
          </motion.div>
        </div>
      </div>

      {/* The phone rises from the foot of the first screen and comes up with the page. */}
      <motion.div
        initial={false}
        animate={revealed ? { opacity: 1, y: 0, filter: 'blur(0px)' } : { opacity: 0, y: 80, filter: 'blur(10px)' }}
        transition={{ duration: 0 }}
        className="relative z-10 -mt-28 flex w-full justify-center md:-mt-32"
      >
        <HeroPhone />
      </motion.div>

      {/* One switch for everything in the hero that moves on its own: the map, the arrow and the phone's drift. */}
      {revealed && (
        <button
          type="button"
          onClick={() => onPlayingChange(!playing)}
          aria-label={playing ? 'Pause animation' : 'Play animation'}
          className="absolute right-4 top-[calc(100svh-3.75rem)] z-20 flex size-10 items-center justify-center rounded-full border border-black/15 bg-white/70 text-black backdrop-blur-md transition hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)] dark:border-white/20 dark:bg-black/50 dark:text-white md:right-8"
        >
          {playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
        </button>
      )}
    </section>
  );
}

type AnimatedIconHandle = {
  startAnimation: () => void;
  stopAnimation: () => void;
};

type AnimatedIconProps = HTMLAttributes<HTMLDivElement> & {
  size?: number;
  animateOnHover?: boolean;
};

type AnimatedIconComponent = ForwardRefExoticComponent<
  AnimatedIconProps & RefAttributes<AnimatedIconHandle>
>;

function FeatureCard({ icon: Icon, title, desc }: { icon: AnimatedIconComponent, title: string, desc: string }) {
  const iconRef = useRef<AnimatedIconHandle>(null);

  useEffect(() => {
    const interval = setInterval(() => {
      iconRef.current?.startAnimation();
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, y: 30, filter: 'blur(15px)' }}
      whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      transition={{ duration: 0.8, ease: 'easeOut' }}
      viewport={{ once: true, margin: '-50px' }}
      className="flex flex-col items-center text-center px-4 py-2 text-black"
    >
      <div className="w-20 h-20 mb-3 relative flex items-center justify-center text-black">
        <Icon ref={iconRef} size={56} />
      </div>
      <h3 className="font-heading text-[20px] font-bold mb-2 tracking-tight">{title}</h3>
      <p className="text-[13px] md:text-[14px] leading-relaxed max-w-[350px] font-medium text-black/90">{desc}</p>
    </motion.div>
  );
}

function FeaturesSection() {
  return (
    <section id="features" className="min-h-screen bg-[#FFDE58] text-black py-20 relative z-10 flex flex-col justify-center overflow-hidden">
      <div className="max-w-6xl mx-auto px-4 w-full">
        <h2 className="font-heading text-[36px] md:text-[42px] tracking-tight font-bold text-center mb-16">Features</h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-4 mb-10">
          <FeatureCard
            icon={HardDriveUploadIcon}
            title="One-Tap Upload"
            desc="No more carrying USB sticks or emailing files to yourself. Directly upload your documents, apparel designs, or 3D designs from your phone or cloud storage in seconds."
          />
          <FeatureCard
            icon={TruckIcon}
            title="Live Order Tracking"
            desc="Watch your project move from the printer to the delivery rider in real-time. You'll know exactly when your package is arriving, just like a food delivery app."
          />
          <FeatureCard
            icon={ListIcon}
            title="The Queue"
            desc="Need a document, apparel, and a 3D model at the same time? Add different types of prints to a single order and have them all delivered in one go to save on shipping."
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-16 max-w-4xl mx-auto">
          <FeatureCard
            icon={TimerIcon}
            title="24/7 App Operations"
            desc="Inspiration doesn't have a closing time. Whether it's 2 PM or 2 AM, you can upload your files and start the process. Our system works 24/7 so your project never has to wait for a shop to open."
          />
          <FeatureCard
            icon={MessageCircleIcon}
            title="Live Support & Tracking"
            desc="From upload to doorstep, help is just a tap away. Chat live with your delivery rider for drop-off updates, or message our support team anytime. We bridge the gap to your print."
          />
        </div>
      </div>
    </section>
  );
}

function HowItWorksSection() {
  return (
    <section id="process" className="min-h-screen bg-white dark:bg-black py-32 relative z-10 text-black dark:text-white flex flex-col justify-center overflow-hidden">
      <div className="max-w-6xl mx-auto px-6 w-full">
        <h2 className="text-4xl md:text-5xl font-bold text-center mb-24">How it Works</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-16 text-center">

          <motion.div
            initial={{ opacity: 0, y: 30, filter: 'blur(15px)' }}
            whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
            viewport={{ once: true, margin: '-50px' }}
            className="flex flex-col items-center"
          >
            <div className="text-7xl md:text-8xl font-bold text-gray-500 mb-6 tracking-tighter">01</div>
            <h3 className="text-2xl font-bold mb-4">Upload</h3>
            <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed max-w-sm mx-auto">
              No more carrying USB sticks or emailing files to yourself. Directly upload your documents or 3D designs from your phone or cloud storage in seconds.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 30, filter: 'blur(15px)' }}
            whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ duration: 0.8, delay: 0.2, ease: 'easeOut' }}
            viewport={{ once: true, margin: '-50px' }}
            className="flex flex-col items-center"
          >
            <div className="text-7xl md:text-8xl font-bold text-gray-500 mb-6 tracking-tighter">02</div>
            <h3 className="text-2xl font-bold mb-4">Print</h3>
            <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed max-w-sm mx-auto">
              Select your printing preferences, paper types, or 3D materials. Our system instantly routes your files directly to our high-quality printing hubs.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 30, filter: 'blur(15px)' }}
            whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ duration: 0.8, delay: 0.4, ease: 'easeOut' }}
            viewport={{ once: true, margin: '-50px' }}
            className="flex flex-col items-center"
          >
            <div className="text-7xl md:text-8xl font-bold text-gray-500 mb-6 tracking-tighter">03</div>
            <h3 className="text-2xl font-bold mb-4">Deliver</h3>
            <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed max-w-sm mx-auto">
              Watch your project move from the printer to the delivery rider in real-time. You'll know exactly when your package is arriving at your door.
            </p>
          </motion.div>

        </div>

        <HowItWorksVideos />
      </div>
    </section>
  );
}

function SupportSection({ isDarkMode }: { isDarkMode?: boolean }) {
  return (
    <section id="support" className="min-h-screen bg-map py-24 relative z-10 overflow-hidden" style={{ backgroundImage: `url(${isDarkMode ? "/GRIDGO_BG.png" : "/GRIDGO_BG_WHITE.png"})` }}>
      <div className="absolute inset-0 bg-white/60 backdrop-blur-sm z-0 pointer-events-none dark:hidden" />
      <div className="max-w-6xl mx-auto px-6 relative z-10">

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 30, filter: 'blur(15px)' }}
          whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ duration: 1, ease: 'easeOut' }}
          viewport={{ once: true, margin: '-80px' }}
          className="text-center mb-20"
        >
          <p className="text-xs tracking-[0.35em] uppercase text-[var(--color-primary)] mb-3">We're here for you</p>
          <h2 className="text-4xl md:text-5xl font-bold mb-5">Support &amp; Help</h2>
          <p className="text-gray-600 dark:text-gray-400 max-w-xl mx-auto">
            Get help with orders, delivery updates, account questions, or technical print concerns through one tracked support flow.
          </p>
        </motion.div>

        {/* Ticketing Support Box */}
        <motion.div
          initial={{ opacity: 0, y: 40, filter: 'blur(20px)' }}
          whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ duration: 0.9, ease: 'easeOut' }}
          viewport={{ once: true, margin: '-80px' }}
          className="relative max-w-3xl mx-auto rounded-3xl border border-[var(--color-primary)]/20 bg-gray-100 dark:bg-[#0A0A0A] backdrop-blur-md p-10 md:p-14 flex flex-col items-center text-center gap-6 overflow-hidden shadow-2xl"
        >
          {/* accent glow */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full bg-[var(--color-primary)]/5 blur-[100px] pointer-events-none" />

          <div className="w-16 h-16 rounded-2xl bg-[var(--color-primary)]/15 flex items-center justify-center mb-2 border border-[var(--color-primary)]/20 shadow-[0_0_20px_rgba(255,222,88,0.15)] relative z-10">
            <MessageCircle size={32} className="text-[var(--color-primary)]" strokeWidth={1.5} />
          </div>

          <div className="relative z-10 max-w-xl">
            <h3 className="text-3xl md:text-4xl font-bold mb-4 text-black dark:text-white">GRIDGO Ticketing Support</h3>
            <p className="text-gray-600 dark:text-gray-400 leading-relaxed text-base md:text-lg">
              Experience seamless, human-led support. Submit a ticket with your order issues, delivery updates, or technical questions, and our dedicated admin team will get back to you with real-time solutions straight to your inbox.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-4 mt-2 w-full sm:w-auto relative z-10">
            <div className="flex items-center justify-center gap-2 bg-black/5 dark:bg-white/5 rounded-full px-6 py-2.5 border border-black/10 dark:border-white/10">
              <ShieldCheck size={18} className="text-[var(--color-primary)]" />
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Human-led responses</span>
            </div>
            <div className="flex items-center justify-center gap-2 bg-black/5 dark:bg-white/5 rounded-full px-6 py-2.5 border border-black/10 dark:border-white/10">
              <Zap size={18} className="text-[var(--color-primary)]" />
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Fast resolution</span>
            </div>
          </div>

          <Link to="/support" className="mt-4 w-full sm:w-auto px-10 py-3.5 rounded-full bg-[var(--color-primary)] text-black font-bold text-base hover:bg-[#FFE57F] hover:scale-105 hover:shadow-[0_0_25px_rgba(255,222,88,0.3)] transition-all duration-300 relative z-10">
            Submit a Ticket Now
          </Link>
          <Link to="/report" className="text-sm font-semibold text-gray-700 dark:text-gray-300 underline decoration-[var(--color-primary)] decoration-2 underline-offset-4 hover:text-[var(--color-primary)] relative z-10">
            Found a bug or want something changed? Report an issue
          </Link>
        </motion.div>

        {/* Bottom stat row */}
        <motion.div
          initial={{ opacity: 0, y: 20, filter: 'blur(10px)' }}
          whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ duration: 0.8, delay: 0.2, ease: 'easeOut' }}
          viewport={{ once: true, margin: '-60px' }}
          className="grid grid-cols-3 gap-2 md:gap-4 mt-12 text-center"
        >
          {[
            { value: '< 5 min', label: 'Avg. response time' },
            { value: '24 / 7', label: 'Support availability' },
            { value: '99 %', label: 'Issue resolution rate' },
          ].map(({ value, label }) => (
            <div key={label} className="rounded-2xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 py-4 px-2 md:py-6 md:px-4 flex flex-col items-center justify-center">
              <p className="text-[15px] sm:text-lg md:text-3xl font-bold text-[var(--color-primary)] mb-1">{value}</p>
              <p className="text-[9px] sm:text-[10px] md:text-xs text-gray-600 dark:text-gray-400 uppercase tracking-normal md:tracking-widest break-words w-full">{label}</p>
            </div>
          ))}
        </motion.div>

      </div>
    </section>
  );
}

function AboutSection({ isDarkMode }: { isDarkMode?: boolean }) {
  return (
    <section id="about" className="min-h-screen bg-map py-32 relative z-10 flex flex-col justify-center overflow-hidden" style={{ backgroundImage: `url(${isDarkMode ? "/GRIDGO_BG.png" : "/GRIDGO_BG_WHITE.png"})` }}>
      <div className="absolute inset-0 bg-white/60 backdrop-blur-sm z-0 pointer-events-none dark:hidden" />
      <div className="max-w-[1280px] mx-auto px-8 w-full relative z-10">
        <h2 className="font-heading text-4xl md:text-[42px] font-bold text-center mb-24 tracking-tight">About Us</h2>

        {/*
          From xl the photo and the text sit side by side and the photo is as
          tall as the text: its top edge level with the top of the first "the",
          its bottom edge with the last line of the goal. The two ends of the
          text are trimmed to their ink (text-box) so that is true of the
          letters, not of the empty leading around them. The column widths
          give the photo close to its own 3:2 at that height, so object-cover
          crops next to nothing. Narrower than xl the text would be much
          taller than the photo is wide, so the photo sits above it instead.
        */}
        <div className="grid grid-cols-1 gap-10 xl:grid-cols-[minmax(0,1.02fr)_minmax(0,1fr)] xl:items-stretch xl:gap-12">
          <motion.div
            initial={{ opacity: 0, x: -50, filter: 'blur(20px)' }}
            whileInView={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
            transition={{ duration: 1, ease: 'easeOut' }}
            viewport={{ once: true, margin: '-100px' }}
            className="relative mx-auto w-full max-w-[640px] xl:mx-0 xl:max-w-none"
          >
            <img src="/founders-team-portrait.jpg" alt="GRIDGO founders" width={1536} height={1024} className="block aspect-[3/2] h-auto w-full object-cover xl:absolute xl:inset-0 xl:aspect-auto xl:h-full" />
          </motion.div>

          <div className="mx-auto flex w-full max-w-[640px] flex-col gap-8 xl:mx-0 xl:max-w-none xl:gap-7">
            <motion.div initial={{ opacity: 0, y: 20, filter: 'blur(10px)' }} whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }} viewport={{ once: true, margin: '-50px' }} transition={{ duration: 0.8, ease: 'easeOut' }}>
              <div className="mb-2 leading-tight">
                <span className="font-heading text-[16px] md:text-[18px] font-normal text-black dark:text-white block xl:[text-box:trim-start_cap_alphabetic]">the</span>
                <span className="font-heading text-[24px] md:text-[28px] font-bold text-black dark:text-white block tracking-tight">vision.</span>
              </div>
              <p className="text-gray-700 dark:text-gray-300 text-[13px] md:text-[14px] font-light leading-relaxed">"To be the essential <span className="text-[var(--color-primary)] font-bold">digital printing partner in the global market</span>, making the transition from digital design to physical reality effortless and stress-free for every user."</p>
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 20, filter: 'blur(10px)' }} whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }} viewport={{ once: true, margin: '-50px' }} transition={{ delay: 0.2, duration: 0.8, ease: 'easeOut' }}>
              <div className="mb-2 leading-tight">
                <span className="font-heading text-[16px] md:text-[18px] font-normal text-black dark:text-white block">the</span>
                <span className="font-heading text-[24px] md:text-[28px] font-bold text-black dark:text-white block tracking-tight">mission.</span>
              </div>
              <p className="text-gray-700 dark:text-gray-300 text-[13px] md:text-[14px] font-light leading-relaxed">"To <span className="text-[var(--color-primary)] font-bold">revolutionize the printing experience</span> by combining precision technology, high - quality output, and seamless logistics, empowering professionals and students to focus on their craft."</p>
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 20, filter: 'blur(10px)' }} whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }} viewport={{ once: true, margin: '-50px' }} transition={{ delay: 0.4, duration: 0.8, ease: 'easeOut' }}>
              <div className="mb-2 leading-tight">
                <span className="font-heading text-[16px] md:text-[18px] font-normal text-black dark:text-white block">the</span>
                <span className="font-heading text-[24px] md:text-[28px] font-bold text-black dark:text-white block tracking-tight">goal.</span>
              </div>
              <p className="text-gray-700 dark:text-gray-300 text-[13px] md:text-[14px] font-light leading-relaxed xl:[text-box:trim-end_cap_alphabetic]">"To become and lead the digital printing industry within the Philippine market in the span of <span className="text-[var(--color-primary)] font-bold">three to five years</span>."</p>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}

type TeamMemberProps = {
  image: string;
  role: string;
  name: string;
  quote: string;
  delay?: number;
  reverse?: boolean;
};

function TeamMember({ image, role, name, quote, delay = 0, reverse = false }: TeamMemberProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 50, filter: 'blur(20px)' }}
      whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      viewport={{ once: true, margin: "-100px" }}
      transition={{ duration: 1, delay, ease: "easeOut" }}
      className={`flex flex-col ${reverse ? 'md:flex-row-reverse' : 'md:flex-row'} items-center gap-12 max-w-5xl mx-auto mb-32`}
    >
      <div className="w-full md:w-1/2 flex justify-center">
        <img src={image} alt={name} className="w-64 h-64 object-cover object-[center_18%] rounded-full" />
      </div>
      <div className={`w-full md:w-1/2 ${reverse ? 'text-right' : 'text-left'}`}>
        <p className="text-[var(--color-primary)] font-semibold mb-1">Meet the {role}</p>
        <h3 className="text-4xl font-bold mb-4">{name}</h3>
        <p className="text-sm uppercase tracking-widest text-gray-600 dark:text-gray-400 mb-6">{role.toUpperCase()}</p>
        <p className="text-lg text-gray-700 dark:text-gray-300 italic border-l-4 border-[var(--color-primary)] pl-6">
          {quote}
        </p>
      </div>
    </motion.div>
  );
}

function TeamSection({ isDarkMode }: { isDarkMode?: boolean }) {
  return (
    <section className="min-h-screen bg-map py-20 relative z-10 overflow-hidden" style={{ backgroundImage: `url(${isDarkMode ? "/GRIDGO_BG.png" : "/GRIDGO_BG_WHITE.png"})` }}>
      <div className="absolute inset-0 bg-white/60 backdrop-blur-sm z-0 pointer-events-none dark:hidden" />
      <div className="px-8 relative z-10">
        <TeamMember
          image="/JR.jpg"
          role="founder"
          name="John Royce Frivaldo"
          quote="The future isn't about AI replacing our hands, but about humans using it as a catapult to reach new heights."
        />
        <TeamMember
          image="/Mark.jpg"
          role="Developer"
          name="Mark David Prado"
          quote='"Roses are red, violets are blue. My code might have bugs, but my love for you is true."'
          reverse={true}
        />
        <TeamMember
          image="/Ven.jpg"
          role="Developer"
          name="Rovenado Nesta Villotes"
          quote="People are not driven by past causes but move toward goals that they themselves set."
        />
        <TeamMember
          image="/Justin.jpg"
          role="Marketing Lead"
          name="Justin Vince Oroña"
          quote="Where my tendons have been torn, my psyche has been mended. This was a worthy trade"
          reverse={true}
        />
      </div>
    </section>
  );
}

function BetaSection() {
  const { communityUrl, dashboardUrl } = landingLinks();

  return (
    <section id="download" className="min-h-[100vh] flex items-center justify-center relative z-10 py-20 px-8 overflow-hidden bg-gray-50 dark:bg-[#050505]">
      {/* Background Glow */}
      <div className="absolute left-[10%] bottom-[10%] w-[600px] h-[600px] bg-[#FFDE58]/5 rounded-full blur-[100px] pointer-events-none"></div>

      {/* Where the phone lands: the same app, at the end of the journey. */}
      <BetaPhone />

      <div className="max-w-4xl mx-auto w-full flex justify-end relative z-20">

        {/* Content */}
        <motion.div
          initial={{ opacity: 0, x: 50 }}
          whileInView={{ opacity: 1, x: 0 }}
          transition={{ duration: 1, delay: 0.2 }}
          viewport={{ once: true, margin: '-100px' }}
          className="w-full md:w-1/2 flex flex-col items-center text-center"
        >
          <div className="w-full max-w-[450px] flex flex-col items-center">
            <BetaPhoneStill />
            <h2 className="font-heading text-[30px] md:text-[34px] font-bold mb-3 tracking-tight">
              Be part of <span className="text-[var(--color-primary)]">GRIDGO</span>
            </h2>

            <p className="text-gray-800 dark:text-gray-200 text-[13px] md:text-[14px] mb-8 max-w-[380px] font-light leading-relaxed">
              Become a founding member of GRIDGO and have a <span className="text-[var(--color-primary)] font-medium">quality printing service</span> delivered to your door step.
            </p>

            {/*
              Two destinations, both of which resolve: the install page and the
              partner sign-in. The community CTA joins them only once a real
              community URL is configured — see landingLinks().
            */}
            <div
              className={`grid grid-cols-1 gap-3 mb-10 w-full ${communityUrl ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
                }`}
            >
              <Link
                to="/download"
                className="flex items-center justify-center min-h-[44px] py-3 px-4 rounded-full bg-[var(--color-primary)] text-black font-bold text-[13px] md:text-[14px] hover:brightness-110 transition"
              >
                Download the App
              </Link>
              <a
                href={dashboardUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center min-h-[44px] py-3 px-4 rounded-full border border-black/20 dark:border-white/20 font-bold text-[13px] md:text-[14px] hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] transition"
              >
                Partner Dashboard
              </a>
              {communityUrl && (
                <a
                  href={communityUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center min-h-[44px] py-3 px-4 rounded-full border border-[var(--color-primary)] text-[var(--color-primary)] font-bold text-[13px] md:text-[14px] hover:bg-[var(--color-primary)] hover:text-black transition"
                >
                  Join GRID Community
                </a>
              )}
            </div>

            <div className="flex flex-col items-center w-full">
              <p className="font-heading text-[16px] md:text-[18px] text-[var(--color-primary)] mb-0 tracking-wide font-normal">The future of printing is here.</p>
              <p className="font-heading text-[16px] md:text-[18px] text-black dark:text-white mb-6 tracking-wide font-normal">Now available.</p>

              <div className="flex gap-3">
                {/* App Store button */}
                <div className="border border-black/20 dark:border-white/20 bg-white dark:bg-black/10 dark:bg-black/40 rounded-lg px-3 py-1.5 flex items-center gap-2 cursor-pointer hover:bg-white/10 transition-colors h-[44px]">
                  <AppleMark className="w-[22px] h-[22px]" />
                  <div className="flex flex-col items-start justify-center">
                    {/* <span className="text-[9px] leading-[1] text-gray-700 dark:text-gray-300 mb-[2px]">Download on the</span> */}
                    <span className="text-[10px] font-semibold leading-[1]">Coming soon on</span>
                    <span className="text-[14px] font-semibold leading-[1]">App Store</span>
                  </div>
                </div>

                {/* Google Play button */}
                <div className="border border-black/20 dark:border-white/20 bg-[var(--color-primary)] text-black font-bold rounded-lg px-3 py-1.5 flex items-center gap-2 cursor-pointer hover:bg-white/10 transition-colors h-[44px]">
                  <GooglePlayMark className="w-[22px] h-[22px]" />
                  <div className="flex flex-col items-start justify-center">
                    <a href={clientPlayStoreUrl}>
                      {/* <span className="text-[9px] leading-[1] text-gray-700 dark:text-gray-300 mb-[2px]">GET IT ON</span> */}
                      <span className="text-[14px] font-semibold leading-[1]">Google Play</span>
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>

      </div>
    </section>
  );
}

function FooterSection() {
  const { dashboardUrl } = landingLinks();

  return (
    <footer className="bg-[#050505] text-white pt-24 pb-12 px-8 relative z-20 border-t border-white/5 font-sans">
      <div className="max-w-[1100px] mx-auto flex flex-col md:flex-row justify-between gap-16 mb-24">

        {/* Left Logo & Info */}
        <div className="flex-[1.5] max-w-sm">
          <a href="#hero" className="flex items-center gap-4 cursor-pointer mb-10">
            <div className="grid grid-cols-3 gap-1">
              <div className="w-2 h-2 bg-white rounded-full"></div>
              <div className="w-2 h-2 bg-white rounded-full"></div>
              <div className="w-2 h-2 bg-[var(--color-primary)] rounded-full"></div>
              <div className="w-2 h-2 bg-white rounded-full"></div>
              <div className="w-2 h-2 bg-white rounded-full"></div>
              <div className="w-2 h-2 bg-gray-500 rounded-full"></div>
              <div className="w-2 h-2 bg-white rounded-full"></div>
              <div className="w-2 h-2 bg-white rounded-full"></div>
              <div className="w-2 h-2 bg-gray-500 rounded-full"></div>
            </div>
            <span className="text-3xl font-black tracking-widest uppercase text-white">
              GRID<WordmarkGo on="dark" />
            </span>
          </a>

          <div className="text-gray-400 text-[13px] font-mono space-y-3 mb-12">
            <p>GRIDGO Team</p>
            <p className="leading-relaxed">The essential digital printing partner in the global market, making the transition from digital design to physical reality effortless.</p>
          </div>

          <p className="text-[#666] text-[11px] tracking-widest font-mono uppercase">SUPPORT@GRIDGO.APP</p>
        </div>

        {/* Links Columns */}
        <div className="flex-[2] flex flex-wrap md:flex-nowrap justify-between gap-12 border-l border-white/5 pl-0 md:pl-12">
          <div className="flex flex-col gap-6">
            <h4 className="text-[#666] text-[13px] lowercase font-mono">services</h4>
            <div className="flex flex-col gap-5">
              <a href="#features" className="text-white text-[12px] font-bold tracking-widest uppercase hover:text-[var(--color-primary)] transition-colors">DOCUMENT PRINTING</a>
              <a href="#features" className="text-white text-[12px] font-bold tracking-widest uppercase hover:text-[var(--color-primary)] transition-colors">3D PRINTING</a>
              <a href="#features" className="text-white text-[12px] font-bold tracking-widest uppercase hover:text-[var(--color-primary)] transition-colors">DELIVERY</a>
              <a href="#features" className="text-white text-[12px] font-bold tracking-widest uppercase hover:text-[var(--color-primary)] transition-colors">THE QUEUE</a>
            </div>
          </div>

          <div className="flex flex-col gap-6">
            <h4 className="text-[#666] text-[13px] lowercase font-mono">resources</h4>
            <div className="flex flex-col gap-5">
              <a href="#ecosystem" className="text-white text-[12px] font-bold tracking-widest uppercase hover:text-[var(--color-primary)] transition-colors">ECOSYSTEM</a>
              <a href="#support" className="text-white text-[12px] font-bold tracking-widest uppercase hover:text-[var(--color-primary)] transition-colors">SUPPORT</a>
              <a href="#process" className="text-white text-[12px] font-bold tracking-widest uppercase hover:text-[var(--color-primary)] transition-colors">HOW IT WORKS</a>
              <Link to="/tutorials" className="text-white text-[12px] font-bold tracking-widest uppercase hover:text-[var(--color-primary)] transition-colors">TUTORIALS</Link>
              <a href="#features" className="text-white text-[12px] font-bold tracking-widest uppercase hover:text-[var(--color-primary)] transition-colors">FEATURES</a>
              <Link to="/download" className="text-white text-[12px] font-bold tracking-widest uppercase hover:text-[var(--color-primary)] transition-colors">DOWNLOAD APP</Link>
              <a href={dashboardUrl} target="_blank" rel="noopener noreferrer" className="text-white text-[12px] font-bold tracking-widest uppercase hover:text-[var(--color-primary)] transition-colors">PARTNER DASHBOARD</a>
            </div>
          </div>

          <div className="flex flex-col gap-6">
            <h4 className="text-[#666] text-[13px] lowercase font-mono">more</h4>
            <div className="flex flex-col gap-5">
              <a href="#about" className="text-white text-[12px] font-bold tracking-widest uppercase hover:text-[var(--color-primary)] transition-colors">ABOUT US</a>
              <Link to="/report" className="text-white text-[12px] font-bold tracking-widest uppercase hover:text-[var(--color-primary)] transition-colors">REPORT AN ISSUE</Link>
            </div>
          </div>

          <FooterLegalLinks />
        </div>
      </div>

      {/* Bottom bar */}
      <div className="max-w-[1100px] mx-auto flex flex-col md:flex-row justify-between items-end gap-6 pt-10 text-[#666] text-[11px] font-mono tracking-wide">
        <p className="max-w-[400px] leading-relaxed">
          A modern platform for digital printing combining precision technology, high-quality output, and seamless logistics.
        </p>
        <div className="flex flex-wrap gap-x-8 gap-y-3 uppercase tracking-widest">
          <Link to="/terms" className="hover:text-[var(--color-primary)] transition-colors">TERMS OF SERVICE</Link>
          <Link to="/privacy" className="hover:text-[var(--color-primary)] transition-colors">PRIVACY POLICY</Link>
          <Link to="/delete-account" className="hover:text-[var(--color-primary)] transition-colors">DELETE ACCOUNT</Link>
          <button type="button" onClick={openCookieSettings} className="uppercase tracking-widest hover:text-[var(--color-primary)] transition-colors">COOKIE SETTINGS</button>
          <span>&copy; 2026 GRIDGO</span>
          <span>ALL RIGHTS RESERVED</span>
        </div>
      </div>
    </footer>
  );
}

function App() {
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [heroReady, setHeroReady] = useState(false);
  const [navReady, setNavReady] = useState(false);
  // The page changes theme once its phones have the other theme's screen ready, so they change together.
  const { isDarkMode, toggleDarkMode } = useTheme(prepareTheme);
  // Everything on the page that moves on its own plays unless the visitor asked
  // for reduced motion, until they choose: the pause button in the hero stops all of it.
  // Followed while the page is open: turning reduced motion on stops the hero and puts the phone back on its stills.
  const reduceMotion = useMediaQuery(REDUCED_MOTION);
  const [motionChoice, setMotionChoice] = useState<boolean | null>(null);
  const playing = motionChoice ?? !reduceMotion;
  const skipOpener = useRef<(() => void) | null>(null);
  const showHero = useCallback(() => setHeroReady(true), []);
  const showNav = useCallback(() => setNavReady(true), []);
  const bindSkip = useCallback((skip: (() => void) | null) => {
    skipOpener.current = skip;
  }, []);

  // While the opener is still up, "back to the hero" means finishing it, not scrolling into the yellow field.
  const skipToHero = () => {
    if (!skipOpener.current) return false;
    skipOpener.current();
    return true;
  };

  useEffect(() => {
    const handleScroll = () => {
      // Only once the hero is mostly gone: over it, on a phone, the button would sit on the app screen.
      const hero = document.getElementById('hero');
      setShowScrollTop(hero ? hero.getBoundingClientRect().bottom < window.innerHeight * 0.5 : window.scrollY > 500);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div className="w-full relative custom-scrollbar bg-white dark:bg-black text-black dark:text-white">
      <Navbar isDarkMode={isDarkMode} toggleDarkMode={toggleDarkMode} revealed={navReady} onLogo={(event) => { if (skipToHero()) event.preventDefault(); }} />

      {/* Scrollable Content. PhoneJourney carries the phone from the hero to Beta Access. */}
      <PhoneJourney dark={isDarkMode} playing={playing} revealed={heroReady} reduceMotion={reduceMotion}>
      <div className="relative w-full">
        <OpenerStage onHero={showHero} onNav={showNav} onSkipReady={bindSkip}>
          <HeroSection isDarkMode={isDarkMode} revealed={heroReady} playing={playing} onPlayingChange={setMotionChoice} />
        </OpenerStage>
        <FeaturesSection />
        <HowItWorksSection />
        <EcosystemSection isDarkMode={isDarkMode} />
        <SupportSection isDarkMode={isDarkMode} />
        <AboutSection isDarkMode={isDarkMode} />
        <TeamSection isDarkMode={isDarkMode} />
        <BetaSection />
        <FooterSection />
      </div>
      </PhoneJourney>

      {/* Scroll to Top Button */}
      <AnimatePresence>
        {showScrollTop && (
          <motion.button
            initial={{ opacity: 0, scale: 0.8, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: 20 }}
            onClick={() => { if (!skipToHero()) window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            className="fixed bottom-8 right-8 z-50 p-3 rounded-full bg-white dark:bg-black/60 backdrop-blur-md border border-black/10 dark:border-white/10 text-black dark:text-white hover:text-[var(--color-primary)] hover:border-[var(--color-primary)] shadow-lg transition-all duration-300"
          >
            <ChevronUp size={24} strokeWidth={2.5} />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}

export default App;
