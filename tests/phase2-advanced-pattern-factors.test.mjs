import test from 'node:test';import assert from 'node:assert/strict';
import {buildTechnicalFeatures,compareTechnicalPatterns} from '../src/analysis/technical-patterns.mjs';
import {ADVANCED_PATTERN_FACTORS,compareAdvancedPatternFactors} from '../src/analysis/phase2-advanced-pattern-factors.mjs';
const rows=[];let price=100,d=new Date('2018-01-01T00:00:00Z');
for(let i=0;i<500;i++){while([0,6].includes(d.getUTCDay()))d.setUTCDate(d.getUTCDate()+1);price*=1+[.01,-.005,.02,-.01,.005,-.04,.02,.01,.003,-.01][i%10];rows.push({date:d.toISOString().slice(0,10),close:price,volume:100+i%13});d.setUTCDate(d.getUTCDate()+1);}
const opt={asOf:rows.at(-1).date,queryEnd:rows.at(-1).date,window:20,horizon:20,priceBasis:'split_adjusted_close',maPeriods:[5,20],maxMatches:5,minMatches:3};
test('strict selected factors govern actual distance and fail closed without required inputs',()=>{
 const features=buildTechnicalFeatures(rows,{maPeriods:opt.maPeriods});assert.equal(ADVANCED_PATTERN_FACTORS.length,8);
 const run=selected=>compareAdvancedPatternFactors(features,selected,opt);
 const price=run(['price']);assert.deepEqual(price.weights,{price:1,gap:0,slope:0,order:0,volume:0});
 const ma=run(['moving-average']);assert.equal(ma.weights.price,0);assert.ok(ma.weights.gap>0&&ma.weights.slope>0&&ma.weights.order>0);assert.equal(ma.weights.volume,0);
 const vol=run(['volume']);assert.equal(vol.weights.volume,1);assert.equal(vol.weights.price,0);assert.ok(price.matches.length&&ma.matches.length&&vol.matches.length);
 for(const res of [price,ma,vol])for(const m of res.matches){assert.ok(m.outcomeEnd<res.queryStart);const expected=Object.entries(res.weights).reduce((sum,[k,w])=>sum+w*(m.components[k]??0),0);assert.ok(Math.abs(m.distancePct-expected)<1e-8);}
 assert.deepEqual(run(['price','macro']).matches,[]);assert.equal(run(['price','macro']).status,'UNCONNECTED_FACTORS');
 assert.equal(compareAdvancedPatternFactors(features,['price','volume'],{...opt,priceBasis:'index_close'}).status,'MISSING_SELECTED_FEATURES');
 const missing=features.map((f,i)=>i===499?{...f,gap:{...f.gap,20:null}}:f);assert.equal(compareAdvancedPatternFactors(missing,['price','moving-average'],opt).status,'MISSING_SELECTED_FEATURES');
 assert.throws(()=>run([]));assert.throws(()=>run(['price','price']));
 const baseline=compareTechnicalPatterns(features,{...opt,method:'price'});assert.deepEqual(price.matches,baseline.matches);
});
import {confirmedWindowWave} from '../src/analysis/wave-research.mjs';
test('only confirmed turns inside the window count and 3% is inclusive',()=>{
 const series=[100,100,103,105,104,100].map((close,i)=>({...rows[i],close}));
 assert.equal(confirmedWindowWave(series.slice(0,3)).key,'LOW-1');
 assert.equal(confirmedWindowWave(series.slice(0,5)).confirmedDate,series[2].date);
 assert.equal(confirmedWindowWave(series).key,'LOW-2');
 assert.equal(confirmedWindowWave(series.map(r=>({...r,close:100}))),null);
});
test('filter before ranking, maintain weights and never use future confirmations',()=>{
 const f=buildTechnicalFeatures(rows,{maPeriods:opt.maPeriods});
 const q={...opt,queryEnd:rows[460].date};
 const run=x=>compareAdvancedPatternFactors(x,['wave','price'],q);
 const r=run(f);
 assert.deepEqual(r,run(f.slice(0,461)));
 assert.equal(r.weights.price,1);assert.ok(r.otherWave>0&&r.matchCount>0);
 for(const m of r.matches){
  const w=confirmedWindowWave(rows.filter(x=>x.date>=m.start&&x.date<=m.end));
  assert.equal(w.key,r.wave.key);assert.ok(w.confirmedDate<=m.end&&m.outcomeEnd<r.queryStart);
 }
});
test('pure structural matches ordered by recency, no fallback to price',()=>{
 const f=buildTechnicalFeatures(rows,{maPeriods:opt.maPeriods});
 const run=x=>compareAdvancedPatternFactors(x,['wave'],opt);
 const r=run(f);
 assert.ok(r.waveOnly&&r.matches.length>=2&&r.matches[0].end>r.matches[1].end);
 assert.ok(Object.values(r.weights).every(x=>x===0));
 const flat=buildTechnicalFeatures(rows.map(x=>({...x,close:100})));
 assert.equal(run(flat).status,'NO_CONFIRMED_WAVE');
 assert.equal(compareAdvancedPatternFactors(f,['wave','macro'],opt).status,'UNCONNECTED_FACTORS');
});
import {patternCalendarCycle} from '../src/analysis/technical-patterns.mjs';
test('calendar boundaries include leap day and weekend, never double count year end',()=>{
 const x=patternCalendarCycle('2023-12-29','2024-03-31');
 assert.deepEqual(x.dates,['2023-12-31','2024-01-31','2024-02-29','2024-03-31']);
 assert.deepEqual(x.kinds,['year','month','month','quarter']);
 assert.equal(x.institutionActivityVerified,false);
 assert.equal(patternCalendarCycle('2024-03-01','2024-03-29').key,'');
 assert.equal(patternCalendarCycle('2024-03-31','2024-04-01').key,'quarter');
 assert.throws(()=>patternCalendarCycle('2023-02-29','2023-03-01'));
});
test('combined calendar and wave restrictions precede distance and overlap selection',()=>{
 const f=buildTechnicalFeatures(rows,{maPeriods:opt.maPeriods});
 const run=selected=>compareAdvancedPatternFactors(f,selected,opt);
 const x=run(['institution-cycle','wave','price']);
 assert.ok(x.otherCycle>0&&x.matchCount>0);
 assert.equal(x.weights.price,1);
 for(const m of x.matches){
  assert.equal(patternCalendarCycle(m.start,m.end).key,x.cycle.key);
  assert.equal(confirmedWindowWave(rows.filter(r=>r.date>=m.start&&r.date<=m.end)).key,x.wave.key);
  assert.ok(m.outcomeEnd<x.queryStart);
 }
 const y=run(['institution-cycle']);
 assert.equal(y.filterOnly,true);
 assert.ok(y.matches[0].end>y.matches[1].end);
 assert.equal(run(['institution-cycle','institution-flow']).status,'UNCONNECTED_FACTORS');
});

