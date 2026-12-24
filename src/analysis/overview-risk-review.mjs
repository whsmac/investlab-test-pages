// Local risk review only: declared research assessments are NOT actual issued alerts.
// Original source, availability attestation, calibration and rights remain external.
import {buildRiskTimeline} from './phase2-risk-timeline.mjs';
import {reviewRiskComponents} from './phase2-risk-component-review.mjs';
import {reviewIndicatorDirections} from './phase2-indicator-direction-review.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(ok,m)=>{if(!ok)throw Error(m);},finite=Number.isFinite,day=86400000;
const exact=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const txt=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=500;
export const RISK_REVIEW_FORMAT='INVESTLAB_RISK_REVIEW_LOCAL_V1';
export const MAX_RISK_REVIEW_BYTES=2000000;
export function researchRiskLevel(score){
 if(!finite(score)||score<0||score>100)return '판단 보류';
 return ['정상','관심','주의','경고','심각'][Math.min(4,Math.floor(score/20))];
}
// Only adjacent, comparable assessments may form a run. Elapsed time is
// between sampled checkpoints, never an issued or continuously observed duration.
export function riskReviewPoints(history){
 const points=[];
 for(const [index,h] of history.entries()){
  const prior=history[index-1],a=h.assessment,b=prior?.assessment;
  const delayed=!!a&&instant(a.recordedAt)>instant(h.asOf);
  const reason=!a?'missing':delayed?'late':!prior?'first':!b?'gap':
   instant(b.recordedAt)>instant(prior.asOf)?'prior-late':a.method!==b.method?'method':null;
  const comparable=reason===null;
  const continuing=comparable&&prior.level===h.level;
  const start=continuing?points.at(-1).start:h.asOf;
  points.push({index,asOf:h.asOf,reason,delayed,comparable,
   level:a&&!delayed?h.level:'판단 보류',score:a&&!delayed?h.score:null,
   delta:comparable?h.score-prior.score:null,
   transition:comparable?[prior.level,h.level]:null,
   start:a&&!delayed?start:null,checks:!a||delayed?0:continuing?points.at(-1).checks+1:1,
   elapsedDays:!a||delayed?null:(instant(h.asOf)-instant(start))/day});
 }
 return points;
}
// A declaration is a retrospective reference only. No duration is
// inferred from adjacent scores or extended to the wall clock.
function declaredPeriods(rows,assess,cut,end){
 if(rows===undefined)return [];
 req(Array.isArray(rows)&&rows.length<=31,'발령 이력 범위 오류');
 const seen=new Set();
 const result=rows.map(r=>{
  req(exact(r,['assessmentAsOf','issuedAt','through','recordedAt','sourceRef'])&&txt(r.sourceRef),'발령 이력 형식 오류');
  const a=assess.get(r.assessmentAsOf);
  const start=instant(r.issuedAt),stop=instant(r.through),recorded=instant(r.recordedAt);
  req(a&&!seen.has(a.asOf)&&start!==null&&stop!==null&&recorded!==null&&
   instant(a.recordedAt)<=start&&start<=stop&&stop<=recorded&&recorded<=end,'발령 이력 시각 또는 평가 연결 오류');
  seen.add(a.asOf);
  return {...r,level:researchRiskLevel(a.score),method:a.method,support:a.support,counter:a.counter,
   durationDays:(stop-start)/day,sourceVerified:false};
 }).sort((a,b)=>instant(a.issuedAt)-instant(b.issuedAt));
 for(let i=1;i<result.length;i++){
  const prev=result[i-1],next=result[i];
  req(instant(prev.through)<=instant(next.issuedAt)&&instant(prev.issuedAt)<instant(next.issuedAt)&&
   instant(prev.assessmentAsOf)<instant(next.assessmentAsOf),'발령 기간 중첩 또는 평가 순서 오류');
 }
 return result.filter(x=>instant(x.through)>=cut);
}
function threeMonths(t){const d=new Date(t),n=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-3);d.setUTCDate(Math.min(n,new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()));return +d;}
// Descriptive evidence availability, explicitly separate from risk score and ranking.
// A complete input packet is not an independently verified or calibrated confidence estimate.
function reviewConfidenceEvidence({ticker,latest,history,current,reviewPoints,componentReview,directionReview}){
 const states={'available-for-review':0,'stale-observation':0,'unbound-source':0,'latest-unusable':0,'no-eligible-vintage':0};
 for(const i of latest.indicators)states[i.status]++;
 const available=latest.indicators.filter(i=>i.status==='available-for-review');
 const late=reviewPoints.filter(p=>p.delayed).length;
 const missing=reviewPoints.filter(p=>p.reason==='missing').length;
 const assessment=reviewPoints.at(-1).delayed?null:current.assessment;
 const assessmentTiming={onTime:history.length-late-missing,late,missing,
  latest:!current.assessment?'missing':assessment?'on-time':'late'};
 const support=new Set((assessment?.support??[]).map(x=>x.indicatorId)),counter=new Set((assessment?.counter??[]).map(x=>x.indicatorId));
 const rules=directionReview.rules;
 return {ticker,asOf:latest.asOf,indicatorCount:latest.indicators.length,states,assessmentTiming,
  domains:{total:latest.domains.length,complete:latest.domains.filter(d=>d.availableForReview===d.expected).length,partial:latest.domains.filter(d=>d.availableForReview>0&&d.availableForReview<d.expected).length,none:latest.domains.filter(d=>d.availableForReview===0).length},
  historicalEvidence:{checkpoints:history.length,declaredAssessments:history.filter(h=>h.assessment!==null).length,availableWithRate:available.filter(i=>finite(i.changePerCalendarDay)).length,availableWithAcceleration:available.filter(i=>finite(i.accelerationPerCalendarDaySquared)).length},
  declaredEvidence:{latestAssessmentRecorded:current.assessment!==null,supportCount:support.size,counterCount:counter.size,uniqueIndicators:new Set([...support,...counter]).size,sharedIndicatorCount:[...support].filter(id=>counter.has(id)).length},
  directionEvidence:{declared:rules.length,reviewable:rules.filter(r=>r.current.state!=='unknown').length},
  componentComparableDomains:componentReview.comparableCount,
  confidenceStatus:'unvalidated',actualConfidence:null,actualConfidenceScore:null,sourceVerified:false,independenceVerified:false,calibrated:false,modelEligible:false};
}
export function reviewOverviewRisk(packet,{consent=false,now}={}){
 const end=instant(now);
 req(consent===true&&end!==null&&(['format','ticker','checkpoints','bindings','records','assessments'].every(k=>Object.hasOwn(packet??{},k))&&packet&&typeof packet==='object'&&!Array.isArray(packet)&&Object.keys(packet).every(k=>['format','ticker','checkpoints','bindings','records','assessments','componentReview','directionReview','issuedPeriods'].includes(k)))&&packet.format===RISK_REVIEW_FORMAT&&['NDX','SPX'].includes(packet.ticker),'자료 규격 또는 이용권 확인');
 req(Array.isArray(packet.checkpoints)&&packet.checkpoints.length>=1&&packet.checkpoints.length<=31&&Array.isArray(packet.records)&&packet.records.length<=12000&&Array.isArray(packet.assessments)&&packet.assessments.length<=31,'자료 범위 오류');
 req(packet.checkpoints.every(c=>exact(c,['label','asOf'])&&instant(c.asOf)!==null&&instant(c.asOf)<=end),'기준 시점 오류');
 req(Array.isArray(packet.bindings)&&packet.bindings.every(b=>exact(b,['seriesId','sourceId','unit','maxAgeDays'])),'출처 규격 오류');
 req(packet.records.every(r=>exact(r,['seriesId','sourceId','versionId','value','observationDate','publishedAt','availableAt','evidenceRef','firstAvailableVerified'])&&typeof r.firstAvailableVerified==='boolean'&&(r.value===null||finite(r.value))),'지표 원자료 규격 오류');
 const timeline=buildRiskTimeline(packet.records,{checkpoints:packet.checkpoints,bindings:packet.bindings});
 const by=new Map(timeline.snapshots.map(s=>[s.asOf,s])),assess=new Map();
 for(const a of packet.assessments){
  req(exact(a,['asOf','recordedAt','score','method','support','counter','releaseCondition'])&&by.has(a.asOf)&&!assess.has(a.asOf)&&instant(a.recordedAt)!==null&&instant(a.recordedAt)>=instant(a.asOf)&&instant(a.recordedAt)<=end&&finite(a.score)&&a.score>=0&&a.score<=100&&txt(a.method)&&txt(a.releaseCondition),'연구 평가 기록 오류');
  const s=by.get(a.asOf),available=new Set(s.indicators.filter(i=>i.status==='available-for-review').map(i=>i.id));
  for(const list of [a.support,a.counter]){
   req(Array.isArray(list)&&list.length<=40&&list.every(e=>exact(e,['indicatorId','note'])&&available.has(e.indicatorId)&&txt(e.note))&&new Set(list.map(e=>e.indicatorId)).size===list.length,'평가 근거 연결 오류');
  }
  req(a.support.length>0&&a.counter.length>0,'상반 근거를 모두 기록해야 함');
  assess.set(a.asOf,a);
 }
 const latest=timeline.snapshots.at(-1),cut=threeMonths(instant(latest.asOf)),history=timeline.snapshots.filter(s=>instant(s.asOf)>=cut).map(s=>{
  const a=assess.get(s.asOf);return {date:new Date(instant(s.asOf)).toISOString().slice(0,10),asOf:s.asOf,score:a?.score??null,level:researchRiskLevel(a?.score),assessment:a??null};
 });
 const indicatorHistory=latest.indicators.map(i=>({id:i.id,label:i.label,domainId:i.domainId,unit:i.unit,sourceId:i.sourceId,points:timeline.snapshots.filter(s=>instant(s.asOf)>=cut).map(s=>{
  const v=s.indicators.find(x=>x.id===i.id),o=v.latest;
  return {asOf:s.asOf,status:v.status,value:v.status==='available-for-review'?o.value:null,recordedValue:o?.value??null,observationDate:v.latestObservationDate??null,publishedAt:o?.publishedAt??null,availableAt:o?.availableAt??null,versionId:o?.versionId??null,evidenceRef:o?.evidenceRef??null,sourceVerified:false};
 })}));
 const issuedPeriods=declaredPeriods(packet.issuedPeriods,assess,cut,instant(latest.asOf));
 const current=history.at(-1),reviewPoints=riskReviewPoints(history);
 const componentReview=reviewRiskComponents(packet.componentReview,{ticker:packet.ticker,snapshot:latest,now});
 const directionReview=reviewIndicatorDirections(packet.directionReview,{ticker:packet.ticker,snapshots:timeline.snapshots,now});
 const confidenceEvidence=reviewConfidenceEvidence({ticker:packet.ticker,latest,history,current,reviewPoints,componentReview,directionReview});
 return {ticker:packet.ticker,asOf:latest.asOf,history,issuedPeriods,indicatorHistory,latest,current,componentReview,directionReview,confidenceEvidence,reviewPoints,consecutiveRecordedChecks:reviewPoints.at(-1).checks,actualLevel:'판단 보류',actualIssuedAt:null,actualDurationDays:null,actualAlertsEnabled:false,modelEligible:false,sourceVerified:false};
}
export function sampleOverviewRisk(){
 const dates=['2024-01-02','2024-02-02','2024-03-04','2024-04-02'],asOf=d=>d+'T22:00:00Z';
 const records=dates.flatMap((d,i)=>[['I10','demo-vix',[18,24,30,22][i]],['I08','demo-yield',[4.2,4.1,4.0,3.9][i]]].map(([seriesId,sourceId,value])=>({seriesId,sourceId,versionId:'fixture-1',value,observationDate:d,publishedAt:asOf(d),availableAt:asOf(d),evidenceRef:'synthetic-fixture',firstAvailableVerified:true})));
 return {format:RISK_REVIEW_FORMAT,ticker:'NDX',checkpoints:dates.map(d=>({label:d,asOf:asOf(d)})),bindings:[{seriesId:'I10',sourceId:'demo-vix',unit:'포인트',maxAgeDays:5},{seriesId:'I08',sourceId:'demo-yield',unit:'%',maxAgeDays:5}],records,assessments:[0,1,3].map(i=>({asOf:asOf(dates[i]),recordedAt:asOf(dates[i]),score:[25,65,0,45][i],method:'가상 수동 기록 (산정 모델 아님)',support:[{indicatorId:'I10',note:'가상 변동성 검토'}],counter:[{indicatorId:'I08',note:'가상 금리 변화 비교'}],releaseCondition:'별도 검증 필요'}))};
}

