import test from 'node:test';import assert from 'node:assert/strict';
import {comparePolicyEnvironments,readPolicyReference,matchPolicyReference,POLICY_REFERENCE_FORMAT} from '../src/analysis/phase2-policy-contrast.mjs';
const reference={format:POLICY_REFERENCE_FORMAT,researchId:'synthetic-study',dataVersion:'v1',ticker:'NDX',baseDate:'2024-01-05',cutoff:'2024-01-08T20:00:00Z',caseIds:['s18','s22','other']};
const options={asOf:'2025-01-01T00:00:00Z',consent:true};
const c=(id,year)=>({id,publishedAt:year+'-01-10T19:00:00Z',kind:'hold',windows:[{observations:5,status:'observed',endDate:year+'-01-16',returnPct:1},{observations:60,status:'observed',endDate:'2024-01-09',returnPct:999}],recovery:{confirmationDate:'2024-01-09',confirmationOffset:999},overlap:false});
const review={ticker:'NDX',cases:[c('s18','2018'),c('s22','2022'),c('other','2020')]};
const row=(date,value,release=date)=>({seriesId:'I06',sourceId:'synthetic',versionId:'v1',value,observationDate:date,publishedAt:release+'T12:00:00Z',availableAt:release+'T12:00:00Z',evidenceRef:'fixture',firstAvailableVerified:true});
const packet={format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:[{seriesId:'I06',sourceId:'synthetic',unit:'%',maxAgeDays:30}],records:[row('2018-01-07',1),row('2018-01-08',2),row('2018-01-09',99,'2018-01-10'),row('2022-01-07',3),row('2022-01-08',2),row('2024-01-04',1),row('2024-01-05',2),row('2024-01-06',999,'2024-01-09')]};
test('cohorts not regime labels; vintage cutoffs, raw direction and future outcomes guarded',()=>{
 const r=comparePolicyEnvironments(review,packet,reference,options);assert.deepEqual(r.cases.map(x=>x.cohort),['2018','2022','other']);
 const a=r.cases.map(x=>x.evidence.find(e=>e.historical.id==='I06'));assert.equal(a[0].historical.value,2);assert.equal(a[0].current.value,2);assert.equal(a[0].relation,'same');assert.equal(a[1].relation,'different');assert.equal(a[2].relation,'unknown');
 assert.equal(r.cases[0].windows.length,1);assert.equal(r.cases[0].lag,null);assert.equal(r.classification,null);assert.equal(r.probability,null);assert.equal(r.modelEligible,false);assert.equal(r.paths.length,3);
});
test('reference exact shape, explicit consent, cutoff and identity; mismatch never auto changes',()=>{
 assert.equal(matchPolicyReference(reference,{...options,ticker:'NDX',baseDate:reference.baseDate}).matched,true);assert.equal(matchPolicyReference(reference,{...options,ticker:'SPX',baseDate:reference.baseDate}).matched,false);assert.equal(matchPolicyReference(reference,{...options,ticker:'NDX',baseDate:'2024-01-04'}).matched,false);
 assert.throws(()=>readPolicyReference({...reference,account:1},options));assert.throws(()=>readPolicyReference(reference,{...options,consent:false}));assert.throws(()=>readPolicyReference({...reference,baseDate:'2024-01-08'},options));assert.throws(()=>readPolicyReference({...reference,caseIds:['s18','s18']},options));assert.throws(()=>comparePolicyEnvironments(review,packet,{...reference,caseIds:['missing']},options));
 assert.throws(()=>comparePolicyEnvironments({...review,cases:[...review.cases,c('future','2025')]},packet,{...reference,caseIds:['future']},options));
});

