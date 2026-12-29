import {reviewHeld,operationContext,heldTimeline} from './observation-review.mjs';
import {sessionRisk} from './session-risk.mjs';
import {sessionComparison} from './session-comparison.mjs';
import {localMemberPacket} from '../market/phase15-pair-view.mjs';
import {readiness,referenceEditions,sessionCoverage} from './tracker-readiness.mjs';
import {readAccountHistory,readReleases} from '../market/phase15-account-history.mjs';
import {readPrivateArchive} from '../market/phase15-private-archive.mjs';
import {createPhase15LocalReaders} from '../market/phase15-local-readers.mjs';
import {createLocalFileBatch} from '../market/phase15-local-file-batch.mjs';
import {normalizedExistingLimitedFacts} from '../market/phase15-local-cumulative-compare.mjs';
import {compareLocalHistory} from '../market/phase15-local-history-compare.mjs';

async function owner(client,current){
 if(!current())throw Error('조회 중단');
 const {data,error}=await client.auth.getUser();
 if(error||!current()||!data?.user?.id||data.user.is_anonymous)throw Error('본인 확인 필요');
 return data.user.id;
}

// B197 contains two alternate editions which are selected but not opened.
// Match B238 exactly before comparing the fixed file set. Separate account
// summaries remain available even if this file batch cannot be verified.
export function completeFileBatch(view){
 return view?.status==='complete'&&view.selectedCount===41&&view.openedGroups===37&&
  view.openedFiles===39&&view.unknownCount===0&&view.duplicateCount===0;
}

async function history(client,current,id){
 const files=await readAccountHistory(client,current,id);
 if(!current()||!files?.length)throw Error('이력 미확인');
 const r=createPhase15LocalReaders({fetcher:async()=>{throw Error('외부 조회 금지')}});
 const batch=createLocalFileBatch({readers:r.readers});
 await batch.open(files);
 if(!current()||!completeFileBatch(batch.view()))throw Error('B197 파일 구성 미확인');
 const readers=[r.localDjiaReader,...r.localGiwReaders.values(),...r.localFredReaders.values(),
  ...r.localNqSentimentReaders.values(),r.localNqYahooReader,r.localBtcEtfReader,r.localNasdaqReader,r.localVixReader];
 return {reports:{fed:r.localFedPeReader.view('3y'),sox:r.localSoxPublicPeReader.view(),gpu:r.localGpuPoetMonthlyReader.view()},
  cta:r.localMusePublicReader.view('algo_buying'),chunks:readers.flatMap(reader=>reader.nativeHistory()),member:localMemberPacket(r.localNdxMemberReader)};
}

// One-use, owner-bound retry handles for the three existing readers.
// No account data in the handle, DOM, browser storage or exported results.
const retries=new WeakMap();
// Keep original editions separate. Return only aggregates, never prices or model inputs.
export async function archiveAudit(client,current,market,showSources,ticket,offerRetry){
 const saved=ticket&&retries.get(ticket);
 if(ticket)retries.delete(ticket);
 const id=await owner(client,current);
 if(ticket&&(!saved||saved.id!==id))throw Error('복원 세션 만료');
 // Pin both readers to the same verified session, including intermediate checks.
 const scoped={from:table=>client.from(table),auth:{getUser:async()=>{
  if(await owner(client,current)!==id)throw Error('계정 변경');
  return {data:{user:{id}}};
 }}};
 let rejected=0,unavailable=0;
 const [stored,native,updates]=await Promise.allSettled([
  saved?.archive??readPrivateArchive(scoped,{consent:true,isCurrent:current,includeOfficial:true,includeM2:true}),
  saved?.native??history(scoped,current,id),
  saved?.updates??readReleases(scoped,current,{expectedOwner:id,onInvalid:()=>rejected++,onUnavailable:()=>unavailable++})
 ]);
 if(await owner(client,current)!==id)throw Error('계정 변경');
 const archive=stored.value;
 if(offerRetry&&current()){
  const complete={
   archive:archive&&!archive.failed.length&&!archive.partial.length&&!archive.supplemental.failed?archive:null,
   native:native.value,
   updates:!rejected&&!unavailable?updates.value:null
  };
  const ready=Object.values(complete).filter(Boolean).length;
  if((ready>0||archive)&&ready<3){
   const handle={};
   retries.set(handle,{id,...complete,resume:complete.archive?null:archive});
   offerRetry(handle,3-ready);
  }
 }
 if(current())showSources?.(archive?.items.get('hbm_price'),native.value?.reports.fed);
 const counts=archive&&{total:archive.items.size,partial:archive.partial.length,failed:archive.failed.length,
  limited:[...archive.items.values()].filter(x=>x.modelEligible===false).length};
 const facts=archive?normalizedExistingLimitedFacts(archive.items,archive.supplemental.facts):[];
 const chunks=native.value?.chunks;
 const groups=chunks&&compareLocalHistory(facts,chunks).groups.map(g=>({
  source:g.source,edition:g.edition,first:g.first,last:g.last,count:g.sourceRows,reason:g.reason,
  same:g.counts?.same,different:g.counts?.different,held:g.sourceHeld
 }));
 const comparison=market&&chunks?sessionComparison(market,chunks):null;
 const references=referenceEditions(archive,updates.value??[],native.value?.member);
 const coverage=market?readiness(market,archive,comparison,references):[];
 const risk=market&&chunks?sessionRisk(market,chunks,new Date(),native.value.cta,native.value.reports):null;
 const session=sessionCoverage(coverage,risk);
 const heldReview=reviewHeld(session,archive,coverage);
 return {counts,groups,comparison,coverage,references,risk,session,heldReview,
  timeline:heldTimeline(heldReview,archive?.items,market?.indices),
  operations:operationContext(archive?.items,heldReview),
  updates:{available:updates.status==='fulfilled',rejected,unavailable}};
}
