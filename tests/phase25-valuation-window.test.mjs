import test from 'node:test';
import assert from 'node:assert/strict';
import {valuationSignal,valuationAvailableAt,valuationExpiresAt} from '../src/phase25/valuation-signal.mjs';
import {inflationBreadth} from '../src/phase25/inflation-breadth.mjs';
import {readIssues} from '../src/phase25/records.mjs';
import {models} from '../src/analysis/phase25-market-forecast.mjs';

test('only dated XTB comparisons after receipt and before the next close',()=>{
 const signal=at=>valuationSignal('2026-12-28','2026-12-29',new Date(at));
 assert.equal(signal(Date.parse(valuationAvailableAt)-1),null);
 assert.equal(signal(valuationExpiresAt),null);
 const s=signal(valuationAvailableAt);
 assert.deepEqual(s.fields,[16.8,18.2]);
 assert.equal(s.sign,-1);
 assert.equal(s.estimated,true);
 assert.equal(valuationSignal('2026-12-29','2026-12-29',new Date(valuationAvailableAt)),null);
});

test('reject stale valuation issues even when reloaded after the review day',()=>{
 const r={date:'2026-12-28',model:models.datedValuation,symbol:'NDX',inputs:['nasdaq100_forward_pe'],
  values:[100,101],availableAt:valuationAvailableAt,created:valuationAvailableAt};
 const read=patch=>readIssues(JSON.stringify([{...r,...patch}])).records.length;
 assert.equal(read({}),1);
 assert.equal(read({created:valuationExpiresAt}),0);
 assert.equal(read({availableAt:null}),0);
 assert.equal(read({inputs:[]}),0);
});

test('six inflation series must agree on a complete month with contiguous market data',()=>{
 const held=['cpi','ppi','pce'].flatMap(f=>['headline','core'].map(k=>({id:f+'_'+k,source:f,classification:'보고',
  priceHistory:[{period:'2026-11',mom:'상승',annual:null}]})));
 const market={months:new Map([['2026-10','a'],['2026-11','b']]),prices:new Map([['a',{block:1,ndx:1,spx:1}],['b',{block:1,ndx:2,spx:3}]])};
 const run=()=>inflationBreadth(held,market);
 assert.equal(run().results.length,1);
 assert.equal(run().results[0].counts[0].up,1);
 market.prices.get('b').block=2;assert.equal(run(),null);
 market.prices.get('b').block=1;
 held[0].priceHistory.push(held[0].priceHistory[0]);assert.equal(run(),null);
 held.shift();assert.equal(run(),null);
});

test('expiry uses one local callback even when a suspended tab returns twice',async()=>{
 const {watchModel}=await import('../src/phase25/model-window.mjs');
 const host=new EventTarget(),view=new EventTarget();
 let now=Date.parse(valuationExpiresAt)-100,calls=0,task;
 host.setTimeout=(f,ms)=>{task=f;assert.equal(ms,100);return 1;};
 host.clearTimeout=()=>{};
 watchModel('datedValuation',()=>calls++,view,host,{now:()=>now});
 assert.equal(calls,0);
 now+=100;
 host.dispatchEvent(new Event('pageshow'));
 view.dispatchEvent(new Event('visibilitychange'));
 task();
 assert.equal(calls,1);
});

test('v99 confirms only timed exact DRAM products and caps a single existing vote',async()=>{
 const {confirmDram,dramAvailableAt}=await import('../src/phase25/dram-confirmation.mjs');
 const at=Date.parse(dramAvailableAt);
 const signal={id:'dram_price',date:'2026-12-29',sign:-1,strength:5/7,fields:[0,5,2],description:'보고'};
 assert.equal(confirmDram(signal,at-1),null);
 const confirmed=confirmDram(signal,at);
 assert.equal(confirmed.strength,2/7);
 assert.deepEqual(confirmed.confirmation.pairs.map(p=>p.previous),[54.167,69.625]);
 assert.equal(confirmDram({...signal,strength:0.1},at).strength,0.1);
 assert.equal(signal.strength,5/7);
 const issue={model:models.memoryConfirmation,date:'2026-12-28',inputs:['nasdaq100_forward_pe','dram_price'],
  created:dramAvailableAt,availableAt:dramAvailableAt,values:[1,2],symbol:'SPX'};
 const read=patch=>readIssues(JSON.stringify([{...issue,...patch}])).records.length;
 assert.equal(read({}),1);
 assert.equal(read({inputs:['nasdaq100_forward_pe']}),0);
 assert.equal(read({created:new Date(at-1).toISOString()}),0);
 assert.equal(read({created:valuationExpiresAt}),0);
});

test('B467 has three date references for four spot values on one additional URL',async()=>{
 const {sourceReview}=await import('../src/phase25/route-checks.mjs');
 const r=sourceReview(null,'2026-12-29T19:35:17.229Z');
 assert.deepEqual([r.total,r.published,r.dated,r.queue.uniqueSourceTasks],[79,48,27,71]);
 assert.equal(sourceReview(null,'2026-12-29T19:35:17.228Z').total,76);
});

