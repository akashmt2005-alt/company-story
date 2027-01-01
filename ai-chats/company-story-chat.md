# Connect GitHub Vercel

https://chatgpt.com/share/6b368c4b-92cc-83ec-9036-c4549bface4a

## You said:

I am building a production-ready web app called "Company Story" designed as if it were going live tomorrow on FileSure (filesure.in)—an Indian MCA (Ministry of Corporate Affairs) company records platform used by CAs, lawyers, and business owners.

I have attached `filings.json` for a fictional company (Tarangini Packaging Private Limited).

Before writing any code, do two things first:
1. Inspect `filings.json` carefully and list every data quality issue, anomaly, duplicate, formatting inconsistency, missing year, or logical contradiction you find, and propose how we should handle each one transparently for a CA/business owner.
2. Propose a clean, minimal system architecture using Vite + React + TypeScript + Tailwind CSS + Recharts (client-side only, no backend/database needed, ready for 1-click deployment from GitHub to Vercel).

Here are the product requirements we will build toward once we agree on the plan:
- **60-second executive story:** A first-time visitor with zero instructions should immediately understand the company's journey (incorporation, funding, leadership changes, loans, revenue/profit growth, and red flags).
- **Year-by-year timeline:** Chronological milestones combining corporate events (incorporation, share allotment, director changes, loans) and annual performance.
- **Revenue & profit visualization:** Normalized to a consistent Indian currency unit (₹ Lakhs / ₹ Crores toggle), handling missing financial years and anomalies transparently (with a clear toggle for suspected unit-mislabel corrections vs. as-filed values).
- **Data Quality & Audit Log:** A dedicated section explaining every problem found in the raw filings, which filing IDs were affected, and exactly how the app resolved or flagged them.
- **Interactive JSON input & edge-case resilience:** Load `filings.json` by default, plus allow uploading/pasting custom JSON and quick-test presets for: empty input, malformed/wrong JSON, and very long company histories (e.g., 500+ filings) with clean error states, validation messages, and graceful layout/performance.
- **Design & responsiveness:** Editorial, trustworthy B2B Indian fintech aesthetic (light theme, crisp typography, generous spacing, tabular numerals for financial figures, zero clutter). Must work as cleanly on a 375px phone screen as on a laptop.

Start with Step 1 (data audit) and Step 2 (architecture & component plan). Do not generate the full code yet until I review and approve your plan. So I want to connect my GitHub Vercel Render and Supabase accounts to ChatGPT and build my this project as soon as possible. I have time constraint

## ChatGPT said:


### Company Story — Product & Engineering Plan


I've inspected all 167 lines of your 
filings (1)
 for Tarangini Packaging Private Limited.

The dataset contains several deliberate-looking inconsistencies that make this an excellent opportunity to demonstrate financial data engineering, product thinking and frontend design.

My recommendation is to build this as a financial storytelling product with an auditable data transformation layer.

No code has been written yet.


#### Account connection status


| Platform | Status | Purpose |
| --- | --- | --- |
| GitHub | ✅ Connected and verified | Source code and version control |
| Render | ✅ Connected | Optional alternative hosting |
| Vercel | 🟡 Awaiting connection | Primary production deployment |
| Supabase | 🟡 Awaiting connection | Optional future database |


Your GitHub account is verified as akashmt2005-alt.

Given your time constraint, GitHub and Vercel are sufficient for this project. We can keep Render and Supabase available for future expansion without introducing unnecessary dependencies.


### Step 1 — Complete data quality audit


#### 1.1 Dataset overview


| Metric | Result |
| --- | --- |
| Company | Tarangini Packaging Private Limited |
| Incorporation | 11 July 2016 |
| Latest filing | 30 October 2025 |
| Raw filing records | 19 |
| Unique filing IDs | 18 |
| Raw accounts records | 10 |
| Usable annual financial statements | 8 |
| Expected financial years within coverage | 9 |
| Missing financial years | 1 |
| Annual returns available | 3 |
| Director change records | 2 |
| Loan-related records | 2 |
| Share allotments | 1 |
| Currency units encountered | 3 |


The JSON is syntactically valid. The significant problems are in the meaning, consistency and completeness of the records.


#### 1.2 Detailed anomaly register


##### 🔴 DQ-01 — Duplicate filing


Affected ID: S1081
Severity: High

Two records contain identical financial information.


| Field | Record 1 | Record 2 |
| --- | --- | --- |
| ID | S1081 | S1081 |
| Filed | 29/10/2019 | 2019-10-29 |
| Financial year | 2018–19 | 2018–19 |
| Revenue | ₹214.7 L | ₹214.7 L |
| Profit | ₹18.2 L | ₹18.2 L |


The only difference is the date format.

Proposed handling

- Normalize dates before checking duplicates.
- Include the financial statement once.
- Preserve both original records in the audit log.
- Never sum duplicate financial statements.

