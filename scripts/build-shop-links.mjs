import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

// Only the public Play app signing certificate belongs here. An absent
// fingerprint must leave Android handling these links in the browser.
export function androidLinks(fingerprint = '') {
  const sha = fingerprint.trim().toUpperCase()
  if (!sha) return []
  if (!/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(sha)) {
    throw new Error('CLIENT_PLAY_SIGNING_SHA256 must be the colon-separated SHA-256 from Play App Signing')
  }
  return [{
    relation: ['delegate_permission/common.handle_all_urls'],
    target: {
      namespace: 'android_app',
      package_name: 'ph.gridgo.client',
      sha256_cert_fingerprints: [sha],
    },
    relation_extensions: {
      'delegate_permission/common.handle_all_urls': {
        dynamic_app_link_components: [{ '/': '/s/*' }, { '/': '*', exclude: true }],
      },
    },
  }]
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const links = androidLinks(process.env.CLIENT_PLAY_SIGNING_SHA256)
  if (!links.length) console.warn('No Play signing fingerprint configured. Android App Links are disabled.')
  writeFileSync('dist/.well-known/assetlinks.json', JSON.stringify(links) + '\n')
  // Keep the sign's first paint independent of the marketing site's remote font.
  const html = readFileSync('dist/index.html', 'utf8')
  writeFileSync('dist/shop.html', html.replace(/<link [^>]*href="https:\/\/fonts\.g(oogleapis|static)\.com[^>]*>/g, ''))
}
