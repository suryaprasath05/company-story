import React, { useMemo, useState } from 'react';
import { CheckCircle2, AlertTriangle, Search, FileJson } from 'lucide-react';
import { formatDate, formatFY } from '../lib/format.js';

export function Quality({ model, onSource }) {
  const [filter, setFilter] = useState('All');
  const [page, setPage] = useState(0);
  const resolved = model.issues.filter(i => i.status === 'resolved').length;
  const review = model.issues.length - resolved;
  const issues = model.issues.filter(i => filter === 'All' || i.status === filter);
  const pageSize = 10, pages = Math.max(1, Math.ceil(issues.length / pageSize));
  return <section className="panel" id="quality" aria-labelledby="quality-title">
    <div className="section-heading"><div><div className="overline">Data quality</div><h2 id="quality-title">What's reliable — and what needs checking</h2><p>Every identified issue is documented with a handling decision.</p></div></div>
    <div className="quality-summary">
      <div className="quality-count"><CheckCircle2 size={24}/><div><strong>{resolved}</strong><span>Resolved in processing</span></div></div>
      <div className="quality-count review-count"><AlertTriangle size={24}/><div><strong>{review}</strong><span>Needs source verification</span></div></div>
    </div>
    <div className="filters" aria-label="Filter data quality issues">
      {[['All','All issues'],['resolved','Resolved'],['review','Needs review']].map(([value,label]) => <button key={value} aria-pressed={filter === value} className={filter === value ? 'active' : ''} onClick={() => { setFilter(value); setPage(0); }}>{label}</button>)}
    </div>
    <div className="issue-list">{issues.length ? issues.slice(page * pageSize, (page + 1) * pageSize).map((issue,index) =>
      <article className="issue" key={issue.type + ':' + index}>
        <div className={'issue-icon ' + issue.status}>{issue.status === 'resolved' ? <CheckCircle2 size={20}/> : <AlertTriangle size={20}/>}</div>
        <div><div className="issue-title"><h3>{issue.title}</h3><span className={'status ' + issue.status}>{issue.status === 'resolved' ? 'Resolved' : 'Review'}</span></div>
          <p>{issue.detail}</p><p className="handling"><strong>Handling:</strong> {issue.handling}</p>
          {issue.ids.length > 0 && <div className="source-links">{issue.ids.slice(0, 6).map(id => <button key={id} className="link-button" onClick={() => onSource(id)}>{id}</button>)}{issue.ids.length > 6 && <a href="#sources">+{issue.ids.length - 6} more in audit</a>}</div>}
        </div>
      </article>) : <div className="empty">No {filter === 'All' ? '' : filter + ' '}issues identified by the implemented checks.</div>}</div>
    {pages > 1 && <div className="pagination"><button disabled={page === 0} onClick={() => setPage(p => p - 1)}>Previous</button><span>Page {page + 1} of {pages}</span><button disabled={page + 1 >= pages} onClick={() => setPage(p => p + 1)}>Next</button></div>}
    <p className="footnote">Checks cover schema validity, dates, duplicate IDs, monetary units, revisions, missing years, order, unmatched loan repayments and revenue changes (≥90% fall or ≥10× rise). A flag is not a finding of wrongdoing.</p>
  </section>;
}

export function Audit({ model, onSource }) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('All');
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState(false);
  const rows = useMemo(() => model.audit.filter(r =>
    (status === 'All' || r.status === status) &&
    (r.id + ' ' + (r.raw?.form || '') + ' ' + (r.raw?.financial_year || '')).toLowerCase().includes(query.toLowerCase())), [model, status, query]);
  const pageSize = 12, pages = Math.max(1, Math.ceil(rows.length / pageSize));
  return <section className="panel" id="sources" aria-labelledby="sources-title">
    <div className="section-heading"><div><div className="overline">Source records</div><h2 id="sources-title">Original filing audit</h2><p>{model.rawCount} input rows preserved. {model.filings.length} unique, usable filings after validation.</p></div>
      <button className="secondary-button" aria-expanded={open} onClick={() => setOpen(v => !v)}><FileJson size={17}/>{open ? 'Hide audit' : 'View audit'}</button></div>
    {open && <>
      <div className="audit-controls"><label className="search"><Search size={17}/><input placeholder="Search ID, form or financial year" aria-label="Search source records" value={query} onChange={e => {setQuery(e.target.value);setPage(0);}}/></label>
        <select aria-label="Filter audit by status" value={status} onChange={e=>{setStatus(e.target.value);setPage(0);}}>{['All','Accepted','Duplicate','Superseded','Excluded','Conflicting ID'].map(v=><option key={v}>{v}</option>)}</select></div>
      <div className="table-scroll"><table><thead><tr><th>Input row</th><th>Filing ID</th><th>Form</th><th>Filed date</th><th>Financial year</th><th>Processing status</th></tr></thead>
      <tbody>{rows.slice(page * pageSize, (page + 1) * pageSize).map(r => <tr key={r.index}><td>{r.index + 1}</td><th><button className="link-button" onClick={() => onSource(r.id)}>{r.id}</button></th><td>{typeof r.raw?.form === 'string' ? r.raw.form : 'Unavailable'}</td><td>{r.normalized ? formatDate(r.normalized.filed) : 'Invalid / unavailable'}</td><td>{formatFY(r.normalized?.financial_year) || '—'}</td><td><span className={'status ' + (r.status === 'Accepted' ? 'resolved' : ['Excluded','Conflicting ID'].includes(r.status) ? 'review' : 'neutral')}>{r.status}</span></td></tr>)}</tbody></table></div>
      {!rows.length && <div className="empty">No records match your search.</div>}
      <div className="pagination"><button disabled={page === 0} onClick={() => setPage(p => p - 1)}>Previous</button><span>{rows.length} records · Page {page + 1} of {pages}</span><button disabled={page + 1 >= pages} onClick={() => setPage(p => p + 1)}>Next</button></div>
    </>}
  </section>;
}
