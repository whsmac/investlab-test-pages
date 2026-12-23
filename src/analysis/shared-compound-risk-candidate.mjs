// D9-C2: descriptive co-occurrence of declared supporting/counter evidence.
// Registry and point-in-time observations are reused; no risk direction inferred from raw values.
import {reviewOverviewRisk} from './overview-risk-review.mjs';
import {buildRiskTimeline} from './phase2-risk-timeline.mjs';
import {reviewRiskChangeCandidate} from './shared-risk-change-candidate.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};

// D10 residual 81: sampled overlap of predeclared indicator hypotheses, not measured risk or causality.
function reviewDomainOverlap(risk,timeline){
 const rules=risk.directionReview.rules,domains=risk.latest.domains;
 const empty={status:'not-declared',checkpoints:[],pairs:[],current:null,causality:null,independenceVerified:false,modelEligible:false,actualAlertsEnabled:false};
 if(!rules.length)return empty;
 const snapshots=timeline.snapshots;
 const checkpoints=snapshots.map((s,k)=>{
  const active=rules.filter(r=>r.points[k]?.state==='active').map(r=>{
   const i=s.indicators.find(x=>x.id===r.indicatorId);
   return {id:r.indicatorId,domainId:r.domainId,fresh:r.points[k].reason==='new-observation',source:i.sourceId,ref:i.latest?.evidenceRef??null};
  });
  // Collapse transitive common-source/evidence chains across active indicators before pair review.
  const parent=active.map((_,i)=>i),root=i=>{while(parent[i]!==i)i=parent[i];return i;},tokens=new Map();
  for(const [i,x] of active.entries())for(const key of [x.source?'source:'+x.source:null,x.ref?'evidence:'+x.ref:null].filter(Boolean)){if(tokens.has(key))parent[root(i)]=root(tokens.get(key));else tokens.set(key,i);}
  const states=domains.map(d=>{
   const rs=rules.filter(r=>r.domainId===d.id),xs=active.filter(x=>x.domainId===d.id);
   const reviewableRules=rs.filter(r=>['candidate','active','released','not-met'].includes(r.points[k]?.state)).length;
   const complete=rs.length>0&&reviewableRules===rs.length;
   const groupIds=xs.map(x=>root(active.indexOf(x))),freshGroupIds=xs.filter(x=>x.fresh).map(x=>root(active.indexOf(x)));
   return {id:d.id,declaredRules:rs.length,reviewableRules,unreviewableRules:rs.length-reviewableRules,complete,state:xs.length?'active':complete?'no-active':'unknown',activeIndicators:xs.map(x=>x.id),freshIndicators:xs.filter(x=>x.fresh).map(x=>x.id),groupIds:[...new Set(groupIds)],freshGroupIds:[...new Set(freshGroupIds)]};
  });
  const coverage={completeActive:states.filter(d=>d.complete&&d.state==='active').length,completeNoActive:states.filter(d=>d.complete&&d.state==='no-active').length,partialActive:states.filter(d=>!d.complete&&d.state==='active').length,incompleteNoActive:states.filter(d=>d.declaredRules>0&&!d.complete&&d.state!=='active').length,undeclared:states.filter(d=>d.declaredRules===0).length};
  return {asOf:s.asOf,domains:states,coverage,activeDomainCount:coverage.completeActive+coverage.partialActive,unknownDomainCount:coverage.incompleteNoActive+coverage.undeclared,sourceGroupCount:new Set(active.map((_,i)=>root(i))).size};
 });
 const pairs=[];
 for(let i=0;i<domains.length;i++)for(let j=i+1;j<domains.length;j++){
  const left=domains[i],right=domains[j];
  if(!rules.some(r=>r.domainId===left.id)||!rules.some(r=>r.domainId===right.id))continue;
  let comparable=0,joint=0,oneActive=0,neitherActive=0,bothFresh=0,bothFreshDistinctGroups=0,bothFreshDisjointGroups=0,streak=0,start=null;
  const episodes=[];let episode=null;
  function closeEpisode(next,reason){
   if(!episode)return;
   episodes.push({...episode,observedSpanDays:(instant(episode.lastObservedAt)-instant(episode.firstObservedAt))/86400000,nextCheckAt:next,closureReason:reason,continuousDurationVerified:false});
   episode=null;
  }
  for(const c of checkpoints){
   const a=c.domains[i],b=c.domains[j],both=a.state==='active'&&b.state==='active';
   // Pair denominator requires all declared rules in both domains to be reviewable.
   if(a.complete&&b.complete){comparable++;if(!both){if(a.state==='active'||b.state==='active')oneActive++;else neitherActive++;}}
   if(a.complete&&b.complete&&both){
    joint++;if(streak===0)start=c.asOf;streak++;
    if(!episode)episode={firstObservedAt:c.asOf,lastObservedAt:c.asOf,checks:0};episode.lastObservedAt=c.asOf;episode.checks++;
    if(a.freshGroupIds.length&&b.freshGroupIds.length){bothFresh++;if(a.freshGroupIds.some(x=>b.freshGroupIds.some(y=>x!==y)))bothFreshDistinctGroups++;if(a.freshGroupIds.every(x=>!b.freshGroupIds.includes(x)))bothFreshDisjointGroups++;}
   }else{closeEpisode(c.asOf,a.complete&&b.complete?'non-joint-observed':'incomplete-check');streak=0;start=null;}
  }
  closeEpisode(null,'open-at-last-check');
  pairs.push({leftId:left.id,rightId:right.id,leftLabel:left.label,rightLabel:right.label,plannedChecks:checkpoints.length,comparableChecks:comparable,incompleteChecks:checkpoints.length-comparable,jointActiveChecks:joint,oneActiveChecks:oneActive,neitherActiveChecks:neitherActive,jointActiveShare:comparable?joint/comparable:null,bothFreshChecks:bothFresh,bothFreshDistinctGroupChecks:bothFreshDistinctGroups,bothFreshDisjointGroupChecks:bothFreshDisjointGroups,jointEpisodes:episodes,jointEpisodeCount:episodes.length,longestObservedJointSpanDays:episodes.length?Math.max(...episodes.map(e=>e.observedSpanDays)):null,currentConsecutiveJointChecks:streak,currentObservedSpanDays:start?(instant(checkpoints.at(-1).asOf)-instant(start))/86400000:null});
 }
 // Count transitions only at the last adjacent checkpoint, never a carry-forward.
 const entered=[],released=[],current=checkpoints.at(-1),previous=checkpoints.at(-2);
 for(const d of current.domains){
  const prior=previous?.domains.find(x=>x.id===d.id);
  if(!d.complete||!prior?.complete)continue;
  const local=rules.filter(r=>r.domainId===d.id);
  if(local.some(r=>r.current.continuityBreak))continue;
  if(d.state==='active'&&prior.state==='no-active'&&d.freshIndicators.length)
   entered.push({id:d.id,indicators:d.freshIndicators,groups:d.freshGroupIds});
  if(d.state==='no-active'&&prior.state==='active'&&prior.activeIndicators.every(id=>{
   const p=local.find(r=>r.indicatorId===id).current;
   return p.state==='released'&&p.reason==='new-observation';
  }))released.push({id:d.id,indicators:prior.activeIndicators});
 }
 const disjointPairs=[];
 for(const [i,x] of entered.entries())for(const y of entered.slice(i+1)){
  if(!x.groups.some(g=>y.groups.includes(g)))disjointPairs.push([x.id,y.id]);
 }
 const transitions={entered:entered.map(({id,indicators})=>({id,indicators})),released,
  disjointPairs,sourceGroups:new Set(entered.flatMap(x=>x.groups)).size};
 const clean=checkpoints.map(c=>({...c,domains:c.domains.map(({groupIds,freshGroupIds,...d})=>d)}));
 return {...empty,status:'research-only',checkpoints:clean,pairs,current:clean.at(-1),transitions};
}

