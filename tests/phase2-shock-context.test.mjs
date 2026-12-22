import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewLongHistoryCases} from '../src/analysis/phase2-long-history.mjs';
const baseDate='2024-01-01',day=n=>new Date(Date.UTC(2022,0,1+n)).toISOString().slice(0,10);
const rows=Array.from({length:731},(_,i)=>({date:day(i),close:100+i/50}));
const sourceId='test-source';
const observation=(d,value,when=d)=>({seriesId:'I13',sourceId,observationDate:d,value,publishedAt:when+'T10:00:00Z',availableAt:when+'T11:00:00Z',versionId:when,evidenceRef:'manual',firstAvailableVerified:true});
const records=[observation('2022-09-30',2),observation('2022-12-31',5),observation('2023-09-30',8),observation('2023-12-31',6)];
function run(raw=records,prices=rows,field="shockContext"){
 const packet={format:'INVESTLAB_CASE_COMPARE_LOCAL_V1',ticker:'NDX',comparisonDate:baseDate,horizon:5,thresholdPct:5,
  anchors:[{id:'a',date:'2023-01-01'},{id:'b',date:'2023-12-28'}],
  rules:[{indicatorId:'I13',direction:'increasing'}],risk:{format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:[{seriesId:'I13',sourceId,unit:'bp',maxAgeDays:10}],records:raw}};
 return reviewLongHistoryCases(packet,{ticker:'NDX',baseDate,rows:prices,asOf:baseDate+'T00:00:00Z',consent:true})[field];
}
test('common vintage intervals, opposite directions and no case-day price leakage',()=>{
 const [a,b]=run();
 assert.equal(a.paired.length,1);
 assert.equal(a.paired[0].sameDirection,false);
 assert.equal(a.paired[0].past.speed,90/92);
 assert.equal(a.paired[0].current.speed,-60/92);
 assert.ok(a.prices.every(x=>x.gap!==null));
 assert.deepEqual(run(records,rows.map(x=>['2023-01-01',baseDate].includes(x.date)?{...x,close:1}:x))[0],a);
 assert.ok(b.prices.every(x=>x.status==='overlap'&&x.gap===null));
});
test('unverified, missing and alternate source do not become matches',()=>{
 for(const fields of [{sourceId:'another'},{firstAvailableVerified:false},{value:null}]){
  assert.equal(run([{...records[0],...fields},...records.slice(1)])[0].paired.length,0);
 }
});
test('later revisions cannot change a past endpoint, gaps cannot be bridged',()=>{
 assert.deepEqual(run([...records,observation('2022-12-31',90,'2023-01-01')]),run());
 const x=run(records,rows.map(r=>r.date==='2022-12-28'?{...r,close:null}:r))[0];
 assert.ok(x.prices.every(p=>p.gap===null));
});

import {shockPersistence} from '../src/analysis/phase2-shock-context.mjs';
test('later revision may extend the current run into the past window without rewriting the past snapshot',()=>{
 const read=raw=>run(raw,rows,'shockPersistence')[0];
 const x=read(records);
 assert.equal(x.rows[0].past.days,92);
 assert.equal(x.rows[0].current.direction,'decreasing');
 assert.equal(x.rows[0].both,false);
 const revised=read([...records,observation('2022-12-31',90,'2023-01-01')]);
 assert.equal(revised.excluded.overlap,1);assert.equal(revised.rows.length,0);
 assert.deepEqual(read([...records,observation('2023-12-31',55,'2024-01-01')]),x);
 assert.equal(read(records.slice(1)).excluded.missing,1);
});
const rule=(id,domainId,date,days,source=id)=>({indicatorId:id,label:id,domainId,direction:'increasing',
 points:[{days:1,state:'match',streakDays:days,rate:1,unit:'bp',direction:'increasing',sourceId:source,observationDate:date}]});
test('longest matched run first, paired domains use intersecting spans and mark shared inputs',()=>{
 const past=[rule('I13','R04','2023-01-31',30),rule('I16','R05','2023-01-21',10,'I13'),rule('I10','R03','2023-01-31',20)];
 const now=[rule('I16','R05','2023-12-31',31,'I13'),rule('I13','R04','2023-12-31',20),rule('I10','R03','2023-12-31',20)];
 const x=shockPersistence(past,now);
 assert.deepEqual(x.rows.map(r=>r.id),['I16','I13']);
 assert.deepEqual(x.peers,[{left:'I16',right:'I13',pastDays:10,currentDays:20,shared:true}]);
 assert.equal(JSON.stringify(x).includes('sourceId'),false);
});
test('cross-domain reuse, same domain, unchanged rules and a shared endpoint are not independent pairs',()=>{
 const past=[rule('I13','R04','2023-01-31',30),rule('I16','R05','2023-02-28',20)];
 const now=[rule('I13','R04','2023-03-01',28),rule('I16','R05','2023-03-31',20)];
 assert.equal(shockPersistence(past,now).sharedWindow,1);
 now[0].points[0].streakDays=29;
 assert.equal(shockPersistence(past,now).excluded.overlap,1);
 now[0].points[0].streakDays=1;
 now[1].domainId='R04';
 assert.equal(shockPersistence(past,now).peers.length,0);
 now[0].direction='unchanged';
 assert.equal(shockPersistence(past,now).excluded.flatRule,1);
});

import {shockAnalogues} from '../src/analysis/phase2-shock-context.mjs';
test('selected historical ordering does not use the candidate close, outcome or comparison-day close',()=>{
 const a=run(records,rows,'analogues');
 const b=run(records,rows.map(x=>x.date==='2023-01-02'||x.date===baseDate?{...x,close:1}:x),'analogues');
 for(const [i,group] of a.entries()){
  assert.equal(group.overlap,1);assert.equal(group.included,1);assert.equal(group.reached,0);
  assert.deepEqual(group.candidates,b[i].candidates);assert.equal(b[i].reached,1);
  assert.equal(b[i].audit[0].first,'2023-01-02');
 }
});
test('shared endpoints are excluded from the audit; ties are chronological and incomplete follow-up does not reserve a window',()=>{
 const sample=(id,date,start,endDate,gap=1)=>({id,date,endDate,outcomeStatus:endDate?'complete':'insufficient-followup',
  outcome:'control',minReturnPct:-2,firstBreachDate:null,pricePathComparison:[{window:20,status:'complete',overlap:false,
   meanAbsoluteGapPct:gap,historical:{startDate:start,endDate:date},current:{startDate:'2023-09-01',endDate:'2023-09-30'}}]});
 const cases=[sample('b','2023-03-01','2023-02-01','2023-03-20'),sample('a','2023-01-21','2023-01-01','2023-02-01'),
  sample('c','2023-08-15','2023-07-01','2023-09-01'),sample('d','2023-01-22','2023-01-02',null,0)];
 const [g]=shockAnalogues({cases});
 assert.deepEqual(g.candidates.map(c=>c.id),['d','a','b','c']);
 assert.deepEqual(g.audit.map(x=>x.status),['missing','included','duplicate','current-overlap']);
 assert.equal(g.audit[2].withId,'a');assert.equal(g.probability,null);
});
