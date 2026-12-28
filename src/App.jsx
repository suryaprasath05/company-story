import React, { useEffect, useRef, useState } from 'react';
import { Building2, Upload, RotateCcw, ShieldCheck, AlertTriangle, FileText, TrendingUp, Wallet, Users, ArrowRight, X, ExternalLink, CircleHelp } from 'lucide-react';
import { analyzeFilings } from './lib/analyzeFilings.js';
import { formatDate, formatMoney, formatFY, formatPercent } from './lib/format.js';
import Financials from './components/Financials.jsx';
import Timeline from './components/Timeline.jsx';
import { Quality, Audit } from './components/Quality.jsx';

const SAMPLE_URL = import.meta.env.BASE_URL + 'data/filings.json';
const MAX_FILE_SIZE = 10 * 1024 * 1024;

function SourceDialog({ rows, id, close }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, []);
  return <dialog className="source-dialog" ref={ref} onCancel={event => {event.preventDefault(); close();}} onClick={event => { if (event.target === ref.current) close(); }} aria-labelledby="source-dialog-title">
    <div className="dialog-inner"><div className="dialog-header"><div><div className="overline">Source record</div><h2 id="source-dialog-title">{id}</h2></div><button className="icon-button" aria-label="Close source record" onClick={close}><X size={22}/></button></div>
      <p className="muted">Original JSON preserved from the input, including any formatting inconsistencies.</p>
      {rows.map(row => <div className="raw-record" key={row.index}><div className="raw-record-title"><strong>Input row {row.index + 1}</strong><span className={'status ' + (row.status === 'Accepted' ? 'resolved' : 'neutral')}>{row.status}</span></div><pre>{JSON.stringify(row.raw, null, 2)}</pre>
        {row.normalized?.form === 'Accounts' && <p className="footnote">Normalized revenue: {formatMoney(row.normalized.revenueInr, '₹')} · Profit: {formatMoney(row.normalized.profitInr, '₹')}</p>}</div>)}
      <button className="primary-button" onClick={close}>Done</button>
    </div>
  </dialog>;
}

function Metric({ icon: Icon, label, value, detail, tone }) {
  return <article className="metric"><div className="metric-top"><span>{label}</span><Icon size={19} aria-hidden="true"/></div><strong className={tone || ''}>{value}</strong><p>{detail}</p></article>;
}

function Overview({ model, onSource }) {
  const latest = model.latest;
  const first = model.financials.find(f => f.filing);
  const missing = model.financials.filter(f => !f.filing).length;
  const reviews = model.issues.filter(i => i.status === 'review').length;
  const losses = model.financials.filter(f => f.profit !== null && f.profit < 0).length;
  const isSample = /made up|fictional/i.test(model.note);
  const story = latest ? (first !== latest ? 'Reported revenue rose from ' + formatMoney(first.revenue) + ' in ' + formatFY(first.fy) + ' to ' + formatMoney(latest.revenue) + ' in ' + formatFY(latest.fy) + '. ' : 'The latest available accounts report ' + formatMoney(latest.revenue) + ' in revenue. ') +
    (losses ? losses + (losses === 1 ? ' year' : ' years') + ' reported a loss. ' : '') +
    (missing ? missing + (missing === 1 ? ' financial year is' : ' financial years are') + ' missing. ' : '') +
    (reviews ? 'Some records require verification before drawing conclusions.' : 'Explore the filings and financial history below.') :
    'No usable annual accounts are available. Other filing events and data quality findings are shown below.';
  return <section id="overview" aria-labelledby="company-title">
    <div className="hero-panel">
      <div className="hero-main"><div className="hero-eyebrow"><Building2 size={17}/><span>Company story</span>{isSample && <span className="demo-tag">Fictional dataset</span>}</div>
        <h1 id="company-title">{model.company}</h1>
        <div className="company-meta">{model.incorporation && <span>Incorporated {formatDate(model.incorporation.filed)}</span>}{model.firstYear !== null && <span>{model.firstYear}–{model.lastYear} filing history</span>}<span>{model.filings.length} usable filings</span></div>
        <p className="hero-summary">{story}</p>
      </div>
      <aside className={'hero-quality ' + (reviews ? 'has-review' : '')}><div className="hero-quality-icon">{reviews ? <AlertTriangle size={23}/> : <ShieldCheck size={23}/>}</div>
        <div><strong>{reviews ? reviews + ' checks need review' : 'No unresolved checks'}</strong><p>{reviews ? 'Reported figures are retained. Review the flagged records before relying on them.' : 'No unresolved issues detected by our current rules; this is not independent verification.'}</p><a href="#quality">See data quality <ArrowRight size={15}/></a></div>
      </aside>
    </div>
    <div className="metrics">
      <Metric icon={TrendingUp} label="Latest reported revenue" value={formatMoney(latest?.revenue)} detail={latest ? formatFY(latest.fy) + ' · as filed' : 'No accounts available'}/>
      <Metric icon={Wallet} label="Latest reported profit" value={formatMoney(latest?.profit)} detail={latest ? formatFY(latest.fy) + ' · as filed' : 'No accounts available'} tone={latest?.profit < 0 ? 'loss-text' : latest?.profit >= 0 ? 'positive-text' : ''}/>
      <Metric icon={TrendingUp} label="Profit margin" value={formatPercent(latest?.margin)} detail={latest ? formatFY(latest.fy) + ' · profit ÷ revenue' : 'No accounts available'}/>
      <Metric icon={Users} label="Directors (inferred roster)" value={model.hasDirectorEvidence ? String(model.directors.length) : 'Not available'} detail={model.hasDirectorEvidence ? 'Inferred from recorded appointments' : 'No director records available'}/>
    </div>
    <div className="company-facts panel">
      <div><span>Director roster from filings</span><strong>{model.hasDirectorEvidence ? model.directors.join(', ') || 'None recorded as remaining' : 'Unavailable'}</strong></div>
      <div><span>Latest reported shareholders</span><strong>{model.recentReturn ? model.recentReturn.shareholders + ' shareholders' : 'Unavailable'}</strong>{model.recentReturn && <button className="link-button" onClick={() => onSource(model.recentReturn.id)}>{formatFY(model.recentReturn.financial_year)} · {model.recentReturn.id}</button>}</div>
      <div><span>Capital raised via share allotments</span><strong>{formatMoney(model.totalRaised)}</strong><small>Based on recorded allotments only</small></div>
      <div><span>Loan status</span><strong>{model.uncertainLoans.size ? 'Requires verification' : model.filings.some(f => f.form.startsWith('Loan ')) ? 'See loan filings' : 'No loan filings available'}</strong>{model.uncertainLoans.size > 0 && <a className="link-button" href="#quality">Chronology warning</a>}</div>
    </div>
  </section>;
}