If future uploads contain duplicate IDs with different financial values, flag them as conflicting records requiring review.

User-facing message

Duplicate filing S1081 was identified and counted once. Both original records are available for inspection.

##### 🟠 DQ-02 — Inconsistent date formats


Affected ID: S1081

The dataset mixes two formats.

- 2019-10-29 — ISO format
- 29/10/2019 — DD/MM/YYYY format

Proposed handling

Use explicit, strict date parsing.


| Layer | Format |
| --- | --- |
| Original | Preserved unchanged |
| Internal | 2019-10-29 |
| Display | 29 Oct 2019 |


Ambiguous or invalid dates in custom uploads will be flagged instead of silently guessed.


##### 🔴 DQ-03 — Missing financial year


Affected FY: 2020–21
Surrounding IDs: S1129, S1166, S1171


| Financial year | Accounts |
| --- | --- |
| 2018–19 | Available |
| 2019–20 | Available |
| 2020–21 | Missing |
| 2021–22 | Available |


There are director changes during FY 2020–21, but no financial statements for that year.

Proposed handling

- Generate an explicit FY 2020–21 placeholder.
- Display a visible gap in both charts.
- Keep the director events in the timeline.
- Exclude the missing year from financial calculations.
- Suppress FY 2021–22 year-on-year growth because the preceding year is unavailable.

Never substitute zero, interpolate revenue or invent figures.

User-facing message

Financial statements for FY 2020–21 are unavailable in the supplied records.

We cannot conclude that the company failed to file with MCA based on this dataset alone.


##### 🟠 DQ-04 — Revised financial statements


Affected IDs: S1166, S1171
Financial year: 2021–22


| Metric | Original | Revised | Difference |
| --- | --- | --- | --- |
| Filing ID | S1166 | S1171 |  |
| Filed | 27 Oct 2022 | 15 Dec 2022 |  |
| Revenue | ₹402.9 L | ₹412.9 L | +₹10 L |
| Profit | ₹31.5 L | ₹29.8 L | −₹1.7 L |


S1171 explicitly contains "note": "Revised".

Proposed handling

- Use S1171 for charts, summaries and calculations.
- Retain S1166 as the superseded statement.
- Display a Revised badge.
- Allow users to expand and compare both versions.

An explicit revision takes precedence. Multiple conflicting statements without a clear revision indicator would require separate review.


##### 🔴 DQ-05 — Suspected currency unit mislabelling


Affected ID: S1239
Financial year: 2023–24
Severity: Critical

This is the most important financial anomaly in the dataset.


| FY | Declared unit | Raw revenue | Normalized revenue |
| --- | --- | --- | --- |
| 2021–22 | Lakhs | 412.9 | ₹412.9 L |
| 2022–23 | Crores | 6.38 | ₹638 L |
| 2023–24 | Lakhs | 8.91 | ₹8.91 L |
| 2024–25 | Lakhs | 1124.6 | ₹1,124.6 L |


Using the declared unit produces an extraordinary collapse followed by an extraordinary recovery.


| Metric | As filed | Suspected correction |
| --- | --- | --- |
| FY 2023–24 revenue | ₹8.91 L | ₹891 L |
| FY 2023–24 profit | ₹0.77 L | ₹77 L |
| FY 2023–24 revenue growth | −98.60% | +39.66% |
| FY 2024–25 revenue growth | +12,521.77% | +26.22% |


The suspected interpretation is that 8.91 and 0.77 were expressed in crores but labelled as lakhs.

The surrounding financial years support this possibility. The profit margin is also consistent with neighbouring years, although margin alone cannot establish the correct unit.

We cannot prove the correction from the JSON.


###### Recommended UX


Provide two independent controls.


| Control | Options |
| --- | --- |
| Display currency | ₹ Lakhs / ₹ Crores |
| Financial interpretation | As filed / Assumed unit correction |


Default to As filed, with a prominent warning and an easy way to preview the suspected correction.

When enabled, the correction must update the chart, timeline, executive summary and growth calculations together.

The adjusted point should have a distinct marker and explanation.

FY 2023–24 may contain a unit labelling error. This view assumes crores instead of lakhs. Original figures remain available.

##### 🔴 DQ-06 — Loan repayment predates registration


Affected IDs: S1102, S1190


| Event | Filing date | Amount |
| --- | --- | --- |
| Loan repaid — S1190 | 30 Jun 2019 | ₹1.20 Cr |
| Loan registered — S1102 | 20 Jan 2020 | ₹1.20 Cr |


Both records reference Sample Bank and the same amount.

The repayment filing predates the registration filing by 204 days.

Possible explanations include an incorrect date, missing historical records, different loans or differences between filing and effective dates.

There is no unique loan or charge identifier to establish that both records relate to the same facility.

Proposed handling