import {comparePolicyPricePaths} from '../src/analysis/phase2-policy-contrast.mjs';
test('same elapsed price context uses reference anchor/cutoff, no historical overlap or future',()=>{
 const ref={...reference,caseIds:['s18','s22','other']};
 const prices=[{date:'2018-01-09',close:100},{date:'2018-01-10',close:80},{date:'2018-01-11',close:90},{date:'2018-01-12',close:null},{date:'2020-01-09',close:100},{date:'2020-01-10',close:110},{date:'2020-01-11',close:null},{date:'2022-01-09',close:100},{date:'2022-01-10',close:120},{date:'2022-01-11',close:110},{date:'2022-01-12',close:null},{date:'2024-01-04',close:90},{date:'2024-01-05',close:100},{date:'2024-01-06',close:105},{date:'2024-01-07',close:95},{date:'2024-01-08',close:999}];
 const cases=review.cases.map(c=>({...c,preCloseDate:c.publishedAt.slice(0,4)+'-01-09',firstAffectedDate:c.publishedAt.slice(0,4)+'-01-10'}));
 const r=comparePolicyPricePaths({...review,cases},ref,prices,options);
 assert.equal(r.elapsed,2);assert.equal(r.current.through,'2024-01-07');assert.ok(Math.abs(r.current.returnPct+5)<1e-9);assert.equal(r.cases[0].status,'observed');assert.ok(Math.abs(r.cases[0].mddPct+20)<1e-9);assert.equal(r.cases[1].status,'observed');assert.equal(r.cases[2].status,'insufficient');assert.equal(r.modelEligible,false);
 assert.deepEqual(r,comparePolicyPricePaths({...review,cases},ref,prices.slice(0,-1),options));
 assert.throws(()=>comparePolicyPricePaths({...review,cases}, {...ref,baseDate:'2024-01-03'},prices,options));
});

test('fixed horizons touching the current anchor cannot supply the earlier result or recovery lag',()=>{
 const a=c('s18','2018');a.overlap=true;
 a.windows[1].endDate=reference.baseDate;a.recovery.confirmationDate=reference.baseDate;
 const result=comparePolicyEnvironments({ticker:'NDX',cases:[a]},packet,{...reference,caseIds:['s18']},options).cases[0];
 assert.equal(result.excludedWindows,1);assert.equal(result.windows.length,1);
 assert.equal(result.lag,null);assert.equal(result.overlap,false);
});
test('a same-day policy event cannot enter the prior evidence comparison',()=>{
 const a={...c('s18','2018'),publishedAt:'2024-01-05T19:00:00Z'};
 const x=comparePolicyEnvironments({ticker:'NDX',cases:[a]},packet,{...reference,caseIds:['s18']},options).cases[0];
 assert.equal(x.prior,false);assert.deepEqual(x.evidence,[]);assert.deepEqual(x.windows,[]);assert.equal(x.overlap,null);
});
test('only selected completed periods establish overlap, including a shared outcome',()=>{
 const a=c('a','2018'),b={...c('b','2018'),publishedAt:'2018-01-16T19:00:00Z'};
 b.windows[0].endDate='2018-01-23';
 const select=()=>comparePolicyEnvironments({ticker:'NDX',cases:[a,b]},packet,{...reference,caseIds:['a','b']},options).cases;
 assert.deepEqual(select().map(x=>x.overlap),[true,true]);
 b.firstAffectedDate='2018-01-17';assert.deepEqual(select().map(x=>x.overlap),[false,false]);
});

test('post-base references respect shared end-of-month calendar and New York cutoff',()=>{
 const ref={...reference,baseDate:'2023-11-30'};
 const check=cutoff=>matchPolicyReference({...ref,cutoff},{...options,ticker:ref.ticker,baseDate:ref.baseDate,months:3});
 const x=check('2024-02-29T04:59:59Z');
 assert.equal(x.timing.targetDate,'2024-02-29');assert.equal(x.timing.phase,'during');
 assert.equal(x.timing.remainingDays,1);assert.equal(x.priorEvidenceEligible,false);
 assert.equal(check('2024-02-29T05:00:00Z').timing.phase,'target-day');
 assert.equal(check('2024-03-01T05:00:00Z').timing.phase,'after');
 assert.equal(matchPolicyReference(ref,{...options,ticker:'SPX',baseDate:ref.baseDate,months:3}).timing,null);
});
test('a non-prior selection remains visible for correction, never silently removed',()=>{
 const later={...review.cases[0],publishedAt:'2024-01-06T19:00:00Z'};
 const r=comparePolicyEnvironments({...review,cases:[later,...review.cases.slice(1)]},packet,reference,options);
 assert.deepEqual(r.nonPriorIds,['s18']);assert.deepEqual(r.reference.caseIds,reference.caseIds);
});

