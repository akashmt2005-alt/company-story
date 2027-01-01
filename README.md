# Company Story

**[Open the live demo](https://company-story-zeta.vercel.app/)** · [Source repository](https://github.com/akashmt2005-alt/company-story)

A FileSure-inspired, browser-only financial research demo. Corporate filings are difficult to read in isolation; Company Story combines them into a concise executive narrative, year-by-year financial history and inspectable audit trail. Tarangini Packaging Private Limited and the bundled figures are fictional, not verified MCA records. The application aims to tell the company's journey within one minute without hiding ambiguity.

## What it does

- Generates a business story from incorporation, financing, leadership, losses, recovery and latest reported results.
- Charts revenue and profit/loss by financial year, with an accessible exact-value table, source inspection, missing-year gaps, and revision/anomaly markers.
- Switches between lakhs and crores independently of an explicitly hypothetical currency-unit interpretation. Growth involving a flagged filing is qualified; the calculation and alternatives remain inspectable.
- Presents a chronological, filterable timeline, prioritized expandable audit findings and searchable original filings.
- Accepts local JSON uploads and pasted text, allows restoring the fixture, and includes empty, malformed, incorrect-schema and 600-filing presets.
- Uses responsive layouts, keyboard navigation and touch-friendly chart inspection. No backend, database, environment variables, analytics or external font downloads are required.

## Architecture and stack

```mermaid
flowchart TD
    A["Bundled fixture / upload / paste"] --> B["buildStory: parse and validate raw JSON"]
    B --> C["Normalize dates, FYs and integer paise"]
    C --> D["Reconcile IDs, revisions and annual periods"]
    D --> E["Detect anomalies and assemble audit findings"]
    E --> F["deriveView: selected interpretation and metrics"]
    F --> G["React overview, charts, table and journey"]
    F --> H["Audit and source explorer"]
    B --> I["Immutable original text and filing records"]
    I --> H
    I --> J["Download exact source JSON"]
    K["Display unit and hypothetical scenario controls"] --> F
```

| Technology | Why |
| --- | --- |
| React + TypeScript | Typed view models and shared state; responsive reusable components |
| Vite | Small static application and fast local builds |
| Tailwind CSS + component CSS | Consistent, compact responsive presentation |
| Recharts + Lucide | Interactive financial graphics and meaningful interface icons |
| Vitest and Python Playwright | Deterministic financial regression tests and real-browser flows |
| GitHub + Vercel | Reviewable version history; static previews and production deployment |

The domain engine under `src/lib/` operates on JSON without React. `buildStory` returns an immutable report; `deriveView` is the shared source of financial calculations. Presentation helpers format or select values without recomputing financial arithmetic in the components. Original JSON is preserved in `src/data/filings.json` (bundled) and the historical public path `public/data/filings.json`; both are byte-identical. Client-side processing keeps replacement data in memory; refreshing restores the bundled sample.

## Data quality and interpretation

| Finding | Handling |
| --- | --- |
| S1081 equivalent duplicate (including equivalent normalized dates) | Count once, preserve both source rows. Conflicting same-ID records are quarantined instead of guessed. |
| S1166 / S1171 explicit revision | Prefer the later, explicitly revised same-scope statement; retain superseded evidence. Ambiguous revisions remain unresolved. |
| FY 2020–21 missing accounts | Unavailable values, chart gap, no interpolation, no invented zero, no comparison over a missing base. |
| Mixed units / S1239 unusual FY 2023–24 revenue | As-filed ₹8.91 L revenue is default. An optional hypothesis changes revenue to ₹891 L (and profit ₹0.77 L to ₹77 L); never changes the original record. Outlier screening compares positive, comparable adjacent years: a factor of 10 triggers review, and candidate alternative units must put both amounts within a factor of 3 of both neighbours. |
| S1190 and S1102 chronology | Same amount and lender are insufficient to prove loan identity. Both events stay independent; repayment and outstanding debt are unconfirmed. |
| Unsorted dates, inconsistent date strings, invalid fields | Validate and normalize where unambiguous; sort presentation, keep original order and values in evidence; expose invalid and unsupported rows. |

### Calculation methodology

Amounts are stored as safe integer INR paise: 1 rupee = 100 paise; 1 lakh = 10,000,000 paise; 1 crore = 1,000,000,000 paise. Display rounding is never the input to calculations.

- Revenue YoY = (current revenue / previous revenue − 1) × 100, only for consecutive, comparable periods with positive prior revenue.
- Profit margin = profit / revenue × 100 for positive revenue. Losses retain their sign. Missing inputs remain unavailable.
- Profit-growth comparisons require a positive previous base; profit-to-loss comparisons are qualified and absolute change remains available. CAGR requires positive comparable endpoints and uses the elapsed year count, with a caution for gaps.
- For the sample, the latest FY 2024–25 revenue is ₹1,124.60 L, profit ₹102.30 L and margin 9.10%. As-filed YoY is +12,521.77%; under the unverified assumption it is +26.22%. The overview warns of the flagged filing rather than promoting either percentage.

### Assumptions, limits and edge cases

Financial years run April–March; accounts use the reported period and undated corporate events use the filing-date financial year when possible. Filing date is not necessarily event date. First-year coverage can be partial. Share proceeds are separate from initial capital; director history does not establish current leadership. No compliance, valuation, current ownership, debt balance or independent verification is inferred.

The input contract is an object with a non-empty `company` name and `filings` array. See [the fixture](src/data/filings.json) for field names. Invalid JSON, duplicate object keys, precision loss, unsupported numeric magnitudes, incorrect schema and oversized input are rejected; the previous valid report remains available. Empty arrays are valid and render a safe empty report. Limits: 5 MiB, 20,000 filings, depth 80; dense year ranges up to 120-year span, otherwise observed years with explicit gaps. A unit hypothesis is only a screening aid, not a correction or independent evidence. One scenario at a time is presented in the UI.

## Screenshots

Desktop (1440px):

![Desktop company overview](verification/desktop.png)

Mobile (375px):

<img src="verification/mobile-overview.png" alt="Mobile company overview" width="375" />

## Run and verify locally

Requires Node.js 24.x (minimum 22.12) and npm. From the root:

```sh
npm ci
npm run dev
```

Open the URL Vite prints. Run the strict TypeScript check, tests and production build:

```sh
npm run typecheck
npm test
npm run build
npm run preview
```

**Verified release checks:** clean `npm ci`, strict TypeScript, 51/51 Vitest tests (46 engine + 5 presentation/fixture integration) and Vite production build passed on Node 24.24.0. The Phase 5 build passed 107 Chromium browser checks and 8 additional privacy/source-integrity checks across six responsive widths; the browser scripts and machine-readable results are in [verification/](verification/). They cover upload/paste, invalid-data recovery, scenario consistency, source export, grouped audit, responsive layout, keyboard focus and touch inspection. These are targeted smoke checks, not a full accessibility or security audit.

Optional browser tests (Python and Chromium are development-only tools):

```sh
python -m pip install playwright
python -m playwright install chromium
CHROMIUM_PATH=/path/to/chromium python verification/browser_check.py
CHROMIUM_PATH=/path/to/chromium python verification/privacy_check.py
python verification/engineering_review.py
BASE_URL=https://company-story-zeta.vercel.app/ CHROMIUM_PATH=/path/to/chromium python verification/release_check.py
```

The default browser script loads local compiled assets. To verify an actual hosted deployment instead, set `BASE_URL=https://company-story-zeta.vercel.app/` (with the trailing slash); set `SCREENSHOT_DIR` to keep fresh results separate. The original data SHA-256 is `ba2e47f2f4185975d3f34483f1397baf8e0a6db06c57d84d1baddd862dadff1c`.

## Deploy

Use the existing **company-story** Vercel project linked to this repository. Vite framework; Node.js 24.x; install `npm ci`; build `npm run build`; output `dist`. Feature branches receive preview deployments; review and merge into `main` to deploy production at the existing URL. The repository's `vercel.json` retains static security headers. No secrets or production data are needed. Do not commit `node_modules`, `dist` or credentials.

## AI-assisted development

ChatGPT was used throughout investigation, architectural planning, implementation, UI refinement, testing and release preparation. The applicant reviewed the phase results, challenged financial interpretations, approved the handling decisions and reviewed the UI. Tests and source evidence substantiate the implementation, rather than the model's claims alone.

The [ai-chats/](ai-chats/) directory contains the original conversation export from the earlier project version, preserved byte-for-byte. It is not represented as the complete conversation for this later implementation; the actual later conversation can be shared separately through ChatGPT by the applicant. No AI transcript has been fabricated or rewritten.