- Preserve both original dates.
- Display both records chronologically.
- Flag the apparent contradiction.
- Do not automatically replace the repayment date.
- Do not conclude that the loan is repaid or outstanding.

User-facing status

₹1.20 Cr loan registered with Sample Bank. Repayment status requires verification due to inconsistent filing chronology.

##### 🟠 DQ-07 — Inconsistent monetary units


Affected IDs


| Unit | Filing IDs |
| --- | --- |
| Rupees | S1014 |
| Lakhs | S1042, S1081, S1129, S1166, S1171, S1239, S1266 |
| Crores | S1204 |
| Explicit INR fields | S1001, S1077, S1102, S1190 |


Mixed units are valid, but directly plotting the raw numbers would produce incorrect results.

Proposed handling

Normalize monetary values internally to INR, using exact decimal conversion and paise precision where necessary.


| Input | Conversion to INR |
| --- | --- |
| Rupees | × 1 |
| Lakhs | × 1,00,000 |
| Crores | × 1,00,00,000 |


Apply rounding only during display.

Use Indian number grouping throughout.


##### 🟠 DQ-08 — Records are not chronologically ordered


Affected IDs: S1129, S1130, S1131, S1190

Examples include January 2021 appearing before December 2020, and June 2019 appearing after December 2022.

Proposed handling

- Never rely on array position or filing ID for chronology.
- Parse and sort by filing date.
- Preserve original array positions for auditing.
- Group same-day events together.
- Use financial years separately for financial reporting.

##### 🟡 DQ-09 — Incomplete annual return coverage


Available IDs: S1015, S1043, S1205


| FY | Shareholders |
| --- | --- |
| 2016–17 | 2 |
| 2017–18 | 2 |
| 2018–19 | Unavailable |
| 2019–20 | Unavailable |
| 2020–21 | Unavailable |
| 2021–22 | Unavailable |
| 2022–23 | 5 |
| 2023–24 | Unavailable |
| 2024–25 | Unavailable |


Six annual returns are absent within the financial coverage period.

Proposed handling

Display the latest known count as:

5 shareholders · Last reported FY 2022–23

Do not imply that the company currently has five shareholders or that the increase occurred during a particular share allotment.


##### 🟡 DQ-10 — Financial year and filing date differ


Affected IDs: All accounts and annual return records, particularly S1129.

For example, FY 2019–20 accounts were filed on 12 January 2021.

That filing belongs to FY 2019–20 for financial reporting.

Proposed handling

Each financial record will retain both dates.

- Reporting period — FY 2019–20
- Filing date — 12 Jan 2021

The chart uses reporting periods. The timeline shows the reporting period alongside the actual filing date.

We will avoid declaring statutory delays without sufficient compliance information.


##### 🟡 DQ-11 — Null financial years in event records


Affected IDs: S1001, S1077, S1102, S1130, S1131, S1190

These six corporate events contain financial_year: null.

This is valid for event-based records.

Proposed handling

Derive a financial-year grouping from the filing date using April–March boundaries, while preserving the original null field.

For example:


| Event | Filing date | Derived grouping |
| --- | --- | --- |
| Incorporation | 11 Jul 2016 | FY 2016–17 |
| Share allotment | 15 Feb 2019 | FY 2018–19 |
| Director changes | 2 Dec 2020 | FY 2020–21 |


The grouping is derived for presentation. It does not establish the event's actual effective date.


##### 🟡 DQ-12 — Same-day director changes and incomplete identity information


Affected IDs: S1001, S1130, S1131

Initial directors:

- Meera Joshi
- Arvind Rao

On 2 December 2020:

- Arvind Rao left.
- Farah Khan joined.

There are no DINs, appointment documents or separate effective dates.

Proposed handling

Combine the two changes into one leadership milestone while retaining both filing IDs.

Show Meera Joshi and Farah Khan as the latest known directors based on available records.

Avoid asserting a legally verified current board or that Farah directly replaced Arvind.


##### 🟡 DQ-13 — Different meanings of capital and funding


Affected IDs: S1001, S1077


| Record | Amount |
| --- | --- |
| Incorporation capital | ₹1 L |
| Share allotment proceeds | ₹45 L |
| Shares allotted | 15,000 |
| Implied proceeds per share | ₹300 |


The dataset does not provide face value, securities premium, ownership details or a complete capital structure.

Proposed handling

Display incorporation capital and equity fundraising separately.

Do not claim that paid-up capital became ₹46 lakh or calculate ownership dilution.


##### 🔵 DQ-14 — Loss-making years and unusual performance


Affected IDs: S1014, S1129


| FY | Revenue | Profit/loss |
| --- | --- | --- |
| 2016–17 | ₹18.4 L | −₹3.1 L |
| 2019–20 | ₹198.3 L | −₹22.6 L |


These are valid financial observations.

FY 2019–20 also shows a revenue decline of approximately 7.64% compared with FY 2018–19.

Proposed handling

