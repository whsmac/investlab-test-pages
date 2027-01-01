import {releaseOutcomes} from '../src/phase25/release-outcomes.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {rateAdjustment,breadthAdjustment} from '../src/phase25/rate-events.mjs';
import {inputRoutes,routeCsv,routeComparison} from '../src/phase25/input-routes.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';

function fixture(){
 const rows=[7,8,9,10,11,14,15,16,17,18].map((day,i)=>({date:'2026-12-'+String(day).padStart(2,'0'),close:100+i}));
 const item={...trackerDefinitions.find(r=>r.id==='us10y'),status:'정상',estimated:false,
  rows:rows.map(({date},i)=>({date,value:5-i*.01}))};
 const items=new Map([['us10y',item]]);
 const coverage={used:[{id:'us10y',date:rows.at(-1).date,source:'example'}],excluded:[]};
 return {rows,item,items,coverage};
}
test('v16 pairs observed closes and moves the evening release to the next session',()=>{
 const {rows,item,items,coverage}=fixture();
 const compute=()=>rateAdjustment(rows,[-1,0,1],items,coverage);
 assert.deepEqual(compute().factors,[.75,1,1]);
 assert.equal(compute().sessions.at(-1).date,'2026-12-18');
 item.rows.pop();
 assert.equal(compute().sessions.length,3);
 item.rows[6].breakBefore=true;
 assert.equal(compute(),null);
 item.private=true;
 assert.equal(compute(),null);
});
test('47 routes distinguish release-only evidence and never export private fields',()=>{
 const {rows,items,coverage}=fixture();
 coverage.events=rateAdjustment(rows,[1],items,coverage);
 coverage.used[0].privateField='DO_NOT_EXPORT';
 const routes=inputRoutes(coverage,true);
 assert.equal(new Set(routes.map(r=>r.route.id)).size,47);
 assert.equal(routes.find(r=>r.route.id==='fed_assets').role,'발표일만 사용');
 assert.equal(routes.find(r=>r.route.id==='us10y').role,'직접 입력');
 assert.ok(inputRoutes(coverage,false).every(r=>r.role==='미사용'));
 const file=routeCsv(routes,'NDX','2026-12-18','v16');
 assert.equal(file.trim().split('\r\n').length,48);
 assert.doesNotMatch(file,/DO_NOT_EXPORT/);
});

test('v18 requires aligned sessions, counts a joint release once and removes whole days',()=>{
 const {rows,items,coverage}=fixture();
 const peer={symbol:'SPX',rows:structuredClone(rows)};
 const compute=()=>breadthAdjustment(rows,[-1,0,1],items,coverage,peer);
 peer.rows[2].close=99;
 const r=compute();
 assert.equal(r.sessions.length,4);
 assert.deepEqual(r.factors,[.8125,1,1]);
 assert.equal(r.sessions[0].singleDirection,1);
 assert.equal(r.sessions[0].direction,0);
 assert.equal(r.sessions.at(-1).withoutClose,109*1.01);
 peer.rows.splice(1,1);
 assert.equal(compute().sessions.length,3);
 assert.equal(compute().sessions[0].withoutLast,undefined);
 peer.rows.splice(4,1);
 assert.equal(compute(),null);
});

test('v18 release outcomes stay within the issue date and stop at a break',()=>{
 const {rows,items,coverage}=fixture();
 const {sessions}=breadthAdjustment(rows,[1],items,coverage,{symbol:'NDX',rows});
 const read=()=>releaseOutcomes(sessions,rows,rows[7].date);
 assert.deepEqual(read()[0].outcomes.map(r=>r.session),[1,5]);
 assert.equal(read().length,3);
 assert.equal(read()[1].ids.length,2);
 rows[4].breakBefore=true;
 assert.deepEqual(read()[0].outcomes.map(r=>r.session),[1]);
 assert.equal(read()[1].outcomes.length,0);
});

test('1.5 B281 maps CDX and sentiment diagnostic aliases without leaking query strings',async()=>{
 const {parseIntakeAuditPreview}=await import('../src/market/phase15-intake-audit-preview.mjs');
 const blank={stored:false,formalOutcome:null};
 const completedAt='2026-12-29T14:25:00.000Z';
 const items=trackerDefinitions.map(({id})=>({...blank,id,checks:[]}));
 const add=(id,feed,url)=>items.find(r=>r.id===id).checks.push({feed,stored:false,status:'retry',
  kind:'보고',scope:'indicator',httpStatus:403,observation:null,sourceThrough:null,publishedOn:null,retrievedAt:null,sourceUrl:url});
 const url='https://irates.today/cds_series.json';
 add('cdx_ig','cdx_ig',url);
 add('cdx_hy','cdx-note',url+'?key=excluded');
 add('fear_greed','fng-source',null);
 const read=()=>parseIntakeAuditPreview({...blank,items,completedAt,format:'P15_TRACKER_INTAKE_AUDIT_1'},Date.parse(completedAt)).items;
 assert.equal(read().get('cdx_ig')[0].sourceUrl,url);
 assert.equal(read().get('cdx_hy')[0].sourceUrl,null);
 add('cdx_hy','cdx_ig',url);
 assert.throws(read);
});

test('v19 uses the verified policy interval without adding a target level or a second vote',()=>{
 const {rows,items,coverage}=fixture();
 const peer={symbol:'SPX',rows};
 const compute=()=>breadthAdjustment(rows,[1],items,coverage,peer,true);
 const events=compute();
 assert.deepEqual(events.sessions.map(v=>v.date),['2026-12-10','2026-12-15','2026-12-18']);
 const routes=inputRoutes({...coverage,events},true);
 assert.equal(routes.find(v=>v.route.id==='fed_target_range').role,'변경 효력일 사용');
 assert.equal(coverage.used.length,1);
 assert.match(routeCsv(routes,'NDX','2026-12-18','v19'),/FRED DFEDTARL/);
 rows.push({date:'2026-12-29',close:108});
 assert.equal(compute(),null);
});
test('older macro edition cannot overlap any manual held indicator',async()=>{
 const {remainingHeld}=await import('../src/phase25/held-scenario.mjs');
 const entries=['m2','fed_assets','btc','us2y'].map(id=>({id,usage:'양쪽 보류'}));
 const session=[{entries},{entries}];
 assert.deepEqual(remainingHeld(session,[entries[0],entries[1],entries[3]]),[entries[2]]);
 assert.throws(()=>remainingHeld(session,[entries[0],entries[0]]));
 assert.throws(()=>remainingHeld(session,[{id:'other'}]));
});

test('paired issued bins require both forecasts before the actual close and use only prior trend',async()=>{
 const {issuedBins}=await import('../src/phase25/records.mjs');
 const history=Array.from({length:23},(_,i)=>({date:'2026-12-'+String(i+1).padStart(2,'0'),close:i<=20?100+i:90}));
 const a={date:'2026-12-21',symbol:'NDX',model:'a',created:'2026-12-21T21:00:00.000Z',values:[120,125,129]};
 const b={...a,model:'b',created:'2026-12-22T18:00:00.000Z',values:[120,98,90]};
 const read=(model,peer,trend)=>issuedBins([a,b,a,{...b,symbol:'SPX'}],history,{symbol:'NDX',model,peer,trend});
 assert.equal(read('a',null,'1').length,2);
 assert.deepEqual(read('a','b','1').map(([i,v])=>[i,v.count,v.hits]),[[2,1,0]]);
 assert.deepEqual(read('b','a','1'),[[2,{count:1,hits:1,error:0}]]);
 assert.deepEqual(read('a','b','-1'),[]);
 const paired=issuedBins([a,b,a],history,{symbol:'NDX',model:'a',peer:'b',paired:true});
 assert.equal(paired.length,1);
 assert.deepEqual(paired[0][1].comparison,{wins:0,losses:1,ties:0,peerHits:1,peerError:0});
});

