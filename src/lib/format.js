// All computations use integer rupees; formatting is presentation only.
export function formatMoney(value, unit = 'auto') {
  if (!Number.isFinite(value)) return 'Not available';
  const abs = Math.abs(value);
  const chosen = unit === 'auto' ? (abs >= 1e7 ? 'Cr' : abs >= 1e5 ? 'L' : '₹') : unit;
  const scale = chosen === 'Cr' ? 1e7 : chosen === 'L' ? 1e5 : 1;
  const number = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: chosen === '₹' ? 0 : 2,
    minimumFractionDigits: 0,
  }).format(abs / scale);
  return (value < 0 ? '−' : '') + '₹' + number + (chosen === '₹' ? '' : ' ' + chosen);
}
export const formatDate = (iso) => iso ? new Intl.DateTimeFormat('en-IN', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
}).format(new Date(iso + 'T00:00:00Z')) : 'Date unavailable';
export const formatFY = (fy) => fy ? 'FY ' + fy.replace('-', '–') : '';
export const formatPercent = (value) => Number.isFinite(value) ? value.toFixed(1) + '%' : 'Not available';
export const signedPercent = (value) => Number.isFinite(value) ? (value > 0 ? '+' : '') + value.toFixed(1) + '%' : 'Not available';