- Preserve negative values.
- Render losses below the chart's zero baseline.
- Highlight the transition from profit to loss.
- Avoid inventing reasons for the decline.
- Avoid misleading percentage growth calculations across negative profit bases.

The incorporation year is also a partial operating period, which should be disclosed when comparing it with subsequent years.


##### 🔵 DQ-15 — Source and verification limitations


The dataset explicitly states that the company and every figure are fictional.

It also lacks several identifiers and supporting details.

- Company Identification Number (CIN)
- Director Identification Numbers (DIN)
- Loan or charge identifiers
- Original MCA document links
- Formal MCA form numbers and SRNs
- Separate effective dates
- Detailed financial statement definitions
- Confirmation of dataset completeness

Proposed handling

Display a discreet Sample data label and provide a source information panel.

We should not invent identifiers, display an MCA verification badge, describe profit as PAT without confirmation, or imply that the records are current beyond the available coverage.


#### 1.3 Final normalized financial dataset


This will serve as our expected reference dataset for implementation and automated testing.

All figures in ₹ Lakhs.


| Financial year | Revenue | Profit | Status |
| --- | --- | --- | --- |
| 2016–17 | 18.40 | −3.10 | Partial first year |
| 2017–18 | 96.40 | 4.10 | Reported |
| 2018–19 | 214.70 | 18.20 | Deduplicated |
| 2019–20 | 198.30 | −22.60 | Loss |
| 2020–21 | — | — | Missing |
| 2021–22 | 412.90 | 29.80 | Revised |
| 2022–23 | 638.00 | 54.00 | Converted from crores |
| 2023–24 | 8.91 | 0.77 | Suspected unit issue |
| 2024–25 | 1,124.60 | 102.30 | Reported |


With the assumed unit correction enabled, only FY 2023–24 changes to ₹891 L revenue and ₹77 L profit.

The original JSON remains untouched.


### Step 2 — System architecture


#### 2.1 Recommended technology stack


| Technology | Responsibility |
| --- | --- |
| Vite | Development and production builds |
| React | Component-based user interface |
| TypeScript | Type safety and financial data models |
| Tailwind CSS | Responsive design system |
| Recharts | Interactive financial visualizations |
| Zod | Runtime JSON validation |
| Lucide React | Consistent interface icons |
| Vitest | Financial calculation and transformation tests |
| React Testing Library | Component behaviour tests |
| Playwright | Browser and mobile testing |
| GitHub | Version control |
| Vercel | Production hosting and preview deployments |


No database, backend, authentication, Redux or external AI API is required.

Vercel supports Vite deployments and GitHub-based deployment workflows. 
Vercel Documentation
+1


#### 2.2 Architecture diagram


```mermaid
flowchart TD
    A["Default filings.json"] --> D["Input validation"]
    B["Upload or paste JSON"] --> D
    C["Edge-case presets"] --> D
    D --> E{"Valid input?"}
    E -->|No| F["Actionable error state"]
    E -->|Yes| G["Preserve raw records"]
    G --> H["Normalize dates and currency"]
    H --> I["Resolve duplicates and revisions"]
    I --> J["Detect gaps and contradictions"]
    J --> K["Financial and event models"]
    J --> L["Audit log"]
    K --> M["Executive story"]
    K --> N["Financial charts"]
    K --> O["Year-by-year timeline"]
    L --> P["Data quality panel"]

```


The important architectural decision is to keep all financial logic outside React components.

Every screen consumes the same processed dataset, preventing discrepancies between the summary, charts and timeline.


#### 2.3 Proposed project structure


| Directory | Responsibility |
| --- | --- |
| public/data/ | Original sample JSON |
| src/components/layout/ | Navigation, header and page structure |
| src/components/story/ | Executive summary and financial metrics |
| src/components/charts/ | Revenue and profit visualizations |
| src/components/timeline/ | Financial years and event cards |
| src/components/audit/ | Quality issues and raw record inspection |
| src/components/input/ | Upload, paste and test presets |
| src/components/ui/ | Shared buttons, badges, drawers and tooltips |
| src/domain/ | Filing types and financial models |
| src/engine/ | Validation, normalization and anomaly detection |
| src/hooks/ | Dataset and display preferences |
| src/utils/ | Indian currency and date formatting |
| src/fixtures/ | Edge-case datasets |
| tests/ | Unit, integration and browser tests |


### Step 3 — Product and component plan


#### 3.1 Page layout


I recommend a single-page editorial experience with four primary sections.


| Order | Section | Purpose |
| --- | --- | --- |
| 1 | Company overview | Understand the business immediately |
| 2 | Financial performance | Explore growth and profitability |
| 3 | Company journey | Understand major milestones |
| 4 | Data quality | Verify conclusions and source records |


The JSON testing tools will be accessible through a secondary Load data button in the header, keeping the default experience clean.


#### 3.2 Executive summary — The 60-second story