// Same existing review gate; explicit researcher-entered threshold is not calibrated or operational.
export function reviewDeclaredRapidRule(change,rapidRule=null){
 const base={match:null,previousMatch:null,transition:null,actualRapidDeterioration:null,modelEligible:false,actualAlertsEnabled:false};
 if(rapidRule===null)return {...base,status:'not-declared',reason:'no-rule'};
 req(rapidRule&&typeof rapidRule==='object'&&!Array.isArray(rapidRule)&&Object.keys(rapidRule).length===2&&Object.hasOwn(rapidRule,'minIncreasePointsPerDay')&&Object.hasOwn(rapidRule,'maxElapsedDays')&&Number.isFinite(rapidRule.minIncreasePointsPerDay)&&rapidRule.minIncreasePointsPerDay>0&&Number.isInteger(rapidRule.maxElapsedDays)&&rapidRule.maxElapsedDays>=1&&rapidRule.maxElapsedDays<=30,'급속 변화 연구 기준 오류');
 if(change?.status!=='review-candidate'||!Number.isFinite(change.elapsedDays)||change.elapsedDays<=0||!Number.isFinite(change.scoreChangePerCalendarDay))return {...base,status:'insufficient',reason:change?.reason??'comparison-unavailable'};
 if(change.elapsedDays>rapidRule.maxElapsedDays)return {...base,status:'insufficient',reason:'elapsed-window-exceeded'};
 const match=change.scoreChangePerCalendarDay>=rapidRule.minIncreasePointsPerDay;
 const previousMatch=Number.isFinite(change.previousScoreChangePerCalendarDay)&&change.previousElapsedDays>0&&change.previousElapsedDays<=rapidRule.maxElapsedDays
  ?change.previousScoreChangePerCalendarDay>=rapidRule.minIncreasePointsPerDay:null;
 const transition=previousMatch===null?null:match?(previousMatch?'continued':'entered'):(previousMatch?'exited':'outside');
 return {...base,status:'research-comparison',reason:'explicit-uncalibrated-rule',match,previousMatch,transition};
}

