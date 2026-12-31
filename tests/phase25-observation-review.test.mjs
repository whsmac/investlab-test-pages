import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewHeld} from '../src/phase25/observation-review.mjs';
const entry={id:'x',label:'테스트',classification:'보고',source:'example',usage:'양쪽 보류'};
const groups=[{entries:[entry]},{entries:[entry]}];
function review(rows,extra={},session=groups){
 return reviewHeld(session,{items:new Map([['x',{private:true,rows,...extra}]])});
}
test('monthly publication stays separate from UTC collection and observation',()=>{
 const [r]=review([{date:'2026-10-01'},{date:'2026-11-01',releaseDate:'2026-12-22',
  collectedAt:'2026-12-28T22:31:00Z',retrievedOn:'2026-12-29',value:123456,version:'secret'}],{datePrecision:'month'});
 assert.deepEqual(r.latest,{period:'2026-11',published:'2026-12-22',collectedUtc:'2026-12-28',retrieved:'2026-12-29'});
 assert.deepEqual(r.issues,['조회 전용']);
 assert.doesNotMatch(JSON.stringify(r),/123456|secret/);
});
test('missing timestamp, broken history and no observations remain distinct',()=>{
 const [r]=review([{date:'2026-12-23'},{date:'2026-12-24',collectedAt:'2026-12-28T01:00:00Z',breakBefore:true}]);
 assert.equal(r.latest.published,null);
 assert.deepEqual(r.issues,['이력 단절','발표일 미확인','조회 전용']);
 assert.deepEqual(review([])[0].issues,['관측 없음','조회 전용']);
 assert.deepEqual(review([],{},[groups[0],{entries:[{...entry,usage:'개인 비교 전용'}]}]),[]);
 assert.deepEqual(reviewHeld([],null),[]);
});
import {releaseReference} from '../src/phase25/observation-review.mjs';
test('release dates never backfill a vintage and policy announcement can precede effective day',()=>{
 const source='U.S. Bureau of Labor Statistics',latest={period:'2026-11',published:null};
 for(const id of ['cpi_headline','cpi_core','ppi_headline','ppi_core']){
  const ref=releaseReference(id,source,latest);
  assert.equal(ref.date,id.startsWith('cpi')?'2026-12-10':'2026-12-15');
  assert.equal(ref.state,'저장판 발표일 미확인');
  assert.equal(latest.published,null);
  assert.equal(releaseReference(id,'other',latest),null);
  assert.equal(releaseReference(id,source,{period:'2026-10'}),null);
  assert.equal(releaseReference(id,source,{...latest,published:'2026-12-20'}).state,'발표일 불일치');
 }
 const policy=releaseReference('fed_target_range','Federal Reserve Board',{period:'2026-12-10'});
 assert.equal(policy.date,'2026-12-09');
 assert.match(policy.kind,/효력일/);
});

import {eventAdjustment,releaseSessions} from '../src/phase25/release-calendar.mjs';
test('v14 counts sessions once and defers the late H.4.1 release',()=>{
 const rows=[9,10,14,15,22,23,24,28].map((d,i)=>({date:'2026-12-'+String(d).padStart(2,'0'),close:100+i}));
 const study=eventAdjustment(rows,[-1,1]);
 assert.deepEqual(study.factors,[.75,1]);
 assert.equal(study.sessions[0].events[0].ids.length,2);
 assert.deepEqual(study.sessions.at(-1).events.flatMap(e=>e.ids),['sofr']);
 rows.push({date:'2026-12-29',close:104});
 assert.deepEqual(releaseSessions(rows).at(-1).events.flatMap(e=>e.ids),['fed_assets','fed_treasuries']);
 assert.equal(eventAdjustment(rows.slice(-3),[1]),null);
});
test('owner review shows only stored direction and respects discontinuities',()=>{
 const rows=[{date:'2026-12-23',value:123456},{date:'2026-12-24',value:123457}];
 const [entry]=review(rows);
 assert.equal(entry.movement,'상승');
 assert.doesNotMatch(JSON.stringify(entry),/123456|123457/);
 rows[1].breakBefore=true;
 assert.equal(review(rows)[0].movement,null);
});

