# PCB Planner: source rights and reopening audit — 30 October 2026

Status: technical evidence review with unresolved legal questions. **This is not a legal clearance or a guarantee against claims.** The owner confirmed on 30 October that no permissions have been obtained for the JLCPCB catalogue or IEC, IPC and ISO tables. No third-party permission was requested or obtained during this review. No tools have been reopened.

Owner confirmation: operated personally by Buchmüller Norbert in Romania; no advertising, payments or accounts are planned. Existing configured contact: pcbplanner.info@gmail.com. Do not invent a company, registration number, address, or a permission grant.

## Public deployment

The maintenance implementation was published through `main` in release `6dd808ecbde7b748facd960f7353d7e2b295bf7f`. Subsequent audit-document commits do not reopen the app or change its maintenance artifact.

On 30 October, unauthenticated HTTP checks confirmed the maintenance page and November 2, 2026 return date on `www.pcbplanner.com`, `pcbplanner.com` and `pcbplanner.vercel.app`. Tool URLs return HTTP 503. The previous task checked all 135 sitemap paths and representative downloads and old bundle URLs. The live artifact contains no calculator bundles or source datasets.

This does not revoke already downloaded offline copies, close existing tabs, erase Git history, or delete old immutable deployments. Preview protection redirected the checked preview URLs to Vercel sign-in. Hosting settings for all historical deployments have not been audited.

## What was inspected

- Source configuration, Privacy, Terms, About, analytics implementation and consent UI.
- Technical-data source headers and reference objects, material-page rendering, current rigid and flex stackups, relevant Git provenance, example-board README and files, image generation script and public-file inventory.
- 318 literal `url` source-reference entries in non-test TypeScript/TSX, representing 235 distinct URLs across 99 hostnames. This is an inventory count, **not 235 documents individually cleared for republication**. It excludes references expressed in other forms and is not an exhaustive plagiarism search.
- 174 public files: no hosted PDFs; 142 PNGs, generated previews/icons among them, plus the example projects/Gerbers, example Touchstone file, one ZIP and site infrastructure files. No external image URL appeared in the inspected literal JSX `src` attributes; no external CSS asset URL was found by the source scan. This does not establish authorship of every image.
- Installed production dependency metadata: 113 packages; declared licenses: 109 MIT, two ISC, one Apache-2.0, one 0BSD. These are package declarations, not a complete audit of every vendored or embedded subcomponent.

Local reproducible evidence is under ignored `dist-check/`: `source-rights-inventory-2026-10-30.json`, `dependency-rights-2026-10-30.json`, `stackup-origin-evidence-2026-10-30.json`. The dependency inventory remains in `docs/legal/`; retired source inventory snapshots were removed from the current tree during the November 3 cleanup.

## The legal distinctions that matter

Romanian Copyright Law 8/1996, Article 9, excludes bare facts/data and ideas, scientific discoveries, methods and mathematical concepts as such. Article 8 can protect an original selection/arrangement, and Articles 140–142 address database rights. Article 141 includes restrictions on substantial extraction/reuse and repeated systematic extraction; Article 142 also recognizes lawful uses of insubstantial portions. These provisions require an assessment of the actual material and use, not a blanket ban on numbers or a blanket permission to copy a database.

