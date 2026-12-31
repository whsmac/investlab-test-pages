import test from 'node:test';
import assert from 'node:assert/strict';
import {referenceEditions,readiness,archiveWindows} from '../src/phase25/tracker-readiness.mjs';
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

test('v45 requires ten common observations on both sides and hides rates',async()=>{
 const {policyWindows}=await import('../src/phase25/tracker-readiness.mjs');
 const daily=Array.from({length:20},(_,i)=>({date:date(i),value:{lower:4,upper:5}}));
 const items=new Map(['sofr','us2y'].map((id,i)=>[id,{unit:'%',estimated:false,rows:daily.map(({date})=>({
  date,source:i?'U.S. Department of the Treasury':'Federal Reserve Bank of New York',value:4.34567}))}]));
 const read=()=>policyWindows(items,daily,[{date:date(10)}]);
 assert.equal(read()[0].left.bands[0].inside,10);
 assert.doesNotMatch(JSON.stringify(read()),/34567/);
 items.get('sofr').rows.pop();
 assert.deepEqual(read(),[]);
});

test('v46 pairs only continuous reported quarters on a consistent basis',async()=>{
 const {pairedHistory,earningsPairs}=await import('../src/phase25/tracker-readiness.mjs');
 const pair=Array.from({length:12},(_,i)=>({date:new Date(Date.UTC(2023,3*(i+1),0)).toISOString().slice(0,10),quarter:(2023+Math.floor(i/4))+'-Q'+(i%4+1),basis:'members',value:{margin:i,growth:-i}}));
 const read=()=>earningsPairs(['nasdaq100_growth_margin','sp500_growth_margin'].map(id=>({
  id,kind:'보고',history:pairedHistory({id,pair,asOf:pair.at(-1).date},{paired:true})})));
 assert.equal(read().length,8);
 assert.equal(read()[0].ndx.growth,'하락');
 pair[11].date='2025-12-30';
 assert.deepEqual(read(),[]);
 pair[11].date='2025-12-31';
 pair[11].sourceUrl='https://www.filings.report/indices/sp-500';
 assert.deepEqual(read(),[]);
 delete pair[11].sourceUrl;
 pair[6].basis='changed';
 assert.equal(read().length,1);
 pair[10].breakBefore=true;
 assert.deepEqual(read(),[]);
});

test('B343 older FINRA editions retain their own retrieval times in preview only',async()=>{
 const {parseReviewPreview}=await import('../src/market/phase15-review-preview.mjs');
 const {reviewLines}=await import('../src/phase25/review-panel.mjs');
 const {FINRA_REFERENCE:f}=await import('../src/market/phase15-finra-reference.mjs');
 const p={format:'P15_FINRA_REVIEW_1',source:f.url,unit:f.unit,kind:'보고',publication:null,stored:false,
  retrievedAt:'2027-03-01T00:00:00.000Z',additions:[['2027-01',1500000],['2026-12',1400000]],gap:false,revisions:[],
  olderReports:[{retrievedAt:'2027-03-01T00:01:00.000Z',additions:[['2026-12',1400001]],revisions:[]}]};
 const result=parseReviewPreview(p,'finra',Date.parse('2027-03-01T00:02Z'));
 assert.match(reviewLines('finra',result).join(' '),/이전 기준월 재공표 후보.*00:01:00.*1400001/);
 assert.equal(result.additions[0][1],1500000);
});