// Presentation order only. Missing declarations stay unknown; never create an actual risk rank.
export function orderRiskDomains(domains,declared,order='registry'){
 req(['registry','coverage','stale','declared-score'].includes(order),'정렬 조건 오류');
 const scores=new Map(declared.map(d=>[d.id,d.researchScore]));
 const score=d=>finite(scores.get(d.id))?scores.get(d.id):null;
 return [...domains].sort((a,b)=>{
  if(order==='coverage')return b.availableForReview*a.expected-a.availableForReview*b.expected||a.id.localeCompare(b.id);
  if(order==='stale')return b.stale-a.stale||a.id.localeCompare(b.id);
  if(order==='declared-score'){const x=score(a),y=score(b);return (x===null?(y===null?0:1):y===null?-1:y-x)||a.id.localeCompare(b.id);}
  return a.id.localeCompare(b.id);
 });
}

// Independent NDX/SPX research views. No common score, relative risk, or source-independence claim.
// Match evidence within each field, without creating a cross-index risk score.
function comparePairDomains(ndx,spx,aligned,shared){
 const common=new Map(shared.map(i=>[i.indicatorId,i]));
 const by=new Map(spx.latest.indicators.map(i=>[i.id,i]));
 const view=i=>({status:i.status,value:i.status==='available-for-review'?i.latest.value:null,
  unit:i.unit,source:i.sourceId,date:i.latestObservationDate,version:i.latest?.versionId,
  publishedAt:i.latest?.publishedAt,availableAt:i.latest?.availableAt,evidence:i.latest?.evidenceRef,
  direction:i.status==='available-for-review'?i.rawDirection:null,
  prior:i.status==='available-for-review'&&i.prior?{date:i.prior.observationDate,value:i.prior.value,
   publishedAt:i.prior.publishedAt,availableAt:i.prior.availableAt,version:i.prior.versionId,evidence:i.prior.evidenceRef}:null});
 function compareChange(a,b,state){
  if(state!=='shared')return {status:'latest-'+state,agree:null};
  if(!a.prior||!b.prior||!a.direction||!b.direction)return {status:'missing-prior',agree:null};
  const x=a.prior,y=b.prior;
  const metadata=(u,v)=>instant(u.publishedAt)===instant(v.publishedAt)&&u.evidence===v.evidence;
  let status='same-inputs';
  if(!metadata(a,b))status='latest-metadata';
  else if(x.date!==y.date)status='prior-date';
  else if(x.version!==y.version)status='prior-version';
  else if(instant(x.availableAt)!==instant(y.availableAt)||!metadata(x,y))status='prior-metadata';
  else if(x.value!==y.value)status='prior-conflict';
  return {status,agree:a.direction===b.direction};
 }
 return ndx.latest.domains.map(d=>{
  const rows=ndx.latest.indicators.filter(i=>i.domainId===d.id).map(i=>{
   const a=view(i),b=view(by.get(i.id)),s=common.get(i.id);
   const state=!aligned?'unaligned':a.value===null||b.value===null?'missing':
    s?(s.valuesAgree?'shared':'conflict'):'distinct';
   return {id:i.id,label:i.label,ndx:a,spx:b,state,change:compareChange(a,b,state)};
  });
  const count=k=>rows.filter(r=>r.state===k).length;
  return {id:d.id,label:d.label,rows,shared:count('shared'),conflicts:count('conflict'),
   missing:count('missing'),distinct:count('distinct'),unaligned:count('unaligned'),
   opposite:rows.filter(r=>r.change.agree===false).length,
   changedBasis:rows.filter(r=>r.state==='shared'&&r.change.status!=='same-inputs').length};
 });
}
// Compare changes only when both endpoints are observations in both series.
// A checkpoint on just one side interrupts the comparison, even if its score is absent.
function pairedRiskHistory(ndx,spx){
 const index=r=>new Map(r.reviewPoints.map((p,i)=>[instant(p.asOf),{...p,method:r.history[i].assessment?.method}]));
 const a=index(ndx),b=index(spx);
 const times=[...new Set([...a.keys(),...b.keys()])].sort((x,y)=>x-y);
 const rows=times.map((time,i)=>{
  const x=a.get(time),y=b.get(time),prior=times[i-1];
  const point=p=>!p?null:{score:p.score,level:p.level,delayed:p.delayed};
  const reason=!x||!y?'unmatched':x.delayed||y.delayed?'late':
   x.score===null||y.score===null?'missing':x.method!==y.method?'different-method':
   i===0?'first':!a.has(prior)||!b.has(prior)?'different-start':
   x.reason==='method'||y.reason==='method'?'changed-method':
   !x.comparable||!y.comparable?'prior-unavailable':null;
  const row={asOf:new Date(time).toISOString(),ndx:point(x),spx:point(y),reason,change:null};
  if(reason)return row;
  const sign=Math.sign(x.delta)*Math.sign(y.delta);
  const direction=sign<0?'opposite':sign>0?(x.delta>0?'up':'down'):
   x.delta===0&&y.delta===0?'flat':'one-flat';
  row.change={from:new Date(prior).toISOString(),ndx:x.delta,spx:y.delta,direction};
  return row;
 });
 const counts={up:0,down:0,opposite:0,flat:0,'one-flat':0};
 let compared=0;
 for(const r of rows)if(r.change){counts[r.change.direction]++;compared++;}
 return {rows,counts,compared};
}
export function reviewIndexRiskPair(packets,{consent=false,now}={}){
 req(consent===true&&Array.isArray(packets)&&packets.length===2&&new Set(packets.map(p=>p?.ticker)).size===2&&packets.every(p=>['NDX','SPX'].includes(p?.ticker)),'나스닥100·S&P500 각각 한 파일 및 이용조건 확인');
 const reviews=packets.map(p=>reviewOverviewRisk(p,{consent,now})).sort((a,b)=>a.ticker.localeCompare(b.ticker));
 const [ndx,spx]=reviews,aligned=instant(ndx.asOf)===instant(spx.asOf);
 // A matching declared observation identity is not an independent second piece of evidence.
 const identity=i=>i.status==='available-for-review'&&i.latest&&i.sourceId&&i.latest.versionId&&i.latestObservationDate?JSON.stringify([i.id,i.sourceId,i.latest.versionId,i.latestObservationDate,instant(i.latest.availableAt),i.unit]):null;
 const by=new Map(spx.latest.indicators.map(i=>[identity(i),i]).filter(([k])=>k!==null)),shared=[];
 if(aligned)for(const i of ndx.latest.indicators){const k=identity(i),j=k&&by.get(k);if(j)shared.push({indicatorId:i.id,label:i.label,sourceId:i.sourceId,observationDate:i.latestObservationDate,versionId:i.latest.versionId,valuesAgree:i.latest.value===j.latest.value});}
 return {pairedHistory:aligned?pairedRiskHistory(ndx,spx):null,aligned,asOf:aligned?ndx.asOf:null,reviews,shared,domainEvidence:comparePairDomains(ndx,spx,aligned,shared),sourceIndependenceVerified:false,actualCombinedScore:null,actualCombinedLevel:'판단 보류',actualConfidence:null,modelEligible:false,actualAlertsEnabled:false};
}

