// Private, local-only review of already stored official release documents.
// File ownership metadata is checked for consistency, NOT authenticated here.
import {reviewBoardM2} from './phase2-m2-archive.mjs';
import {summarizePrivateSourceSnapshots} from './phase2-private-source-snapshot.mjs';
import {reviewTffCategories,TFF_CATEGORY_KEY} from './phase2-tff-category-supplement.mjs';
import {validateTffReport} from './phase2-tff-review.mjs';
const M2_DATE='2026-12-22',TFF_DATE='2026-12-21',TFF_PRIOR='2026-12-16';
const check=ok=>{if(!ok)throw Error('보관 발표본의 범위·형식·중복·정합성을 확인하세요.')};
const board='INVESTLAB_BOARD_H6_RELEASES_V1';
const isM2=d=>d?.document_key?.startsWith('board_h6_releases_')&&d.payload?.format===board;
const isTff=d=>d?.document_key?.startsWith('tff_release_')&&d.payload?.sourceProvider==='CFTC';
export async function reviewStoredReleaseDisplay(docs,{family="all"}={}){
 check(Array.isArray(docs)&&docs.length>0&&docs.length<=8&&docs.every(d=>isM2(d)||isTff(d)||d?.document_key===TFF_CATEGORY_KEY));
 check(family==="all"||family==="tff");
 const ownerId=docs[0].user_id;
 if(family==="tff"){
  check(docs.every(d=>d.user_id===ownerId));
  docs=docs.filter(d=>isTff(d)||d.document_key===TFF_CATEGORY_KEY);
  check(docs.some(isTff));
 }
 // Existing provenance, scope, immutable revision and consistency checks.
 const base=docs.filter(d=>isM2(d)||isTff(d)),supplements=docs.filter(d=>d?.document_key===TFF_CATEGORY_KEY);
 check(base.length>0&&supplements.length<=1);
 summarizePrivateSourceSnapshots(base,{ownerId});
 const m2=base.filter(isM2),tff=base.filter(isTff);
 let m2Result=null,tffResult=null;
 if(m2.length){
  const releases=m2.flatMap(d=>d.payload.releases).sort((a,b)=>a.releaseDate.localeCompare(b.releaseDate));
  const latest=releases.at(-1);
  check(releases.length>=2&&latest.releaseDate===M2_DATE);
  // Reuse the dated-Board validator across document boundaries as well.
  reviewBoardM2({...m2[0].payload,reviewDate:M2_DATE,releases},M2_DATE);
  // Keep each validated edition separate. A later revision must never replace
  // the original stored value when the user selects an earlier release date.
  const histories=new Map(),editions=[];
  for(const release of releases){
   const rows=release.rows.map(([month,value])=>{
    const entries=histories.get(month)??[];
    const prior=entries.at(-1);
    const row={month,value,priorValue:prior?.value??null,priorRelease:prior?.releaseDate??null,
     comparison:!prior?'new-to-stored-history':prior.value===value?'unchanged':'revised'};
    entries.push({...row,releaseDate:release.releaseDate});
    histories.set(month,entries);
    return row;
   });
   editions.push({releaseDate:release.releaseDate,rows});
  }
  m2Result={releaseDate:latest.releaseDate,unit:'USD billions',storedReleases:releases.length,rows:editions.at(-1).rows,
   editions,monthHistories:[...histories].sort(([a],[b])=>a.localeCompare(b)).map(([month,entries])=>({month,entries}))};
 }
 if(tff.length){
  const reports=new Map();
  for(const d of tff){
   await validateTffReport(d,ownerId);
   check(d.payload.publishedAt===null&&d.payload.verifiedAvailableAt===null);
   const date=d.payload.rows[0][0];
   check(!reports.has(date)&&date<=TFF_DATE);
   reports.set(date,new Map(d.payload.rows.map(row=>[row[1],row.slice(3)])));
  }
  check(reports.has(TFF_PRIOR)&&reports.has(TFF_DATE));
  const prior=reports.get(TFF_PRIOR),latest=reports.get(TFF_DATE),fields=['전체 미결제약정','자산운용사 롱','자산운용사 숏','자산운용사 스프레드'];
  const rows=['ES','NQ'].flatMap(contract=>fields.map((field,i)=>{
   const previous=prior.get(contract)[i],value=latest.get(contract)[i];
   return {contract,field,previous,value,change:value-previous};
  }));
  tffResult={observationDate:TFF_DATE,priorDate:TFF_PRIOR,unit:'contracts',rows};
 }
 if(supplements.length){check(tffResult);tffResult.categories=await reviewTffCategories(supplements[0],tff,ownerId);}
 return {m2:m2Result,tff:tffResult,descriptiveOnly:true,ownerAuthenticated:false,firstAvailableVerified:false,modelEligible:false};
}
