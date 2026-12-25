// Personal local review of already-retained source editions; no source collection,
// upload, forecast calculation, permission grant, public sharing or model input.
import {HANSUK_REPORT_COMPLETE} from './phase2-hansuk-report-complete-20261225.mjs';
import {HANSUK_REPORT_MUSE} from './phase2-hansuk-report-muse-20261225.mjs';
import {PRIVATE_PUBLICATION_METADATA} from './phase2-institution-publication-metadata-20261225.mjs';
export const PRIVATE_INSTITUTION_HYPOTHESIS_FORMAT='INVESTLAB_PRIVATE_INSTITUTION_HYPOTHESIS_V1';
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const text=(s,n)=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=n;
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const need=v=>{if(!v)throw Error('개인 연구 원문 판본·페이지·가설 기록을 확인하세요.');};
export function reviewPrivateInstitutionHypotheses(raw,{consent=false}={}){
 need(consent===true&&exact(raw,['format','purpose','reviewedDate','records'])&&raw.format===PRIVATE_INSTITUTION_HYPOTHESIS_FORMAT&&raw.purpose==='personal-research-only'&&validDate(raw.reviewedDate)&&Array.isArray(raw.records)&&raw.records.length>0&&raw.records.length<=29);
 const seen=new Set();
 const records=raw.records.map(r=>{
  need(exact(r,['number','sha256','pages','methodBasis','methodNote','sourceThesis','proposedTest','counterEvidence'])&&Number.isInteger(r.number)&&typeof r.sha256==='string'&&/^[a-f0-9]{64}$/.test(r.sha256)&&!seen.has(r.sha256));
  const doc=HANSUK_REPORT_COMPLETE.files.find(f=>f.sha256===r.sha256&&f.number===r.number&&f.kind==='pdf'&&f.part==='main');
  const muse=HANSUK_REPORT_MUSE.files.find(f=>f.sha256===r.sha256&&f.number===r.number&&f.part==='main');
  const f=doc??muse;need(f&&Array.isArray(r.pages)&&r.pages.length>0&&r.pages.length<=10&&r.pages.every((p,i)=>Number.isInteger(p)&&p>=1&&p<=f.pages&&(i===0||p>r.pages[i-1])));
  need(['explicit-process','analytical-premise','thematic-framework'].includes(r.methodBasis)&&['methodNote','sourceThesis','proposedTest','counterEvidence'].every(k=>text(r[k],1200)));
  const pub=PRIVATE_PUBLICATION_METADATA.rows.find(p=>p.sha256===r.sha256);need(pub&&pub.number===r.number&&pub.part==='main');
  seen.add(r.sha256);
  return {...structuredClone(r),sourceUrl:doc?.url??null,publicationDate:pub.date,publicationPrecision:pub.precision,edition:pub.version,privateOnly:true,rightsVerified:false,firstAvailableVerified:false,originalContentVerified:false,methodAndThesisStatus:'user-supplied-private-review',testStatus:'not-executed',modelEligible:false};
 });
 return {reviewedDate:raw.reviewedDate,records,documentCount:records.length,reportCount:new Set(records.map(r=>r.number)).size,independentHypothesesVerified:0,modelEligible:false,shared:false};
}
