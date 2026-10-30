# Construction-only public release — 30 October 2026

Requested: show a branded maintenance page and make the rest of the public site unavailable while the owner works on the app and legal content. The owner specified the public return date: November 2, 2026. This is displayed on the page; reopening still requires a reviewed deployment, with no automatic bypass or timer.

## Public deployment

- `vercel.json` uses `npm run build:maintenance` instead of the app build.
- The artifact contains only `index.html`, the existing `favicon.svg` logo, `maintenance.js`, `sw.js`, and `robots.txt`.
- Every other path, including tool/guide deep links, examples, old asset URLs, sitemap and feed, returns the construction page with HTTP 503, `Retry-After: 3600`, and `Cache-Control: no-store`.
- No calculator bundles, downloads, analytics, external fonts, tracking, forms or app navigation are shipped.
- The small retirement worker clears only caches beginning `pcbplanner-`, claims control and unregisters. Saved projects, settings and unrelated caches are preserved.
- IndexNow submissions are skipped while this deployment configuration is active.

## Continue development

The app source, `npm run dev`, and `npm run build` are unchanged. Run `npm run dev -- --host 127.0.0.1` to work on the full app locally. All Vercel builds from this configuration remain construction-only, including builds after weekend source changes.

## Reopen only when the owner requests it

1. Finish and review the app and legal content locally.
2. Restore the previous deployment configuration by copying `maintenance/vercel.app.json` to `vercel.json` (or update that saved configuration intentionally).
3. Run the normal app checks/build and publish that reviewed change.
4. Verify actual production pages, assets and offline behavior after redeployment.

Keeping the maintenance files in source is safe: normal builds do not copy the `maintenance/` directory. The maintenance CI audit skips when the normal Vercel build is restored.

## Limits

This controls the current deployment. Previously downloaded apps that remain offline, already-open tabs, and older immutable Vercel deployment URLs cannot be retroactively erased by a new Git commit. Online navigations on the current deployment receive construction, and returning visitors retire their old offline cache. Historical deployments require separate hosting access controls or removal if those must also be blocked.

This change does not establish legal compliance; that content still needs the owner's review before reopening.

## Verification

`npm run build:maintenance` and `node scripts/audit-maintenance.mjs` check the artifact allowlist, all sitemap routes plus representative asset/download/unknown routes, headers, responsive layouts, JavaScript-disabled rendering, lack of analytics, and migration from an old caching service worker without deleting saved work. A live URL argument repeats the public route/browser checks on the deployed site.
