import {fngSource,fngSourceLimit} from './phase15-fng-policy.mjs';
import {H41_RESCHEDULE,H41_CALENDAR_SOURCE} from './phase15-h41-calendar.mjs';
import {BOK_MEMORY_GROUP,BOK_MEMORY_SOURCE} from './phase15-bok-memory-policy.mjs';
import {Z1_MARGIN_GROUP,Z1_MARGIN_SOURCE} from './phase15-z1-margin-policy.mjs';
import {NDX_PE_GROUP,ndxPeSource} from './phase15-dollarliquidity-ndx-policy.mjs';
// Read-only projection of already committed storage receipts and execution events.
// Never expose document keys, source payloads, owner/session IDs, or raw diagnostic text.
import {OFFICIAL_RECURRING,collectionPlan} from './phase15-recurring-policy.mjs';
import {OFFICIAL_GAP_KEYS} from './phase15-official-gap-keys.mjs';
import {RECURRING_RECEIPTS} from './phase15-recurring-receipts.mjs';
import {RECURRING_EVENTS} from './phase15-recurring-events.mjs';
import {BTC_GROUP,btcSourceWindow} from './phase15-coinmetrics-policy.mjs';
import {REPO_GROUP,repoSourceWindow} from './phase15-nyfed-repo-policy.mjs';
import {sofrSourceWindow} from './phase15-nyfed-sofr-policy.mjs';
import {validDay} from './phase15-model.mjs';
export const validRecurringUtc=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(s)&&validDay(s.slice(0,10))&&Number(s.slice(11,13))<24&&Number(s.slice(14,16))<60&&Number(s.slice(17,19))<60&&Number.isFinite(Date.parse(s));
const utc=validRecurringUtc;
const kst=s=>new Date(Date.parse(s)+9*3600000).toISOString().slice(0,10);
const when=s=>Date.parse(s);
const statuses={'not-due':'미공표 확인','awaiting-release-check':'공표 확인 대기',success:'수집 성공',duplicate:'변경 없음 확인',failed:'수집 실패',delayed:'수집 지연','definition-changed':'정의 확인 보류',unverified:'수집 성공 근거 미확인',conflict:'수집 기록 충돌'};
const issues=['conflict','awaiting-release-check','definition-changed','failed','delayed','unverified'];
const reasons=Object.freeze({
 'official-release-unconfirmed':'공식 발표 미확인',
 'official-calendar-rescheduled':'연준 공식 휴일 일정 변경 · 12/29 06:30 KST 예정(실제 발표 미확인)',
 'official-release-exact-readback':'공식 보관판 재조회 일치',
 'official-release-unchanged':'공식 원천 확인 · 변경 없음',
 'official-source-unavailable':'공식 원천 접근 실패',
 'official-release-delayed':'공식 발표 지연',
 'definition-changed':'정의 변경',
 'readback-failed':'보관판 재조회 실패',
 'receipt-missing':'보관 근거 확인 필요',
 'missing-data':'원천 누락'
});
const safeReason=x=>Object.hasOwn(reasons,x)?reasons[x]:'기록된 사유 상세 미확인';
export function h41NotDueEvidence(e){return e.group==='h41'&&e.status==='not-due'&&e.reason==='official-calendar-rescheduled'&&e.sourceUrl===H41_CALENDAR_SOURCE&&e.releaseId===H41_RESCHEDULE.actualScheduled&&e.supersedesReleaseId===H41_RESCHEDULE.original&&e.scheduledAt===H41_RESCHEDULE.scheduledAt&&utc(e.at)&&when(e.at)<when(e.scheduledAt)&&e.checkedOn==='2026-12-27'&&!Object.hasOwn(e,'itemId')&&!Object.hasOwn(e,'variant');}
export function officialUrl(group,source){
 if(typeof source!=='string')return false;
 if(group===BOK_MEMORY_GROUP)return source===BOK_MEMORY_SOURCE;
 if(group===Z1_MARGIN_GROUP)return source===Z1_MARGIN_SOURCE;
 if(group===NDX_PE_GROUP)return ndxPeSource(source);
 if(group===BTC_GROUP)return !!btcSourceWindow(source);
 if(group===REPO_GROUP)return !!repoSourceWindow(source);
 if(group==='nyfed-sofr')return !!sofrSourceWindow(source);
 if(group==='h41')return /^https:\/\/www\.federalreserve\.gov\/releases\/h41\/\d{8}\/$/.test(source);
 if(group==='treasury')return /^https:\/\/home\.treasury\.gov\/resource-center\/data-chart-center\/interest-rates\/pages\/xml\?data=daily_treasury_yield_curve&field_tdr_date_value_month=\d{6}$/.test(source);
 if(group==='fomc')return source==='https://www.federalreserve.gov/monetarypolicy/openmarket.htm';
 if(group==='cpi'||group==='ppi')return source==='https://api.bls.gov/publicAPI/v1/timeseries/data/';
 if(group==='crypto-fng')return fngSource(source);
 if(group==='pce')return source==='https://apps.bea.gov/national/Release/XLS/Survey/Section2All_xls.xlsx';
 return false;
}
// Same identity contract for the append planner, stored receipts and checkpoints.
const publicationGroups=new Set(['h41','cpi','ppi','pce',BOK_MEMORY_GROUP,Z1_MARGIN_GROUP]);
const monthlyGroups=new Set(['cpi','ppi','pce',BOK_MEMORY_GROUP]);
export function recurringReleaseIdentity(group,{releaseId,publishedOn,last,sourceUrl},{selectedOnly=false}={}){
 if(!validDay(releaseId)||!officialUrl(group,sourceUrl))return false;
 if(publicationGroups.has(group)){
  if(publishedOn!==releaseId)return false;
  if(monthlyGroups.has(group))return typeof last==='string'&&validDay(last+'-01')&&last<releaseId.slice(0,7);
  return validDay(last)&&last<releaseId&&(group!=='h41'||sourceUrl.endsWith('/'+releaseId.replaceAll('-','')+'/'));
 }
 // The writer checks the actual compared latest coordinate; stored receipts may
 // contain only changed/added rows, and thus their last stored coordinate can be older.
 if(publishedOn!==null||!validDay(last)||(selectedOnly?last>releaseId:last!==releaseId))return false;
 if(group==='treasury')return sourceUrl.endsWith('='+releaseId.slice(0,7).replace('-',''))&&last.slice(0,7)===releaseId.slice(0,7);
 const window=group===BTC_GROUP?btcSourceWindow(sourceUrl):group===REPO_GROUP?repoSourceWindow(sourceUrl):group==='nyfed-sofr'?sofrSourceWindow(sourceUrl):null;
 return !window||window.first<=last&&releaseId<=window.last;
}
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const releaseId=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,60}$/.test(x);
const newer=(a,b)=>!a||when(b)>when(a)?b:a;
// Batch 35 recorded 18 exact readbacks on this KST date (not an unattended run).
// Do not infer an intra-day readback time from the source's collection timestamp.
const ONE_TIME_READBACK_DAY='2026-12-27';
export function verifiedOneTimeReceipts(id,variant,{knownAt,receipts=OFFICIAL_GAP_KEYS}={}){
 const plan=collectionPlan(id),spec=OFFICIAL_RECURRING[id];
 if(plan.state!=='recurring'||!utc(knownAt)||kst(knownAt)<=ONE_TIME_READBACK_DAY||!Object.hasOwn(spec.series,variant))return [];
 return receipts.filter(r=>r?.id===id&&r.variant===variant&&r.series===spec.series[variant]&&
  hex(r.sha)&&hex(r.rowsSha)&&r.key==='phase15_gap_'+ONE_TIME_READBACK_DAY.replaceAll('-','')+'_'+id+'_'+variant+'_'+r.rowsSha.slice(0,16)&&
  officialUrl(plan.route,r.url)&&Number.isInteger(r.count)&&r.count>0&&(id!=='fear_greed'||r.count<=fngSourceLimit(r.url))&&Number.isInteger(r.missing)&&r.missing>=0&&r.missing<=r.count);
}
function hasOneTimeBaseline(id,variant,knownAt){
 return verifiedOneTimeReceipts(id,variant,{knownAt}).length>0;
}
export function verifiedRecurringReceipts(id,{knownAt,receipts=RECURRING_RECEIPTS}={}){
 const plan=collectionPlan(id);
 if(plan.state!=='recurring'||!utc(knownAt))return [];
 const spec=OFFICIAL_RECURRING[id],variants=Object.keys(spec.series);
 return receipts.filter(r=>r?.id===id&&r.recurring===true&&variants.includes(r.variant)&&r.series===spec.series[r.variant]&&
  utc(r.collectedAt)&&when(r.collectedAt)<=when(knownAt)&&r.retrievedOn===kst(r.collectedAt)&&r.releaseId<=r.retrievedOn&&recurringReleaseIdentity(plan.route,{releaseId:r.releaseId,publishedOn:r.publishedOn,last:r.last,sourceUrl:r.url},{selectedOnly:true})&&
  hex(r.sha)&&hex(r.rowsSha)&&r.key==='phase15_rec_'+id+'_'+r.variant+'_'+r.retrievedOn.replaceAll('-','')+'_'+r.rowsSha.slice(0,16)&&Number.isInteger(r.count)&&r.count>0&&(id!=='fear_greed'||r.count<=fngSourceLimit(r.url))&&Number.isInteger(r.missing)&&r.missing>=0&&r.missing<=r.count);
}
export function recurringStatusView(id,{knownAt,events=RECURRING_EVENTS,receipts=RECURRING_RECEIPTS,privateSuccessAt=null}={}){
 const plan=collectionPlan(id);
 if(plan.state!=='recurring'||!utc(knownAt))return null;
 const spec=OFFICIAL_RECURRING[id],variants=Object.keys(spec.series),today=kst(knownAt);
 // A receipt is emitted only after exact JSONB readback. It proves a stored edition, not an
 // unattended run or the current user's RLS/observation visibility. Never infer a release from a schedule.
 const verified=verifiedRecurringReceipts(id,{knownAt,receipts});
 let lastSuccessAt=utc(privateSuccessAt)&&when(privateSuccessAt)<=when(knownAt)?privateSuccessAt:null;
 for(const r of verified)lastSuccessAt=newer(lastSuccessAt,r.collectedAt);
 const safeEvents=events.filter(e=>e?.group===plan.route&&(!Object.hasOwn(e,'itemId')||e.itemId===id)&&
  (!Object.hasOwn(e,'variant')||(e.itemId===id&&variants.includes(e.variant)))&&Object.hasOwn(statuses,e.status)&&!['conflict','unverified','awaiting-release-check'].includes(e.status)&&
  validDay(e.checkedOn)&&e.checkedOn<=today&&(e.at===null||utc(e.at)&&when(e.at)<=when(knownAt)&&kst(e.at)===e.checkedOn)&&
  releaseId(e.releaseId)&&(e.status==='not-due'?h41NotDueEvidence(e):officialUrl(plan.route,e.sourceUrl)));
 // Keep the original 404 event in the immutable ledger. Only its specific pre-publication
 // misclassification is superseded by verified calendar evidence, never other failures.
 const correction=safeEvents.find(h41NotDueEvidence);
 const effectiveEvents=correction?safeEvents.filter(e=>!(e.group==='h41'&&e.status==='failed'&&e.reason==='official-release-unconfirmed'&&e.at===null&&e.checkedOn===correction.checkedOn&&e.releaseId===correction.supersedesReleaseId&&e.sourceUrl==='https://www.federalreserve.gov/releases/h41/20261224/'&&!Object.hasOwn(e,'itemId')&&!Object.hasOwn(e,'variant'))):safeEvents;
 const latestByVariant=variants.map(variant=>{
  const r=verified.filter(x=>x.variant===variant).sort((a,b)=>when(b.collectedAt)-when(a.collectedAt))[0];
  const applicable=effectiveEvents.filter(e=>!Object.hasOwn(e,'variant')||e.variant===variant).map(e=>{
   const matched=verified.some(x=>x.variant===variant&&x.releaseId===e.releaseId&&(!e.at||when(x.collectedAt)<=when(e.at)));
   // Success requires a receipt from this release. A verified exact unchanged comparison
   // needs prior storage evidence, which can be the original one-time readback rather than
   // a new recurring receipt. Never create a synthetic success/collection timestamp.
   const earlierRecurring=verified.some(x=>x.variant===variant&&(e.at?when(x.collectedAt)<=when(e.at):x.retrievedOn<e.checkedOn));
   const earlierOneTime=e.checkedOn>ONE_TIME_READBACK_DAY&&hasOneTimeBaseline(id,variant,knownAt);
   let status=e.status;
   if(status==='not-due'&&when(knownAt)>=when(e.scheduledAt))status='awaiting-release-check';
   if(status==='success'&&!matched)status='unverified';
   if(status==='duplicate'&&(!(earlierRecurring||earlierOneTime)||e.reason!=='official-release-unchanged'||e.itemId!==id||variants.length>1&&e.variant!==variant))status='unverified';
   return {status,checkedOn:e.checkedOn,at:e.at,releaseId:e.releaseId,reason:status==='awaiting-release-check'?'공표 예정시각 경과 · 실제 발표/보관 확인 필요':safeReason(e.reason)};
  });
  if(r)applicable.push({status:'success',checkedOn:r.retrievedOn,at:r.collectedAt,releaseId:r.releaseId,reason:reasons['official-release-exact-readback']});
  if(!applicable.length)return null;
  const day=applicable.map(x=>x.checkedOn).sort().at(-1),onDay=applicable.filter(x=>x.checkedOn===day);
  const dated=onDay.filter(x=>x.at).sort((a,b)=>when(b.at)-when(a.at)),unknown=onDay.filter(x=>!x.at);
  const latest=dated[0]||unknown[0],ties=[...dated.filter(x=>when(x.at)===when(latest.at)),...unknown];
  // Date-only events cannot establish a chronological order within that day.
  if(ties.some(x=>x.status!==latest.status||x.releaseId!==latest.releaseId))return {status:'conflict',checkedOn:day,at:null,reason:'동일일 이벤트 순서·상태 충돌'};
  return latest;
 });
 const existing=latestByVariant.filter(Boolean);
 if(!existing.length)return lastSuccessAt?{collectionStatus:'수집 성공',lastSuccessAt,lastEventAt:null,reasonCode:null,checkedOn:null,detail:null}:null;
 const issue=issues.map(s=>existing.find(e=>e.status===s)).find(Boolean);
 const partial=existing.length<variants.length||new Set(existing.map(e=>e.releaseId)).size>1;
 const latest=[...existing].sort((a,b)=>b.checkedOn.localeCompare(a.checkedOn)||(when(b.at)||0)-(when(a.at)||0))[0];
 const chosen=issue||latest;
 return {collectionStatus:issue?statuses[issue.status]:partial?'일부 수집 확인':existing.every(e=>e.status==='duplicate')?statuses.duplicate:existing.every(e=>e.status==='not-due')?statuses['not-due']:statuses.success,
  lastSuccessAt,lastEventAt:chosen.at,reasonCode:null,checkedOn:chosen.checkedOn,
  detail:(partial?'일부 시리즈만 근거 확인 · ':'')+chosen.checkedOn+' 공식 수집 확인 · '+chosen.reason};
}
