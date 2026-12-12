import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Check, Copy, Moon, Sun } from 'lucide-react';
import { AppleMark, GooglePlayMark, GridgoLogo } from './components/BrandMarks';
import type { Platform } from './earlyAccess/logic';
import { inviteCode, invitePhone, playStoreLink } from './utils/invite';
import { useDocumentTitle } from './utils/useDocumentTitle';
import { useTheme } from './utils/useTheme';

function Invitation() {
  return (
    <svg viewBox="0 0 160 108" aria-hidden="true" className="mx-auto w-32 sm:w-40" fill="none">
      <g stroke="var(--color-primary)" strokeWidth="3" strokeLinecap="round">
        <path d="M22 32l-6-5m20-6-2-8M17 48l-9 1m128 22 9 4m-17 7 4 8" />
        <path d="M132 10v16m-8-8h16M20 77v10m-5-5h10" />
      </g>
      <g transform="rotate(-9 80 55)" stroke="black" strokeWidth="2.5" strokeLinejoin="round">
        <path d="M36 44 74 13q6-5 12 0l38 31v48a6 6 0 0 1-6 6H42a6 6 0 0 1-6-6z" fill="black" />
        <rect x="46" y="18" width="68" height="72" rx="6" fill="white" />
        <path d="M80 56C53 40 73 28 80 39c7-11 27 1 0 17Z" fill="var(--color-primary)" />
        <path d="M36 44 80 73l44-29v46a6 6 0 0 1-6 6H42a6 6 0 0 1-6-6z" fill="var(--color-primary)" />
        <path d="m38 94 36-26q6-4 12 0l36 26" fill="var(--color-primary)" />
      </g>
    </svg>
  );
}

function storeStyle(highlighted: boolean) {
  const colour = highlighted
    ? 'bg-[var(--color-primary)] border-transparent text-black hover:brightness-110'
    : 'bg-white dark:bg-neutral-950 border-black/20 dark:border-white/25 hover:border-[var(--color-primary)]';
  return `flex items-center gap-3 rounded-2xl border px-4 py-3 text-left transition sm:px-5 ${colour}`;
}

function InviteLinks({ code, phone }: { code: string | null; phone: Platform | null }) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'blocked'>('idle');
  const attempted = useRef(false);

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopyState('copied');
    } catch {
      setCopyState('blocked');
    }
  }

  // iPhone reads the plain code on first open. Safari may require a tap.
  useEffect(() => {
    if (phone === 'iphone' && code && !attempted.current) {
      attempted.current = true;
      void copy(code);
    }
  }, [phone, code]);

  return (
    <>
      <div className="mt-6 grid gap-3 sm:mt-8">
        <a href={playStoreLink(code)} rel="noreferrer" className={storeStyle(phone === 'android')}>
          <GooglePlayMark className="size-6 shrink-0" />
          <span className="flex-1">
            <strong className="block text-[15px] sm:text-base">Play Store Download Link</strong>
            <span className="block text-xs font-medium">Android</span>
          </span>
          <ArrowUpRight size={20} aria-hidden="true" />
        </a>
        <Link
          to="/download?platform=iphone#early-access"
          onClick={() => {
            if (phone === 'iphone' && code && copyState !== 'copied') void copy(code);
          }}
          className={storeStyle(phone === 'iphone')}
        >
          <AppleMark className="size-6 shrink-0" />
          <span className="flex-1">
            <strong className="block text-[15px] sm:text-base">App Store Download Link</strong>
            <span className="block text-xs font-medium">iPhone · Early access via TestFlight</span>
          </span>
          <ArrowRight size={20} aria-hidden="true" />
        </Link>
      </div>
      {code && (
        <section className="mt-6 border-t border-dashed border-black/20 pt-3 dark:border-white/25 sm:mt-8 sm:pt-5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--color-primary-text)]">Invite code</h2>
            <button
              type="button"
              className="flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold hover:underline"
              onClick={() => void copy(code)}
              aria-live="polite"
            >
              {copyState === 'copied' ? <Check size={16} /> : <Copy size={16} />}
              {copyState === 'copied' ? 'Copied' : 'Copy'}
            </button>
          </div>
          <code className="block select-all break-all rounded-xl bg-black/5 px-2 py-3 text-center font-mono text-base font-semibold tracking-wider dark:bg-white/10 sm:text-xl">
            {code}
          </code>
          <p className="mt-3 text-sm leading-relaxed text-gray-600 dark:text-gray-300" role="status">
            {copyState === 'blocked'
              ? 'If copying is blocked, select the code above or type it at sign-up.'
              : 'If the Invite code field is empty at sign-up, paste or type this code.'}
          </p>
        </section>
      )}
    </>
  );
}

export function InvitePage({ userAgent = navigator.userAgent }: { userAgent?: string }) {
  const { search } = useLocation();
  const code = inviteCode(search);
  const { isDarkMode, toggleDarkMode } = useTheme();
  useDocumentTitle('Join GRIDGO');

  return (
    <div className="flex min-h-svh flex-col bg-linear-to-b from-[var(--color-primary)]/[0.08] to-transparent to-70% px-5 text-black dark:text-white">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between py-4 sm:py-7">
        <Link to="/" aria-label="GRIDGO home" className="flex items-center gap-2.5">
          <GridgoLogo />
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleDarkMode}
            className="grid size-11 place-items-center rounded-full hover:bg-black/5 dark:hover:bg-white/10"
            aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {isDarkMode ? <Sun size={20} /> : <Moon size={20} />}
          </button>
          <Link to="/" className="grid min-h-11 place-items-center rounded-full border border-black/20 px-4 text-sm font-bold transition-colors hover:border-[var(--color-primary)] dark:border-white/25">
            Visit home
          </Link>
        </div>
      </header>
      <main className="mx-auto my-auto w-full max-w-[26rem] pb-8 sm:pb-20">
        <Invitation />
        <h1 className="mt-3 text-center text-4xl font-extrabold tracking-tight sm:text-5xl">
          {code ? 'You’re invited' : 'Join GRIDGO'}<span className="print-stop">.</span>
        </h1>
        <p className="mt-2 text-center text-sm font-medium text-gray-600 dark:text-gray-300 sm:text-base">
          Download GRIDGO to get started.
        </p>
        <InviteLinks key={code} code={code} phone={invitePhone(userAgent)} />
      </main>
    </div>
  );
}