test('v20 review of public omissions does not require an expired personal scenario',()=>{
 const archive={items:new Map([['x',{private:true,rows:[]} ]])};
 const a={date:'2027-01-05',version:'v20',used:5,entries:[{...entry,role:'제외'}]};
 assert.equal(reviewHeld([],archive,[a,a]).length,1);
 assert.equal(reviewHeld([],archive,[a,{...a,date:'2027-01-06'}]).length,0);
 assert.equal(reviewHeld([],archive,[a,{...a,entries:[{...entry,role:'모델 입력'}]}]).length,0);
});

test('owner trend uses consecutive periods only and omits raw levels',async()=>{
 const {storedTrend}=await import('../src/phase25/observation-review.mjs');
 const rows=[0,3,1,1].map((v,i)=>({date:'2026-'+String(i+8).padStart(2,'0')+'-01',value:345678+v,source:'test'}));
 const result=storedTrend('cpi_core',{rows});
 assert.deepEqual(result,{from:'2026-08',through:'2026-11',step:3,unit:'개월',direction:'상승',up:1,flat:1,down:1});
 assert.equal(storedTrend('fed_target_range',{rows}),null);
 assert.equal(storedTrend('ppi_core',{rows,archiveCoverage:{complete:false}}),null);
 rows[1].breakBefore=true;
 assert.equal(storedTrend('cpi_core',{rows}),null);
 rows[1].breakBefore=false;rows[0].date='2026-06-01';
 assert.equal(storedTrend('m2',{rows}),null);
});

test('inflation direction separates seasonally adjusted levels and blocks broken windows',async()=>{
 const {inflationDirection}=await import('../src/phase25/observation-review.mjs');
 const rows=Array.from({length:14},(_,i)=>({date:new Date(Date.UTC(2025,i,1)).toISOString().slice(0,10),value:200+i,source:'test'}));
 const item={valueBasis:'monthly-index-level',rows,seasonallyAdjustedRows:rows.map((r,i)=>({...r,value:200+i*i}))};
 const run=()=>inflationDirection('cpi_core',item);
 assert.equal(run().yoy,'하락');
 assert.equal(run().mom,'상승');
 rows[1].breakBefore=true;
 assert.equal(run().yoy,null);
 assert.equal(run().annual,'상승');
 for(const flag of [{footnotes:[{code:'P'}]},{estimated:true},{provisional:true},{forecast:true},{state:'revision'},{state:'single'}]){
  const last=item.seasonallyAdjustedRows.at(-1);
  item.seasonallyAdjustedRows[13]={...last,...flag};
  assert.equal(run().mom,null);
  assert.equal(run().annual,null);
  item.seasonallyAdjustedRows[13]=last;
 }
 item.seasonallyAdjustedRows.pop();
 assert.equal(run(),null);
});

test('NY Fed operations distinguish reported zeroes and dates with missing values',async()=>{
 const {operationContext}=await import('../src/phase25/observation-review.mjs');
 const ids=['on_rrp','srf','sofr'],held=ids.map(id=>({id}));
 const items=new Map(ids.map((id,i)=>[id,{unit:i===2?'%':'USD 백만',estimated:false,
  rows:[0,1,2].map(n=>({date:'2026-12-0'+(n+1),value:n,source:'Federal Reserve Bank of New York'}))}]));
 items.get('srf').rows.pop();
 const r=operationContext(items,held);
 assert.equal(r.common,2);
 assert.equal(r.zero,1);
 assert.equal(r.both,1);
 assert.equal(r.missing,1);
 assert.equal(operationContext(items,held.slice(1)),null);
});

test('1.5 preparation records cannot supply observations or rewrite prior results',async()=>{
 const {prepareDailyPrecheck}=await import('../src/market/phase15-daily-precheck.mjs');
 const {parseIntakeAuditPreview}=await import('../src/market/phase15-intake-audit-preview.mjs');
 const {default:publicResearch}=await import('../src/phase25/reviewed-notes.mjs');
 const preparedAt='2026-12-29T16:04:58.881Z',now=Date.parse(preparedAt);
 const raw=prepareDailyPrecheck({preparedAt,publicResearch});
 const view=parseIntakeAuditPreview(raw,now);
 assert.equal(view.precheck.items.size,47);
 assert.equal(view.researchOnly,true);
 assert.equal([...view.items.values()].flat().length,0);
 raw.items[0].previousRecorded=null;
 assert.throws(()=>parseIntakeAuditPreview(raw,now));
});

