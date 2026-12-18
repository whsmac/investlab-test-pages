// 22-8: descriptive sampled activation of previously declared research hypotheses only.
// Consume validated overlap checkpoints; no actual risk level, source independence, duration or model claim.
import {RISK_DOMAINS} from './phase2-core-indicators.mjs';
import {parseResearchInstant} from './phase2-common-contracts.mjs';
const days=(a,b)=>(parseResearchInstant(b)-parseResearchInstant(a))/86400000;
export function summarizeLongDomainPersistence(overlap){
 // Exclude entire volatility domain from this *new* comparison, including restricted VIX/VXN.
 const domainIds=RISK_DOMAINS.filter(d=>d.id!=='R03');
 const checks=overlap?.checkpoints??[];
 if(overlap?.status!=='research-only'||!checks.length)return {status:'not-declared',excludedDomainIds:['R03'],rows:[],continuousDurationVerified:false,riskRanking:false,modelEligible:false};
 const rows=domainIds.map(d=>{
  const states=checks.map(c=>({asOf:c.asOf,...c.domains.find(x=>x.id===d.id)}));
  const latest=states.at(-1);
  let episode=null;const episodes=[];
  const finish=(closureReason,nextCheckAt)=>{if(!episode)return;episodes.push({...episode,observedSpanDays:days(episode.firstObservedAt,episode.lastObservedAt),freshSpanDays:episode.freshChecks>=2?days(episode.firstFreshAt,episode.lastFreshAt):null,closureReason,nextCheckAt,continuousDurationVerified:false});episode=null;};
  for(const s of states){
   if(s.complete&&s.state==='active'){
    if(!episode)episode={firstObservedAt:s.asOf,lastObservedAt:s.asOf,checks:0,freshChecks:0,firstFreshAt:null,lastFreshAt:null};
    episode.checks++;episode.lastObservedAt=s.asOf;
    if(s.freshIndicators.length){episode.freshChecks++;episode.firstFreshAt??=s.asOf;episode.lastFreshAt=s.asOf;}
   }else finish(s.complete?'non-active-check':'incomplete-check',s.asOf);
  }
  finish('open-at-last-check',null);
  const current=episodes.at(-1)?.closureReason==='open-at-last-check'?episodes.at(-1):null;
  const comparableChecks=states.filter(s=>s.complete).length;
  return {domainId:d.id,label:d.label,declaredRules:latest.declaredRules,reviewableRules:latest.reviewableRules,state:latest.complete?latest.state:latest.declaredRules?'incomplete':'undeclared',plannedChecks:checks.length,comparableChecks,incompleteChecks:checks.length-comparableChecks,activeCompleteChecks:states.filter(s=>s.complete&&s.state==='active').length,current,episodes,priorityEligible:!!(current&&current.freshChecks>=2&&current.freshSpanDays>0),latestNewObservation:!!(latest.complete&&latest.state==='active'&&latest.freshIndicators.length)};
 });
 // Not a risk ranking: observed fresh checkpoint span only, then count, then registry id.
 rows.sort((a,b)=>Number(b.priorityEligible)-Number(a.priorityEligible)||(a.priorityEligible&&b.priorityEligible?(b.current.freshSpanDays-a.current.freshSpanDays||b.current.freshChecks-a.current.freshChecks):0)||a.domainId.localeCompare(b.domainId));
 return {status:'research-only',excludedDomainIds:['R03'],rows,continuousDurationVerified:false,riskRanking:false,modelEligible:false};
}
