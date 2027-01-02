import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compareReferences,cutoffCoverage,verifiedInputs,commonHistory,linkSupplement,trackerComparison,chartComparison,replay,visibleOn,followUp,datedReports,savedRateReceipts,checkReferencePoint,supplementalCheck} from '../scripts/phase25-replay.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';

test('replay uses disjoint mature windows, same samples and excludes future observations',()=>{
 const rows=Array.from({length:1020},(_,i)=>({date:new Date(Date.UTC(2023,0,1+i)).toISOString().slice(0,10),close:2000+i*.1}));
 const items=new Map(['sp500','us10y'].map(id=>[id,{...trackerDefinitions.find(d=>d.id===id),
  status:'정상',estimated:false,rows:rows.map(r=>({date:r.date,value:r.close,source:'fixture'}))}]));
 const a=replay(rows,items);
 assert.deepEqual(a.scores.map(s=>s.id),["consensus"]);
 assert.ok(a.windows.every(w=>w.predictions.length===1&&w.predictions[0].id==="consensus"));
 assert.equal(a.windows.length,25);
 assert.equal(a.indicators.length,47);
 for(const d of a.indicators){
  assert.equal(d.used,a.windows.filter(w=>w.predictions[0].inputs.includes(d.id)).length);
  assert.equal(d.used+Object.values(d.exclusions).reduce((sum,n)=>sum+n,0),25);
 }
 assert.ok(a.windows.every((w,i)=>!i||a.windows[i-1].through===w.asOf));
 assert.ok(a.scores.every(s=>s.n===25&&s.hits===25&&Number.isFinite(s.mapePct)));
 assert.ok(a.flatMapePct>0);
 rows.at(-1).close=1;
 items.get('sp500').rows.at(-1).value=NaN;
 const b=replay(rows,items);
 assert.deepEqual(a.windows.at(-1).predictions,b.windows.at(-1).predictions);
 assert.ok(b.scores.every(s=>s.hits===24));
});
test('insufficient history yields no artificial accuracy or baseline',()=>{
 const r=replay([],new Map());
 assert.equal(r.flatMapePct,null);
 assert.ok(r.scores.every(s=>!s.n&&s.mapePct===null));
});

test('v3 audit rejects shifted prices, overlapping cases and changed estimates',async()=>{
 const {verifyConsensusPath}=await import('../scripts/phase25-tracker-audit.mjs');
 const observations=Array.from({length:50},(_,i)=>({
  ticker:'NDX',date:new Date(Date.UTC(2026,0,i+1)).toISOString().slice(0,10),close:100
 }));
 const files=new Map([['market-index-benchmarks',{source:'Yahoo Finance',observations}]]);
 const selected={model:'consensus',actual:observations.slice(-20).map(r=>({...r})),
  cases:[{start:observations[0].date,end:observations[19].date,outcomeEnd:observations[29].date,
   historyPathPct:Array(20).fill(0),futurePathPct:Array(10).fill(0)}],
  coverage:{weights:[1],agreement:Array(10).fill(0)},
  estimates:Array.from({length:10},(_,i)=>({session:i+1,close:100}))};
 const check=()=>verifyConsensusPath('NDX',selected,files,observations.at(-1).date);
 assert.equal(check().forecastSessions,10);
 files.get('market-index-benchmarks').source='fixture';
 assert.throws(check,/지수 원행 확인 필요/);
 files.get('market-index-benchmarks').source='Yahoo Finance';
 observations[20].close=101;
 assert.throws(check,/과거 수익률/);
 observations[20].close=100;
 selected.estimates[2].close=102;
 assert.throws(check,/전망 불일치 D\+3/);
 selected.estimates[2].close=100;
 selected.cases.push(selected.cases[0]);
 selected.coverage.weights.push(1);
 assert.throws(check,/사례 중복/);
});

test('replay checks publication and verification at the New York close before exposing an observation',()=>{
 const asOf='2026-12-29';
 const visible=fields=>visibleOn({date:asOf,...fields},asOf);
 assert.equal(visible({}),true);
 assert.equal(visible({availableOn:'2026-12-30'}),false);
 assert.equal(visible({verifiedAvailableAt:'2026-12-29T20:30:00-05:00'}),false);
 assert.equal(visible({verifiedAvailableAt:'2026-12-30T07:00:00+09:00'}),false);
 assert.equal(visible({verifiedAvailableAt:'2026-12-30T06:00:00+09:00'}),true);
 assert.equal(visible({publishedAt:'2026-12-29T16:00:00.001-05:00'}),false);
 assert.equal(visibleOn({date:'2026-07-08',publishedAt:'2026-07-08T20:00:01Z'},'2026-07-08'),false);
 assert.equal(visibleOn({date:'2026-07-08',publishedAt:'2026-07-08T20:00:01Z'},'2026-07-09'),true);
 assert.equal(visible({publishedAt:'2026-12-29T23:10:00-05:00'}),false);
 assert.equal(visible({sourcePublishedOn:asOf,releaseDate:'2026-12-30'}),false);
});

test('1.5 reference alignment requires both exact index sessions and keeps later Treasury data separate',async()=>{
 const {referenceCoverage,previousSessions}=await import('../scripts/phase25-reference-coverage.mjs');
 const dates=['2026-12-23','2026-12-24','2026-12-25','2026-12-28','2026-12-29','2026-12-30'];
 const sessions=previousSessions(dates.map(date=>({date})));
 const cases=dates.slice(1,4).map(end=>({start:dates[0],end}));
 const rate=referenceCoverage('us2y',sessions,cases,'2026-12-29');
 assert.equal(rate.matchedPairs,1);
 assert.equal(rate.currentPair,true);
 assert.equal(rate.observations,748);
 assert.equal(referenceCoverage('us2y',sessions,cases,'2026-12-30').currentPair,false);
 assert.equal(referenceCoverage('us10y',sessions,cases,'2026-12-29'),null);
});

test('발표일 대조는 같은 관측 기간만 연결하고 장 마감 후에는 다음 종가를 기다린다',async()=>{
 const {releaseLookup}=await import('../scripts/phase25-reference-coverage.mjs');
 const rows=['2026-12-24','2026-12-28','2026-12-29'].map(date=>({date,close:100}));
 const lookup=releaseLookup(rows);
 assert.equal(lookup('sofr','2026-12-28'),null);
 assert.equal(lookup('sofr','2026-12-24').session,'2026-12-28');
 assert.equal(releaseLookup(rows.slice(0,2))('fed_assets','2026-12-23'),null);
 for(const id of ['fed_assets','fed_treasuries','bank_reserves','tga']){
  const event=lookup(id,'2026-12-23');
  assert.equal(event.published,'2026-12-28');
  assert.equal(event.session,'2026-12-29');
 }
});

test('CNN 마감일과 보도일을 구분하고 미보도·단절 구간을 건너뛰지 않는다',async()=>{
 const {referenceCoverage,previousSessions}=await import('../scripts/phase25-reference-coverage.mjs');
 const days=['2026-12-23','2026-12-24','2026-12-28','2026-12-29'];
 const sessions=previousSessions(days.map(date=>({date})));
 const check=(map,start,end)=>referenceCoverage('cnn_fear_greed',map,[{start,end}],end).reports;
 const r=check(sessions,days[0],days[3]);
 assert.equal(r.published,1);
 assert.equal(r.beforeDay,0);
 assert.equal(r.lagged,1);
 assert.deepEqual(r.current.map(p=>p.date),days.slice(1,3));
 assert.equal(check(sessions,days[1],days[3]).lagged,0);
 assert.equal(check(sessions,days[2],days[3]).published,0);
 const gap=previousSessions(['2026-06-03','2026-06-05','2026-06-08'].map(date=>({date})));
 assert.equal(check(gap,'2026-06-03','2026-06-08').published,0);
 const early=previousSessions(['2026-12-23','2026-12-24','2026-12-25'].map(date=>({date})));
 assert.deepEqual(check(early,'2026-12-23','2026-12-25').current,[]);
});

test('참고값 시점 표시는 같은 날의 시간 표기와 종가 이후 발표를 구분한다',async()=>{
 const {referenceTiming}=await import('../src/phase25/input-routes.mjs');
 const asOf='2026-12-29';
 assert.equal(referenceTiming({date:'2026-12-29T18:10:00+08:00'},asOf),'');
 assert.equal(referenceTiming({date:'2026-12-23',lateRelease:true},asOf),'기준 종가 이후 발표');
 assert.equal(referenceTiming({date:'2026-12-31',lateRelease:true},asOf),'기준일 이후');
 assert.equal(referenceTiming({date:'2027-01',lateRelease:true},asOf),'기준일 이후');
 assert.equal(referenceTiming({date:'2026-11',lateRelease:true},asOf),'기준 종가 이후 발표');
 assert.equal(referenceTiming(null,asOf),'');
});

test('BTC ETF 대조는 양일의 공란과 불일치 구간을 분리하며 일치나 순유입을 추정하지 않는다',async()=>{
 const {referenceCoverage,previousSessions}=await import('../scripts/phase25-reference-coverage.mjs');
 const dates=['2024-01-12','2024-01-15','2024-01-16','2026-09-16','2026-09-17','2026-12-23','2026-12-24','2026-12-28','2026-12-29'];
 const previous=previousSessions(dates.map(date=>({date})));
 const cases=[2,4,6,7,8].map(i=>({start:dates[i-1],end:dates[i]}));
 const at=date=>referenceCoverage('btc_etf',previous,cases,date);
 assert.equal(at('2026-12-28'),null);
 const audit=at('2026-12-29');
 assert.equal(audit.currentPair,undefined);
 assert.deepEqual(audit.windows.map(w=>w.status),['원표 공란','합계 불일치 구간','기록상 경고 없음 · 개별 값 미검증',
  'Farside 공란 · CoinBoss 미수록','Farside 공란 · CoinBoss 미수록']);
});

test('Lipper 주간 보고는 보도 당일과 후속 불일치를 분리하고 오래된 쌍을 재사용하지 않는다',async()=>{
 const {fundFlowAt}=await import('../src/phase25/fund-flow-reference.mjs');
 const {referenceCoverage}=await import('../scripts/phase25-reference-coverage.mjs');
 const before=fundFlowAt('2026-06-26'),after=fundFlowAt('2026-06-29');
 assert.equal(before.latest.date,'2026-06-17');
 assert.equal(before.change,50.94);
 assert.equal(after.change,null);
 assert.equal(after.prior.value,38.37);
 assert.equal(after.conflicts[0].value,37.63);
 assert.equal(fundFlowAt('2026-12-28').latest.date,'2026-12-16');
 assert.equal(fundFlowAt('2026-12-29').change,42.55);
 assert.equal(fundFlowAt('2027-01-07'),null);
 const cases=['2026-06-26','2026-06-29','2026-12-29'].map(end=>({start:'2026-06-01',end}));
 cases.push({start:'2026-06-18',end:'2026-06-29'});
 const audit=referenceCoverage('institutional_buying',new Map(),cases,'2026-06-29');
 assert.deepEqual(audit.windows.map(w=>w.change),[50.94,null]);
 assert.equal(audit.currentPair,undefined);
});

test('Nasdaq 동일 보고판의 평가일과 공개일을 분리하고 지수별 평균을 보존한다',async()=>{
 const {averageGap,dashboardEditions}=await import('../src/phase25/dashboard-valuation.mjs');
 const {referenceCoverage}=await import('../scripts/phase25-reference-coverage.mjs');
 const all=dashboardEditions('2026-12-29');
 assert.equal(all.length,13);
 assert.equal(all.filter(e=>e.known).length,8);
 assert.equal(all.find(e=>e.date==='2026-08-17').known,false);
 assert.equal(all.find(e=>e.date==='2026-01-20').known,false);
 assert.equal(averageGap({value:1,average:0}),null);
 assert.equal(all.at(-1).ndx.gap,-27.08);
 assert.equal(all.at(-1).sox.gap,-1.04);
 assert.equal(all.at(-1).sox.repeated,true);
 const cases=['2026-12-18','2026-12-21','2026-12-30'].map(end=>({start:'2026-12-10',end}));
 const result=referenceCoverage('nasdaq100_forward_pe',new Map(),cases,'2026-12-29');
 assert.deepEqual(result.windows.map(w=>w.end),['2026-12-21']);
 assert.equal(result.windows[0].date,'2026-12-15');
 assert.equal(result.windows[0].published,'2026-12-18');
});