test('owner calendar keeps weekend gaps, dated releases and after-close boundaries separate',async()=>{
 const {heldTimeline}=await import('../src/phase25/observation-review.mjs');
 const rows=['2026-12-23','2026-12-24','2026-12-28'].map((date,i)=>({date,close:100+i}));
 const keys=new Map([['NDX',rows],['SPX',rows]]);
 const held=['fed_assets','btc','sofr'].map((id,i)=>({id,issues:[],latest:{period:['2026-12-23','2026-12-27','2026-12-24'][i]},
  release:id==='btc'?null:{date:'2026-12-28'}}));
 const items=new Map([['sofr',{rows:[{date:'2026-12-24',collectedAt:'2026-12-28T00:00:00Z'}]}]]);
 const [fed,btc,sofr]=heldTimeline(held,items,keys).entries;
 assert.equal(fed.match,null);
 assert.equal(btc.match,null);
 assert.equal(sofr.publications,0);
 assert.equal(sofr.match.date,'2026-12-28');
 rows.push({date:'2026-12-29',close:103});
 assert.equal(heldTimeline(held,items,keys).entries[0].match.date,'2026-12-29');
 assert.equal(heldTimeline(held,items,new Map([...keys,['SPX',rows.slice(0,-1)]])),null);
});

test('v41 compares like monthly rates only and v42 stops at missing operation days',async()=>{
 const {inflationPairs,operationContext}=await import('../src/phase25/observation-review.mjs');
 const pair=['headline','core'].map((key,i)=>({id:'ppi_'+key,source:'BLS',issues:i?['대안 정의']:[],
  inflation:{period:'2026-11',basis:'비조정',mom:i?'상승':'하락',annual:'상승',yoy:null}}));
 const [r]=inflationPairs(pair);
 assert.equal(r.alternative,true);
 assert.equal(r.yoy,'보류');
 assert.equal(r.mom,'방향 차이');
 assert.equal(r.annual,'동반 상승');
 pair[0].inflation.period='2026-10';
 assert.deepEqual(inflationPairs(pair),[]);
 const ids=['on_rrp','srf','sofr'];
 const items=new Map(ids.map((id,i)=>[id,{unit:i===2?'%':'USD 백만',estimated:false,
  rows:[1,2,3,4].map(n=>({date:'2026-12-0'+n,value:n,source:'Federal Reserve Bank of New York'}))}]));
 items.get('on_rrp').rows.splice(2,1);
 const result=operationContext(items,ids.map(id=>({id})));
 assert.deepEqual(result.byOperation[3],{up:1,down:0,flat:0});
});

test('funding comparisons require all four reports and contiguous index dates',async()=>{
 const {fundingReview}=await import('../src/phase25/funding-review.mjs');
 const held=['sofr','us2y','on_rrp','srf'].map(id=>({id,classification:'보고',
  source:id==='us2y'?'U.S. Department of the Treasury':'Federal Reserve Bank of New York'}));
 const dates=['2026-12-21','2026-12-22','2026-12-23'];
 const items=new Map(held.map(({id,source},i)=>[id,{unit:i<2?'%':'USD 백만',estimated:false,
  rows:dates.map((date,j)=>({date,source,value:i===3?0:1+j}))}]));
 const market={asOf:dates[2],prices:new Map(dates.map((d,i)=>[d,{block:1,previous:dates[i-1],ndx:1+i,spx:2+i}]))};
 const run=()=>fundingReview(held,items,market);
 const middle=items.get('sofr').rows[1];
 middle.provisional=true;
 assert.equal(run(),null);
 delete middle.provisional;
 middle.unit='bp';
 assert.equal(run(),null);
 delete middle.unit;
 assert.equal(run().operations[1].up,2);
 assert.equal(run().groups[0].up,2);
 market.prices.get(dates[2]).block++;
 assert.equal(run().count,1);
 items.get('srf').rows.splice(1,1);
 assert.equal(run(),null);
});

