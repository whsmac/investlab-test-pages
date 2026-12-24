// Descriptive selected-cohort comparison, not a fitted model or verified warning test.
import {readEventRiskPacket,EVENT_RISK_OFFSETS,eventRiskCheckpointScope} from './phase2-event-risk-study.mjs';
import {buildRiskTimeline} from './phase2-risk-timeline.mjs';
import {CORE_INDICATORS} from './phase2-core-indicators.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
import {splitEventRows} from './phase2-event-discovery.mjs';
import {validateDirectionCohort,directionCohortCase,compoundDirectionCase,summarizeDirectionCohort} from './phase2-direction-cohort-review.mjs';
export const CASE_COMPARE_FORMAT='INVESTLAB_CASE_COMPARE_LOCAL_V1';
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&instant(d+'T00:00:00Z')!==null;
const token=s=>typeof s==='string'&&/^[A-Za-z0-9._-]{1,80}$/.test(s);
const registry=new Map(CORE_INDICATORS.map(i=>[i.id,i]));
const RESEARCH_START='2000-01-01';

// Keep the most pairs with disjoint closed observation intervals across both paths.
// Tie-break by checkpoint proximity to D-1, never by agreement or outcome.
function distinctRatePairs(points){
 const overlaps=(a,b)=>a.start<=b.end&&b.start<=a.end;
 const pairs=points.map(p=>[
  {start:p.historicalPriorDate,end:p.historicalObservationDate},
  {start:p.currentPriorDate,end:p.currentObservationDate}
 ]);
 const reasons=pairs.map(([a,b],i)=>points[i].relation==='unknown'||!a.start||!b.start?'unknown':
  overlaps(a,b)?'shared-window':null);
 let best=[];
 for(let mask=1;mask<1<<points.length;mask++){
  const selected=[],used=[];
  for(let i=0;i<points.length;i++)if(mask&(1<<i)){
   if(reasons[i]||pairs[i].some(x=>used.some(y=>overlaps(x,y))))break;
   selected.push(i);used.push(...pairs[i]);
  }
  if(selected.reduce((sum,i)=>sum+(1<<i),0)===mask&&selected.length>=best.length)best=selected;
 }
 const decisions=points.map((p,i)=>reasons[i]??(best.includes(i)?'kept':'reused'));
 const same=best.filter(i=>points[i].relation==='same').length;
 return {decisions,kept:best.length,same,different:best.length-same,
  shared:decisions.filter(x=>x==='shared-window').length,reused:decisions.filter(x=>x==='reused').length,
  unknown:decisions.filter(x=>x==='unknown').length};
}

// Residual 82: fixed six-checkpoint descriptive path comparison, not predictive similarity.
function compareEvidencePaths(historical,current){
 const pairs=historical.rules.map((r,i)=>({r,n:current.rules[i]}));
 const parent=pairs.map((_,i)=>i),root=i=>{while(parent[i]!==i)i=parent[i];return i;},tokens=new Map();
 // Group all shared source/evidence tokens on either path; no duplicate source weights.
 for(const [i,{r,n}] of pairs.entries())for(const p of [...r.points,...n.points])for(const k of [p.sourceId?'source:'+p.sourceId:null,p.evidenceRef?'evidence:'+p.evidenceRef:null].filter(Boolean)){if(tokens.has(k))parent[root(i)]=root(tokens.get(k));else tokens.set(k,i);}
 const groups=new Map();
 for(const [i,{r,n}] of pairs.entries()){
  const id=root(i);if(!groups.has(id))groups.set(id,[]);groups.get(id).push(r.indicatorId);
 }
 const indicators=pairs.map(({r,n})=>{
  const points=r.points.map((h,j)=>{
   const c=n.points[j],known=h.state!=='unknown'&&c.state!=='unknown'&&h.sourceId!==null&&h.sourceId===c.sourceId&&h.unit===c.unit;
   return {days:h.days,relation:known?(h.direction===c.direction?'same':'different'):'unknown',historicalDirection:h.direction,currentDirection:c.direction,historicalRate:known?h.rate:null,currentRate:known?c.rate:null,rateDifference:known&&Number.isFinite(h.rate)&&Number.isFinite(c.rate)&&Number.isFinite(c.rate-h.rate)?c.rate-h.rate:null,unit:known?h.unit:null,historicalStreakDays:known?h.streakDays:null,currentStreakDays:known?c.streakDays:null,historicalPriorDate:h.priorDate,currentPriorDate:c.priorDate,historicalObservationDate:h.observationDate,currentObservationDate:c.observationDate};
  });
  return {indicatorId:r.indicatorId,domainId:r.domainId,label:r.label,points,distinctRates:distinctRatePairs(points),historicalFirstMatchOffset:r.earliestMatchingOffset,currentFirstMatchOffset:n.earliestMatchingOffset};
 });
 const groupChecks=[];
 for(const ids of groups.values())for(const [j,days] of EVENT_RISK_OFFSETS.entries()){
  const states=indicators.filter(x=>ids.includes(x.indicatorId)).map(x=>x.points[j].relation);
  groupChecks.push({days,indicatorIds:[...ids],relation:states.includes('unknown')?'unknown':states.every(x=>x==='same')?'same':'different'});
 }
 const count=k=>groupChecks.filter(x=>x.relation===k).length;
 const same=count('same'),different=count('different'),unknown=count('unknown'),domainCount=new Set(indicators.map(x=>x.domainId)).size;
 const complete=unknown===0&&domainCount>=2&&groups.size>=2;
 return {indicators,groupChecks,sourceGroupCount:groups.size,domainCount,expectedChecks:groupChecks.length,sameChecks:same,differentChecks:different,unknownChecks:unknown,complete,descriptiveAgreementPct:complete?100*same/groupChecks.length:null,independentSourcesVerified:false,causality:null,forecastProbability:null,modelEligible:false};
}