// Describe the two selected observations only. A changed version ID is not a new observation.
function compareDomainEvidence(was,current,indicators,old,priorAsOf){
 const role=(domain,id)=>{
  const used=key=>domain[key].some(x=>x.indicatorId===id);
  return used('support')?(used('counter')?'both':'support'):used('counter')?'counter':'unused';
 };
 const stamp=x=>({date:x.observationDate,version:x.versionId,availableAt:x.availableAt});
 return indicators.filter(i=>i.domainId===current.id).map(i=>{
  const prior=old.get(i.id),a=prior.latest,b=i.latest;
  const status=a.observationDate!==b.observationDate
   ?instant(b.availableAt)<=instant(priorAsOf)?'previously-available':'new-date'
   :a.versionId!==b.versionId?'revision':'same';
  const baseline=prior.prior.observationDate!==i.prior.observationDate?'different-date':
   prior.prior.versionId!==i.prior.versionId?'revision':'same';
  return {id:i.id,label:i.label,status,baseline,before:stamp(a),after:stamp(b),
   priorBefore:stamp(prior.prior),priorAfter:stamp(i.prior),fromRole:role(was,i.id),toRole:role(current,i.id)};
 });
}

// Compare two reviewed local declarations. Never infer actual alert levels or rank incomplete domains.
export function compareDomainDeclarations(previous,current){
 const a=previous.componentReview,b=current.componentReview;
 const withheld=reason=>({reason,rows:[],actualRanking:null,modelEligible:false});
 if(a.ticker!==b.ticker)return withheld('ticker');
 if(instant(a.asOf)>=instant(b.asOf))return withheld('order');
 if(!a.method||!b.method||a.method!==b.method)return withheld('method');
 if(instant(a.recordedAt)>=instant(b.asOf))return withheld('late');
 if([a,b].some(v=>v.comparableCount!==16))return withheld('coverage');
 const old=new Map(previous.latest.indicators.map(i=>[i.id,i]));
 for(const next of current.latest.indicators){
  const prior=old.get(next.id);
  if(!prior||next.sourceId!==prior.sourceId||next.unit!==prior.unit)return withheld('source');
  if(next.latest.observationDate<prior.latest.observationDate)return withheld('regression');
  for(const x of [prior.latest,prior.prior])for(const y of [next.latest,next.prior]){
   if(x&&y&&x.observationDate===y.observationDate&&x.versionId===y.versionId&&
    (x.value!==y.value||instant(x.availableAt)!==instant(y.availableAt)||instant(x.publishedAt)!==instant(y.publishedAt)||x.evidenceRef!==y.evidenceRef))return withheld('conflict');
  }
 }
 const tie=a.boundaryTie||b.boundaryTie;
 const scoreRank=(view,d)=>1+view.domains.filter(x=>x.researchScore-d.researchScore>=1e-9).length;
 const rows=b.domains.map(d=>{
  const was=a.domains.find(x=>x.id===d.id);
  const first=scoreRank(a,was),last=scoreRank(b,d);
  const components=Object.entries(b.weights).map(([key,weight])=>({
   key,weight,before:was.components[key],after:d.components[key],
   delta:(d.components[key]-was.components[key])*weight/100
  }));
  const evidence=compareDomainEvidence(was,d,current.latest.indicators,old,a.asOf);
  const rankOnly=first!==last&&Math.abs(d.researchScore-was.researchScore)<1e-9;
  return {id:d.id,label:d.label,first,last,before:was.researchScore,after:d.researchScore,rankOnly,evidence,
   delta:d.researchScore-was.researchScore,components,
   membership:tie?'withheld':first<=5?(last<=5?'retained':'left'):(last<=5?'entered':'outside')};
 }).sort((x,y)=>x.last-y.last||x.id.localeCompare(y.id));
 return {reason:null,from:a.asOf,to:b.asOf,previousRecordedAt:a.recordedAt,
  delayed:instant(a.recordedAt)!==instant(a.asOf)||instant(b.recordedAt)!==instant(b.asOf),
  tie,rows,actualRanking:null,modelEligible:false};
}