The first viewport should communicate the following information without requiring interaction.


##### Tarangini Packaging Private Limited


Incorporated 11 July 2016 · Financial coverage FY 2016–17 to FY 2024–25 · Sample data


| Latest revenue | Latest profit | Profit margin | Equity raised via allotment |
| --- | --- | --- | --- |
| ₹11.25 Cr | ₹1.02 Cr | 9.10% | ₹45 L |


Example automatically generated narrative

Tarangini Packaging began in 2016 with ₹1 lakh in capital and raised ₹45 lakh through a share allotment in 2019. Following a ₹22.6 lakh loss in FY 2019–20, the company reported a return to profitability by FY 2021–22. Its latest accounts show revenue of ₹11.25 crore and profit of ₹1.02 crore. Leadership changed in December 2020, when Arvind Rao left and Farah Khan joined.

Needs attention

- FY 2020–21 financial statements are unavailable.
- FY 2023–24 contains a suspected currency unit discrepancy.
- The ₹1.20 crore loan repayment chronology requires verification.

The narrative will be generated deterministically from the uploaded records. It will adapt to other companies without an AI API or hardcoded company-specific text.


#### 3.3 Financial performance


##### Recommended visualization


Use two vertically aligned charts sharing the same financial-year axis.

- Revenue — blue columns.
- Profit and loss — green positive columns and muted red negative columns.
- Missing financial year — visible gap.
- Suspected anomaly — amber marker.
- Revised statement — small revision indicator.
- Interactive tooltips — filing ID, original amount, normalized amount and reporting period.

Separate charts ensure that relatively small profits remain readable alongside much larger revenue figures.

Include an accessible Chart / Table switch.

Changing the currency or correction toggle will update every dependent component consistently.


#### 3.4 Year-by-year timeline


The default view will run chronologically from incorporation to the latest available year.


| Financial year | Milestones |
| --- | --- |
| 2016–17 | Incorporated with ₹1 lakh capital. Initial loss of ₹3.1 lakh. |
| 2017–18 | First reported profit of ₹4.1 lakh. |
| 2018–19 | ₹45 lakh raised through 15,000 shares. Revenue crosses ₹2 crore. |
| 2019–20 | Loan chronology warning. ₹22.6 lakh loss reported. |
| 2020–21 | Arvind Rao leaves and Farah Khan joins. Accounts unavailable. |
| 2021–22 | Return to reported profitability. Accounts subsequently revised. |
| 2022–23 | Revenue reaches ₹6.38 crore. Five shareholders reported. |
| 2023–24 | Suspected financial unit discrepancy. |
| 2024–25 | Revenue reaches ₹11.25 crore and profit exceeds ₹1 crore. |


Each year can expand to reveal original filings, dates and financial details.

Provide filters for financials, directors, funding, loans and flagged events.


#### 3.5 Data quality and audit log


Every transformation will generate an audit entry.


| Field | Example |
| --- | --- |
| Issue | Duplicate filing |
| Filing ID | S1081 |
| Severity | High |
| Original value | 29/10/2019 |
| Normalized value | 2019-10-29 |
| Resolution | Counted once |
| Status | Automatically resolved |
| Evidence | View both original records |


Four resolution statuses will make the interface understandable to nontechnical users.

- Resolved — safe, deterministic transformation.
- Review required — unresolved contradiction.
- Assumption applied — optional user-selected interpretation.
- Information — source or coverage limitation.

I recommend avoiding an arbitrary numerical data quality score, since it could give users unjustified confidence.


### Step 4 — JSON input and edge-case resilience


The Load data drawer will contain three options.

- Upload a JSON file.
- Paste JSON.
- Run a test preset.

##### Test scenarios


| Scenario | Expected behaviour |
| --- | --- |
| Original filings | Restore default company |
| Empty text | Explain that input is required |
| Empty filings array | Show a meaningful empty state |
| Invalid JSON syntax | Display parsing error and location where available |
| Wrong JSON structure | Explain expected fields |
| Missing company name | Show appropriate validation message |
| Unknown filing type | Preserve in audit and mark unsupported |
| Invalid dates | Flag affected records |
| Unknown currency units | Exclude affected amounts from calculations |
| Conflicting duplicate IDs | Require review |
| Multiple financial revisions | Resolve explicit revision history or flag ambiguity |
| Negative profit | Display a loss correctly |
| Zero revenue | Avoid division-by-zero errors |
| No accounts records | Show corporate timeline without fabricated financials |
| 500+ filings | Group and progressively render records |
| Very long company names | Wrap without breaking mobile layouts |


##### Performance strategy

- Parse records once per dataset change.
- Use maps for duplicate detection and financial-year grouping.
- Memoize derived financial information.
- Render long timelines and audit logs incrementally.
- Reduce chart tick density for long histories.
- Add a Web Worker only if performance testing demonstrates a need.
- Keep custom uploaded data in browser memory.
- Preserve the last valid dataset when a replacement fails validation.

