# Company Story

[Open the live app](https://company-story-zeta.vercel.app/)

A browser-only report for reading a company's history from filing records. Tarangini Packaging Private Limited and all the sample figures are fictional. This is an independent demo with no MCA connection.

## Run locally

Use Node 24 and npm. From the project root, run the following commands.

```sh
npm ci
npm run dev
```

Open the address printed by Vite. For a production build and browser checks, run the following.

```sh
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm run preview
```

The browser suite starts its own server on port 4173. Stop any manual preview on that port first. To use an existing Chromium binary, set BROWSER_PATH.

## Deploy

The published project is named **company-story**. To keep that address on subsequent pushes, connect your repository under the existing Vercel project's Git settings. The Vite preset runs `npm run build` and serves `dist`. No environment variables, backend or database are required. Only add public, fictional data under `public/`.

For a separate deployment after publishing the project to the indicated GitHub repository, use this button. Change the repository URL if you use a different owner or repository name.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fakashmt2005-alt%2Fcompany-story)

## Explore the report

1. Review the latest accounts and open any of the three highlighted discrepancies.
2. Switch between rupees in lakhs and crores. Use the table for growth rates.
3. Apply the optional unit correction. FY 2023–24 revenue changes from ₹8.91 lakh to ₹891 lakh. The original filing stays accessible.
4. Select a chart year, timeline event or audit entry for source evidence. Search the audit log for S1081 or S1171.
5. Use **Load data** to paste, upload or try the 600-filing preset. Restore the sample to reset.

## Input contract

The sample at [public/data/filings.json](public/data/filings.json) shows the accepted structure. A minimal example follows.

```json
{
  "company": "Example Private Limited",
  "filings": [
    {
      "id": "A1",
      "form": "Accounts",
      "filed": "2025-10-30",
      "financial_year": "2024-25",
      "unit": "lakhs",
      "revenue": 100,
      "profit": -5
    }
  ]
}
```

Supply ISO filing dates and numeric amounts. Accounts and annual returns require consecutive FY labels such as 2024-25. Other events may omit the FY. Optional notes are strings.

| Form | Additional fields |
| --- | --- |
| Accounts | unit (rupees, lakhs or crores), revenue, profit |
| Annual return | shareholders |
| Incorporation | directors (array of names), capital_inr |
| Share allotment | shares, raised_inr |
| Director joined / Director left | name |
| Loan registered / Loan repaid | lender, amount_inr |

Files are processed locally in memory. Refreshing the page clears custom data. There is no app telemetry, external font request, upload API or browser storage. Use up to 5 MB, 20,000 records and a 501-year reporting span. These are protective limits. The built-in stress test covers 600 records over 60 years. Invalid documents leave the previous report intact. Individual invalid or unsupported rows remain accessible for review.

## Interpretation and scope

- Zod validates input in `src/domain/schema.ts`. The domain engine builds one report and projects the selected scenario. React views share this projection. Recharts supplies the coordinated graphs and Tailwind CSS handles layout alongside responsive component styles.
- Dates are calendar dates. An unambiguous day-first slash date is accepted. Annual statements follow the reported FY. Undated FY fields on corporate events use the April–March period containing the filing date. Filing dates may differ from event dates.
- Monetary fields are converted to integer paise. Avoid JSON numbers beyond JavaScript's exact significant-digit range. Amounts smaller than one paisa and unsafe paise totals are withheld. Display rounding never drives growth.
- S1081 occurs twice. After normalizing dates, both source objects match. One enters the series. Differing records with the same ID are quarantined. Explicit later revisions supersede earlier accounts, so S1171 replaces S1166. Unresolved competing accounts leave a gap.
- FY 2020–21 has director records and no accounts. The reporting range follows supplied annual records. Missing accounts remain blank. Comparisons need consecutive periods and a positive base. Profit-to-loss transitions show amounts instead of a growth percentage.
- The optional detector looks for a positive lakh revenue with both neighbouring revenues 40–250 times larger, at least one declared in crores. Only a user action reinterprets both fields as crores. This is a narrow heuristic and can miss errors or flag real swings. It never verifies a unit. The unadjusted view is the default.
- S1190 predates S1102 by 204 days. Amount and lender matches cannot establish the identity or status of the loan. The app preserves both filings and calculates no outstanding balance.
- Share allotment proceeds exclude initial capital. No paid-up capital, present board membership, dilution or compliance state is inferred. Only three annual returns are supplied. The first year may be shorter than twelve months.
- Raw evidence shows the parsed JSON rows in their original order. For evidentiary use keep the original file and check the underlying MCA documents.