test('B282 preserves separate upper and lower rate evidence and filters future audit times',async()=>{
 const {parseIntakeAuditPreview}=await import('../src/market/phase15-intake-audit-preview.mjs');
 const {rateUrls}=await import('../src/market/phase15-account-pairs.mjs');
 assert.throws(()=>rateUrls('2026-12-28','2026-12-27'));
 const [low,high]=rateUrls('2026-12-28');
 const blank={stored:false,formalOutcome:null},completedAt='2026-12-29T14:25:00.000Z';
 const items=trackerDefinitions.map(({id})=>({...blank,id,checks:[]}));
 const pair={feed:'bounds',stored:false,status:'checked',scope:'indicator',kind:'보고',
  httpStatus:null,observation:'2026-12-28',publishedOn:null,sourceThrough:null,sourceUrl:low,
  peerSourceUrl:high,retrievedAt:completedAt,peerRetrievedAt:completedAt};
 items.find(v=>v.id==='fed_target_range').checks.push(pair);
 const read=()=>parseIntakeAuditPreview({...blank,items,completedAt,format:'P15_TRACKER_INTAKE_AUDIT_1'},Date.parse(completedAt)).items;
 const row=read().get('fed_target_range')[0];
 assert.deepEqual([row.sourceUrl,row.peerSourceUrl],[low,high]);
 pair.peerRetrievedAt='2026-12-30T00:00:00.000Z';
 assert.throws(read);
});

test('v20 admits only complete dated 1.5 receipt pairs, once and after readback',async()=>{
 const {receiptCalendar}=await import('../src/phase25/receipt-calendar.mjs');
 const {RECURRING_RECEIPTS}=await import('../src/market/phase15-recurring-receipts.mjs');
 const date='2026-12-31',rows=RECURRING_RECEIPTS.filter(v=>v.publishedOn===date&&['fed_assets','fed_treasuries'].includes(v.id)).map(r=>({...r}));
 const n=receiptCalendar('2027-01-01',[]).length;
 assert.equal(receiptCalendar('2027-01-01').length,n+1);
 assert.equal(receiptCalendar(date,rows).length,n);
 assert.equal(receiptCalendar('2027-01-01',rows.slice(0,1)).length,n);
 const next=receiptCalendar('2027-01-01',rows);
 assert.equal(next.length,n+1);
 assert.equal(next.at(-1)[5],true);
 assert.equal(receiptCalendar('2027-01-01',[...rows,rows[0]]).length,n);
 rows[1].last='2026-12-29';
 assert.equal(receiptCalendar('2027-01-01',rows).length,n);
});

test('v22 repeated publications split their weight and joint dates stay single',async()=>{
 const {balanceReleases}=await import('../src/phase25/rate-events.mjs');
 const event=(...ids)=>({ids});
 const day=(...events)=>({direction:-1,events});
 const a=event('fed_assets','fed_treasuries'),b=event('sofr');
 const sample={sessions:[day(a),day(a),day(b)],other:[day(),day(),day()]};
 const result=balanceReleases(sample,[1,-1,0]);
 assert.deepEqual(result.sessions.map(d=>d.share),[.125,.125,.25]);
 assert.deepEqual(result.factors,[.75,1,1]);
 sample.sessions.push(day(a,b));
 assert.equal(balanceReleases(sample,[1]).sessions.length,4);
 assert.equal(balanceReleases(null,[1]),null);
});

test('v22 public receipt annotations never expose account keys or create numerical inputs',async()=>{
 const {heldEvidence}=await import('../src/phase25/held-evidence.mjs');
 const notes=trackerDefinitions.map(d=>heldEvidence(d.id)).filter(Boolean);
 assert.equal(notes.length,42);
 assert.match(heldEvidence('cdx_hy'),/2024-09-03~2026-12-23.*2026-12-28 기준.*환산 스프레드 추정/);
 assert.match(heldEvidence('algo_buying'),/12-21 기준.*12-22 발표.*시나리오 추정/);
 assert.match(heldEvidence('nasdaq100_growth_margin'),/기준일 미확인.*발표일 미확인.*전망 출처와 순이익률 미확인/);
 assert.match(heldEvidence('gpu_price'),/호가 표본 보고.*체결가 미확인/);
 assert.match(heldEvidence('sox_forward_pe'),/수치 제외/);
 for(const id of ['nasdaq','sox','dow'])assert.match(heldEvidence(id),/2026-12-28 기준 · 보고 자료.*거래일 일치/);
 assert.match(heldEvidence('cnn_fear_greed'),/2026-12-24 기준.*부분 관측일 제외/);
 assert.match(heldEvidence('btc_etf'),/CoinBoss.*Farside/);
 assert.match(heldEvidence('nasdaq100_futures'),/NQ=F.*정산가/);
 assert.match(heldEvidence('hy_spread'),/BAMLH0A0HYM2.*발표 시점 미확인/);
 assert.match(heldEvidence('vix'),/VIXCLS.*2026-12-08 기준.*개인용/);
 for(const id of ['bank_reserves','tga'])assert.match(heldEvidence(id),/12-30 기준.*12-31 발표.*보고.*수요일 잔액/);
 for(const id of ['retail_buying','pension_buying','institutional_buying','margin_debt'])
  assert.match(heldEvidence(id),/09-30 기준.*12-10 발표.*추정.*연준 Z.1/);
 for(const id of ['dram_price','nand_price'])assert.match(heldEvidence(id),/2026-11 기준.*보고.*생산자물가지수/);
 assert.match(heldEvidence('fear_greed'),/발표일 미확인.*보고.*CNN 주식 심리와 별도/);
 assert.doesNotMatch(notes.join(' '),/board_h6_releases|https:|[a-f0-9]{32}/);
 assert.match(heldEvidence('nasdaq100_forward_pe'),/추정/);
 assert.match(heldEvidence('cpi_core'),/결측/);
 assert.match(heldEvidence('m2'),/2026-12-22 발표/);
});

test('v24 weak joint moves reduce a vote, without shifting it to other sessions',async()=>{
 const {balanceReleases}=await import('../src/phase25/rate-events.mjs');
 const day=()=>({change:-1,peerChange:-2,yield:{bp:4},direction:-1,events:[{ids:['sofr']}]});
 const sample={sessions:Array.from({length:4},day),other:Array.from({length:7},day)};
 sample.sessions[0].yield.bp=1;
 const plain=balanceReleases(sample,[1,-1,1],100);
 const result=balanceReleases(sample,[1,-1,1],100,true);
 assert.equal(result.sessions[0].strength,.25);
 assert.equal(result.sessions[0].share,plain.sessions[0].share);
 assert.ok(result.factors[0]>plain.factors[0]);
 assert.equal(result.factors[1],1);
 assert.equal(result.sessions[0].withoutLast,.75);
 assert.equal(plain.sessions[0].strength,undefined);
 sample.sessions[1].peerChange=NaN;
 assert.equal(balanceReleases(sample,[1],100,true),null);
});

test('v31 uses only other sessions for its baseline and never amplifies v29',async()=>{
 const {balanceReleases}=await import('../src/phase25/rate-events.mjs');
 const day={change:-2,peerChange:-3,yield:{bp:4},direction:-1,events:[{ids:['m2']}]};
 const other=Array.from({length:10},()=>({...day,change:-1,peerChange:-1,yield:{bp:1},events:[]}));
 const sample={sessions:[day,day,day],other};
 const run=(data,excess)=>balanceReleases(data,[1],100,true,null,false,excess);
 const v=run(sample,true);
 assert.deepEqual(v.sessions[0].excess.baseline,[1,1,1]);
 assert.equal(v.sessions[0].excess.ratio,.5);
 assert.ok(v.factors[0]>run(sample,false).factors[0]);
 assert.equal(run({...sample,other:other.slice(1)},true),null);
 assert.equal(day.excess,undefined);
});

test('v38 pairs the same intervening closes and preserves standalone outcomes',async()=>{
 const {pairedReleases}=await import('../src/phase25/release-outcomes.mjs');
 const {rows,items,coverage}=fixture();
 const {sessions}=breadthAdjustment(rows,[1],items,coverage,{symbol:'NDX',rows});
 const peer=rows.map(r=>({...r,close:100}));
 const read=()=>pairedReleases(sessions,rows,peer,rows[7].date)[0].outcomes;
 assert.equal(read()[1].spread,read()[1].change);
 peer[4].breakBefore=true;
 assert.equal(read()[0].peerChange,0);
 assert.equal(read()[1].spread,undefined);
 assert.ok(Number.isFinite(read()[1].change));
});