No custom JSON needs to be sent to a server.


### Step 5 — Visual design direction


I recommend a premium Indian financial research aesthetic inspired by the clarity of FileSure, Screener and modern professional financial reports.


##### Colour system


| Element | Colour |
| --- | --- |
| Page background | #F8FAFC |
| Cards | #FFFFFF |
| Primary text | #101828 |
| Secondary text | #667085 |
| Primary blue | #175CD3 |
| Positive financials | #067647 |
| Losses and critical issues | #B42318 |
| Warnings | #B54708 |
| Borders | #E4E7EC |


##### Typography and layout

- Inter with tabular numerals.
- Maximum content width of approximately 1,160px.
- Generous whitespace.
- Subtle borders and minimal shadows.
- Clear visual hierarchy.
- No decorative gradients or unnecessary animations.
- Accessible keyboard navigation and visible focus states.

##### Responsive behaviour


| Component | Desktop | Mobile — 375px |
| --- | --- | --- |
| Summary metrics | Four columns | Two-by-two grid |
| Navigation | Horizontal links | Compact navigation |
| Charts | Full-width detailed charts | Reduced labels and touch tooltips |
| Timeline | Year rail and content | Single-column timeline |
| Audit log | Expandable table | Stacked issue cards |
| JSON input | Side drawer | Full-screen sheet |
| Financial controls | Inline controls | Wrapped segmented controls |


### Step 6 — Build and deployment roadmap


Given your deadline, I would implement the project in this order.


| Phase | Deliverable | Priority |
| --- | --- | --- |
| 1 | Vite setup, TypeScript models and design system | P0 |
| 2 | Financial processing engine and audit rules | P0 |
| 3 | Executive summary and financial charts | P0 |
| 4 | Timeline and audit log | P0 |
| 5 | JSON upload, paste and test presets | P0 |
| 6 | Mobile responsiveness and accessibility | P0 |
| 7 | Automated testing and production build | P0 |
| 8 | GitHub repository and Vercel deployment | P0 |
| 9 | README, architecture notes and assumptions | P0 |


##### Deployment configuration


| Setting | Value |
| --- | --- |
| Repository name | company-story |
| Framework | Vite |
| Build command | npm run build |
| Output directory | dist |
| Environment variables | None required |
| Database | None |
| Backend | None |
| Hosting | Vercel |
| Production branch | main |


The repository will include a Vercel deployment button, setup instructions and documented data-handling decisions.


### My recommended decisions for approval


| Decision | Recommendation |
| --- | --- |
| Default financial interpretation | As filed |
| Default display unit | ₹ Crores |
| Suspected correction | Optional, clearly labelled |
| Missing years | Visible gaps |
| Revised statements | Use explicit revision |
| Loan contradiction | Flag without guessing |
| Executive narrative | Deterministic, generated locally |
| UI | Light, editorial fintech design |
| Hosting | GitHub + Vercel |
| Render and Supabase | Connected if desired, unused in v1 |


The plan is ready for your approval. You can continue connecting Vercel and Supabase while we proceed.

Once you approve, I can move directly into implementation, testing and deployment preparation without another planning round.

## ChatGPT said:

✅ Supabase is successfully connected and verified.


| Account | Status |
| --- | --- |
| GitHub | ✅ Connected |
| Render | ✅ Connected |
| Supabase | ✅ Connected |
| Vercel | ⏳ Pending |


You can connect Vercel using the earlier connection button. We can begin development while you complete that connection.

The data audit and architecture plan are complete. No code has been written yet, as requested.

Reply “Approved, start building” when you're ready for implementation.

## ChatGPT said:

✅ All four accounts are successfully connected.


| Platform | Status |
| --- | --- |
| GitHub | ✅ Connected |
| Vercel | ✅ Connected and verified |
| Render | ✅ Connected |
| Supabase | ✅ Connected |


The data audit and architecture plan are complete. No code or cloud resources have been created yet.

Ready to build Company Story. Reply “Approved, start building” to proceed with implementation, testing, GitHub integration and Vercel deployment.

## You said:

Approved, start building

## ChatGPT said:

Worked for 51s

#### Company Story is live! 🚀


Open the deployed application

Download company-story.zip


##### Completed

- Executive company story and financial dashboard
- Interactive revenue and profit charts
- Lakhs/Crores and unit correction toggles
- Year-by-year timeline
- Data quality audit log with original filing evidence
- JSON upload, paste and edge-case presets
- Responsive mobile and desktop layouts
- Vercel production deployment

All 17 automated tests passed, including the 600-filing stress test.


##### One remaining step — GitHub


GitHub rejected the browser sign-in with an incorrect username or password error. I've handed over the browser so you can sign in securely.

Please sign in and reply “Done.” I'll then create the GitHub repository, push the source code and connect it to Vercel for automatic deployments.