test('coverage separates missing sessions, short histories and gaps without imputing prices',async()=>{
 const {referenceCoverage}=await import('../scripts/phase25-reference-coverage.mjs');
 const end=['2026-10-01','2026-12-24','2026-12-28','2026-12-29','2026-12-30'];
 const cases=end.map(date=>({start:'2026-09-01',end:date}));
 const previous=new Map([[end[0],'2026-09-30'],[end[1],'2026-12-23'],[end[2],'2026-12-23']]);
 const ref=referenceCoverage('nasdaq100_futures',previous,cases,end[3]);
 assert.equal(ref.cases,4);
 assert.deepEqual(ref.gaps,{session:1,outside:1,missing:1});
 assert.equal(ref.matchedPairs,1);
 assert.equal(ref.disconnected,1);
 assert.match(ref.alignment,/보관본에 없는 날짜 2026-12-24 ·/);
 assert.match(ref.alignment,/날짜 일치 1건 .*시계열 단절 1건/);
 const empty=referenceCoverage('dow',previous,cases,'1990-01-01');
 assert.equal(empty.cases,0);
 assert.match(empty.alignment,/기준일까지 관측 없음/);
});

test('dated reference evidence preserves publication provenance without assigning a session',async()=>{
 const {releaseLookup}=await import('../scripts/phase25-reference-coverage.mjs');
 const {trackerReference}=await import('../src/phase25/tracker-references.mjs');
 const lookup=releaseLookup([]);
 for(const [id,day,kind] of [
  ['retail_buying','2026-12-22','보도'],['algo_buying','2026-12-22','보도'],
  ['pension_buying','2026-12-22','보도'],['institutional_buying','2026-12-29','발표'],
  ['sp500_forward_pe','2026-11-13','발표'],['nasdaq100_forward_pe','2026-12-18','발표'],
  ['sox_forward_pe','2026-12-28','보도'],['sp500_growth_margin','2026-12-18','발표'],
  ['nasdaq100_growth_margin','2026-12-04','보도'],['hbm_price','2026-10-26','보도']
 ]){
  const ref=trackerReference(id,null,null,'2026-12-29');
  assert.deepEqual(lookup(id,ref.date,ref),{published:day,timing:kind+'일 · 참고 전용',source:ref.source,url:ref.url,session:null});
  assert.equal(lookup(id,'2025-01-01',ref),null);
 }
 const margin=trackerReference('margin_debt',null,null,'2026-12-29');
 assert.equal(lookup('margin_debt',margin.date,margin),null);
});

test('separate session evidence keeps both citations and distinguishes reports after cutoff',async()=>{
 const {referenceCoverage}=await import('../scripts/phase25-reference-coverage.mjs');
 const end='2026-12-29',prior='2026-12-28';
 const at=id=>referenceCoverage(id,new Map([[end,prior]]),[],end);
 for(const id of ['dow','nasdaq','sox','us2y','btc','nasdaq100_futures','cnn_fear_greed']){
  const {sessionRows}=at(id);
  assert.deepEqual(sessionRows.map(p=>p.date),[prior,end]);
  assert.ok(sessionRows.every(p=>p.unit&&Number.isFinite(p.value)&&p.url.startsWith('https://')));
 }
 const cnn=at('cnn_fear_greed');
 assert.deepEqual(cnn.sessionRows.map(p=>p.published),[end,'2026-12-30']);
 assert.match(cnn.pairBasis,/기준일 이후 보도/);
 assert.match(at('btc').pairBasis,/장중가와 별도/);
 assert.deepEqual(referenceCoverage('btc',new Map(),[],end).sessionRows,[]);
 assert.match(referenceCoverage('nasdaq100_futures',new Map([[prior,'2026-12-23']]),[],prior).pairBasis,/단절/);
});

test('recheck public changes without filling gaps or combining different units',async()=>{
 const {checkChange}=await import('../scripts/phase25-change-audit.mjs');
 const {trackerReference}=await import('../src/phase25/tracker-references.mjs');
 const day='2026-12-29';
 const check=(id,change,sessionRows)=>{
  const reference=trackerReference(id,null,null,day);
  return checkChange({id,reference,comparison:{change:change??reference.changeLabel},
   connection:{separateHistory:{sessionRows}}},day);
 };
 assert.equal(check('pce_headline').amount,-0.1);
 assert.equal(check('hy_spread').amount,-1);
 assert.equal(check('cdx_hy').unit,'가격 포인트');
 assert.equal(check('gpu_price').amount,21.82);
 const wafer=check('nand_price');
 assert.equal(wafer.before,9.375);
 assert.equal(wafer.after,9.236);
 assert.equal(wafer.amount,-1.48);
 assert.equal(wafer.period,'2026-12-21');
 assert.throws(()=>check('nand_price','공개 호가 변동률 -1.49%'),/불일치/);
 assert.throws(()=>check('cdx_hy','2026-12-28 대비 -0.02 bp'),/불일치/);
 assert.throws(()=>check('cpi_core','전월 대비 +0.3%p'),/불일치/);
 assert.throws(()=>check('dow',undefined,[{date:'2026-12-28',value:0}]),/불일치/);
 assert.throws(()=>check('hy_spread','2026-12-23 대비 -1 bp'),/불일치/);
 assert.throws(()=>check('gpu_price','직전 보도 호가 대비 -21.82%'),/불일치/);
});

test('wafer corroboration retains the quote date and never substitutes for first publication',async()=>{
 const {trackerReference}=await import('../src/phase25/tracker-references.mjs');
 const {releaseLookup}=await import('../scripts/phase25-reference-coverage.mjs');
 const {waferEvidence}=await import('../src/phase25/chip-references.mjs');
 const ref=trackerReference('nand_price',null,null,'2026-12-22');
 const lookup=releaseLookup([]);
 assert.equal(lookup('nand_price',undefined,undefined),null);
 assert.equal(ref.date,'2026-12-21T14:40:00+08:00');
 assert.equal(ref.published,undefined);
 assert.ok(!ref.note.includes('전주 2026-12-14'));
 assert.ok(ref.comparisons.some(p=>p.url===ref.report.url&&p.detail.includes('기준일 이후 공개')));
 assert.equal(lookup('nand_price',ref.date,ref).published,'2026-12-23');
 assert.equal(lookup('nand_price','2026-12-23',ref),null);
 assert.equal(waferEvidence({board:'Wafer Spot Price',asOf:ref.date},'256Gb TLC wafer',9.236),undefined);
});

test('alternative measurements remain separate from held changes and respect cutoffs',async()=>{
 const {checkChange}=await import('../scripts/phase25-change-audit.mjs');
 const {trackerReference}=await import('../src/phase25/tracker-references.mjs');
 const {referenceCoverage}=await import('../scripts/phase25-reference-coverage.mjs');
 const at=(id,day='2026-12-29')=>{
  const reference=trackerReference(id,null,null,day);
  const separateHistory=referenceCoverage(id,new Map([[day,'2026-12-28']]),[],day);
  const result=checkChange({id,reference,comparison:{hold:reference.comparisonHold},connection:{separateHistory}},day);
  assert.equal(result.amount,undefined);
  return result.supplement;
 };
 assert.equal(at('btc').amount,-1.9);
 const monday=at('btc','2026-12-28');
 assert.equal(monday.a.date,'2026-12-27');
 assert.equal(monday.amount,-0.55);
 assert.equal(at('btc','2026-12-22'),undefined);
 assert.equal(at('cpi_headline').amount,1);
 assert.equal(at('cpi_core').amount,0.3);
 assert.equal(at('cpi_core','2026-12-09'),undefined);
 assert.equal(at('hbm_price').amount,62);
 assert.equal(at('hbm_price','2026-10-01'),undefined);
 assert.equal(at('nasdaq100_futures'),undefined);
});

test('held evidence keeps estimates, incompatible reports and post-cutoff revisions apart',async()=>{
 const {trackerReference}=await import('../src/phase25/tracker-references.mjs');
 const {checkChange}=await import('../scripts/phase25-change-audit.mjs');
 const {heldCsv}=await import('../scripts/phase25-reference-coverage.mjs');
 const asOf='2026-12-29';
 const row=(id,day=asOf)=>{
  const reference=trackerReference(id,null,null,day);
  const d={id,reference,comparison:{hold:reference.comparisonHold}};
  return {...d,changeAudit:checkChange(d,day)};
 };
 const retail=row('retail_buying');
 assert.equal(retail.changeAudit.supplement.amount,-69);
 assert.equal(row('retail_buying','2026-12-28').changeAudit.supplement,undefined);
 assert.equal(row('pension_buying','2026-12-26').changeAudit.context,undefined);
 const definitions=['cnn_fear_greed','nasdaq100_futures','pension_buying','btc_etf',
  'sox_forward_pe','sp500_growth_margin','nasdaq100_growth_margin'].map(id=>row(id));
 for(const {changeAudit:a} of definitions){
  assert.equal(a.amount,undefined);
  assert.equal(a.supplement,undefined);
  assert.ok(a.context.a.url&&a.context.b.url);
 }
 const cnn=definitions[0].changeAudit.context;
 assert.ok(cnn.afterCutoff);
 assert.deepEqual([cnn.a.value,cnn.b.value],[52,51]);
 assert.equal(cnn.a.date,cnn.b.date);
 const csv=heldCsv({NDX:{asOf,definitions:[...definitions,retail]}});
 assert.match(csv,/사후 대조 전용/);
 assert.equal(csv.match(/차이 산출 제외/g).length,7);
 assert.match(csv,/"-69","%"/);
 const wrong=definitions[1];
 wrong.reference.comparisons=[];
 assert.throws(()=>checkChange(wrong,asOf),/대조 출처/);
});

test('major card reconciliation rejects future inputs and mismatched close provenance',async()=>{
 const {compareCard}=await import('../scripts/phase25-major-audit.mjs');
 const asOf='2026-12-29';
 const quote={date:asOf,value:101,unit:'pt',source:'A',url:'https://example.org/close'};
 const direct={id:'sp500',observation:{...quote,values:[101]}};
 assert.equal(compareCard(direct,asOf,quote),'직접 입력 일치');
 for(const change of [{source:'B'},{value:102},{unit:'%'},{date:'2026-12-30'}])
  assert.throws(()=>compareCard(direct,asOf,{...quote,...change}),/확인 필요/);
 const next={...quote,date:'2026-12-30'};
 const dow={id:'dow',reference:{date:asOf,comparisons:[
  {url:quote.url,detail:'2026-12-30 101.00 pt 종가 보고 · 전망 기준일 이후 · 모델 입력 제외'}]}};
 assert.match(compareCard(dow,asOf,next),/참고 전용/);
 assert.throws(()=>compareCard(dow,asOf,{...next,url:'https://example.org/other'}),/확인 필요/);
});

test('1.5 public reference matching checks precision, provenance and forecast boundaries',async()=>{
 const {compareReference}=await import('../scripts/phase25-reference-match.mjs');
 const {trackerReference}=await import('../src/phase25/tracker-references.mjs');
 const dashboard=await import('../src/market/phase15-dashboard-reference.mjs');
 const follow=await import('../src/market/phase15-use-followup.mjs');
 const gap=await import('../src/market/phase15-public-gap-followup.mjs');
 const check=(id,changes={},day='2026-12-29')=>compareReference(
  {id,reference:{...trackerReference(id,null,null,day),...changes}},day,{dashboard,follow,gap});
 assert.equal(check('pce_headline').value,'3.8');
 assert.equal(check('srf').value,0);
 assert.match(check('vix').status,/기준일 이후/);
 assert.equal(check('pension_buying').value,32);
 assert.equal(check('pension_buying',{},'2026-12-30').value,12);
 assert.throws(()=>check('pce_headline',{display:'3.7 %'}),/참고값/);
 assert.throws(()=>check('sofr',{url:'https://example.org/'}),/참고값/);
 assert.throws(()=>check('cdx_hy',{display:'105.94 bp'}),/참고값/);
 assert.throws(()=>check('retail_buying',{kind:'보고'}),/참고값/);
 assert.throws(()=>check('institutional_buying',{published:'2026-12-28'}),/참고값/);
});