export default function App() {
  const [model, setModel] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [source, setSource] = useState('Sample dataset');
  const [sourceId, setSourceId] = useState(null);
  const [version, setVersion] = useState(0);
  const fileRef = useRef(null);
  const requestRef = useRef(0);

  function applyData(json, label) {
    const result = analyzeFilings(json);
    setModel(result);
    setSource(label);
    setSourceId(null);
    setVersion(v => v + 1);
    setError('');
  }

  async function loadSample() {
    const request = ++requestRef.current;
    setLoading(true); setError('');
    try {
      const response = await fetch(SAMPLE_URL);
      if (!response.ok) throw new Error('The sample data could not be loaded. Try again or upload a JSON file.');
      const json = await response.json();
      if (request === requestRef.current) applyData(json, 'Sample dataset');
    } catch(err) { if (request === requestRef.current) setError(err.message); }
    finally { if (request === requestRef.current) setLoading(false); }
  }

  useEffect(() => { loadSample(); return () => { requestRef.current++; }; }, []);

  async function uploadFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const request = ++requestRef.current;
    setLoading(true); setError('');
    try {
      if (file.size > MAX_FILE_SIZE) throw new Error('File is larger than 10 MB. Choose a smaller JSON file.');
      let json;
      try { json = JSON.parse(await file.text()); }
      catch { throw new Error('This file is not valid JSON. Choose a JSON file with a company name and filings array.'); }
      if (request === requestRef.current) applyData(json, file.name);
    } catch(err) { if (request === requestRef.current) setError(err.message); }
    finally { if (request === requestRef.current) setLoading(false); }
  }

  const nav = [['overview','Overview'],['financials','Financials'],['timeline','Timeline'],['quality','Data quality'],['sources','Sources']];
  return <>
    <a href="#main" className="skip-link">Skip to content</a>
    <header className="topbar"><div className="topbar-inner">
      <a className="brand" href="#overview" aria-label="FilingLens home"><span className="brand-icon"><FileText size={22}/></span><span>Filing<span className="brand-accent">Lens</span><small>A company’s story</small></span></a>
      <nav aria-label="Page sections">{nav.map(([id,label]) => <a key={id} href={'#' + id}>{label}</a>)}</nav>
      <div className="top-actions"><button className="secondary-button reset-button" onClick={loadSample} disabled={loading} title="Reset sample data"><RotateCcw size={16}/><span>Sample</span></button><button className="primary-button" onClick={() => fileRef.current?.click()} disabled={loading}><Upload size={17}/><span>Load JSON</span></button>
      <input type="file" accept=".json,application/json" ref={fileRef} hidden onChange={uploadFile}/></div>
    </div></header>
    <main className="layout" id="main">
      <div className="context-line"><span><FileText size={15}/> {source}</span><a href={SAMPLE_URL} download="filings.json">Download example <ExternalLink size={13}/></a></div>
      {error && <div role="alert" className="notice error-notice"><AlertTriangle size={22}/><div><strong>Could not load data</strong><p>{error}{model ? ' The previously loaded dataset is still displayed.' : ''}</p></div><button className="icon-button" aria-label="Dismiss error" onClick={() => setError('')}><X size={18}/></button></div>}
      {loading && <div className="loading" role="status">Reading filings and checking data…</div>}
      {model ? <div className="content" key={version}>
        {model.rawCount === 0 && <div className="notice warning-notice"><CircleHelp size={21}/><div><strong>No filings provided</strong><p>Load a populated JSON file to see financial figures and a company timeline.</p></div></div>}
        {model.rawCount > 0 && !model.filings.length && <div className="notice warning-notice"><AlertTriangle size={21}/><div><strong>No usable filings</strong><p>Review the excluded records in the data quality report and original audit.</p></div></div>}
        <Overview model={model} onSource={setSourceId}/>
        <Financials model={model} onSource={setSourceId}/>
        <Timeline model={model} onSource={setSourceId}/>
        <Quality model={model} onSource={setSourceId}/>
        <Audit model={model} onSource={setSourceId}/>
        <footer><span>{model.note || 'Based only on the supplied filings.'}</span><span>Analysis is informational; verify flagged records against source documents.</span></footer>
      </div> : !loading && <div className="empty panel"><strong>No dataset loaded.</strong><p>Use Load JSON or restore the sample.</p></div>}
    </main>
    {model && sourceId && <SourceDialog id={sourceId} rows={model.audit.filter(row => row.id === sourceId)} close={() => setSourceId(null)}/>}
  </>;
}