test('v44 joins only a validated 47-item summary, not private rows or a collection claim',async()=>{
 const {parseReviewFile}=await import('../src/phase25/route-checks.mjs');
 const {dailyReviewWorklist}=await import('../src/market/phase15-daily-review.mjs');
 const local={localReportGroups:0,localReportComparedGroups:0,localReportExceptionGroups:0,
  localReportCounts:{same:0,different:0,conflict:0,invalid:0,basisGap:0,localOnly:0,withheld:0}};
 const empty={days:0,first:null,last:null};
 const items=dailyReviewWorklist().map(({id},i)=>({id,...local,inputRows:i?0:1,datedRows:0,unclassifiedRows:i?0:1,
  reportMatches:0,reportDifferences:0,reportConflicts:0,reportBasisGaps:0,historyGroups:0,historyComparedGroups:0,
  historyExceptionGroups:0,historyHeldGroups:0,observation:empty,edition:empty,next:i?'tracker-input-missing':'basis-review'}));
 const raw={format:'P15_CUMULATIVE_REVIEW_SUMMARY_1',checkedOn:'2026-12-30',tracked:47,selectedFiles:2,
  rawTrackerRows:2,duplicateTrackerRows:1,trackerTotal:1,otherRows:0,items,sections:['dram','ssd_nand'].map(id=>({id,...local})),
  formalResult:null,formalAccepted:0,collectionExecuted:false,stored:false};
 const read=r=>parseReviewFile(r,Date.parse('2026-12-29T17:00Z'));
 assert.equal(read(raw).tracker.trackerTotal,1);
 for(const extra of [{collectionExecuted:true},{duplicateTrackerRows:0},{checkedOn:'2026-12-31'},{value:15}])
  assert.throws(()=>read({...raw,...extra}));
});

test('v58 uses only same-date auctions and separates zero from missing',async()=>{
 const {policyWindows}=await import('../src/phase25/tracker-readiness.mjs');
 const daily=Array.from({length:20},(_,i)=>({date:date(i),value:{lower:4,upper:5}}));
 const items=new Map(['sofr','us2y','on_rrp','srf'].map((id,i)=>[id,{unit:i<2?'%':'USD 백만',estimated:false,
  rows:daily.map(({date},j)=>({date,source:i===1?'U.S. Department of the Treasury':'Federal Reserve Bank of New York',value:i<2?5.1:j<10?0:1}))}]));
 items.get('on_rrp').rows.pop();
 const read=()=>policyWindows(items,daily,[{date:date(10)}])[0];
 assert.equal(read().left.auctions.groups[0].above,10);
 assert.equal(read().right.auctions.groups[3].above,9);
 assert.equal(read().right.auctions.missing,1);
 items.get('srf').estimated=true;
 assert.equal(read().left.auctions,undefined);
});

test('v80 only counts exact common yield dates and rejects duplicate quotes',async()=>{
 const {policyWindows}=await import('../src/phase25/tracker-readiness.mjs');
 const daily=Array.from({length:20},(_,i)=>({date:date(i),value:{lower:4,upper:5}}));
 const items=new Map(['sofr','us2y'].map((id,i)=>[id,{unit:'%',estimated:false,rows:daily.map(({date})=>({
  date,source:i?'U.S. Department of the Treasury':'Federal Reserve Bank of New York',value:i?4.25:4.5}))}]));
 const ten={unit:'%',estimated:false,binding:{route:'market-trends',symbol:'^TNX'},rows:daily.slice(1).map(({date})=>({date,value:4.24999999}))};
 const read=()=>policyWindows(items,daily,[{date:date(10)}],ten)[0];
 assert.deepEqual(read().left.curve,{missing:1,shortInverted:9,longInverted:0,both:0});
 ten.rows[0].value=4.2;
 assert.equal(read().left.curve.both,1);
 ten.rows.push(ten.rows[0]);
 assert.equal(read().left.curve,undefined);
});

test('FINRA imports wait for the end of the New York month, including daylight saving time',async()=>{
 const {FINRA_REFERENCE:f,finraClosedMonth}=await import('../src/market/phase15-finra-reference.mjs');
 const {parseReviewPreview}=await import('../src/market/phase15-review-preview.mjs');
 const report={format:'P15_FINRA_REVIEW_1',source:f.url,unit:f.unit,kind:'보고',publication:null,stored:false,
  retrievedAt:'2027-01-01T04:59:59.000Z',additions:[['2026-12',1400000]],gap:false,revisions:[]};
 const parse=()=>parseReviewPreview(report,'finra',Date.parse('2027-01-01T05:01Z'));
 assert.throws(parse);
 report.retrievedAt='2027-01-01T05:00:00.000Z';
 assert.equal(parse().additions[0][0],'2026-12');
 assert.equal(finraClosedMonth('2027-07-01T03:59:59Z'),'2027-05');
 assert.equal(finraClosedMonth('2027-07-01T04:00:00Z'),'2027-06');
});

