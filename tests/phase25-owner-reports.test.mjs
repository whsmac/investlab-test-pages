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

import {ownerImpact,ctaStrength} from '../src/phase25/owner-impact.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';
test('one omission at a time preserves the denominator and separates date evidence',()=>{
 const p=paths[0];
 const pending=trackerDefinitions.filter(d=>!p.ids.includes(d.id)).map(d=>({id:d.id,usage:'공개 수치 미사용'}));
 const alternatives=new Map(p.ids.map(id=>[id,Array(10).fill(109)]));
 const inputs=pending.map(({id},i)=>({id,sign:i<3?-1:0,history:{publications:['2026-12-01',['2026-12-27','2026-12-28',null][i]]}}));
 const r=ownerImpact(p,inputs,pending,alternatives);
 assert.equal(r.effects.length,47);
 assert.equal(r.datedCount,1);
 assert.ok(r.full[0]<r.datedPath[0]&&r.datedPath[0]<110);
 assert.equal(r.effects.filter(e=>e.peak>0).length,8);
 assert.ok(r.effects.filter(e=>p.ids.includes(e.id)).every(e=>e.delta[0]>0));
 assert.ok(Math.abs(r.effects.filter(e=>e.role==='방향').reduce((sum,e)=>sum+e.delta[0],0)-(r.full[0]-110))<1e-9);
 assert.equal(ownerImpact(p,inputs.slice(1),pending,alternatives),null);
 alternatives.delete(p.ids[0]);
 assert.equal(ownerImpact(p,inputs,pending,alternatives),null);
});

test('CTA magnitude only scales the one vote against its own omission',()=>{
 const conditions=[-4,-2,-1].map((v,i)=>({condition:i,sign:-1,series:[{points:[{values:[v]}]}]}));
 const arms=conditions.map(()=>({results:paths.map(({symbol})=>({symbol,impact:{
  full:[96,100],effects:[{id:'algo_buying',delta:[-4,0]}]
 }}))}));
 const result=ctaStrength(conditions,arms);
 assert.deepEqual(result.weights,[1,.5,.25]);
 assert.deepEqual(result.results[0].rows[0],{values:[96,98,99],original:0,scaled:3});
 assert.equal(result.results[1].rows[1].scaled,0);
 assert.equal(ctaStrength(conditions,arms.slice(1)),null);
});

test('archived BLS levels are not percentages and P footnotes do not cast confirmed votes',()=>{
 const id='ppi_headline';
 const item={private:true,modelEligible:false,estimated:false,unit:'%',valueBasis:'monthly-index-level',
  rows:[10,11].map(month=>({date:'2026-'+month+'-01',value:200+month,source:'U.S. Bureau of Labor Statistics',
   footnotes:[],breakBefore:false}))};
 const items=new Map([[id,item]]);
 const run=()=>reportScenario(paths,[],items);
 const signal=run().signals[0];
 assert.equal(signal.history.unit,'물가지수 수준 · 비계절조정');
 assert.equal(signal.sign,-1);
 item.rows[1].footnotes=[{code:'P',text:'Preliminary'}];
 assert.equal(run(),null);
 item.rows[1].footnotes=[];
 item.rows[0].estimated=true;
 assert.equal(run(),null);
 item.rows[0].estimated=false;
 item.valueBasis='yoy-percent';
 assert.equal(run(),null);
});

test('an observation cannot be reported before it exists, unknown dates remain undated',()=>{
 assert.equal(reportDirections([facts[0],{...facts[1],sourceDate:'2026-12-22'}]).signals.length,0);
 const [undated]=reportDirections([facts[0],{...facts[1],sourceDate:null}]).signals;
 assert.equal(undated.series[0].points[1].evidence[0].sourceDate,null);
 const items=history(1);
 items.get('tga').rows[1].sourcePublishedOn='2026-12-22';
 assert.equal(reportScenario(paths,[],items),null);
});

test('growth comparisons require one distinct series per component',()=>{
 const pair=label=>[11,18].map(day=>({...facts[0],id:'sp500_growth_margin',label,source:'FactSet Earnings Insight',
  sourceDate:'2026-12-'+day,asOf:null,unit:'%',values:[day],kind:'forecast-estimate',target:'CY2027'}));
 assert.equal(reportDirections([...pair('이익 성장률'),...pair('매출 성장률')]).signals.length,1);
 assert.equal(reportDirections([...pair('이익 성장률 및 매출 성장률'),...pair('순이익률')]).signals.length,0);
});
