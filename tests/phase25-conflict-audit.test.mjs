import test from 'node:test';
import assert from 'node:assert/strict';
import * as history from '../src/market/phase15-index-public-history.mjs';
import * as flows from '../src/market/phase15-btc-farside-audit.mjs';
import * as coin from '../src/market/phase15-btc-etf-local-history.mjs';
import {alternativeInput} from '../src/phase25/alternative-editions.mjs';
import {conflictEvidence} from '../scripts/phase25-conflict-audit.mjs';

const day='2026-12-29';
function held(id,reference,a,b){
 return {id,reference:{date:day,conflict:true,...reference},comparison:{hold:true},
  changeAudit:{context:{a,b,afterCutoff:false}}};
}
test('NQ uses shared sessions only and cannot substitute another closing report',()=>{
 const id='nasdaq100_futures',primary=history.publicIndexReference(id,'3y');
 const a={date:day,value:primary.value,url:primary.url,unit:'pt'};
 const b={date:day,value:28201.50,url:history.NQ_RTH_REFERENCE.url,unit:'pt'};
 const d=held(id,{display:'28021.25 pt',url:a.url,kind:'보고/참고'},a,b);
 assert.match(conflictEvidence(d,day,{history})[0],/180.25 pt · 공통 6일 중 6일 차이/);
 b.date='2026-12-30';
 assert.throws(()=>conflictEvidence(d,day,{history}),/불일치/);
});
test('ETF discrepancies are counts, blank days are excluded, receipt must match',()=>{
 const f=flows.FARSIDE_B174,p={date:f.last,url:f.sourceUrl,unit:'일'};
 const d=held('btc_etf',{display:'일별 순유입 미확정',kind:'대조 기록 · 수치 제외'},
  {...p,value:690},{...p,value:717});
 assert.match(conflictEvidence(d,day,{flows,coin})[0],/742일 중 표시 합계 52일 불일치 .*25일 불일치/);
 assert.match(conflictEvidence(d,day,{flows,coin})[0],/49,129.474 − Farside 일별 표시 합계 49,145.5 = -16.026/);
 assert.match(conflictEvidence(d,day,{flows,coin})[0],/2026-07-06~2026-09-16 표시값 불일치 52일.*8.912백만 USD.*오차 한도 2.6백만 USD 초과/);
 for(const patch of [{maxAbsoluteDifference:8.91},{sameTracker:true},{exactOnlineConnected:true},
  {differentFirst:'2026-07-07'},{differentLast:'2026-09-15'},{farsideDateRows:758},{coinBossRows:759},{coinBossOnly:1},
  {differentFirst:'2024-01-15'},{differentLast:f.pageDate},
  {pageDate:f.last},{latestAllBlankNotInCoinBoss:f.last},{sourceUrl:'https://example.org'},
  {matchedAtOneDecimal:732},{matchedDisplayedTotals:705},{footerRounded:49145},{sumCoinBoss:49129},{coinBossMinusFarsideDaily:-16.526},{unit:'usd'}]){
  assert.throws(()=>conflictEvidence(d,day,{flows:{...flows,FARSIDE_B174:{...f,...patch}},coin}),/불일치/);
 }
 assert.throws(()=>conflictEvidence(d,day,{flows,coin:{...coin,BTC_ETF_HISTORY_RECEIPT:{...coin.BTC_ETF_HISTORY_RECEIPT,sha:'other'}}}),/불일치/);
 const later={...flows.FARSIDE_B186,readAtKst:'2026-12-29T06:51:00+09:00'};
 assert.throws(()=>conflictEvidence(d,day,{flows:{...flows,FARSIDE_B186:later},coin}),/불일치/);
 assert.throws(()=>conflictEvidence({...d,used:true},day,{flows,coin}),/불일치/);
});
test('older sparse references remain excluded when only the URL survives import',()=>{
 for(const id of ['btc','nasdaq100_futures']){
  const {sourceUrl}=history.publicIndexReference(id,'3y').points[0];
  assert.equal(alternativeInput({id,rows:[{sourceUrl:sourceUrl+'?utm_source=report'}]}),true);
  assert.equal(alternativeInput({id,rows:[{sourceUrl:'https://example.org/other'}]}),false);
 }
});

import {heldReview} from '../scripts/phase25-held-review.mjs';
import * as follow from '../src/market/phase15-use-followup.mjs';
import {preview2027} from '../src/market/phase15-annual-preview.mjs';