// Strictly pre-anchor local observation windows; never use the anchor or later closes.
export function priorPricePath(hit,n){
 const rows=hit?hit.g.slice(Math.max(0,hit.i-n),hit.i):[];
 const base={window:n,observed:rows.length,startDate:rows[0]?.date??null,endDate:rows.at(-1)?.date??null};
 const unknown={...base,status:hit?'insufficient':'missing-anchor',normalized:null,returnPct:null,maxDrawdownPct:null,maGapPct:null,maSide:null};
 if(rows.length!==n)return unknown;
 const normalized=rows.map(r=>100*(r.close/rows[0].close));
 const last=rows.at(-1).close,max=Math.max(...rows.map(r=>r.close)),average=rows.reduce((s,r)=>s+r.close/max/n,0);
 const returnPct=normalized.at(-1)-100,maGapPct=100*((last/max)/average-1);
 let peak=0,maxDrawdownPct=0;
 for(const r of rows){peak=Math.max(peak,r.close);maxDrawdownPct=Math.min(maxDrawdownPct,100*(r.close/peak-1));}
 if(!normalized.every(v=>Number.isFinite(v)&&v>0)||![returnPct,maGapPct,maxDrawdownPct].every(Number.isFinite))return {...unknown,status:'numeric-limit'};
 return {...base,status:'complete',normalized,returnPct,maxDrawdownPct,maGapPct,maSide:Math.abs(maGapPct)<1e-9?'equal':maGapPct>0?'above':'below'};
}
export function comparePricePaths(historical,current){
 return historical.map((h,i)=>{
  const c=current[i],complete=h.status==='complete'&&c.status==='complete';
  const overlap=!!(h.startDate&&h.endDate&&c.startDate&&c.endDate&&h.startDate<=c.endDate&&c.startDate<=h.endDate);
  const base={window:h.window,historical:h,current:c,overlap,status:complete?'complete':'incomplete',sameSteps:null,totalSteps:h.window-1,meanAbsoluteGapPct:null,returnDifferencePct:null,drawdownDifferencePct:null,maGapDifferencePct:null,maSideRelation:null};
  if(!complete)return base;
  const gap=h.normalized.reduce((sum,v,j)=>sum+Math.abs(c.normalized[j]-v)/h.window,0);
  const returnDifferencePct=c.returnPct-h.returnPct,drawdownDifferencePct=c.maxDrawdownPct-h.maxDrawdownPct,maGapDifferencePct=c.maGapPct-h.maGapPct;
  if(![gap,returnDifferencePct,drawdownDifferencePct,maGapDifferencePct].every(Number.isFinite))return {...base,status:'numeric-limit'};
  const sign=(x,y)=>x===y?0:x>y?1:-1;
  const sameSteps=h.normalized.slice(1).filter((v,j)=>sign(v,h.normalized[j])===sign(c.normalized[j+1],c.normalized[j])).length;
  return {...base,sameSteps,meanAbsoluteGapPct:gap,returnDifferencePct,drawdownDifferencePct,maGapDifferencePct,maSideRelation:h.maSide===c.maSide?'same':'different'};
 });
}