Your live application is already accessible independently.

## You said:

complete this step to

## ChatGPT said:

Google is blocking me from signing in to your account in my browser because it doesn’t recognise the device, so I can’t create akashmt2005-alt/company-story there to push the source and link Vercel. The connected GitHub app can write to a repository once it exists, so the quickest option is to create the private repository on GitHub with Add README enabled and reply Created.

## ChatGPT said:

The source is on GitHub. Vercel needs your account to authorize GitHub for the existing deployment. Please open Company Story’s Git settings in your signed-in browser, choose GitHub, then Connect beside akashmt2005-alt/company-story. If prompted, grant access to just this repository. I’ll check the connection from here.

## You said:

done

## ChatGPT said:

Worked for 1m 6s

✅ Completed! GitHub and Vercel are now connected.


| Deliverable | Status |
| --- | --- |
| GitHub source code | ✅ All 24 files uploaded |
| Production deployment | ✅ Live |
| Automatic deployment | ✅ Verified |
| Automated tests | ✅ 17/17 passed |


##### Your project links

- Live website
- GitHub repository
- Vercel dashboard
- company-story.zip

I verified automatic deployment by pushing a README update. Vercel successfully rebuilt and deployed it.

Your GitHub repository is public. Future pushes to main will automatically update the live website.

## You said:

give me a live link

## ChatGPT said:

🚀 Open Company Story — Live Website

https://company-story-zeta.vercel.app/

## You said:

# A company’s story

Thank you for applying to FileSure. This is your take-home project: one task, about 3 hours.

FileSure (filesure.in) holds the official records of every Indian company and LLP: master data, directors, financials, filings and the original MCA documents. A small team builds it with the best AI tools available.

Use AI. We expect it. Claude, ChatGPT, Cursor, Copilot, anything you like. We are not testing whether you can work without AI. We are testing how well you work with it: how you prompt it, how you check it, and what you make with it.

