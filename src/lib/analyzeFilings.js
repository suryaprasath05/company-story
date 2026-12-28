import { formatMoney, formatFY } from './format.js';

const UNIT_SCALE = { rupees: 1, lakhs: 100_000, crores: 10_000_000 };
const KNOWN_FORMS = ['Incorporation', 'Accounts', 'Annual return', 'Share allotment',
  'Loan registered', 'Loan repaid', 'Director left', 'Director joined'];
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isText = value => typeof value === 'string' && value.trim().length > 0;
const isCount = value => Number.isSafeInteger(value) && value >= 0;
const isMoney = value => Number.isSafeInteger(value);
const compareDate = (a, b) => a.filed.localeCompare(b.filed) || a.id.localeCompare(b.id);

/** Parse only unambiguous ISO dates or Indian DD/MM/YYYY dates, including leap-day validation. */
export function normalizeDate(value) {
  if (typeof value !== 'string') return null;
  let parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!parts) {
    const indian = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
    if (!indian) return null;
    parts = [indian[0], indian[3], indian[2], indian[1]];
  }
  const [, year, month, day] = parts;
  const iso = year + '-' + month + '-' + day;
  const time = Date.parse(iso + 'T00:00:00Z');
  return Number(year) >= 1900 && Number(year) <= 2200 &&
    Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === iso ? iso : null;
}

export function normalizeFY(value) {
  if (typeof value !== 'string') return null;
  const match = /^(\d{4})-(\d{2}|\d{4})$/.exec(value.trim());
  if (!match) return null;
  const start = Number(match[1]);
  const expected = String(start + 1);
  if (start < 1900 || start >= 2200 || ![expected, expected.slice(-2)].includes(match[2])) return null;
  return start + '-' + expected.slice(-2);
}

export function toRupees(value, unit) {
  const scale = UNIT_SCALE[String(unit).toLowerCase().trim()];
  if (typeof value !== 'number' || !Number.isFinite(value) || !scale) return null;
  const rounded = Math.round(value * scale);
  return Number.isSafeInteger(rounded) ? rounded : null;
}

function fingerprint(value) {
  // Sort keys recursively so object key order is irrelevant to duplicate detection.
  if (Array.isArray(value)) return '[' + value.map(fingerprint).join(',') + ']';
  if (isObject(value)) return '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + fingerprint(value[k])).join(',') + '}';
  return JSON.stringify(value);
}

function validateFiling(raw) {
  if (!isObject(raw)) return 'Expected a filing object.';
  if (!isText(raw.id) || !isText(raw.form)) return 'Missing filing ID or form type.';
  if (!normalizeDate(raw.filed)) return 'Missing or invalid filing date.';
  if (raw.financial_year != null && !normalizeFY(raw.financial_year)) return 'Invalid financial year.';
  switch (raw.form.trim()) {
    case 'Accounts':
      if (!normalizeFY(raw.financial_year)) return 'Accounts require a valid financial year.';
      if (toRupees(raw.revenue, raw.unit) === null || toRupees(raw.profit, raw.unit) === null)
        return 'Accounts have an unknown unit or non-numeric/unsafe financial figures.';
      if (raw.revenue < 0) return 'Negative revenue requires verification.';
      break;
    case 'Incorporation':
      if (!Array.isArray(raw.directors) || raw.directors.some(d => !isText(d)) || !isCount(raw.capital_inr))
        return 'Invalid initial director or capital information.';
      break;
    case 'Annual return':
      if (!normalizeFY(raw.financial_year) || !isCount(raw.shareholders)) return 'Invalid return year or shareholder count.';
      break;
    case 'Share allotment':
      if (!isCount(raw.shares) || !isCount(raw.raised_inr)) return 'Invalid share count or amount raised.';
      break;
    case 'Loan registered': case 'Loan repaid':
      if (!isText(raw.lender) || !isMoney(raw.amount_inr) || raw.amount_inr <= 0) return 'Invalid lender or loan amount.';
      break;
    case 'Director joined': case 'Director left':
      if (!isText(raw.name)) return 'Missing director name.';
      break;
  }
  return null;
}

