import test from 'node:test';
import assert from 'node:assert/strict';
import {weeklyBridge} from '../src/phase25/weekly-bridge.mjs';
import {heldScenario} from '../src/phase25/held-scenario.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';

const observed=['on_rrp','srf','sofr','fed_treasuries','fed_assets','us2y','btc'];
const others=['m2','fed_target_range','nasdaq100_forward_pe'];
const pending=trackerDefinitions.filter(r=>[...observed,...others].includes(r.id)).map(r=>({...r,usage:'공개 수치 미사용'}));
const ids=trackerDefinitions.map(r=>r.id).filter(id=>!pending.some(r=>r.id===id));
const paths=['NDX','SPX'].map((symbol,i)=>({symbol,model:'yearReview',date:'2026-12-28',base:100,ids,path:Array(10).fill(i?91:110)}));
const weekly={first:'2026-12-02',through:'2026-12-16',start:'2026-12-16',end:'2026-12-23',n:4,
 profiles:[{up:2,down:1,btc:-1,us2y:1,fed_assets:0,policy:1,n:3},{up:0,down:2,btc:1,us2y:null,fed_assets:1,policy:0,n:1}]};
test('common weekly paths equal exhaustive joint votes including neutral slots',()=>{
 const result=weeklyBridge(weekly,paths);
 assert.equal(result.excluded,1);
 assert.equal(result.sets[0].total,24);
 const values=[];
 for(let mask=0;mask<8;mask++){
  const votes=new Map([['on_rrp',1],['srf',1],['sofr',-1],['us2y',1],['btc',-1]]);
  others.forEach((id,i)=>votes.set(id,mask&(1<<i)?1:-1));
  const [a,b]=paths.map(p=>heldScenario(pending,votes,{base:p.base,adjusted:p.path}).path[0]);
  values.push(a-b);
 }
 values.sort((x,y)=>x-y);
 const h=result.sets[0].horizons[0];
 for(const [key,i] of [['low',0],['median',3],['high',7]])assert.ok(Math.abs(h.gap[key]-values[i])<1e-9);
 assert.equal(h.ndxWins,24);
});
test('no duplicated archive slots, missing pairs or later weeks',()=>{
 assert.equal(weeklyBridge(weekly,paths.map(r=>({...r,ids:[...ids,'btc']}))),null);
 assert.equal(weeklyBridge(weekly,paths.slice(1)),null);
 assert.equal(weeklyBridge({...weekly,end:'2027-01-01'},paths),null);
});

test('assumption and observed widths sum to the full spread for either market direction',()=>{
 const sample={...weekly,profiles:weekly.profiles.map(p=>({...p,us2y:-1}))};
 for(const value of [105,90,100,110]){
  const pair=[paths[0],{...paths[1],path:Array(10).fill(value)}];
  const result=weeklyBridge(sample,pair);
  for(const row of result.sets)for(const h of row.horizons){
   assert.equal(h.impact.flatMap(r=>r.labels).length,others.length);
   for(const key of ['ndx','spx','gap']){
    const w=h.widths[key];
    assert.ok(Math.abs(w.weekly+w.assumptions-h[key].high+h[key].low)<1e-9);
   }
  }
 }
});

import {marketVotes} from '../src/phase25/weekly-extension.mjs';
test('weekly credit and futures use endpoints, ETF uses every common session and excludes disputed periods',()=>{
 const start='2026-11-24',end='2026-11-25',sessions=['2026-11-24',end];
 const w={start:'2026-11-18',end,sessions};
 const map=(x,y)=>new Map([[w.start,{value:x}],[end,{value:y}]]);
 const flow=new Map([[start,{value:10}],[end,{value:-2}]]);
 const vote=()=>marketVotes(w,[map(4,3),map(200,190),flow]);
 assert.deepEqual(vote(),{hy_spread:1,nasdaq100_futures:-1,btc_etf:1});
 for(const v of [{value:0},{value:1,estimated:true},undefined]){
  flow.set(start,v);assert.equal(vote(),null);
 }
 w.start='2026-07-08';w.end='2026-07-15';w.sessions=[w.end];
 assert.equal(marketVotes(w,[map(4,3),map(200,190),new Map([[w.end,{value:1}]])]),null);
});
test('observed additions replace exactly one assumption per indicator',()=>{
 const sample={...weekly,profiles:weekly.profiles.map(p=>({...p,m2:1}))};
 const a=weeklyBridge(sample,paths,['m2']);
 assert.equal(a.observed,8);
 assert.equal(a.sets[0].total,12);
 assert.equal(a.sets[0].horizons[0].ndx.high,weeklyBridge(sample,paths).sets[0].horizons[0].ndx.high);
 for(const ids of [['btc'],['m2','m2'],['unknown'],['hy_spread']])assert.equal(weeklyBridge(sample,paths,ids),null);
 assert.equal(weeklyBridge(weekly,paths,['m2']),null);
});

