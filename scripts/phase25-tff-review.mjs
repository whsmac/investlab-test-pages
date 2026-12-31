// Offline check of the existing public-source sample. Never export positions,
// account data or infer an actual publication date from a scheduled release.
import {execFileSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {trackerReference} from '../src/phase25/tracker-references.mjs';

const sample='209d78f08ecb50bbc3ad0e7ee6ec7b5b788269e3:docs/phase2/cftc-tff-source-sample-20261215.json';
const categories=['dealer','asset-manager','leveraged-funds','other-reportables','nonreportable'];
export function checkTff(data,reference){
 const fail=()=>{throw Error('CFTC TFF 보관 표본·분류·미결제약정 대조 필요')};
 if(data.format!=='INVESTLAB_TFF_SOURCE_SAMPLE_V1'||!Array.isArray(data.records)||
    data.reviewDate!=='2026-12-15'||data.modelEligible!==false||data.firstAvailableVerified!==false)fail();
 return Object.entries({ES:'13874A',NQ:'209742'}).map(([root,code])=>{
  const rows=data.records.filter(r=>r.root===root||r.marketCode===code);
  const [r]=rows;
  if(rows.length!==1||r.root!==root||r.marketCode!==code||r.scope!=='futures-only'||
     r.observationDate!=='2026-12-08'||r.reviewedDate!==data.reviewDate||
     r.sourceUrl!=='https://www.cftc.gov/dea/futures/financial_lf.htm'||
     !Number.isSafeInteger(r.openInterest)||r.openInterest<=0||
     Object.keys(r.positions??{}).length!==categories.length)fail();
  let long=0,short=0;
  for(const key of categories){
   const legs=r.positions[key];
   if(!Array.isArray(legs)||legs.length!==(key==='nonreportable'?2:3)||
      !legs.every(n=>Number.isSafeInteger(n)&&n>=0))fail();
   const [buy,sell,spread=0]=legs;
   long+=buy+spread;
   short+=sell+spread;
  }
  if(long!==r.openInterest||short!==r.openInterest)fail();
  const links=reference.comparisons.filter(c=>c.url===r.sourceUrl&&c.source.includes(root+' '+code)&&
   c.detail.includes(r.observationDate)&&c.detail.includes(r.reviewedDate)&&c.detail.includes('최초 공개 시각 미확인'));
  if(links.length!==1)fail();
  return {root,code,source:links[0].source,url:r.sourceUrl,asOf:r.observationDate,reviewed:r.reviewedDate,
   kind:'보고 표본',status:'5개 분류 양방향 합계 일치 · 최초 공개 시각 미확인 · 모델 제외'};
 });
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const cwd=fileURLToPath(new URL('../',import.meta.url));
 const data=JSON.parse(execFileSync('git',['show',sample],{cwd,encoding:'utf8'}));
 console.log(JSON.stringify(checkTff(data,trackerReference('institutional_buying',null,null,data.reviewDate)),null,2));
}