test('NY midnight separates reference evidence from later direction reversals',()=>{
 const first=row('2024-01-02',3),prior=row('2024-01-03',2),later=row('2024-01-04',5);
 prior.availableAt='2024-01-05T04:59:59Z';later.availableAt='2024-01-05T05:00:00Z';
 const input={...packet,records:[...packet.records.slice(0,2),first,prior,later]};
 const x=comparePolicyEnvironments(review,input,reference,options);
 assert.equal(x.priorThrough,'2024-01-05T04:59:59.999Z');
 const e=x.cases[0].evidence.find(v=>v.historical.id==='I06');
 assert.deepEqual([e.baseline.value,e.current.value,e.priorRelation,e.relation,e.changedRelation],[2,5,'different','same',true]);
 assert.deepEqual(x.baseline,comparePolicyEnvironments(review,{...input,records:input.records.slice(0,-1)},reference,options).baseline);
});
test('NY daylight change and first evidence after anchor do not create a prior match',()=>{
 const x=comparePolicyEnvironments(review,packet,{...reference,baseDate:'2024-03-11',cutoff:'2024-03-12T18:00:00Z'},options);
 assert.equal(x.priorThrough,'2024-03-11T03:59:59.999Z');
 assert.ok(x.cases[0].evidence.every(e=>e.priorRelation==='unknown'&&!e.changedRelation));
});
test('equal elapsed paths exclude shared endpoints without dropping visible cases',()=>{
 const prices=['2018-01-09','2018-01-10','2018-01-11','2018-01-12','2018-01-13','2024-01-05','2024-01-06','2024-01-07'].map(date=>({date,close:100}));
 const cases=[0,2].map(i=>({...c('h'+i,'2018'),preCloseDate:prices[i].date,firstAffectedDate:prices[i+1].date,publishedAt:prices[i+1].date+'T18:00:00Z'}));
 const run=rows=>comparePolicyPricePaths({...review,cases},{...reference,caseIds:['h2','h0']},rows,options);
 assert.deepEqual(run(prices).accepted,['h0']);assert.deepEqual(run(prices).overlaps,[{id:'h2',withId:'h0'}]);
 assert.equal(run(prices).cases.length,2);
 assert.deepEqual(run(prices.slice(0,-2)).accepted,[]);
});

