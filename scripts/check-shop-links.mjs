import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { createServer } from 'vite'

const apple = JSON.parse(readFileSync('public/.well-known/apple-app-site-association', 'utf8'))
assert.deepEqual(apple.applinks.details, [{ appID: 'G8SXSQ49F8.ph.gridgo.client', paths: ['/s/*'] }])
const [android] = JSON.parse(readFileSync('public/.well-known/assetlinks.json', 'utf8'))
assert.equal(android.target.namespace, 'android_app')
assert.deepEqual(android.relation, ['delegate_permission/common.handle_all_urls'])
assert.match(android.target.sha256_cert_fingerprints[0], /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/)
assert.equal(android.target.package_name, 'ph.gridgo.client')
assert.equal(android.target.sha256_cert_fingerprints.length, 1)
assert.deepEqual(android.relation_extensions[android.relation[0]].dynamic_app_link_components,
  [{ '/': '/s/*' }, { '/': '*', exclude: true }])

const vite = await createServer({
  logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, watch: null },
})
const originalFetch = globalThis.fetch
try {
  const { shopCode, scannedCode, resolveShop, price, shopDetails } = await vite.ssrLoadModule('/src/shop/shopCode.ts')
  const { OpenShop, Unavailable } = await vite.ssrLoadModule('/src/shop/ShopPage.tsx')
  const { Scanner } = await vite.ssrLoadModule('/src/shop/Scanner.tsx')
  const render = (component, props) => renderToStaticMarkup(
    createElement(MemoryRouter, null, createElement(component, props)),
  ).replaceAll('&amp;', '&')
  const code = 'XX-0000'
  for (const raw of ['xx0000', ' xX 0000 ', 'XX-0000']) assert.equal(shopCode(raw), code)
  assert.equal(scannedCode('https://gridgo.talasora.com/s/' + code), code)
  for (const raw of ['X0000', 'XX-00000', 'X X0000', 'XX- 0000', 'KX0000',
    'https://example.org/s/' + code, 'https://gridgo.talasora.com/s/' + code + '?x=1']) {
    assert.equal(scannedCode(raw), null)
  }

  const shop = {
    name: code, distanceMeters: 1200, closesAt: '2026-12-30T10:15:00Z',
    services: [{ name: 'A4', serviceKey: 'a4', unit: 'pack', packageQty: 20, fromPriceMinor: 525 }],
  }
  const open = { code, status: 'open', shop }
  const closed = { code, status: 'unavailable', nearest: shop }
  const signal = new AbortController().signal
  async function check(value, scan, status, json, expected) {
    globalThis.fetch = async (url, options) => {
      assert.ok(url.endsWith('/shop-codes/' + (value ?? 'invalid') + (scan && value ? '/scan' : '')))
      assert.equal(options.credentials, 'omit')
      assert.equal(options.method, scan && value ? 'POST' : 'GET')
      assert.equal(options.cache, 'no-store')
      assert.equal(options.referrerPolicy, 'no-referrer')
      return Response.json(json, { status })
    }
    assert.deepEqual(await resolveShop(value, scan, signal), expected)
  }
  await check(code, true, 200, open, open)
  await check(code, false, 200, closed, closed)
  await check(code, false, 200, { ...open, code: 'YY-0000' }, { status: 'error' })
  await check(code, true, 404, { error: 'not_found' }, { status: 'disabled' })
  await check(null, true, 404, { error: 'not_found' }, { status: 'disabled' })
  await check(code, true, 404, { error: 'shop_code_not_found' }, { status: 'unknown' })
  await check(null, false, 404, { error: 'shop_code_not_found' }, { status: 'unknown' })
  await check(code, true, 503, {}, { status: 'error' })
  assert.equal(price(525), '₱5.25')
  assert.equal(price(500), '₱5')
  assert.match(shopDetails(shop), /1.2 km · Open until 6:15 PM/i)
  const html = render(OpenShop, { ...open, phone: 'android' })
  assert.match(html, /Per pack of 20/)
  assert.match(html, /₱5.25/)
  const play = new URL(html.match(/href="(https:\/\/play.google.com[^"]+)"/)[1])
  assert.equal(play.searchParams.get('id'), android.target.package_name)
  assert.equal(play.searchParams.get('referrer'), 'shop=' + code)
  const iphone = render(OpenShop, { ...open, phone: 'iphone' })
  assert.match(iphone, /scan the sign again/)
  assert.match(iphone, /\/download\?platform=iphone#early-access/)
  assert.doesNotMatch(iphone, /play.google.com/)
  assert.match(render(Unavailable, closed), /Nearest open shop.*XX-0000.*1.2 km/)
  assert.match(render(Unavailable, { nearest: null }), /No nearby open shop/)
  assert.match(render(Scanner, { unknown: true }), /Shop code not found.*Open camera.*Choose a photo.*Enter shop code/)
  console.log('Shop code lookup, recovery, prices, install and associations OK')
} finally {
  globalThis.fetch = originalFetch
  await vite.close()
}
