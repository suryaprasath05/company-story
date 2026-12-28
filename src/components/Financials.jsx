import React, { useState } from 'react';
import { AlertTriangle, ChartNoAxesColumn, Table2 } from 'lucide-react';
import { formatMoney, formatPercent, signedPercent, formatFY } from '../lib/format.js';

function niceCeiling(number) {
  if (number <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(number));
  const fraction = number / power;
  return ([1, 1.25, 1.5, 2, 2.5, 5, 10].find(n => n >= fraction) || 10) * power;
}

function BarChart({ financials, metric, label, color, onSource }) {
  const amounts = financials.map(f => f[metric]).filter(Number.isFinite);
  const max = niceCeiling(Math.max(100_000, ...amounts));
  const min = amounts.some(n => n < 0) ? -niceCeiling(Math.abs(Math.min(...amounts))) : 0;
  const range = max - min;
  const zero = max / range * 100;
  const ticks = min < 0 ? [max, max / 2, 0, min] : [max, max * .75, max * .5, max * .25, 0];
  const unit = max >= 1e7 ? 'Cr' : 'L';
  return <div className="chart-panel">
    <div className="chart-heading"><h3>{label}</h3><span className="chart-unit">₹ {unit === 'Cr' ? 'crore' : 'lakh'}</span></div>
    <div className="chart-scroll" tabIndex={0} aria-label={label + ' chart, scroll horizontally if needed'}>
      <div className="chart" style={{ minWidth: Math.max(292, financials.length * 29 + 50) }}>
        <div className="plot">
          {ticks.map(tick => <div key={tick} className={'gridline ' + (tick === 0 ? 'zero-line' : '')} style={{ top: (max - tick) / range * 100 + '%' }}>
            <span>{new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(tick / (unit === 'Cr' ? 1e7 : 1e5))}</span>
          </div>)}
          <div className="bars">
            {financials.map(f => {
              const amount = f[metric], missing = amount === null, value = Number.isFinite(amount) ? amount : 0;
              const height = Math.abs(value) / range * 100;
              const flagged = metric === 'revenue' && f.anomaly;
              return <div className="bar-slot" key={f.fy}>
                {missing ? <div className="missing-slot" title={formatFY(f.fy) + ': no available accounts'}><span>—</span></div> :
                  <button type="button" className={'bar ' + (value < 0 ? 'negative ' : color + ' ') + (flagged ? 'flagged' : '')}
                    style={{ top: (value >= 0 ? zero - Math.max(height, .8) : zero) + '%', height: Math.max(height, .8) + '%' }}
                    aria-label={formatFY(f.fy) + ' ' + label + ': ' + formatMoney(value) + (flagged ? ', unusual change' : '') + ', view source'}
                    title={formatFY(f.fy) + ': ' + formatMoney(value) + (flagged ? ' • Verify reported change' : '')}
                    onClick={() => onSource(f.filing.id)}>
                    {flagged && <span className="flag-dot" aria-hidden="true" />}
                  </button>}
                <span className="axis-year">{f.fy.slice(2).replace('-', '–')}</span>
              </div>;
            })}
          </div>
        </div>
      </div>
    </div>
    <div className="chart-legend"><span><i className={'swatch ' + color} /> {label}</span>
      {metric === 'profit' && <span><i className="swatch negative" /> Loss</span>}
      {metric === 'revenue' && <span><i className="swatch flagged" /> Unusual change</span>}
      <span><i className="swatch missing" /> Missing</span>
    </div>
  </div>;
}

export default function Financials({ model, onSource }) {
  const [view, setView] = useState('charts');
  const [page, setPage] = useState(0);
  const pageSize = 12;
  const pages = Math.max(1, Math.ceil(model.financials.length / pageSize));
  const years = model.financials.slice(page * pageSize, (page + 1) * pageSize);
  const anomalous = model.financials.filter(f => f.anomaly);
  return <section className="panel financial-section" id="financials" aria-labelledby="financial-title">
    <div className="section-heading">
      <div><div className="overline">Financial performance</div><h2 id="financial-title">How the business performed</h2>
        <p>Reported annual revenue and profit, normalized to rupees.</p></div>
      <div className="segment" aria-label="Financial display">
        <button aria-pressed={view === 'charts'} onClick={() => setView('charts')}><ChartNoAxesColumn size={16}/> Charts</button>
        <button aria-pressed={view === 'table'} onClick={() => setView('table')}><Table2 size={16}/> Table</button>
      </div>
    </div>
    {!years.length ? <div className="empty">No financial years are available in these filings.</div> :
      <>
        {view === 'charts' ?
          <div className="chart-grid">
            <BarChart financials={years} metric="revenue" label="Revenue" color="blue" onSource={onSource} />
            <BarChart financials={years} metric="profit" label="Profit / loss" color="green" onSource={onSource} />
          </div> :
          <div className="table-scroll"><table><thead><tr><th>Financial year</th><th>Revenue (INR)</th><th>Profit / loss (INR)</th><th>Margin</th><th>Revenue change</th><th>Source</th></tr></thead>
            <tbody>{years.map(f => <tr key={f.fy}>
              <th>{formatFY(f.fy)}</th><td>{formatMoney(f.revenue, '₹')}</td><td className={f.profit < 0 ? 'loss-text' : ''}>{formatMoney(f.profit, '₹')}</td>
              <td>{formatPercent(f.margin)}</td><td className={f.anomaly ? 'warning-text' : ''}>{signedPercent(f.change)} {f.anomaly && <AlertTriangle size={13} aria-label="Unusual change"/>}</td>
              <td>{f.filing ? <button className="link-button" onClick={() => onSource(f.filing.id)}>{f.filing.id}</button> : 'Missing accounts'}</td>
            </tr>)}</tbody></table></div>}
        {pages > 1 && <div className="pagination"><button disabled={page === 0} onClick={() => setPage(p => p - 1)}>Previous</button><span>Period {page + 1} of {pages}</span><button disabled={page + 1 >= pages} onClick={() => setPage(p => p + 1)}>Next</button></div>}
      </>}
    {anomalous.length > 0 && <div className="notice warning-notice"><AlertTriangle size={20} /><div><strong>Read the unusual changes with caution.</strong><p>{anomalous.map(f => formatFY(f.fy) + ' (' + signedPercent(f.change) + ')').join(' · ')}. Values are plotted exactly as reported, not guessed or silently corrected. See <a href="#quality">data quality</a>.</p></div></div>}
    <p className="footnote">Financial years are labelled by accounting period, not filing date. Select a bar or source ID to inspect the original record. Missing accounts are not zero.</p>
  </section>;
}
