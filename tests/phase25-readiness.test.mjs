import test from 'node:test';
import assert from 'node:assert/strict';
import {referenceEditions,readiness} from '../src/phase25/tracker-readiness.mjs';
import {trackerDefinitions,weigh} from '../src/phase25/tracker-model.mjs';

const date=i=>new Date(Date.UTC(2026,0,i+1)).toISOString().slice(0,10);
const matches=Array.from({length:20},(_,i)=>({end:date(i+1)}));
const fixture=(id)=>({...trackerDefinitions.find(v=>v.id===id),status:'정상',estimated:false,
 rows:Array.from({length:30},(_,i)=>({date:date(i),value:100+i,source:'test'}))});

test('personal scopes, conflicting availability and false public bindings cannot enter a model',()=>{
 const ids=['sp500','nasdaq100','wti','us10y','us2y'];
 const items=new Map(ids.map(id=>[id,fixture(id)]));
 items.get('sp500').scope='private-descriptive-only';
 items.get('nasdaq100').rows[1].scope='private-descriptive-only';
 items.get('wti').rows[29].verifiedAvailableAt='invalid';
 items.get('us10y').rows[29].availableOn=date(29);
 items.get('us10y').rows[29].verifiedAvailableAt=date(30)+'T10:00:00Z';
 items.get('us2y').binding=items.get('us10y').binding;
 for(const balanced of [true,false])assert.equal(weigh(items,matches,date(29),balanced).used.length,0);
});
test('revisions, single observations, and trailing zero flows remain separate from confirmed counts',()=>{
 const daily={id:'vix',feed:'vix',kind:'관측',series:'Cboe',asOf:'2026-12-24',state:'matched',value:12};
 const btc={...daily,id:'btc_etf',feed:'btc',series:'CoinBoss',value:0,state:'observation',asOf:'2026-12-28'};
 const result=referenceEditions(null,[daily,daily,{...daily,asOf:'2026-12-28',state:'single'},
  {...daily,asOf:'2026-12-23',state:'revision'},btc,{...btc,asOf:'2026-12-29'}]);
 assert.deepEqual(result.map(r=>[r.id,r.count,r.held,r.last]),[['vix',1,2,'2026-12-24'],['btc_etf',0,2,null]]);
 assert.ok(result.every(r=>!('value' in r)));
});
test('no release grants eligibility and the two indices have independent counts',()=>{
 const rows=Array.from({length:1250},(_,i)=>({date:date(i),close:2000+i/10}));
 const items=new Map(['sp500','us10y'].map(id=>[id,{...fixture(id),rows:rows.map(r=>({date:r.date,value:r.close}))}]));
 const market={indices:new Map([['NDX',rows],['SPX',rows.slice(0,12)]]),items};
 const archive={items:new Map([['vix',{...fixture('vix'),modelEligible:false,private:true,lastAsOf:date(29)}]])};
 const [ndx,spx]=readiness(market,archive,[{symbol:'NDX',added:[{id:'sox',source:'test',date:date(1249)}]}],
  [{id:'vix',held:1}]);
 assert.equal(ndx.entries.length,47);
 assert.deepEqual([ndx.used,ndx.personal,ndx.held],[2,1,44]);
 assert.equal(spx.held,47);
 const vix=ndx.entries.find(r=>r.id==='vix');
 assert.equal(vix.role,'제외');
 assert.match(vix.reason,/조회 전용/);
 assert.match(vix.reason,/후속 판본/);
 assert.equal(items.size,2);
});
test('weekly averages use unique dates, unmatched pairs are withheld',()=>{
 const result=referenceEditions(null,[
  {id:'tga',series:'주간 일평균',kind:'관측',asOf:date(8),weekly:[{asOf:date(1)},{asOf:date(8)}]},
  {id:'fed_target_range',series:'일별',kind:'관측',asOf:date(8),pair:[{date:date(1)}]}]);
 assert.equal(result[0].count,2);
 assert.match(result[0].note,/수요일/);
 assert.equal(result[1].held,1);
 assert.equal(result[1].count,0);
});

import {epsReferences,settlement} from '../src/phase25/reference-evidence.mjs';
test('B223 and B224 references remain distinct from annual targets and spread estimates',()=>{
 assert.deepEqual(epsReferences.map(r=>[r.period,r.value]),[
  ['2027년',40.5],['2027년',27],['2027년 1분기',35],['2027년 2분기',13]]);
 assert.ok(epsReferences.every(r=>r.metric==='EPS 성장률'&&r.unit==='%'&&r.kind==='추정'&&!r.modelEligible&&r.level===undefined));
 assert.equal(settlement.instrument,'CDX-NAHYS47V1-5Y');
 assert.equal(settlement.unit,'표시 단위 미확인');
 assert.equal(settlement.modelEligible,false);
 assert.ok([settlement,...epsReferences].every(r=>new URL(r.url).protocol==='https:'&&r.source&&r.published));
});

