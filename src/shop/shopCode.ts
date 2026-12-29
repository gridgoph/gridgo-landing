import { apiBaseUrl } from '../utils/apiBase'
import { clientPlayStoreUrl } from '../utils/landingLinks'

type Service = {
  serviceKey: string
  name: string
  fromPriceMinor: number | null
  unit: string
  packageQty: number | null
}

export type Shop = {
  name: string
  closesAt: string | null
  distanceMeters: number | null
  services: Service[]
}

export type Resolution =
  | { status: 'open'; code: string; shop: Shop }
  | { status: 'unavailable'; code: string; nearest: Shop | null }
  | { status: 'unknown' | 'disabled' | 'error' }

export function shopCode(value: string) {
  const match = /^([a-z]{2})[- ]?(\d{4})$/i.exec(value.trim())
  return match ? match[1].toUpperCase() + '-' + match[2] : null
}

// A QR is data, never a destination to visit.
export function scannedCode(value: string) {
  const sign = /^https:\/\/gridgo\.talasora\.com\/s\/([^/?#]+)\/?$/i.exec(value.trim())
  return shopCode(sign?.[1] ?? value)
}

export function shopPlayLink(code: string) {
  const url = new URL(clientPlayStoreUrl)
  url.searchParams.set('referrer', 'shop=' + code)
  return url.href
}

function validShop(shop: Shop) {
  return typeof shop?.name === 'string' && shop.name.trim() && Array.isArray(shop.services)
    && shop.services.every(service => typeof service?.name === 'string' && typeof service.unit === 'string'
      && (service.packageQty == null || Number.isSafeInteger(service.packageQty))
      && (service.fromPriceMinor === null ||
        (Number.isSafeInteger(service.fromPriceMinor) && service.fromPriceMinor >= 0)))
}

export async function resolveShop(code: string | null, scan: boolean, signal: AbortSignal): Promise<Resolution> {
  // Even the scanner needs the public switch. Never echo malformed input or count it.
  const record = code && scan
  const response = await fetch(apiBaseUrl + '/shop-codes/' + (code ?? 'invalid') + (record ? '/scan' : ''), {
    method: record ? 'POST' : 'GET', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', signal,
  })
  if (response.status === 404) {
    const body = await response.json().catch(() => null)
    return { status: body?.error === 'shop_code_not_found' ? 'unknown' : 'disabled' }
  }
  if (!response.ok || !code) return { status: 'error' }
  const body = await response.json()
  if (body?.code === code) {
    if (body.status === 'open' && validShop(body.shop)) return body
    if (body.status === 'unavailable' && (body.nearest === null || validShop(body.nearest))) return body
  }
  return { status: 'error' }
}

export function price(minor: number) {
  return (minor / 100).toLocaleString('en-PH', {
    style: 'currency', currency: 'PHP', minimumFractionDigits: minor % 100 ? 2 : 0,
  })
}

export function shopDetails({ distanceMeters, closesAt }: Shop) {
  const distance = distanceMeters !== null && Number.isFinite(distanceMeters)
    ? distanceMeters < 1000 ? Math.round(distanceMeters) + ' m' : (distanceMeters / 1000).toFixed(1) + ' km'
    : null
  const end = closesAt ? new Date(closesAt) : null
  const until = end && Number.isFinite(end.getTime()) ? 'Open until ' + end.toLocaleTimeString('en-PH', {
    hour: 'numeric', minute: end.getUTCMinutes() ? '2-digit' : undefined, timeZone: 'Asia/Manila', hour12: true,
  }) : null
  return [distance, until].filter(Boolean).join(' · ')
}
