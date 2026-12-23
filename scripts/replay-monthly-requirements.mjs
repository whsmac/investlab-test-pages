// 23-192. Read the original ZIP member on stdin. Emit aggregates only.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {monthlyFiveMA,splitEventRows} from '../src/analysis/phase2-event-discovery.mjs';
import {monthlyReentry,monthlyOutcomeReview,pairedBreaks,horizons} from '../src/analysis/phase2-monthly-reentry.mjs';
import {regimeMonthlyContext} from '../src/analysis/phase2-regime-checkpoints.mjs';

const raw=readFileSync(0);
const {archive}=JSON.parse(readFileSync(new URL('../docs/phase2/recovered-index-evidence-20261215.json',import.meta.url)));
assert.equal(createHash('sha256').update(raw).digest('hex'),archive.historySha256);
const data=JSON.parse(raw);
const results=[];
for(const ticker of ['NDX','SPX']){
 const rows=data.series[ticker].rows;
 assert.equal(splitEventRows(rows).length,1);
 const months=[...Map.groupBy(rows,r=>r.date.slice(0,7)).values()];
 const ends=months.map(m=>m.at(-1));
 const confirmed=months.map((_,i)=>months[i+1]?.[0]);
 const sign=(i,r)=>Math.sign(4*r.close-ends.slice(i-4,i).reduce((sum,x)=>sum+x.close,0));
 const closes=new Map(rows.map((r,i)=>[r.date,i]));
 for(const from of ['2023-12-05',rows[0].date]){
  const options={ticker,from,to:data.asOf,asOf:data.asOf};
  const {events,intramonth}=monthlyFiveMA(rows,options);
  const cases=monthlyReentry(rows,options);
  const expected=[];
  let transient=0,confirmedMonths=0,checkedPaths=0;
  for(let i=5;i<months.length-1;i++){
   const {date}=ends[i];
   if(date<from)continue;
   const prior=sign(i-1,ends[i-1]),current=sign(i,ends[i]);
   const month=intramonth.find(x=>x.date===date);
   const sides=[prior,...months[i].map(r=>sign(i,r))];
   const dips=months[i].filter((_,j)=>sides[j]>=0&&sides[j+1]<0);
   assert.deepEqual(month.downDates,dips.map(r=>r.date));
   assert.equal(month.confirmationDate,confirmed[i].date);
   confirmedMonths++;
   if(dips.length&&current>=0)transient++;
   const direction=prior>=0&&current<0?'down':prior<=0&&current>0?'up':null;
   if(!direction)continue;
   const known=confirmed[i].date;
   expected.push({date,known,direction});
   const c=cases.find(x=>x.date===date);
   for(const n of horizons){
    const end=confirmed[i+n],o=c.outcomes.find(x=>x.months===n);
    if(!end){assert.equal(o,undefined);continue;}
    assert.equal(o.end,end.date);
    const path=rows.slice(closes.get(known),closes.get(end.date)+1).map(r=>r.close);
    const dd=Math.min(...path.map((v,k)=>100*(v/Math.max(...path.slice(0,k+1))-1)));
    assert.ok(Math.abs(dd-o.mdd)<1e-9&&Math.abs(o.change-100*(end.close/path[0]-1))<1e-9);
    checkedPaths++;
   }
   // The first observation of the next month must be available before use.
   const probe=day=>regimeMonthlyContext({ticker,asOf:'2026-12-23T00:00:00Z',records:[{id:'probe',asOf:day+'T00:00:00Z'}]},
     'probe',{rows,ticker,baseDate:known});
   assert.notEqual(probe(known).date,date);
   const next=new Date(Date.parse(known)+86400000).toISOString().slice(0,10);
   const context=probe(next);
   assert.deepEqual([context.date,context.confirmed,context.direction],[date,known,direction]);
  }
  assert.deepEqual(events.map(x=>({date:x.date,known:x.confirmationDate,direction:x.direction})),expected);
  assert.deepEqual(cases.map(({date,known,direction})=>({date,known,direction})),expected);
  const down=cases.filter(x=>x.direction==='down');
  const outcomes=horizons.map(months=>{
   const {scores,breaks}=monthlyOutcomeReview(down,months);
   assert.equal(scores.eligible+scores.overlap+scores.pending,down.length);
   assert.equal(Object.values(breaks).reduce((a,b)=>a+b,0),scores.eligible);
   return {months,eligible:scores.eligible,pending:scores.pending,overlap:scores.overlap,reentered:scores.reentered,...breaks};
  });
  const paired=pairedBreaks(rows,options);
  for(const p of paired.results)assert.equal(p.n+p.pending+p.overlap+paired.warmupExcluded,down.length);
  results.push({ticker,from,through:data.asOf,confirmedMonths,transient,up:expected.length-down.length,down:down.length,
   checkedPaths,contextChecks:expected.length*2,outcomes,paired});
 }
}
console.log(JSON.stringify({historySha256:archive.historySha256,calendarVerified:false,modelEligible:false,results},null,2));