test('owner receipt and publication timestamps cross UTC days independently',()=>{
 const [r]=review([{date:'2026-12-27',publishedAt:'2026-12-27T22:30:00-05:00',collectedAt:'2026-12-29T02:00:00+09:00'}]);
 assert.equal(r.latest.published,'2026-12-28');
 assert.equal(r.latest.collectedUtc,'2026-12-28');
});

test('owner movement does not compare nonconsecutive months or different underlying definitions',()=>{
 const rows=['2026-07-01','2026-09-01'].map((date,i)=>({date,value:10+i,source:'test'}));
 const read=()=>review(rows,{cadence:'월간',datePrecision:'month'})[0];
 assert.equal(read().movement,null);
 assert.ok(read().issues.some(s=>s.includes('계약 기준')));
 rows[0].date='2026-08-01';
 assert.equal(read().movement,'상승');
 rows[0].basis='other';
 assert.equal(read().movement,null);
});

test('private CDX summary excludes screen reports and rejects ambiguous archive days',async()=>{
 const {creditEditionSummary}=await import('../src/phase25/observation-status.mjs');
 const rows=['2026-09-18','2026-09-21'].map((date,i)=>({date,estimated:true,printCount:6,
  source:'Open-Sourced Rates Observatory, irates.today',sourceUrl:'https://irates.today/cds_series.json',
  expiration:i?'2031-12-20':'2031-06-20',quoteModel:'price',get value(){throw Error('price read');}}));
 rows.push({date:'2026-09-22',sourceUrl:'https://irates.today/credit.html',sourcePublishedOn:'2026-09-22'});
 const item={id:'cdx_hy',private:true,curatedReport:true,modelEligible:false,unit:'bp',rows};
 assert.match(creditEditionSummary(item),/09-21 .*가격 환산 등가 스프레드 추정 2일 · 만기 전환 1회 · 발표일 미확인 2일/);
 assert.equal(creditEditionSummary({...item,private:false}),null);
 assert.equal(creditEditionSummary({...item,id:'cdx_ig'}),null);
 rows[1].date=rows[0].date;
 assert.equal(creditEditionSummary(item),null);
});

test('owner CPI reconciliation uses exact prior-year endpoints and withholds pending editions',async()=>{
 const {inflationEditions}=await import('../src/phase25/inflation-editions.mjs');
 const source='U.S. Bureau of Labor Statistics';
 const rows=[{date:'2023-12-01',value:100,source},{date:'2024-12-01',value:102.91,source}];
 const item={id:'cpi_headline',private:true,estimated:false,modelEligible:false,valueBasis:'monthly-index-level',rows};
 assert.equal(inflationEditions(item).matched,1);
 assert.ok(!JSON.stringify(inflationEditions(item)).includes('102.91'));
 rows[1].value=104;
 assert.deepEqual(inflationEditions(item).differences,['2024-12']);
 rows[0].footnotes=[{code:'P'}];
 assert.equal(inflationEditions(item).pending,1);
 assert.deepEqual(inflationEditions(item).differences,[]);
 rows[0].date='2023-11-01';
 assert.equal(inflationEditions(item).pending,0);
 assert.equal(inflationEditions({...item,private:false}),null);
 rows.push(rows[0]);
 assert.equal(inflationEditions(item),null);
});

test('core PPI differences link to that month’s bulletin, keeping release dates separate',async()=>{
 const {inflationEditions}=await import('../src/phase25/inflation-editions.mjs');
 const rows=['2025-04-01','2026-04-01'].map(date=>({date,value:100,
  source:'U.S. Bureau of Labor Statistics',sourcePublishedOn:'2026-12-15'}));
 const item={id:'ppi_core',private:true,modelEligible:false,estimated:false,valueBasis:'monthly-index-level',rows};
 assert.deepEqual(inflationEditions(item).evidence,[{month:'2026-04',
  url:'https://www.bls.gov/news.release/archives/ppi_05132026.htm',label:'BLS 2026-05-13 발표판',archiveDate:'2026-12-15'}]);
 rows[0].sourcePublishedOn='2025-05-15';
 assert.equal(inflationEditions(item).evidence[0].archiveDate,null);
});

