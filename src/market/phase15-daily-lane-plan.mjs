// Operational handoff grouped by existing route, never by indicator alone.
// A mixed indicator keeps BOTH its recurring alternative and account lane.
import {intakeRoutePlan} from './phase15-intake-route-plan.mjs';
import {recurringCheckpoint} from './phase15-recurring-checkpoint.mjs';
export function prepareDailyLanePlan(coverage){
 if(coverage?.format!=='P15_DAILY_ROUTE_COVERAGE_1'||coverage.tracked!==47||
  coverage.collectionExecuted!==false||coverage.stored!==false||coverage.formalOutcome!==null||
  !Array.isArray(coverage.items)||coverage.items.length!==47)throw Error('invalid-lane-coverage');
 const routes=intakeRoutePlan(),byId=new Map(coverage.items.map(r=>[r.id,r]));
 if(byId.size!==47||routes.some(r=>!byId.has(r.id)))throw Error('invalid-lane-ids');
 const checkpoint=recurringCheckpoint({knownAt:coverage.preparedAt}),reuse=new Map(),recurring=new Map(),account=new Map();
 function push(map,key,id){const list=map.get(key)??[];list.push(id);map.set(key,list);}
 const items=routes.map(r=>{
  const c=byId.get(r.id);
  if(r.reuseRoute)push(reuse,r.reuseRoute,r.id);
  if(r.recurringRoute)push(recurring,r.recurringRoute,r.id);
  for(const f of r.accountFeeds)push(account,f,r.id);
  return {id:r.id,reuseRoute:r.reuseRoute,recurringRoute:r.recurringRoute,accountFeeds:[...r.accountFeeds],
   publicOnly:!r.reuseRoute&&!r.recurringRoute&&!r.accountFeeds.length,existingAuditFeeds:c.audit.observedFeeds,
   currentLedgerOutcome:c.todayRecorded?.outcome??null,sourceTasks:c.sourceTasks};
 });
 const reuseGroups=[...reuse].map(([route,ids])=>({route,ids,action:'reuse-existing-phase-one-route'}));
 const recurringGroups=[...recurring].map(([route,ids])=>{
  const g=checkpoint.groups[route];if(!g)throw Error('missing-recurring-group');
  return {route,ids,basis:g.basis,lastFullyEvidencedCycle:checkpoint.lastSeen[route],lanes:g.lanes.filter(l=>ids.includes(l.id)),
   action:'compare-confirmed-publication-once'};
 });
 const accountGroups=[...account].map(([feed,ids])=>{
  const diagnosedIds=ids.filter(id=>byId.get(id).audit.observedFeeds.includes(feed));
  return {feed,ids,diagnosedIds,action:diagnosedIds.length?'review-existing-same-run-feed-first':'reuse-existing-response-or-prepare-feed'};
 });
 return {format:'P15_DAILY_LANE_PLAN_1',preparedAt:coverage.preparedAt,checkedOn:coverage.checkedOn,tracked:47,
  reuseGroups,recurringGroups,accountGroups,items,collectionExecuted:false,stored:false,formalOutcome:null};
}
export function dailyLaneSummary(plan,id){
 const r=plan?.items.find(x=>x.id===id);if(!r)return null;
 const group=plan.recurringGroups.find(g=>g.route===r.recurringRoute);
 const lanes=group?.lanes.filter(l=>l.id===id)??[];
 const text=lanes.map(l=>l.variant+' · 보관 관측 '+(l.lastObservation??'미확인')+' · 확인 판본 '+(l.latestCycle??'미확인')+(l.unresolved.length?' · 미해결 '+l.unresolved.join(', '):'')).join(' / ');
 if(!group||!text)return null;
 return '정기 경로 판본 대조 · '+text+(r.accountFeeds.length?' · 별도 계정 준비 경로 '+r.accountFeeds.join(', ')+' 유지':'')+' · 현재 공표/정식 판정 아님';
}
