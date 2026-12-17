# GRIDGO Landing

Maintain the public site, download paths, support and legal pages.

Infer the deliverable and observable acceptance criteria from the request. For implementation, choose reversible defaults and continue through verification without waiting for routine approval. Diagnose failures, correct them within scope and rerun checks. If a decision or missing access blocks one part, continue independent work. Preserve existing edits and respect review-only requests. Report the result, evidence and remaining gaps.

[Shared working defaults and example prompts](https://github.com/gridgoph/gridgo-api/blob/dev/WORKFLOWS.md)

## Project boundaries

- The Vite site is static behind nginx. Route through `src/AppRoutes.tsx`. Use gridgo-api for tickets, reports and restricted desk access. Keep secrets out of browser configuration. Preserve approved marketing copy and original artwork outside explicitly requested changes.
- Public pages exclude commission, shop payout splits, peso figures, localhost and legacy hosts. Download actions lead to `/download`. Preserve the rendered dashboard link and build-time API configuration.
- Use shared theme state in `src/utils/useTheme.ts` and semantic colors. Keep privacy and deletion pages readable without JavaScript and consistent after hydration. Reflect actual data collection and retention in the legal content and dates.

## Acceptance criteria

- Check changed routes and deep links, including narrow layouts, both themes and reduced motion when affected. Verify download availability, failure states or desk access as relevant.
- For site changes run applicable `npm run lint`, `npm test` and `npm run build`. Check affected prerendered pages in the build output. The tutorial check requires Git’s tracked-file list.

See [engineering reference](ENGINEERING.md) for animation, static hosting, legal rendering and release details. The original printing_app design source is read-only.