test('v39 separates matched returns and controls, skipping collisions and missing sessions',async()=>{
 const {matchedDays,timingChoices}=await import('../src/phase25/release-delay.mjs');
 const sessions=[1,2,5,7,9].map(date=>({date,events:[{ids:['sofr']}]}));
 const other=[3,6,8,...Array.from({length:10},(_,i)=>i+11)].map(date=>({date,previous:date-1}));
 const sample={sessions,other};
 const r=matchedDays(sample,sessions);
 assert.deepEqual(r.skipped,[1,9]);
 assert.deepEqual(r.later.map(d=>d.date),[3,6,8]);
 assert.equal(r.other.length,10);
 assert.equal(matchedDays({...sample,other:other.slice(1)},sessions),null);
 assert.equal(matchedDays({...sample,other:other.slice(0,-1)},sessions),null);
 assert.equal(matchedDays({...sample,omitted:1},sessions),null);
 assert.equal(other[0].events,undefined);
 const choices=timingChoices({events:r.same.map(d=>d.events),immediate:{closes:[1]},delayed:{closes:[2]}});
 assert.deepEqual(choices.map(c=>c.closes),[[1],[2]]);
 assert.deepEqual([...choices[0].calendar],['sofr']);
});

test('v71 compares frozen input metadata irrespective of order, never assumes absent evidence',async()=>{
 const {issuedBins}=await import('../src/phase25/records.mjs');
 const history=[{date:'2026-12-21',close:100},{date:'2026-12-22',close:101}];
 const inputs=['sp500','nasdaq100'];
 const a={date:history[0].date,symbol:'NDX',model:'a',created:'2026-12-21T21:00:00.000Z',values:[100,101],
  inputs,evidence:inputs.map(id=>({id,source:'Yahoo Finance',date:history[0].date,estimated:false}))};
 const b={...a,model:'b',inputs:[...inputs].reverse(),evidence:[...a.evidence].reverse()};
 const compare=()=>issuedBins([a,b],history,{symbol:'NDX',model:'a',peer:'b',paired:true,sameInputs:true});
 assert.equal(compare()[0][1].comparison.ties,1);
 b.evidence[0]={...b.evidence[0],estimated:true};
 assert.deepEqual(compare(),[]);
 delete b.evidence;
 assert.deepEqual(compare(),[]);
});

test('v87 separates missing, neutral and effective confirmation',async()=>{
 const {followReview}=await import('../src/phase25/rate-events.mjs');
 const day={share:.2,strength:.5,sectors:{support:.4},direction:1,follow:{date:'2026-12-02',confirmed:true}};
 const r=followReview([day,{...day,follow:{date:null,confirmed:false}},{...day,strength:0}]);
 assert.deepEqual([r.paired,r.confirmed,r.eligible],[2,2,1]);
 assert.ok(Math.abs(r.rows[0].weight-.04)<1e-9);
 assert.equal(followReview([{}]),null);
});

test('v88 compares ten identical rate dates without bridging index gaps',async()=>{
 const {policyIndex}=await import('../src/phase25/policy-index.mjs');
 const rows=Array.from({length:10},(_,i)=>({date:'2026-10-'+(10+i),close:100+i}));
 const indices=new Map([['NDX',rows],['SPX',rows.map(r=>({...r}))]]);
 assert.equal(policyIndex(rows,indices).bothUp,9);
 indices.get('SPX')[5].breakBefore=true;
 assert.equal(policyIndex(rows,indices),null);
 indices.get('SPX').splice(5,1);
 assert.equal(policyIndex(rows,indices),null);
});

test('v89 detects dependence on one dominant case without changing its weight',async()=>{
 const {caseReview}=await import('../src/phase25/case-review.mjs');
 const cases=[2,-1,-1].map(v=>({futurePathPct:Array(10).fill(v)})),weights=[6,2,2];
 const r=caseReview(cases,weights);
 assert.equal(r.horizons[2].reversals,1);
 assert.equal(r.horizons[2].low,-1);
 assert.deepEqual(weights,[6,2,2]);
 assert.equal(caseReview(cases,[0,2,2]),null);
});

import {releaseRisk,fundReplay,riskPeriod} from '../src/phase25/release-risk.mjs';

function riskFixture(){
 const date=i=>'2026-12-'+String(i).padStart(2,'0');
 const row=i=>({date:date(i),previous:date(i-1),change:i<6?-2:1,peerChange:1,yield:{bp:2},events:[]});
 const sessions=[2,3,4,5].map(row);
 sessions.forEach((d,i)=>d.events.push({ids:i?['cpi_core','cpi_headline']:['m2'],period:i?'2026-11':null,
  source:'source',url:'https://example.org',date:d.date}));
 const other=Array.from({length:10},(_,i)=>row(i+7));
 const prices=Array.from({length:16},(_,i)=>({date:date(i+1),close:100+i,splitFactor:1}));
 return {sample:{sessions,other,buffer:[row(6)]},prices};
}
test('release risk keeps simultaneous reports together and marks incomplete exclusions',()=>{
 const {sample}=riskFixture();
 sample.sessions[0].events.push(sample.sessions[1].events[0]);
 assert.equal(releaseRisk(sample,'2026-12-16',100),null);
 sample.sessions[0].events[1]={...sample.sessions[0].events[1],date:'2026-12-02'};
 const r=releaseRisk(sample,'2026-12-16',100);
 assert.equal(r.observations.length,4);
 assert.equal(r.points,2);
 assert.equal(r.stable,false);
 assert.match(riskPeriod(r.observations[0].events[0]),/미확인/);
 sample.other[0].previous=sample.sessions.at(-1).date;
 assert.equal(releaseRisk(sample,'2026-12-16',100),null);
});
test('fund replay needs matching consecutive unsplit quotes through the baseline',()=>{
 const {sample,prices}=riskFixture();
 const risk=releaseRisk(sample,'2026-12-16',100);
 assert.equal(fundReplay(risk,sample,prices,'QLD').event.worst.simple,-4);
 assert.equal(fundReplay(risk,sample,prices,'TQQQ').event.worst.simple,-6);
 assert.equal(fundReplay(risk,sample,prices.slice(1),'TQQQ'),null);
 prices[3].splitFactor=2;
 assert.equal(fundReplay(risk,sample,prices,'QLD'),null);
});

import {holdingStress} from '../src/phase25/release-risk.mjs';
test('holding replay leaves cash unchanged and rejects a different close date',()=>{
 const quote={close:50,date:'2026-12-28'};
 const replay={asOf:quote.date,event:{worst:{change:-10}},control:{worst:{change:-5}}};
 assert.deepEqual(holdingStress(replay,quote,2,100).map(r=>[r.usd,r.pct]),[[-10,-5],[-5,-2.5]]);
 assert.equal(holdingStress(replay,quote,0,100)[0].pct,0);
 assert.equal(holdingStress(replay,{...quote,date:'2026-12-24'},2,100),null);
});

import {pairedStress} from '../src/phase25/paired-stress.mjs';
test('v106 and v108 use one first hit, a common recovery day and five full later sessions',()=>{
 const {sample}=riskFixture();
 const rows=Array.from({length:54},(_,i)=>({date:new Date(Date.UTC(2026,9,25+i)).toISOString().slice(0,10),close:100}));
 const cases=[0,11,22].map((start,i)=>{
  rows[start+(i===2?6:1)].close=96;
  return {end:rows[start].date,outcomeEnd:rows[start+10].date,futurePathPct:rows.slice(start+1,start+11).map(r=>r.close-100)};
 });
 const peer=rows.map(r=>({...r}));
 for(let i=13;i<=17;i++)peer[i].close=98;
 const read=()=>pairedStress(new Map([['NDX',rows],['SPX',peer]]),'NDX',cases,{weights:[1,2,3],events:sample});
 const r=read();
 assert.equal(r.event.horizons.at(-1).count,3);
 assert.deepEqual(r.event.recovery,{eligible:2,recovered:1,late:1,weight:null});
 peer[2].breakBefore=true;
 assert.equal(read(),null);
});