test('owner rate overlap never substitutes a proxy, a pending observation or a collection day',async()=>{
 const {rateEditions}=await import('../src/phase25/rate-editions.mjs');
 const source='Federal Reserve Bank of New York';
 const rows=[{source,date:'2026-12-24',value:4.22,collectedAt:'2026-12-28T10:00:00Z'}];
 const item={id:'sofr',private:true,estimated:false,modelEligible:false,unit:'%',rows};
 const r=rateEditions(item);
 assert.equal(r.matched,1);
 assert.equal(r.undated,1);
 assert.ok(r.missing.includes('2026-12-28'));
 assert.equal(rateEditions({...item,private:false}),null);
 rows[0].provisional=true;
 assert.equal(rateEditions(item).matched,0);
 const operation={source,date:'2026-12-28',get value(){throw Error('different definition');}};
 for(const id of ['on_rrp','srf']){
  const x=rateEditions({...item,id,unit:'USD 백만',rows:[operation]});
  assert.equal(x.overlap,1);
  assert.equal(x.matched,0);
  assert.ok(x.basis);
 }
});

test('Board comparison distinguishes weekly averages and checks the actual H.6 release',async()=>{
 const {rateEditions}=await import('../src/phase25/rate-editions.mjs');
 const row={date:'2026-12-23',sourcePublishedOn:'2026-12-28',source:'Federal Reserve Board',
  sourceUrl:'https://www.federalreserve.gov/releases/h41/20261228/',value:2950373};
 const item={id:'bank_reserves',private:true,modelEligible:false,estimated:false,unit:'USD 백만',rows:[row]};
 assert.deepEqual(rateEditions(item).averageDates,[row.date]);
 row.value=3006153;
 assert.equal(rateEditions(item).matched,1);
 row.sourcePublishedOn='2026-12-24';
 assert.equal(rateEditions(item).matched,0);
 const money={...item,id:'m2',unit:'USD 십억',sourcePublishedOn:'2026-12-22',rows:[{
  date:'2026-04-01',source:'Federal Reserve Board H.6',releaseDate:'2026-12-22',
  sourceUrl:'https://www.federalreserve.gov/releases/h6/20261222/',value:22728}]};
 assert.equal(rateEditions(money).matched,1);
 money.rows[0].sourceUrl=row.sourceUrl;
 assert.equal(rateEditions(money).matched,0);
});

test('FOMC endpoint checks both bounds, not just the upper limit',async()=>{
 const {endpointReview}=await import('../src/phase25/rate-editions.mjs');
 const row={date:'2026-12-10',effectiveDate:'2026-12-10',source:'Federal Reserve Board',value:{lower:4,upper:4.25}};
 const item={id:'fed_target_range',private:true,modelEligible:false,estimated:false,unit:'%',rows:[row]};
 assert.match(endpointReview(item),/상·하한 일치/);
 row.value.lower=3.75;
 assert.match(endpointReview(item),/불일치/);
 assert.equal(endpointReview({...item,private:false}),null);
});

test('H.4.1 reporting adds balances without new sessions or changes to forecast ids',async()=>{
 const {reportingCalendar}=await import('../src/phase25/receipt-calendar.mjs');
 const {extendedCalendar,releaseSessions}=await import('../src/phase25/release-calendar.mjs');
 const rows=['2026-12-28','2026-12-29'].map((date,i)=>({date,close:100+i}));
 const sessions=releaseSessions(rows,20,reportingCalendar);
 const events=sessions.find(s=>s.date==='2026-12-29').events;
 assert.equal(events.length,1);
 assert.deepEqual(events[0].ids,['fed_assets','fed_treasuries','bank_reserves','tga']);
 assert.equal(events[0].period,'2026-12-23');
 assert.deepEqual(releaseSessions(rows,20,extendedCalendar).at(-1).events[0].ids,['fed_assets','fed_treasuries']);
});

