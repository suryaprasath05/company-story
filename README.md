# FilingLens — A Company's Story

A responsive, client-side React website that transforms the supplied fictional company filings into a clear company story. Built for the FileSure AI Full Stack Engineering take-home assignment.

## Run the application locally

Requirements: Node.js 22 LTS (or a supported recent Node.js version) and npm.

1. Extract the ZIP and open the extracted `company-story` folder in VS Code.
2. Open Terminal → New Terminal and run:

```bash
npm ci
npm run dev
```

3. Open the local URL printed by Vite (normally http://localhost:5173).

The given Tarangini Packaging Private Limited example loads automatically. Use **Load JSON** to try another file with the same schema, and **Sample** to restore the supplied example.

### Production build

```bash
npm test
npm run build
npm run preview
```

The production application is generated in `dist/`. The ZIP also includes a prebuilt version. If Python is installed, you may serve that version without installing npm packages:

```bash
python -m http.server 8080 --directory dist
```

Open http://localhost:8080. Do not double-click the standalone HTML: browsers restrict local module and JSON loading.

## Features

- One-minute company overview, including latest reported financials and director/shareholder evidence.
- Separate responsive revenue and signed profit/loss charts, with a precise financial table alternative.
- Year-by-year timeline based on actual filing dates, category filters and chronology toggle.
- Transparent quality report with resolved-versus-review filters and clear handling decisions.
- Original record audit with searchable filing IDs, processing statuses, pagination and clickable JSON details.
- Local JSON upload, malformed input recovery, empty data states and pagination for longer datasets.
- No account, server database, API key, external analytics, AI API or paid service required.

## Architecture

```text
public/data/filings.json or locally uploaded JSON
                   |
                   v
    src/lib/analyzeFilings.js
    Schema checks → date/unit normalization
       → duplicate/conflict handling → sorting
       → FY revision selection → missing years
       → financial/loan anomaly checks
                   |
                   v
        Derived data model + raw audit
                   |
                   v
    React: overview / charts / timeline /
        quality report / filing audit
```

The raw data is never modified. The processing layer is a deterministic pure function, independent of React. The presentation components consume the derived model instead of reimplementing financial logic. Currency is computed in integer rupees and formatted for readability at display time.

Files:

| Path | Responsibility |
| --- | --- |
| `public/data/filings.json` | Original supplied JSON, unchanged |
| `src/lib/analyzeFilings.js` | All normalization, validation, analytics and issue detection |
| `src/lib/format.js` | Indian money, date and percentage formatting |
| `src/App.jsx` | Loading, upload/reset, overview, source detail modal |
| `src/components/Financials.jsx` | Revenue/profit graphs and exact values table |
| `src/components/Timeline.jsx` | Date-based filing story, category filters |
| `src/components/Quality.jsx` | Issue list and searchable original filing audit |
| `src/styles.css` | Responsive layout, typography, accessibility and chart CSS |
| `tests/analyzeFilings.test.js` | 12 automated data-processing tests |
| `docs/DATA_DECISIONS.md` | Specific findings, assumptions and limits |
| `docs/SUBMISSION_CHECKLIST.md` | Deployment and submission steps |
| `ai-chats/` | Place genuine, full Markdown chat exports here |

## Data quality policy

| Finding | Treatment |
|---|---|
| S1081 appears twice with equivalent dates in two formats | Normalize dates; keep one canonical filing; retain both original records |
| Unit changes (rupees/lakhs/crores) | Convert to integer rupees; preserve raw numbers and units |
| Out-of-order dates | Sort accepted events by normalized calendar date |
| FY 2020–21 missing | Show unavailable, not zero; no growth across the gap |
| Original and revised FY 2021–22 accounts | Prefer explicitly revised S1171; preserve S1166 as superseded |
| Repayment S1190 predates registration S1102 | Flag chronology inconsistency; do not claim a verified outstanding loan balance |
| FY 2023–24 revenue drops unusually | Keep ₹8.91 lakh and flag it; never manufacture a unit correction |
| FY 2024–25 sharp reported rebound | Flag the change as a related anomaly; retain both years |

Expected sample checks: 19 raw records, 18 unique usable filings, 8 available account years and 1 missing financial year. Latest reported revenue ₹11,24,60,000 and profit ₹1,02,30,000 (margin about 9.1%). Two directors inferred from the filing history.

## Deployment

### Create the public GitHub repository

Create a new empty public repository named `company-story` in your GitHub account. From the extracted project folder (after adding your actual conversation exports), run:

```bash
git init
git add .
git commit -m "Build company filing story dashboard"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/company-story.git
git push -u origin main
```

Replace `YOUR_USERNAME` with your real GitHub username. The repository must be public for the assignment; never include passwords, tokens or unrelated personal files.

### Vercel or Netlify
Import the public repository with the Vite framework settings:

- Install: `npm ci`
- Build: `npm run build`
- Output directory: `dist`
- No environment variables.

The build is static, and all analysis runs in the browser.

### GitHub Pages alternative
A deployment workflow is provided in `.github/workflows/deploy.yml`. Push to the `main` branch of a public repository, choose GitHub Actions as the Pages source in repository settings, then run the workflow or push a commit. Verify the final deployment URL while signed out.

Choose one host and confirm the deployed sample, chart, timeline, audit and phone-sized layout work. Deployment and submission must be performed using your own accounts.

## Design decisions and limitations

- React + Vite + CSS (instead of a backend, database or LLM): static dataset, deterministic results, fewer dependencies and easier deployment.
- CSS bar charts rather than a chart dependency: independent revenue/profit axes, visible negative bars and missing slots, plus precise source-data table.
- The sample is fictional. A warning is an inconsistency, not evidence of fraud or a real-world credit assessment.
- A loan is matched by normalized lender and exact amount only when one eligible prior registration exists. IDs and corrected dates would be needed for verified debt status.
- Financial years are generated from known incorporation/financial-year evidence through the latest stated financial year, not through today's date.
- The rule-based revenue thresholds (90% decline or 10× rise) are intentionally conservative demo heuristics; they are not a statistical or accounting standard.
- JSON files above 10 MB are rejected to avoid browser resource problems. Unknown form types remain in timeline/audit but do not affect structured financial calculations.
- The AI chat folder contains instructions only until the applicant adds genuine, unedited exported conversations. No fabricated transcript or video script is included.