test('tracker CSV keeps reviewed public quotes separate from the selected model',()=>{
 const used=[{id:'nasdaq100',date:'2026-12-29',source:'Yahoo Finance',fields:[27755.76953125],unit:'pt',estimated:false}];
 const routes=inputRoutes({used,excluded:[{id:'srf',reason:'이력 없음'}]},true);
 const csv=routeCsv(routes,'NDX','2026-12-29','v3');
 const row=id=>csv.split('\r\n').find(line=>line.includes('"'+id+'"')).split('","');
 assert.equal(row('nasdaq100')[18],'27755.76953125');
 assert.equal(row('nasdaq100')[20],'27755.77 pt');
 assert.match(row('nasdaq100')[25],/소수 둘째 자리 일치/);
 assert.equal(routes.find(r=>r.route.id==='nasdaq100').reference.conflict,false);
 const changed=inputRoutes({used:[{...used[0],fields:[27747.73]}],excluded:[]},true);
 assert.equal(changed.find(r=>r.route.id==='nasdaq100').reference.conflict,true);
 assert.equal(row('srf')[18],'');
 assert.equal(row('srf')[20],'0 USD 백만');
 assert.equal(row('btc_etf')[20],'일별 순유입 미확정');
 assert.equal(row('fear_greed')[21],'2026-12-31');
 assert.equal(row('fear_greed')[18],'');
 assert.equal(row('cpi_core')[21],'2026-11');
 assert.equal(routes.filter(r=>r.input).length,1);
});

test('1.5 a649311b keeps the new trade sample apart from the reported CDX series',()=>{
 const routes=inputRoutes({used:[],excluded:[]},false);
 const ref=id=>routes.find(r=>r.route.id===id).reference;
 assert.equal(ref('nasdaq').date,'2026-12-29');
 assert.equal(ref('nasdaq').display,'24936.33 pt');
 assert.match(ref('cdx_ig').note,/56\.45bp/);
 assert.equal(ref('cdx_hy').display,'105.94 가격 포인트');
 assert.match(ref('cdx_hy').note,/105\.95 \(단위 미확정\)/);
 assert.ok(ref('cdx_hy').comparisonUrl!==ref('cdx_hy').url);
});

test('public comparisons preserve the Wednesday balance and separate quarterly reports from forecasts',()=>{
 const rows=inputRoutes({used:[],excluded:[]},false);
 const ref=id=>rows.find(r=>r.route.id===id).reference;
 assert.equal(ref('bank_reserves').display,'3006153 USD 백만');
 assert.match(ref('bank_reserves').note,/주 평균 2950373/);
 assert.match(ref('tga').note,/주 평균 900374/);
 assert.equal(ref('sp500_forward_pe').kind,'보고/선행 추정');
 const growth=ref('nasdaq100_growth_margin');
 assert.equal(growth.display,'EPS 성장률 40.5%');
 assert.match(growth.note,/2026-09-30.*22.3% \(87\/99개사\).*22.7% \(88\/99개사\)/);
 assert.match(growth.comparisonUrl,/filings\.report/);
});

test('1.5 c8ecc178 quotes the corrected close and preserves inflation release gaps',()=>{
 const rows=inputRoutes({used:[],excluded:[]},true,{},'2026-12-29');
 const ref=id=>rows.find(r=>r.route.id===id).reference;
 assert.equal(ref('sox').display,'9634.80 pt');
 for(const id of ['cpi_headline','cpi_core'])assert.match(ref(id).note,/22개 관측월 · 2026-10 공표 공백/);
 for(const id of ['ppi_headline','ppi_core','pce_headline','pce_core'])assert.match(ref(id).note,/24개 관측월 · 2026-10 [0-9.]+%/);
 assert.equal(ref('pce_headline').display,'3.8 %');
 assert.equal(ref('pce_core').display,'3.4 %');
 assert.equal(ref('ppi_core').kind,'보고/계산');
 assert.match(ref('fear_greed').note,/전망 기준일보다 늦음/);
 assert.doesNotMatch(ref('sox').note,/전망 기준일보다 늦음/);
});

test('reference changes keep observation dates, after-close releases and displayed units separate',()=>{
 const refs=day=>new Map(inputRoutes({used:[],excluded:[]},true,{},day).map(r=>[r.route.id,r.reference?.note]));
 const close=refs('2026-12-28'),next=refs('2026-12-29');
 for(const id of ['fed_assets','fed_treasuries','bank_reserves','tga']){
  assert.match(close.get(id),/2026-12-28 발표.*미국 장 마감 후.*종가 이후 발표/);
  assert.doesNotMatch(next.get(id),/종가 이후 발표/);
 }
 assert.match(next.get('tga'),/2026-12-16 924399.*-51874 USD 백만/);
 assert.match(next.get('m2'),/2026-12-22 발표.*\+91\.3 십억 USD/);
 assert.match(next.get('sofr'),/2026-12-24 4\.22 %.*대비 0 bp/);
 assert.doesNotMatch(next.get('sofr'),/12-28 발표/);
 assert.match(next.get('ppi_headline'),/2026-12-15 발표.*-0\.6%p/);
 assert.match(next.get('pce_headline'),/전월 대비 -0\.1%p/);
 assert.match(refs('2026-12-09').get('cpi_core'),/2026-12-10 발표.*종가 이후 발표.*전월 비교 제외/);
});

test('flow references retain separate periods, publication dates and source links without becoming inputs',()=>{
 const rows=inputRoutes({used:[],excluded:[]},true);
 const ref=id=>rows.find(r=>r.route.id===id).reference;
 assert.match(ref('retail_buying').comparisons[1].detail,/1.6 USD 십억.*기준일 2026-11-24 · 보도 2026-12-28/);
 assert.match(ref('algo_buying').note,/1개월.*16.5.*합산하지 않음/);
 assert.match(ref('institutional_buying').note,/CFTC ES·NQ/);
 const csv=routeCsv(rows,'NDX','2026-12-29','v3');
 for(const id of ['retail_buying','pension_buying','institutional_buying']){
  const line=csv.split('\r\n').find(l=>l.includes('"'+id+'"'));
  for(const c of ref(id).comparisons)assert.ok(line.includes(c.url)&&line.includes(c.detail));
  assert.equal(line.split('","')[18],'');
 }
});

test('Siblis retains month precision and LCH settlements never replace CDX market observations',async()=>{
 const {valuationHistory}=await import('../src/phase25/valuation-history.mjs');
 const history=valuationHistory(new Date('2026-12-30'));
 assert.match(history.rows.find(r=>r.source==='Siblis Research').text,/2026-11 월간.*19\.97배/);
 const rows=inputRoutes({used:[],excluded:[]},true);
 const ref=id=>rows.find(r=>r.route.id===id).reference;
 assert.match(ref('nasdaq100_forward_pe').comparisons[0].detail,/2026-11 월간 · 19\.97배/);
 assert.equal(ref('cdx_ig').display,'56.4 bp');
 assert.equal(ref('cdx_hy').display,'105.94 가격 포인트');
 assert.match(ref('cdx_ig').comparisons[0].detail,/S47 V1 5Y.*1\.019253/);
 assert.match(ref('cdx_hy').comparisons[0].detail,/정산가격 1\.059532/);
});

