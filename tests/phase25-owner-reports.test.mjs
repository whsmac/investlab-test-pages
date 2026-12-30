import test from 'node:test';
import assert from 'node:assert/strict';
import {reportDirections,reportScenario} from '../src/phase25/owner-reports.mjs';
const paths=['NDX','SPX'].map(symbol=>({symbol,date:'2026-12-28',base:100,path:Array(10).fill(110),
 ids:['us10y','usdkrw','wti','sp500','nasdaq100']}));
const facts=[22,23].map(day=>({id:'vix',source:'Zacks Equity Research · Nasdaq 게재',asOf:'2026-12-'+day,
 sourceDate:'2026-12-24',dateKind:'보고',label:'Cboe VIX 종가',target:null,unit:'포인트',kind:'reported-close',
 values:[day],url:'https://www.nasdaq.com/'}));
test('one inverse vote per ID, remaining bounds account for all 47',()=>{
 const study=reportScenario(paths,[...facts,...facts]);
 assert.equal(study.signals.length,1);
 const arm=study.arms[1];
 assert.equal(arm.count,6);
 for(const {ranges,pending} of arm.results){
  assert.equal(pending.flatMap(p=>p.ids).length,41);
  assert.ok(ranges[9].value<110);
  assert.ok(Math.abs(pending.reduce((s,p)=>s+p.width,0)-ranges[9].high+ranges[9].low)<1e-9);
 }
});
test('no reuse after cutoff, conflicting coordinate or late evidence',()=>{
 assert.equal(reportScenario([paths[0],{...paths[1],date:'2026-12-29'}],facts),null);
 assert.equal(reportScenario(paths,[...facts,{...facts[1],values:[99]}]),null);
 assert.equal(reportScenario(paths,[facts[0],{...facts[1],sourceDate:'2026-12-29'}]),null);
});
test('CTA alternatives require a complete single edition and count once per arm',()=>{
 const rows=['상승','횡보','하락'].map((condition,i)=>({...facts[0],id:'algo_buying',kind:'scenario-estimate',
  asOf:null,sourceDate:'2026-12-21',source:'Goldman Sachs CTA 모델 · Neil K Sethi 보도',unit:'USD 십억',
  label:'미국 주식 향후 1주 CTA 순매수 전망 · '+condition,values:[1-i]}));
 assert.deepEqual(reportScenario(paths,rows).arms.slice(3).map(a=>a.count),[6,5,6]);
 assert.deepEqual(reportDirections(rows.slice(1)).scenarios,[]);
 assert.deepEqual(reportDirections([...rows,{...rows[0],sourceDate:'2026-12-22'}]).scenarios,[]);
 assert.deepEqual(reportDirections([...rows,{...rows[1],values:[5]}]).scenarios,[]);
});

const history=(change=0)=>new Map([['tga',{private:true,modelEligible:false,unit:'USD 백만',
 rows:[16,23].map((day,i)=>({date:'2026-12-'+day,source:'Federal Reserve Board',value:100+i*change,breakBefore:false}))}]]);
test('fixed neutral is neither a vote nor part of the remaining range',()=>{
 const neutral=reportScenario(paths,[],history()).arms.at(-1);
 assert.equal(neutral.neutral,1);
 assert.equal(neutral.count,5);
 for(const {ranges,pending} of neutral.results){
  assert.equal(pending.flatMap(g=>g.ids).length,41);
  assert.ok(!pending.flatMap(g=>g.ids).includes('tga'));
  assert.equal(ranges[9].value,110);
  assert.ok(Math.abs(pending.reduce((s,p)=>s+p.width,0)-ranges[9].high+ranges[9].low)<1e-9);
 }
 assert.ok(reportScenario(paths,[],history(1)).arms.at(-1).results[0].ranges[9].value<110);
});
test('reject broken, late, repeated and non-owner history pairs',()=>{
 for(const change of [{breakBefore:true},{sourcePublishedOn:'2026-12-29'},{source:'other'},{value:null}]){
  const items=history(1);
  Object.assign(items.get('tga').rows[1],change);
  assert.equal(reportScenario(paths,[],items),null);
 }
 const items=history(1);
 items.get('tga').private=false;
 assert.equal(reportScenario(paths,[],items),null);
 items.get('tga').private=true;
 items.get('tga').rows.push(items.get('tga').rows[1]);
 assert.equal(reportScenario(paths,[],items),null);
});
test('annual blended ASP only enters a separate scenario and a conflict removes it',()=>{
 const asp={...facts[0],id:'hbm_price',source:'TrendForce',kind:'forecast-estimate',unit:'% YoY',
  label:'HBM 제품 혼합 평균판매가격(ASP) 전년비 전망',asOf:null,target:'CY2027',sourceDate:'2026-09-29'};
 const study=reportScenario(paths,[asp,asp],history(1));
 assert.deepEqual(study.arms.slice(-2).map(a=>a.count),[6,7]);
 assert.equal(reportScenario(paths,[asp,{...asp,values:[-2]}],history(1)).arms.at(-1).count,6);
});