test('one NY cutoff separates expired, due and later horizon targets without forecast credit',()=>{
 const ref={...reference,baseDate:'2023-08-31',cutoff:'2024-03-01T04:59:59Z'};
 const match=overrides=>matchPolicyReference(ref,{...options,ticker:'NDX',baseDate:ref.baseDate,months:6,...overrides});
 const m=match({});
 assert.deepEqual(m.horizons.map(h=>[h.months,h.phase,h.remainingDays,h.pastDays]),[
  [3,'after',0,91],[6,'target-day',0,0],[12,'during',184,0],[24,'during',549,0],[36,'during',914,0]]);
 assert.deepEqual(match({months:36}).horizons,m.horizons);
 assert.equal(m.timing.targetDate,'2024-02-29');
 assert.equal(m.priorEvidenceEligible,false);
 assert.deepEqual(match({ticker:'SPX'}).horizons,[]);
 assert.throws(()=>match({months:4}));
});
function cohorts(cases){
 return comparePolicyEnvironments({ticker:'NDX',cases},packet,{...reference,caseIds:cases.map(c=>c.id)},options).cohorts;
}
function episode(id,year,offset=3){
 const x=c(id,year);
 x.preCloseDate=year+'-01-09';
 x.windows[0]={...x.windows[0],confirmationOffset:offset,maxDrawdownPct:-4};
 return x;
}
test('cohort lag uses only the visible period and absent years do not become zeros',()=>{
 const x=episode('x','2018',null),y=episode('y','2022');
 x.recovery={confirmationDate:'2018-01-20',confirmationOffset:9};
 const [five,ten]=cohorts([x,y]);
 assert.deepEqual(five.groups.map(g=>g.medianLag),[null,3,null]);
 assert.equal(five.groups[0].medianReturn,1);
 assert.equal(five.groups[2].medianReturn,null);
 assert.equal(ten.missing,2);
});
test('overlap across New Year is removed before year assignment even on a shared close',()=>{
 const a=episode('a','2018'),b=episode('b','2019');
 a.preCloseDate='2018-12-28';a.publishedAt='2018-12-31T18:00:00Z';a.windows[0].endDate=b.preCloseDate;
 const [w]=cohorts([b,a]);
 assert.deepEqual(w.excluded,[{id:'b',withId:'a'}]);
 assert.deepEqual(w.groups[2].ids,[]);
 assert.deepEqual(cohorts([a,b]),cohorts([b,a]));
});
test('recovery lag excludes unconfirmed cases without dropping their returns',()=>{
 const a=episode('a','2022'),b=episode('b','2022',null);
 b.preCloseDate='2022-02-01';b.publishedAt='2022-02-02T19:00:00Z';
 Object.assign(b.windows[0],{endDate:'2022-02-09',returnPct:-5,maxDrawdownPct:-6});
 const group=cohorts([a,b])[0].groups[1];
 assert.deepEqual([group.confirmed,group.medianLag,group.medianReturn,group.medianDrawdown],[1,3,-2,-5]);
});
import {compareSavedPolicyContext} from '../src/analysis/phase2-policy-contrast.mjs';
test('saved forecast joins only on the same horizon, research and event, without later evidence',()=>{
 const m=matchPolicyReference(reference,{...options,ticker:'NDX',baseDate:reference.baseDate,months:3});
 const context={id:'f',ticker:'NDX',months:3,baseDate:reference.baseDate,cutoff:'2024-01-05T18:00:00Z'};
 const row={researchId:reference.researchId,event:{id:'s18'},version:2,disposition:'not-used',impact:'none',atCapture:{supports:1,contradicts:2,unknown:1},newCounterEvidence:99};
 const run=(c={},x={})=>compareSavedPolicyContext(m,{context:{...context,...c},rows:[{...row,...x}]});
 assert.equal(run().counter,2);assert.equal(run().priorEvidenceEligible,false);
 assert.equal(run().disposition,'not-used');assert.equal(run().version,2);
 for(const c of [{months:6},{baseDate:'2024-01-04'},{ticker:'SPX'}])assert.deepEqual(run(c),{status:'context',priorEvidenceEligible:false});
 assert.equal(run({},{event:{id:'another'}}).status,'case');
 assert.equal(run({},{researchId:'other'}).status,'research');
 assert.equal(run({cutoff:reference.cutoff}).status,'order');
});

import {patternLink} from './fixtures/policy-pattern.mjs';
import {joinPolicyStudy,readPolicyStudy} from '../src/analysis/phase2-policy-contrast.mjs';
test('23-225 round trip for five horizons, original packet untouched, historical window includes event day',()=>{
 const result=comparePolicyEnvironments(review,packet,reference,options);
 const raw=patternLink(reference,'2018-01-01','2018-01-10','2018-01-17','2023-12-01');
 const bundle=joinPolicyStudy(result,raw,options);
 const x=readPolicyStudy(JSON.parse(JSON.stringify(bundle)),options);
 assert.equal(x.linked.eventDate,'2018-01-10');
 assert.deepEqual(x.reference,reference);
 assert.equal(readPolicyStudy(reference,options).linked,null);
 for(const months of [3,6,12,24,36]){
  const m=matchPolicyReference(x.reference,{...options,months,baseDate:reference.baseDate,ticker:'NDX'});
  assert.equal(m.timing.months,months);assert.equal(m.probability,null);assert.equal(m.modelEligible,false);
 }
 raw.pattern.case.selected.rank=3;assert.equal(x.linked.link.pattern.case.selected.rank,1);
});
test('23-225 reject changed declarations, date drift, future or different events and absent consent',()=>{
 const raw=patternLink(reference,'2018-01-01','2018-01-10','2018-01-17','2023-12-01');
 const result=comparePolicyEnvironments(review,packet,reference,options);
 const bundle=joinPolicyStudy(result,raw,options);
 for(const patch of [{researchId:'other'},{dataVersion:'v2'},{eventId:'s22'},{extra:true}])
  assert.throws(()=>readPolicyStudy({...bundle,link:{...raw,...patch}},options));
 for(const patch of [{baseDate:'2024-01-04'},{ticker:'SPX'},{caseIds:['other']}])
  assert.throws(()=>readPolicyStudy({...bundle,reference:{...reference,...patch}},options));
 const event=publishedAt=>readPolicyStudy({...bundle,event:{id:'s18',publishedAt}},options);
 assert.equal(event('2018-01-11T04:59:59Z').linked.eventDate,'2018-01-10');
 assert.throws(()=>event('2018-01-11T05:00:00Z'));
 assert.throws(()=>event('2024-02-01T12:00:00Z'));
 assert.throws(()=>readPolicyStudy(bundle,{...options,consent:false}));
});
test('23-225 only pre-base direction comparisons are transferable without source values',()=>{
 const r=comparePolicyEnvironments(review,packet,reference,options);
 const raw=patternLink(reference,'2018-01-01','2018-01-10','2018-01-17','2023-12-01');
 const bundle=joinPolicyStudy(r,raw,options);
 assert.equal(bundle.basis.kind,'hold');
 assert.deepEqual(bundle.basis.evidence,r.cases[0].evidence.map(x=>({indicatorId:x.historical.id,relation:x.priorRelation})));
 const original=structuredClone(bundle);
 r.cases[0].evidence.forEach(x=>{x.relation='other';x.current.value=999;});
 assert.deepEqual(joinPolicyStudy(r,raw,options),original);
 for(const patch of [{indicatorId:'I01'},{value:123},{relation:'approved'}]){
  const bad=structuredClone(bundle);
  Object.assign(bad.basis.evidence[0],patch);
  assert.throws(()=>readPolicyStudy(bad,options));
 }
});