test('6f5e3bb keeps secondary conflicts and independent estimates outside the direct inputs',()=>{
 const rows=inputRoutes({used:[],excluded:[]},true,{},'2026-12-29');
 const ref=id=>rows.find(r=>r.route.id===id).reference;
 const cnn=ref('cnn_fear_greed');
 assert.equal(cnn.conflict,true);
 assert.equal(cnn.display,'49 점');
 assert.match(cnn.kind,/트래커 화면 · 종가 미확정$/);
 assert.match(cnn.note,/전일 마감 49점 · 1주 전 51점 · 1개월 전 30점 · 1년 전 46점/);
 assert.ok(cnn.comparisons.some(c=>c.detail.includes('44점')&&c.detail.includes('18:59 EST 장후')));
 assert.equal(cnn.changeLabel,undefined);
 const nq=ref('nasdaq100_futures');
 assert.ok(nq.conflict&&nq.comparisonHold&&!nq.changeLabel);
 assert.ok(nq.comparisons.some(c=>c.url.includes('help.yahoo.com')&&c.detail.includes('시간별 스냅샷')));
 assert.ok(nq.comparisons.some(c=>c.url.includes('cmegroup.com')&&c.detail.includes('일별 공보')));
 assert.equal(nq.display,'28021.25 pt');
 const pair=nq.comparisons.find(c=>c.url.includes('profitabul.com')&&c.detail.startsWith('2026-12-29 정규장'));
 assert.match(pair.comparisonUrl,/littlebirdtrading\.com/);
 assert.match(pair.detail,/28021\.25 pt .*28201\.50 pt .*180\.25 pt .*전망 기준일 이후 확인/);
 const later=nq.comparisons.find(c=>c.url===pair.comparisonUrl);
 assert.match(later.detail,/2026-12-29까지 공통 관측 6일 중 6일 불일치.*2026-12-30 정규장 마감 보고 28008\.00 pt .*전망 기준일 이후 관측/);
 assert.match(ref('nasdaq100_growth_margin').note,/구성사 기준 2026-12-30 · 2026-12-31 확인.*전망 기준일 이후 확인/);
 assert.match(ref('nasdaq100_growth_margin').comparisons[0].detail,/자료 기준 · 성장률 산정일 미확인/);
 assert.match(cnn.kind,/종가 미확정/);
 assert.equal(ref('btc_etf').conflict,true);
 assert.equal(ref('fear_greed').conflict,false);
 const csv=routeCsv(rows,'NDX','2026-12-29','v3');
 for(const [id,pattern] of [
  ['cnn_fear_greed',/49\.1점 .*51\.3점.*장중 49점 .*51\.4점.*feargreedflow\.com/],
  ['nasdaq100_growth_margin',/EPS 성장률 24\.1%.*매출 성장률 21\.3%.*순이익률 산출 제외/],
  ['nasdaq100_forward_pe',/18\.4배 자체 추정.*시계열 연결 제외/],
  ['hbm_price',/2026-12-26 보고.*공개 월별 계약가/],
  ['gpu_price',/180일 거래 표본 8건.*ccir\.io/]
 ]){
  const line=csv.split('\r\n').find(l=>l.includes('"'+id+'"'));
  assert.match(line,pattern);
  assert.equal(line.split('","')[18],'');
 }
});

test('d71ca8cc retains separate forecast vintages and does not promote a secondary quote',()=>{
 const routes=inputRoutes({used:[],excluded:[]},true,{},'2026-12-29');
 const ref=id=>routes.find(r=>r.route.id===id).reference;
 assert.equal(ref('pension_buying').display,'32 십억 USD');
 const revision=ref('pension_buying').comparisons.find(c=>c.url.includes('hkwdb.com'));
 assert.match(revision.detail,/2026-12-30 보도.*추정.*2026-12-15 63 → 2026-12-18 32 → 2026-12-28 12 십억 USD/);
 assert.equal(ref('cnn_fear_greed').conflict,true);
 assert.ok(ref('cnn_fear_greed').comparisons.some(c=>c.url.includes('fgscore.com')));
 assert.ok(ref('nasdaq100_forward_pe').comparisons.some(c=>c.detail.includes('18.9배 선행 추정')));
 assert.match(ref('nasdaq100').comparisons[0].detail,/전일 종가 표시 불일치/);
});

test('226048ff secondary readings remain comparisons with separate dates and units',()=>{
 const routes=inputRoutes({used:[],excluded:[]},true,{},'2026-12-29');
 for(const [id,domain,pattern] of [
  ['cnn_fear_greed','en.macromicro.me',/2026-12-30.*49\.14점 보고.*종가 미확인/],
  ['hbm_price','memoryindex.io',/2026-12-29.*2,103 USD 추정.*장기 계약가/]
 ]){
  const ref=routes.find(r=>r.route.id===id).reference;
  assert.match(ref.comparisons.find(c=>new URL(c.url).hostname===domain).detail,pattern);
  assert.doesNotMatch(ref.display,/49\.14|2,103/);
 }
});

test('aa2085e keeps valuation estimates, offers and executed medians out of current inputs',()=>{
 const routes=inputRoutes({used:[],excluded:[]},true,{},'2026-12-29');
 const detail=(id,host)=>{
  const r=routes.find(v=>v.route.id===id);
  assert.equal(r.role,'미사용');
  return r.reference.comparisons.find(c=>c.url.includes(host)).detail;
 };
 for(const id of ['nasdaq100_forward_pe','sox_forward_pe']){
  const text=detail(id,'dollarliquidity');
  assert.match(text,/추정.*12-28.*12-29.*수치 제외/);
  assert.doesNotMatch(text,/\d+\.\d+배/);
 }
 assert.match(detail('nasdaq100_forward_pe','chartrow'),/후행 P\/E 28\.2배 보고/);
 assert.match(detail('cnn_fear_greed','spxset'),/01:00 UTC.*추가 집계 제외/);
 assert.match(detail('gpu_price','ccir.io'),/28,500 USD 보고.*180일 거래 표본 8건/);
 assert.match(detail('gpu_price','gpudojo'),/12-30 조회.*호가.*체결가로 사용하지 않음/);
 assert.match(detail('cnn_fear_greed','finhacker'),/03:40 ET.*종가 미확인/);
});

test('71f8cf1c keeps the original CDX session and labels each quarterly net income observation',()=>{
 const rows=inputRoutes({used:[],excluded:[]},true,{},'2026-12-29');
 const ref=id=>rows.find(r=>r.route.id===id).reference;
 assert.equal(ref('cdx_hy').date,'2026-12-29');
 assert.ok(ref('cdx_hy').comparisons.some(r=>/2026-12-28 기준.*105\.96 가격 포인트.*346\.7bp/.test(r.detail)));
 const income=ref('nasdaq100_growth_margin').comparisons.find(r=>r.url.includes('preliminary-q4-2025'));
 assert.match(income.detail,/2026-02-11 기준.*2025-09-30 17% 보고.*2025-12-31 16% 당시 추정.*2026-03-31 20% 당시 추정/);
 assert.equal(income.detail.match(/% 보고/g).length,10);
 assert.equal(income.detail.match(/% 당시 추정/g).length,2);
});

test('313c40c3 close pairs stay in references, with a dated one-session comparison',()=>{
 const rows=inputRoutes({used:[],excluded:[]},false);
 for(const [id,prior,change] of [['dow','50481.92','-0.05%'],['nasdaq','25090.63','-0.61%'],['sox','9825.07','-1.94%']]){
  const row=rows.find(r=>r.route.id===id);
  assert.equal(row.role,'미사용');
  assert.equal(row.reference.date,'2026-12-29');
  assert.equal(row.reference.closeChange,'직전 거래일 대비 '+change);
  assert.ok(row.reference.note.includes('2026-12-28 보고 종가 '+prior+' pt · '+row.reference.closeChange));
 }
});

test('overview compares adjacent releases and preserves missing CPI months',()=>{
 const rows=inputRoutes({used:[],excluded:[]},false);
 const label=id=>rows.find(r=>r.route.id===id).reference.changeLabel;
 assert.equal(label('cpi_core'),'전월 공표 공백 · 비교 제외');
 assert.equal(label('pce_core'),'전월 대비 +0.1%p');
 assert.equal(label('tga'),'전주 대비 -51874 USD 백만');
 assert.equal(label('sofr'),'2026-12-24 대비 0 bp');
});