export function analyzeFilings(input) {
  if (!isObject(input) || !isText(input.company) || !Array.isArray(input.filings))
    throw new Error('Expected JSON with a non-empty "company" name and a "filings" array.');

  const issues = [];
  const audit = [];
  const grouped = new Map();
  const addIssue = (type, status, title, detail, handling, ids = []) =>
    issues.push({ type, status, title, detail, handling, ids });

  // Stage 1: validate and normalize before comparing duplicate IDs.
  input.filings.forEach((raw, index) => {
    const error = validateFiling(raw);
    const id = isObject(raw) && isText(raw.id) ? raw.id.trim() : 'Row ' + (index + 1);
    const entry = { index, id, raw, status: 'Accepted', normalized: null };
    audit.push(entry);
    if (error) {
      entry.status = 'Excluded';
      addIssue('invalid', 'review', 'Invalid filing', id + ': ' + error, 'Excluded from calculations; original record retained.', [id]);
      return;
    }
    const filed = normalizeDate(raw.filed);
    const filing = { ...raw, id, form: raw.form.trim(), filed, financial_year: normalizeFY(raw.financial_year) };
    if (raw.filed !== filed)
      addIssue('date', 'resolved', 'Date format standardized', id + ': ' + raw.filed + ' → ' + filed, 'Normalized before sorting and deduplication.', [id]);
    if (filing.form === 'Accounts') {
      filing.originalUnit = raw.unit;
      filing.revenueInr = toRupees(raw.revenue, raw.unit);
      filing.profitInr = toRupees(raw.profit, raw.unit);
      // Canonical comparison ignores alternative but equivalent monetary representations.
      filing.revenue = filing.revenueInr;
      filing.profit = filing.profitInr;
      filing.unit = 'rupees';
    }
    entry.normalized = filing;
    const key = { ...filing };
    delete key.originalUnit;
    const rows = grouped.get(id) || [];
    rows.push({ entry, key: fingerprint(key) });
    grouped.set(id, rows);
  });

  // Stage 2: exact duplicate records are removed, conflicting IDs are quarantined.
  const filings = [];
  for (const [id, rows] of grouped) {
    if (new Set(rows.map(row => row.key)).size > 1) {
      rows.forEach(row => { row.entry.status = 'Conflicting ID'; });
      addIssue('conflict', 'review', 'Conflicting filing ID', id + ' has different contents across records.',
        'All versions excluded to avoid choosing an unverified value.', [id]);
      continue;
    }
    filings.push(rows[0].entry.normalized);
    rows.slice(1).forEach(row => { row.entry.status = 'Duplicate'; });
    if (rows.length > 1) addIssue('duplicate', 'resolved', 'Duplicate filing removed',
      id + ' appears ' + rows.length + ' times with equivalent contents.', 'Kept one canonical filing; retained all raw rows in the audit.', [id]);
  }
  const originalOrder = filings.map(f => f.id);
  filings.sort(compareDate);
  if (filings.some((f, i) => f.id !== originalOrder[i]))
    addIssue('order', 'resolved', 'Out-of-order filing dates', 'Input rows were not arranged chronologically.',
      'Sorted accepted filings by normalized date, then by ID.');

  const accounts = filings.filter(f => f.form === 'Accounts');
  const units = [...new Set(accounts.map(f => String(f.originalUnit).toLowerCase().trim()))];
  if (units.length > 1) addIssue('units', 'resolved', 'Mixed monetary units', 'Accounts use ' + units.join(', ') + '.',
    'Converted every financial amount to integer rupees before calculating or displaying totals.', accounts.map(f => f.id));

  // Stage 3: determine the authoritative accounts for each financial year.
  const accountsByFY = new Map();
  for (const filing of accounts) {
    const list = accountsByFY.get(filing.financial_year) || [];
    list.push(filing);
    accountsByFY.set(filing.financial_year, list);
  }
  const selected = new Map();
  const superseded = new Set();
  for (const [fy, list] of accountsByFY) {
    const revised = list.filter(f => typeof f.note === 'string' && /\brevised\b/i.test(f.note));
    const candidates = revised.length ? revised : list;
    const chosen = candidates.at(-1);
    selected.set(fy, chosen);
    if (list.length > 1) {
      list.filter(f => f !== chosen).forEach(f => superseded.add(f.id));
      const explicitlyRevised = revised.length > 0;
      addIssue('revision', explicitlyRevised ? 'resolved' : 'review',
        explicitlyRevised ? 'Revised accounts selected' : 'Multiple accounts for one year',
        formatFY(fy) + ': ' + chosen.id + ' selected instead of ' + list.filter(f => f !== chosen).map(f => f.id).join(', ') + '.',
        explicitlyRevised ? 'Used the latest explicitly revised accounts; preserved original statements in the audit.'
          : 'Used latest filing provisionally; no explicit revision note, so verify before relying on it.',
        list.map(f => f.id));
    }
  }
  audit.forEach(row => {
    if (row.status === 'Accepted' && superseded.has(row.id)) row.status = 'Superseded';
  });

  const financials = [];
  const incorporation = filings.find(f => f.form === 'Incorporation') || null;
  // Include expected completed years from incorporation to the latest stated FY or annual return.
  const statedYears = filings.map(f => f.financial_year).filter(Boolean).map(fy => Number(fy.slice(0, 4)));
  if (statedYears.length) {
    const firstStated = statedYears.reduce((min, year) => Math.min(min, year), Infinity);
    const incorporationFY = incorporation ? Number(incorporation.filed.slice(0, 4)) - (Number(incorporation.filed.slice(5, 7)) < 4 ? 1 : 0) : firstStated;
    const start = Math.min(firstStated, incorporationFY);
    const end = statedYears.reduce((max, year) => Math.max(max, year), -Infinity);
    for (let year = start; year <= end; year++) {
      const fy = year + '-' + String(year + 1).slice(-2);
      const f = selected.get(fy);
      if (!f) {
        financials.push({ fy, year, revenue: null, profit: null, margin: null, filing: null, change: null, anomaly: false });
        addIssue('missing', 'review', 'Missing annual accounts', formatFY(fy) + ' has no usable accounts.',
          'Shown as unavailable, never as zero. No growth is calculated across this gap.');
      } else {
        financials.push({ fy, year, revenue: f.revenueInr, profit: f.profitInr,
          margin: f.revenueInr > 0 ? 100 * f.profitInr / f.revenueInr : null,
          filing: f, change: null, anomaly: false });
      }
    }
  }

  // Stage 4: compare only consecutive available FYs. Thresholds are flags, not corrections.
  for (let index = 1; index < financials.length; index++) {
    const prev = financials[index - 1], current = financials[index];
    if (prev.revenue === null || current.revenue === null || prev.revenue <= 0) continue;
    const ratio = current.revenue / prev.revenue;
    current.change = (ratio - 1) * 100;
    if (ratio <= 0.1 || ratio >= 10) {
      current.anomaly = true;
      addIssue('anomaly', 'review', ratio <= 0.1 ? 'Unusual revenue decline' : 'Unusual revenue rebound',
        formatFY(current.fy) + ': ' + formatMoney(prev.revenue) + ' → ' + formatMoney(current.revenue) +
          ' (' + current.change.toFixed(1) + '%).',
        'Preserved the reported amount and unit. Verify against the original accounts; do not infer a unit correction.',
        [prev.filing.id, current.filing.id]);
    }
  }

  // Stage 5: inspect loan chronology without guessing which loan a repayment belongs to.
  const registrations = new Map();
  for (const f of filings.filter(f => f.form === 'Loan registered')) {
    const key = f.lender.trim().toLowerCase() + '|' + f.amount_inr;
    const list = registrations.get(key) || [];
    list.push(f);
    registrations.set(key, list);
  }
  const uncertainLoans = new Set();
  const usedRegistrations = new Set();
  for (const f of filings.filter(f => f.form === 'Loan repaid')) {
    const candidates = registrations.get(f.lender.trim().toLowerCase() + '|' + f.amount_inr) || [];
    const eligible = candidates.filter(r => r.filed <= f.filed && !usedRegistrations.has(r.id));
    if (eligible.length !== 1) {
      uncertainLoans.add(f.id);
      candidates.forEach(r => uncertainLoans.add(r.id));
      const premature = candidates.length > 0 && candidates.every(r => r.filed > f.filed);
      addIssue('loan', 'review', premature ? 'Repayment predates registration' : 'Unverified loan match',
        f.id + ' (' + f.filed + ') ' + (premature ? 'precedes the matching registration ' + candidates[0].id + ' (' + candidates[0].filed + ').'
          : 'cannot be uniquely matched to a prior unused loan registration.'),
        'Kept both filing events visible. Outstanding debt cannot be inferred reliably without loan identifiers or corrected dates.',
        [f.id, ...candidates.map(r => r.id)]);
    } else usedRegistrations.add(eligible[0].id);
  }

  const directorSet = new Set();
  for (const f of filings) {
    if (f.form === 'Incorporation') f.directors.forEach(d => directorSet.add(d.trim()));
    if (f.form === 'Director joined') directorSet.add(f.name.trim());
    if (f.form === 'Director left') directorSet.delete(f.name.trim());
    if (!KNOWN_FORMS.includes(f.form)) addIssue('unknown', 'review', 'Unrecognized filing type',
      f.id + ': ' + f.form, 'Displayed in the timeline and audit but not used for structured calculations.', [f.id]);
  }
  const recentReturn = filings.filter(f => f.form === 'Annual return').sort((a,b) => a.financial_year.localeCompare(b.financial_year) || compareDate(a,b)).at(-1) || null;
  const latest = financials.filter(f => f.filing).at(-1) || null;

  return {
    company: input.company.trim(), note: isText(input.note) ? input.note : '',
    filings, audit, issues, financials, latest, incorporation, recentReturn,
    directors: [...directorSet], hasDirectorEvidence: filings.some(f => ['Incorporation','Director joined','Director left'].includes(f.form)),
    uncertainLoans, superseded, rawCount: input.filings.length,
    firstYear: filings.length ? Number(filings[0].filed.slice(0,4)) : null,
    lastYear: filings.length ? Number(filings.at(-1).filed.slice(0,4)) : null,
    totalRaised: filings.some(f => f.form === 'Share allotment') ? filings.filter(f => f.form === 'Share allotment').reduce((sum,f) => sum + f.raised_inr, 0) : null,
  };
}