test('v100 compares aligned PCE-adjusted M2 months without crossing the definition break',async()=>{
 const {purchasingPower}=await import('../src/phase25/funding-review.mjs');
 const held=[{id:'m2',classification:'보고',source:'Federal Reserve Board H.6'},
  {id:'pce_headline',classification:'보고',source:'U.S. Bureau of Economic Analysis'}];
 const months=['2026-06','2026-07','2026-08','2026-09'];
 const series=(id,step)=>months.map((m,i)=>({date:m+'-01',source:held[id].source,value:100+i*step}));
 const pce=series(1,2);
 const items=new Map([['m2',{unit:'USD 십억',estimated:false,rows:series(0,1)}],
  ['pce_headline',{valueBasis:'monthly-index-level',estimated:false,seasonallyAdjustedRows:pce}]]);
 const market={months:new Map(months.map(m=>[m,m])),prices:new Map(months.map((m,i)=>[m,{block:1,ndx:1+i,spx:2+i}]))};
 const run=()=>purchasingPower(held,items,market);
 assert.equal(run().reversed,2);
 assert.equal(run().groups[2].up,2);
 pce[2].breakBefore=true;
 assert.equal(run().count,1);
 pce.splice(2,1);
 assert.equal(run(),null);
});

test('v101 detects role loss independent of order and rejects a duplicate or future ledger',async()=>{
 const {compareRoles,publicRoles}=await import('../scripts/phase25-input-transition.mjs');
 const {trackerDefinitions}=await import('../src/phase25/tracker-model.mjs');
 const definitions=trackerDefinitions.map(({id})=>({id,role:'미사용',sessions:[],archiveFiles:['not-public']}));
 const r={asOf:'2026-12-28',model:'v90',definitions};
 const before=publicRoles({date:'2026-12-29',results:{NDX:r,SPX:r}});
 const next=structuredClone(before);
 assert.ok(!JSON.stringify(before).includes('not-public'));
 next.results.NDX.rows.reverse();
 assert.match(compareRoles(before,next),/47개 지표의 역할과 근거 표기가 같습니다/);
 Object.assign(before.results.NDX.rows[0],{role:'직접 입력',date:'2026-12-28',source:'fixture',kind:'보고'});
 assert.match(compareRoles(before,next),/수치 입력 제외 1개/);
 const rollover=structuredClone(next);
 rollover.reviewed='2026-12-30';
 rollover.results.NDX.model='v3';
 const report=compareRoles(before,rollover);
 assert.equal(report.match(/제안 v232/g)?.length,1);
 assert.match(report,/이전 검토판 · 직접 입력 1개 · 미사용 46개/);
 rollover.results.NDX.asOf='2026-12-29';
 assert.doesNotMatch(compareRoles(before,rollover),/제안 v232/);
 next.reviewed='2026-12-28';
 assert.throws(()=>compareRoles(before,next));
 next.reviewed=before.reviewed;
 next.results.NDX.rows[1]=next.results.NDX.rows[0];
 assert.throws(()=>compareRoles(before,next));
});

test('B500 keeps WTS bounds distinct and dates the two public coordinates',async()=>{
 const {wtsAvailableAt,wtsEvidence,splitValuation}=await import('../src/phase25/sox-sensitivity.mjs');
 const {sourceReview}=await import('../src/phase25/route-checks.mjs');
 const at=Date.parse(wtsAvailableAt),r=sourceReview(null,wtsAvailableAt);
 assert.deepEqual([r.total,r.published,r.dated,r.queue.uniqueSourceTasks],[81,50,29,72]);
 assert.equal(sourceReview(null,new Date(at-1).toISOString()).total,79);
 assert.equal(wtsEvidence(at-1),null);
 assert.match(wtsEvidence(at).text,/약 27배.*12배 미만/);
 const proxy=valuationSignal('2026-12-28','2026-12-29',new Date(at));
 const read=(time,group=[proxy])=>splitValuation([group],time,'2026-12-28');
 assert.deepEqual(read(at).signs,[1,-1]);
 assert.equal(read(at-1),null);
 assert.equal(read(at,[proxy,proxy]),null);
 assert.equal(read(at,[proxy,{id:'sox_forward_pe'}]),null);
 assert.equal(read(Date.parse(valuationExpiresAt)),null);
});

test('B509 publication without measurement date remains separate from the dated NTM signal',async()=>{
 const {priorValuation}=await import('../src/phase25/valuation-signal.mjs');
 const {sourceReview}=await import('../src/phase25/route-checks.mjs');
 const at='2026-12-29T20:15:27.441Z',now=Date.parse(at);
 assert.equal(priorValuation(now-1),null);
 assert.match(priorValuation(now).text,/18\.1배.*평가일 미확인/);
 assert.deepEqual(valuationSignal('2026-12-28','2026-12-29',now).fields,[16.8,18.2]);
 const r=sourceReview(null,at);
 assert.deepEqual([r.total,r.published,r.dated,r.queue.uniqueSourceTasks],[82,51,29,73]);
});