test('조기 폐장일의 오후 1시 이후 발표와 검증은 뉴욕 종가에 소급하지 않는다',async()=>{
 const {closeBoundaryDay}=await import('../src/phase25/observation-status.mjs');
 const {reportedClose}=await import('../src/phase25/public-inputs.mjs');
 for(const [date,utcHour] of [['2025-07-03','17'],['2026-11-27','18'],['2026-12-24','18']]){
  const next=new Date(Date.parse(date)+86400000).toISOString().slice(0,10);
  const at=date+'T'+utcHour+':00:00';
  assert.equal(closeBoundaryDay(at+'.000000Z'),date);
  assert.equal(closeBoundaryDay(at+'.000001Z'),next);
  for(const field of ['publishedAt','verifiedAvailableAt']){
   const row={date,close:100,[field]:at+'Z'};
   assert.ok(reportedClose(row)&&visibleOn(row,date));
   row[field]=at+'.001Z';
   assert.equal(reportedClose(row),false);
   assert.equal(visibleOn(row,date),false);
   assert.ok(visibleOn(row,next));
  }
 }
 assert.equal(closeBoundaryDay('2026-12-25T03:00:00+09:00'),'2026-12-24');
 assert.equal(closeBoundaryDay('2026-12-25T03:00:01+09:00'),'2026-12-25');
 assert.equal(closeBoundaryDay('2026-12-23T19:00:00Z'),'2026-12-23');
});

test('release fields on saved observations share one cutoff across replay and publication checks',async()=>{
 const {publicationDay}=await import('../src/phase25/observation-status.mjs');
 const day='2026-12-29',next='2026-12-30';
 for(const key of ['published','publishedOn','sourcePublishedOn','releaseDate']){
  const row={date:day,releaseDate:day,[key]:next};
  assert.equal(publicationDay(row),next);
  assert.equal(visibleOn(row,day),false);
  assert.equal(visibleOn(row,next),true);
  assert.equal(publicationDay({...row,[key]:'2026-02-30'}),null);
 }
 assert.equal(publicationDay({date:day,verifiedAvailableAt:next+'T02:00:00Z'}),undefined);
});

test('release dates survive missing sessions without inventing an available close',async()=>{
 const {releaseLookup}=await import('../scripts/phase25-reference-coverage.mjs');
 const {releaseBoundary}=await import('../src/phase25/receipt-calendar.mjs');
 const lookup=releaseLookup([]);
 const ref={date:'2026-12-23'};
 const event=lookup('fed_assets',ref.date,ref);
 assert.equal(event.session,null);
 assert.equal(event.published,'2026-12-28');
 assert.match(releaseBoundary(event,'2026-12-28'),/장 마감 후/);
 assert.equal(releaseBoundary(event,'2026-12-29'),'');
 assert.equal(lookup('fed_assets','2026-12-16',ref),null);
 assert.match(releaseBoundary({published:'2026-12-29'},'2026-12-29'),/종가 전 공개 미확인/);
});

test('47-row export carries the same public release sources as the cutoff audit',async()=>{
 const {inputRoutes,routeCsv}=await import('../src/phase25/input-routes.mjs');
 const {releaseLookup}=await import('../scripts/phase25-reference-coverage.mjs');
 const day='2026-12-29';
 const routes=inputRoutes({used:[],excluded:[]},true,{},day);
 const lines=routeCsv(routes,'NDX',day,'v3').trim().split('\r\n').slice(1);
 assert.equal(lines.length,47);
 const lookup=releaseLookup([]);
 let linked=0;
 for(const {route:{id},reference} of routes){
  const release=lookup(id,reference?.date,reference);
  if(!release)continue;
  const cells=lines.find(line=>line.split('","')[3]===id).split('","');
  assert.ok(cells[14].includes(release.url),id);
  assert.ok(cells[25].includes(release.published+' · '+release.timing),id);
  if(release.published===day)assert.match(cells[25],/종가 전 공개 미확인/);
  linked++;
 }
 assert.equal(linked,24);
});

test('기준일 이후 심리 지표는 당시 관측과 후속 확인을 구분하고 입력에 섞지 않는다',async()=>{
 const {trackerReference}=await import('../src/phase25/tracker-references.mjs');
 const at=(id,day='2026-12-29')=>trackerReference(id,null,{},day);
 const vix=at('vix');
 assert.equal(vix.cutoff.value,15.55);
 assert.equal(vix.cutoff.delta,0.12);
 assert.equal(vix.cutoff.prior.date,'2026-12-28');
 assert.match(vix.changeLabel,/\+1\.27점/);
 assert.equal(vix.date,'2026-12-30');
 assert.match(vix.cutoff.detail,/후속 자료/);
 const saved=at('vix','2026-12-28').cutoff;
 assert.equal(saved.value,15.43);
 assert.equal(saved.prior.date,'2026-12-24');
 assert.equal(saved.delta,0.61);
 assert.match(saved.detail,/보관 종가 · 최초 공개 시각 미확인/);
 assert.equal(at('vix','2026-12-25').cutoff,undefined);
 assert.equal(at('vix','2026-12-24').cutoff.value,14.82);
 assert.equal(at('vix','2026-12-24').cutoff.delta,undefined);
 assert.equal(at('vix','2026-12-30').cutoff,undefined);
 const cnn=at('cnn_fear_greed').cutoff;
 assert.equal(cnn.date,'2026-12-24');
 assert.equal(cnn.value,54);
 assert.equal(cnn.delta,undefined);
 assert.match(cnn.hold,/52점과 불일치.*변화량 보류/);
 assert.match(cnn.detail,/2026-12-28 보도/);
 const crypto=at('fear_greed').cutoff;
 assert.equal(crypto.value,12);
 assert.equal(crypto.delta,-1);
 assert.equal(at('fear_greed','2026-12-30').cutoff.delta,undefined);
 assert.equal(crypto.url,'https://api.alternative.me/fng/');
 assert.match(crypto.detail,/최초 공개 시각 미확인/);
 assert.equal(at('fear_greed','2026-12-27').cutoff,undefined);
});

test('reference cards separate release day uncertainty and late collection from confirmed later reports',async()=>{
 const {referenceAvailability}=await import('../src/phase25/input-routes.mjs');
 const day='2026-12-29';
 const ref={date:'2026-12-25',published:day,publicationKind:'보도',source:'report',url:'https://example.org'};
 const status=asOf=>referenceAvailability('gpu_price',ref,asOf);
 assert.equal(status('2026-12-28').later,true);
 assert.deepEqual(status(day),{label:'기준일 당일 · 종가 전 공개 미확인',later:false});
 assert.equal(status('2026-12-30').label,'');
 for(const id of ['on_rrp','srf'])
  assert.deepEqual(referenceAvailability(id,{date:day},day),{label:'종가 후 수집 · 발표 시각 미확인',later:false});
 assert.equal(referenceAvailability('nand_price',{date:ref.date,report:ref},'2026-12-28').later,false);
});

test('사례별 보관값은 단절 구간을 비우고 관측일과 사후 보도일을 분리한다',async()=>{
 const {referenceCoverage}=await import('../scripts/phase25-reference-coverage.mjs');
 const pair=(id,prior,end)=>referenceCoverage(id,new Map([[end,prior]]),[{start:prior,end}],end).daily[0];
 const gap=pair('nasdaq100_futures','2026-12-23','2026-12-28');
 assert.equal(gap.reason,'시계열 단절');
 assert.equal(gap.toValue,undefined);
 const cnn=pair('cnn_fear_greed','2026-12-28','2026-12-29');
 assert.equal(cnn.to,'2026-12-29');
 assert.equal(cnn.toEdition,'2026-12-30');
 assert.ok(cnn.fromUrl!==cnn.toUrl&&Number.isFinite(cnn.fromValue)&&Number.isFinite(cnn.toValue));
});

test('보관판 사례는 종료월·후속 발표·불연속 호가·사례 밖 추정값을 구분한다',async()=>{
 const {caseReports}=await import('../src/phase25/case-reports.mjs');
 const read=(id,start,end)=>caseReports({id},'2026-12-29')({start,end});
 const finra=read('margin_debt','2026-01-30','2026-02-27');
 assert.deepEqual([finra.from,finra.to],['2025-12-31','2026-01-31']);
 assert.match(read('sp500_forward_pe','2026-10-16','2026-11-12').reason,/2026-11-13/);
 const nand=read('nand_price','2026-10-16','2026-11-12');
 assert.deepEqual([nand.fromValue,nand.toValue],[16.883,16.152]);
 assert.equal(read('nand_price','2026-10-01','2026-10-22').status,'참고 단일값');
 assert.equal(read('algo_buying','2026-10-16','2026-11-12').status,'참고 단일값');
 const cta=read('algo_buying','2026-10-09','2026-11-05');
 assert.deepEqual([cta.fromValue,cta.toValue,cta.kind],[5.27,-4.41,'추정']);
});

test('사례 당일 대조와 선행 두 거래일의 공개 범위는 서로 대체하지 않는다',async()=>{
 const {earlierCase,caseTiming,reviewColumns}=await import('../src/phase25/case-reports.mjs');
 const [from,to,prior,end]=['2026-12-23','2026-12-24','2026-12-28','2026-12-29'];
 const previous=new Map([[end,prior],[prior,to],[to,from]]);
 const records=new Map([[from,{value:0,published:to}],[to,{value:1,published:prior}]]);
 const pair=()=>earlierCase('cnn_fear_greed',{start:from,end},previous,records);
 assert.equal(pair().fromValue,0);
 records.get(to).published=end;
 assert.equal(pair().from,undefined);
 records.delete(to);
 assert.equal(pair().from,undefined);
 assert.match(caseTiming('sofr',{to:end},end),/이후 공표/);
 assert.match(caseTiming('cnn_fear_greed',{from:prior,fromEdition:prior,toEdition:end},end),/마감 전 여부 미확인/);
 assert.match(reviewColumns('vix')[2],/원자료 미보존/);
 assert.match(reviewColumns('hy_spread')[1],/BAMLH0A0HYM2/);
});

test('사례별 물가 인용판의 날짜를 관측월이나 최초 발표일로 대체하지 않는다',async()=>{
 const {caseTiming}=await import('../src/phase25/case-reports.mjs');
 const {monthlyCaseEvidence}=await import('../src/phase25/reference-history.mjs');
 const end='2026-06-24',previous=new Map([[end,'2026-06-23']]);
 const pair=id=>monthlyCaseEvidence(id,[{start:'2026-05-27',end}],previous,end).windows[0];
 const core=pair('ppi_core'),pce=pair('pce_headline');
 assert.deepEqual([core.fromFirst,core.toFirst],['2026-05-13','2026-06-11']);
 assert.match(caseTiming('ppi_core',core,end),/종료일 전 최초 발표판/);
 assert.equal(pce.toVintage,'2026-12-23');
 assert.equal(pce.toFirst,undefined);
 assert.match(caseTiming('pce_headline',pce,end),/종료일 이후 인용판/);
 assert.match(caseTiming('ppi_core',{fromVintage:'2026-03',toVintage:'2026-03'},end),/일자 미확인/);
});

test('사례 내 별도 보도 표본은 확인된 거래일만 남기고 종료일 대조를 계속 보류한다',async()=>{
 const {referenceCoverage}=await import('../scripts/phase25-reference-coverage.mjs');
 const start='2026-10-16',end='2026-11-12';
 const previous=new Map([[end,'2026-11-11'],['2026-10-30','2026-10-29']]);
 const [w]=referenceCoverage('nasdaq100_futures',previous,[{start,end}],end).daily;
 assert.deepEqual(w.samples.map(p=>p.date),['2026-10-30']);
 assert.ok(w.reason);
 assert.equal(w.toValue,undefined);
});