There is one task. It takes about 3 hours. Send everything from the [Send your work](https://careers.filesure.in/project/send) tab by Friday, 1 January at 11:59 pm India time.

## The task: tell a company’s story

Companies file forms every year, and the raw list is hard to read. Build a page that turns one made-up company’s filings into a story a business owner understands in a minute. It should:

- Show what happened to the company, year by year
- Show how revenue and profit changed
- Find the problems hidden in the data, and tell the reader how you handled them
- Make it work as well on a phone as on a laptop

[Download the filings (JSON)](https://careers.filesure.in/public/data/filings.json)



Then put the page online on any free host (GitHub Pages, Vercel, Netlify, …).



How we assess the project. AI steering 35 points, system architecture 20, functionality 20, presentation 15 and design 10. We use automated checks and AI to assess submissions and rank qualified projects for interview slots. Design it as if it were going live on filesure.in tomorrow, for CAs, lawyers and business owners. We will judge:

- How clear and pleasant it is to use, the first time, with no instructions
- Layout, typography, spacing and colour
- How it looks and works on a phone as well as on a laptop
- What it shows when the input is empty, wrong, or very long

## What to send

1. Live link to the page. It must open for anyone, without signing in.
2. Code repository. A public GitHub link, with all your code pushed.
3. Your full AI chats. Every conversation you had with AI for this task, unedited. We read them to see how you prompt. For Claude.ai or ChatGPT, share links to the chats, and also save each chat as a Markdown file (.md) in a folder named ai-chats in your repository. Use a chat-export browser extension: it saves the whole chat as Markdown in one click. We need Markdown, not PDF or screenshots. Open the file and check it shows your own messages in full. Don’t ask the AI to write out the chat for you: that is a rewrite, not the chat. We can’t always open share links, and a chat we can’t read counts as not sent. For Claude Code, Cursor or another editor, export the chat history into that same folder.
4. A video where you show us your project, as you would in a live interview. About 5 minutes, 10 at most. How to make it is just below.

Without the AI chats and the video, the project is not reviewed.

## The video: show us your project, as you would in a live interview

Imagine we are sitting across from you and we say, “Show us what you built.” Share your screen, turn your camera on, and talk us through it. About 5 minutes is enough, 10 at most.



We’d like to hear the story of your project:

- What you built. Open the page and use it, the way a customer would.
- How the parts connect. Trace one example from input to result. What could go wrong and how would you check it? You can use AI throughout. You don’t need to write or explain individual lines of code.
- The decisions you made. What did you choose, and why? What did you decide against?
- How you steered the AI. What did you ask for, and where did you have to change its direction?
- What the AI got wrong. Show us a real example.
- How you fixed it. How did you notice, and what did you do?

Talk to us, don’t read to us. In an interview you wouldn’t read your answers from a page, so please don’t do it here, and don’t ask AI to write a script. A few points on paper are fine. So are pauses, small mistakes and simple English. You built this, so nobody can explain it better than you.

If you read from a script, we can’t take your project forward, because we can’t tell what you understand.

## The next round: live, with your AI tools

If we shortlist you, we meet for 30 minutes on a video call. You share your screen, and we ask you to change something in your own page, live, using whatever AI tools you like, while you talk us through it.

## What we look at

- Does it work? We know every problem we put in the data. We’ll check which ones you found.
- Is it well designed? Would a first-time visitor understand it and enjoy it?
- How do you prompt? Clear asks, good context, steering the AI when it goes wrong, not just accepting its first answer.
- Do you understand what you built? Can you explain it simply?

## ChatGPT said:

Worked for 14s

## You said:

verify check is all doner?

## ChatGPT said:

Worked for 1m 2s

#### Final verification — Company Story


I checked your project against FileSure's complete assignment requirements and reran all the tests.

The web application is complete and working. Two mandatory submission items are still pending.


##### 1. Technical verification


| Requirement | Status |
| --- | --- |
| Executive company story | ✅ Completed |
| Year-by-year timeline | ✅ Completed |
| Revenue and profit charts | ✅ Completed |
| Currency conversion toggle | ✅ Completed |
| Suspected unit correction | ✅ Completed |
| Duplicate filing detection | ✅ Completed |
| Missing financial year handling | ✅ Completed |
| Revised financial statements | ✅ Completed |
| Loan date contradiction | ✅ Completed |
| Data quality and audit log | ✅ Completed |
| Custom JSON upload and paste | ✅ Completed |
| Empty and malformed input | ✅ Passed |
| 600-filings stress test | ✅ Passed |
| Mobile responsiveness at 375px | ✅ Passed |
| Desktop responsiveness | ✅ Passed |
| Original FileSure JSON matches exactly | ✅ Verified |
| Public website without login | ✅ Verified |
| Public GitHub repository | ✅ Verified |
| Automatic Vercel deployment | ✅ Verified |
| Automated tests | ✅ 17/17 passed |


##### 2. Submission checklist


| Mandatory deliverable | Status |
| --- | --- |
| Live website | ✅ Ready |
| Public GitHub repository | ✅ Ready |
| Full AI chat links and Markdown exports | ❌ Pending |
| Five-minute demonstration video | ❌ Pending |


##### 3. What you need to finish


A. AI chat history

- Generate a share link for this ChatGPT conversation and any other project-related chats.
- Export each complete conversation using a Markdown chat-export browser extension.
- Check that your original prompts are fully included and no credentials are exposed.
- Upload the exported .md files here. I can then add them to the ai-chats folder in your GitHub repository.

FileSure explicitly requires genuine chat exports.

B. Record your video

Turn on your camera, share your screen and explain these points naturally.

- Demonstrate the website.
- Explain how JSON becomes charts and timeline events.
- Demonstrate the ₹8.91 lakh versus ₹8.91 crore anomaly.
- Explain your architecture and design decisions.
- Show how you used AI and corrected a real mistake.
- Demonstrate malformed JSON and the 600-filings preset.

##### 4. Final submission


Deadline — Friday, 1 January 2027, 11:59 PM IST.

Use the application link in your FileSure email to access Send your work. I couldn't verify your submission status because it requires your application session.

My recommendation: Focus on the AI chat exports and video now. The application itself is ready, but FileSure explicitly says submissions without both items will not be reviewed.

## You said:

link to live page\

## ChatGPT said:

https://company-story-zeta.vercel.app/

## You said:

Full AI chat links and Markdown exports

give this

## ChatGPT said:

Worked for 1m 39s

FileSure requires your original, unedited AI conversation. I cannot generate the authentic share link or export directly because my browser isn't signed into your ChatGPT account.


##### Step 1 — Get the AI chat link

- Click Share at the top-right of this conversation.
- Select Create link → Copy link.
Check that the entire conversation is included. 
OpenAI Help Center

##### Step 2 — Download the Markdown file

- Open ChatGPT Full Chat Export — Chrome Extension.
- Click Add to Chrome after reviewing its permissions.
- Return to this conversation and refresh.
Click the extension and select Export to Markdown. 
Chrome Web Store
- Rename the downloaded file company-story-chat.md.

Check that all your original prompts are included and that no sensitive credentials are exposed.


##### Step 3 — Send me both

- Your ChatGPT share link
- The downloaded .md file

I'll verify the export, create the ai-chats folder in your GitHub repository and upload the file for you.

Repeat these steps for any other AI conversations you used for this project.

Sources

## You said:

done

## ChatGPT said:

Worked for 34s

Please send me these two things here:

- ChatGPT share link — paste the link starting with https://chatgpt.com/share/.
- Markdown file — attach the downloaded .md file using the + button.

I checked your GitHub repository and saved files, but neither has appeared yet.

Once received, I'll verify the export and upload it to your GitHub ai-chats folder.
