// Local research/history.json on stdin. Only aggregate counts leave the replay.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {statementDates,additionalMarketDates} from '../src/analysis/phase2-statement-dates.mjs';
const raw=readFileSync(0);
const read=name=>JSON.parse(readFileSync(new URL('../docs/phase2/'+name,import.meta.url)));
assert.equal(createHash('sha256').update(raw).digest('hex'),read('recovered-index-evidence-20261215.json').archive.historySha256);
const {series}=JSON.parse(raw);
const ny=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'});
const records=read('fomc-source-samples-20261215.json').records;
for(const ticker of ['NDX','SPX']){
 const rows=series[ticker].rows,observed=rows.map(({date,close})=>({date,value:close}));
 const range={from:rows[0].date,to:rows.at(-1).date,asOf:'2026-12-24T00:00:00Z',observed};
 const events=statementDates(range);
 assert.equal(events.length,records.length);
 for(const record of records){
  const date=ny.format(new Date(record.publishedAt));
  const exact=rows.filter(p=>p.date===date);
  assert.equal(exact.length,1);
  const e=events.find(x=>x.statementUrl===record.statementUrl);
  assert.equal(e.date,date);
  assert.equal(e.value,exact[0].close);
  const masked=statementDates({...range,observed:observed.filter(p=>p.date!==date)});
  assert.deepEqual(masked,events.map(item=>item.date===date?{...item,value:null}:item));
  const before=new Date(Date.parse(date)-86400000).toISOString().slice(0,10);
  assert.deepEqual(statementDates({...range,baseDate:before}),events.filter(x=>x.date<date));
 }
 const extra=additionalMarketDates({...range,ticker});
 const closed=extra.filter(x=>x.kind==='closed'),published=extra.filter(x=>x.kind!=='closed');
 assert.equal(closed.length,ticker==='NDX'?4:0);
 for(const e of closed){
  assert.equal(e.conflict,false);
  assert.equal(rows.some(r=>r.date===e.date),false);
  assert.equal(e.prior,rows.findLast(r=>r.date<e.date).date);
  assert.equal(e.next,rows.find(r=>r.date>e.date).date);
 }
 assert.equal(published.length,4);
 for(const e of published)assert.equal(e.value,rows.find(r=>r.date===e.date).close);
 console.log({ticker,additional:published.length,closed:closed.length,matched:events.length,masked:events.length,cutoffs:events.length});
}