import {policyDirection} from '../src/phase25/weekly-extension.mjs';
test('only an aligned, paired change counts and the starting boundary is excluded',()=>{
 const change={date:'2026-12-10',lower:'하락',upper:'하락'};
 const direction=(changes,from='2026-12-09')=>policyDirection({changes,from,through:'2026-12-16'},'2026-12-09','2026-12-16');
 assert.equal(direction([change]),1);
 assert.equal(direction([{...change,lower:'보합'}]),null);
 assert.equal(direction([change,change]),null);
 assert.equal(direction([{...change,date:'2026-12-09'}]),0);
 assert.equal(direction([],'2026-12-10'),null);
});

import {weeklyPool} from '../src/phase25/weekly-pool.mjs';
import {weeklyCreditReference} from '../src/phase25/credit.mjs';
import {supplierEvidence} from '../src/phase25/memory-contract.mjs';
test('each week has equal weight despite different numbers of free votes',()=>{
 const first={...weekly.profiles[0],n:1},second={...first,m2:1,up:4,down:0};
 const groups=[{extra:[],profiles:[first]},{extra:['m2'],profiles:[second]}];
 const pool=weeklyPool(weekly,paths,groups);
 assert.deepEqual(pool.counts,[[7,1],[8,1]]);
 assert.equal(pool.coverage[0].n,1);
 const expected=[];
 for(const [p,maskCount] of [[first,8],[second,4]]){
  for(let mask=0;mask<maskCount;mask++){
   const votes=new Map([['on_rrp',1],['srf',1],['sofr',p===first?-1:1],['fed_treasuries',p===first?0:1],['us2y',1],['btc',-1]]);
   if(p===first)votes.delete('fed_treasuries');
   (p===first?others:others.slice(1)).forEach((id,i)=>votes.set(id,mask&(1<<i)?1:-1));
   if(p===second)votes.set('m2',1);
   const path=heldScenario(pending,votes,{base:100,adjusted:paths[0].path}).path;
   for(let i=0;i<8/maskCount;i++)expected.push(path[0]);
  }
 }
 expected.sort((a,b)=>a-b);
 [1,7,14].forEach((j,i)=>assert.ok(Math.abs(pool.horizons[0].ndx[i]-expected[j])<1e-8));
 assert.equal(weeklyPool(weekly,paths,[{extra:['btc'],profiles:[first]}]),null);
});
test('weekly credit and inventory metadata stay separate from model data',()=>{
 assert.equal(weeklyCreditReference(Date.parse('2026-12-29T22:20:20Z')),null);
 const now=Date.parse('2026-12-29T22:20:21Z');
 assert.match(weeklyCreditReference(now).text,/60.9bp/);
 assert.equal(supplierEvidence(now).length,2);
 assert.equal(supplierEvidence(now-86400000).length,0);
});

