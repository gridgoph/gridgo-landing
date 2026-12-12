import type { Platform } from '../earlyAccess/logic';
import { clientPlayStoreUrl } from './landingLinks';

/** The API issues 12 random bytes as hex and accepts trimmed, case-insensitive codes. */
export function inviteCode(search: string): string | null {
  const codes = new URLSearchParams(search).getAll('code');
  if (codes.length !== 1) return null;
  const code = codes[0].trim();
  return /^[0-9a-f]{24}$/i.test(code) ? code.toUpperCase() : null;
}

export function invitePhone(userAgent: string, maxTouchPoints: number): Platform | null {
  if (/\bAndroid\b/i.test(userAgent)) return 'android';
  if (/\b(iPhone|iPad)\b/i.test(userAgent)) return 'iphone';
  // iPadOS Safari can identify itself as a desktop Mac.
  if (/\bMacintosh\b/i.test(userAgent) && maxTouchPoints > 1) return 'iphone';
  return null;
}

export function playStoreLink(code: string | null): string {
  const url = new URL(clientPlayStoreUrl);
  if (code) url.searchParams.set('referrer', 'code=' + code);
  return url.href;
}
