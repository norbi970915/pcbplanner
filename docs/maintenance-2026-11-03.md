# Maintenance mode — 3 November 2026

The owner requested maintenance mode again while the site is reviewed. The page says “Maintenance mode is on” and gives no reopening date, timer or estimate.

Production builds use npm run build:maintenance. Only the maintenance HTML, logo, two cache-retirement scripts and robots file are published. All other paths return HTTP 503 and no-store, including tools, guides, old app assets and downloads. No analytics or calculator bundle is included. IndexNow submissions remain disabled during maintenance.

The retirement scripts remove only pcbplanner- application caches. They do not delete saved projects, localStorage or IndexedDB. Already-open/offline copies, public source history and historical immutable deployments are not revoked by this change.

The normal application configuration is preserved in maintenance/vercel.app.json. Continue development with the usual local app commands. Reopening requires a separate explicit owner request, reviewed app checks and a deployment that restores that saved configuration. There is no automatic reopening.

Verification: npm run build:maintenance and node scripts/audit-maintenance.mjs. An optional production URL verifies all current sitemap paths plus representative asset/download/unknown URLs against the deployed maintenance artifact. No interactive screen control is needed.