import {policyBackdrop} from '../src/analysis/phase2-policy-backdrop.mjs';
const backdropReview={priorThrough:'2024-01-05T04:59:59.999Z',cases:[{id:'prior',prior:true,publishedAt:'2018-01-10T19:00:00Z'},{prior:false}]};
const supplement=(date,value,available,version='v1',source='fixture',kind='CPI')=>[kind,date,value,available,available,source,version].join('\t');
const historical=supplement('2017-12-31',2,'2018-01-09T19:00:00Z');
const initial=supplement('2023-11-30',4,'2023-12-10T19:00:00Z');
const compareRows=(...rows)=>policyBackdrop(rows.join('\n'),backdropReview,options)[0].comparisons[0];
test('23-224 inclusive D-1 and NY midnight, delayed revisions, absent and overlapping vintages',()=>{
 const update=supplement('2023-11-30',3,'2024-01-04T23:59:59-05:00','v2');
 const later=supplement('2023-11-30',7,'2024-01-05T00:00:00-05:00','v3');
 const a=compareRows(update,historical,initial);
 assert.deepEqual(compareRows(later,historical,initial,update),a);
 assert.equal(a.difference,1);
 assert.equal(compareRows(initial).past.status,'missing');
 assert.equal(compareRows(historical).reused,true);
 assert.equal(compareRows(historical,historical).difference,null);
 assert.equal(compareRows(historical,supplement('2023-11-30',7,'2023-12-10T19:00:00Z','v1','other')).difference,null);
});
test('23-224 inconsistent references, ambiguous updates, text-only policy judgments and malformed data',()=>{
 for(const bad of [historical.replace('2017-12-31','2017-02-30'),initial.replace('4\t','0x20\t'),historical+'\textra',historical.replace('2017-12-31','2019-01-01')])assert.throws(()=>compareRows(bad));
 assert.throws(()=>policyBackdrop(historical,backdropReview,{consent:false}));
 assert.equal(compareRows(initial,initial.replace('4\t','3\t')).current.status,'conflict');
 assert.equal(compareRows(initial,initial.replace('v1','v2')).current.status,'conflict');
 const rows=policyBackdrop(supplement('2017-12-31','추가 인상 여지','2018-01-09T18:00:00Z','v1','fixture','LIMIT'),backdropReview,options);
 assert.equal(rows.length,1);assert.equal(rows[0].comparisons.at(-1).difference,null);
 assert.equal(rows[0].comparisons.at(-1).past.value,'추가 인상 여지');
});