test('public changes retain quote units and distinguish delayed publication from the observation day',()=>{
 const rows=inputRoutes({used:[],excluded:[]},false,{},'2026-12-16');
 const ref=id=>rows.find(r=>r.route.id===id).reference;
 assert.equal(ref('cdx_ig').changeLabel,'2026-12-28 대비 +0.3 bp');
 assert.equal(ref('cdx_hy').changeLabel,'2026-12-28 대비 -0.02 가격 포인트');
 assert.equal(ref('vix').changeLabel,'직전 종가 대비 +1.27점');
 assert.equal(ref('vix').display,'16.82 점');
 assert.match(ref('vix').note,/전망 기준일보다 늦음.*15:15:01-06:00/);
 assert.equal(ref('margin_debt').changeLabel,'전월 대비 -6.05%');
 const pe=ref('nasdaq100_forward_pe');
 assert.equal(pe.changeLabel,'2026-11-10 대비 -0.57배');
 assert.equal(pe.lateRelease,false);
 assert.match(pe.note,/^2026-12-04 발표/);
 const next=inputRoutes({used:[],excluded:[]},false,{},'2026-12-21').find(r=>r.route.id==='nasdaq100_forward_pe').reference;
 assert.equal(next.changeLabel,'2026-12-02 대비 -1.26배');
 assert.match(next.note,/^2026-12-18 발표/);
 assert.equal(ref('cpi_core').lateRelease,false);
 assert.equal(ref('m2').lateRelease,true);
 assert.equal(ref('cnn_fear_greed').changeLabel,undefined);
});

test('public comparisons keep spot quotes, ETF issuance and revised forecasts on their own bases',()=>{
 const refs=day=>new Map(inputRoutes({used:[],excluded:[]},false,{},day).map(r=>[r.route.id,r.reference]));
 const before=refs('2026-12-29'),after=refs('2026-12-30');
 assert.equal(before.get('fed_target_range').changeLabel,'직전 결정 대비 +25 bp');
 assert.equal(before.get('institutional_buying').changeLabel,'ETF 순발행 전주 대비 +22.309 십억 USD');
 assert.equal(before.get('nand_price').changeLabel,'공개 호가 변동률 -1.48%');
 assert.equal(before.get('dram_price').changeLabel,'공개 호가 변동률 -0.05%');
 assert.equal(after.get('dram_price').changeLabel,'공개 호가 변동률 -1.51%');
 const pension=day=>refs('2026-12-'+day).get('pension_buying');
 const citation=(day,domain)=>pension(day).comparisons.find(c=>c.url.includes(domain)&&c.detail.includes('매수')).detail;
 assert.match(before.get('pension_buying').comparisonHold,/잔여 기간 일치 미확인/);
 assert.doesNotMatch(pension(26).note,/Goldman 2026-12-18/);
 assert.match(citation(26,'fa-mag.com'),/모델 기준일 미확인/);
 assert.match(citation(27,'fa-mag.com'),/12-18 모델 기준 .*12-27 확인/);
 const breakdown=day=>pension(day).comparisons.find(c=>c.detail.includes('월말 매수 21')).detail;
 assert.match(breakdown(29),/모델 기준일 미확인/);
 assert.match(breakdown(30),/12-15 전망 추정 내역 .*12-30 후속 보도/);
 assert.equal(after.get('pension_buying').changeLabel,'연말 전망 수정 -20 십억 USD');
 assert.equal(after.get('pension_buying').comparisonHold,undefined);
 for(const id of ['btc','nasdaq100_futures','cnn_fear_greed','retail_buying','btc_etf','sox_forward_pe','sp500_growth_margin','nasdaq100_growth_margin','hbm_price']){
  const ref=before.get(id);
  assert.equal(ref.changeLabel,undefined);
  assert.ok(ref.comparisonHold&&ref.note.includes(ref.comparisonHold),id);
 }
});

test('missing direct comparisons never inherit another source or count as zero',()=>{
 const reference={changeLabel:'다른 출처의 변동'};
 assert.ok(routeComparison({input:{},reference}).hold);
 assert.ok(routeComparison({}).hold);
 assert.deepEqual(routeComparison({input:{changeLabel:'0 bp'},reference}),{change:'0 bp'});
 assert.deepEqual(routeComparison({reference:{comparisonHold:'공백',changeLabel:'비교 제외'}}),{hold:'공백'});
});

test('public close pairs roll forward only when both endpoints are available',()=>{
 const refs=day=>new Map(inputRoutes({used:[],excluded:[]},false,{},day).map(r=>[r.route.id,r.reference]));
 const before=refs('2026-12-29'),after=refs('2026-12-30');
 for(const [id,price,change] of [['dow','49962.51','-0.98%'],['nasdaq','24729.82','-0.83%'],['sox','9491.35','-1.49%']]){
  const a=before.get(id),b=after.get(id);
  assert.equal(a.date,'2026-12-29');
  assert.ok(a.comparisons.some(c=>c.detail.includes(price)&&c.detail.includes('기준일 이후')));
  assert.equal(b.date,'2026-12-30');
  assert.equal(b.display,price+' pt');
  assert.equal(b.changeLabel,'직전 확인 종가 대비 '+change);
  assert.ok(b.comparisons.some(c=>c.detail.includes('2026-12-29 보고 종가')&&c.url));
  assert.ok(!b.comparisons.some(c=>c.detail.includes('기준일 이후')));
 }
 assert.ok(after.get('dow').comparisons.some(c=>c.detail.includes('1개월')));
});

test('valuation release dates stay separate from observation and lookup dates',()=>{
 const ref=(id,day)=>inputRoutes({used:[],excluded:[]},false,{},day).find(r=>r.route.id===id).reference;
 for(const [id,day,release] of [['sp500_forward_pe','2026-11-12','2026-11-13'],['sox_forward_pe','2026-12-27','2026-12-28']]){
  const earlier=ref(id,day);
  assert.ok(earlier.date<day&&earlier.lateRelease);
  assert.ok(earlier.note.includes(release)&&earlier.note.includes('기준일 이후 공개'));
  assert.equal(ref(id,release).lateRelease,false);
 }
 assert.match(ref('margin_debt','2026-12-29').note,/발표일 미확인/);
});

test('Treasury CMT and complete market weeks become visible only at their own cutoff',()=>{
 const refs=day=>new Map(inputRoutes({used:[],excluded:[]},false,{},day).map(r=>[r.route.id,r.reference]));
 const before=refs('2026-12-29'),after=refs('2026-12-30');
 assert.equal(before.get('us2y').display,'4.85 %');
 assert.equal(before.get('us2y').changeLabel,'2026-12-28 대비 0 bp');
 const rate=after.get('us2y');
 assert.equal(rate.date,'2026-12-30');
 assert.equal(rate.display,'4.83 %');
 assert.equal(rate.changeLabel,'2026-12-29 대비 -2 bp');
 assert.equal(rate.kind,'보고');
 assert.match(rate.url,/home.treasury.gov/);
 assert.match(rate.note,/20:44 UTC/);
 for(const [id,change] of [['dow','-0.29%'],['nasdaq','-1.20%'],['sox','-3.46%']]){
  const weeks=ref=>ref.comparisons.filter(c=>c.detail.includes(' · 1주 '));
  assert.equal(weeks(before.get(id)).length,0);
  const week=weeks(after.get(id));
  assert.equal(week.length,1);
  assert.ok(week[0].detail.includes('1주 '+change+' · 5개 확인 종가'));
  assert.match(week[0].detail,/2026-12-23 보고 종가 .*2026-12-30.*모델 입력 제외/);
 }
});

test('지표 상세는 사례별 별도 자료를 대조 성공으로 중복 집계하지 않는다',()=>{
 const start='2026-03-16',end='2026-04-13';
 const read=prior=>inputRoutes({used:[],excluded:[]},true,{
  cases:[{start,end}],previous:new Map([[end,prior]])
 },'2026-12-29');
 const rows=read('2026-04-10');
 const credit=rows.find(r=>r.route.id==='cdx_ig');
 assert.equal(credit.caseCounts.held,1);
 assert.equal(credit.caseCounts.extra,1);
 assert.equal(credit.caseCounts.supportedHolds,1);
 assert.equal(credit.caseCounts.pairs,0);
 assert.ok(credit.reason.includes(credit.caseCounts.detail));
 assert.equal(rows.find(r=>r.route.id==='margin_debt').caseCounts.pairs,1);
 assert.ok(read(end).every(r=>!r.caseCounts));
});

