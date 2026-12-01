# pcbplanner

PCB Planner is a browser-based toolbox for PCB and electronics calculations, design requirements and Gerber comparison. It uses Vite, React, TypeScript, Tailwind CSS and shadcn/ui. The workbench has a menu bar, document tabs, docked Tools and Properties panels, and mobile navigation.

## Tools

| Group | Tools |
|---|---|
| Signal integrity | Impedance field solver, Delay & timing, Termination, Trace loss, Crosstalk, Differential via, Via stitching, Phase noise & jitter, S-parameter viewer |
| Communication interfaces | SPI timing, I²C pull-up, CAN bit timing, RS-485/Modbus |
| Stackup | User-defined layer-stack calculations and physical stackup import/export |
| RF | VSWR & return loss, Coax impedance, L-network matching, Quarter-wave & stubs |
| Thermal | Junction temperature, Thermal vias, Copper heat spreading |
| Power & conductors | Trace width and current estimates, Via, Skin effect, Fusing current, Wire gauge and voltage drop |
| Power integrity | PDN, EMI filter |
| Power supply | Power tree, Buck converter (TI SLVA477B), Boost converter (TI SLVA372D), LDO dissipation, Feedback divider |
| Components | Spiral inductor, SMD land pattern, Resistor color code, SMD resistor code, Capacitor code |
| Electronics | Ohm's law, Reactance & resonance, RC filters, Active filters, Op-amp gain, Crystal & ppm, 555 timer, I²C pull-up, Logic levels, Comparator hysteresis, ADC input, NTC thermistor, Current-sense shunt, Resistor tools, Attenuator pads |
| Utilities | Requirements checker, Gerber Compare and copper coverage, Unit converter, generated drill and wire reference charts |

See the [calculator and source review](docs/calculator-source-review-2026-12-01.md) for what was retained, changed and retired.

Calculator inputs can be shared in a URL. Files and saved stackup libraries are stored or processed locally.

## Interface

Shared components live in src/components/shadcn/. Workbench layout and page styles are in src/styles/workbench.css; dark/light theme and material colors are in src/index.css. The desktop app keeps docked tools and properties, and phones have an accessible tools drawer. The existing calculator, URL state and offline behavior are retained.

Favorite tools with the star in the sidebar or calculator heading. Favorites appear at the top of the tools panel, persist in localStorage on the same browser/device, and update across open tabs.

Run node scripts/audit-ui.mjs after starting the production preview to check all routes at desktop and phone sizes, theme switching, search, calculator reset and mobile navigation. Screenshots and the report are saved under dist-check/redesign/.

Run node scripts/audit-favorites.mjs for favorites: sidebar and calculator toggles, browser-restart persistence, cross-tab updates, mobile navigation and unavailable storage. Its screenshots and report are saved under dist-check/favorites/.

Run node scripts/audit-broadside.mjs for broadside controls, width and spacing solving, URL sharing, vertical field polarity, mirrored plies, fabrication corners, mm/mil units, desktop/phone layouts and both themes. Its screenshots and report are saved under dist-check/broadside/.

Run `node scripts/audit-seo.mjs [baseURL]` to compare all static pages with their metadata catalogue and verify client navigation, history, clean canonical URLs, 404 indexing, delayed responses and offline metadata. Reports are saved under `dist-check/seo/`. Prerendering rejects unresolved description expressions and missing method exports. The generated metadata catalogue is versioned under `dist/assets/`, shared with the browser after navigation and cached by the existing service worker.

## Field solver

`src/lib/fieldsolver.ts` solves ∇·(ε∇φ) = 0 on a graded finite-volume mesh with Jacobi-preconditioned conjugate gradients. Edge-coupled pairs use the symmetry plane: a Neumann boundary gives single-ended / even mode and a Dirichlet boundary gives odd mode. Capacitance comes from field energy, and Z0 = 1/(c·√(C·C_air)). Broadside pairs use two vertically aligned, mirror-etched traces: opposite drive voltages for odd mode, equal voltages for even mode. The x symmetry boundary remains Neumann. The initial broadside model requires two ground planes and mirrored dielectrics; it excludes offsets and unbalanced or unshielded pairs. `src/lib/broadside.test.ts` checks parallel-plate limits, odd-mode half-height equivalence, dielectric scaling, convergence, target solving and balanced fabrication corners.

The solver runs in Web Workers; batch calculations use a worker pool.

It has been checked against:
- Hammerstad–Jensen and Wheeler formulas (within 2 %)
- a commercial 2D field solver for coated microstrip (within 1 % in six test cases)

## Stackup data

- Default layer roles (signal / plane) are assigned by layer count in `src/lib/stackups.ts` (`ROLE_PATTERNS`).

Enter your geometry, materials and dielectric values, or import a supported physical stackup. Regional membership references shared layer records. These uniform cross-section models use solid planes.

PCBPlanner JSON exports and imports the complete linked construction. Existing CAD templates export one selected rigid region; coverlay/adhesive CAD export is explicitly unavailable.

## Development

```bash
npm install
npm run dev        # dev server
npm test           # vitest: formula, solver and advisor validation
npm run build      # production build in dist/
npm run preview    # serve dist/ on http://localhost:4173
node scripts/shots.mjs <outDir>   # browser smoke test + screenshots (needs Edge and a running preview)
```

## Deployment

Vercel serves the maintenance build configured in `vercel.json`. The app configuration for a future release is stored at `maintenance/vercel.app.json`. The local app build writes static HTML for each available route.

1. `scripts/gen-sitemap.mjs`: `public/sitemap.xml` and `robots.txt`. `lastmod` comes from each page's git history; without history the committed dates are kept, so commit the sitemap.
2. `tsc -b` and `vite build`.
3. `scripts/prerender.mjs`: one HTML file per tool and information page with its title, description, canonical URL, share image and JSON-LD. It also writes `404.html`.
4. `scripts/gen-sw.mjs`: `sw.js`, the service worker for offline use and installation.

Share images in `public/og/` are rendered by `node scripts/render-og.mjs` (needs Edge); run it after changing a title or summary. On app deployments, IndexNow notifies search engines after the public sitemap is available (`.github/workflows/indexnow.yml`, `scripts/indexnow.mjs`).

## Monetisation hooks

- No advertising or affiliate links for now. Add them in `src/components/ToolPage.tsx` when needed.
- The app name is set in `src/config.ts`.

Run `node scripts/audit-workbench.mjs [baseURL]` for the compact Home card, persistent Properties-panel resizing, buck/boost switch-phase illustrations, crosstalk spacing annotations and mobile input/result navigation. It checks both themes at 1600, 1024, 390 and 320 px. Screenshots and the report are saved under `dist-check/workbench/`.