// Independently filter supplied normalized components, without changing top-five ranks.
export function domainWatchLists(review,{level,speed}){
 req([level,speed].every(x=>finite(x)&&x>0&&x<=100),'두 기준에 각각 0 초과 100 이하의 점수를 입력하세요.');
 const valid=review.domains.filter(d=>finite(d.researchScore)&&!d.reason);
 function select(key,minimum){
  return valid.filter(d=>d.components[key]>=minimum)
   .sort((a,b)=>b.components[key]-a.components[key]||a.id.localeCompare(b.id))
   .map(d=>({id:d.id,label:d.label,component:d.components[key],score:d.researchScore,band:researchRiskLevel(d.researchScore)}));
 }
 const high=select('level',level),rapid=select('speed',speed);
 return {high,rapid,unique:new Set([...high,...rapid].map(d=>d.id)).size,held:review.domains.length-valid.length};
}

// Descriptive replay of declared scores only. Never extend a run across an
// unavailable assessment or a change of method, or backdate its first crossing.
export function riskThresholdRuns(points,enter,release){
 req([20,40,60,80].includes(enter)&&[20,40,60,80].includes(release)&&release<=enter,'해제 기준을 진입 기준 이하로 선택하세요.');
 const runs=[];
 let active=null,prior=null,confirmedExit=false,usable=0;
 for(const p of points){
  if(!p.comparable||p.score===null){
   if(active)active.endReason=p.reason==='method'?'method':'gap';
   active=null;prior=null;confirmedExit=false;
  }
  if(p.score===null)continue;
  usable++;
  if(active&&p.score<release){
   active.exit=p.index;active.endReason='released';
   active=null;confirmedExit=true;
  }
  if(!active&&p.score>=enter){
   const entry=prior===null?'unknown':confirmedExit?'reentry':'entry';
   active={entry,start:p.index,last:p.index,peak:p.index,peakScore:p.score,checks:0,exit:null,endReason:'open'};
   runs.push(active);
  }
  if(active){
   active.checks++;active.last=p.index;
   if(p.score>active.peakScore){active.peak=p.index;active.peakScore=p.score;}
  }
  prior=p;
 }
 return {runs,usable,released:runs.filter(x=>x.exit!==null).length,reentries:runs.filter(x=>x.entry==='reentry').length};
}

