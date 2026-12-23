// 23-222 local declared policy evidence; never a policy prediction or verified source.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
export const POLICY_EVIDENCE_KINDS=Object.freeze(['statement','minutes','remarks','sep','market-rate-path','inflation','employment','credit']);
const req=(x,m)=>{if(!x)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const str=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=300;
export function readTransitionEvidence(raw,{consent=false}={}){
 req(consent===true&&exact(raw,['format','records'])&&raw.format==='INVESTLAB_POLICY_TRANSITION_EVIDENCE_LOCAL_V1'&&Array.isArray(raw.records)&&raw.records.length<=3000,'이용조건·자료 형식 확인');
 const seen=new Set();return raw.records.map(r=>{
  req(exact(r,['id','eventId','category','publishedAt','availableAt','firstAvailableVerified','source','evidenceRef','assessment'])&&[r.id,r.eventId,r.source,r.evidenceRef].every(str)&&POLICY_EVIDENCE_KINDS.includes(r.category)&&['supports','counter','neutral'].includes(r.assessment)&&typeof r.firstAvailableVerified==='boolean','근거 자료 형식 오류');
  const t=instant(r.publishedAt),a=r.availableAt===null?null:instant(r.availableAt);
  req(t!==null&&t>=Date.parse('2000-01-01T00:00:00Z')&&(r.availableAt===null||a!==null&&a>=t),'공표·가용시각 오류');
  const key=JSON.stringify([r.eventId,r.id]);req(!seen.has(key),'동일 사건 근거 ID 중복');seen.add(key);return {...r};
 });
}
export function reviewTransitionEvidence(raw,event,{consent=false,asOf}={}){
 const cutoff=instant(event?.publishedAt),now=instant(asOf);
 req(str(event?.id)&&cutoff!==null&&now!==null&&cutoff<=now,'선택 사건 기준시각 미확보');
 const declared=instant(event.decisionAt);
 const decision=declared!==null&&declared<=now?declared:null;
 const rows=readTransitionEvidence(raw,{consent}).filter(r=>r.eventId===event.id&&instant(r.publishedAt)<cutoff);
 const categories=POLICY_EVIDENCE_KINDS.map(category=>{
  const candidates=rows.filter(r=>r.category===category),eligible=candidates.filter(r=>r.firstAvailableVerified&&r.availableAt!==null&&instant(r.availableAt)<cutoff);
  const included=eligible.map(r=>({...r,leadHours:(cutoff-instant(r.availableAt))/3600000})).sort((a,b)=>instant(a.availableAt)-instant(b.availableAt)||a.id.localeCompare(b.id));
  const supports=included.filter(r=>r.assessment==='supports').length,counter=included.filter(r=>r.assessment==='counter').length;
  const sequence=evidenceSequence(included,decision);
  const beforeDecision=decision===null?null:evidenceSequence(included.filter(r=>instant(r.availableAt)<decision),decision);
  return {category,sequence,beforeDecision,sourceChanges:sourceChanges(included,decision,cutoff),eligible:included,excluded:candidates.length-included.length,supports,counter,neutral:included.length-supports-counter,status:supports&&counter?'conflicting':supports?'declared-support':counter?'declared-counter':included.length?'neutral':candidates.length?'unavailable':'missing'};
 });
 return {eventId:event.id,cutoff:event.publishedAt,categories,sourceVerified:false,firstAvailabilityIndependentlyVerified:false,causalEffectVerified:false,modelEligible:false,operationalAlert:false};
}

// Each instant is one set of declarations. Input order within a set is immaterial.
// Neutral and conflicting sets interrupt the sequence rather than implying a reversal.
function evidenceSequence(included,decision){
 const groups=[];
 for(const r of included){
  const time=instant(r.availableAt);
  if(groups.at(-1)?.time!==time)groups.push({time,counts:{supports:0,counter:0,neutral:0}});
  groups.at(-1).counts[r.assessment]++;
 }
 let reversals=0,simultaneous=0,previous=null;
 const points=groups.map(({time,counts})=>{
  const state=counts.supports&&counts.counter?'conflicting':counts.supports?'supports':counts.counter?'counter':'neutral';
  const reversal=(previous==='supports'&&state==='counter')||(previous==='counter'&&state==='supports');
  if(reversal)reversals++;
  if(state==='conflicting')simultaneous++;
  previous=state;
  return {at:new Date(time).toISOString(),counts,state,reversal,
   decisionPhase:decision===null?'unknown':time<decision?'before':'at-or-after'};
 });
 return {points,reversals,simultaneous};
}

// Compare latest declarations from the same source. New coverage is not a reversal.
function sourceChanges(included,decision,cutoff){
 if(decision===null||decision>=cutoff)return null;
 const bySource=new Map();
 for(const row of included){
  if(!bySource.has(row.source))bySource.set(row.source,[]);
  bySource.get(row.source).push(row);
 }
 return [...bySource].map(([source,items])=>{
  const points=evidenceSequence(items,decision).points;
  const before=points.filter(p=>p.decisionPhase==='before').at(-1)??null;
  const latest=points.at(-1);
  const directional=p=>p.state==='supports'||p.state==='counter';
  const change=!before?'added':latest===before?'unchanged-input':
   !directional(before)||!directional(latest)?'ambiguous':
   before.state===latest.state?'same':'opposite';
  return {source,before,latest,change};
 });
}

// First verified availability within disjoint intervals between like announcements.
// Positive hours mean that the left-hand category was available first.
export function policyEvidenceLags(raw,cases,selected,{consent=false,asOf}={}){
 const end=instant(selected?.publishedAt),now=instant(asOf);
 req(end!==null&&now!==null&&end<=now&&Array.isArray(cases),'사건 시각 확인');
 const events=cases.filter(e=>e.kind===selected.kind&&instant(e.publishedAt)!==null&&instant(e.publishedAt)<=end)
  .sort((a,b)=>instant(a.publishedAt)-instant(b.publishedAt));
 req(events.at(-1)?.id===selected.id&&new Set(events.map(e=>e.id)).size===events.length,'사건 범위 확인');
 const byEvent=new Map();
 for(const row of readTransitionEvidence(raw,{consent})){
  if(!row.firstAvailableVerified||!row.availableAt)continue;
  if(!byEvent.has(row.eventId))byEvent.set(row.eventId,[]);
  byEvent.get(row.eventId).push(row);
 }
 let start=-Infinity;
 const samples=events.map(e=>{
  const stop=instant(e.publishedAt),first=new Map();
  req(stop>start,'중복 공개 시각');
  for(const row of byEvent.get(e.id)??[]){
   const t=instant(row.availableAt);
   if(t>start&&t<stop&&t<(first.get(row.category)??Infinity))first.set(row.category,t);
  }
  start=stop;
  return {id:e.id,first};
 });
 const pairs=[];
 for(const [i,left] of POLICY_EVIDENCE_KINDS.entries()){
  for(const right of POLICY_EVIDENCE_KINDS.slice(i+1)){
   const observations=[];
   for(const {id,first} of samples){
    if(first.has(left)&&first.has(right))observations.push({id,hours:(first.get(right)-first.get(left))/3600000});
   }
   const n=observations.length;
   if(!n)continue;
   const h=observations.map(x=>x.hours).sort((a,b)=>a-b);
   pairs.push({left,right,observations,missing:samples.length-n,
    earlier:h.filter(v=>v>0).length,later:h.filter(v=>v<0).length,tied:h.filter(v=>v===0).length,
    median:(h[Math.floor((n-1)/2)]+h[Math.floor(n/2)])/2});
  }
 }
 return {events:samples.length,pairs};
}