test('별도 보고 근거는 만기·공개일·전망 대상을 보존하며 개인 원값을 노출하지 않는다',async()=>{
 const {caseSupplements:read}=await import('../src/phase25/case-supplements.mjs');
 const spring={start:'2026-03-16',end:'2026-04-13'},asOf='2026-12-29';
 for(const id of ['cdx_ig','cdx_hy']){
  assert.deepEqual(read(id,spring,spring.end),[]);
  const reports=read(id,spring,asOf);
  assert.ok(reports.length>1&&reports.every(p=>p.timing==='종료일 이후 공개'&&p.metric.includes('만기')));
  assert.ok(reports.every(p=>p.unit===(id==='cdx_ig'?'bp':'가격 포인트')));
 }
 const [entry]=read('sp500_growth_margin',spring,asOf);
 assert.equal(entry.value,null);
 assert.match(entry.url,/#page=26$/);
 const [pension]=read('pension_buying',{start:'2026-05-27',end:'2026-06-24'},asOf);
 assert.equal(pension.value,-14);
 assert.match(pension.metric,/2026-05-31/);
 const earnings=end=>read('nasdaq100_growth_margin',{start:'2026-10-16',end},asOf)
  .find(p=>p.date==='2026-10-23'&&p.metric.includes('EPS'));
 assert.match(earnings('2026-11-05').timing,/마감 전 여부 미확인/);
 assert.equal(earnings('2026-11-12').timing,'종료일 전 공개');
});

test('shared funding gap retains actual dates only as separate evidence',async()=>{
 const {referenceCoverage}=await import('../src/phase25/case-coverage.mjs');
 const end='2026-11-12',missing='2026-11-11',prior='2026-11-10';
 const previous=new Map([[end,missing],[missing,prior]]);
 for(const [id,values] of Object.entries({on_rrp:[152,250],srf:[5,1],sofr:[3.89,3.9],us2y:[4.73,4.86]})){
  const check=start=>referenceCoverage(id,previous,[{start,end}],end).daily[0];
  const w=check(prior),q=w.alternateSession;
  assert.match(w.reason,/관측 누락/);
  assert.equal(w.from,missing);
  assert.equal(w.fromValue,undefined);
  assert.equal(w.singleDay,'to');
  assert.equal(w.toValue,values[1]);
  assert.equal(w.toUrl,q.toUrl);
  assert.deepEqual([q.from,q.to,q.fromValue,q.toValue],[prior,end,...values]);
  const {caseDifference}=await import('../src/phase25/case-reports.mjs');
  assert.equal(caseDifference(id,w),undefined);
  assert.deepEqual(caseDifference(id,q),{value:{on_rrp:98,srf:-4,sofr:1,us2y:13}[id],unit:['sofr','us2y'].includes(id)?'bp':'USD 백만'});
  assert.match(q.note,/휴무 여부 미확인/);
  assert.equal(check(missing).alternateSession,undefined);
 }
});

test('historical listing months, buyer estimates and inferred client weeks retain their own timing',async()=>{
 const {caseSupplements:read}=await import('../src/phase25/case-supplements.mjs');
 const asOf='2026-12-29',summer={start:'2026-07-15',end:'2026-08-11'};
 const [ask]=read('gpu_price',summer,asOf);
 assert.deepEqual([ask.date,ask.value,ask.published,ask.unconfirmed],['2026-07-31',32242,null,true]);
 assert.match(ask.kind,/추정/);
 assert.deepEqual(read('hbm_price',summer,summer.end),[]);
 const prices=read('hbm_price',summer,asOf);
 assert.deepEqual(prices.map(r=>r.value),[32,36,40]);
 assert.ok(prices.every(r=>r.unconfirmed&&r.unit==='USD/GB'));
 const week={start:'2026-10-16',end:'2026-11-12'};
 const [flow]=read('retail_buying',week,asOf);
 assert.deepEqual([flow.date,flow.published,flow.value,flow.unconfirmed],['2026-11-06','2026-11-11',-2.1,false]);
 assert.match(flow.scope,/종료일 추정/);
 assert.deepEqual(read('institutional_buying',{...week,end:'2026-11-05'},asOf),[]);
});

test('late citations and month-only publication dates stay retrospective',async()=>{
 const {caseSupplements:read}=await import('../src/phase25/case-supplements.mjs');
 const spring={start:'2026-05-27',end:'2026-06-24'},fall={start:'2026-10-16',end:'2026-11-12'};
 const id='nasdaq100_growth_margin';
 assert.deepEqual(read(id,spring,spring.end),[]);
 const estimates=read(id,spring,'2026-07-01').filter(p=>p.published==='2026-06');
 assert.deepEqual(estimates.map(p=>p.value),[23.18,13.5]);
 assert.ok(estimates.every(p=>p.unconfirmed&&p.timing.includes('발표일 미확인')));
 assert.deepEqual(read('sp500_forward_pe',fall,fall.end),[]);
 const [pe]=read('sp500_forward_pe',fall,'2026-11-13');
 assert.deepEqual([pe.date,pe.value,pe.published,pe.unconfirmed],['2026-10-28',18.98,'2026-11-13',true]);
 assert.deepEqual(read('sp500_forward_pe',{...fall,end:'2026-11-16'},'2026-11-16'),[]);
});

test('related evidence keeps a zero and lists an overlapping alternate session only once',async()=>{
 const {relatedEvidence}=await import('../src/phase25/case-supplements.mjs');
 const r={reason:'누락',singleDay:'to',to:'2026-11-12',toValue:0,kind:'보고',unit:'%',source:'H.15'};
 const alternative={from:'2026-11-10',fromValue:4.73,to:r.to,toValue:0,note:'별도 기간'};
 assert.equal(relatedEvidence(r,[])[0].value,0);
 const entries=relatedEvidence({...r,alternateSession:alternative},[]);
 assert.deepEqual(entries.map(p=>[p.date,p.value]),[['2026-11-10',4.73],['2026-11-12',0]]);
 assert.ok(entries.every(p=>p.metric==='별도 기간'&&p.kind==='보고'));
 assert.equal(relatedEvidence({reason:'누락'},[{value:null}])[0].value,null);
});

test('reference pairs require two dated releases strictly before the cutoff',async()=>{
 const {pairTiming}=await import('../src/phase25/case-reports.mjs');
 const row={from:'2026-04-01',to:'2026-04-02',fromValue:0,toValue:2,
  fromEdition:'2026-04-02',toEdition:'2026-04-03'};
 const end='2026-04-06';
 const timing=patch=>pairTiming('core_ppi',{...row,...patch},end);
 assert.equal(timing({}),'before');
 assert.equal(timing({toEdition:end}),'unknown');
 assert.equal(timing({toEdition:'2026-05'}),'after');
 assert.equal(timing({fromVintage:'2026-04-02'}),'unknown');
 assert.equal(timing({toEdition:'2026-04-01'}),'unknown');
 assert.equal(timing({toValue:null}),undefined);
 assert.equal(pairTiming('sofr',{...row,to:end},end),'after');
});

test('historical differences preserve units, bounds and held observations',async()=>{
 const {caseDifference}=await import('../src/phase25/case-reports.mjs');
 const row={from:'2026-04-01',to:'2026-04-02',fromValue:4.68,toValue:4.59,unit:'%'};
 assert.deepEqual(caseDifference('us2y',row),{value:-9,unit:'bp'});
 assert.deepEqual(caseDifference('ppi_core',row),{value:-0.09,unit:'%p'});
 assert.deepEqual(caseDifference('fed_target_range',{...row,fromValue:{lower:4,upper:4.25},
  toValue:{lower:3.75,upper:4.25}}),{value:-25,upper:0,unit:'bp'});
 for(const patch of [{reason:'단절'},{toValue:null},{from:row.to},{status:'참고 단일값'}])
  assert.equal(caseDifference('us2y',{...row,...patch}),undefined);
});

test('overlapping reference windows retain both roles but only one observation',async()=>{
 const {relatedEvidence,heldEvidenceType}=await import('../src/phase25/case-supplements.mjs');
 const row={reason:'휴장',unit:'%',kind:'보고',source:'SOFR',
  alternateSession:{from:'2026-11-10',fromValue:3.89,to:'2026-11-12',toValue:3.88,note:'별도'},
  earlier:{from:'2026-11-09',fromValue:3.9,to:'2026-11-10',toValue:3.89,note:'선행'}};
 const points=relatedEvidence(row,[]);
 assert.equal(points.length,3);
 assert.equal(points[0].metric,'별도 기간 / 선행 거래일');
 assert.equal(heldEvidenceType([]),'unmatched');
 assert.equal(heldEvidenceType([{value:null}]),'documents');
 assert.equal(heldEvidenceType([{value:null},{value:0}]),'evidence');
 row.earlier.toValue=4;
 assert.throws(()=>relatedEvidence(row,[]),/충돌/);
});

test('a single FINRA month and disputed weekly releases stay out of paired changes',async()=>{
 const {caseReports,caseDifference}=await import('../src/phase25/case-reports.mjs');
 const {referenceCoverage,referenceCase}=await import('../src/phase25/case-coverage.mjs');
 const {relatedEvidence}=await import('../src/phase25/case-supplements.mjs');
 const asOf='2026-12-29';
 const month=caseReports({id:'margin_debt'},asOf)({start:'2025-11-10',end:'2025-12-08'});
 assert.equal(relatedEvidence(month,[])[0].value,1214321);
 assert.equal(month.from,'2025-10-31');
 assert.equal(month.fromValue,undefined);
 assert.match(month.reason,/2025-10-31 보관 시작일 이전/);
 assert.equal(caseDifference('margin_debt',month),undefined);
 const session={start:'2026-03-16',end:'2026-04-13'},id='institutional_buying';
 const record=referenceCase(id,session,null,referenceCoverage(id,new Map(),[session],asOf));
 assert.deepEqual(relatedEvidence(record,[]).filter(p=>p.date==='2026-04-01').map(p=>[p.published,p.value]),
  [['2026-04-06',7.05],['2026-04-10',5.42]]);
 assert.equal(caseDifference(id,record),undefined);
});

test('undated and later dashboard estimates remain separate from eligible editions',async()=>{
 const {caseSupplements:read,heldEvidenceType,evidenceValue}=await import('../src/phase25/case-supplements.mjs');
 const {caseReports}=await import('../src/phase25/case-reports.mjs');
 const spring={start:'2026-05-27',end:'2026-06-24'},fall={start:'2026-10-16',end:'2026-11-12'};
 const asOf='2026-12-29';
 for(const [id,value] of [['nasdaq100_forward_pe',24.96],['sox_forward_pe',28.13]]){
  const [item]=read(id,spring,asOf);
  assert.deepEqual([item.date,item.value,item.published,item.unconfirmed],['2026-06-02',value,null,true]);
  const quotes=end=>read(id,fall,end).filter(p=>p.source==='Nasdaq Global Markets Dashboard');
  assert.equal(quotes(fall.end).length,0);
  assert.deepEqual(quotes(asOf).map(p=>[p.date,p.published]),[['2026-11-10','2026-11-13']]);
 }
 const [cta]=read('algo_buying',spring,asOf);
 assert.equal(cta.unconfirmed,true);
 assert.equal(caseReports({id:'algo_buying'},asOf)(spring).toEdition,undefined);
 const range=read('hbm_price',fall,asOf).find(p=>p.unit==='USD/Gb');
 assert.equal(evidenceValue(range.value),'1.5~2.5');
 assert.equal(heldEvidenceType([range]),'evidence');
});

test('partial observations use dated vintages and never infer dates from descriptive labels',async()=>{
 const {relatedEvidence}=await import('../src/phase25/case-supplements.mjs');
 const month={partial:'to',reason:'자료 부족',to:'2025-11',toValue:2.6,toEdition:'BLS 역사표'};
 const entry=patch=>relatedEvidence({...month,...patch},[],'2025-12-08')[0];
 assert.equal(entry({}).unconfirmed,true);
 assert.match(entry({toVintage:'2026-12-10'}).timing,/인용판 기준 · 종료일 이후/);
 assert.equal(entry({toVintage:'2025-12'}).unconfirmed,true);
 assert.equal(entry({toVintage:'2025-12-07'}).unconfirmed,false);
});

test('같은 자료의 공개 시점은 각 사례 종료일 기준이며 문서 위치만 있으면 수치에서 제외한다',async()=>{
 const {caseSupplements,evidenceTiming}=await import('../src/phase25/case-supplements.mjs');
 const {indexEvidence}=await import('../scripts/phase25-reference-coverage.mjs');
 const d={id:'nasdaq100_growth_margin',label:'나스닥100 성장률'};
 const unique=new Map(),asOf='2026-12-29';
 for(const [symbol,end,key] of [['NDX','2026-11-12','before'],['SPX','2026-11-05','same']]){
  const points=caseSupplements(d.id,{start:'2026-10-16',end},asOf).filter(p=>p.published==='2026-11-05');
  assert.deepEqual(points.map(p=>p.value),[44.5,43.2,21.1,19.4]);
  assert.deepEqual(points.map(p=>p.kind.startsWith('추정')),[false,true,false,true]);
  assert.equal(evidenceTiming(points,end)[key],4);
  for(const p of points){
   indexEvidence(unique,symbol,asOf,end,d,p);
   indexEvidence(unique,symbol,asOf,end,d,p);
   assert.throws(()=>indexEvidence(unique,symbol,asOf,end,d,{...p,value:0}),/불일치/);
  }
 }
 assert.equal(unique.size,4);
 for(const row of unique.values())assert.equal(row.uses.size,2);
 assert.deepEqual(evidenceTiming([{value:null},{value:0,published:'2026-11'},{value:{lower:1,upper:3},published:'2026-12'}],'2026-11-05'),
  {before:0,same:0,after:1,unknown:1});
});

test('펀드 수급 후속 보도의 근삿값은 기존 보고값과 구분하고 증감을 계산하지 않는다',async()=>{
 const {referenceCoverage,referenceCase}=await import('../src/phase25/case-coverage.mjs');
 const {relatedEvidence}=await import('../src/phase25/case-supplements.mjs');
 const {caseDifference}=await import('../src/phase25/case-reports.mjs');
 const id='institutional_buying',session={start:'2026-08-26',end:'2026-09-24'};
 const h=referenceCoverage(id,new Map(),[session],'2026-12-29');
 const record=referenceCase(id,session,null,h);
 const points=relatedEvidence(record,[],session.end).filter(p=>p.date==='2026-09-09');
 assert.deepEqual(points.map(p=>[p.published,p.value,!!p.approximate]),[['2026-09-11',-32.27,false],['2026-09-18',-32,true]]);
 assert.match(points[1].kind,/근삿값/);
 assert.ok(points.every(p=>p.conflict));
 assert.ok(relatedEvidence(record,[],session.end).filter(p=>p.date==='2026-09-16').every(p=>!p.conflict));
 assert.equal(caseDifference(id,record),undefined);
});

test('과거 수치 분류는 단일값과 별도 근거를 구분하고 문서만 있는 사례는 수치로 계산하지 않는다',async()=>{
 const {evidenceLevel}=await import('../src/phase25/case-overview.mjs');
 const s={total:30,pairs:0,singles:0,held:30,documentHolds:4,unmatched:26};
 assert.equal(evidenceLevel(s),'noValue');
 assert.equal(evidenceLevel({...s,supportedHolds:1,unmatched:25}),'supportOnly');
 assert.equal(evidenceLevel({...s,held:29,singles:1,supportedHolds:1}),'singleOnly');
 assert.equal(evidenceLevel({...s,held:28,singles:1,pairs:1}),'paired');
 assert.equal(evidenceLevel(undefined),undefined);
});

test('BTC ETF의 두 거래일은 서로 다른 대조 상태를 유지하고 자금 흐름으로 대체하지 않는다',async()=>{
 const {referenceCoverage,referenceCase}=await import('../src/phase25/case-coverage.mjs');
 const id='btc_etf',session={start:'2026-08-20',end:'2026-09-17'};
 const h=referenceCoverage(id,new Map([[session.end,'2026-09-16']]),[session],'2026-12-29');
 const r=referenceCase(id,session,null,h);
 assert.match(r.checks,/2026-09-16 합계 불일치 구간 .*2026-09-17 기록상 경고 없음/);
 assert.equal(r.reason,'합계 불일치 구간');
 assert.equal(r.fromValue,undefined);
 assert.equal(r.toValue,undefined);
});

test('화면 11은 선택한 과거 수치 분류와 일치하는 사례를 열고 지정한 날짜를 대체하지 않는다',async()=>{
 const {matchingCase}=await import('../src/phase25/reference-case-panel.mjs');
 const entries=['unmatched','documents','evidence','singles','pairs'].map((group,i)=>({
  session:{end:'2026-11-0'+(5-i)},group,key:i<3?'held':group
 }));
 for(const [mode,i] of [['noValue',1],['supportOnly',2],['singleOnly',3],['paired',4],['partial',4],['complete',4]]){
  assert.equal(matchingCase(entries,mode),entries[i]);
 }
 assert.equal(matchingCase(entries,'date','2026-11-05'),entries[0]);
 assert.equal(matchingCase(entries,'date','2026-10-31'),undefined);
 assert.equal(matchingCase(entries.slice(0,1),'noValue'),entries[0]);
});

test('SOFR 종료일 적용분은 다음 영업일 공표이며 선행 거래일과 겹치는 값은 한 번만 센다',async()=>{
 const {relatedEvidence,evidenceTiming}=await import('../src/phase25/case-supplements.mjs');
 const end='2026-11-12';
 const points=relatedEvidence({reason:'공동 미관측',unit:'%',kind:'보고',source:'SOFR',
  alternateSession:{nextBusinessDay:true,from:'2026-11-10',fromValue:3.89,to:end,toValue:3.9},
  earlier:{from:'2026-11-09',fromValue:3.9,to:'2026-11-10',toValue:3.89}},[],end);
 assert.deepEqual(evidenceTiming(points,end),{before:0,same:0,after:1,unknown:2});
 assert.equal(points.find(p=>p.date===end).published,undefined);
 assert.match(points.find(p=>p.date===end).timing,/다음 영업일/);
});

test('발표판별 공개 시점은 사례 종료일 당일과 이후를 구분하고 한쪽 날짜로 다른 값을 채우지 않는다',async()=>{
 const {mixedTiming,pairTiming,caseTiming}=await import('../src/phase25/case-reports.mjs');
 const end='2026-08-11',id='ppi_core';
 const r={from:'2026-06',to:'2026-07',fromValue:4.7,toValue:4.4,fromVintage:'2026-07-15',toVintage:'2026-12-15'};
 assert.deepEqual(mixedTiming(id,r,end).map(t=>t.key),['before','after']);
 assert.equal(pairTiming(id,r,end),'after');
 assert.deepEqual(mixedTiming(id,{...r,toVintage:end},end).map(t=>t.key),['before','same']);
 assert.equal(mixedTiming(id,{...r,toVintage:undefined},end)[1].key,'unknown');
 assert.equal(mixedTiming(id,{...r,reason:'보류'},end),undefined);
 assert.match(caseTiming(id,{...r,fromVintage:'2026-05-31'},end),/불일치/);
});

test('동일 기준일의 복수 항목은 보도 충돌과 구분하고 문서·반복 참조는 수치 수에서 제외한다',async()=>{
 const {indexEvidence,parallelEvidence,indexedEvidenceRows}=await import('../src/phase25/case-supplements.mjs');
 const index=new Map();
 const add=(id,metric,value,conflict=false)=>{
  for(const symbol of ['NDX','SPX'])indexEvidence(index,symbol,'2026-12-29','2026-11-05',{id,label:id},
   {metric,value,conflict,date:'2026-10-23',published:'2026-11-01',source:'공개 보도',url:'https://example.org/',unit:'%',kind:'보고'});
 };
 add('growth','매출',0);
 add('growth','EPS',2);
 add('growth','문서',null);
 add('fund','첫 보도',2,true);
 add('fund','후속 보도',1,true);
 add('other','단일값',1);
 const groups=parallelEvidence(index);
 assert.equal(groups.size,2);
 assert.equal(groups.get('growth|2026-10-23').conflict,false);
 assert.equal(groups.get('fund|2026-10-23').conflict,true);
 const [,first,second,doc]=indexedEvidenceRows(index,['NDX','SPX']);
 assert.equal(first.at(-1),2);
 assert.match(second.at(-2),/서로 다른 항목/);
 assert.equal(doc.at(-1),undefined);
});

test('분기 순이익은 발표 월 전에 공개 처리하지 않고 당시 추정은 전망 기준일에만 연결한다',async()=>{
 const {caseSupplements}=await import('../src/phase25/case-supplements.mjs');
 const read=(start,end,asOf='2026-12-29')=>caseSupplements('nasdaq100_growth_margin',{start,end},asOf);
 const old=read('2024-12-15','2025-01-27').find(p=>p.metric.includes('순이익 전년비'));
 assert.equal(old.value,24);
 assert.equal(old.timing,'종료일 이후 공개');
 assert.equal(read('2024-12-15','2025-01-27','2026-02-15').length,0);
 const estimates=read('2026-01-30','2026-02-27').filter(p=>p.metric.includes('순이익 전년비'));
 assert.deepEqual(estimates.map(p=>p.value),[16,20]);
 assert.ok(estimates.every(p=>p.date==='2026-02-11'&&p.kind.startsWith('추정')&&p.unconfirmed));
 const fall=read('2026-10-16','2026-11-12').filter(p=>p.date==='2026-10-23');
 assert.match(fall[0].scope,/43.2% 대비 \+1.3%p/);
 assert.match(fall[2].scope,/19.4% 대비 \+1.7%p/);
 assert.ok(read('2026-11-25','2026-12-03').every(p=>p.value!==null));
});

test('종료일 전 공개 목록은 같은 발표의 당일 사례·충돌·문서 위치를 제외하고 원본 참조를 유지한다',async()=>{
 const {indexEvidence,filterEvidence,indexedEvidenceRows,caseSupplements}=await import('../src/phase25/case-supplements.mjs');
 const index=new Map(),d={id:'nasdaq100_growth_margin',label:'나스닥100 실적'},asOf='2026-12-29';
 for(const [symbol,end] of [['NDX','2026-11-12'],['SPX','2026-11-05']]){
  const points=caseSupplements(d.id,{start:'2026-10-16',end},asOf);
  for(const p of points.filter(p=>p.published==='2026-11-05'))indexEvidence(index,symbol,asOf,end,d,p);
 }
 for(const [metric,fields] of [['문서',{value:null}],['보도 차이',{conflict:true}],['일자 불명',{published:null}],['0',{value:0}]]){
  indexEvidence(index,'NDX',asOf,'2026-11-12',d,{metric,date:'2026-10-23',published:'2026-11-05',value:1,...fields});
 }
 const before=filterEvidence(index,'before');
 assert.equal(before.size,5);
 const rows=indexedEvidenceRows(before,['NDX','SPX']).slice(1);
 assert.ok(rows.every(row=>row[10]===1&&row[13]===1&&row[16]===''&&!row[11].includes('SPX')));
 assert.ok(rows.some(row=>row[5]===0));
 assert.equal(filterEvidence(index,'same').size,4);
 for(const k of ['documents','conflict','unknown'])assert.equal(filterEvidence(index,k).size,1);
 assert.equal([...index.values()][0].uses.size,2);
});

test('관측표와 별도 근거에 함께 쓰인 수치는 한 번만 세고 지표 내 서로 다른 항목은 보존한다',async()=>{
 const {indexObservations,observationRows}=await import('../src/phase25/case-observations.mjs');
 const unique=new Map(),d={id:'test',label:'보고 지표'};
 const w={to:'2026-10-01',toValue:0,toUrl:'https://example.org/',source:'발표기관',kind:'보고',unit:'%'};
 const p={date:w.to,value:0,url:w.toUrl,source:w.source,kind:w.kind,unit:w.unit,metric:'별도 기간'};
 const add=(extra,points)=>indexObservations(unique,'NDX','2026-12-29','2026-10-02',d,w,extra,points);
 add([], [p]);
 add([], [p]);
 assert.equal(unique.size,1);
 const row=observationRows(unique)[1];
 assert.deepEqual([row[3],row[12],row[14],row[15],row[17]],[0,1,1,'관측·별도 근거 공통',1]);
 const other={...p,metric:'다른 항목'};
 add([other],[other,{...p,value:null}]);
 assert.equal(unique.size,2);
 assert.throws(()=>add([],[{...p,value:1}]),/관측값 충돌/);
});

test('같은 관측값은 사례별 공개 시점을 따로 보존하고 발간 월을 발표일로 내보내지 않는다',async()=>{
 const {indexObservations,observationRows}=await import('../src/phase25/case-observations.mjs');
 const unique=new Map(),d={id:'nasdaq100_growth_margin',label:'나스닥100 성장률'};
 const p={metric:'EPS',date:'2026-10-23',value:44.5,unit:'%',kind:'보고',source:'Nasdaq',url:'https://www.nasdaq.com/',published:'2026-11-05'};
 for(const [symbol,end,timing] of [['SPX','2026-11-05','당일'],['NDX','2026-11-12','종료일 전']]){
  const item={...p,timing};
  indexObservations(unique,symbol,'2026-12-29',end,d,{reason:'보류'},[item],[item]);
 }
 const month={...p,published:'2026-11',timing:'종료월 공개'};
 indexObservations(unique,'NDX','2026-12-29','2026-11-12',d,{reason:'보류'},[month],[month]);
 const [report,issue]=unique.values();
 assert.deepEqual([...report.cases.values()].map(c=>c.period),['same','before']);
 assert.equal([...issue.cases.values()][0].period??'unknown','unknown');
 const [,daily,monthly]=observationRows(unique);
 assert.equal(unique.size,2);
 assert.equal(daily[14],2);
 assert.match(daily[20],/SPX .*당일.*NDX .*종료일 전/);
 assert.equal(monthly[9],'');
 assert.equal(monthly[19],'2026-11');
});

test('사례별 미확인 대상은 직전 거래일을 재사용하고 대조 범위와 개별 불일치를 구분한다',async()=>{
 const {caseGaps}=await import('../src/phase25/case-gaps.mjs');
 const cases=[{start:'2023-12-20',prior:'2023-12-28',end:'2023-12-29'},
  {start:'2023-12-21',prior:'2023-12-29',end:'2024-01-02'}];
 const rows=caseGaps({id:'hy_spread'},cases,new Map());
 assert.deepEqual(rows.map(r=>r.date),['2024-01-02','2023-12-29','2023-12-28']);
 assert.equal(rows[1].uses.length,2);
 assert.equal(rows[2].status,'대조 기록 기간 밖');
 const day={start:'2026-07-01',prior:'2026-07-02',end:'2026-07-06'};
 const flags=new Map([[day.end,{days:[{date:day.end,status:'합계 불일치 구간'}]}]]);
 const btc=caseGaps({id:'btc_etf'},[day],flags);
 assert.match(btc[0].status,/여부 미확인/);
 assert.equal(btc[1].status,'대조 기록 없음');
});

test('사례 분포는 같은 0값의 관측표·별도 근거 중복을 해당 사례에서만 제외한다',async()=>{
 const {indexObservations,caseUseGrid,caseUseRows}=await import('../src/phase25/case-observations.mjs');
 const unique=new Map(),asOf='2026-12-29';
 const sessions=new Map(['2026-10-02','2026-10-05','2026-10-06'].map(end=>[end,{start:'2026-09-25',end}]));
 const reader={id:'test',label:'보고 지표',read:()=>({role:'참고 보류',reason:'비교 불가'})};
 const w={to:'2026-10-01',toValue:0,toUrl:'https://example.org/',source:'발표기관',kind:'보고',unit:'%'};
 const p={date:w.to,value:0,url:w.toUrl,source:w.source,kind:w.kind,unit:w.unit,metric:'공개 근거'};
 indexObservations(unique,'NDX',asOf,'2026-10-02',reader,w,[],[p]);
 indexObservations(unique,'NDX',asOf,'2026-10-05',reader,{reason:'보류'},[],[p]);
 indexObservations(unique,'SPX',asOf,'2026-10-06',reader,w,[],[]);
 const grid=caseUseGrid(unique,'NDX',asOf,sessions,[reader]);
 const rows=caseUseRows(grid,'NDX',asOf).slice(1);
 assert.deepEqual(rows.map(r=>r.slice(6,11)),[['관측표',1,1,1,1],['별도 근거만',1,0,1,0],['수치 미확인',0,0,0,0]]);
 assert.match(rows[0][13],/2026-10-01 기준 · 0 % · 보고 · 발표기관/);
 assert.equal(rows[2][13],'');
});

test('사후 보도와 상충하는 수치를 종료일 전 공개로 합산하지 않는다',async()=>{
 const {indexObservations,caseUseGrid,caseUseRows}=await import('../src/phase25/case-observations.mjs');
 const unique=new Map(),asOf='2026-12-29',end='2026-10-02';
 const reader={id:'test',label:'보고 지표',read:()=>({role:'참고 보류'})};
 const p={metric:'주간',date:'2026-09-29',value:1,unit:'%',kind:'보고',source:'기관',url:'https://example.org/',published:'2026-10-01'};
 for(const item of [p,{...p,conflict:true},p,{...p,published:'2026-10-05'}]){
  indexObservations(unique,'NDX',asOf,end,reader,{reason:'보류'},[item],[item]);
 }
 const grid=caseUseGrid(unique,'NDX',asOf,new Map([[end,{end}]]),[reader]);
 assert.deepEqual(caseUseRows(grid,'NDX',asOf)[1].slice(14,19),[0,0,1,0,1]);
});

test('선행 증감은 SOFR 후속 적용일 또는 양쪽 CNN 보도가 종료일 전에 확인된 경우만 표시한다',async()=>{
 const {earlierComparison}=await import('../src/phase25/case-coverage.mjs');
 const dates=['2026-09-21','2026-09-22','2026-09-23','2026-09-24'];
 const [from,to,next,end]=dates;
 const pair={from,to,fromValue:4.1,toValue:4.12,fromUrl:'https://example.org/1',toUrl:'https://example.org/2'};
 const review=(days,until=end)=>earlierComparison('sofr',pair,from,until,days);
 assert.equal(review(dates).change,'+2 bp');
 assert.match(review(dates).basis,/2026-09-23까지 공표 추정/);
 assert.equal(review(dates,next),undefined);
 assert.equal(review([from,to,end]),undefined);
 assert.equal(review([from,to]),undefined);
 const news=day=>earlierComparison('cnn_fear_greed',{...pair,fromEdition:from,toEdition:day},from,end,dates);
 assert.equal(news(next).change,'+0.02 점');
 assert.equal(news(end),undefined);
 assert.equal(news(from),undefined);
});

test('비교 구간은 선행 자료로 보충하지 않고 상충·당일·사후 발표를 구분한다',async()=>{
 const {pairReview,pairLabels}=await import('../src/phase25/case-observations.mjs');
 const end='2026-10-21';
 const pair={from:'2026-10-07',to:'2026-10-14',fromValue:0,toValue:-1,unit:'십억 USD',
  fromEdition:'2026-10-09',toEdition:'2026-10-16'};
 const review=extra=>pairReview('institutional_buying',{...pair,...extra},end);
 assert.equal(review({}).pairLabel,pairLabels.before);
 assert.match(review({}).pairDetail,/기관 실거래와 구분/);
 assert.equal(review({toEdition:end}).pairLabel,pairLabels.unknown);
 assert.equal(review({toEdition:'2026-10-22'}).pairLabel,pairLabels.after);
 assert.equal(review({conflicts:[{}]}).pairLabel,pairLabels.held);
 assert.equal(review({reason:'보류',earlier:pair}).pairLabel,pairLabels.held);
 assert.equal(review({toEdition:null,earlier:pair}).pairLabel,pairLabels.unknown);
});

test('v3 공개 종가의 방향과 출처가 저장된 사례에 일치해야 표시한다',async()=>{
 const {directReader}=await import('../src/phase25/case-date.mjs');
 const input={id:'sp500',source:'Yahoo Finance',unit:'점',fields:[12],previousValue:11,signs:[1]};
 const from='2026-10-13',to='2026-10-14',event={from,to,end:to,status:'opposite'};
 const read=(source,status)=>directReader(input,{...input,rows:[{date:from,value:11,source},{date:to,value:10,source}]})({...event,status});
 assert.equal(read(input.source,'opposite')?.toValue,10);
 assert.equal(read(input.source,'same'),undefined);
 assert.equal(read('other','opposite'),undefined);
});

test('한쪽만 남은 보고값은 빠진 날짜만 묶고 확인된 쪽의 출처를 구분한다',async()=>{
 const {partialGap,gapRows}=await import('../src/phase25/case-gaps.mjs');
 const index=new Map(),r={partial:'to',reason:'보관 시작일 이전',from:'2024-11',to:'2024-12',
  toValue:0,toUrl:'https://example.org/series',toEdition:'2025-01-13',source:'공개 월보',kind:'보고'};
 for(const end of ['2025-01-10','2025-01-17'])partialGap(index,{start:'2024-12-20',end},r);
 partialGap(index,{}, {...r,fromValue:1});
 partialGap(index,{}, {...r,toValue:null});
 const targets=[...index.values()];
 assert.equal(targets.length,1);
 assert.equal(targets[0].uses.length,2);
 const [,row]=gapRows('NDX','2026-12-29',new Map([[{id:'cpi_headline'},targets]]));
 assert.equal(row[4],'2024-11');
 assert.equal(row[9],undefined);
 assert.equal(row[10],r.toUrl);
 assert.match(row[12],/2024-12만 확인/);
});

test('두 월말 모두 없으면 날짜별로 사례를 묶고 보관 표본을 당시 발표판으로 쓰지 않는다',async()=>{
 const {missingMonthGaps,gapRows}=await import('../src/phase25/case-gaps.mjs');
 const {caseReports}=await import('../src/phase25/case-reports.mjs');
 const d={id:'margin_debt',label:'신용잔고'},read=caseReports(d,'2026-12-29'),index=new Map();
 for(const end of ['2025-09-15','2025-10-15','2025-12-08']){
  const session={start:'2025-08-01',end};
  missingMonthGaps(index,session,read(session));
 }
 const rows=gapRows('NDX','2026-12-29',new Map([[d,index.values()]])).slice(1);
 assert.deepEqual(rows.map(r=>r[4]),['2025-07-31','2025-08-31','2025-09-30']);
 assert.match(rows[1][12],/2025-09-15.*2025-10-15/);
 assert.ok(rows.every(r=>r[6]==='보관 시작일 이전'&&!r[9]&&r[10].includes('finra.org')));
});

test('월별 미확인 대상은 지표·월 기준으로 합치고 각 사례의 판본과 원문을 유지한다',async()=>{
 const {gapRows}=await import('../src/phase25/case-gaps.mjs');
 const a={date:'2024-11',kind:'보고',source:'BLS',url:'https://example.org/a',
  uses:[{start:'2024-12-26',end:'2025-01-27',position:'A'}]};
 const b={...a,missingBoth:true,url:'https://example.org/b',
  uses:[{start:'2024-11-11',end:'2024-12-09',position:'B'}]};
 const rows=gapRows('NDX','2026-12-29',new Map([[{id:'ppi_core'},[a,b]],[{id:'ppi_headline'},[a]]]));
 assert.equal(rows.length,3);
 const row=rows[1];
 assert.equal(row[10],a.url);
 assert.equal(row[13],b.url);
 assert.equal(row[14],2);
 assert.match(row[15],/2025-01-27.*확인된 쪽.*org\/a.*2024-12-09.*보관 표본.*org\/b/);
 assert.equal(rows[2][14],1);
});

test('a public pair one comparison short is reconciled but does not change weights',async()=>{
 const {scoreDirections}=await import('../src/phase25/tracker-model.mjs');
 const {verifyConsensusWindows}=await import('../scripts/phase25-tracker-audit.mjs');
 const def=trackerDefinitions.find(d=>d.id==='us10y');
 const rows=Array.from({length:11},(_,i)=>({date:'2026-03-'+String(i+1).padStart(2,'0'),value:4+i/100,source:def.binding.source}));
 const cases=rows.slice(0,10).map(r=>({end:r.date}));
 const item={...def,status:'정상',estimated:false,rows};
 const coverage=scoreDirections(new Map([[def.id,item]]),cases,rows.at(-1).date,true,new Map());
 const d=coverage.excluded.find(d=>d.id===def.id);
 assert.equal(d.shortage.comparable,9);
 assert.equal(d.shortage.required,10);
 assert.equal(d.shortage.short,1);
 assert.ok(coverage.weights.every(w=>w===1));
 const observations=rows.map(r=>({ticker:'^TNX',trading_date:r.date,close_price:r.value}));
 const files=new Map([['market-trends-public-review',{observations,source:'Yahoo Finance'}]]);
 const ledger=[];
 const verify=()=>verifyConsensusWindows({cases,coverage},files,ledger);
 assert.equal(verify(),10);
 assert.deepEqual(ledger,[]);
 d.shortage.comparable++;
 assert.throws(verify,/비교 이력 부족 집계 불일치/);
});

test('retained trend review deduplicates shared gaps without mixing editions or accepting rolls',async()=>{
 const {savedTrendGaps}=await import('../scripts/phase25-saved-trends.mjs');
 const ticker='CL=F';
 const observations=['2023-11-08','2023-11-09','2023-11-10'].map((trading_date,i)=>({
  ticker,source_symbol:ticker,currency:'USD',trading_date,price_basis:'unadjusted_close',close_price:70+i
 }));
 const saved={mode:'MARKET_TRENDS_REVIEW_ONLY',source:'Yahoo Finance',database_writes:0,writes_performed:0,
  generated_on:'2023-11-10',row_count:3,observations};
 const entry={indicators:[{id:'wti',shortages:[{ticker,first:'2023-11-16',asOf:'2025-12-30',short:3,
  ends:observations.map(o=>o.trading_date)}]}]};
 const check=()=>savedTrendGaps([{NDX:entry,SPX:entry},{NDX:entry}],saved);
 const result=check();
 assert.equal(result.unique,3);
 assert.equal(result.occurrences,6);
 assert.equal(result.rows[0].pair.to,'2023-11-09');
 assert.equal(result.rows[1].pair.previous,70);
 assert.equal(result.rows[2].hold,'직전 관측 없음');
 observations[1].expiration='other';
 assert.equal(check().rows[1].pair,undefined);
 delete observations[1].expiration;
 observations[0].estimated=true;
 assert.equal(check().rows[1].pair,undefined);
 observations[1].source_symbol='GC=F';
 assert.throws(check,/출처/);
});

test('Treasury alternative counts exact session pairs only, without disclosing rows or replacing TNX',async()=>{
 const {savedYieldCoverage}=await import('../scripts/phase25-saved-yields.mjs');
 const {ARCHIVE_KEYS}=await import('../src/market/phase15-private-archive-keys.mjs');
 const key=ARCHIVE_KEYS.find(k=>k.id==='us2y'&&k.first==='2026-01-02');
 const fields=['observationDate','1 Mo','1.5 Month','2 Mo','3 Mo','4 Mo','6 Mo','1 Yr','2 Yr','3 Yr','5 Yr','7 Yr','10 Yr','20 Yr','30 Yr'];
 const rows=Array.from({length:key.count},(_,i)=>[new Date(Date.parse(key.last)-(key.count-1-i)*86400000).toISOString().slice(0,10),...fields.slice(1).map(()=>'3.12345')]);
 rows[0][0]=key.first;
 const payload={rows,rowFields:fields,seriesId:key.series,sourceSha256:key.sha,frequency:'daily',unit:'percent',
  sourceProvider:'U.S. Department of the Treasury',format:'INVESTLAB_PRIVATE_SOURCE_SNAPSHOT_V1',
  sourceUrl:'https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve',
  scope:'private-descriptive-only',modelEligible:false,historicalPointInTimeEligible:false};
 const observations=rows.slice(-42).filter(([date])=>new Date(date).getUTCDay()%6).flatMap(([date])=>
  ['NDX','SPX'].map(ticker=>({date,ticker,source_symbol:ticker==='NDX'?'^NDX':'^GSPC',close:123,price_basis:'index_close',currency:'USD',unit:'index_points'})));
 const bench={observations,generated_on:key.last,source:'Yahoo Finance',mode:'BENCHMARK_REVIEW_ONLY',database_writes:0,writes_performed:0,row_count:observations.length};
 const gap={id:'us10y',ticker:'^TNX',unit:'%',end:'2026-12-11',hold:'이력 부족',windows:['NDX','SPX'].map(symbol=>({symbol,asOf:key.last}))};
 const check=()=>savedYieldCoverage({rows:[gap,gap,{id:'wti'}]},[{document_key:key.key,revision:key.revision,payload}],bench);
 const result=check();
 assert.equal(result.matched,1);
 assert.equal(result.modelEligible,false);
 assert.ok(!JSON.stringify(result).includes('3.12345'));
 rows.find(([day])=>day==='2026-12-10')[fields.indexOf('10 Yr')]=null;
 assert.equal(check().noStart,1);
 payload.modelEligible=true;
 assert.throws(check,/보관판/);
});

test('post-publication closes exclude the release day and stop at a gap',()=>{
 const rows=['24','28','29','31'].map(day=>({date:'2026-12-'+day,close:100}));
 assert.deepEqual(followUp(rows,'2026-12-24'),{
  first:'2026-12-28',close:100,sessionsAfterFirst:1,through:'2026-12-29',status:'거래일 공백'
 });
 assert.equal(followUp(rows,'2026-12-29').status,'첫 후속 종가 확인 보류');
 assert.equal(followUp(rows,'2026-12-31').status,'후속 종가 없음');
});

test('saved official release dates keep effective dates and observation sources separate',()=>{
 const reports=datedReports('2026-12-29');
 const [decision]=reports.fed_target_range;
 assert.equal(decision.published,'2026-12-09');
 assert.equal(decision.date,'2026-12-10');
 assert.notEqual(decision.url,decision.observationUrl);
 assert.equal(reports.fed_assets.at(-1).url,reports.tga.at(-1).url);
 assert.equal(reports.sofr.at(-1).published,'2026-12-28');
 assert.equal(reports.ppi_core.at(-1).published,'2026-12-15');
});

test('non-chart forecasts keep report dates distinct from model dates',()=>{
 const reports=datedReports('2026-12-29');
 const pension=reports.pension_buying.find(r=>r.published==='2026-12-22');
 assert.equal(pension.date,'2026-12-18');
 assert.equal(reports.sp500_growth_margin[0].date,null);
 const ndx=reports.nasdaq100_growth_margin;
 assert.equal(ndx.find(r=>r.published==='2026-12-04').date,null);
 assert.equal(ndx.find(r=>r.published==='2026-12-17').date,'2026-11-30');
 assert.ok(Object.values(datedReports('2026-11-30')).flat().every(r=>r.published<='2026-11-30'));
});

test('alternate public editions do not substitute spreads or FINRA balances',()=>{
 const r=datedReports('2026-12-29');
 assert.equal(r.cdx_ig.length,1);
 assert.equal(r.cdx_ig[0].url,r.cdx_hy[0].url);
 assert.match(r.cdx_hy[0].publicationKind,/정산가격/);
 assert.equal(r.margin_debt[0].date,'2026-09-30');
 assert.match(r.margin_debt[0].publicationKind,/FINRA 월말 잔고와 별도/);
 assert.equal(r.sox[0].published,'2026-12-25');
 assert.equal(datedReports('2026-12-24').sox,undefined);
});

test('New York Fed collection records stay separate from publication days',()=>{
 const r=savedRateReceipts('2026-12-29');
 for(const id of ['on_rrp','srf','sofr']){
  assert.equal(r[id].find(p=>p.date==='2026-12-29').afterSnapshotClose,true);
  assert.ok(r[id].every(p=>!('published' in p)&&p.date<='2026-12-29'));
 }
 assert.equal(r.sofr.find(p=>p.date==='2026-12-24').afterSnapshotClose,false);
});

test('same-source display audit checks units, actual graph values and release timing',()=>{
 const url='https://example.org/data',date='2026-11-01';
 const ref={url,date:'2026-11',display:'3.8 %'};
 const point={url,date,value:3.750244};
 const plot={samples:[point],lines:{'%':[point.value]}};
 plot.kind='보고/계산';
 ref.kind='보고/계산';
 const check=patch=>checkReferencePoint('pce_headline',{...ref,...patch},plot);
 assert.equal(check().value,point.value);
 assert.throws(()=>check({display:'3.8 bp'}),/단위/);
 assert.equal(check({url:url+'2'}).value,undefined);
 assert.equal(check({conflict:true}).value,undefined);
 plot.lines['%'][0]=3.8;
 assert.throws(()=>check(),/원값/);
});

test('CTA reporting date is distinct from calculation date',()=>{
 const url='https://example.org/cta';
 const ref={url,kind:'추정',date:'2026-12-18',display:'2.75 십억 USD',release:{published:'2026-12-22'}};
 const plot={kind:'추정',samples:[{url,date:'2026-12-22',value:2.75}],lines:{'십억 USD':[2.75]}};
 assert.throws(()=>checkReferencePoint('algo_buying',ref,{...plot,kind:'보고'}),/구분 불일치/);
 assert.equal(checkReferencePoint('algo_buying',ref,plot).basis,'보도일');
 assert.equal(checkReferencePoint('algo_buying',{...ref,release:null},plot).value,undefined);
});

test('SOX matches only the exact Nasdaq quote and history paths with point units',()=>{
 const date='2026-12-29',url='https://indexes.nasdaq.com/Index/History/SOX';
 const ref={date,kind:'보고',display:'9634.80 pt',url:'https://indexes.nasdaq.com/index/overview/SOX'};
 const point={date,url,value:9634.8};
 const plot={samples:[point],lines:{pt:[point.value]}};
 plot.kind='보고';
 assert.equal(checkReferencePoint('sox',ref,plot).value,point.value);
 assert.equal(checkReferencePoint('sox',{...ref,url:ref.url+'X'},plot).value,undefined);
 assert.throws(()=>checkReferencePoint('sox',ref,{...plot,lines:{bp:[point.value]}}),/단위/);
 assert.equal(checkReferencePoint('srf',{...ref,display:'0 USD 백만'},
  {samples:[{...point,value:0}],lines:{'USD 백만':[0]}}).status,'관측 기준 차이 · 비교 제외');
});

test('supplemental FX compares only the matching Yahoo report, never the H.10 model pair',()=>{
 const date='2026-12-29',source='Yahoo Finance KRW=X';
 const ref={date,source,display:'1337.14 KRW/USD'};
 const data={source,rows:[{date,ticker:'USDKRW',close:1337.1400146484375}]};
 const files=new Map([['recent-usdkrw-history',data]]);
 const check=()=>supplementalCheck('usdkrw',ref,{usdkrw:{date:'2026-12-24',pair:{current:1333.06}}},files);
 assert.equal(check().value,data.rows[0].close);
 data.rows[0].estimated=true;
 assert.throws(check,/보고/);
 data.rows[0].estimated=false;
 data.rows.push({...data.rows[0]});
 assert.throws(check,/중복/);
});

test('stored reference comparisons use the selected date and distinguish missing months and provider gaps',async()=>{
 const {referencePlot}=await import('../src/phase25/reference-history.mjs');
 function fixture(id,date,unit){
  const plot=structuredClone(referencePlot(id,'2026-12-29'));
  const point=plot.samples.find(p=>p.date===date);
  const check=()=>chartComparison(id,{date,value:point.value,unit},plot);
  return {plot,point,check};
 }
 const sox=fixture('sox','2026-12-29','pt');
 assert.equal(sox.check().prior,'2026-12-24');
 assert.equal(sox.check().delta,-108.45);
 assert.deepEqual(sox.check().previousObservation,{date:'2026-12-28',value:9825.07,url:'https://fred.stlouisfed.org/series/NASDAQSOX'});
 sox.point.sameSource.prior='2026-12-28';
 assert.throws(sox.check,/불일치/);
 const cpi=fixture('cpi_core','2026-11-01','%');
 assert.match(cpi.check().hold,/공표 공백/);
 assert.equal(cpi.check().delta,undefined);
 const pce=fixture('pce_core','2026-11-01','%');
 assert.equal(pce.check().delta,0.1);
 pce.point.monthly.label='전월 대비 +0.1%';
 assert.throws(pce.check,/불일치/);
 const target=fixture('fed_target_range','2026-12-10','%');
 assert.deepEqual(target.check().delta,[25,25]);
 target.point.bounds[1].value=4.25;
 assert.throws(target.check,/불일치/);
 const rate=fixture('sofr','2026-12-28','%');
 assert.match(rate.check().basis,/전일 대비 아님/);
 rate.point.daily.unit='%';
 assert.throws(rate.check,/불일치/);
});

test('tracker changes distinguish a provider interval from a different trading day and reject wrong endpoints',()=>{
 const prior='2026-12-24',date='2026-12-29';
 const chart={comparison:{prior,date,from:9743.25,to:9634.8,delta:-108.45,changeUnit:'pt',unit:'pt',
  previousObservation:{date:'2026-12-28',value:9825.07,url:'https://fred.stlouisfed.org/'}}};
 const bindings={asOf:date,inputs:{},references:{sox:{chart,ref:{date,afterCutoff:false}}}};
 const changeAudit={basis:'변동률',old:'2026-12-28',period:date,before:9825.07,after:9634.8,valueUnit:'pt',
  priorUrl:'https://fred.stlouisfed.org/',amount:-1.94,unit:'%'};
 const run=()=>trackerComparison({id:'sox',comparison:{change:'직전 거래일 대비 -1.94%'},changeAudit},bindings);
 assert.match(run().alignment,/비교일 다름/);
 changeAudit.amount=-1.11;
 assert.throws(run,/불일치/);
 changeAudit.amount=-1.94;
 changeAudit.before=9743.25;
 assert.throws(run,/불일치/);
 changeAudit.before=9825.07;
 chart.comparison.previousObservation.url+='other';
 assert.throws(run,/불일치/);
 chart.comparison.previousObservation.url=changeAudit.priorUrl;
 chart.comparison.to++;
 assert.throws(run,/불일치/);
});

test('a post-cutoff tracker change cannot stand in for the earlier chart comparison',()=>{
 const date='2026-12-31',ref={date,afterCutoff:true};
 const bindings={asOf:'2026-12-29',inputs:{},references:{fear_greed:{chart:{},ref}}};
 const changeAudit={basis:'관측값 차이',old:'2026-12-30',period:date,before:10,after:19,
  priorUrl:'https://alternative.me/',amount:9,unit:'점'};
 const run=()=>trackerComparison({id:'fear_greed',comparison:{change:'+9점'},changeAudit},bindings);
 assert.equal(run().alignment,'사후 참고');
 ref.afterCutoff=false;
 assert.throws(run,/불일치/);
});

test('retained CNN articles are independent of the chart cap and respect the publication cutoff',async()=>{
 const {CNN_BENZINGA_HISTORY}=await import('../src/market/phase15-use-followup.mjs');
 const day='2026-12-29',rows=datedReports(day).cnn_fear_greed;
 const expected=CNN_BENZINGA_HISTORY.points.filter(r=>r.published<=day);
 assert.deepEqual(rows.map(r=>r.url),expected.map(r=>r.url));
 assert.equal(new Set(rows.map(r=>r.url)).size,rows.length);
 assert.match(linkSupplement('cnn_fear_greed',expected.at(-1),rows,day),/당일/);
 assert.match(linkSupplement('cnn_fear_greed',CNN_BENZINGA_HISTORY.points.at(-1),rows,day),/이후/);
});

test('an identical report URL cannot substitute another observation period or edition',()=>{
 const cutoff='2026-12-29',reports=datedReports(cutoff);
 const r=reports.retail_buying[0],check=rows=>linkSupplement('retail_buying',r,rows,cutoff);
 assert.match(check(reports.retail_buying),/당일/);
 assert.throws(()=>check([r,r]),/중복/);
 assert.throws(()=>check([{...r,date:'2024-11-30'}]),/누락/);
 assert.throws(()=>check([{...r,published:'2026-12-28'}]),/누락/);
 const c=reports.cpi_core.at(-1);
 assert.match(linkSupplement('cpi_core',{date:'2026-11',published:c.published,url:c.observationUrl},[c],cutoff),/이전/);
 assert.match(linkSupplement('cpi_core',{date:'2025-11',url:c.observationUrl},[c],cutoff),/미확인/);
});

test('이전 판본의 선물 마감 보도는 금액이 일치하고 모델에서 제외된 경우만 대조한다',async()=>{
 const {compareCard}=await import('../scripts/phase25-major-audit.mjs');
 const day='2026-12-28';
 const {trackerReference}=await import('../src/phase25/tracker-references.mjs');
 const ref=trackerReference('nasdaq100_futures',null,{},day);
 const held={id:'nasdaq100_futures',role:'미사용',reference:ref,comparison:{hold:ref.comparisonHold}};
 const card={date:ref.date,url:ref.url,kind:ref.kind,value:28021.25,unit:'pt',source:'Profitabul · NQ 정규 세션 마감 보도'};
 assert.match(compareCard(held,day,card),/기준일 이후/);
 assert.throws(()=>compareCard({...held,role:'직접 입력'},day,card));
 assert.throws(()=>compareCard(held,day,{...card,value:28021.26}));
});

test('GPU 보관 호가와 이후 비교 보도는 다른 판본이며 주간 변화율은 소급하지 않는다',async()=>{
 const {trackerReference}=await import('../src/phase25/tracker-references.mjs');
 const {publicReference}=await import('../scripts/phase25-input-transition.mjs');
 const id='gpu_price',day='2026-12-28';
 const ref=publicReference(id,trackerReference(id,null,null,day),day);
 const verify=q=>supplementalCheck(id,q,{},new Map(),day);
 assert.equal(verify(ref).value,47811);
 assert.equal(ref.earlier.prior,null);
 assert.equal(ref.release.published,'2026-12-29');
 assert.deepEqual(datedReports(day)[id].map(p=>[p.date,p.published]),[['2026-12-25','2026-12-27']]);
 for(const change of [{kind:'보고'},{links:[ref.url]},{event:ref.release},{display:'47,799 USD/card'}])
  assert.throws(()=>verify({...ref,earlier:{...ref.earlier,...change}}),/판본 불일치/);
});

test('saved sentiment pairs stay separate from later headlines and v3 inputs',async()=>{
 const {trackerReference}=await import('../src/phase25/tracker-references.mjs');
 const {publicReference}=await import('../scripts/phase25-input-transition.mjs');
 const read=(id,date)=>publicReference(id,trackerReference(id,null,{},date),date);
 const day='2026-12-28';
 const mood=read('fear_greed',day);
 assert.equal(mood.earlier.prior,'2026-12-27 16점');
 assert.match(mood.earlier.comparison,/-3점/);
 assert.equal(mood.earlier.links.length,2);
 for(const [date,delta] of [[day,0.61],['2026-12-29',0.12]]){
  const ref=read('vix',date);
  const verify=()=>supplementalCheck('vix',ref,{},new Map(),date);
  assert.equal(verify().comparison.delta,delta);
  ref.earlier.comparison='사후 참고';
  assert.throws(verify,/변화량/);
  ref.earlier.prior='2026-12-30 16.82점';
  assert.throws(verify,/직전 종가/);
 }
});

test('matching tracker endpoints cannot mask a wrong chart delta, rate or quote unit',()=>{
 const prior='2026-12-14',date='2026-12-21';
 const c={prior,date,from:9.375,to:9.236,unit:'USD/wafer',delta:-0.139,changeUnit:'USD/wafer'};
 const bindings={asOf:date,inputs:{},references:{nand_price:{chart:{comparison:c},ref:{date,afterCutoff:false}}}};
 const a={old:prior,period:date,before:c.from,after:c.to,amount:-1.48,unit:'%',valueUnit:c.unit,priorUrl:'https://www.trendforce.com/'};
 const run=()=>trackerComparison({id:'nand_price',comparison:{change:'-1.48%'},changeAudit:a},bindings);
 assert.match(run().alignment,/변동률 일치/);
 a.amount=-1.49;
 assert.throws(run,/불일치/);
 a.amount=-1.48;
 c.delta=-0.138;
 assert.throws(run,/불일치/);
 c.delta=-0.139;
 c.unit='USD/card';
 assert.throws(run,/불일치/);
});

test('저장본 기간 이동과 공통 기간 누락·정정·출처 변경을 구분한다',()=>{
 const row=i=>({date:'2026-12-0'+i,value:i,source:'원본'});
 const saved=[1,2,3,4,5,7].map(row);
 const current=[row(2),{...row(3),value:3.1},{...row(4),source:'별도'},row(6),row(7),row(8)];
 assert.deepEqual(commonHistory(current,saved),{
  currentStart:row(2).date,savedStart:row(1).date,from:row(2).date,through:row(7).date,
  currentOnly:[row(6).date],savedOnly:[row(5).date],changed:[row(3).date,row(4).date]
 });
 assert.throws(()=>commonHistory([row(8)],saved),/공통 관측 기간 없음/);
 assert.throws(()=>commonHistory([row(2),row(2)],saved),/중복/);
 assert.throws(()=>commonHistory([row(3),row(2),row(4)],saved),/관측일/);
});

test('기준일별 v3 공개 입력은 표시 경로와 원본 두 행이 모두 일치해야 한다',()=>{
 const def=trackerDefinitions.find(d=>d.id==='nasdaq100');
 const input={id:def.id,unit:def.unit,date:'2026-12-29',previousDate:'2026-12-28',
  source:def.binding.source,estimated:false,fields:[102],previousValue:101,signs:[1]};
 const data={generated_on:'2026-12-30',observations:[input.previousDate,input.date]
  .map((date,i)=>({date,ticker:'NDX',close:101+i}))};
 const files=new Map([['market-index-benchmarks',data]]);
 const run=changes=>verifiedInputs([{...input,...changes}],files,input.date);
 assert.equal(run().nasdaq100.pair.previous,101);
 for(const change of [{unit:'%'},{estimated:true},{previousValue:undefined},{date:'2026-12-30'},
   {private:true},{scope:'private-descriptive-only'},{currentOnly:true},{source:'임의 출처'}])
  assert.throws(()=>run(change),/확인 필요/);
 data.observations[0].close=100;
 assert.throws(()=>run(),/불일치/);
 data.observations[0].close=101;
 data.generated_on=input.previousDate;
 assert.throws(()=>run(),/생성일/);
});

test('공통 관측일 재인용과 값 변경을 분리하고 보류·대안은 관측 수에서 제외한다',()=>{
 const day=(asOf,display,published)=>({asOf,evidence:[],holds:trackerDefinitions.map(({id})=>({
  id,reference:id==='gpu_price'?{date:'2026-12-25',source:'Aliteq',kind:'호가 추정',display,published,
   url:'https://example.org/'+published}:{reason:'정산가 미확인',date:asOf,source:'보도',kind:'보고',url:'https://example.org/',
    separate:{kind:'보고',basis:'정규장',citations:[{label:'보도',url:'https://example.org/'}]}}
 }))});
 const sessions=[day('2026-12-27','10','2026-12-27'),day('2026-12-28','10','2026-12-28'),
  day('2026-12-29','11','2026-12-28')];
 const rows=cutoffCoverage(sessions);
 const gpu=rows.find(r=>r.id==='gpu_price');
 assert.equal(gpu.referenceDays,3);
 assert.equal(gpu.referenceDates,1);
 assert.deepEqual(gpu.differences.map(d=>d.citationOnly),[true,false]);
 assert.deepEqual(gpu.differences[1].fields,['display']);
 const other=rows.find(r=>r.id==='btc_etf');
 assert.equal(other.referenceDates,0);
 assert.equal(other.separateDays,3);
 assert.equal(other.heldDays,3);
 assert.deepEqual(other.holdReasons,[{reason:'정산가 미확인',days:sessions.map(s=>s.asOf)}]);
 for(const change of [{reason:''},{kind:''},{url:''},{date:'2026-12-31'},{separate:{citations:[]}}]){
  const copy=structuredClone(sessions);
  Object.assign(copy[0].holds.find(h=>h.id==='btc_etf').reference,change);
  assert.throws(()=>cutoffCoverage(copy),/확인 필요/);
 }
 assert.throws(()=>cutoffCoverage([sessions[0],sessions[0]]),/중복/);
 assert.throws(()=>cutoffCoverage([day('2026-12-27','10','2026-12-28')]),/발표일/);
});

test('저장본 공통 참고자료는 표시값·관측 기준·보류·출처 변화를 구분한다',()=>{
 const row=(id,fields={})=>({id,reference:{date:'2026-12-24',display:'0',source:'FRED',...fields}});
 const saved=['a','b','c','d','e','f'].map(id=>row(id));
 const current=[row('e',{reason:'확인 중'}),row('b',{source:'ALFRED'}),row('a'),
  row('c',{display:'1'}),row('d',{date:'2026-12-28'}),row('g')];
 delete current[0].reference.display;
 const {compared,changes}=compareReferences(current,saved);
 assert.equal(compared,5);
 assert.deepEqual(changes.map(r=>[r.id,r.category]),[['e','보류 상태'],['b','출처·시점'],['c','표시값'],['d','관측 기준']]);
 assert.equal(changes[2].saved.display,'0');
});