export function reviewCompoundRiskCandidate(packet,{asOf,consent=false,maxAgeDays=7,rapidRule=null}={}){
 const change=reviewRiskChangeCandidate(packet,{asOf,consent,maxAgeDays});
 const risk=reviewOverviewRisk(packet,{now:asOf,consent:true}),current=risk.reviewPoints.at(-1).delayed?null:risk.current.assessment,prior=risk.reviewPoints.at(-2)?.delayed?null:risk.history.at(-2)?.assessment;
 const rapidReview=reviewDeclaredRapidRule(change,rapidRule);
 const timeline=buildRiskTimeline(packet.records,{checkpoints:packet.checkpoints,bindings:packet.bindings});
 const previous=timeline.snapshots.at(-2),now=risk.latest;
 const currentSupport=new Map((current?.support??[]).map(x=>[x.indicatorId,x.note])),currentCounter=new Map((current?.counter??[]).map(x=>[x.indicatorId,x.note]));
 const priorSupport=new Set((prior?.support??[]).map(x=>x.indicatorId));
 const rows=now.indicators.filter(i=>currentSupport.has(i.id)||currentCounter.has(i.id)).map(i=>{
  const p=previous?.indicators.find(x=>x.id===i.id),o=i.latest,q=p?.latest;
  const comparable=i.status==='available-for-review'&&p?.status==='available-for-review'&&o&&q&&i.sourceId===p.sourceId&&i.unit===p.unit;
  const advanced=!!(comparable&&o.observationDate>q.observationDate);
  return {indicatorId:i.id,domainId:i.domainId,label:i.label,sourceId:i.sourceId,evidenceRef:o?.evidenceRef??null,observationDate:o?.observationDate??null,previousObservationDate:q?.observationDate??null,rawDelta:advanced?o.value-q.value:null,unit:i.unit,advancedObservation:advanced,supportNote:currentSupport.get(i.id)??null,counterNote:currentCounter.get(i.id)??null,newSupport:!!prior&&!priorSupport.has(i.id)&&currentSupport.has(i.id),riskDirection:null};
 });
 // Conservative union for identical source or evidence reference; group count is not independence.
 const parent=rows.map((_,i)=>i),root=i=>{while(parent[i]!==i)i=parent[i];return i;},tokens=new Map();
 for(const [i,r] of rows.entries())for(const k of [r.sourceId?'source:'+r.sourceId:null,r.evidenceRef?'evidence:'+r.evidenceRef:null].filter(Boolean)){if(tokens.has(k))parent[root(i)]=root(tokens.get(k));else tokens.set(k,i);}
 const groups=new Map();for(const [i,r] of rows.entries()){const k=root(i),g=groups.get(k)??[];g.push(r.indicatorId);groups.set(k,g);}
 const domains=now.domains.map(d=>({...d,supportIndicatorIds:rows.filter(r=>r.domainId===d.id&&r.supportNote!==null).map(r=>r.indicatorId),counterIndicatorIds:rows.filter(r=>r.domainId===d.id&&r.counterNote!==null).map(r=>r.indicatorId),newObservationSupportIds:rows.filter(r=>r.domainId===d.id&&r.supportNote!==null&&r.advancedObservation).map(r=>r.indicatorId),riskDirection:null}));
 const supportive=domains.filter(d=>d.newObservationSupportIds.length>0);
 // Reuse the full lineage, including links through counterevidence. Only new
 // supporting observations contribute to the pair comparison itself.
 const lineage=new Map();
 for(const [id,ids] of groups)for(const indicator of ids)lineage.set(indicator,id);
 const sourceSets=supportive.map(d=>new Set(d.newObservationSupportIds.map(id=>lineage.get(id))));
 const pairs=[];
 for(let i=0;i<supportive.length;i++)for(let j=i+1;j<supportive.length;j++){
  const left=sourceSets[i],right=sourceSets[j];
  const shared=[...left].filter(x=>right.has(x)).length;
  const relation=!shared?'disjoint':shared===left.size&&shared===right.size?'same':'partial';
  pairs.push({left:supportive[i].id,right:supportive[j].id,shared,relation});
 }
 const supportOverlap={groupCount:new Set(sourceSets.flatMap(x=>[...x])).size,pairs,
  comparable:change.status==='review-candidate',independenceVerified:false};
 const comparable=change.status==='review-candidate';
 const rapidReviewMatch=rapidReview.match;
 return {supportOverlap,overlap:reviewDomainOverlap(risk,timeline),change,rows,domains,sourceGroups:[...groups.values()],supportingDomainsWithNewObservations:supportive.map(d=>d.id),compoundReviewCandidate:comparable&&change.scoreDirection==='increased'&&supportive.length>=2,rapidRule:rapidRule?{...rapidRule}:null,rapidReviewMatch,rapidReview,rapidDeterioration:null,independentDomainRiskCount:null,independentSourcesVerified:false,riskScore:null,actualAlertsEnabled:false,popupEligible:false,modelEligible:false,notice:null};
}
