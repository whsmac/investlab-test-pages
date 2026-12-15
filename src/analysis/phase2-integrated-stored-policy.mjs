// Offline reconciliation of 284–288. Retain separate measures and never generate model inputs.
import {isDeepStrictEqual} from 'node:util';
import {reviewStoredInstitutionRevisions} from './phase2-stored-institution-revisions.mjs';
import {reviewStoredSepDistribution} from './phase2-stored-sep-distribution.mjs';
import {reviewStoredPolicyWindows} from './phase2-stored-policy-windows.mjs';
import {reviewStoredTffQuality} from './phase2-stored-tff-quality.mjs';
import {reviewStoredInstitutionFilingPairs} from './phase2-stored-institution-filing-pairs.mjs';
const need=(ok,m)=>{if(!ok)throw Error(m)};
const requirements=["17-7","23-29","23-159","23-163","23-164","23-165","23-170","23-171","23-173","23-199","23-203","23-240","16-11","23-158"];
const studyFormats={284:'INVESTLAB_STORED_INSTITUTION_REVISION_REVIEW_V1',285:'INVESTLAB_STORED_SEP_DISTRIBUTION_REVIEW_V1',286:'INVESTLAB_STORED_POLICY_WINDOW_REVIEW_V1',287:'INVESTLAB_STORED_TFF_QUALITY_REVIEW_V1',288:'INVESTLAB_STORED_INSTITUTION_FILING_PAIR_REVIEW_V1'};
export function reviewIntegratedStoredPolicy(p,snapshots){
 const asOf='2026-12-15';
 const r={284:reviewStoredInstitutionRevisions(p.institution,{asOf}),285:reviewStoredSepDistribution(p.sep,{asOf}),286:reviewStoredPolicyWindows(p,{asOf}),287:reviewStoredTffQuality(p.tff,{asOf}),288:reviewStoredInstitutionFilingPairs(p.institution,{asOf})};
 need(Object.keys(snapshots).length===5,'study count');
 for(const [k,v] of Object.entries(r)){const s=snapshots[k];need(s?.format===studyFormats[k]&&s.reviewDate===asOf&&isDeepStrictEqual(s.result,v),'stored result mismatch '+k);need(v.firstAvailableVerified===false&&v.modelEligible===false&&v.sharedPublicationAllowed===false&&v.newProviderRequests===0&&v.databaseWrites===0&&v.requirementsPromoted===0,'study gate '+k);}
 const roster=new Set(p.packages.packages.filter(x=>['C','D','F'].includes(x.id)).flatMap(x=>x.requirements.map(y=>y.id)));
 need(requirements.every(id=>roster.has(id)),'requirement scope');
 need(r[284].observedRecords===r[288].visibleForecastIds.length&&r[284].comparableRevisionPairs===1&&r[284].pairs.every(x=>r[288].visibleForecastIds.includes(x.fromId)&&r[288].visibleForecastIds.includes(x.toId)),'forecast identity');
 need(r[285].outcome!==null&&r[286].counts.matched===0&&r[287].counts.weeklyComparablePairs===0&&r[288].counts.eligiblePairs===0,'no matched studies');
 const m=new Map();
 function add(type,id,stage){const key=type+':'+id;if(!m.has(key))m.set(key,{type,id,stages:[]});const x=m.get(key);if(!x.stages.includes(stage))x.stages.push(stage);}
 for(const id of r[288].visibleForecastIds){add('institution-forecast',id,284);add('institution-forecast',id,288);}
 for(const x of r[288].filings)add('filing-metadata',x.accession,288);
 const sepKeys=new Set(r[285].rows.map(x=>x.releaseDate+':'+r[285].targetYear));
 for(const key of sepKeys)add('sep-projection',key,285);
 for(const x of r[286].rows){
  add('policy-decision',x.date,286);
  for(const d of x.priorSepDates){const key=d+':'+x.date.slice(0,4);need(sepKeys.has(key),'prior SEP lineage');add('sep-projection',key,286);}
  if(x.sameDaySepCount){const a=p.sep.projections.filter(q=>q.releaseDate===x.date);need(a.length===x.sameDaySepCount,'same-day SEP lineage');for(const q of a){const key=q.releaseDate+':'+q.targetYear;need(sepKeys.has(key),'SEP lineage');add('sep-projection',key,286);}}
 }
 for(const x of r[287].rows)add('tff-position',x.marketCode+':'+x.scope+':'+x.observationDate,287);
 const records=[...m.values()].sort((a,b)=>(a.type+':'+a.id).localeCompare(b.type+':'+b.id));
 const counts={uniquePrimaryRecords:records.length,studyRecordMemberships:records.reduce((n,x)=>n+x.stages.length,0),repeatedMemberships:records.reduce((n,x)=>n+x.stages.length-1,0),distinctOutcomeMetadata:1,matchedPolicyWindows:0,eligibleForecastActionPairs:0,weeklyPositionPairs:0,actualEmpiricalStudies:0};
 return {asOf,records,counts,byType:Object.fromEntries([...new Set(records.map(x=>x.type))].map(k=>[k,records.filter(x=>x.type===k).length])),priorityCandidateDates:r[286].priorityCandidateDates,requirements:[...requirements],limitations:['incomplete-history','first-availability-unverified','source-rights-unverified','meeting-expectations-missing','holdings-and-decision-authority-unverified','single-position-date','price-returns-blocked'],independentStatisticalSampleCount:null,actualForecastSkill:null,actualMarketReturns:null,actualTradeVerified:false,modelEligible:false,sharedPublicationAllowed:false,newProviderRequests:0,databaseWrites:0,requirementsPromoted:0};
}
