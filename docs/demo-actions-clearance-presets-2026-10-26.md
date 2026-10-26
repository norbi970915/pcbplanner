# Direct KiCad demos and clearance examples — 26 October 2026

Requested scope: recommendations 1 and 2 only, with publishing after verification. Guide deep links and impedance starting examples are not part of this release.

## Changes

- KiCad offers Explore routing, Show voltage drop and Show thermal map beside its example entry. Actions also remain available on the loaded LinkBench banner; visitors with another project can find the demo choices in Overview. Each action loads the original LinkBench project and its complete operating scenario directly into the requested view.
- Only Show thermal map creates a transient, one-shot Thermal request. It waits for the matching board drawing and settings, starts one worker, then is consumed. The request is scoped to the exact board object and thermal-input signature; leaving the view or changing inputs before drawing readiness cancels it. It is not stored in a URL or session. Ordinary uploads, reloads, restored projects and manual Thermal navigation do not auto-run it. Existing manual Solve behavior and cached results remain intact.
- Pending example downloads use an abort signal; leaving the page or opening another file cancels them. Busy controls cover the download stage as well as parsing. Existing confirmation protects replacement of a differently named active project; declining leaves the board and inputs unchanged.
- Clearance offers the existing guide's four worked examples: 120/230 V, basic/reinforced. A preset sets the complete input state, including rationalised working voltage (125/250 V), OVC II, PD2, printed wiring material, group IIIa, case A, altitude 2000 m and interpolation. Custom edits remove the selected preset indicator. Re-selecting a preset clears invalid uncommitted numeric drafts, including when the committed values were already equal to that preset.
- A compact Current assumptions panel keeps the actual insulation, supply/impulse voltage, working voltage, category, pollution, material/CTI, substrate, field, altitude and interpolation choices visible and includes them in reports. Existing product-standard limitations remain visible.
- The explanatory text's outdated IIIa CTI range was corrected to 175 ≤ CTI < 400, matching the existing material selector and TI SLUP419. The user is directed to the laminate supplier's CTI. No engineering equations, lookup tables or physical-model tolerances changed.
- Demo choices are omitted from desktop Focus view; the original canvas-fit checks continue to pass.

## Verification

- Production build / TypeScript and lint passed. Existing repository warnings remain; no new lint warning in the changed components.
- Full units: 111 files passed, 1,322 tests passed, two opt-in fixture-writing tests skipped.
- New browser regression: 35 checks passed against the production preview. Covers direct demo outputs (4.74 mV / 55.2 °C), exactly one automatic Thermal worker, no auto-run from uploads/reload/view round trips, declined replacement, queued-solve and download cancellation, all four guide cases, complete reset of stale settings, URL reload, Undo/Redo, custom-state detection, invalid-draft recovery, reports, both themes at 390/320 px, and focus at 1280 × 720.
- Existing legacy KiCad workflow: 61 passed. Review/S-parameter examples: 38 passed. LinkBench example audit: 32 passed. No browser runtime errors in these audits.
- New unit regression verifies that an aborted sample download preserves the active board. The preset test calculates all four reference cases through the existing engines.

The new browser audit is included in CI before the main browser suite. Logs and screenshots are under the ignored `dist-check/demo-presets*` paths. The final CI SHA, production deployment and live checks are recorded in the dated release handoff after publication.