export function compareMarketCases(p,data,{consent=false,asOf}={}){
 req(consent===true&&instant(asOf)!==null&&(exact(p,['format','ticker','comparisonDate','horizon','thresholdPct','anchors','rules','risk'])||exact(p,['format','ticker','comparisonDate','horizon','thresholdPct','anchors','rules','risk','directionCohort']))&&p.format===CASE_COMPARE_FORMAT&&['NDX','SPX'].includes(p.ticker)&&day(p.comparisonDate)&&p.comparisonDate>=RESEARCH_START&&Date.parse(p.comparisonDate+'T00:00:00Z')<=instant(asOf)&&[5,10,20,60].includes(p.horizon)&&Number.isFinite(p.thresholdPct)&&p.thresholdPct>0&&p.thresholdPct<=50,'연구 형식·기간·이용조건 오류');
 req(Array.isArray(p.anchors)&&p.anchors.length>=2&&p.anchors.length<=20&&p.anchors.every(a=>exact(a,['id','date'])&&token(a.id)&&day(a.date)&&a.date>=RESEARCH_START&&a.date<p.comparisonDate)&&new Set(p.anchors.map(a=>a.id)).size===p.anchors.length&&new Set(p.anchors.map(a=>a.date)).size===p.anchors.length,'비교 기준일 2~20개 및 고유 ID 필요');
 req(Array.isArray(p.rules)&&p.rules.length>=1&&p.rules.length<=10&&p.rules.every(a=>exact(a,['indicatorId','direction'])&&registry.has(a.indicatorId)&&['increasing','decreasing','unchanged'].includes(a.direction))&&new Set(p.rules.map(a=>a.indicatorId)).size===p.rules.length,'서로 다른 지표 방향 조건 1~10개 필요');
 const s=data?.series?.[p.ticker];req(s?.status==='ok','동일 지수 관측자료 미연결');
 const groups=Array.isArray(s.segments)?s.segments.flatMap(g=>splitEventRows(g)):splitEventRows(s.rows??[]);
 const loc=new Map();for(const g of groups)for(const [i,row] of g.entries()){req(!loc.has(row.date),'관측일 중복');loc.set(row.date,{g,i});}
 const risk=readEventRiskPacket(p.risk,{consent:true});
 validateDirectionCohort(p.directionCohort,p,{asOf});
 function evidence(date){
  const scope=eventRiskCheckpointScope(date),eligible=scope.filter(c=>c.inScope);
  const byLabel=new Map((eligible.length?buildRiskTimeline(risk.records,{bindings:risk.bindings,checkpoints:eligible.map(({label,asOf})=>({label,asOf}))}).snapshots:[]).map(s=>[s.label,s]));
  // Preserve fixed display slots without reading any pre-2000 observation or fabricating a zero.
  const snapshots=scope.map(c=>byLabel.get(c.label)??{...c,indicators:CORE_INDICATORS.map(i=>({...i,status:'outside-research-period',sourceId:null,unit:null,latest:null,rawDirection:null,modelEligible:false}))});
  const rules=p.rules.map(rule=>{
   const points=snapshots.map((s,j)=>{const i=s.indicators.find(x=>x.id===rule.indicatorId),state=i.status==='available-for-review'&&i.rawDirection!==null?(i.rawDirection===rule.direction?'match':'different'):'unknown';return {days:EVENT_RISK_OFFSETS[j],scope:scope[j].inScope?'in-scope':'outside-research-period',state,direction:i.status==='available-for-review'?i.rawDirection:null,sourceId:i.sourceId,unit:i.unit,rate:state==='unknown'?null:i.changePerCalendarDay,streakDays:state==='unknown'?null:i.streakCalendarDays,priorDate:state==='unknown'?null:i.prior?.observationDate??null,observationDate:i.latest?.observationDate??null,availableAt:i.latest?.availableAt??null,evidenceRef:i.latest?.evidenceRef??null};});
   return {...rule,label:registry.get(rule.indicatorId).label,domainId:registry.get(rule.indicatorId).domainId,points,earliestMatchingOffset:points.find(x=>x.state==='match')?.days??null,state:points.at(-1).state};
  });
  const simultaneous=EVENT_RISK_OFFSETS.map((days,j)=>{const states=rules.map(r=>r.points[j].state);return {days,matched:states.filter(x=>x==='match').length,different:states.filter(x=>x==='different').length,unknown:states.filter(x=>x==='unknown').length,all:states.includes('unknown')?'unknown':states.every(x=>x==='match')?'match':'different'};});
  const directionSignals=directionCohortCase(p.directionCohort,snapshots,{ticker:p.ticker,asOf});
  return {rules,simultaneous,directionSignals,checkpointScope:scope,...(p.directionCohort?.compound?{compoundSignal:compoundDirectionCase(p.directionCohort,snapshots,directionSignals)}:{})};
 }
 const cases=p.anchors.map(a=>{
  const hit=loc.get(a.date),planned=hit?hit.g.slice(hit.i+1,hit.i+1+p.horizon):[],rows=planned.filter(r=>r.date<p.comparisonDate);
  const complete=!!hit&&rows.length===p.horizon,base=hit?hit.g[hit.i].close:null;
  const returns=complete?rows.map(r=>{const ratio=r.close/base;return ratio>0?100*(ratio-1):NaN;}):[];
  const numeric=complete&&returns.every(Number.isFinite);
  const outcomeStatus=!hit?'missing-anchor':!complete&&Date.parse(p.comparisonDate)-Date.parse(a.date)<=p.horizon*86400000?'cutoff-limited':!complete?'insufficient-followup':!numeric?'numeric-limit':'complete';
  const minReturnPct=numeric?Math.min(...returns):null;
  const outcome=!numeric?'unknown':minReturnPct<=-p.thresholdPct+1e-9?'event':'control';
  const firstBreachDate=outcome==='event'?rows[returns.findIndex(v=>v<=-p.thresholdPct+1e-9)].date:null;
  return {...a,outcome,outcomeStatus,base,observed:rows.length,endDate:rows.at(-1)?.date??null,minReturnPct,firstBreachDate,pricePaths:[20,60].map(n=>priorPricePath(hit,n)),...evidence(a.date)};
 });
 // An observed overlap is sufficient to exclude even when one outcome is unknown.
 // A partial earlier window is unresolved unless enough supplied numeric dates precede
 // the later anchor to bound the candidate-window length. No official-calendar claim.
 const ordered=[...cases].sort((a,b)=>a.date.localeCompare(b.date)),observedDates=[...loc.keys()].filter(d=>d<p.comparisonDate).sort();
 for(const a of cases){a.overlap=false;a.overlapUnresolved=false;}
 for(let i=0;i<ordered.length;i++)for(let j=i+1;j<ordered.length;j++){
  const a=ordered[i],b=ordered[j];
  if(a.endDate&&b.date<=a.endDate){a.overlap=b.overlap=true;continue;}
  if(a.observed<p.horizon&&observedDates.filter(d=>d>a.date&&d<b.date).length<p.horizon){a.overlapUnresolved=b.overlapUnresolved=true;}
 }
 const current={date:p.comparisonDate,anchorPresent:loc.has(p.comparisonDate),pricePaths:[20,60].map(n=>priorPricePath(loc.get(p.comparisonDate),n)),...evidence(p.comparisonDate)};
 for(const c of cases)c.currentRelations=c.rules.map((r,j)=>{const h=r.points.at(-1),n=current.rules[j].points.at(-1);return {indicatorId:r.indicatorId,relation:h.state==='unknown'||n.state==='unknown'||h.sourceId!==n.sourceId||h.unit!==n.unit?'unknown':h.direction===n.direction?'same':'different'};});
 for(const c of cases){c.pathComparison=compareEvidencePaths(c,current);c.pricePathComparison=comparePricePaths(c.pricePaths,current.pricePaths);}
 const clean=cases.filter(x=>!x.overlap&&!x.overlapUnresolved&&x.outcome!=='unknown');
 const excluded=cases.filter(x=>!clean.includes(x)).map(x=>({id:x.id,reason:x.overlap?'overlap-excluded':x.overlapUnresolved?'overlap-unresolved':'outcome-unknown'}));
 const classify=(n,m,u)=>n<2||u?'insufficient':m===n?'common':m===1?'single-case':m>1?'some':'none';
 const summary=p.rules.map((rule,j)=>{
  const event=cases.filter(c=>c.outcome==='event'),control=cases.filter(c=>c.outcome==='control');
  const count=group=>Object.fromEntries(['match','different','unknown'].map(k=>[k,group.filter(c=>c.rules[j].state===k).length]));
  const e=count(event),c=count(control);
  // Do not call a singleton specific when any event case is unknown, or call a shared condition predictive.
  const pattern=classify(event.length,e.match,e.unknown);
  const members=kind=>{
   const group=clean.filter(x=>x.outcome===kind);
   return Object.fromEntries(['match','different','unknown'].map(state=>[state,group.filter(x=>x.rules[j].state===state).map(x=>x.id).sort()]));
  };
  const drops=members('event'),controls=members('control');
  const filtered=classify(drops.match.length+drops.different.length+drops.unknown.length,drops.match.length,drops.unknown.length);
  const contrast=controls.match.length?'also-control':controls.unknown.length||!controls.different.length?'unknown':'no-control-match';
  const sensitivity={drops,controls,pattern:filtered,contrast};
  return {...rule,label:registry.get(rule.indicatorId).label,event:e,control:c,pattern,sensitivity,current:current.rules[j].state};
 });
 return {ticker:p.ticker,comparisonDate:p.comparisonDate,horizon:p.horizon,thresholdPct:p.thresholdPct,cases,current,summary,excluded,directionCohort:summarizeDirectionCohort(p.directionCohort,cases),pathComparisonSummary:{status:'selected-case-descriptive',event:cases.filter(c=>c.outcome==='event'&&!c.overlap&&!c.overlapUnresolved&&c.pathComparison.complete).length,control:cases.filter(c=>c.outcome==='control'&&!c.overlap&&!c.overlapUnresolved&&c.pathComparison.complete).length,incomplete:cases.filter(c=>!c.pathComparison.complete).length,overlapExcluded:cases.filter(c=>c.overlap).length,overlapUnresolved:cases.filter(c=>c.overlapUnresolved&&!c.overlap).length,unknownOutcome:cases.filter(c=>c.outcome==='unknown').length,ranking:null,probability:null},sourceVerified:false,calendarVerified:false,independentSample:false,actualCurrentVerified:false,modelEligible:false,probability:null};
}

