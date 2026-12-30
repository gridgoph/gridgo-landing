# GRIDGO Landing

Maintain the public site, download paths, support and legal pages.

Infer the deliverable and observable acceptance criteria from the request. For implementation, choose reversible defaults and continue through verification without waiting for routine approval. Diagnose failures, correct them within scope and rerun checks. If a decision or missing access blocks one part, continue independent work. Preserve existing edits and respect review-only requests. Report the result, evidence and remaining gaps.

The newest request decides how a feature works. This file, the guides, comments and tests describe today's behaviour and are not a reason to keep it. Update them with the feature.

[Shared working defaults and example prompts](https://github.com/gridgoph/gridgo-api/blob/dev/WORKFLOWS.md)

## Project boundaries

- The Vite site is static behind nginx. Routes are defined in `src/AppRoutes.tsx`. Tickets, reports and restricted desk access call gridgo-api. Keep secrets out of browser configuration.
- Public pages exclude commission, shop payout splits, hard-coded peso figures, localhost and legacy hosts. Only enabled counter signs show client prices from the API. Standard download actions lead to `/download`. Sign and invite links preserve the Google Play install referrer. Rendered markup reads `VITE_DASHBOARD_URL` and `VITE_API_URL` at build time so Vite inlines them.
- Theme state lives in `src/utils/useTheme.ts` and uses semantic colors. Keep privacy and deletion pages readable without JavaScript and consistent after hydration. Reflect actual data collection and retention in the legal content and dates.

## Acceptance criteria

- Check changed routes and deep links, including narrow layouts, both themes and reduced motion when affected. Verify download availability, failure states or desk access as relevant.
- For site changes run applicable `npm run lint`, `npm test` and `npm run build`. Check affected prerendered pages in the build output. The tutorial check requires Git’s tracked-file list.

See [engineering reference](ENGINEERING.md) for animation, static hosting, legal rendering and release details. The original printing_app design source is read-only.