test('v127 aligns six reports by month and keeps flat, future and duplicate readings out',async()=>{
 const {inflationScenarios}=await import('../src/phase25/inflation-breadth.mjs');
 const held=['cpi','ppi','pce'].flatMap(f=>['headline','core'].map(k=>({id:f+'_'+k,source:f,classification:'보고',
  priceHistory:[{period:'2026-12',mom:'하락'},{period:'2026-11',mom:'상승',annual:'하락'}]})));
 const run=()=>inflationScenarios(held,'2026-12-28');
 held[0].priceHistory[1].mom='보합';
 const [mom,annual]=run();
 assert.equal(mom.period,'2026-11');
 assert.equal(mom.choices.size,5);
 assert.equal(mom.choices.get('ppi_core'),-1);
 assert.equal(annual.choices.get('ppi_core'),1);
 held[1].priceHistory[1].annual=null;
 assert.equal(run().length,1);
 held[0].priceHistory.push(held[0].priceHistory[0]);
 assert.deepEqual(run(),[]);
});

test('v128 paired multiples stay separate from dated observations',async()=>{
 const {pairedValuation}=await import('../src/phase25/valuation-signal.mjs');
 assert.equal(pairedValuation(new Date('2026-12-29T20:46:11Z')),null);
 const pair=pairedValuation(new Date('2026-12-29T20:46:12Z'));
 assert.match(pair.text,/17배.*16.6배.*0.4배.*기준일/);
 assert.equal(pair.asOf,undefined);
});

test('public comparison separates same-date price corrections from later reference reports',async()=>{
 const {compareRoles,publicRoles}=await import('../scripts/phase25-input-transition.mjs');
 const {trackerDefinitions}=await import('../src/phase25/tracker-model.mjs');
 const definitions=trackerDefinitions.map(({id})=>({id,role:'미사용',sessions:[]}));
 const fx=definitions.find(d=>d.id==='usdkrw');
 fx.role='직접 입력';
 fx.observation={date:'2026-12-24',previousDate:'2026-12-23',source:'H.10',classification:'보고',
  values:[1333.06],unit:'KRW/USD',publishedPair:{previousValue:1339.2}};
 fx.reference={date:'2026-12-29',display:'1337.14 KRW/USD',source:'Yahoo',kind:'보고',note:'NOT_EXPORTED'};
 const vix=definitions.find(d=>d.id==='vix');
 vix.reference={date:'2026-12-30',source:'Yahoo',kind:'보고',display:'16.82 점'};
 const r={asOf:'2026-12-29',model:'v3',definitions};
 const a=publicRoles({date:'2026-12-31',results:{NDX:r,SPX:r}});
 assert.ok(!JSON.stringify(a).includes('NOT_EXPORTED'));
 assert.equal(a.results.NDX.rows.find(d=>d.id==='vix').reference.afterCutoff,true);
 const b=structuredClone(a),row=b.results.NDX.rows.find(d=>d.id==='usdkrw');
 const bound=structuredClone(a);
 const input=bound.results.NDX.rows.find(d=>d.id==='usdkrw');
 input.binding={file:'portfolio-public-history.json',ticker:'USDKRW'};
 input.source='Federal Reserve H.10 DEXKOUS';
 assert.match(compareRoles(a,bound),/직접 입력 게시 경로 연결 변경/);
 for(const patch of [{date:'2026-12-30'},{previous:input.date},{kind:'추정'},{source:'Yahoo Finance KRW=X'},
   {binding:{file:input.binding.file}},{binding:{...input.binding,ticker:'KRW=X'}},
   {binding:{...input.binding,file:'recent-usdkrw-history.json'}},{pair:{...input.pair,unit:'USD'}}]){
  const bad=structuredClone(bound);
  Object.assign(bad.results.NDX.rows.find(d=>d.id==='usdkrw'),patch);
  assert.throws(()=>compareRoles(a,bad),/시점·역할/);
 }
 row.pair.current+=1;
 row.reference.kind='추정';
 row.reference.display='1338.00 KRW/USD';
 const report=compareRoles(a,b);
 for(const key of ['직접 입력 관측값·단위 변경','참고 출처·분류 변경','참고 표시값 변경'])assert.ok(report.includes(key+' 1개'));
 assert.doesNotMatch(report,/- 수치 입력 (추가|제외)/);
 const old=structuredClone(a);
 old.format='InvestLab-public-roles-1';
 for(const result of Object.values(old.results))for(const d of result.rows){delete d.reference;delete d.pair;}
 assert.match(compareRoles(old,b),/이전 형식 포함/);
 row.reference.date='2026-12-30';
 assert.throws(()=>compareRoles(a,b),/usdkrw/);
});