// Resolve membership from the same fixed audit as the displayed metrics.
export function cohortMembers(result,key){
 const dc=result.directionCohort;
 req(dc && (dc.metrics.some(x=>x.indicatorId===key)||dc.compound&&['baseline','compound'].includes(key)),'검증 조건 미확인');
 const paired=key==='baseline'||key==='compound';
 const pair=new Map((dc.compound?.rows??[]).map(x=>[x.id,x]));
 const audit=new Map(dc.audit.map(x=>[x.id,x]));
 return result.cases.map(c=>{
  const a=audit.get(c.id),both=pair.get(c.id);
  let bucket=a.status;
  if(a.status==='eligible'){
   const state=paired?both[key]:a.signals.find(x=>x.indicatorId===key).state;
   if(paired&&(both.baseline==='unknown'||both.compound==='unknown'))bucket='unpaired';
   else if(state==='unknown')bucket='unknown';
   else if(a.outcome==='event')bucket=state==='present'?'tp':'fn';
   else bucket=state==='present'?'fp':'tn';
  }
  return {id:c.id,date:c.date,bucket,end:c.endDate,min:c.minReturnPct,first:c.firstBreachDate,
   margin:a.outcome==='control'?c.minReturnPct+result.thresholdPct:null};
 });
}

// Project only one pre-event checkpoint. Never return final signal summaries or price outcomes.
export function replayCasePoint(c,index){
 const scope=c.checkpointScope[index];
 req(Number.isInteger(index)&&scope?.inScope&&c.directionSignals?.length,'검증 시점 미확인');
 const signals=c.directionSignals.map(s=>{
  const p=s.points[index];
  req(p.asOf===scope.asOf&&(p.availableAt===null||instant(p.availableAt)!==null&&instant(p.availableAt)<=instant(scope.asOf)),'가용시각 범위 오류');
  return {id:s.indicatorId,state:p.state,observed:p.observationDate,available:p.availableAt,version:p.versionId,
   percentile:p.orientedPercentile,count:p.distinctObservationCount};
 });
 const compound=c.compoundSignal?.points[index];
 if(compound)req(compound.asOf===scope.asOf,'복합 시점 오류');
 return {asOf:scope.asOf,label:scope.label,signals,compound:compound?.state??null};
}

// Compare the declared condition, independently of later price outcomes or other checkpoints.
export function compareCaseConditions(result,index,offset){
 const c=result.cases[index],j=EVENT_RISK_OFFSETS.indexOf(offset);
 req(Number.isInteger(index)&&c&&j>=0,'비교 사례 또는 시점 오류');
 return c.rules.map((rule,k)=>{
  const a=rule.points[j],b=result.current.rules[k].points[j];
  const known=a.state!=='unknown'&&b.state!=='unknown'&&a.sourceId!==null&&a.sourceId===b.sourceId&&a.unit===b.unit;
  const category=!known?'unknown':a.state==='match'?(b.state==='match'?'both':'past'):(b.state==='match'?'current':'neither');
  return {indicatorId:rule.indicatorId,category,past:a,current:b,
   sharedObservation:known&&a.observationDate!==null&&a.observationDate===b.observationDate,
   sharedReference:known&&!!a.evidenceRef&&a.evidenceRef===b.evidenceRef};
 });
}