Official consolidated text: [Romanian law](https://legislatie.just.ro/Public/DetaliiDocument/259087). General explanation: [WIPO on copyright and concepts](https://www.wipo.int/en/web/business/copyright).

Consequently:

- An independently written factual statement such as a product's Dk at a stated frequency is different from copying the publisher's wording, diagram, table selection or complete database.
- A public download, a citation, a rewritten heading, a new filename, free access, and a noncommercial project do **not by themselves** confer republication rights.
- A publisher's broad website terms do not by themselves establish that every numerical fact is copyrightable. Contract applicability/enforceability and the exact source license are separate questions. Record those questions rather than declaring all material values unlawful.
- Independently implementing an engineering equation does not automatically copy the paper's protected expression. Copying its prose, chart, source code or table requires a separate assessment. Patent issues are separate and were not cleared here.
- Another company's licensed reproduction does not automatically sublicense its underlying source to PCB Planner.

## Findings and actions

### 1. Rigid stackup catalogue: substantial extracted dataset — unresolved, high priority

Current `src/data/fabStackups.ts` contains 178 records. Git history before `dbb95c9` includes `scripts/build-jlc-stackups.mjs`, whose header identifies JLCPCB public-calculator API JSON as its source. It converts the supplier's geometry/material rows into the application dataset.

A programmatic comparison against historical `src/data/jlcStackups.ts` found that **all 178 current records have identical layer tuples, layer count and nominal thickness to the historical catalogue**, despite changed IDs and names. Neutral names do not establish independent derivation.

[JLCPCB's terms, intellectual-property section](https://jlcpcb.com/help/article/terms-&-conditions) describe personal/informational/noncommercial viewing/downloading, restrict republication and reserve uses permitted by copyright law. No grant for redistribution of this catalogue was located in the reviewed project evidence. Database protection, the supplier's eligibility for it, copyright and contractual questions require specific assessment; this report does not decide that infringement has occurred.

Before reopening: obtain a suitable written license or legal assessment, or replace the catalogue with genuinely independent constructions. Do not perturb copied numbers and call them original. An independent procedural replacement existed in commit `84deb00`, documented in its deleted `docs/engineering/original-stackup-examples.md`, and was removed when `0eb0352` restored the catalogue. That is an implementation reference, not a suggestion to revert the entire app or assume the old code still fits current workflows. A replacement needs compatible handling of old links and custom user stackups.

### 2. IEC clearance/creepage tables — unresolved, high priority

`src/data/iec60664.ts` expressly describes cell-by-cell reproduction/checking of IEC 60664-1 tables F.1, F.2, F.4/F.5 and A.2. These feed the clearance calculator and related checks. WAGO/TI secondary reproductions are cited but no sublicense to this app was found.

[IEC Webstore terms](https://webstore.iec.ch/terms-conditions), section 2, reserve reproduction/distribution and require written permission for protected material. Assess the particular table data, arrangement and acquired-document license with counsel or request permission. A technical correctness check is not a rights clearance.

Reopening option if unresolved: keep affected built-in tables/functions unavailable, with no embedded dataset left in the public bundles. Merely hiding the page or adding a disclaimer would not resolve distribution of a restricted dataset.

### 3. IPC, BGA, mechanical and component tables — unresolved, scoped review needed

| File | Observed source/use | Required next check |
| --- | --- | --- |
| `src/data/ipc2221Spacing.ts` | Header and reference note identify all rows/columns transcribed from IPC-2221 Table 6-1. | Permission/lawful-use analysis; identify every dependent tool and guide. |
| `src/data/bgaLand.ts` | IPC-7351A/B land/ball tables and density rules, including secondary reproductions. | Separate underlying mathematical rules from the copied tabulations, prose and source licenses. |
| `src/data/threads.ts` | Metric clearance table read from ISO 273 preview; other pitch/tap/clearance columns use vendor tables. | Assess each table and the underlying dimensional facts. Public preview availability is not a reproduction grant. |
| `src/data/drills.ts` | 106 number/letter diameters cross-checked against Wikipedia/ICS; metric/fractional values generated. | Distinguish defined size facts and generated series from copied table arrangement or text. Do not label every drill size restricted merely because a standard also lists it. |
| `src/data/ntcParts.ts` | Manufacturer characteristics plus Vishay/TDK/Murata R/T table columns. | Few part specifications and extensive R/T extraction are different uses; establish document-specific permission/basis or use independently calculated models with stated limitations. |
| `src/data/interfaces.ts`, interface pages | Numeric requirements and explanatory rules from interface specifications and chip-vendor guides. | Check exact normative vs vendor source, original wording, permission scope and no certification/endorsement implication. |
| `src/data/ipc2152.ts` | Brooks–Adam regression formulas; header explicitly says IPC chart data are not reproduced. | Lower concern for independently implemented math; still check copied prose/table content and the actual paper license. Do not equate a source-code comment with legal clearance. |

[IPC/Global Electronics Association FAQ](https://www.electronics.org/frequently-asked-questions) reserves its standards and discusses permission for images. [ISO copyright policy](https://www.iso.org/copyright.html) reserves protected publication content. Those policies do not eliminate the need to distinguish facts/methods from protected expression under applicable law.

### 4. Materials library: mostly limited factual properties; not automatically prohibited

`src/data/laminates.ts` has 25 source entries. The library/material pages use a small selection of named product properties (Dk, Df, reference frequency, Tg, construction/method notes). `MaterialPage.tsx` also generates a 1–20 GHz table using the app's dielectric model and explicitly identifies it as modeled, not measured. The source PDFs are linked, not hosted in `public/`.

This factual-reference format is materially different from mirroring a datasheet. Do not delete every material property just because its manufacturer has a copyright notice. Nevertheless, a blanket statement that the whole library is cleared would be unsupported.

| Publisher / included material | Evidence from policy review | Status / action |
| --- | --- | --- |
| Isola: 370HR, FR408HR, I-Speed, Tachyon | [Terms](https://www.isola-group.com/terms-of-use/) grant limited personal use and restrict copying/derivatives. | Document-specific factual-use/contract review or written permission; no general redistribution grant established. |
| Rogers: RO4000/RO3000, RT/duroid, foil properties | [Terms](https://www.rogerscorp.com/terms-of-use) restrict reuse and mirroring. | Same; retain minimal individual facts, original explanation and links only if an appropriate basis is established. |
| DuPont: Pyralux and Kapton properties | [Terms](https://www.dupont.com/content/dupont/amer/us/en/corporate-homepage/legal-notices-and-terms-of-use.html) give a limited use/display license and reserve other reuse. | Review exact document/territory and factual use; no assumption that public PDFs are freely republishable. |
| Panasonic: MEGTRON family | [Industry terms](https://industry.panasonic.com/ap/en/terms) reserve copyrighted content with exceptions for uses permitted by law. The source URLs use the historical `industrial.panasonic.com` host. | Resolve applicable host/document terms; assessed as unresolved, not automatically cleared from a related regional policy. |
| Shengyi, Nan Ya, TUC, Taiyo, Furukawa, Circuit Foil | Primary source URLs inventoried. A matching general public redistribution license for these exact uses was not established in this pass. | Keep marked unverified; inspect exact document notices/terms or obtain permission. Failure to locate a policy is not permission. |
| Simonovich model notes | Source citation and independently implemented equations. | Preserve original wording/diagrams; review any copied explanatory expression. No patent clearance performed. |

Keep revision, conditions and measurement method with each factual value. Keep calculated/modelled values distinct from manufacturer measurements. Use product names for identification, avoid manufacturer logos or endorsement claims, and consider replacing the UI label “Material datasheet” with “Material reference” to avoid suggesting an official manufacturer publication.

### 5. Guides, references, figures and trademarks — partial evidence, no blanket clearance

References are numerous and include TI, Analog Devices, Microchip, USB-IF, PCI-SIG, Keysight, publishers and academic sources. A link is not the same as a reproduction. The review did not compare every guide sentence against all 235 referenced documents or clear every publisher's current terms.

Examples of checked policies:

- [TI copyright policy](https://www.ti.com/legal/terms-conditions/copyright.html) allows limited personal/noncommercial reference/downloading, reserves public redistribution, and provides a permission-request channel. A free public engineering tool is not automatically covered by its classroom exception.
- [Analog Devices terms](https://www.analog.com/en/who-we-are/legal-and-risk-oversight.html) restrict copying/public display and automated extraction except as permitted.
- [USB-IF logo license](https://www.usb.org/logo-license) is separate from discussing USB. Do not use compliance/certification logos without satisfying their terms.
- [NIST license guidance](https://www.nist.gov/open/license) distinguishes non-SRD employee work, SRD products and third-party/extramural works. Do not assume every item on a government host is unrestricted. The AWG implementation already avoids reproducing a NEC ampacity table.

For reopening: review any copied prose, charts, illustrations, substantial lookup tables or code. Keep independently written explanations and diagrams with source citations; retain quote/license obligations where applicable. Citations must identify the actual version used, and secondary copies must not be treated as permission grants. Do not claim certification, affiliation or endorsement.

The OG rendering script produces branded cards from the app's own labels/descriptions and existing favicon. This supports provenance of those generated images, but does not independently prove that all input text or older logo artwork is original.

### 6. Software notices: concrete completeness defect

`scripts/gen-licenses.mjs` currently substitutes a bare `License: MIT` when a package has no top-level LICENSE/COPYING file. The installed tree has **16 such packages**: three Embla packages, twelve Radix packages and `react-remove-scroll-bar`.

[MIT license text](https://opensource.org/license/mit) requires preservation of its copyright and permission notices for copies/substantial portions. The generic name alone does not preserve the missing project's copyright/permission notice. The precise distribution of notices across the final bundle also needs checking; do not assume a generic fallback completes that obligation.

Fix before reopening:

1. Retrieve and preserve version-appropriate upstream licenses/copyright notices for packages whose tarballs omit them. Record immutable source/version and hashes; do not invent copyright holders.
2. Teach the generator to use reviewed local fallback license files and fail for an unresolved required notice.
3. Preserve embedded gerber-to-svg dependency notices, the adapted shadcn license, Lucide notices and applicable Apache notices.
4. Inspect the final `third-party-notices.txt` and its accessible link in the normal production build.

No copyleft license appears in the 113 installed production package declarations. That is not a proof that no copied/vendored code elsewhere has additional obligations.

### 7. Example projects and downloads

The LinkBench-4 README states the schematic/layout were created for PCB Planner rather than copied from a third-party demo board. The existing board-generation work provides supporting provenance. It uses KiCad standard symbols/footprints/models.

[KiCad library license](https://www.kicad.org/libraries/license/) contains a design/output exception: using its libraries in a design does not by itself require attribution or sharing that design under CC BY-SA. Redistributing a library collection is a different case. This is not a clearance for unrelated third-party library assets.

Before reopening, record the intended reuse terms for the downloadable original board/example files and include them in its README/ZIP; verify every embedded symbol/footprint/model is covered by the expected library exception or a suitable license. The synthetic Touchstone example should retain provenance as synthetic, not a vendor measurement. No board-designer permission request is needed merely because an independently created board uses the standard KiCad library, but ownership/provenance should be documented.

### 8. Privacy and analytics: concrete implementation/documentation mismatches

Current source is behind maintenance but must be corrected before reopening:

- About and the Privacy summary say analytics depend on acceptance. `Layout.tsx` loads Vercel analytics independently of the consent choice; only Google is gated. The detailed Privacy section describes that different behavior. Align all summaries, full notice, banner, generated OG text and actual implementation.
- Privacy says page views contain the path only. `beforeVercelSend` also retains five `utm_*` parameters, truncated to 100 characters. Either remove these or disclose the actual behavior and ensure they cannot be used to transmit personal/confidential values.
- Privacy's browser-storage list omits KiCad's persistent IndexedDB storage of raw board/project texts, filenames and layer-role choices. Explain local persistence, fallback behavior and the Close/clear controls. Do not describe KiCad uploads as merely memory-only like Gerber data.
- Sharing/reloading a calculator URL sends that URL to the host. Do not claim that all input settings can never leave the device simply because computation is local. File contents and URL-encoded calculator settings are different.
- The stated GA two-month retention, disabled enhanced measurement/advertising features, exact cookie behavior and processor/transfer arrangements need dashboard/contract verification. Code alone does not prove those settings. The reviewed DPA is [Vercel's current DPA](https://vercel.com/legal/dpa); its existence is not evidence that every operator-side obligation has been fulfilled.
- The maintenance page currently has no operator/contact/hosting-privacy text. A short inline disclosure can preserve the single-page shutdown while explaining the hosting requests and how to contact the operator. Add it using the already confirmed public operator information.

Cookie-free analytics is not automatically exempt from every GDPR/transparency obligation. Determine and document the applicable basis/rights and any relevant device-access rules; the supplier's marketing description alone is not an independent legal opinion. See [EDPB transparency and rights guidance](https://www.edpb.europa.eu/sme/be-compliant/respect-individuals-rights_en).

### 9. Terms, hosting and other operator obligations

Existing Terms already distinguish engineering estimates from certification and preserve liability that cannot be excluded. Keep those limitations visible with safety-related results and exported reports. A disclaimer cannot cure an unauthorized copy or override mandatory liability law.

The configured operator name/contact are present in source Privacy/Terms. Confirm any additional information duties applicable to this specific personal/free setup under Romanian law; do not publish an assumed home address or invent business registration details. [Law 365/2002, Article 5](https://legislatie.just.ro/Public/DetaliiDocument/153252) should be assessed with its scope/definitions.

The user confirmed no ads/payments/accounts. Avoid unnecessary payment/subscription/account provisions. [Vercel Hobby](https://vercel.com/docs/plans/hobby) is restricted to personal, noncommercial use; this stated setup is consistent with that description, subject to actual usage and full applicable terms.

Retain an operational record of processors, actual retention and security settings; a monitored contact channel for rights/copyright requests; and a change/review process if features change. A technical scan is not a legal opinion, penetration test, patent freedom-to-operate search, employment-IP review, accessibility certification or worldwide compliance guarantee.

## Reopening decisions for November 2

1. Resolve or omit the extracted catalogue and reproduced tables. For any omitted feature, remove the dataset from emitted bundles, methods, dependent tools, downloads and prerendered pages; test old links deliberately. A hidden menu entry is insufficient.
2. Clear the material/reference format against the exact source terms or obtain appropriate permission. Prefer minimal factual values, original explanation and links over copied publications or bulk tables; do not call unverified publishers cleared.
3. Complete software notices and the privacy/analytics/storage corrections. Verify the normal production artifact and browser behavior before deployment.
4. Maintain a per-content record: source/version, what was used, the legal basis/license, permission evidence, required notices, approval/reviewer and date. The inventory accompanying this report starts that register but does not finish rights clearance.
5. Reopen only the reviewed scope. If permission is outstanding, leave the affected scope unavailable or delay reopening. Do not promise that third parties will reply before November 2.

No finding here is a conclusion that all standards-derived numbers are unlawful. The unresolved issues are specific reproductions, dataset origin, applicable licenses/terms and documentation gaps. For the extracted catalogue and standards tables in particular, obtain a Romanian/EU intellectual-property lawyer's assessment if written permission or independent replacement does not settle the use.


## Reopening implementation — 3 November 2026

This historical audit is superseded for the current release by the following implementation. It is not a legal clearance.

- Deleted the supplier stackup catalogue and advisor, IEC creepage/clearance and IPC conductor-spacing tables/tools, BGA and through-hole padstack lookup tools, thread tables, named material/foil catalogues, automatic interface requirements catalogue and manufacturer NTC resistance tables. Removed their dependent guides, preview assets and obsolete dedicated tests/audits. No recovery copy of those datasets is shipped. Older Git commits and historical hosting deployments have not been rewritten or deleted.
- Retained user-created and imported stackups, the numerical impedance/loss engines and original example design. Imports support KiCad physical stackups, a standard single-stack Altium XML export, Fusion/EAGLE DRU geometry and PCBPlanner JSON. Unsupported file structures fail explicitly. DRU lacks Dk/Df and reference-plane roles; missing Dk blocks impedance calculations until supplied.
- Board spacing compares actual same-layer geometry with an explicit user-entered target. It does not derive a safety requirement from voltage. Reports and summary invalidation include that target.
- Removed Google Analytics. At the operator's express request, retained default-on cookie-free Vercel page counts without an acceptance banner, path-only event URLs, a visible Privacy opt-out and a Help control. This is not a confirmed Romanian ePrivacy consent exemption. The documented basis relied on for any personal-data element is legitimate interest; hosting/processor settings and applicable local duties still warrant operator/legal review. No new search-event collection was added.
- Added pinned upstream dependency notices and exact-version fallback mappings; the notice generator fails for missing or altered notices. The upstream scroll-bar package's registry gitHead is unavailable; provenance records the maintained upstream notice and source version rather than pretending that commit was checked.
- Updated privacy/local-file storage disclosures and original example reuse terms. Replaced maintenance deployment configuration with the regular build and removal notices for retired URLs.

Validation: 1,194 unit tests passed, 2 existing tests skipped; 71 headless browser checks passed across all 56 active tools, user stackup persistence, KiCad/Altium/DRU imports, impedance handoff, opt-out controls and mobile layout. Final build and production checks are recorded in the release execution. Browser CAD checks exercise supported exports, not every native vendor-file variant.

### 3 November follow-up: KiCad review scope

Removed the KiCad Clearance tab, its input fields, calculation worker, dedicated tests, review cache and exported report section at the operator's request. The project review now covers routing, power and thermal estimates. KiCad remains the place to run board clearance DRC. Removed the duplicate KiCad Project link from the sidebar category; its top shortcut beside Gerber Viewer remains.
