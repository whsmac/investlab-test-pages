import {decodePinnedFomc} from '../market/load-existing-fomc-samples.mjs';
import {DocumentIdentityError} from '../market/phase15-account-read.mjs';
import {latestObservations,revisionHolds,heldEditions,heldDates} from './walk-observations.mjs';
import {readIdentity} from '../market/phase15-account-read.mjs';
import {walkWindows} from './owner-walk.mjs';
import {ownerOutcomes} from './owner-outcomes.mjs';
import {datedReportScenario} from './owner-reports.mjs';
import {creditWeeks,creditOutcomes} from './weekly-credit.mjs';
import {creditReview} from './credit.mjs';
import {moneyWindows} from './weekly-macro.mjs';
import {intakeStatus,restoredIntake} from './intake-status.mjs';
import {weeklyExtensions} from './weekly-extension.mjs';
import {weeklyBridge} from './weekly-bridge.mjs';
import {weeklyContext} from './weekly-context.mjs';
import {m2Revisions} from './m2-revisions.mjs';
import {bitcoinContext} from './lagged-history.mjs';
import {reviewHeld,operationContext,heldTimeline} from './observation-review.mjs';
import {sessionRisk} from './session-risk.mjs';
import {sessionComparison} from './session-comparison.mjs';
import {localMemberPacket} from '../market/phase15-pair-view.mjs';
import {readiness,referenceEditions,sessionCoverage} from './tracker-readiness.mjs';
import {readAccountHistory,readReleases,restoredReleasePrefix,RELEASE_PREFIXES,HistoryIdentityError,HistoryFormatError,HistoryAccessError,HistoryTransportError} from '../market/phase15-account-history.mjs';
import {readPrivateArchive} from '../market/phase15-private-archive.mjs';
import {createPhase15LocalReaders} from '../market/phase15-local-readers.mjs';
import {createLocalFileBatch} from '../market/phase15-local-file-batch.mjs';
import {normalizedExistingLimitedFacts} from '../market/phase15-local-cumulative-compare.mjs';
import {compareLocalHistory} from '../market/phase15-local-history-compare.mjs';