import {monthlyPairs,timingStudy} from '../src/phase25/weekly-pool.mjs';
import {disposition} from '../src/phase25/source-gaps.mjs';
test('monthly comparison uses calendar offsets, matching subsets and equal week counts',()=>{
 const profile={...weekly.profiles[0],n:1};
 const row=(period,m2)=>({period,extra:['m2'],profile:{...profile,m2}});
 const rows=[row('2025-12',-1),row('2026-02',1),row('2026-02',1)];
 rows[0].extra.push('cpi_core');
 rows[0].profile.cpi_core=1;
 const sample=monthlyPairs(rows);
 assert.equal(sample.weeks,2);
 assert.deepEqual(sample.lagged[0].extra,['m2']);
 assert.equal(sample.coverage[0].changed,2);
 assert.ok(sample.lagged[0].profiles.every(p=>p.m2===-1));
 const pair=timingStudy(weekly,paths,rows);
 assert.equal(pair.n,2);
 assert.ok(pair.current[0].ndx[1]>pair.lagged[0].ndx[1]);
 assert.equal(monthlyPairs([row('2025-12',1),row('2026-03',1)]),null);
 assert.equal(monthlyPairs([...rows,row('2026-02',-1)]),null);
});
test('review distinguishes provider restrictions, missing definitions and confirmed unavailability',()=>{
 assert.equal(disposition(Date.parse('2026-12-29T22:19:27Z')),null);
 const r=disposition(Date.parse('2026-12-29T22:20:21Z'));
 assert.equal(r.items.length,15);
 assert.match(r.summary,/확보 불가 확정 0개/);
 assert.equal(r.items.find(i=>i.id==='inventory').constraints.length,2);
 assert.deepEqual(r.items.find(i=>i.id==='hbm_price').constraints.map(c=>c.condition),['paid-detail','paid-detail','access-failed']);
});

import {withoutMultiples} from '../src/phase25/weekly-pool.mjs';
test('excluding archive multiples restores only the corresponding unresolved votes',()=>{
 const profiles=[{...weekly.profiles[0],n:1,nasdaq100_forward_pe:1,m2:1}];
 const reduced=[{extra:['m2'],profiles}];
 const result=withoutMultiples(weekly,paths,[{extra:['m2','nasdaq100_forward_pe'],profiles}]);
 assert.equal(result.affected,1);
 assert.deepEqual(result.horizons,weeklyPool(weekly,paths,reduced).horizons);
 assert.equal(withoutMultiples(weekly,paths,reduced),null);
});

import {sourceStudy} from '../src/phase25/weekly-pool.mjs';
import {contributions} from '../src/phase25/weekly-contribution.mjs';
import {hbmDisclosure} from '../src/phase25/source-gaps.mjs';
test('public sensitivity arms require both paths, retain the public slots and drop archive gaps only once',()=>{
 const review={items:['hbm_price','nasdaq100_forward_pe','m2'].map(id=>({id}))};
 const pair=paths.map(p=>({...p,sensitivity:['hbm_price','sourceGaps'].map(key=>({key,ids:['hbm_price'],closes:p.path}))}));
 const groups=[{extra:['nasdaq100_forward_pe'],profiles:[{...weekly.profiles[0],n:1,nasdaq100_forward_pe:1}]}];
 const results=sourceStudy(weekly,pair,groups,review);
 assert.equal(results.length,2);
 assert.deepEqual(results[0].horizons,weeklyPool(weekly,paths,groups).horizons);
 assert.equal(results[1].archive.length,1);
 assert.equal(results[1].unresolved.length,1);
 pair[1].sensitivity[1].ids=['other'];
 assert.equal(sourceStudy(weekly,pair,groups,review).length,1);
 pair[1].sensitivity[0].closes=[];
 assert.deepEqual(sourceStudy(weekly,pair,groups,review),[]);
});
test('47-slot means reconcile to the joint distribution, including flat and unknown directions',()=>{
 const profile={...weekly.profiles[0],n:1,on_rrp:1,srf:1,sofr:-1,fed_treasuries:0};
 const pool=weeklyPool(weekly,paths,[{extra:[],profiles:[profile]}]);
 const c=contributions(paths,[{profile}],pool);
 assert.equal(c.entries.length,47);
 assert.equal(c.entries.find(e=>e.id==='m2').unknown,1);
 assert.equal(c.entries.find(e=>e.id==='fed_treasuries').flat,1);
 assert.equal(contributions(paths,[{profile:{...profile,sofr:1}}],pool),null);
});
test('supplier nondisclosure cannot be inferred before review or generalized to all HBM sources',()=>{
 const t=Date.parse('2026-12-29T22:28:54.079Z');
 assert.equal(hbmDisclosure(t-1),null);
 assert.equal(hbmDisclosure(t).length,2);
 const hbm=disposition(t).items.find(r=>r.id==='hbm_price');
 assert.equal(hbm.unavailable,false);
 assert.equal(hbm.constraints.at(-1).condition,'supplier-nondisclosure');
});

