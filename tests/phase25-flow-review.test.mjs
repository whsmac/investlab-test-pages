import test from 'node:test';
import assert from 'node:assert/strict';
import {flowReview,flowColumns} from '../scripts/phase25-flow-review.mjs';
import {trackerReference} from '../src/phase25/tracker-references.mjs';
import * as follow from '../src/market/phase15-use-followup.mjs';
import * as gap from '../src/market/phase15-public-gap-followup.mjs';

const asOf='2026-12-29';
const route=id=>({id,reference:trackerReference(id,null,null,asOf)});
const review=id=>flowReview(route(id),asOf,follow,gap).map(row=>
 Object.fromEntries(flowColumns.map((key,i)=>[key,row[i]])));

test('client totals preserve reported net flows and identify the discrepancy separately',()=>{
 const [personal]=review('retail_buying'),[institution]=review('institutional_buying');
 assert.equal(personal['공표 순액'],-34.06);
 assert.equal(personal['세부 합계'],-34.05);
 assert.equal(personal['합계−공표액'],0.01);
 assert.equal(institution['합계−공표액'],0);
});

test('ICI weekly estimates retain their own release dates and reject a mismatched vintage',()=>{
 const [, ...rows]=review('institutional_buying');
 assert.deepEqual(rows.filter(r=>r['관측 또는 보고서 기준']==='2026-12-23')
  .map(r=>[r['공표 순액'],r['공개 시점']]),[[50.501,'당일 시각 미확인'],[21.117,'전망 기준일 이후 공개']]);
 const changed={...gap,ICI_COMBINED_DOMESTIC:{...gap.ICI_COMBINED_DOMESTIC,published:asOf}};
 assert.throws(()=>flowReview(route('institutional_buying'),asOf,follow,changed),/확인 필요/);
});

import {fundReview} from '../scripts/phase25-flow-review.mjs';
test('Lipper follow-ups stay with the original week and do not replace its first amount',()=>{
 const d=route('institutional_buying'),fund=follow.LIPPER_US_EQUITY;
 const rows=fundReview(d,asOf,fund);
 assert.equal(rows.filter(r=>r[2]==='최초 확인').length,fund.points.length);
 assert.deepEqual(rows.filter(r=>r[0]==='2026-04-01').map(r=>[r[1],r[5],r[7]]),
  [['2026-04-06',7.05,''],['2026-04-10',5.42,-1.63]]);
 assert.equal(rows.filter(r=>r[0]==='2026-01-07').length,3);
 assert.throws(()=>fundReview(d,asOf,{...fund,priorVintage:{...fund.priorVintage,value:0}}),/확인 필요/);
});
test('same-day and later reports do not qualify as prior-day observations',()=>{
 const day='2026-12-18',id='institutional_buying';
 const rows=fundReview({id,reference:trackerReference(id,null,null,day)},day,follow.LIPPER_US_EQUITY);
 assert.equal(rows.find(r=>r[1]===day)[8],'당일 시각 미확인');
 assert.equal(rows.at(-1)[8],'기준일 이후');
});

test('ICI separates irregular observation intervals and does not join different fund scopes',async()=>{
 const {referencePlot}=await import('../src/phase25/reference-history.mjs');
 const chart=referencePlot('institutional_buying',asOf);
 const flows=review('institutional_buying').filter(row=>row['비교 대상'].startsWith('ICI '));
 assert.deepEqual(chart.breaks,[false,true,false,false,false]);
 for(const [i,p] of chart.samples.entries()){
  assert.equal(flows[i]['직전 관측 대비 차이(계산)'],p.daily?.delta??'');
  assert.equal(flows[i]['비교 간격'].includes('전주 대비 아님'),chart.breaks[i]);
 }
 assert.equal(flows[5]['직전 관측일'],'');
 assert.equal(flows.at(-1)['직전 관측 대비 차이(계산)'],25.23);
});

test('TFF review includes spreading on both sides and rejects duplicate markets and unbalanced totals',async()=>{
 const {checkTff}=await import('../scripts/phase25-tff-review.mjs');
 const ref=route('institutional_buying').reference;
 const reviewedDate='2026-12-15';
 const records=[['ES','13874A'],['NQ','209742']].map(([root,marketCode])=>({
  root,marketCode,reviewedDate,observationDate:'2026-12-08',scope:'futures-only',
  sourceUrl:'https://www.cftc.gov/dea/futures/financial_lf.htm',openInterest:6,
  positions:{dealer:[2,1,1],'asset-manager':[1,2,0],'leveraged-funds':[0,0,1],
   'other-reportables':[1,0,0],nonreportable:[0,1]}
 }));
 const data={format:'INVESTLAB_TFF_SOURCE_SAMPLE_V1',reviewDate:reviewedDate,
  firstAvailableVerified:false,modelEligible:false,records};
 assert.deepEqual(checkTff(data,ref).map(r=>r.root),['ES','NQ']);
 assert.throws(()=>checkTff({...data,records:[...records,records[0]]},ref),/CFTC/);
 records[0].positions.dealer[1]++;
 assert.throws(()=>checkTff(data,ref),/CFTC/);
});