import {reviewHeld} from '../src/phase25/observation-review.mjs';
test('v3 compares owner archive editions only for two active same-day indices',()=>{
 const rows=Array.from({length:1250},(_,i)=>({date:date(i),close:2000+i/10}));
 const items=new Map(['sp500','us10y'].map(id=>[id,{...fixture(id),rows:rows.map(r=>({date:r.date,value:r.close}))}]));
 const market={indices:new Map([['NDX',rows],['SPX',rows]]),items,model:'consensus'};
 const vix={...fixture('vix'),private:true,modelEligible:false,estimated:true,lastAsOf:date(1249),
  rows:[1248,1249].map(i=>({date:date(i),source:'stored',value:i,sourcePublishedOn:date(i+1)}))};
 const archive={items:new Map([['vix',vix],['sp500',fixture('sp500')]])};
 const added=[{id:'vix',source:'other',date:date(1248)}];
 const coverage=readiness(market,archive,[{symbol:'NDX',date:date(1249),added},{symbol:'SPX',date:date(1248),added}],[]);
 assert.deepEqual(coverage.map(r=>r.personal),[1,0]);
 const review=()=>reviewHeld([],archive,coverage);
 const result=review();
 assert.deepEqual(result.map(r=>[r.id,r.source,r.classification,r.movement]),[['vix','stored','추정','상승']]);
 assert.ok(result[0].issues.includes('지수 기준일 이후 발표'));
 assert.equal(result[0].issues.filter(s=>/과거 .*구간 중 관측 쌍/.test(s)).length,2);
 assert.equal('value' in result[0].latest,false);
 vix.rows[0].estimated=false;
 assert.equal(review()[0].movement,null);
 vix.rows[0].estimated=true;
 vix.rows[1].provisional=true;
 assert.equal(review()[0].movement,null);
 for(const change of [{symbol:'NDX'},{date:date(1248)},{used:0},{selected:false}]){
  assert.deepEqual(reviewHeld([],archive,[coverage[0],{...coverage[1],...change}]),[]);
 }
 const fallback=readiness({...market,model:'median'},archive,null,[],null,()=>assert.fail('fallback'));
 assert.deepEqual(reviewHeld([],archive,fallback),[]);
});

test('owner date checks distinguish late releases from matched dates without reading levels',()=>{
 const item={estimated:false,private:true,rows:[0,1,2].map(i=>({
  date:date(i),source:'test',sourcePublishedOn:date(i+1),
  get value(){throw Error('must not read levels');}
 }))};
 const check=()=>archiveWindows(item,'일간',[{end:date(2)},{end:date(1)},{end:date(9)}],date(10));
 assert.deepEqual(check(),{observed:2,published:1,undated:0,late:1,current:null,cadence:'일간',total:3,minimum:10});
 item.rows[1].verifiedAvailableAt=date(3)+'T00:00:00Z';
 assert.equal(check().published,0);
 delete item.rows[1].verifiedAvailableAt;
 delete item.rows[1].sourcePublishedOn;
 item.rows[1].collectedAt=date(1)+'T00:00:00Z';
 assert.equal(check().published,0);
 assert.equal(check().undated,2);
 item.rows[1].estimated=true;
 assert.equal(check().observed,0);
 item.rows[1].estimated=false;
 item.rows[1].breakBefore=true;
 assert.equal(check().observed,1);
 item.rows.push(item.rows[0]);
 assert.equal(check(),null);
});

