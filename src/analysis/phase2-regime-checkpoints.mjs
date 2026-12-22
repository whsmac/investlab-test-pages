// The input is the scoped result of reviewRegimeHistory. Never bridge a missing
// candidate or score. Later assessments are kept outside the decision fields.
import {REGIME_GROUNDS,reviewRegimeHistory} from './phase2-regime-review.mjs';
import {parseResearchInstant as time} from './phase2-common-contracts.mjs';
const floor=Date.UTC(2000,0,1);
const days=(a,b)=>(time(b.asOf)-time(a.asOf))/86400000;
const publication=e=>JSON.stringify([e.source,time(e.publishedAt)]);
function basis(current,previous){
 if(!current)return 'missing';
 if(!previous)return 'first';
 if(current.source!==previous.source)return 'source-change';
 if(publication(current)===publication(previous))return current.direction===previous.direction?'reused':'reinterpretation';
 if(time(current.publishedAt)<time(previous.publishedAt)||time(current.availableAt)<time(previous.availableAt))return 'older';
 return 'updated';
}
function evidenceAt(current,previous){
 const groups=new Map();
 const fields=REGIME_GROUNDS.map(({id,label})=>{
  const now=current.evidence.find(e=>e.ground===id),before=previous?.evidence.find(e=>e.ground===id);
  const state=basis(now,before);
  if(now){
   const key=publication(now);
   if(!groups.has(key))groups.set(key,new Set());
   groups.get(key).add(now.direction);
  }
  return {id,label,state,prior:before?.direction??null,current:now??null,
   ageDays:now?(time(current.asOf)-time(now.availableAt))/86400000:null,
   newlyAvailable:!!(previous&&now&&time(now.availableAt)>time(previous.asOf))};
 });
 const counts={improving:0,worsening:0,unchanged:0,mixed:0};
 for(const directions of groups.values()){
  const key=directions.size===1?[...directions][0]:'mixed';
  counts[key]++;
 }
 return {fields,counts,publications:groups.size,missing:8-current.evidence.length,
  conflicting:counts.mixed>0||(counts.improving>0&&counts.worsening>0),
  independenceVerified:false,confidenceScore:null};
}
export function regimeCheckpoints(review){
 const records=review.records.filter(r=>time(r.asOf)>=floor);
 const points=records.map((r,i)=>{
  const prev=records[i-1],next=records[i+1];
  const comparable=r.riskScore!==null&&prev&&prev.riskScore!==null;
  const direction=!comparable?'missing':r.riskScore>prev.riskScore?'worsening':r.riskScore<prev.riskScore?'improving':'unchanged';
  const outcome=!next?'pending':!r.candidate||!next.candidate?'unknown':r.candidate===next.candidate?'same':'changed';
  return {id:r.id,asOf:r.asOf,candidate:r.candidate,direction,
   followup:{outcome,asOf:next?.asOf??null,candidate:next?.candidate??null,elapsed:next?days(r,next):null}};
 });
 const summary=['improving','unchanged','worsening','missing'].map(direction=>{
  const counts={changed:0,same:0,unknown:0,pending:0};
  for(const p of points)if(p.direction===direction)counts[p.followup.outcome]++;
  return {direction,...counts,comparable:counts.changed+counts.same};
 });
 return {points,summary};
}
export function inspectRegimeCheckpoint(review,id){
 const scoped=review.records.filter(r=>time(r.asOf)>=floor);
 const index=scoped.findIndex(r=>r.id===id);
 if(index<0)throw Error('조회 가능한 판단 기록 없음');
 const row=scoped[index];
 const history=reviewRegimeHistory(scoped.slice(0,index+1),{ticker:review.ticker,methodVersion:review.methodVersion,asOf:row.asOf});
 return {history,basis:evidenceAt(history.latest,history.previous)};
}