import {clientWeekComparison,clientWeekTotal} from '../src/phase25/fund-flow-reference.mjs';

test('BofA compares only quantified client weeks and keeps aggregate flows separate',()=>{
 for(const [id,delta] of [['institutional_buying',-8.2],['retail_buying',-2.9]]){
  const rows=review(id).filter(r=>r['비교 대상'].endsWith('고객 주간'));
  assert.deepEqual(rows.map(r=>r['관측 또는 보고서 기준']),['2026-11-06','2026-12-11']);
  assert.equal(rows[1]['직전 관측 대비 차이(계산)'],delta);
  assert.match(rows[1]['비교 간격'],/전주 대비 아님/);
  const text=route(id).reference.comparisons.map(c=>c.detail).join(' ');
  assert.match(text,/5주 간격/);
  assert.equal(text.includes('두 항목 합계 -11 십억 USD'),id==='institutional_buying');
  assert.equal(text.includes('전체 고객 표본 -9.5 십억 USD'),id==='institutional_buying');
 }
});

test('client differences require distinct earlier publications with aligned numeric weeks',()=>{
 const s=follow.BOFA_CLIENT_FLOW;
 for(const patch of [{url:s.url},{retail:null},{weekEnding:'2026-12-10'},s.direction])
  assert.equal(clientWeekComparison({...s,weekly:{...s.weekly,...patch}},'retail',asOf),undefined);
 assert.equal(clientWeekComparison(s,'retail',s.weekly.published),undefined);
 assert.equal(clientWeekTotal(s,s.ytd.published),undefined);
 assert.equal(clientWeekTotal({...s,unit:'USD'},asOf),undefined);
});

test('one pension estimate, its components and republication retain separate information dates',async()=>{
 const {PUBLIC_FACTS}=await import('../src/market/phase15-public-evidence.mjs');
 const {pensionBreakdown}=await import('../src/phase25/flow-editions.mjs');
 const {alternativeInput}=await import('../src/phase25/alternative-editions.mjs');
 const revision=follow.PENSION_REVISION_REFERENCE;
 const fact=PUBLIC_FACTS.find(f=>f.url===revision.priorBreakdown.url);
 const entry=date=>{
  const rows=trackerReference('pension_buying',null,null,date).comparisons.filter(c=>c.url===fact.url);
  assert.equal(rows.length,1);
  return rows[0];
 };
 assert.equal(entry('2026-12-27').comparisonUrl,undefined);
 const r=entry('2026-12-28');
 assert.equal(r.comparisonUrl,fact.corroboration[0]);
 assert.match(r.detail,/모델 기준일 미확인.*월말 매수 21.*분기말 매수 42.*구성액 합계 63.*보도 총액 일치/);
 assert.match(entry('2026-12-30').detail,/12-15 전망 추정 내역 .*12-30 후속 보도/);
 assert.ok(alternativeInput({id:fact.id,rows:[{sourceUrl:r.comparisonUrl+'?ref=archive'}]}));
 assert.match(pensionBreakdown({...fact,value:64},asOf).detail,/총액과 불일치/);
 assert.match(pensionBreakdown({...fact,unit:'USD'},asOf).detail,/확인 보류/);
});

test('CTA monthly estimates compare only dated US flat-scenario reports without replacing weekly values',async()=>{
 const {ctaMonthlyPairs}=await import('../src/phase25/flow-editions.mjs');
 const {CTA_PUBLIC_REFERENCE:series,CTA_CORROBORATED_REFERENCE:last}=follow;
 const ref=route('algo_buying').reference;
 const rows=ref.comparisons.filter(r=>r.detail.includes('1개월 전망 보도값 차이'));
 assert.deepEqual(rows.map(r=>r.comparisonUrl),[...series.points.slice(1),last].map(r=>r.url));
 assert.match(rows.at(-1).detail,/12-01 4.63 → 2026-12-22 16.5 십억 USD · \+11.87 십억 USD · 실제 매매 증감 아님/);
 assert.match(ref.changeLabel,/1주.*\+6.29/);
 const prior=series.points.at(-1);
 assert.equal(ctaMonthlyPairs(last.date).has(prior.url),false);
 assert.equal(ctaMonthlyPairs(asOf,series,{...last,monthly:last.weekly}).has(prior.url),false);
 assert.equal(ctaMonthlyPairs(asOf,{...series,unit:'USD'}).size,0);
 const points=series.points.map((p,i)=>i===2?{...p,monthly:null}:p);
 const pairs=ctaMonthlyPairs(asOf,{...series,points});
 assert.equal(pairs.size,3);
 assert.ok(!pairs.has(points[1].url)&&!pairs.has(points[2].url));
 assert.equal(ctaMonthlyPairs(asOf,{...series,points:[...points,prior]}).size,0);
});