test('사례 목록은 직접 입력의 제외 구간과 참고 단일값을 구분한다',async()=>{
 const {caseStats}=await import('../src/phase25/case-overview.mjs');
 const direct=caseStats({input:{windows:{total:30,short:12,stale:0,discontinuous:0},comparable:18}});
 assert.equal(direct.held,12);
 assert.equal(direct.topReason,'관측 쌍 부족');
 assert.equal(direct.pairs,18);
 const reference=caseStats({caseCounts:{pairs:0,singles:2,held:28,supportedHolds:6}});
 assert.equal(reference.total,30);
 assert.equal(reference.pairs,0);
 assert.equal(caseStats({}),undefined);
});

test('case export separates direct direction votes from retrospective evidence and missing data',async()=>{
 const {caseColumns,caseFields}=await import('../src/phase25/case-overview.mjs');
 const direct=caseFields({input:{windows:{total:3,short:1,stale:0,discontinuous:0},
  comparable:2,directions:{same:1,opposite:0,flat:1},sessionOffsets:[{end:'2026-11-12'}]}});
 assert.equal(direct.length,caseColumns.length);
 assert.deepEqual(direct.slice(0,4),[3,2,0,1]);
 assert.deepEqual(direct.slice(6,9),[1,0,1]);
 assert.equal(direct.at(-2),1);
 assert.equal(direct.at(-1),'두 값 대조 가능');
 const ref=caseFields({caseCounts:{pairs:1,singles:0,held:2,publication:{before:0,after:1,unknown:0},
  supportedHolds:1,documentHolds:0,unmatched:1,unconfirmed:1}});
 assert.deepEqual(ref.slice(9),[0,1,0,1,0,1,1,undefined,'두 값 대조 가능']);
 assert.ok(caseFields({}).every(v=>v===''));
});

test('선택한 과거 사례에 관측이 빠진 경우 별도 근거를 당일 수치로 대체하지 않는다',async()=>{
 const {sessionRecord}=await import('../src/phase25/case-date.mjs');
 const {referenceCoverage}=await import('../src/phase25/case-coverage.mjs');
 const session={start:'2026-10-16',end:'2026-11-12'},asOf='2026-12-29',id='us2y';
 const previous=new Map([[session.end,'2026-11-11'],['2026-11-11','2026-11-10']]);
 const separateHistory=referenceCoverage(id,previous,[session],asOf);
 const record=sessionRecord({route:{id},separateHistory},session,asOf);
 assert.equal(record.role,'참고 보류');
 assert.equal(record.points.length,2);
 assert.equal(record.fromValue,undefined);
});

test('선택 사례 CSV는 음수와 0을 수치로 보존하고 보류값과 별도 근거를 구분한다',async()=>{
 const {selectedCaseCsv}=await import('../src/phase25/case-date.mjs');
 const record={role:'참고 대조',from:'2026-11-10',to:'2026-11-11',fromValue:3,toValue:0,unit:'%',source:'공개 자료',kind:'보고'};
 const csv=selectedCaseCsv('NDX','2026-12-29',{start:'2026-10-15',end:'2026-11-12'},[
  {id:'us2y',label:'미국 국채 2년물 금리',record},
  {id:'vix',label:'=VIX',record:{...record,role:'참고 보류',reason:'사례 종가 미확인',points:[
   {date:'2026-11-10',value:15,kind:'추정',source:'별도 자료',timing:'당시 공개 미확인'}]}}
 ]);
 const [,pair,held]=csv.split('\r\n');
 assert.match(pair,/"2026-11-10",3,"2026-11-11",0/);
 assert.match(pair,/,-300,"","bp"/);
 assert.match(held,/"'=VIX","참고 보류","2026-11-10","","2026-11-11",""/);
 assert.match(held,/사례 종가 미확인.*15 · 추정 · 별도 자료 · 당시 공개 미확인.*원자료 미보존/);
 assert.ok(!held.includes('-300'));
 assert.match(held,/,0,0,0,1,0(,""){13}$/);
});

test('사례 별도 근거 CSV는 문서·범위·0을 구분하고 모든 항목을 모델에서 제외한다',async()=>{
 const {evidenceCsv}=await import('../src/phase25/case-date.mjs');
 const point={date:'2026-11-01',source:'보관본',url:'https://example.org/',kind:'보도 추정',timing:'게시일 미확인'};
 const points=[{...point,metric:'문서',value:null},{...point,metric:'가격',value:{lower:10,upper:12}},{...point,metric:'증감',value:0}];
 const csv=evidenceCsv('NDX','2026-12-29',{start:'2026-10-16',end:'2026-11-12'},[
  {id:'hbm_price',label:'HBM',record:{role:'참고 보류',reason:'기간 불일치',points}},
  {id:'us10y',label:'국채',record:{role:'v3 비교'}}
 ]);
 const [,doc,range,zero,...rest]=csv.trim().split('\r\n');
 assert.deepEqual(rest,[]);
 assert.match(doc,/"문서","2026-11-01","",""/);
 assert.match(range,/"가격","2026-11-01",10,12,/);
 assert.match(zero,/"증감","2026-11-01",0,""/);
 for(const line of [doc,range,zero])assert.match(line,/"보도 추정","보관본".*"제외"$/);
});

test('표시 지표의 사례별 CSV는 게시 시작 전과 첫 관측을 구분하고 이후 수치를 소급하지 않는다',async()=>{
 const {directionReason,historyCsv}=await import('../src/phase25/case-date.mjs');
 const input={shortHistory:{first:'2026-08-11',ends:['2026-08-10','2026-08-11']}};
 assert.equal(directionReason(input,'2026-08-09','short'),'관측 쌍 부족');
 const sessions=input.shortHistory.ends.map(end=>({start:'2026-07-10',end}));
 const csv=historyCsv('NDX','2026-12-29',sessions,[{id:'us10y',label:'10년물',read:({end})=>({
  role:'v3 제외',direct:true,reason:directionReason(input,end,'short'),unit:'%',toValue:5,kind:'보고',source:'보관본'
 })}]);
 const lines=csv.trim().split('\r\n');
 assert.equal(lines.length,3);
 assert.match(lines[1],/게시 이력 시작 전/);
 assert.match(lines[2],/관측 1건 · 직전값 없음/);
 for(const line of lines.slice(1))assert.match(line,/"v3 제외","","","","","%","보고","보관본"/);
});

test('사례 대조 막대는 보류 자료를 수치 개수와 무관하게 한 번만 센다',async()=>{
 const {caseTotals}=await import('../src/phase25/case-date.mjs');
 assert.deepEqual(caseTotals([{direct:true},{direct:true,reason:'게시 전'},{status:'참고 단일값'},
  {reason:'보도 불일치',points:[{value:1},{value:2}]},{fromValue:0,toValue:1}]),
  {direct:1,pair:1,single:1,held:2});
});

test('한 달만 확인된 경우 검증 CSV도 기본 비교값을 비우고 출처와 0을 별도 근거에 보존한다',async()=>{
 const {referenceCasesCsv}=await import('../scripts/phase25-reference-coverage.mjs');
 const sessionEvidence={windows:[],kind:'보고',source:'공개 월보',unit:'%',missing:[{
  end:'2026-12-01',from:'2026-10',to:'2026-11',toValue:0,toUrl:'https://example.org/report',
  reason:'10월 관측 누락',partial:'to'
 }]};
 const csv=referenceCasesCsv({NDX:{asOf:'2026-12-29',definitions:[{id:'cpi_headline',connection:{sessionEvidence}}]}});
 assert.match(csv,/"2026-10","","2026-11","","%"/);
 assert.match(csv,/2026-11 · 확인된 월 · 0 · % · 보고 · 공개 월보.*https:\/\/example.org\/report/);
});

test('날짜별 공개 시점은 참고 대조만 집계하고 별도 수치와 시점 차이를 중복 합산하지 않는다',async()=>{
 const {dateBreakdown}=await import('../src/phase25/case-date.mjs');
 const pair={role:'참고 대조',from:'2026-01-01',to:'2026-01-02',fromValue:0,toValue:1};
 const readers=[{direct:true,reason:'이력 부족'},pair,
  {...pair,fromEdition:'2026-01-02',toEdition:'2026-01-05'},
  {role:'참고 보류',reason:'기간 차이',points:[{value:0},{value:2}]},
  {role:'참고 단일값',status:'참고 단일값'}].map(r=>({id:'btc',read:()=>r}));
 assert.deepEqual(dateBreakdown(readers,{end:'2026-01-03'}),{
  all:{direct:0,pair:2,single:1,held:2},timing:{before:0,after:1,unknown:1},
  support:{evidence:1,documents:0,unmatched:0},mixed:1,direction:{same:0,opposite:0,flat:0,excluded:1},offsets:[],excluded:['btc · 이력 부족']
 });
});