test('confirmed H.4.1 Wednesday balances are usable only after the release close',async()=>{
 const {heldTimeline,releaseReference}=await import('../src/phase25/observation-review.mjs');
 const source='Federal Reserve Board';
 const prices=['2026-12-22','2026-12-23','2026-12-24','2026-12-28','2026-12-29'].map((date,i)=>({date,close:100+i}));
 const indices=new Map([['NDX',prices],['SPX',prices]]);
 for(const id of ['bank_reserves','tga','fed_assets','fed_treasuries']){
  const item={...fixture(id),modelEligible:true};
  const rows=Array.from({length:14},(_,i)=>{
   const date=new Date(Date.UTC(2026,11,23-7*(13-i))).toISOString().slice(0,10);
   const availableOn=i===13?'2026-12-28':i===12?'2026-12-17':date;
   return {source,date,availableOn,sourcePublishedOn:availableOn,value:i};
  });
  item.rows=rows;
  const cases=rows.slice(1,11).map(r=>({end:r.date}));
  const check=end=>archiveWindows(item,'주간',cases,end);
  assert.equal(check('2026-12-28').current.through,'2026-12-16');
  const now=check('2026-12-29');
  assert.equal(now.total,cases.length);
  assert.equal(now.published,cases.length);
  assert.deepEqual(now.current,{from:'2026-12-16',through:'2026-12-23',published:'2026-12-28',source,kind:'보고'});
  const score=end=>weigh(new Map([[id,item]]),cases,end,true).used[0].date;
  assert.equal(score('2026-12-28'),'2026-12-16');
  assert.equal(score('2026-12-29'),'2026-12-23');
  const latest={period:'2026-12-23',published:'2026-12-28'};
  const release=releaseReference(id,source,latest);
  assert.equal(release.url,'https://www.federalreserve.gov/releases/h41/20261228/');
  const match=()=>heldTimeline([{id,source,latest,release,issues:[]}],new Map([[id,item]]),indices).entries[0].match;
  assert.equal(match().date,'2026-12-29');
  latest.published='2026-12-24';
  assert.equal(match(),null);
  assert.equal(releaseReference(id,'other',latest),null);
 }
});

test('the restored cadence governs only private date comparisons, without filling skipped periods',()=>{
 const item={id:'margin_debt',private:true,modelEligible:false,estimated:true,cadence:'분기',
  binding:{route:'private-research-reference-existing',source:'Federal Reserve Board'},
  rows:['2026-06-30','2026-09-30'].map(date=>({date,sourcePublishedOn:'2026-12-10'}))};
 const check=()=>archiveWindows(item,'월간',[{end:'2026-12-15'}],'2026-12-29');
 assert.equal(check().published,1);
 assert.equal(check().current.kind,'추정');
 assert.equal(trackerDefinitions.find(d=>d.id===item.id).cadence,'월간');
 item.rows[0].date='2026-03-31';
 assert.equal(check().observed,0);
 item.rows[0].date='2026-06-30';
 item.private=false;
 assert.equal(check().observed,0);
 item.private=true;
 item.cadence='월간';
 item.rows[1].date='2026-11-30';
 item.rows[0].date='2026-09-30';
 assert.equal(check().observed,0);
 item.rows[0].date='2026-10-31';
 assert.equal(check().published,1);
 item.rows[0].basis='other';
 assert.equal(check().observed,0);
});

test('CDX calendar pairs require the same contract and quote model on both dates',()=>{
 const item={id:'cdx_hy',private:true,modelEligible:false,estimated:true,cadence:'일간',
  binding:{route:'private-research-reference-existing',source:'Open-Sourced Rates Observatory, irates.today'},
  rows:[0,1].map(i=>({date:date(i),expiration:'2031-03-20',quoteModel:'price',
   source:'Open-Sourced Rates Observatory, irates.today',sourceUrl:'https://irates.today/cds_series.json',printCount:7}))};
 const check=()=>archiveWindows(item,'확인 필요',[{end:date(2)}],date(3));
 assert.equal(check().undated,1);
 item.rows[0].expiration='2030-12-20';
 assert.equal(check().observed,0);
 item.rows[0].expiration=item.rows[1].expiration;
 item.rows[0].quoteModel='field';
 assert.equal(check().observed,0);
 item.rows[0].quoteModel='price';
 item.rows[0].sourceUrl='https://irates.today/credit.html';
 assert.equal(check().observed,0);
});