import {sessionCoverage} from '../src/phase25/tracker-readiness.mjs';
import {sourceReview} from '../scripts/phase25-review-47.mjs';
import {readFile} from 'node:fs/promises';
test('public and personal sets are disjoint and match only the same index date and version',()=>{
 const entries=trackerDefinitions.map(({id},i)=>({id,role:i<17?'모델 입력':'제외'}));
 const record={version:'v7',symbol:'NDX',date:'2026-12-28',entries,used:17};
 const risk={version:'v7',total:24,signals:entries.slice(17,24),results:[{symbol:'NDX',date:record.date}]};
 const [r]=sessionCoverage([record],risk);
 assert.deepEqual([r.used,r.personal,r.held],[17,7,23]);
 assert.deepEqual(sessionCoverage([record],{...risk,version:'v6'}),[]);
 assert.throws(()=>sessionCoverage([record],{...risk,signals:entries.slice(16,23)}));
 assert.throws(()=>sessionCoverage([record],{...risk,results:[]}));
});
test('all 47 source decisions survive the offline join, missing and changed decisions fail closed',async()=>{
 const ledger=JSON.parse(await readFile(new URL('../docs/phase15-b192-live-acceptance-20261229.json',import.meta.url)));
 const rows=ledger.cells.filter(c=>c.decision==='fail'||c.criterion==='value_source'&&c.decision==='blocked')
  .map(c=>({key:c.itemId+'@'+c.criterion,formalDecision:c.decision,refs:[]}));
 const overlay={batch:'B234',rows};
 const joined=sourceReview(ledger,overlay);
 assert.deepEqual(['pass','fail','blocked'].map(d=>joined.filter(r=>r.decision===d).length),[4,17,26]);
 rows[0].formalDecision='pass';
 assert.throws(()=>sourceReview(ledger,overlay));
 rows.pop();
 assert.throws(()=>sourceReview(ledger,overlay));
});
import {igSettlement} from '../src/phase25/reference-evidence.mjs';
test('B248 keeps the IG settlement separate from HY, headline dates and spreads',()=>{
 assert.equal(igSettlement.instrument,'CDX-NAIGS47V1-5Y');
 assert.notEqual(igSettlement.id,settlement.id);
 assert.equal(igSettlement.asOf,'2026-12-24');
 assert.equal(igSettlement.published,'2026-12-28');
 assert.equal(igSettlement.modelEligible,false);
 assert.equal(igSettlement.unit,'원표 청산가격');
});

test('v25 paired history requires continuous bounds and never exposes raw levels',async()=>{
 const {pairedHistory}=await import('../src/phase25/tracker-readiness.mjs');
 const dailyPair=[1,2,3].map(i=>({date:date(i),value:{lower:2.125,upper:i===3?2.5:2.375}}));
 const r={id:'fed_target_range',asOf:date(3)};
 const verified={paired:true,dailyPair};
 assert.deepEqual(pairedHistory(r,verified).changes,[{date:date(3),lower:'보합',upper:'상승'}]);
 dailyPair.splice(1,1);
 assert.equal(pairedHistory(r,verified),null);
});

test('policy comparison uses the exact intersection and exposes counts only',async()=>{
 const {rateContext}=await import('../src/phase25/tracker-readiness.mjs');
 const daily=[1,2,3].map(i=>({date:date(i),value:{lower:4,upper:5}}));
 const row=(source,dates,value)=>({unit:'%',estimated:false,rows:dates.map(i=>({source,date:date(i),value}))});
 const items=new Map([['sofr',row('Federal Reserve Bank of New York',[1,2],4)],
  ['us2y',row('U.S. Department of the Treasury',[2,3],5.654321)]]);
 const result=rateContext(items,daily,date(1));
 assert.equal(result.count,1);
 assert.equal(result.bands[0].inside,1);
 assert.equal(result.bands[1].above,1);
 assert.doesNotMatch(JSON.stringify(result),/654321/);
 assert.equal(rateContext(items,daily,date(3)),null);
});

test('same-session spot conflicts preserve both editions without auto acceptance',async()=>{
 const {MEMORY_SPOT:m}=await import('../src/market/phase15-memory-spot-reference.mjs');
 const {parseReviewPreview}=await import('../src/market/phase15-review-preview.mjs');
 const {reviewLines}=await import('../src/phase25/review-panel.mjs');
 const g=m.groups[0],time='2026-12-29T12:00:00.000Z';
 const packet={stored:false,kind:'보고',retrievedAt:time,source:m.url,unit:m.unit,format:'P15_MEMORY_SPOT_REVIEW_1',
  groups:[{...g,status:'revision-review',rows:[[g.rows[0][0],51,0]],previousReports:[{retrievedAt:time,rows:[[g.rows[0][0],50,0]]}]}]};
 const lines=reviewLines('memory-spot',parseReviewPreview(packet,'memory-spot',Date.parse(time))).join(' ');
 assert.match(lines,/판본 충돌.*50 USD.*51 USD/);
 packet.groups[0].previousReports[0].rows=packet.groups[0].rows;
 assert.throws(()=>parseReviewPreview(packet,'memory-spot',Date.parse(time)));
});

test('weekly comparison does not bridge a gap or mix units',async()=>{
 const {weeklyContext}=await import('../src/phase25/tracker-readiness.mjs');
 const rows=['2026-12-02','2026-12-09','2026-12-23'].map((date,i)=>({date,value:100+i,source:'Federal Reserve Board'}));
 const item={rows,unit:'USD 백만',estimated:false};
 const report={id:'tga',asOf:rows[2].date,unit:item.unit,weekly:rows.map(r=>({asOf:r.date,value:500-r.value}))};
 assert.equal(weeklyContext(item,report).opposed,1);
 assert.equal(weeklyContext({...item,unit:'USD'},report),null);
 rows[1].breakBefore=true;
 assert.equal(weeklyContext(item,report),null);
});
