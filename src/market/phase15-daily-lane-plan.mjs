// Operational handoff grouped by existing route, never by indicator alone.
// A mixed indicator keeps BOTH its recurring alternative and account lane.
import {intakeRoutePlan} from './phase15-intake-route-plan.mjs';
import {recurringCheckpoint} from './phase15-recurring-checkpoint.mjs';
import {DAILY_OUTCOMES,DAILY_ATTENTION_OUTCOMES} from './phase15-daily-review.mjs';
// Status of the selected committed day only: NOT the completion of each
// source or each recurring variant, and never a permission to query again.
const laneStatus=outcome=>outcome===null?'no-run':outcome==='not-checked'?'not-checked':
 outcome==='offline-only'?'offline-only':DAILY_ATTENTION_OUTCOMES.includes(outcome)?'checked-attention':'recorded-check';
const groupsOf=(ids,rows)=>Object.fromEntries(['not-checked','checked-attention','recorded-check','no-run','offline-only'].map(status=>
 [status,ids.filter(id=>rows.get(id).ledgerStatus===status)]));

export function prepareDailyLanePlan(coverage){
 if(coverage?.format!=='P15_DAILY_ROUTE_COVERAGE_1'||coverage.tracked!==47||
  coverage.collectionExecuted!==false||coverage.stored!==false||coverage.formalOutcome!==null||
  !Array.isArray(coverage.items)||coverage.items.length!==47)throw Error('invalid-lane-coverage');
 const routes=intakeRoutePlan(),byId=new Map(coverage.items.map(r=>[r.id,r]));
 if(byId.size!==47||routes.some(r=>!byId.has(r.id)))throw Error('invalid-lane-ids');
 const checkpoint=recurringCheckpoint({knownAt:coverage.preparedAt}),reuse=new Map(),recurring=new Map(),account=new Map();
 function push(map,key,id){const list=map.get(key)??[];list.push(id);map.set(key,list);}
 const items=routes.map(r=>{
  const c=byId.get(r.id),outcome=c.todayRecorded?.outcome??null;
  if(outcome!==null&&!Object.hasOwn(DAILY_OUTCOMES,outcome))throw Error('invalid-lane-outcome');
  if(coverage.actualRunToday===null?c.todayRecorded!=null:
   !c.todayRecorded||c.todayRecorded.completedAt!==coverage.actualRunToday||c.todayRecorded.checkedOn!==coverage.checkedOn||outcome===null)
   throw Error('invalid-lane-day-record');
  if(r.reuseRoute)push(reuse,r.reuseRoute,r.id);
  if(r.recurringRoute)push(recurring,r.recurringRoute,r.id);
  for(const f of r.accountFeeds)push(account,f,r.id);
  return {id:r.id,reuseRoute:r.reuseRoute,recurringRoute:r.recurringRoute,accountFeeds:[...r.accountFeeds],
   publicOnly:!r.reuseRoute&&!r.recurringRoute&&!r.accountFeeds.length,existingAuditFeeds:c.audit.observedFeeds,
   currentLedgerOutcome:outcome,ledgerStatus:laneStatus(outcome),sourceTasks:c.sourceTasks};
 });
 const rows=new Map(items.map(r=>[r.id,r])),disposition=ids=>groupsOf(ids,rows);
 const reuseGroups=[...reuse].map(([route,ids])=>({route,ids,ledgerDisposition:disposition(ids),action:'reuse-existing-phase-one-route'}));
 const recurringGroups=[...recurring].map(([route,ids])=>{
  const g=checkpoint.groups[route];if(!g)throw Error('missing-recurring-group');
  return {route,ids,basis:g.basis,lastFullyEvidencedCycle:checkpoint.lastSeen[route],lanes:g.lanes.filter(l=>ids.includes(l.id)),
   ledgerDisposition:disposition(ids),action:'compare-confirmed-publication-once'};
 });
 const accountGroups=[...account].map(([feed,ids])=>{
  const diagnosedIds=ids.filter(id=>byId.get(id).audit.observedFeeds.includes(feed));
  const sharedOnly=ids.every(id=>{const r=routes.find(x=>x.id===id);return r.mode==='recurring-shared'&&r.recurringRoute===feed;});
  return {feed,ids,diagnosedIds,ledgerDisposition:disposition(ids),...(sharedOnly?{
   sharedResponseOnly:true,recurringRoute:feed,action:'reuse-shared-recurring-response-only'
  }:{action:diagnosedIds.length?'review-existing-same-run-feed-first':'reuse-existing-response-or-prepare-feed'})};
 });
 return {format:'P15_DAILY_LANE_PLAN_1',preparedAt:coverage.preparedAt,checkedOn:coverage.checkedOn,tracked:47,
  reuseGroups,recurringGroups,accountGroups,independentAccountFeedCount:accountGroups.filter(g=>!g.sharedResponseOnly).length,sharedResponseOnlyCount:accountGroups.filter(g=>g.sharedResponseOnly).length,items,ledgerDisposition:disposition(items.map(r=>r.id)),collectionExecuted:false,stored:false,formalOutcome:null};
}
export function dailyLaneSummary(plan,id){
 const r=plan?.items.find(x=>x.id===id);if(!r)return null;
 const group=plan.recurringGroups.find(g=>g.route===r.recurringRoute);
 const lanes=group?.lanes.filter(l=>l.id===id)??[];
 const text=lanes.map(l=>l.variant+' · 보관 관측 '+(l.lastObservation??'미확인')+' · 확인 판본 '+(l.latestCycle??'미확인')+(l.unresolved.length?' · 미해결 '+l.unresolved.join(', '):'')).join(' / ');
 if(!group||!text)return null;
 const shared=plan.accountGroups.filter(g=>g.sharedResponseOnly&&g.ids.includes(id)).map(g=>g.feed);
 const separate=r.accountFeeds.filter(f=>!shared.includes(f));
 return '정기 경로 판본 대조 · '+text+(separate.length?' · 별도 계정 준비 경로 '+separate.join(', ')+' 유지':'')+
  (shared.length?' · '+shared.join(', ')+' 기존 정기 원응답 인계만 · 독립 추가 요청 없음':'')+' · 현재 공표/정식 판정 아님';
}