test('inflation comparison requires both prior-year denominators available by the close',()=>{
 const rows=['2025-10','2025-11','2026-10','2026-11'].map(month=>({
  date:month+'-01',source:'BLS',sourcePublishedOn:month+'-10',get value(){throw Error('level read');}
 }));
 const item={id:'cpi_core',private:true,estimated:false,valueBasis:'monthly-index-level',rows};
 const check=()=>archiveWindows(item,'월간',[{end:'2026-12-01'}],'2026-12-29');
 rows[0].sourcePublishedOn='2026-12-15';
 assert.equal(check().late,1);
 assert.equal(check().current.published,'2026-12-15');
 delete rows[0].sourcePublishedOn;
 assert.equal(check().undated,1);
 assert.equal(check().current,null);
 rows[0].provisional=true;
 assert.equal(check().observed,0);
 rows.shift();
 assert.equal(check().observed,0);
});

test('H.6 pairs use one release after its day and respect the July definition boundary',()=>{
 const rows=['2026-06','2026-07','2026-08'].map(m=>({date:m+'-01',releaseDate:'2026-09-22',
  source:'Federal Reserve Board H.6',get value(){throw Error('metadata only');}}));
 const item={id:'m2',rows,estimated:false};
 const run=()=>archiveWindows(item,'월간',[{end:'2026-09-22'}],'2026-09-23');
 assert.equal(run().late,1);
 assert.equal(run().current.through,'2026-08-01');
 rows[1].sourceUrl='https://www.federalreserve.gov/releases/h6/20260825/';
 assert.equal(run().current,null);
 rows[1].sourceUrl='https://www.federalreserve.gov/releases/h6/20260922/';
 assert.equal(run().current.through,'2026-08-01');
 rows[1].sourcePublishedOn='2026-08-25';
 assert.equal(run().current,null);
 delete rows[1].sourcePublishedOn;
 delete rows[1].sourceUrl;
 rows[1].releaseDate='2026-08-25';
 assert.equal(run().current,null);
 rows[0].releaseDate='2026-08-25';
 assert.equal(run().current,null);
});

test('a verified FOMC decision is available only from its effective date',()=>{
 const source='Federal Reserve Board';
 const rows=['2026-09-17','2026-12-10'].map(date=>({source,date,effectiveDate:date,sourcePublishedOn:date}));
 rows[1].sourcePublishedOn='2026-12-09';
 const item={id:'fed_target_range',rows,estimated:false};
 const run=()=>archiveWindows(item,'비정기',[{end:'2026-12-09'}],'2026-12-10');
 assert.equal(run().observed,0);
 assert.equal(run().current.through,'2026-12-10');
 rows[1].sourcePublishedOn='2026-12-08';
 assert.equal(run().current,null);
 rows[1].sourcePublishedOn='2026-12-09';
 delete rows[1].effectiveDate;
 assert.equal(run().current,null);
});