test('CNN correction describes the prior close but was published after the forecast date',()=>{
 const c=follow.CNN_CLOSE_CORROBORATION;
 const prior=follow.CNN_BENZINGA_HISTORY.points.findLast(p=>p.date<c.asOf);
 const d=held('cnn_fear_greed',{}, {...prior,unit:'점'},
  {date:prior.date,published:c.published,url:c.url,value:c.prior,unit:'점'});
 assert.throws(()=>heldReview(d,day,{follow}),/확인 필요/);
 d.changeAudit.context.afterCutoff=true;
 assert.match(heldReview(d,day,{follow}).at(-1),/기준일 이후 보도 포함 · 사후 참고/);
 d.changeAudit.context.b.published=day;
 d.changeAudit.context.afterCutoff=false;
 assert.throws(()=>heldReview(d,day,{follow}),/확인 필요/);
});

test('equal FactSet estimates are distinct metrics, not an unchanged time series',()=>{
 const {published,url,earningsGrowth,netMargin}=preview2027;
 const p={date:published,published,url,unit:'%'};
 const d=held('sp500_growth_margin',{}, {...p,label:'이익 성장률',value:earningsGrowth},
  {...p,label:'순이익률',value:netMargin});
 assert.match(heldReview(d,day,{preview2027})[4],/순이익률/);
 d.changeAudit.context.b.label='이익 성장률';
 assert.throws(()=>heldReview(d,day,{preview2027}),/확인 필요/);
});

test('보고값은 관측일로 연결하고 중복·누락·기준일 이후 값은 제외한다',async()=>{
 const {pairedReports}=await import('../src/phase25/paired-reports.mjs');
 const a={date:day,value:0,published:'2026-12-30'};
 const b={date:day,value:1},late={date:a.published,value:3};
 assert.equal(pairedReports([a,late],[b,late],day)[0].difference,1);
 assert.deepEqual(pairedReports([a,a],[b],day),[]);
 assert.deepEqual(pairedReports([a],[late],day),[]);
 assert.deepEqual(pairedReports([a],[{...b,value:null}],day),[]);
});

test('공통일 대조 기록은 출처 차이 및 사후 발표를 모델에서 구분한다',async()=>{
 const {sourcePairs}=await import('../scripts/phase25-conflict-audit.mjs');
 const follow=await import('../src/market/phase15-use-followup.mjs');
 const {trackerReference}=await import('../src/phase25/tracker-references.mjs');
 const rows=sourcePairs('test',day,history,follow).slice(1);
 for(const [id,count,diff] of [['cnn_fear_greed',9,8],['nasdaq100_futures',6,6]]){
  const subset=rows.filter(r=>r[2]===id);
  assert.equal(subset.length,count);
  assert.equal(subset.filter(r=>r[13]!==0).length,diff);
  assert.ok(subset.every(r=>r[3]<=day&&r[13]===Math.abs(r[5]-r[9])&&r[15].includes('모델 제외')));
  const ref=trackerReference(id,null,{},day);
  assert.ok(ref.comparisons.some(r=>r.detail.includes('공통 관측 '+count+'일 중 '+diff+'일 불일치')));
 }
 const last=rows.find(r=>r[2]==='cnn_fear_greed'&&r[3]===day);
 assert.equal(last[6],'2026-12-30');
 assert.equal(rows.filter(r=>r[2]!=='btc'&&r[16].includes('표시')).length,13);
 const btc=rows.filter(r=>r[2]==='btc');
 assert.equal(btc.filter(r=>r[16].startsWith('선택한')).length,9);
 assert.equal(btc.at(-1)[9],48033.08);
 assert.match(btc.at(-1)[15],/미국 장 마감 후.*모델 제외/);
 assert.ok(btc.every(r=>r[11].includes('statmuse.com')&&r[13]===Math.abs(r[5]-r[9])));
 assert.match(last[16],/기준일 이후 보도/);
 assert.match(rows.find(r=>r[2]==='cnn_fear_greed'&&r[3]==='2026-12-28')[16],/종가 전 공개 미확인/);
 assert.match(last[15],/기준일 이후/);
 assert.match(trackerReference('btc_etf',null,{},day).note,/758일에서 전 항목 공란 16일 제외 · 742일 중 52일 합계 차이/);
});