// 22-8. Adjacent submitted declarations only. No interpolation, calibration or alert.
export function domainRiseHistory(priors,current){
 const hold=(reason,from=null,to=null)=>({reason,from,to,rows:[],modelEligible:false,actualRanking:null});
 if(!Array.isArray(priors)||priors.length<2||priors.length>30)return hold('count');
 const ordered=[...priors].sort((a,b)=>instant(a.asOf)-instant(b.asOf));
 ordered.push(current);
 const seen=new Map(),pairs=[];
 for(const [i,v] of ordered.entries()){
  const a=v.componentReview;
  if(a.comparableCount!==16)return hold('coverage',v.asOf);
  if(instant(a.recordedAt)!==instant(v.asOf))return hold('delayed',v.asOf);
  if(i){
   const pair=compareDomainDeclarations(ordered[i-1],v);
   if(pair.reason)return hold(pair.reason,ordered[i-1].asOf,v.asOf);
   pairs.push(pair);
  }
  // An intervening revision must not hide a re-used version with changed values.
  for(const indicator of v.latest.indicators)for(const r of [indicator.latest,indicator.prior]){
   const key=JSON.stringify([indicator.id,r.observationDate,r.versionId]);
   const value=JSON.stringify([r.value,instant(r.publishedAt),instant(r.availableAt),r.evidenceRef]);
   if(seen.has(key)&&seen.get(key).value!==value)return hold('conflict',seen.get(key).asOf,v.asOf);
   seen.set(key,{value,asOf:v.asOf});
  }
 }
 const rising=x=>x.delta>=1e-9;
 const rows=pairs.at(-1).rows.map(({id,label})=>{
  const intervals=pairs.map(p=>{
   const x=p.rows.find(y=>y.id===id),days=(instant(p.to)-instant(p.from))/day;
   const newDates=x.evidence.filter(e=>e.status==='new-date').length;
   return {from:p.from,to:p.to,days,before:x.before,after:x.after,delta:x.delta,
    rate:x.delta/days,newDates,peers:rising(x)?p.rows.filter(y=>y.id!==id&&rising(y)).map(y=>y.id):[]};
  });
  let start=intervals.length;
  while(start&&rising(intervals[start-1]))start--;
  const run=intervals.slice(start),count=run.length;
  const days=count?(instant(current.asOf)-instant(run[0].from))/day:0;
  const gain=count?run.at(-1).after-run[0].before:0;
  const peers=pairs.at(-1).rows.filter(y=>y.id!==id).map(y=>({id:y.id,label:y.label,
   times:run.filter(t=>t.peers.includes(y.id)).length})).filter(y=>y.times)
   .sort((a,b)=>b.times-a.times||a.id.localeCompare(b.id));
  return {id,label,intervals,count,days,gain,rate:count?gain/days:null,
   start:run[0]?.from??null,withoutNewDates:run.filter(t=>!t.newDates).length,peers};
 }).sort((a,b)=>b.days-a.days||b.gain-a.gain||a.id.localeCompare(b.id));
 return {reason:null,from:ordered[0].asOf,to:current.asOf,rows,modelEligible:false,actualRanking:null};
}
