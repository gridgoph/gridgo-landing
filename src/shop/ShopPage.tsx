import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigationType, useParams } from 'react-router-dom'
import { ArrowLeft, Moon, Sun } from 'lucide-react'
import { GridgoLogo } from '../components/BrandMarks'
import { useTheme } from '../utils/useTheme'
import { useDocumentTitle } from '../utils/useDocumentTitle'
import { invitePhone } from '../utils/invite'
import { price, resolveShop, shopCode, shopDetails, shopPlayLink, type Resolution, type Shop } from './shopCode'
import { Scanner } from './Scanner'
import '@fontsource-variable/figtree'
import './shop.css'

function Prices({ shop, alternative = false }: { shop: Shop; alternative?: boolean }) {
  return (
    <section className="sign-section">
      <h2>{alternative ? 'Prices at ' + shop.name : 'Prices at this shop'}</h2>
      {!shop.services.length ? <p>No prices listed yet.</p> : (
        <ul className="sign-list">
          {shop.services.map(service => (
            <li key={service.serviceKey}>
              <svg aria-hidden="true" width="30" height="32" viewBox="0 0 30 32" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
                <path d="M9 3h13v18H9z" fill="#ffde58" />
                <path d="M4 8h14l5 5v16H4z" fill="var(--surface)" />
                <path d="M18 8v5h5M8 17h11M8 21h11M8 25h6" strokeLinecap="round"/>
              </svg>
              <div>
                <strong>{service.name}</strong>
                <small>Per {service.unit}{service.packageQty ? ' of ' + service.packageQty : ''}</small>
              </div>
              {service.fromPriceMinor === null ? <small>Ask shop</small> : (
                <b><small>From</small>{price(service.fromPriceMinor)}</b>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function OpenShop({ shop, code, phone }: { shop: Shop; code: string; phone: ReturnType<typeof invitePhone> }) {
  return (
    <>
      <div className="sign-hero">
        <svg width="64" height="64" viewBox="0 0 64 64" fill="none" stroke="currentColor" aria-hidden="true">
          <circle cx="32" cy="32" r="28" strokeWidth="4"/>
          <circle cx="32" cy="32" r="20" strokeWidth="2.5"/>
          <path d="M40 25a10 10 0 1 0 1.7 10H34" strokeWidth="5" strokeLinecap="round"/>
        </svg>
        <h1>Order here from your phone</h1>
        <p>Get GRIDGO to order at <strong>{shop.name}</strong>.</p>
      </div>
      <Prices shop={shop} />
      <Link className="sign-text" to="/s">Enter shop code</Link>
      <footer>
        {phone === 'iphone' ? (
          <>
            <Link className="sign-action" reloadDocument to="/download?platform=iphone#early-access">Get early access</Link>
            <small>GRIDGO isn’t on the App Store yet. After installing, scan the sign again.</small>
          </>
        ) : (
          <>
            <a className="sign-action" href={shopPlayLink(code)} rel="noreferrer">Get the app</a>
            <small>On Google Play now. {phone === 'android' ? 'Shop code ' + code : 'On iPhone, scan again after installing through early access.'}</small>
          </>
        )}
      </footer>
    </>
  )
}

export function Unavailable({ nearest }: { nearest: Shop | null }) {
  return (
    <>
      <div className="sign-closed">
        <svg width="100" height="100" viewBox="0 0 100 100" fill="white" stroke="#141414" strokeWidth="5" strokeLinejoin="round" aria-hidden="true">
          <path d="M17 41h66v47H17zM42 88V62h16v26"/>
          <path fill="#ffde58" d="M17 13h66l9 27a10.5 10.5 0 0 1-21 0 10.5 10.5 0 0 1-21 0 10.5 10.5 0 0 1-21 0 10.5 10.5 0 0 1-21 0z"/>
        </svg>
        <h1>Not taking orders right now</h1>
        <p>This shop is unavailable on GRIDGO.<br/>Its code still works when it’s back.</p>
      </div>
      <section className="sign-section">
        <h2>Nearest open shop</h2>
        {nearest ? (
          <div className="sign-list">
            <div className="sign-nearest">
              <span>{nearest.name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase()}</span>
              <div><strong>{nearest.name}</strong><small>{shopDetails(nearest)}</small></div>
              <b>Open</b>
            </div>
          </div>
        ) : <p>No nearby open shop to show right now.</p>}
      </section>
      {nearest && nearest.services.length > 0 && <Prices shop={nearest} alternative />}
      <footer><Link className="sign-action" to="/s">Find another shop</Link></footer>
    </>
  )
}

function ShopVisit({ code, scan }: { code: string | null; scan: boolean }) {
  const params = useParams()
  const { isDarkMode, toggleDarkMode } = useTheme()
  const [result, setResult] = useState<Resolution | null>(null)
  const [retry, setRetry] = useState(0)
  useDocumentTitle(result?.status === 'open' ? result.shop.name + ' | GRIDGO' : 'GRIDGO')

  useEffect(() => {
    const controller = new AbortController()
    // Defer until the mount survives React's development effect replay.
    const start = window.setTimeout(() => {
      // The router can revisit the original history entry on Back.
      const record = !!code && scan && !retry && !history.state?.shopScan
      if (record) history.replaceState({ ...history.state, shopScan: true }, '')
      resolveShop(code, record, controller.signal)
        .catch(() => ({ status: 'error' } as const))
        .then(answer => {
          if (controller.signal.aborted) return
          if (answer.status === 'disabled') window.location.replace('/')
          else setResult(answer)
        })
        .finally(() => window.clearTimeout(timeout))
    }, 0)
    const timeout = window.setTimeout(() => {
      controller.abort()
      setResult({ status: 'error' })
    }, 12000)
    return () => {
      controller.abort()
      window.clearTimeout(start)
      window.clearTimeout(timeout)
    }
  }, [code, scan, retry])

  if (!result) return <p className="sign-loading" role="status">Loading…</p>

  return (
    <main className="sign">
      <header>
        {result.status === 'unavailable' ? (
          <Link reloadDocument to="/"><ArrowLeft aria-hidden="true" />Code {code}</Link>
        ) : (
          <Link reloadDocument to="/" aria-label="GRIDGO home"><GridgoLogo /></Link>
        )}
        {result.status === 'open' && <span>No app yet</span>}
        <button type="button" onClick={toggleDarkMode} aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}>
          {isDarkMode ? <Sun size={20}/> : <Moon size={20}/>}
        </button>
      </header>
      {result.status === 'open' && <OpenShop {...result} phone={invitePhone(navigator.userAgent, navigator.maxTouchPoints)} />}
      {result.status === 'unavailable' && <Unavailable nearest={result.nearest} />}
      {result.status === 'unknown' && <Scanner unknown={!!params.code} />}
      {result.status === 'error' && (
        <>
          <h1>Can’t load this page</h1>
          <p>Check your connection and try again.</p>
          <button className="sign-action" onClick={() => { setResult(null); setRetry(retry + 1) }}>Try again</button>
          <Link className="sign-text" reloadDocument to="/">Home</Link>
        </>
      )}
    </main>
  )
}

export default function ShopPage() {
  const { code = '' } = useParams()
  const { key, state } = useLocation()
  const navigation = useNavigationType()
  const [entry] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
  // A new sign visit counts once. Refresh, history traversal and typed codes only read.
  const scan = navigation === 'POP'
    ? key === 'default' && (!entry || entry.type === 'navigate')
    : state?.scan === true
  return <ShopVisit key={key} code={shopCode(code)} scan={scan} />
}