test('weekly balances reject averages, changed units and missing weeks without disclosing levels',async()=>{
 const {storedTrend}=await import('../src/phase25/observation-review.mjs');
 const id='tga',rows=['11-25','12-02','12-09','12-16','12-23'].map((date,i)=>({
  date:'2026-'+date,source:'Federal Reserve Board',unit:'USD 백만',value:872521+i
 }));
 const item={id,rows,private:true,modelEligible:false,estimated:false,cadence:'주간'};
 const trend=storedTrend(id,item);
 assert.deepEqual(trend,{from:'2026-11-25',through:'2026-12-23',direction:'상승',unit:'주',step:4,up:4,down:0,flat:0});
 rows[4].value=900374;
 const [r]=reviewHeld([{entries:[{...entry,id}]}],{items:new Map([[id,item]])});
 assert.equal(r.trend,null);
 assert.equal(r.movement,null);
 rows[4].value=872525;
 rows[1].unit='USD';
 assert.equal(storedTrend(id,item),null);
 rows[1].unit='USD 백만';
 rows[0].date='2026-11-18';
 assert.equal(storedTrend(id,item),null);
});

test('Z.1 trend requires four consecutive quarters from a single published edition',async()=>{
 const {storedTrend}=await import('../src/phase25/observation-review.mjs');
 const {Z1_MARGIN_SOURCE}=await import('../src/market/phase15-z1-margin-policy.mjs');
 const rows=['2025-09-30','2025-12-31','2026-03-31','2026-06-30','2026-09-30'].map((date,i)=>({
  date,value:100+i,source:'Federal Reserve Board',sourceUrl:Z1_MARGIN_SOURCE,sourcePublishedOn:'2026-12-10'
 }));
 const item={id:'margin_debt',private:true,modelEligible:false,unit:'USD 백만',estimated:true,rows};
 assert.equal(storedTrend(item.id,item).unit,'분기');
 rows[0].sourcePublishedOn='2025-12-10';
 assert.equal(storedTrend(item.id,item),null);
 rows[0].sourcePublishedOn='2026-12-10';
 rows[2].provisional=true;
 assert.equal(storedTrend(item.id,item),null);
});

import {collectionLabel} from '../src/phase25/observation-review.mjs';

test('1.5 receipt days roll over in Korea without inferring a publication or exposing private values',()=>{
 const row={date:'2026-12-24',collectedAt:'2026-12-27T22:21:32.663Z',value:123456};
 const [r]=review([row]);
 assert.equal(r.latest.published,null);
 assert.equal(r.latest.collectedUtc,'2026-12-27');
 assert.equal(collectionLabel(r.latest),'수집 2026-12-28 KST');
 assert.doesNotMatch(JSON.stringify(r),/123456/);
 const [bad]=review([{...row,retrievedOn:'2026-12-27'}]);
 assert.ok(bad.issues.includes('보관 수집일과 한국 시각 불일치'));
 assert.equal(collectionLabel(bad.latest),'수집 2026-12-27 UTC');
 assert.equal(collectionLabel(review([{date:row.date,retrievedOn:row.date}])[0].latest),'');
});

test('held v3 receipt cutoff uses the NY close, including an early close, independently of publication',()=>{
 const date='2026-12-24';
 const coverage=['NDX','SPX'].map(symbol=>({symbol,version:'v3',date,selected:true,used:5,entries:[entry]}));
 const inspect=at=>reviewHeld([],{items:new Map([['x',{private:true,rows:[{date,releaseDate:date,collectedAt:at}]}]])},coverage)[0];
 const exact=inspect(date+'T18:00:00Z'),late=inspect('2026-12-25T03:00:00.001+09:00');
 assert.equal(collectionLabel(exact.latest),collectionLabel(late.latest));
 assert.ok(!exact.issues.includes('지수 기준일 마감 후 수집'));
 assert.ok(late.issues.includes('지수 기준일 마감 후 수집'));
 assert.ok(!late.issues.includes('지수 기준일 이후 발표'));
});