import {ctaStudies,pooledCTA} from '../src/phase25/cta-history.mjs';
test('CTA matches only complete unique editions in (start,end] and never doubles an existing vote',()=>{
 const pair=paths.map(p=>({...p,ids:p.ids.filter(id=>id!=='algo_buying')}));
 const rows=[{start:'2026-12-02',end:'2026-12-09',extra:[],profile:{...weekly.profiles[0],n:1}}];
 const e={date:'2026-12-09',horizon:'1w',votes:[-1,1,-1]};
 const [study]=ctaStudies(weekly,pair,rows,[e,{...e,horizon:'1m',votes:[1]}]);
 assert.equal(study.n,1);
 assert.ok(study.arms[2][0].ndx>study.arms[1][0].ndx);
 for(const editions of [[e,e],[{...e,date:rows[0].start}],[{...e,votes:[1]}]])
  assert.deepEqual(ctaStudies(weekly,pair,rows,editions),[]);
 assert.deepEqual(ctaStudies(weekly,paths,rows,[e]),[]);
});

test('one CTA vote per week, disagreements stay unresolved and unpaired flat is isolated',()=>{
 const pair=paths.map(p=>({...p,ids:p.ids.filter(id=>id!=='algo_buying')}));
 const rows=['02','09'].map((d,i)=>({start:'2026-12-'+d,end:i?'2026-12-16':'2026-12-09',
  extra:[],profile:{...weekly.profiles[0],n:1}}));
 const pool=weeklyPool(weekly,pair,rows.map(r=>({extra:[],profiles:[r.profile]})));
 const e={date:rows[0].end,url:'https://example.org/a',horizon:'1w',votes:[-1,1,-1]};
 const studies=ctaStudies(weekly,pair,rows,[e,{...e,horizon:'1m',votes:[1,1,-1]},
  {...e,date:rows[1].end,votes:[1]}]);
 const result=pooledCTA(weekly,pair,rows,studies,pool);
 assert.deepEqual(result.pairs[0].votes,[null,1,-1]);
 assert.deepEqual(result.arms.map(a=>[a.name,a.n]),[['up',1],['down',1],['weeklyFlat',2]]);
 const full=weeklyPool(weekly,pair,[{extra:['algo_buying'],profiles:[{...rows[0].profile,algo_buying:1}]},
  {extra:[],profiles:[rows[1].profile]}]);
 for(const [i,h] of full.horizons.entries())for(const k of ['ndx','spx'])
  assert.ok(Math.abs(h.means[k]-pool.horizons[i].means[k]-result.arms[0].horizons[i][k])<1e-9);
 assert.equal(pooledCTA(weekly,pair,rows,studies.slice(0,1),pool),null);
});

test('B690 keeps failed forecast access distinct from paid detail and supplier nondisclosure',()=>{
 const rows=disposition(Date.parse('2026-12-30T01:11:11.830Z')).items;
 const entries=id=>rows.find(r=>r.id===id).constraints;
 assert.equal(rows.filter(r=>r.id!=='inventory'&&r.reason&&r.required).length,14);
 assert.ok(disposition(Date.parse('2026-12-30T01:11:11Z')).items.every(r=>!r.reason&&!r.required));
 assert.equal(entries('inventory').length,3);
 assert.equal(entries('algo_buying')[0].kind,'전망 추정');
 assert.equal(entries('algo_buying')[0].condition,'access-failed');
 assert.equal(entries('hbm_price').filter(c=>c.condition==='supplier-nondisclosure').length,1);
 assert.ok(rows.every(r=>!r.unavailable&&r.constraints.every(c=>c.label)));
});
