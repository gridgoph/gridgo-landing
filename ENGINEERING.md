# GRIDGO Landing engineering reference

These are topic-specific implementation notes and historical compatibility details. Search for the affected module as needed. Current code, API contracts, tests and release settings take precedence over historical examples.

## Downloads, support and prerendering

Download actions lead to `/download`. The install details and routing are covered by `scripts/check-download-page.mjs`.

**`VITE_API_URL` is the API origin, with no trailing `/api`.** Production is
`https://gridgo-api.talasora.com`. The live API serves `/support-tickets` (and
`/api/support-tickets`). Dev may use `VITE_API_URL=/api` with the Vite proxy
to `:8787`, which must not strip `/api`. Support form fields stay white in
dark mode so typed text is readable. `/desk` is the operator desk; it is not
linked from the public nav. It signs in with Clerk (the dashboard's instance,
`VITE_CLERK_PUBLISHABLE_KEY`, from the `CLERK_PUBLISHABLE_KEY` repo variable in
CI); gridgo-api decides who may use it via `SUPPORT_DESK_ALLOWED_EMAILS` — the
screen asks `GET /admin/me` and never keeps its own address — and
must list `https://gridgo.talasora.com` in `CLERK_AUTHORIZED_PARTIES`.

**A `VITE_*` value only reaches the bundle if rendered markup reads it.** The
deploy workflow refuses to publish a bundle missing the deployed API and
dashboard URLs, and a re-port once dropped the dashboard link entirely — the
constant survived, nothing rendered it, Vite inlined nothing, and the publish
job rejected the build. `check-claims.mjs` now asserts a rendered link uses
`dashboardUrl`. Clerk reads `import.meta.env` whole, so the DeskPage chunk
carries every `VITE_*` name next to its value; the deploy guard allows only
that inlined form.

**`/privacy` and `/delete-account` are the URLs in Google Play Console.** They
must stay readable without JavaScript: `npm run build` prerenders them into
`dist/<route>.html` (`scripts/prerender-legal.mjs`, same tree as the browser via
`src/prerender.ts`), nginx serves that file first (`try_files $uri $uri.html`),
and `main.tsx` hydrates it, so nothing on those pages may render differently on
the server (no markup branching on the theme). Their text was checked against
the API and app code; when an app starts collecting something new or a
retention rule changes, update the page and both dates in
`src/legal/legalPages.ts`.

## Sharp edges found the hard way

- **Every section with a horizontal entrance animation must clip.** The cards
  slide in from ±30-50px; a section without `overflow-hidden` lets a card that
  has not animated yet stick past the edge and scroll the whole page sideways.
  Measure `documentElement.scrollWidth` *while scrolling*, not once — a section
  only overflows while its animation is mid-flight.
- **Scroll behaviour is a route-level rule** in `src/utils/ScrollBehaviour.tsx`.
  Fragment links fire `popstate`, so react-router calls them POP; branch on the
  hash *changing*, not on navigation type, or nav anchors silently do nothing.
  Leave `history.scrollRestoration` alone — taking it over by hand measured
  worse than the browser on every case that mattered.
- **localStorage can throw.** Private windows and webviews deny it outright, and
  reading it during render takes the whole page down. `useTheme` catches both
  directions.
- **`nginx -t` in the Dockerfile leaves a root-owned `/tmp/nginx.pid`**, which
  uid 101 then cannot write on sticky `/tmp`, so the container dies at start.
  The `rm -f` after it is load-bearing.
- **Decorative glows are wider than a phone.** `/support` has an 800px blur that
  scrolled the page sideways until its container got `overflow-x-hidden`. Check
  `document.documentElement.scrollWidth` against the *nominal* viewport width —
  `window.innerWidth` inflates under mobile emulation and hides the bug.
- **The opener is one-way and once per session** (`src/components/OpenerIntro.tsx`).
  When the yellow field lands on the Print stop, or the visitor skips, the overlay
  and its 100svh spacer unmount and the scroll is compensated, so the top of the
  page is the hero from then on. `sessionStorage` remembers it has played. To see
  it again, clear `gridgo-opener-played`. Anything that means "go to the hero"
  while it is up (logo, back-to-top) must call the skip that `App` gets through
  `onSkipReady`, because scrolling to 0 lands back on the yellow field.
- **The landing's third-party origins** are Google Fonts and the How it Works
  YouTube walkthroughs; `/privacy` names them, so change it if you add one.
- **The hero assets are heavy** — the two route-animation GIFs are ~40 MB
  together, which is most of the 73 MB image. They are the captain's artwork;
  preserve the original media unless a change to those assets is requested.

## Deploying

`gridgo.talasora.com` → container **`gridgo-landing`**, port **3000**, docker
network **`gridgo-edge`**. TLS terminates at Cloudflare in **Flexible** mode, so
the container serves plain HTTP and must never redirect to HTTPS — that loops
forever.

- `Dockerfile` — multi-stage; the runtime is `nginx-unprivileged` as uid 101.
- `deploy/nginx.conf` — SPA fallback, cache policy, `/downloads/` serving.
- `deploy/docker-compose.yml` — **this file has to be copied to
  `~/gridgo/landing/docker-compose.yml` on the server by hand.** CI cannot do
  it: the deploy key runs one command that only accepts the word `landing`.
- `.github/workflows/deploy.yml` — PRs build only; `main` publishes and deploys;
  `workflow_dispatch` publishes and deploys only with `deploy=true`.

`~/gridgo/downloads` on the host is mounted read-only at `/srv/gridgo-downloads`
and served at `/downloads/`. Each app's build writes `<slug>.apk` and a
`<slug>.json` sidecar there; this site only ever reads them, and a missing file
renders as "not available yet" rather than a broken link. The sidecar is written
by the server's `upload-apk` command, which receives only the APK bytes — so it
carries `bytes`, `sha256` and `updated` but no `version` unless that command and
each app's release workflow pass one. `ApkSidecar` in `src/utils/apkReleases.ts`
is the shape.
