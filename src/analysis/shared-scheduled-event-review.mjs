// D9-C8: user-supplied scheduled-event metadata; no automatic collection or alerts.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
import {kstAlertDay} from './phase2-alert-policy.mjs';
import {normalizePublicEvidenceUrl} from './shared-evidence-review.mjs';
export const SCHEDULED_EVENTS_FORMAT='INVESTLAB_SCHEDULED_EVENTS_LOCAL_V1';
export const MAX_SCHEDULED_EVENT_BYTES=500000;
const req=(ok,m)=>{if(!ok)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const text=(v,n)=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=n;
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&instant(d+'T00:00:00Z')!==null;
const fields=['id','version','title','category','scheduledDate','scheduledAt','recordedAt','status','sourceUrl'];
export function reviewScheduledEvents(packet,{asOf,consent=false,days=7}={}){
 req(consent===true&&instant(asOf)!==null&&[7,30].includes(days)&&exact(packet,['format','records'])&&packet.format===SCHEDULED_EVENTS_FORMAT&&Array.isArray(packet.records)&&packet.records.length<=500&&new TextEncoder().encode(JSON.stringify(packet)).length<=MAX_SCHEDULED_EVENT_BYTES,'예정 이벤트 자료 또는 이용조건 오류');
 const groups=new Map();
 for(const r of packet.records){
  req(exact(r,fields)&&typeof r.id==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(r.id)&&Number.isSafeInteger(r.version)&&r.version>=1&&text(r.title,160)&&['monetary-policy','economic-release','earnings','other'].includes(r.category)&&day(r.scheduledDate)&&r.scheduledDate>='1990-01-01'&&instant(r.recordedAt)!==null&&['scheduled','cancelled'].includes(r.status),'예정 이벤트 규격 오류');
  req(r.scheduledAt===null||(instant(r.scheduledAt)!==null&&kstAlertDay(r.scheduledAt)===r.scheduledDate),'예정 시각과 한국시간 날짜 불일치');
  req(normalizePublicEvidenceUrl(r.sourceUrl)===r.sourceUrl,'정규화된 공개 출처 주소 필요');
  const list=groups.get(r.id)??[];list.push(r);groups.set(r.id,list);
 }
 const start=kstAlertDay(asOf),end=new Date(Date.parse(start)+(days-1)*86400000).toISOString().slice(0,10);
 const inRange=r=>r.scheduledDate>=start&&r.scheduledDate<=end;
 const latest=[],future=[],changes=[];
 for(const list of groups.values()){
  list.sort((a,b)=>a.version-b.version);
  for(const [i,r] of list.entries())req(r.version===i+1&&(!i||instant(r.recordedAt)>instant(list[i-1].recordedAt)&&r.category===list[0].category),'예정 이벤트 수정 이력 오류');
  const eligible=list.filter(r=>instant(r.recordedAt)<=instant(asOf));future.push(...list.filter(r=>instant(r.recordedAt)>instant(asOf)));
  if(!eligible.length)continue;
  latest.push(eligible.at(-1));
  for(let i=1;i<eligible.length;i++){
   const before=eligible[i-1],after=eligible[i];
   if(!inRange(before)&&!inRange(after))continue;
   const kind=before.status!==after.status?(after.status==='cancelled'?'cancelled':'restored'):
    before.scheduledDate!==after.scheduledDate||instant(before.scheduledAt)!==instant(after.scheduledAt)?'rescheduled':'metadata';
   changes.push({kind,before,after,latestVersion:eligible.at(-1).version});
  }
 }
 // Compare instants across UTC offsets. A date-only declaration has no inferred midnight.
 const byTime=(a,b)=>a.scheduledDate.localeCompare(b.scheduledDate)||
  Number(a.scheduledAt===null)-Number(b.scheduledAt===null)||
  (instant(a.scheduledAt)-instant(b.scheduledAt))||a.id.localeCompare(b.id);
 const active=latest.filter(r=>inRange(r)&&r.status==='scheduled').sort(byTime);
 const elapsed=active.filter(r=>r.scheduledAt!==null&&instant(r.scheduledAt)<instant(asOf));
 const rows=active.filter(r=>r.scheduledAt===null||instant(r.scheduledAt)>=instant(asOf));
 changes.sort((a,b)=>instant(b.after.recordedAt)-instant(a.after.recordedAt)||a.after.id.localeCompare(b.after.id));
 const ids=new Set(rows.map(r=>r.id));
 const snapshot={format:SCHEDULED_EVENTS_FORMAT,records:packet.records.filter(r=>ids.has(r.id)&&instant(r.recordedAt)<=instant(asOf))};
 return {start,end,changes:structuredClone(changes),elapsed:structuredClone(elapsed),rows:structuredClone(rows),snapshot:structuredClone(snapshot),futureVersionCount:future.length,cancelledCount:latest.filter(r=>r.status==='cancelled').length,sourceVerified:false,coverageVerified:false,actualAlertsEnabled:false,modelEligible:false,notices:[]};
}