async function owner(client,current){
 if(!current())throw Error('조회 중단');
 const {data,error}=await readIdentity(client,current);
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

async function history(client,current,id,token){
 const files=await readAccountHistory(client,current,id,token);
 if(!current()||!files?.length)throw Error('이력 미확인');
 const r=createPhase15LocalReaders({fetcher:async()=>{throw Error('외부 조회 금지')}});
 const batch=createLocalFileBatch({readers:r.readers});
 await batch.open(files);
 if(!current())throw Error('조회 중단');
 if(!completeFileBatch(batch.view()))throw new HistoryFormatError();
 const readers=[r.localDjiaReader,...r.localGiwReaders.values(),...r.localFredReaders.values(),
  ...r.localNqSentimentReaders.values(),r.localNqYahooReader,r.localBtcEtfReader,r.localNasdaqReader,r.localVixReader];
 return {memory:{ddr:r.localServerDdr5Reader.view(),ssd:r.localSsdPostquarterReader.view()},
  reports:{ctaHistory:{weekly:r.localCtaPriorReader.view(),monthly:r.localCtaMonthlyPriorReader.view(),
   additional:r.localCtaAdditionalReader.view()},fed:r.localFedPeReader.view('3y'),sox:r.localSoxPublicPeReader.view(),gpu:r.localGpuPoetMonthlyReader.view()},
  cta:r.localMusePublicReader.view('algo_buying'),chunks:readers.flatMap(reader=>reader.nativeHistory()),member:localMemberPacket(r.localNdxMemberReader)};
}

// One-use, owner-bound retry handles for the three existing readers.
// No account data in the handle, DOM, browser storage or exported results.
// Read the bundled public sample once. Never fetch a replacement from the Fed.
const sampleUrl=new URL('../../docs/phase2/fomc-source-samples-20261215.json',import.meta.url);
let pendingPolicy;
async function policyAnchor(){
 if(!['https:','http:'].includes(sampleUrl.protocol))return null;
 if(!pendingPolicy)pendingPolicy=fetch(sampleUrl,{credentials:'omit',redirect:'error'})
  .then(async response=>{
   if(!response.ok||!response.headers.get('content-type')?.includes('json'))throw Error('표본 미확인');
   return decodePinnedFomc(await response.arrayBuffer());
  }).catch(()=>{pendingPolicy=null;return null;});
 return pendingPolicy;
}

const retries=new WeakMap();
// Keep original editions separate. Return only aggregates, never prices or model inputs.
export async function archiveAudit(client,current,market,showSources,ticket,offerRetry,loadPolicy=policyAnchor){
 const saved=ticket&&retries.get(ticket);
 if(ticket)retries.delete(ticket);
 const id=await owner(client,current);
 if(ticket&&(!saved||saved.id!==id))throw Error('복원 세션 만료');
 // Pin both readers to the same verified session, including intermediate checks.
 let lostIdentity=false;
 const scoped={from:table=>client.from(table),auth:{getUser:async()=>{
  try{if(await owner(client,current)!==id)throw Error('계정 변경');}
  catch(error){lostIdentity=true;throw error;}
  return {data:{user:{id}}};
 }}};
 const token=saved?.token??{};
 const prior=saved?.updates;
 const only=prior?.missing??RELEASE_PREFIXES;
 const missing=[];
 const invalid=new Map();
 let denied=0,brokenPages=0;
 let publicPolicy=saved?.publicPolicy??null;
 async function readStored(){
  if(saved?.archive)return saved.archive;
  if(!saved?.resume)publicPolicy=await loadPolicy();
  if(!current()||lostIdentity)throw Error('조회 중단');
  return readPrivateArchive(scoped,{consent:true,isCurrent:current,includeOfficial:true,includeM2:true,publicPolicy,resume:saved?.resume});
 }
 const [stored,native,extra]=await Promise.allSettled([
  readStored(),
  saved?.native??history(scoped,current,id,token),
  only.length?readReleases(scoped,current,{expectedOwner:id,only,onInvalid:key=>invalid.set(key,(invalid.get(key)??0)+1),
   onUnavailable:(prefix,info)=>{missing.push(prefix);if(info.reason==='page-format')brokenPages++;else if(info.manualOnly)denied++;}}):[]
 ]);
 if(await owner(client,current)!==id||lostIdentity||[stored,native,extra].some(r=>r.reason instanceof HistoryIdentityError||r.reason instanceof DocumentIdentityError))throw Error('계정 변경');
 const archive=stored.value;
 // Prefix failures discard their entire page set. A failed call contributes
 // nothing, including diagnostics from its partially processed pages.
 if(extra.status==='rejected'){
  invalid.clear();
  missing.splice(0,missing.length,...only);
  denied=0;brokenPages=0;
 }
 // Replace a partial prefix only after its full page chain was checked.
 const completePrefixes=new Set(only.filter(key=>!missing.includes(key)));
 const retained=(prior?.rows??[]).filter(r=>!completePrefixes.has(restoredReleasePrefix(r)));
 for(const [key,count] of prior?.invalid??[])if(!completePrefixes.has(key))invalid.set(key,count);
 for(const key of invalid.keys())if(!missing.includes(key))missing.push(key);
 const rejected=[...invalid.values()].reduce((sum,count)=>sum+count,0);
 const rows=[...retained,...(extra.value??[])].sort((a,b)=>
  (b.published||b.asOf).localeCompare(a.published||a.asOf));
 const unavailable=missing.length;
 if(offerRetry&&current()){
  // A curated report can be fully read and still be partial by definition.
  const incomplete=archive?.partial.some(key=>{
   const c=archive.items.get(key)?.archiveCoverage;
   return !c||!Array.isArray(c.missing)||c.missing.length||c.transportMissing?.length||
    c.officialRestored<c.officialExpected||c.restored<c.expected;
  });
  const complete=archive&&!archive.failed.length&&!incomplete&&!archive.supplemental.failed;
  const pending=Number(!complete)+Number(!native.value)+Number(!!unavailable);
  if(pending&&(archive||native.value||unavailable<RELEASE_PREFIXES.length||native.reason instanceof HistoryTransportError)){
   const handle={};
   retries.set(handle,{id,token,publicPolicy,native:native.value,archive:complete?archive:null,
    resume:complete?null:archive,updates:{rows,missing,invalid}});
   offerRetry(handle,pending);
  }
 }
 if(current())showSources?.(archive?.items.get('hbm_price'),native.value?.reports.fed);
 const policy=archive?.items.get('fed_target_range')?.effectiveCoverage;
 const counts=archive&&{policy:policy?.complete?{start:policy.start,end:policy.end}:null,total:archive.items.size,partial:archive.partial.length,failed:archive.failed.length,
  limited:[...archive.items.values()].filter(x=>x.modelEligible===false).length};
 const facts=archive?normalizedExistingLimitedFacts(archive.items,archive.supplemental.facts):[];
 const holds=revisionHolds(rows);
 const chunks=native.value?.chunks&&heldEditions(native.value.chunks,holds);
 const groups=chunks&&compareLocalHistory(facts,chunks,key=>heldDates(holds,key)).groups.map(g=>({
  source:g.source,edition:g.edition,first:g.first,last:g.last,count:g.sourceRows,reason:g.reason,
  same:g.counts?.same,different:g.counts?.different,held:g.sourceHeld
 }));
 const comparison=market&&chunks?sessionComparison(market,chunks):null;
 const basis=new Map();
 const references=referenceEditions(archive,rows,native.value?.member,market?.items?.get('us10y'),market?.indices,basis);
 const paths=[],consensus=[];
 const coverage=market?readiness(market,archive,comparison,references,p=>paths.push(p),p=>consensus.push(p)):[];
 const risk=market&&chunks?sessionRisk(market,chunks,new Date(),native.value.cta,native.value.reports):null;
 const support=comparison?.[0]?.lagged?.confirmation;
 if(risk&&support&&comparison.length===2&&comparison.every(c=>c.lagged?.confirmation&&
   c.lagged.sources.every(v=>risk.signals.some(s=>s.id===v.id&&s.date===v.date&&s.url===v.url))))
  risk.flowSupport=support;
 const session=sessionCoverage(coverage,risk);
 const heldReview=reviewHeld(session,archive,coverage);
 const purchasing=new Map();
 const timeline=heldTimeline(heldReview,archive?.items,market?.indices,references,(month,signs)=>purchasing.set(month,signs));
 const weeks=[];
 const weekly=weeklyContext(archive?.items,market?.indices,w=>weeks.push(w));
 let pool;
 const reports={...native.value?.reports,basis,purchasing,indices:market?.indices,creditWeeks:creditWeeks(archive?.items,weeks),
  moneyWindows:heldReview.some(r=>r.id==="m2")?moneyWindows(archive?.items.get("m2")):[]};
 const extensions=weeklyExtensions(weekly,paths,weeks,chunks,heldReview,reports,references,new Date(),v=>{pool=v;},native.value?.cta);
 if(pool?.credit)pool.credit.outcomes=creditOutcomes(reports.creditWeeks,market?.indices);
 const intake=coverage.length===2&&coverage[0].date===coverage[1].date?
  restoredIntake(intakeStatus(coverage[0].date),archive?.items,rows):null;
 const reportStudy=datedReportScenario(consensus,archive?.supplemental?.failed?[]:archive?.supplemental?.facts,archive?.items,market);
 const outcomes=archive&&!archive.supplemental.failed?ownerOutcomes(market?.indices,archive.items,archive.supplemental.facts):null;
 const walk=walkWindows(market?.indices,archive?.items,chunks,references,{reports,facts:archive?.supplemental?.failed?[]:archive?.supplemental?.facts??[]});
 if(walk&&!missing.includes('p15obs'))walk.observations=latestObservations(rows,walk.through);
 if(walk&&native.value?.memory)walk.memory={...native.value.memory,
  bands:missing.includes('p15release')?null:rows.filter(r=>r.format==='P15_CONTRACT_RANGE_1')};
 return {walk,outcomes,reportStudy,credit:creditReview(archive?.items,paths),intake,counts,groups,comparison,coverage,references,risk,session,heldReview,
  revisions:heldReview.some(r=>r.id==='m2')?m2Revisions(archive?.items.get('m2')):null,
  weekly,extensions,pool,bridge:weeklyBridge(weekly,paths),
  timeline,
  bitcoin:risk&&heldReview.some(v=>v.id==='btc')?bitcoinContext(archive.items.get('btc'),
   chunks.find(c=>c.key==='btc-b147'),market.indices.get('NDX').slice(-20).map(r=>r.date)):null,
  operations:operationContext(archive?.items,heldReview),
  updates:{available:extra.status==='fulfilled',rejected,invalidRoutes:invalid.size,unavailable,denied,brokenPages,historyDenied:native.reason instanceof HistoryAccessError,historyFormat:native.reason instanceof HistoryFormatError}};
}
