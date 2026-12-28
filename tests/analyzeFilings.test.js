import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analyzeFilings, normalizeDate, normalizeFY, toRupees } from '../src/lib/analyzeFilings.js';

const sample = JSON.parse(readFileSync(new URL('../public/data/filings.json', import.meta.url), 'utf8'));
const result = analyzeFilings(sample);
const issueTypes = result.issues.map(i => i.type);
const data = filings => ({ company: 'Test company', filings });
const accounts = (overrides={}) => ({ id:'A1', form:'Accounts', filed:'2024-10-30', financial_year:'2023-24', unit:'lakhs', revenue:10, profit:2, ...overrides });

test('normalizes dates strictly instead of relying on locale parsing', () => {
  assert.equal(normalizeDate('29/10/2019'), '2019-10-29');
  assert.equal(normalizeDate('2024-02-29'), '2024-02-29');
  assert.equal(normalizeDate('2023-02-29'), null);
  assert.equal(normalizeDate('31/04/2025'), null);
  assert.equal(normalizeDate('10-29-2019'), null);
  assert.equal(normalizeFY('2023-2024'), '2023-24');
  assert.equal(normalizeFY('2023-25'), null);
});
test('converts currency units using integer rupees, including losses and zero', () => {
  assert.equal(toRupees(6.38,'crores'), 63800000);
  assert.equal(toRupees(-22.6,'lakhs'), -2260000);
  assert.equal(toRupees(1840000,'rupees'), 1840000);
  assert.equal(toRupees(0,'lakhs'), 0);
  assert.equal(toRupees(1,'dollars'), null);
  assert.equal(toRupees('10','lakhs'), null);
});
test('retains raw rows, removes normalized duplicate, and sorts chronology', () => {
  assert.equal(result.rawCount,19);
  assert.equal(result.filings.length,18);
  assert.equal(result.filings.filter(f=>f.id==='S1081').length,1);
  assert.equal(result.audit.filter(r=>r.status==='Duplicate').length,1);
  assert.ok(result.filings.every((f,i)=>i===0 || f.filed>=result.filings[i-1].filed));
  assert.equal(result.audit.find(r=>r.raw.filed==='29/10/2019').raw.filed,'29/10/2019');
});
test('revised accounts replace original only in financial calculations', () => {
  const revised=result.financials.find(f=>f.fy==='2021-22');
  assert.equal(revised.filing.id,'S1171');
  assert.equal(revised.revenue,41290000);
  assert.equal(revised.profit,2980000);
  assert.equal(result.audit.find(r=>r.id==='S1166').status,'Superseded');
  assert.ok(result.filings.some(f=>f.id==='S1166'));
});
test('financial totals, missing years and latest margin match raw data', () => {
  assert.equal(result.financials.length,9);
  assert.equal(result.financials.filter(f=>f.filing).length,8);
  assert.equal(result.financials.find(f=>f.fy==='2020-21').revenue,null);
  assert.equal(result.financials.find(f=>f.fy==='2021-22').change,null);
  assert.equal(result.latest.revenue,112460000);
  assert.equal(result.latest.profit,10230000);
  assert.ok(Math.abs(result.latest.margin-9.09656767)<0.001);
  assert.equal(result.financials.find(f=>f.fy==='2022-23').revenue,63800000);
  assert.equal(result.financials.find(f=>f.fy==='2023-24').revenue,891000);
});
test('preserves unusual values and flags decline and rebound', () => {
  assert.equal(result.financials.find(f=>f.fy==='2023-24').anomaly,true);
  assert.equal(result.financials.find(f=>f.fy==='2024-25').anomaly,true);
  assert.equal(result.issues.filter(i=>i.type==='anomaly').length,2);
  assert.ok(result.issues.find(i=>i.type==='loan').ids.includes('S1190'));
  assert.ok(result.uncertainLoans.has('S1102'));
});
test('reports all intended quality categories and current known directors', () => {
  for (const type of ['date','duplicate','order','units','revision','missing','anomaly','loan']) assert.ok(issueTypes.includes(type),type);
  assert.deepEqual(result.directors,['Meera Joshi','Farah Khan']);
  assert.equal(result.recentReturn.shareholders,5);
  assert.equal(result.totalRaised,4500000);
  assert.equal(result.issues.filter(i=>i.status==='review').length,4);
});
test('handles empty valid dataset and rejects invalid top-level structures', () => {
  assert.equal(analyzeFilings(data([])).latest,null);
  assert.equal(analyzeFilings(data([])).rawCount,0);
  for (const value of [null,[],{company:'X'},{company:'',filings:[]}]) assert.throws(()=>analyzeFilings(value),/Expected JSON/);
});
test('excludes malformed rows and conflicting IDs but preserves original audit', () => {
  const r=analyzeFilings(data([null,accounts({filed:'2024-02-30'}),accounts({id:'bad',unit:'unknown'}),accounts({id:'conflict'}),accounts({id:'conflict',profit:4}),accounts({id:'valid'})]));
  assert.equal(r.rawCount,6);
  assert.equal(r.filings.length,1);
  assert.equal(r.audit.filter(a=>a.status==='Excluded').length,3);
  assert.equal(r.audit.filter(a=>a.status==='Conflicting ID').length,2);
  assert.equal(r.latest.filing.id,'valid');
});
test('allows zero revenue without division by zero; no change across zero denominator', () => {
  const r=analyzeFilings(data([accounts({revenue:0}),accounts({id:'A2',filed:'2025-10-30',financial_year:'2024-25'})]));
  assert.equal(r.financials[0].margin,null);assert.equal(r.financials[0].revenue,0);assert.equal(r.financials[1].change,null);
});
test('matches valid loan chronology without assuming a global debt balance', () => {
  const common={lender:'Bank',amount_inr:100000,financial_year:null};
  const r=analyzeFilings(data([{...common,id:'L1',form:'Loan registered',filed:'2021-01-01'},{...common,id:'L2',form:'Loan repaid',filed:'2021-07-01'}]));
  assert.equal(r.uncertainLoans.size,0);
});
test('handles a long dataset without mutating input or duplicating records', () => {
  const filings = Array.from({length:10000},(_,i)=>({id:'F'+i,form:'Annual return',filed:'2024-10-30',financial_year:'2023-24',shareholders:2}));
  const source=data(filings);
  const r=analyzeFilings(source);
  assert.equal(r.filings.length,10000);
  assert.equal(r.audit.length,10000);
  assert.deepEqual(source.filings[0],filings[0]);
});