const flow=()=>({format:'INVESTLAB_PATTERN_INSTITUTION_FLOW_V1',classification:'synthetic',ticker:'NDX',group:'A',asset:'fixture',measure:'holding',unit:'주',basis:'adjusted shares',maxAgeDays:5,sourceId:'synthetic',
 records:rows.map(({date},i)=>({observationDate:date,publishedAt:date+'T09:00:00Z',availableAt:date+'T10:00:00Z',firstAvailableVerified:true,versionId:'v1',value:i,evidenceRef:'ref-'+i}))});
const searchFlow=(f,selected=['institution-flow'])=>compareAdvancedPatternFactors(buildTechnicalFeatures(rows,{maPeriods:opt.maPeriods}),selected,{...opt,ticker:'NDX',evidence:{consent:true,flow:f}});
test('20-4 holding direction and cumulative flow use prior-day releases before matching',()=>{
 const f=flow(),r=searchFlow(f);
 assert.equal(r.filterOnly,true);assert.ok(r.matches.length>=3);
 assert.deepEqual([r.evidence[0].fromValue,r.evidence[0].toValue],[479,498]);
 assert.ok(r.matches.every(m=>m.evidence[0].direction===1&&m.outcomeEnd<r.queryStart));
 f.records.at(-1).value=0;assert.deepEqual(searchFlow(f),r);
 f.measure='cumulative-net-flow';f.records.forEach(x=>x.value=-x.value);
 const combined=searchFlow(f,['price','institution-flow']);assert.equal(combined.evidence[0].direction,-1);
 assert.equal(combined.weights.price,1);
});
test('20-10 never replace unavailable or disputed observations with holdings from another date or index',()=>{
 for(const patch of [{value:null},{firstAvailableVerified:false}]){
  const p=flow();Object.assign(p.records.at(-2),patch);assert.equal(searchFlow(p).status,'NO_POINT_IN_TIME_EVIDENCE');
 }
 const p=flow();p.records.push({...p.records.at(-2),value:12});assert.equal(searchFlow(p).status,'NO_POINT_IN_TIME_EVIDENCE');
 for(const patch of [{ticker:'SPX'},{asset:''},{maxAgeDays:500},{measure:'trade'},{private:true}])assert.throws(()=>searchFlow({...flow(),...patch}));
 const neg=flow();neg.records[1].value=-1;assert.throws(()=>searchFlow(neg));
});

test('20-4 select a declared option ratio or leverage without mixing futures or substituting the wrong series',()=>{
 const features=buildTechnicalFeatures(rows,{maPeriods:opt.maPeriods});
 for(const ratio of ['put-call-oi','leverage']){
  const position={...flow(),format:'INVESTLAB_PATTERN_POSITION_RATIO_V1',measure:ratio,unit:'배'};
  const run=p=>compareAdvancedPatternFactors(features,['derivatives'],{...opt,ticker:'NDX',evidence:{consent:true,ratio,position:p,derivatives:{}}});
  const r=run(position);assert.equal(r.evidence.length,1);assert.equal(r.evidence[0].direction,1);
  assert.equal(run(null).status,'UNCONNECTED_FACTORS');
  assert.throws(()=>run({...position,unit:'%'}));assert.throws(()=>run({...position,measure:'holding'}));
  position.records[2].value=-2;assert.throws(()=>run(position));
 }
});
test('20-4 optional evaluation month replaces one calendar boundary without asserting actual flows',()=>{
 const x=patternCalendarCycle('2023-11-01','2023-12-31',12);
 assert.deepEqual(x.kinds,['month','evaluation']);assert.equal(x.institutionActivityVerified,false);
 assert.equal(patternCalendarCycle('2024-01-01','2024-01-31',12).key,'month');
 assert.throws(()=>patternCalendarCycle('2024-01-01','2024-01-31',13));
});