test('ETF blank dates overlap closures but the pending row is a session, never an inferred zero',async()=>{
 const {etfSessions,etfSessionReview}=await import('../src/phase25/etf-reconciliation.mjs');
 const {trackerReference}=await import('../src/phase25/tracker-references.mjs');
 const {checkEtfSessions}=await import('../scripts/phase25-tracker-audit.mjs');
 const {sessions,pending}=etfSessions;
 assert.equal(sessions.length,742);
 assert.equal(sessions.filter(d=>d>='2026-07-06'&&d<='2026-09-16').length,52);
 assert.equal(pending,'2026-12-28');
 const wrong=[...flows.FARSIDE_B174_BLANK_DATES];
 wrong[0]='2024-01-16';
 assert.equal(etfSessionReview(flows.FARSIDE_B174,wrong),undefined);
 const reference=date=>trackerReference('btc_etf',null,null,date);
 assert.ok(!reference('2026-12-28').comparisons.some(r=>r.url===etfSessions.url));
 const r=reference(day);
 assert.match(r.display,/미확정/);
 assert.equal(r.changeLabel,undefined);
 const calendar=r.comparisons.find(c=>c.url===etfSessions.url);
 assert.equal(calendar.comparisonUrl,flows.FARSIDE_B174.sourceUrl);
 assert.match(calendar.detail,/16일 모두 휴장일.*12-28 공란은 거래일.*0으로 대체하지 않음.*전망 기준일 이후 확인/);
 const rows=[...sessions,pending].map(date=>({date,close:1}));
 const indices=new Map([['NDX',rows],['SPX',rows.slice()]]);
 checkEtfSessions(indices);
 indices.get('SPX')[1]=rows[0];
 assert.throws(()=>checkEtfSessions(indices),/SPX.*거래일 불일치/);
});

test('BTC ETF reads bracket one close without converting a missing session into a zero',async()=>{
 const {etfReadNote,verifiedEtfWindow}=await import('../src/phase25/etf-reconciliation.mjs');
 const {trackerReference}=await import('../src/phase25/tracker-references.mjs');
 const first=coin.BTC_ETF_HISTORY_RECEIPT,second=flows.FARSIDE_B186;
 assert.match(verifiedEtfWindow.note,/최소 13\.426백만 USD/);
 assert.match(etfReadNote(),/뉴욕 2026-12-28 09:21 → 16:21 .*한국 2026-12-29 06:21 .*동일 판본 758행.*신규 행 없음/);
 for(const patch of [{newRows:1},{coinBossSha:'other'},{pendingDate:'2026-12-29'},
   {readAtKst:'2026-12-29T06:00:00+09:00'},{readAtKst:'2026-12-29T14:00:00+09:00'}])
  assert.equal(etfReadNote(first,{...second,...patch}),undefined);
 assert.equal(etfReadNote({...first,retrievedAt:'2026-12-28T21:10:00Z'},second),undefined);
 const notes=date=>trackerReference('btc_etf',null,null,date).comparisons.filter(c=>c.url===coin.BTC_ETF_HISTORY_DOC);
 assert.equal(notes('2026-12-28').length,0);
 assert.equal(notes(day).length,1);
 assert.match(notes(day)[0].detail,/순유입 미확정 · 모델 입력 제외/);
 assert.ok(alternativeInput({id:'btc_etf',rows:[{sourceUrl:coin.BTC_ETF_HISTORY_DOC}]}));
});

test('NQ source coverage counts only the overlap, including unpaired reports',async()=>{
 const {nqCoverage}=await import('../src/phase25/paired-reports.mjs');
 const {verifyHistory}=await import('../scripts/phase25-major-audit.mjs');
 const left=history.publicIndexReference('nasdaq100_futures','3y'),right=history.NQ_RTH_REFERENCE;
 assert.match(nqCoverage(left,right,day),/2026-11-24~2026-12-29.*23일 중 양쪽 보고 6일.*Profitabul만 9일.*12-23.*Little Bird Trading만 8일.*12-24/);
 assert.match(nqCoverage(left,right,'2026-12-28'),/22일 중 양쪽 보고 5일/);
 assert.equal(nqCoverage(left,right,'2026-11-23'),undefined);
 assert.equal(nqCoverage(left,{...right,points:[...right.points,right.points[0]]},day),undefined);
 const shortened={...right,points:right.points.filter(p=>p.date!=='2026-12-24')};
 assert.throws(()=>verifyHistory({...history,NQ_RTH_REFERENCE:shortened}),/Little Bird/);
});

test('CNN same-close matches do not imply a report was available before cutoff',async()=>{
 const {cnnClosePairs,cnnPublicationSummary}=await import('../src/phase25/cnn-tracker.mjs');
 const {CNN_BENZINGA_HISTORY:left,CNN_CLOSE_REFERENCE:right}=await import('../src/market/phase15-use-followup.mjs');
 const pairs=cnnClosePairs(left.points,right);
 const summary=at=>cnnPublicationSummary(pairs,at,right.checked);
 assert.match(summary(day),/전 7건 .*일치 0건.*당일 1건.*이후 1건 .*12-29 마감 → 2026-12-30 보도/);
 assert.match(summary('2026-12-28'),/전 6건 .*당일 1건.*이후 1건 .*12-28 마감 → 2026-12-29 보도/);
 assert.match(summary('2026-12-31'),/전 9건 .*일치 1건/);
 assert.equal(cnnPublicationSummary([...pairs,pairs[0]],day,right.checked),undefined);
 assert.equal(cnnPublicationSummary(pairs,day,'2026-12-29'),undefined);
});
