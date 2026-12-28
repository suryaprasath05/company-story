# Data decisions and verification

## Input-to-result example

S1204 contains revenue 6.38 in crores. The pipeline validates the filing date and FY, converts revenue to 63,800,000 rupees and profit 0.54 crore to 5,400,000 rupees. The normalized model stores integer rupees. The chart displays the same values in a readable unit. Its bar opens the JSON source.

S1239 explicitly reports revenue 8.91 in lakhs = 891,000 rupees and profit 0.77 lakh = 77,000 rupees. Compared with FY 2022–23, revenue fell roughly 98.6%. The next year reports 1124.6 lakh, a very sharp rebound. Neither filing is corrected by assumption. A verified source document could establish whether one value or unit is incorrect; the JSON cannot.

## Expected accounts

All monetary values below are INR lakh (1 lakh = 100,000 rupees).

| FY | Revenue | Profit | Source |
| --- | ---: | ---: | --- |
| 2016–17 | 18.4 | -3.1 | S1014 |
| 2017–18 | 96.4 | 4.1 | S1042 |
| 2018–19 | 214.7 | 18.2 | S1081 |
| 2019–20 | 198.3 | -22.6 | S1129 |
| 2020–21 | Missing | Missing | No usable account |
| 2021–22 | 412.9 | 29.8 | S1171 (revised) |
| 2022–23 | 638 | 54 | S1204 |
| 2023–24 | 8.91 | 0.77 | S1239, anomalous |
| 2024–25 | 1124.6 | 102.3 | S1266, anomalous change |

## Why dates matter

The calendar-year timeline shows S1129 under its actual filing year 2021, but financial performance shows it under FY 2019–20. The absence of FY 2020–21 accounts is not the absence of calendar-year filings. Similarly, loan repayment is reported 2019-06-30 while registration is reported 2020-01-20 for a matching lender and amount. Do not swap these dates or infer repayment is valid.

## Validation behavior

- Invalid JSON or top-level shape: present a clear error and retain previous loaded dataset if available.
- Malformed filing: exclude it from analytics and show the original row in the audit.
- Duplicate ID with identical normalized contents: keep one, mark others duplicate.
- Duplicate ID with conflicting normalized contents: exclude all conflicting valid records from analytics, flag review.
- Multiple FY accounts without a revision note: latest filing used provisionally and flagged.
- Zero profit/revenue is a usable number. A missing account is null. Profit margin is null when revenue is zero.
- Date parser is explicit and rejects nonexistent dates. Input objects are not mutated.
- The source view is a local browser-only feature; uploaded files are not transmitted to a server.

## Verification

Run `npm test` after changes. Verify the expected table against the raw JSON manually as well. Confirm the timeline includes all ten calendar years 2016–2025, and the financial table contains nine financial-year periods, of which one is missing. Filter the audit by S1081 and confirm both original rows appear. Switch to mobile width and test an empty upload, invalid upload and sample reset.

The checks are intentionally scoped to the supplied schema, not general statutory filing assurance.

### Optional browser smoke suite

The browser suite in `tests/browser_smoke.py` uses Python Playwright. It is separate from the dependency-free Node tests. To run on your machine:

```bash
pip install playwright
python -m playwright install chromium
npm run build
npm run preview
```

In a second terminal run `python tests/browser_smoke.py` (expects port 4173; set the BASE_URL environment variable if preview uses another port). It checks chart/table controls, timeline filtering, source dialogs, quality filtering, audit search, malformed-file recovery, empty input, sample restoration, and no whole-page horizontal overflow at 390px.
