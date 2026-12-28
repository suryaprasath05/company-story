import React, { useMemo, useState } from 'react';
import { Building2, ChartNoAxesColumn, Users, Landmark, Coins, FileText, ArrowUpDown, AlertTriangle } from 'lucide-react';
import { formatMoney, formatFY, formatDate } from '../lib/format.js';

const TYPE = {
  'Incorporation': ['Corporate', Building2],
  'Accounts': ['Financial', ChartNoAxesColumn],
  'Annual return': ['Corporate', FileText],
  'Share allotment': ['Capital & loans', Coins],
  'Loan registered': ['Capital & loans', Landmark],
  'Loan repaid': ['Capital & loans', Landmark],
  'Director joined': ['Leadership', Users],
  'Director left': ['Leadership', Users],
};

function describe(f, model) {
  switch(f.form) {
    case 'Incorporation': return ['Company incorporated', 'Initial capital ' + formatMoney(f.capital_inr) + '. Founding directors: ' + f.directors.join(', ') + '.'];
    case 'Accounts': return [formatFY(f.financial_year) + (model.superseded.has(f.id) ? ' accounts (superseded)' : /\brevised\b/i.test(f.note || '') ? ' revised accounts' : ' accounts'),
      'Revenue ' + formatMoney(f.revenueInr) + ' · ' + (f.profitInr < 0 ? 'Loss ' : 'Profit ') + formatMoney(Math.abs(f.profitInr)) + '.'];
    case 'Annual return': return ['Annual return filed', formatFY(f.financial_year) + ' · ' + f.shareholders + ' shareholders reported.'];
    case 'Share allotment': return ['New shares allotted', f.shares.toLocaleString('en-IN') + ' shares · ' + formatMoney(f.raised_inr) + ' raised.'];
    case 'Loan registered': return ['Loan registered', formatMoney(f.amount_inr) + ' · ' + f.lender + '.'];
    case 'Loan repaid': return ['Loan repayment filed', formatMoney(f.amount_inr) + ' · ' + f.lender + '.'];
    case 'Director joined': return [f.name + ' joined', 'Director appointment reported.'];
    case 'Director left': return [f.name + ' left', 'Director resignation reported.'];
    default: return [f.form, 'Additional filing. Inspect its source record for the original details.'];
  }
}

function YearGroup({ year, events, model, onSource }) {
  const [limit, setLimit] = useState(12);
  const visible = events.slice(0, limit);
  return <div className="year-group">
    <div className="year-marker"><span>{year}</span><small>{events.length} {events.length === 1 ? 'event' : 'events'}</small></div>
    <div className="year-events">
      {!events.length && <p className="no-events">No filings recorded for this calendar year.</p>}
      {visible.map(f => {
        const [category, Icon] = TYPE[f.form] || ['Other', FileText];
        const [title, description] = describe(f, model);
        const flagged = model.uncertainLoans.has(f.id) || model.financials.some(a => a.anomaly && a.filing?.id === f.id);
        return <article className="event" key={f.id}>
          <div className={'event-icon ' + category.toLowerCase().replace(/[^a-z]/g, '')}><Icon size={18}/></div>
          <div className="event-content"><span className="event-date">{formatDate(f.filed)}</span>
            <h3>{title}</h3><p>{description}</p>
            <div className="event-meta">
              <button className="link-button" onClick={() => onSource(f.id)}>{f.id}</button>
              {model.superseded.has(f.id) && <span className="status neutral">Superseded</span>}
              {flagged && <span className="status review"><AlertTriangle size={12}/> Review</span>}
            </div>
          </div>
        </article>;
      })}
      {events.length > limit && <button className="secondary-button" onClick={() => setLimit(v => v + 12)}>Show next {Math.min(12, events.length - limit)} events</button>}
      {limit > 12 && <button className="secondary-button" onClick={() => setLimit(12)}>Show fewer</button>}
    </div>
  </div>;
}

export default function Timeline({ model, onSource }) {
  const [filter, setFilter] = useState('All events');
  const [descending, setDescending] = useState(false);
  const [page, setPage] = useState(0);
  const groups = useMemo(() => {
    if (model.firstYear === null) return [];
    const map = new Map();
    for (let y = model.firstYear; y <= model.lastYear; y++) map.set(y, []);
    model.filings.forEach(f => {
      if (filter === 'All events' || (TYPE[f.form]?.[0] || 'Other') === filter) map.get(Number(f.filed.slice(0,4))).push(f);
    });
    const items = [...map].filter(([, events]) => filter === 'All events' || events.length);
    return descending ? items.reverse().map(([year, events]) => [year, [...events].reverse()]) : items;
  }, [model, filter, descending]);
  const pageSize = 10, pages = Math.max(1, Math.ceil(groups.length / pageSize));
  return <section className="panel" id="timeline" aria-labelledby="timeline-title">
    <div className="section-heading"><div><div className="overline">Company timeline</div><h2 id="timeline-title">The story, year by year</h2>
      <p>Actual filing dates. Select a record to see the source behind each event.</p></div>
      <button className="secondary-button" onClick={() => { setDescending(v => !v); setPage(0); }}><ArrowUpDown size={16}/>{descending ? 'Newest first' : 'Oldest first'}</button></div>
    <div className="filters" aria-label="Filter timeline">
      {['All events', 'Financial', 'Corporate', 'Leadership', 'Capital & loans', ...(model.filings.some(f => !TYPE[f.form]) ? ['Other'] : [])].map(c =>
        <button key={c} aria-pressed={filter === c} className={filter === c ? 'active' : ''} onClick={() => { setFilter(c); setPage(0); }}>{c}</button>)}
    </div>
    <div className="timeline-list">{groups.length ? groups.slice(page * pageSize, (page + 1) * pageSize).map(([year, events]) =>
      <YearGroup key={year + ':' + filter} year={year} events={events} model={model} onSource={onSource}/>) : <div className="empty">No matching events.</div>}</div>
    {pages > 1 && <div className="pagination"><button disabled={page === 0} onClick={() => setPage(p => p - 1)}>Previous</button><span>Page {page + 1} of {pages}</span><button disabled={page + 1 >= pages} onClick={() => setPage(p => p + 1)}>Next</button></div>}
  </section>;
}