test('ongoing rate regime uses all exact report days, independently of ten-day policy windows',async()=>{
 const {rateContext}=await import('../src/phase25/tracker-readiness.mjs');
 const daily=Array.from({length:12},(_,i)=>({date:date(i),value:{lower:4,upper:5}}));
 const items=new Map(['sofr','us2y'].map((id,i)=>[id,{unit:'%',estimated:false,rows:daily.map(({date})=>({
  date,source:i?'U.S. Department of the Treasury':'Federal Reserve Bank of New York',value:i?4.25:4.5}))}]));
 const ten={unit:'%',estimated:false,binding:{route:'market-trends',symbol:'^TNX'},rows:daily.map(({date})=>({date,value:4}))};
 const indices=new Map(['NDX','SPX'].map(id=>[id,daily.map(({date},i)=>({date,close:100+i}))]));
 const read=()=>rateContext(items,daily,date(0),null,ten,indices);
 assert.equal(read().curve.both,12);
 assert.equal(read().equity.bothUp,11);
 indices.get('NDX')[1].provisional=true;
 assert.equal(read().equity,undefined);
 ten.rows.pop();
 assert.equal(read().curve.missing,1);
 ten.rows[0].estimated=true;
 assert.equal(read().curve,undefined);
 assert.equal(read().bands[0].inside,12);
 items.get('sofr').rows[1].unit='bp';
 assert.equal(read(),null);
});

test('목표금리 효력일의 수준이 맞아도 조기 변경·일시 변경·변동폭 불일치는 보류한다',async()=>{
 const {pairedHistory}=await import('../src/phase25/tracker-readiness.mjs');
 const dailyPair=[4,4,4,4.25,4.25].map((lower,i)=>({date:date(i),value:{lower,upper:lower+.25}}));
 const event={date:date(3),value:{...dailyPair[3].value},changeBp:25};
 const read=()=>pairedHistory({id:'fed_target_range',asOf:date(4)},{paired:true,dailyPair},[event]);
 assert.equal(read().changes.length,1);
 dailyPair[2].value=dailyPair[3].value;
 assert.equal(read(),null);
 dailyPair[2].value=dailyPair[0].value;
 dailyPair[1].value=dailyPair[3].value;
 assert.equal(read(),null);
 dailyPair[1].value=dailyPair[0].value;
 event.changeBp=-25;
 assert.equal(read(),null);
});

test('주간 평균의 원천 코드·중복 날짜를 방향 집계 전에 확인한다',async()=>{
 const {weeklyContext}=await import('../src/phase25/tracker-readiness.mjs');
 const rows=['2026-12-02','2026-12-09','2026-12-16'].map((date,i)=>({date,value:100+i,source:'Federal Reserve Board'}));
 const item={id:'tga',rows,unit:'USD 백만',estimated:false};
 const weekly=rows.map(r=>({asOf:r.date,value:r.value+1,file:'WTREGEN.csv'}));
 let calls=0;
 const run=()=>weeklyContext(item,{id:'tga',unit:item.unit,asOf:rows[2].date,weekly},()=>calls++);
 weekly[2].file='WRESBAL.csv';
 assert.equal(run(),null);
 weekly[2].file='WTREGEN.csv';
 weekly.push(weekly[2]);
 assert.equal(run(),null);
 assert.equal(calls,0);
 weekly.pop();
 assert.equal(run().aligned,2);
});

test('published pairs keep the original receipt cutoff separate from the release calendar',()=>{
 const rows=[22,23,24].map(d=>({date:'2026-12-'+d,source:'archive',sourcePublishedOn:'2026-12-'+d,
  collectedAt:'2026-12-'+d+'T17:00:00Z'}));
 const check=()=>archiveWindows({rows,estimated:false},'일간',[{end:'2026-12-23'},{end:'2026-12-24'}],'2026-12-28');
 rows[2].collectedAt='2026-12-24T18:00:00.001Z';
 assert.deepEqual(check().receipts,{byClose:1,afterClose:1,unknown:0});
 assert.equal(check().current.receipt,'byClose');
 rows[2].collectedAt='2026-12-29T01:00:00Z';
 assert.equal(check().current.receipt,'afterClose');
 delete rows[0].collectedAt;
 assert.deepEqual(check().receipts,{byClose:0,afterClose:1,unknown:1});
 assert.equal(check().published,2);
 delete rows[2].sourcePublishedOn;
 assert.equal(check().current.through,'2026-12-23');
});