test('공개 확인 목록은 사후 공개와 짝을 이룬 미확인 값과 단일값을 보존하고 동일 출처·판본만 합친다',async()=>{
 const {addTimingReview,timingReviewRows}=await import('../src/phase25/timing-review.mjs');
 const index=new Map(),d={id:'sofr',label:'SOFR'};
 const sample={from:'2026-01-02',fromValue:0,to:'2026-01-05',toValue:1,kind:'보고',source:'NY Fed',unit:'%'};
 const add=(symbol,r)=>addTimingReview(index,symbol,'2026-01-06','2026-01-05',d,r);
 for(const symbol of ['NDX','SPX','SPX'])add(symbol,sample);
 add('NDX',{...sample,direct:true});
 add('NDX',{...sample,reason:'비교 보류'});
 assert.equal(index.size,1);
 const row=timingReviewRows(index)[1];
 assert.equal(row[4],0);
 assert.equal(row.at(-2),2);
 assert.match(row.at(-1),/NDX .* A .*SPX .* A /);
 add('NDX',{...sample,fromEdition:'2026-01-05'});
 add('NDX',{status:'참고 단일값',to:'2026-01-01',toValue:1});
 assert.equal(index.size,3);
 assert.ok(timingReviewRows(index).some(r=>r.at(-1).includes('단일값')));
});

test('발표일과 갱신형 판본 설명은 별도 열에 보존한다',async()=>{
 const {addTimingReview,timingReviewRows}=await import('../src/phase25/timing-review.mjs');
 const {selectedCaseCsv}=await import('../src/phase25/case-date.mjs');
 const r={from:'2026-01',fromValue:1,fromEdition:'H.6 사후 관측판',to:'2026-02',toValue:2,toEdition:'2026-03-24',role:'참고 대조'};
 const d={id:'m2',label:'M2'},index=new Map();
 addTimingReview(index,'NDX','2026-12-29','2026-03-24',d,r);
 const [,old,current]=timingReviewRows(index);
 assert.equal(old[10],undefined);
 assert.equal(old[13],r.fromEdition);
 assert.match(old[14],/최초 발표판/);
 assert.equal(current[10],r.toEdition);
 assert.match(current[14],/당일/);
 const line=selectedCaseCsv('NDX','2026-12-29',{end:'2026-03-24'},[{...d,record:r}]).split('\r\n')[1];
 assert.match(line,/,"H.6 사후 관측판"(,""){12}$/);
});

test('사례 비중은 모델의 원래 순서로 연결하고 중복 종료일이나 누락 가중치를 거부한다',async()=>{
 const {caseShares}=await import('../src/phase25/case-review.mjs');
 const cases=[{end:'2026-10-15'},{end:'2026-02-02'},{end:'2026-11-09'}];
 const shares=caseShares(cases,[1,2,1]);
 assert.deepEqual(shares.get('2026-02-02'),{weight:2,percent:50});
 assert.equal(caseShares(cases,[1,2]),undefined);
 assert.equal(caseShares([cases[0],cases[0]],[1,2]),undefined);
 assert.equal(caseShares(cases,[1,NaN,2]),undefined);
});

test('직접 비교 묶음은 관측일 차이와 제외를 나누고 전체 사례 비중을 그대로 사용한다',async()=>{
 const {directionCoverage}=await import('../src/phase25/case-date.mjs');
 const row=(excluded,offsets,percent)=>({direction:{same:2,opposite:3-excluded,flat:0,excluded},
  offsets,session:{share:{percent}}});
 const data=[row(0,[],40),row(2,[],20),row(2,['usdkrw'],15),row(0,[],25)];
 const groups=directionCoverage(data);
 assert.deepEqual(groups.map(g=>[g.key,g.rows.length,g.percent]),[
  ['5-5-aligned',2,65],['3-5-aligned',1,20],['3-5-offset',1,15]]);
 assert.equal(groups[0].rows[0].session.share.percent,40);
 assert.ok(directionCoverage([...data,row(0,[])]).every(g=>g.percent===null));
});

test('사례 비중은 두 보고의 공개 시점과 단일값·보류를 구분하고 불완전한 비중은 제외한다',async()=>{
 const {observationShares}=await import('../src/phase25/case-date.mjs');
 const sessions=[10,15,25,30,20].map((percent,i)=>({end:'2026-01-1'+i,share:{percent}}));
 const base={from:'2026-01-02',to:'2026-01-05',fromValue:0,toValue:1,fromEdition:'2026-01-06'};
 const rows=[{...base,toEdition:'2026-01-09'},{...base,toEdition:'2026-01-11'},
  {...base,toEdition:'2026-01-13'},{status:'참고 단일값'},{reason:'보류'}];
 const reader={id:'ppi_core',read:s=>rows[sessions.indexOf(s)]};
 assert.deepEqual(observationShares(reader,sessions),{paired:50,before:10,unknown:15,after:25,single:30,held:20,beforeEnds:['2026-01-10']});
 assert.equal(observationShares(reader,sessions.slice(1)),undefined);
 assert.equal(observationShares(reader,[...sessions,sessions[0]]),undefined);
});

test('참고 관측 쌍의 당일·사후 보도를 각각 보존하고 단일값과 모델 입력은 제외한다',async()=>{
 const {publicationPairs}=await import('../src/phase25/case-date.mjs');
 const record={role:'참고 대조',from:'2026-11-11',to:'2026-11-12',fromValue:0,toValue:40,
  fromEdition:'2026-11-12',toEdition:'2026-11-13'};
 const readers=[record,{...record,direct:true},{...record,role:'참고 단일값'},{...record,reason:'보류'}]
  .map(r=>({id:'cnn_fear_greed',read:()=>r}));
 const rows=publicationPairs(readers,[{end:'2026-11-12'}]);
 assert.equal(rows.length,1);
 assert.equal(rows[0].key,'after');
 assert.deepEqual(rows[0].sides.map(s=>s.key),['same','after']);
 assert.equal(rows[0].sides[0].amount,0);
 assert.equal(rows[0].sides[0].caption.split('2026-11-12').length,2);
});

test('월별 판본 설명과 발표일을 분리하고 인용 월은 일자로 변환하지 않는다',async()=>{
 const {publicationFields}=await import('../src/phase25/timing-review.mjs');
 const r={fromEdition:'BLS 역사표',fromVintage:'2026-03',toEdition:'2026-05-13',toFirst:'2026-05-13'};
 assert.deepEqual(publicationFields(r,'from'),{published:undefined,note:'BLS 역사표',vintage:'2026-03',first:undefined});
 assert.deepEqual(publicationFields(r,'to'),{published:'2026-05-13',note:undefined,vintage:undefined,first:'2026-05-13'});
});

test('보류 구간은 남은 한쪽의 공개 시점만 확인하며 증감에서 제외한다',async()=>{
 const {addTimingReview,timingReviewRows}=await import('../src/phase25/timing-review.mjs');
 const index=new Map();
 const add=r=>addTimingReview(index,'NDX','2026-01-06','2026-01-05',{id:'sample',label:'표본'},
  {reason:'보류',source:'공개 자료',kind:'보고',unit:'점',...r});
 add({singleDay:'to',to:'2026-01-05',toValue:0,toEdition:'2026-01-05',from:'2026-01-02',fromValue:99});
 add({partial:'from',from:'2025-11',fromValue:1,fromEdition:'갱신형'});
 add({partial:'to',to:'2025-12',toValue:3,toEdition:'2026-01-06'});
 const rows=timingReviewRows(index).slice(1);
 assert.equal(rows.length,2);
 assert.match(rows.find(r=>r[4]===0).at(-1),/하루만 확인 B · 증감 제외.*비교 보류 사유 보류/);
 assert.match(rows.find(r=>r[4]===1).at(-1),/한 달만 확인 A · 증감 제외/);
});
