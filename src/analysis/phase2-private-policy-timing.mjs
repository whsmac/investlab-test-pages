// Review only user-held selected excerpts of known personal research editions.
// Calendar precision is preserved; no inferred meeting dates, decisions or scores.
import {parseResearchInstant} from './phase2-common-contracts.mjs';
import {HANSUK_REPORT_COMPLETE} from './phase2-hansuk-report-complete-20261225.mjs';
import {HANSUK_REPORT_CAPTURE} from './phase2-hansuk-report-capture-20261225.mjs';
import {reviewCapturedOriginalList} from './phase2-institution-report-capture.mjs';
import {PRIVATE_PUBLICATION_METADATA} from './phase2-institution-publication-metadata-20261225.mjs';
export const PRIVATE_POLICY_TIMING_FORMAT='INVESTLAB_PRIVATE_POLICY_TIMING_V1';
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const need=v=>{if(!v)throw Error('개인 기관 전망 판본·시기 원래 정밀도 확인');};
const text=(v,max)=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=max;
const types=['expected-last-hike','hold-span','expected-first-cut','further-tightening','easing-period','conditional-pause'];
const patterns={month:/^20\d\d-(0[1-9]|1[0-2])$/,quarter:/^20\d\d-Q[1-4]$/,year:/^20\d\d$/};
function timing(v){
 need(exact(v,['precision','from','to']));
 if(v.precision==='unspecified'){need(v.from===null&&v.to===null);return structuredClone(v);}
 need(Object.hasOwn(patterns,v.precision)&&typeof v.from==='string'&&typeof v.to==='string'&&patterns[v.precision].test(v.from)&&patterns[v.precision].test(v.to)&&v.from<=v.to);
 return structuredClone(v);
}
export function reviewPrivatePolicyTiming(raw,{consent=false,asOf}={}){
 const cut=parseResearchInstant(asOf);
 need(consent===true&&cut!==null&&exact(raw,['format','purpose','reviewedAt','records'])&&raw.format===PRIVATE_POLICY_TIMING_FORMAT&&raw.purpose==='personal-research-only');
 const review=parseResearchInstant(raw.reviewedAt);need(review!==null&&review<=cut&&Array.isArray(raw.records)&&raw.records.length>0&&raw.records.length<=26);
 const names=reviewCapturedOriginalList(HANSUK_REPORT_CAPTURE,{consent:true}).rows;
 const seen=new Set(),records=raw.records.map(r=>{
  need(exact(r,['number','sha256','pages','expectations'])&&Number.isInteger(r.number)&&typeof r.sha256==='string'&&/^[a-f0-9]{64}$/.test(r.sha256)&&!seen.has(r.sha256));
  const doc=HANSUK_REPORT_COMPLETE.files.find(f=>f.sha256===r.sha256&&f.number===r.number&&f.part==='main'&&f.kind==='pdf');
  const pub=PRIVATE_PUBLICATION_METADATA.rows.find(p=>p.sha256===r.sha256&&p.number===r.number&&p.part==='main');
  need(doc&&pub&&Array.isArray(r.pages)&&r.pages.length>0&&r.pages.length<=10&&r.pages.every((p,i)=>Number.isInteger(p)&&p>=1&&p<=doc.pages&&(i===0||p>r.pages[i-1])));
  const reviewDay=new Date(review).toISOString().slice(0,10);
  if(pub.date!==null)need(pub.date<=reviewDay.slice(0,pub.date.length));
  need(Array.isArray(r.expectations)&&r.expectations.length>0&&r.expectations.length<=10);
  const events=new Set();
  const expectations=r.expectations.map(e=>{
   need(exact(e,['type','scenario','timing','summary','condition'])&&types.includes(e.type)&&['baseline','conditional','unspecified'].includes(e.scenario)&&text(e.summary,500)&&(e.condition===null||text(e.condition,400)));
   const k=e.type+'|'+e.scenario;need(!events.has(k));events.add(k);
   return {...structuredClone(e),timing:timing(e.timing),outcomeStatus:'not-evaluated',confirmedCycleEnd:false,firstAvailableVerified:false};
  });
  seen.add(r.sha256);
  return {number:r.number,providerName:names.find(n=>n.number===r.number)?.providerName??'기관',sha256:r.sha256,pages:[...r.pages],sourceUrl:doc.url,publicationDate:pub.date,publicationPrecision:pub.precision,expectations};
 });
 return {asOf,reviewedAt:raw.reviewedAt,records,documentCount:records.length,expectationCount:records.reduce((s,r)=>s+r.expectations.length,0),evaluatedCount:0,privateOnly:true,rightsVerified:false,sourceContentVerified:false,firstAvailableVerified:false,modelEligible:false};
}
